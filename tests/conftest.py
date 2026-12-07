"""Shared test helpers: build a throwaway project in a temp folder."""

import json
import sys
from pathlib import Path

import pytest
from PIL import Image

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))

STARTER = [
    {"id": "S1", "image": "stills/s1.png", "start": 0, "end": 3, "camera": "push_in",
     "text": "Desk. Blank page. Nothing."},
    {"id": "S2", "image": "stills/s2.png", "start": 3, "end": 8, "camera": "pan_right",
     "text": "Ten minutes later..."},
    {"id": "S3", "image": "stills/s3.png", "start": 8, "end": 17, "camera": "none",
     "text": "Stanford, 2014 - one experiment"},
    {"id": "S4", "image": "stills/s4.png", "start": 17, "end": 24, "camera": "pull_out"},
    {"id": "S5", "image": "stills/s5.png", "start": 24, "end": 28, "camera": "none",
     "text": "Catch it before it dries."},
]


@pytest.fixture
def project(tmp_path):
    """Returns make(shots=None, image_size=(1242, 2208), **top_level) -> storyboard path."""

    def make(shots=None, image_size=(1242, 2208), **top):
        shots = json.loads(json.dumps(STARTER if shots is None else shots))
        (tmp_path / "stills").mkdir(exist_ok=True)
        (tmp_path / "audio").mkdir(exist_ok=True)
        for i in range(1, 6):
            p = tmp_path / "stills" / f"s{i}.png"
            if not p.exists():
                Image.new("RGB", image_size, (40 * i, 90, 120)).save(p)
        for name in ("voiceover.wav", "ambient.mp3"):
            (tmp_path / "audio" / name).write_bytes(b"")  # content only matters for build
        data = {"voiceover": "audio/voiceover.wav", "ambient": "audio/ambient.mp3",
                "loop": True, "shots": shots}
        data.update(top)
        data = {k: v for k, v in data.items() if v is not None}
        path = tmp_path / "storyboard.json"
        path.write_text(json.dumps(data, indent=2))
        return path

    return make
