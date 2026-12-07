"""Slow zooms and pans on a still ("Ken Burns" moves).

Each still is scaled to *cover* the 1080x1920 frame (like a phone wallpaper
set to "fill"). The camera is a window onto that picture with two knobs:
zoom (1.0 = whole frame, 1.12 = 12% closer) and where its centre is.

Frames are drawn with Pillow using sub-pixel positioning, so even a very slow
move glides instead of stepping one whole pixel at a time (the shake you get
from ffmpeg's built-in zoompan filter).
"""

import math
from dataclasses import dataclass

from PIL import Image, ImageOps

from inkreel.settings import HEIGHT, WIDTH


def ease_in_out(p):
    """0 -> 1, starting and ending slowly (a half cosine wave)."""
    p = min(1.0, max(0.0, p))
    return 0.5 - 0.5 * math.cos(math.pi * p)


@dataclass
class View:
    zoom: float
    cx: float  # centre of the window, in cover-scaled pixels
    cy: float


class Still:
    """One image, prepared once and then rendered at any camera position."""

    def __init__(self, path, settings, background="#F4EFE6"):
        with Image.open(path) as im:
            im = ImageOps.exif_transpose(im)  # respect phone-photo rotation
            if im.mode in ("RGBA", "LA", "P"):
                im = im.convert("RGBA")
                flat = Image.new("RGBA", im.size, background)
                flat.alpha_composite(im)
                im = flat
            im = im.convert("RGB")
        w, h = im.size
        self.cover = max(WIDTH / w, HEIGHT / h)  # original px -> cover px
        self.cover_w, self.cover_h = w * self.cover, h * self.cover

        # Shrink big images once, with a high-quality filter, to about the
        # detail the tightest zoom needs. Per-frame resampling is then always
        # a small change in size, which keeps edges clean.
        max_zoom = max(settings.zoom, settings.pan_zoom, settings.punch + 0.03)
        pre = min(1.0, self.cover * max_zoom)
        if pre < 1.0:
            im = im.resize((max(1, round(w * pre)), max(1, round(h * pre))), Image.LANCZOS)
        self.pre = im.width / w  # original px -> prepared px
        self.image = im

    def render(self, view):
        """Return the 1080x1920 frame the camera sees."""
        z = view.zoom
        k = self.pre / self.cover  # cover px -> prepared px
        left = view.cx - WIDTH / (2 * z)
        top = view.cy - HEIGHT / (2 * z)
        scale = k / z
        data = (scale, 0, left * k, 0, scale, top * k)
        return self.image.transform((WIDTH, HEIGHT), Image.AFFINE, data, Image.BICUBIC)


def ease_out(p):
    p = min(1.0, max(0.0, p))
    return 1 - (1 - p) ** 3


def view_at(camera, p, still, settings, duration=1.0):
    """Camera window at progress p (0 = first frame of the shot, 1 = last).

    duration (seconds) only matters for punch_in, whose snap has a fixed length.
    """
    e = ease_in_out(p)
    cx, cy = still.cover_w / 2, still.cover_h / 2
    if camera == "punch_in":
        # Snap in fast (ease-out), then keep creeping closer so it never freezes.
        t = p * duration
        snap = min(settings.punch_time, duration / 2)
        if t < snap:
            return View(1 + (settings.punch - 1) * ease_out(t / snap), cx, cy)
        rest = (t - snap) / max(1e-9, duration - snap)
        return View(settings.punch + 0.03 * rest, cx, cy)
    if camera == "push_in":
        return View(1 + (settings.zoom - 1) * e, cx, cy)
    if camera == "pull_out":
        return View(settings.zoom - (settings.zoom - 1) * e, cx, cy)
    if camera in ("pan_left", "pan_right"):
        z = settings.pan_zoom
        half = WIDTH / (2 * z)
        lo, hi = half, still.cover_w - half  # centre positions that keep the window on the image
        limit = settings.pan_max_travel * WIDTH / z
        if hi - lo > limit:  # very wide image: a slow, centred pan
            mid = (lo + hi) / 2
            lo, hi = mid - limit / 2, mid + limit / 2
        a, b = (lo, hi) if camera == "pan_right" else (hi, lo)
        return View(z, a + (b - a) * e, cy)
    return View(1.0, cx, cy)


def window(view):
    """The (left, top, right, bottom) of the visible area in cover pixels."""
    w, h = WIDTH / view.zoom, HEIGHT / view.zoom
    return (view.cx - w / 2, view.cy - h / 2, view.cx + w / 2, view.cy + h / 2)
