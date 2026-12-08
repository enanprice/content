"""Speak script.json line by line and record when every word lands.

    pip install edge-tts
    python examples/walk/make_voiceover.py

Writes audio/voiceover.wav and audio/timings.json. make_storyboard.py uses the
timings so cuts land on words and captions match what's being said.

This step needs the internet: it uses Microsoft Edge's free neural voices
through the edge-tts package (no account, no API key). inkreel itself never
goes online. Each line is cached in .cache/, so re-running only re-speaks
lines you changed.

WHY LINE BY LINE: a single long take comes out in one flat tone. Speaking each
line separately lets each one have its own delivery: a curious question, a
deadpan "Nothing.", an excited payoff. That's how a person reads a script.
Honest caveat: it's still a synthetic voice. Your own voice, recorded on a
phone in a quiet room, will beat it. Put your recording at audio/voiceover.wav
and write the timings by hand (or keep these and re-time your read to match).
"""

import asyncio
import hashlib
import json
import os
import shutil
import ssl
import struct
import subprocess
import sys
import wave
from pathlib import Path

HERE = Path(__file__).resolve().parent
CACHE = HERE / ".cache" / "tts"
RATE = 48000

# Tone presets: speed, pitch and loudness changes from the voice's normal read.
TONES = {
    "hook":     {"rate": "-6%",  "pitch": "+6Hz",  "volume": "+12%"},  # slow, loud, leaning on it
    "explain":  {"rate": "+10%", "pitch": "+2Hz",  "volume": "+0%"},   # teacher, clear and quick
    "flat":     {"rate": "-4%",  "pitch": "-10Hz", "volume": "-8%"},   # bored, low energy
    "deadpan":  {"rate": "-14%", "pitch": "-16Hz", "volume": "-10%"},  # the dead stop
    "excited":  {"rate": "+18%", "pitch": "+10Hz", "volume": "+5%"},   # lift-off
    "punchy":   {"rate": "+8%",  "pitch": "-4Hz",  "volume": "+5%"},   # a fact, landed hard
    "brisk":    {"rate": "+16%", "pitch": "+0Hz",  "volume": "+0%"},   # quick explainer
    "amazed":   {"rate": "+4%",  "pitch": "+14Hz", "volume": "+0%"},   # "even THAT works?"
    "emphatic": {"rate": "-6%",  "pitch": "-8Hz",  "volume": "+8%"},   # the point
    "story":    {"rate": "+14%", "pitch": "+3Hz",  "volume": "+0%"},   # rattling off examples
    "warm":     {"rate": "-8%",  "pitch": "-4Hz",  "volume": "-4%"},   # leaning in
    "closer":   {"rate": "-2%",  "pitch": "-10Hz", "volume": "+8%"},   # the sign-off
    "hushed":   {"rate": "-6%",  "pitch": "-6Hz",  "volume": "-14%"},  # leaning in, telling a secret
    "data":     {"rate": "+6%",  "pitch": "-2Hz",  "volume": "+0%"},   # walking through the numbers
    "reveal":   {"rate": "-16%", "pitch": "-10Hz", "volume": "+6%"},   # slow and heavy: the finding
    "awe":      {"rate": "-8%",  "pitch": "+8Hz",  "volume": "-4%"},   # "wait... really?"
}


def _tls_and_proxy():
    """Respect SSL_CERT_FILE and HTTPS_PROXY if your network needs them (most don't)."""
    import edge_tts.communicate
    import edge_tts.network
    cafile = os.environ.get("SSL_CERT_FILE")
    if cafile and os.path.isfile(cafile):
        ctx = ssl.create_default_context(cafile=cafile)
        for mod in (edge_tts.network, edge_tts.communicate):
            if hasattr(mod, "SSL_CTX"):
                mod.SSL_CTX = ctx
    return os.environ.get("HTTPS_PROXY") or os.environ.get("https_proxy") or None


async def _speak(text, voice, prosody, mp3_path, proxy):
    import edge_tts
    talker = edge_tts.Communicate(text, voice, boundary="WordBoundary", proxy=proxy, **prosody)
    words = []
    with open(mp3_path, "wb") as f:
        async for chunk in talker.stream():
            if chunk["type"] == "audio":
                f.write(chunk["data"])
            elif chunk["type"] == "WordBoundary":
                start = chunk["offset"] / 1e7  # reported in 100-nanosecond ticks
                words.append({"text": chunk["text"], "start": start,
                              "end": start + chunk["duration"] / 1e7})
    return words


