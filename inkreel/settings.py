"""Every number you might want to tweak, in one place.

You don't have to edit this file. Any storyboard can override these with a
"settings" block, for example:

    "settings": {"safe_top": 0.18, "font_size": 92}
"""

from dataclasses import dataclass, fields
from pathlib import Path

FONT_DIR = Path(__file__).parent / "fonts"

# Fixed output format (what every short-video platform accepts).
WIDTH = 1080
HEIGHT = 1920
FPS = 30

CAMERAS = ("push_in", "pull_out", "punch_in", "pan_left", "pan_right", "none")


@dataclass
class Settings:
    # Text safe area, as fractions of frame height and width. Phone apps cover
    # the top (account name) and bottom (caption, buttons) of the video.
    safe_top: float = 0.15
    safe_bottom: float = 0.70
    side_margin: float = 0.08
    # Where the text box sits inside the safe area: "top", "middle", "bottom".
    text_position: str = "top"

    font: str = str(FONT_DIR / "PatrickHand-Regular.ttf")
    font_size: int = 84
    ink: str = "#1B1B1B"
    paper: str = "#F4EFE6"
    accent: str = "#B83A2E"  # colour for *emphasised* words

    # Camera: how far push_in/pull_out zoom (1.12 = 12% closer), how much a
    # pan is zoomed in so it has room to slide, and the longest a pan may
    # travel as a fraction of frame width (keeps pans slow).
    zoom: float = 1.12
    pan_zoom: float = 1.15
    pan_max_travel: float = 0.30
    # punch_in: snaps this close in the first `punch_time` seconds, then drifts.
    punch: float = 1.10
    punch_time: float = 0.25

    ambient_db: float = -20.0
    sfx_db: float = -12.0  # sound effects, relative to their files (keep under the voice)
    loop_fade: float = 0.5  # seconds the last shot takes to fade into frame 1

    # Reading speed `check` assumes for text cards (words per second).
    words_per_second: float = 3.5
    # true = your text is a caption of the voiceover (viewers hear it while
    # they read), so `check` skips the reading-speed warning.
    captions: bool = False

    target_seconds: float = 28.0
    max_seconds: float = 45.0


def setting_names():
    return [f.name for f in fields(Settings)]
