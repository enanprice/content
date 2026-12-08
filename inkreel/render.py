"""Turning a validated storyboard into out/video.mp4.

Frames are drawn in Python and streamed straight into ffmpeg through a pipe
(no thousands of temporary PNGs). ffmpeg encodes them and mixes the audio.
The video is written to out/video.partial.mp4 first and only renamed to
out/video.mp4 once ffmpeg finishes, so a crash never leaves you a broken file.
"""

import os
import subprocess
import sys
import time
from pathlib import Path

from PIL import Image

from inkreel.camera import Still, ease_in_out, view_at
from inkreel.settings import FPS, HEIGHT, WIDTH
from inkreel.storyboard import frame_at
from inkreel.text import render_card
from inkreel.tools import probe

OUT_DIR = Path("out")
OUT_FILE = OUT_DIR / "video.mp4"


TEXT_IN = 0.25   # seconds: text fades in while rising into place
TEXT_OUT = 0.20  # seconds: fade out (only when text ends before its shot does)
TEXT_RISE = 30   # pixels the text rises while it fades in


class BuildError(RuntimeError):
    pass


def _ease_out(k):
    k = min(1.0, max(0.0, k))
    return 1 - (1 - k) ** 3  # fast start, gentle landing


def text_state(shot, f):
    """How a shot's text looks on frame f: (opacity 0..1, pixels below its resting place).

    Returns None when the text isn't on screen.
    """
    if shot.text is None:
        return None
    first, end = frame_at(shot.text_start), frame_at(shot.text_end)
    if not first <= f < end:
        return None
    if first == 0:
        appear = 1.0  # the very first frame is the thumbnail/hook: show it fully
    else:
        appear = _ease_out((f - first + 1) / max(1, round(TEXT_IN * FPS)))
    leave = 1.0
    if end < shot.end_frame:  # text ends early: fade it; otherwise it cuts with the picture
        leave = _ease_out((end - f) / max(1, round(TEXT_OUT * FPS)))
    return min(appear, leave), round(TEXT_RISE * (1 - appear))


def _with_text(frame, card, state):
    image, x, y = card
    opacity, drop = state
    mask = image.getchannel("A")
    if opacity < 1:
        mask = mask.point(lambda v: round(v * opacity))
    out = frame.copy()
    out.paste(image.convert("RGB"), (x, y + drop), mask)
    return out


def frames(sb):
    """Yield every frame of the video, in order, as an RGB Pillow image.

    With loop on, the last `loop_fade` seconds blend into the very first
    frame, so the final frame IS the first frame and the replay is seamless.
    The pictures cross-fade; the texts take turns (old fades out over the
    first half, new fades in over the second) so they never overlap as mush.
    """
    total = sb.total_frames
    fade_n = min(round(sb.settings.loop_fade * FPS), total - 1) if sb.loop else 0
    fade_from = total - fade_n
    first = first_bare = first_card = None
    for f, (bare, card, state) in enumerate(_shot_frames(sb)):
        if f == 0:
            first_bare, first_card = bare, card
            first = _compose(bare, card, state)
        if f < fade_from or fade_n <= 0:
            yield first if f == 0 else _compose(bare, card, state)
            continue
        k = (f - fade_from + 1) / fade_n  # reaches exactly 1 on the last frame
        if k >= 1:
            yield first
            continue
        frame = Image.blend(bare, first_bare, ease_in_out(k))
        if state is not None:
            frame = _compose(frame, card, (state[0] * max(0.0, 1 - 2 * k), state[1]))
        if first_card is not None:
            frame = _compose(frame, first_card, (max(0.0, 2 * k - 1), 0))
        yield frame


def _compose(frame, card, state):
    if card is None or state is None or state[0] <= 0:
        return frame
    return _with_text(frame, card, state)


def _shot_frames(sb):
    """Yield (picture without text, text card or None, text state or None) per frame."""
    for shot in sb.shots:
        stills = {}  # only this shot's images stay in memory
        card = render_card(shot.text, sb.settings, shot.text_size) if shot.text else None
        n = shot.end_frame - shot.first_frame
        static = {}  # camera "none": one rendered picture per image
        for i in range(n):
            f = shot.first_frame + i
            path = shot.image_at(f)
            if path not in stills:
                stills[path] = Still(path, sb.settings, sb.settings.paper)
            still = stills[path]
            if shot.camera == "none":
                if path not in static:
                    static[path] = still.render(view_at("none", 0, still, sb.settings))
                bare = static[path]
            else:
                p = i / (n - 1) if n > 1 else 0.0  # first frame = start pose, last = end pose
                view = view_at(shot.camera, p, still, sb.settings, shot.duration)
                bare = still.render(view)
            yield bare, card, text_state(shot, f)


def _to_stereo(path):
    """Filter that makes `path`'s audio 48 kHz stereo WITHOUT changing its level.

    ffmpeg's automatic mono->stereo conversion lowers each side by 3 dB, which
    would quietly break "voiceover at full level". A mono file is copied to
    both sides at full strength instead.
    """
    streams = [st for st in probe(path)["streams"] if st.get("codec_type") == "audio"]
    channels = int(streams[0].get("channels", 2)) if streams else 2
    if channels == 1:
        return "aresample=48000,pan=stereo|c0=c0|c1=c0"
    return "aresample=48000,aformat=channel_layouts=stereo"  # surround: standard downmix


