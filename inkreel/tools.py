"""Finding and talking to ffmpeg / ffprobe.

inkreel never bundles ffmpeg. It looks for it on your PATH and stops with the
install command if it isn't there.
"""

import json
import shutil
import subprocess
import sys

INSTALL_HELP = """\
inkreel needs ffmpeg (and ffprobe, which comes with it), but it isn't installed
or isn't on your PATH. Install it, open a new terminal, and try again:

  macOS (Homebrew):   brew install ffmpeg
  Ubuntu / Debian:    sudo apt install ffmpeg
  Windows:            winget install --id Gyan.FFmpeg

Check it worked with:  ffmpeg -version
"""


class MissingFFmpeg(RuntimeError):
    pass


def find_ffmpeg():
    """Return (ffmpeg_path, ffprobe_path) or raise MissingFFmpeg."""
    ffmpeg = shutil.which("ffmpeg")
    ffprobe = shutil.which("ffprobe")
    if not ffmpeg or not ffprobe:
        raise MissingFFmpeg(INSTALL_HELP)
    return ffmpeg, ffprobe


def probe(path, ffprobe=None):
    """Return ffprobe's JSON description of a media file."""
    ffprobe = ffprobe or find_ffmpeg()[1]
    result = subprocess.run(
        [ffprobe, "-v", "error", "-print_format", "json",
         "-show_format", "-show_streams", str(path)],
        capture_output=True, text=True,
    )
    if result.returncode != 0:
        raise ValueError(f"ffprobe could not read {path}: {result.stderr.strip()}")
    return json.loads(result.stdout)


def audio_duration(path, ffprobe=None):
    """Length of an audio file in seconds."""
    info = probe(path, ffprobe)
    if not any(s.get("codec_type") == "audio" for s in info.get("streams", [])):
        raise ValueError(f"{path} has no audio in it")
    return float(info["format"]["duration"])


def eprint(*args):
    print(*args, file=sys.stderr)
