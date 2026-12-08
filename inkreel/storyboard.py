"""Reading and validating storyboard.json.

`load()` never stops at the first problem: it collects every error and
warning so you can fix them all in one go.

  error   = the video can't be built (or would be wrong). `check` fails.
  warning = it will build, but you probably want to look at it.
"""

import json
import math
import re
from dataclasses import dataclass, field, fields, replace
from pathlib import Path

from PIL import Image, UnidentifiedImageError

from inkreel.settings import CAMERAS, FPS, HEIGHT, WIDTH, Settings, setting_names
from inkreel.text import layout

TOLERANCE = 1e-6  # seconds; ignores float noise like 2.9999999


@dataclass
class Shot:
    id: str
    image: Path
    start: float
    end: float
    camera: str = "none"
    text: str = None
    text_start: float = None
    text_end: float = None
    lines: list = field(default_factory=list)
    images: list = field(default_factory=list)  # 2+ images = flipbook
    fps: float = 8.0                            # flipbook drawings per second
    flip: str = "loop"                          # "loop" or "once" (then holds the last)
    sfx: Path = None                            # sound played as the shot starts
    text_size: float = 1.0                      # this card's size vs font_size

    def image_at(self, f):
        """Which image is on screen at frame f (flipbooks cycle through theirs)."""
        if len(self.images) < 2:
            return self.image
        k = int((f - self.first_frame) * self.fps / FPS)
        if self.flip == "once":
            return self.images[min(k, len(self.images) - 1)]
        return self.images[k % len(self.images)]

    @property
    def duration(self):
        return self.end - self.start

    @property
    def first_frame(self):
        return frame_at(self.start)

    @property
    def end_frame(self):
        """One past the shot's last frame."""
        return frame_at(self.end)


@dataclass
class Storyboard:
    path: Path
    shots: list
    voiceover: Path
    ambient: Path = None
    loop: bool = False
    settings: Settings = field(default_factory=Settings)

    @property
    def duration(self):
        return self.shots[-1].end if self.shots else 0.0

    @property
    def total_frames(self):
        return frame_at(self.duration)


@dataclass
class Report:
    errors: list = field(default_factory=list)
    warnings: list = field(default_factory=list)

    @property
    def ok(self):
        return not self.errors


def frame_at(seconds):
    """The frame number a time falls on (shot times are rounded to frames)."""
    return int(math.floor(seconds * FPS + 0.5))


def _is_number(v):
    return isinstance(v, (int, float)) and not isinstance(v, bool) and math.isfinite(v)


def _resolve(base_dir, value):
    p = Path(value).expanduser()
    return p if p.is_absolute() else base_dir / p


def reading_time(text, words_per_second=3.5):
    """Seconds a viewer needs to read `text` comfortably (plus half a second)."""
    return 0.5 + len(text.split()) / words_per_second


# --------------------------------------------------------------------------
# settings


def _load_settings(raw, report):
    settings = Settings()
    if raw is None:
        return settings
    if not isinstance(raw, dict):
        report.errors.append('"settings" must be an object like {"safe_top": 0.15}')
        return settings
    known = setting_names()
    defaults = {f.name: f.default for f in fields(Settings)}
    changes = {}
    for key, value in raw.items():
        if key not in known:
            report.errors.append(
                f'settings: unknown setting "{key}". Valid ones: {", ".join(known)}'
            )
            continue
        if isinstance(defaults[key], bool):
            if not isinstance(value, bool):
                report.errors.append(f"settings.{key} must be true or false")
                continue
        elif isinstance(defaults[key], str):
            if not isinstance(value, str):
                report.errors.append(f"settings.{key} must be text")
                continue
        elif not _is_number(value):
            report.errors.append(f"settings.{key} must be a number")
            continue
        changes[key] = int(value) if key == "font_size" else value
    settings = replace(settings, **changes)

    s = settings
    if not (0 <= s.safe_top < s.safe_bottom <= 1):
        report.errors.append("settings: need 0 <= safe_top < safe_bottom <= 1")
    if not (0 <= s.side_margin < 0.4):
        report.errors.append("settings.side_margin must be between 0 and 0.4")
    if s.text_position not in ("top", "middle", "bottom"):
        report.errors.append('settings.text_position must be "top", "middle" or "bottom"')
    for key in ("ink", "paper", "accent"):
        if not re.fullmatch(r"#[0-9A-Fa-f]{6}", getattr(s, key)):
            report.errors.append(f'settings.{key} must be a colour like "#1B1B1B"')
    if not Path(s.font).expanduser().is_file():
        report.errors.append(f"settings.font: font file not found: {s.font}")
    if not (12 <= s.font_size <= 300):
        report.errors.append("settings.font_size must be between 12 and 300")
    if s.zoom < 1 or s.pan_zoom < 1:
        report.errors.append("settings: zoom and pan_zoom must be 1.0 or more")
    if s.loop_fade < 0:
        report.errors.append("settings.loop_fade can't be negative")
    return settings