def speak(text, voice, prosody, proxy):
    """Speak one line (cached). Returns (mp3 path, word timings within the clip)."""
    key = hashlib.sha1(json.dumps([text, voice, prosody], sort_keys=True).encode()).hexdigest()[:16]
    mp3, meta = CACHE / f"{key}.mp3", CACHE / f"{key}.json"
    if mp3.exists() and meta.exists():
        return mp3, json.loads(meta.read_text())
    CACHE.mkdir(parents=True, exist_ok=True)
    words = asyncio.run(_speak(text, voice, prosody, mp3, proxy))
    if not words:
        raise RuntimeError(f"no word timings came back for: {text!r}")
    meta.write_text(json.dumps(words))
    return mp3, words


def decode(mp3, start, end):
    """Decode a slice of an mp3 to 48 kHz mono 16-bit samples, with 8 ms fades."""
    dur = end - start
    pcm = subprocess.run(
        ["ffmpeg", "-v", "error", "-ss", f"{start:.3f}", "-t", f"{dur:.3f}", "-i", str(mp3),
         "-af", f"afade=t=in:d=0.008,afade=t=out:st={max(0, dur - 0.008):.3f}:d=0.008",
         "-ac", "1", "-ar", str(RATE), "-f", "s16le", "-"],
        capture_output=True, check=True,
    ).stdout
    return pcm


def audible_onset(pcm, keep=0.02):
    """Sample index a little before the first clearly audible sound."""
    samples = struct.unpack(f"<{len(pcm) // 2}h", pcm)
    peak = max(1, max(abs(v) for v in samples))
    first = next((i for i, v in enumerate(samples) if abs(v) > peak * 0.06), 0)
    return max(0, first - int(keep * RATE))


def main():
    if not shutil.which("ffmpeg"):
        sys.exit("ffmpeg is needed: see inkreel/README.md for the install command")
    try:
        import edge_tts  # noqa: F401
    except ImportError:
        sys.exit("This step needs edge-tts:  pip install edge-tts")

    script = json.loads((HERE / "script.json").read_text())
    voice = script.get("voice", "en-US-AndrewNeural")
    gap = script.get("gap", 0.08)
    proxy = _tls_and_proxy()

    audio = bytearray()
    timings = []
    for n, line in enumerate(script["lines"]):
        prosody = dict(TONES[line.get("tone", "brisk")])
        prosody.update({k: line[k] for k in ("rate", "pitch", "volume") if k in line})
        mp3, words = speak(line["say"], voice, prosody, proxy)
        # Trim the service's padding: keep from just before the first word to
        # just after the last, so pacing is set by `gap`, not by dead air.
        clip_start = max(0.0, words[0]["start"] - 0.03)
        clip_end = words[-1]["end"] + 0.12
        pcm = decode(mp3, clip_start, clip_end)
        # The service marks words ~0.15 s before you can hear them. Find where
        # the sound really starts and trim to just before it, so cuts land on
        # the audible word, not a beat early.
        onset = audible_onset(pcm)
        pcm = pcm[onset * 2:]
        clip_start += onset / RATE
        at = len(audio) / 2 / RATE
        timings.append({
            "say": line["say"],
            "start": round(at, 3),
            "end": round(at + len(pcm) / 2 / RATE, 3),
            "words": [{"text": w["text"],
                       "start": round(at + w["start"] - clip_start, 3),
                       "end": round(at + w["end"] - clip_start, 3)} for w in words],
        })
        audio += pcm
        pause = line.get("pause_after", gap)
        audio += b"\x00\x00" * int(pause * RATE)
        print(f"  {timings[-1]['start']:6.2f}s  [{line.get('tone', 'brisk'):8}] {line['say']}")

    out = HERE / "audio"
    out.mkdir(exist_ok=True)
    raw = out / "voiceover.raw.wav"
    with wave.open(str(raw), "wb") as w:
        w.setnchannels(1)
        w.setsampwidth(2)
        w.setframerate(RATE)
        w.writeframes(bytes(audio))
    # Bring the voice up to the loudness short-video apps play at (-14 LUFS),
    # so it doesn't sound weak next to the video before it in the feed.
    subprocess.run(
        ["ffmpeg", "-v", "error", "-y", "-i", str(raw),
         "-af", "loudnorm=I=-14:TP=-1.5:LRA=9", "-ar", str(RATE), "-ac", "1",
         str(out / "voiceover.wav")],
        check=True,
    )
    raw.unlink()
    (out / "timings.json").write_text(json.dumps({"lines": timings}, indent=1))
    total = len(audio) / 2 / RATE
    print(f"wrote audio/voiceover.wav ({total:.1f} s) and audio/timings.json")


if __name__ == "__main__":
    main()