def audio_filter(sb):
    """The ffmpeg filter that mixes voiceover and ambient, cut to the video's length.

    Input 1 is the voiceover, input 2 (if any) the ambient track, which ffmpeg
    is told to repeat forever; atrim then cuts both to the exact video length.
    """
    d = f"{sb.total_frames / FPS:.6f}"
    vo = _to_stereo(sb.voiceover)
    parts = [f"[1:a]{vo},apad,atrim=end={d},asetpts=N/SR/TB[vo]"]
    layers = ["[vo]"]
    index = 2
    if sb.ambient:
        amb = _to_stereo(sb.ambient)
        parts.append(
            f"[2:a]{amb},volume={sb.settings.ambient_db}dB,atrim=end={d},asetpts=N/SR/TB[amb]"
        )
        layers.append("[amb]")
        index = 3
    for n, shot in enumerate(s for s in sb.shots if s.sfx):
        ms = round(shot.first_frame / FPS * 1000)
        parts.append(
            f"[{index + n}:a]{_to_stereo(shot.sfx)},volume={sb.settings.sfx_db}dB,"
            f"adelay={ms}:all=1[fx{n}]"
        )
        layers.append(f"[fx{n}]")
    if len(layers) > 1:
        # duration=first: the voiceover (already padded/cut to the video) sets the length
        parts.append(
            f"{''.join(layers)}amix=inputs={len(layers)}:duration=first:normalize=0[mix]"
        )
    else:
        parts.append("[vo]anull[mix]")
    fade_at = max(0.0, sb.total_frames / FPS - 0.3)
    parts.append(
        # limiter = safety net against clipping; quiet audio passes untouched
        f"[mix]alimiter=limit=0.97:level=false:latency=true,"
        f"afade=t=out:st={fade_at:.6f}:d=0.3[a]"
    )
    return ";".join(parts)


def encode_command(ffmpeg, sb, partial):
    video_in = ["-f", "rawvideo", "-pix_fmt", "rgb24", "-s", f"{WIDTH}x{HEIGHT}",
                "-r", str(FPS), "-i", "pipe:0"]
    audio_in = ["-i", str(sb.voiceover)]
    if sb.ambient:
        audio_in += ["-stream_loop", "-1", "-i", str(sb.ambient)]
    for shot in sb.shots:
        if shot.sfx:
            audio_in += ["-i", str(shot.sfx)]
    audio_out = ["-filter_complex", audio_filter(sb), "-map", "[a]",
                 "-c:a", "aac", "-b:a", "192k", "-ar", "48000"]
    video_out = [
        "-map", "0:v",
        # RGB -> YUV with the BT.709 matrix phones expect (avoids washed-out colour)
        "-vf", "scale=out_color_matrix=bt709:out_range=tv,format=yuv420p",
        "-c:v", "libx264", "-preset", "medium", "-crf", "18",
        "-profile:v", "high", "-pix_fmt", "yuv420p",
        "-colorspace", "bt709", "-color_primaries", "bt709", "-color_trc", "bt709",
        "-color_range", "tv", "-r", str(FPS),
    ]
    return [ffmpeg, "-hide_banner", "-loglevel", "error", "-y",
            *video_in, *audio_in, *video_out, *audio_out,
            "-t", f"{sb.total_frames / FPS:.6f}",
            "-movflags", "+faststart", str(partial)]


def _safe_output(sb):
    """Make sure we only ever write inside out/, and never onto an input file."""
    OUT_DIR.mkdir(exist_ok=True)
    out = OUT_FILE.resolve()
    inputs = {p.resolve() for p in [sb.path, sb.voiceover, sb.ambient,
                                    *(i for s in sb.shots for i in s.images),
                                    *(s.sfx for s in sb.shots)] if p}
    if out in inputs or OUT_FILE.with_suffix(".partial.mp4").resolve() in inputs:
        raise BuildError(f"refusing to build: {OUT_FILE} is one of your input files")
    return OUT_FILE.with_suffix(".partial.mp4")


def build(sb, ffmpeg):
    partial = _safe_output(sb)
    cmd = encode_command(ffmpeg, sb, partial)
    total = sb.total_frames
    started = time.time()
    live = sys.stdout.isatty()
    proc = subprocess.Popen(cmd, stdin=subprocess.PIPE, stderr=subprocess.PIPE)
    try:
        for n, frame in enumerate(frames(sb), 1):
            proc.stdin.write(frame.tobytes())
            if live and (n % 15 == 0 or n == total):
                print(f"\r  rendering frame {n}/{total} ({100 * n / total:.0f}%)", end="", flush=True)
            elif not live and n * 4 // total != (n - 1) * 4 // total:
                print(f"  rendering: {100 * n // total}%", flush=True)
        proc.stdin.close()
    except BrokenPipeError:
        pass  # ffmpeg died; its error message is read below
    except BaseException:
        proc.kill()
        proc.wait()
        partial.unlink(missing_ok=True)
        raise
    err = proc.stderr.read().decode(errors="replace")
    code = proc.wait()
    print(file=sys.stderr if code else sys.stdout)
    if code != 0:
        partial.unlink(missing_ok=True)
        raise BuildError(f"ffmpeg failed (exit {code}):\n{err.strip()}")
    os.replace(partial, OUT_FILE)
    return OUT_FILE, time.time() - started