# --------------------------------------------------------------------------
# shots


def _load_shot(i, raw, base_dir, report):
    """Parse one shot. Returns a Shot, or None if it's too broken to check further."""
    if not isinstance(raw, dict):
        report.errors.append(f"shot #{i + 1} must be an object with id, image, start, end")
        return None
    sid = raw.get("id")
    label = f"{sid}" if isinstance(sid, str) and sid else f"shot #{i + 1}"
    if not isinstance(sid, str) or not sid.strip():
        report.errors.append(f'{label}: needs an "id" (text, like "S1")')

    known = {"id", "image", "start", "end", "camera", "text", "text_start", "text_end",
             "fps", "flip", "sfx", "text_size"}
    for key in raw:
        if key not in known:
            report.errors.append(f'{label}: unknown field "{key}" (typo?)')

    broken = False
    for key in ("start", "end"):
        if key not in raw:
            report.errors.append(f'{label}: missing "{key}" (seconds)')
            broken = True
        elif not _is_number(raw[key]) or raw[key] < 0:
            report.errors.append(f'{label}: "{key}" must be a number of seconds, 0 or more')
            broken = True
    if broken:
        return None
    start, end = float(raw["start"]), float(raw["end"])
    if end <= start:
        report.errors.append(f"{label}: end ({end:g}) must be after start ({start:g})")
        return None
    if frame_at(end) == frame_at(start):
        report.errors.append(f"{label}: shorter than one frame (1/{FPS} s)")
        return None

    camera = raw.get("camera", "none")
    if camera not in CAMERAS:
        report.errors.append(
            f'{label}: camera "{camera}" is not one of: {", ".join(CAMERAS)}'
        )

    image = raw.get("image")
    images = []
    if isinstance(image, str) and image:
        images = [_resolve(base_dir, image)]
    elif isinstance(image, list) and image and all(isinstance(x, str) and x for x in image):
        images = [_resolve(base_dir, x) for x in image]
    else:
        report.errors.append(
            f'{label}: "image" must be a path, or a list of paths for a flipbook'
        )
    image_path = images[0] if images else None

    text = raw.get("text")
    if text is not None and not isinstance(text, str):
        report.errors.append(f"{label}: text must be a string (use \\n for a line break)")
        text = None
    if text is not None and not text.strip():
        text = None

    shot = Shot(label, image_path, start, end, camera, text, images=images)
    if "fps" in raw:
        if not _is_number(raw["fps"]) or not 1 <= raw["fps"] <= FPS:
            report.errors.append(f'{label}: "fps" must be a number from 1 to {FPS}')
        else:
            shot.fps = float(raw["fps"])
    if "flip" in raw:
        if raw["flip"] not in ("loop", "once"):
            report.errors.append(f'{label}: "flip" must be "loop" or "once"')
        else:
            shot.flip = raw["flip"]
    if ("fps" in raw or "flip" in raw) and len(images) < 2:
        report.warnings.append(f'{label}: "fps"/"flip" only matter for a list of images')
    if "text_size" in raw:
        if not _is_number(raw["text_size"]) or not 0.5 <= raw["text_size"] <= 2.5:
            report.errors.append(f'{label}: "text_size" must be a number from 0.5 to 2.5')
        else:
            shot.text_size = float(raw["text_size"])
    if "sfx" in raw:
        sfx = raw["sfx"]
        if not isinstance(sfx, str) or not sfx:
            report.errors.append(f'{label}: "sfx" must be a sound file path')
        else:
            shot.sfx = _resolve(base_dir, sfx)
            if not shot.sfx.is_file():
                report.errors.append(f"{label}: sfx not found: {shot.sfx}")
    for key in ("text_start", "text_end"):
        if key in raw:
            if text is None:
                report.errors.append(f'{label}: has "{key}" but no text')
            elif not _is_number(raw[key]):
                report.errors.append(f'{label}: "{key}" must be a number of seconds')
            else:
                setattr(shot, key, float(raw[key]))
    if text is not None:
        shot.text_start = start if shot.text_start is None else shot.text_start
        shot.text_end = end if shot.text_end is None else shot.text_end
    return shot


