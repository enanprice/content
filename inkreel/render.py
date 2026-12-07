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

from inkreel.camera import Still, view_at
from inkreel.settings import FPS, HEIGHT, WIDTH

OUT_DIR = Path("out")
OUT_FILE = OUT_DIR / "video.mp4"


class BuildError(RuntimeError):
    pass


def frames(sb):
    """Yield every frame of the video, in order, as an RGB Pillow image."""
    stills = {}
    for shot in sb.shots:
        if shot.image not in stills:
            stills[shot.image] = Still(shot.image, sb.settings, sb.settings.paper)
        still = stills[shot.image]
        n = shot.end_frame - shot.first_frame
        static = None
        for i in range(n):
            if shot.camera == "none":
                static = static or still.render(view_at("none", 0, still, sb.settings))
                yield static
            else:
                p = i / (n - 1) if n > 1 else 0.0  # first frame = start pose, last = end pose
                yield still.render(view_at(shot.camera, p, still, sb.settings))


def encode_command(ffmpeg, sb, partial):
    video_in = ["-f", "rawvideo", "-pix_fmt", "rgb24", "-s", f"{WIDTH}x{HEIGHT}",
                "-r", str(FPS), "-i", "pipe:0"]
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
            *video_in, *video_out,
            "-t", f"{sb.total_frames / FPS:.6f}",
            "-movflags", "+faststart", str(partial)]


def _safe_output(sb):
    """Make sure we only ever write inside out/, and never onto an input file."""
    OUT_DIR.mkdir(exist_ok=True)
    out = OUT_FILE.resolve()
    inputs = {p.resolve() for p in [sb.path, sb.voiceover, sb.ambient,
                                    *(s.image for s in sb.shots)] if p}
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
