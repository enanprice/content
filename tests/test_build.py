"""End-to-end: build a tiny 2-second video and inspect the MP4.

Skipped automatically if ffmpeg isn't installed.
"""

import math
import shutil
import struct
import subprocess
import wave

import pytest

from inkreel.cli import main
from inkreel.tools import probe

pytestmark = pytest.mark.skipif(not shutil.which("ffmpeg"), reason="needs ffmpeg")


def write_wav(path, seconds, amplitude=0.0, freq=440, rate=48000):
    with wave.open(str(path), "wb") as w:
        w.setnchannels(1)
        w.setsampwidth(2)
        w.setframerate(rate)
        w.writeframes(b"".join(
            struct.pack("<h", int(amplitude * 32767 * math.sin(2 * math.pi * freq * i / rate)))
            for i in range(int(seconds * rate))
        ))


def rms_db(path, start, end):
    """Loudness (dBFS) of the finished video's audio between two times."""
    pcm = subprocess.run(
        ["ffmpeg", "-v", "error", "-i", str(path), "-ss", str(start), "-to", str(end),
         "-af", "pan=mono|c0=c0", "-f", "s16le", "-ar", "48000", "-"],  # left channel only
        capture_output=True, check=True,
    ).stdout
    samples = struct.unpack(f"<{len(pcm) // 2}h", pcm)
    rms = math.sqrt(sum(s * s for s in samples) / len(samples)) / 32767
    return 20 * math.log10(rms)


@pytest.fixture
def tiny(project, tmp_path, monkeypatch):
    shots = [
        {"id": "A", "image": "stills/s1.png", "start": 0, "end": 1, "camera": "push_in",
         "text": "Hello"},
        {"id": "B", "image": "stills/s2.png", "start": 1, "end": 2, "camera": "pan_left"},
    ]
    path = project(shots)
    # silent voiceover (shorter than the video) + a 0.5 s tone as "ambient"
    write_wav(tmp_path / "audio" / "voiceover.wav", 1.0, amplitude=0.0)
    (tmp_path / "audio" / "ambient.mp3").unlink()
    write_wav(tmp_path / "audio" / "ambient.wav", 0.5, amplitude=0.5)
    text = path.read_text().replace("ambient.mp3", "ambient.wav")
    path.write_text(text)
    monkeypatch.chdir(tmp_path)  # out/ is created here, not in the repo
    return path


def test_build_matches_the_output_spec(tiny, tmp_path):
    assert main(["build", str(tiny)]) == 0
    out = tmp_path / "out" / "video.mp4"
    info = probe(out)
    video = next(s for s in info["streams"] if s["codec_type"] == "video")
    audio = next(s for s in info["streams"] if s["codec_type"] == "audio")
    assert (video["width"], video["height"]) == (1080, 1920)
    assert video["codec_name"] == "h264" and video["pix_fmt"] == "yuv420p"
    assert video["r_frame_rate"] == "30/1"
    assert int(video["nb_frames"]) == 60
    assert audio["codec_name"] == "aac"
    assert abs(float(info["format"]["duration"]) - 2.0) < 0.05
    data = out.read_bytes()
    assert data.find(b"moov") < data.find(b"mdat"), "faststart: moov must come first"
    assert not (tmp_path / "out" / "video.partial.mp4").exists()


def test_ambient_is_20_db_down_and_loops(tiny, tmp_path):
    main(["build", str(tiny)])
    out = tmp_path / "out" / "video.mp4"
    source_db = 20 * math.log10(0.5 / math.sqrt(2))  # RMS of the 0.5-amplitude sine
    # 1.0-1.6 s is after the 0.5 s ambient file ran out twice: it must have looped
    measured = rms_db(out, 1.0, 1.6)
    assert abs(measured - (source_db - 20)) < 1.0


def test_build_refuses_a_broken_storyboard(project, tmp_path, monkeypatch, capsys):
    path = project()
    (tmp_path / "stills" / "s1.png").unlink()
    monkeypatch.chdir(tmp_path)
    assert main(["build", str(path)]) == 1
    assert not (tmp_path / "out" / "video.mp4").exists()
    assert "image not found" in capsys.readouterr().out


def test_voiceover_stays_at_full_level(tiny, tmp_path):
    write_wav(tmp_path / "audio" / "voiceover.wav", 2.0, amplitude=0.5, freq=300)
    main(["build", str(tiny)])
    source_db = 20 * math.log10(0.5 / math.sqrt(2))
    measured = rms_db(tmp_path / "out" / "video.mp4", 0.2, 1.5)
    assert abs(measured - source_db) < 0.5  # ambient adds well under 0.1 dB


def test_sound_effect_plays_when_its_shot_starts(tiny, tmp_path):
    write_wav(tmp_path / "audio" / "pop.wav", 0.4, amplitude=0.8, freq=900)
    text = tiny.read_text().replace('"camera": "pan_left"',
                                    '"camera": "pan_left", "sfx": "audio/pop.wav"')
    tiny.write_text(text)
    assert main(["build", str(tiny)]) == 0
    out = tmp_path / "out" / "video.mp4"
    before = rms_db(out, 0.55, 0.95)  # only the quiet ambient
    during = rms_db(out, 1.05, 1.35)  # shot B started at 1.0 s with the pop
    assert during > before + 10