def _image_size(path, shot, report):
    if not path.is_file():
        report.errors.append(f"{shot.id}: image not found: {path}")
        return None
    try:
        with Image.open(path) as im:
            im.verify()
        with Image.open(path) as im:
            return im.size
    except (UnidentifiedImageError, OSError) as err:
        report.errors.append(f"{shot.id}: can't read image {path} ({err})")
        return None


def _check_image(shot, settings, report):
    sizes = {_image_size(p, shot, report) for p in dict.fromkeys(shot.images)}
    sizes.discard(None)
    if not sizes:
        return
    if len(sizes) > 1:
        report.warnings.append(
            f"{shot.id}: flipbook images are different sizes; the picture will jump"
        )
    w, h = min(sizes)
    # How much the picture gets enlarged at the tightest point of its move.
    zoom = {"push_in": settings.zoom, "pull_out": settings.zoom,
            "punch_in": settings.punch + 0.03,
            "pan_left": settings.pan_zoom, "pan_right": settings.pan_zoom}.get(shot.camera, 1.0)
    enlarge = max(WIDTH / w, HEIGHT / h) * zoom
    if enlarge > 1.25:
        need_w, need_h = math.ceil(w * enlarge), math.ceil(h * enlarge)
        report.warnings.append(
            f"{shot.id}: image is {w}x{h}, so it gets enlarged {enlarge:.1f}x and will look soft. "
            f"Aim for at least {need_w}x{need_h}."
        )


def _check_text(shot, settings, report):
    if shot.text is None:
        return
    lay = layout(shot.text, settings, shot.text_size)
    shot.lines = lay.lines
    if lay.too_wide:
        report.errors.append(
            f'{shot.id}: the word "{lay.too_wide}" is too wide for the frame at this text size' 
        )
    if len(lay.lines) > 2:
        report.errors.append(
            f"{shot.id}: text needs {len(lay.lines)} lines on screen; the maximum is 2. "
            f"Shorten it. It wraps as: " + " / ".join(lay.lines)
        )
    elif not lay.fits_band:
        report.errors.append(
            f"{shot.id}: text box is taller than the safe area; lower font_size or widen the safe area"
        )
    ts, te = shot.text_start, shot.text_end
    if ts is None or te is None:
        return
    if ts < shot.start - TOLERANCE or te > shot.end + TOLERANCE:
        report.errors.append(
            f"{shot.id}: text runs {ts:g}-{te:g} s, outside its shot ({shot.start:g}-{shot.end:g} s)"
        )
    elif te <= ts:
        report.errors.append(f"{shot.id}: text_end must be after text_start")
    elif not settings.captions and te - ts < reading_time(shot.text, settings.words_per_second):
        need = reading_time(shot.text, settings.words_per_second)
        report.warnings.append(
            f"{shot.id}: text is on screen {te - ts:.1f} s but needs about "
            f"{need:.1f} s to read. Shorten it or give it more time."
        )


def _check_timeline(shots, report):
    ordered = sorted(shots, key=lambda s: s.start)
    if ordered != shots:
        report.warnings.append("shots are not listed in time order; using them sorted by start")
    if ordered and ordered[0].start > TOLERANCE:
        report.errors.append(
            f"gap: nothing on screen from 0 to {ordered[0].start:g} s (first shot must start at 0)"
        )
    for a, b in zip(ordered, ordered[1:]):
        if b.start < a.end - TOLERANCE:
            report.errors.append(
                f"overlap: {a.id} ends at {a.end:g} s but {b.id} starts at {b.start:g} s"
            )
        elif b.start > a.end + TOLERANCE:
            report.errors.append(
                f"gap: nothing on screen between {a.id} (ends {a.end:g} s) "
                f"and {b.id} (starts {b.start:g} s)"
            )
    seen = set()
    for s in ordered:
        if s.id in seen:
            report.errors.append(f'duplicate shot id "{s.id}"')
        seen.add(s.id)
    return ordered


def _check_pacing(sb, report):
    st = sb.settings
    if sb.duration > st.max_seconds:
        report.warnings.append(
            f"video is {sb.duration:g} s, over the {st.max_seconds:g} s limit "
            f"(target is about {st.target_seconds:g} s)"
        )
    for s in sb.shots:
        if s.camera == "none" and s.duration > 6:
            report.warnings.append(
                f"{s.id}: holds a still for {s.duration:g} s with no camera move. Viewers "
                "scroll away from frozen frames; try push_in, or split it into two shots."
            )


# --------------------------------------------------------------------------
# public


def load(path):
    """Load and validate a storyboard. Returns (Storyboard or None, Report)."""
    path = Path(path)
    report = Report()
    if not path.is_file():
        report.errors.append(f"storyboard not found: {path}")
        return None, report
    try:
        raw = json.loads(path.read_text(encoding="utf-8"))
    except json.JSONDecodeError as err:
        report.errors.append(
            f"{path} is not valid JSON: {err.msg} (line {err.lineno}, column {err.colno})"
        )
        return None, report
    if not isinstance(raw, dict):
        report.errors.append("storyboard must be a JSON object with a \"shots\" list")
        return None, report

    base_dir = path.parent
    known = {"shots", "voiceover", "ambient", "loop", "settings"}
    for key in raw:
        if key not in known:
            report.errors.append(f'unknown top-level field "{key}" (typo?)')

    errors_before = len(report.errors)
    settings = _load_settings(raw.get("settings"), report)
    settings_ok = len(report.errors) == errors_before  # text layout needs sane settings

    voiceover = raw.get("voiceover")
    if not isinstance(voiceover, str) or not voiceover:
        report.errors.append('needs a "voiceover" path')
        voiceover = None
    else:
        voiceover = _resolve(base_dir, voiceover)
        if not voiceover.is_file():
            report.errors.append(f"voiceover not found: {voiceover}")

    ambient = raw.get("ambient")
    if ambient is not None:
        if not isinstance(ambient, str) or not ambient:
            report.errors.append('"ambient" must be a file path (or leave it out)')
            ambient = None
        else:
            ambient = _resolve(base_dir, ambient)
            if not ambient.is_file():
                report.errors.append(f"ambient not found: {ambient}")

    loop = raw.get("loop", False)
    if not isinstance(loop, bool):
        report.errors.append('"loop" must be true or false (no quotes)')
        loop = False

    raw_shots = raw.get("shots")
    if not isinstance(raw_shots, list) or not raw_shots:
        report.errors.append('needs a "shots" list with at least one shot')
        return None, report

    shots = [s for i, r in enumerate(raw_shots) if (s := _load_shot(i, r, base_dir, report))]
    shots = _check_timeline(shots, report)
    for shot in shots:
        _check_image(shot, settings, report)
        if settings_ok:
            _check_text(shot, settings, report)

    sb = Storyboard(path, shots, voiceover, ambient, loop, settings)
    if shots:
        if loop and settings.loop_fade > shots[-1].duration:
            report.errors.append(
                f"loop: loop_fade ({settings.loop_fade:g} s) is longer than the last shot"
            )
        _check_pacing(sb, report)
    return sb, report


def check_audio(sb, report, durations):
    """Compare audio lengths (seconds) with the video. `durations` maps Path -> seconds."""
    vo = durations.get(sb.voiceover)
    if vo is not None:
        if vo > sb.duration + 0.25:
            report.warnings.append(
                f"voiceover is {vo:.1f} s but the video is {sb.duration:g} s: the last "
                f"{vo - sb.duration:.1f} s of speech will be cut off"
            )
        elif vo < sb.duration - 1.0:
            report.warnings.append(
                f"voiceover ends at {vo:.1f} s, {sb.duration - vo:.1f} s before the video ends"
            )
