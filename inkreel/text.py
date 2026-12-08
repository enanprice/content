"""Text layout (used by `check`) and drawing (used by `build`).

Text is wrapped to fit the safe area's width in the real font, so "max 2
lines" means 2 lines as they will actually appear on screen. You can force a
line break with a newline ("\\n" in JSON). Words between *asterisks* are
inked in the accent colour, for emphasis.
"""

from dataclasses import dataclass
from functools import lru_cache

from PIL import Image, ImageDraw, ImageFilter, ImageFont

from inkreel.settings import HEIGHT, WIDTH


@lru_cache(maxsize=8)
def load_font(path, size):
    return ImageFont.truetype(path, size)


@dataclass
class Layout:
    lines: list
    box_w: int
    box_h: int
    x: int  # top-left of the paper box
    y: int
    pad_x: int
    pad_y: int
    line_h: int


def plain(text):
    """Text as it appears on screen (emphasis markers removed)."""
    return text.replace("*", "")


def wrap(text, font, max_width):
    """Split text into lines no wider than max_width (pixels).

    Returns (lines, too_wide_word). too_wide_word is a single word that can't
    fit on a line by itself, or None.
    """
    lines = []
    for paragraph in text.strip().split("\n"):
        words = paragraph.split()
        if not words:
            continue
        greedy = []
        line = words[0]
        for word in words[1:]:
            candidate = f"{line} {word}"
            if font.getlength(plain(candidate)) <= max_width:
                line = candidate
            else:
                greedy.append(line)
                line = word
        greedy.append(line)
        if len(greedy) == 2:
            greedy = _balance(words, font, max_width) or greedy
        lines.extend(greedy)
    too_wide = next(
        (plain(w) for line in lines for w in line.split() if font.getlength(plain(w)) > max_width),
        None
    )
    return lines, too_wide


def _balance(words, font, max_width):
    """Best 2-line split: lines as close to equal width as possible.

    Greedy wrapping gives "Stanford, 2014 - one / experiment" (a lonely word
    on line two). Balanced gives "Stanford, 2014 - / one experiment".
    """
    best = None
    for i in range(1, len(words)):
        a, b = " ".join(words[:i]), " ".join(words[i:])
        wa, wb = font.getlength(plain(a)), font.getlength(plain(b))
        if max(wa, wb) > max_width:
            continue
        if best is None or max(wa, wb) < best[0]:
            best = (max(wa, wb), [a, b])
    return best[1] if best else None


def layout(text, settings, size_scale=1.0):
    """Work out the lines and where the paper box goes in the frame.

    size_scale enlarges one card (a shot's "text_size"), e.g. 1.3 for a hook.
    """
    size = round(settings.font_size * size_scale)
    font = load_font(settings.font, size)
    scale = size / 84
    pad_x, pad_y = round(44 * scale), round(26 * scale)
    line_h = round(size * 1.12)

    max_box_w = WIDTH * (1 - 2 * settings.side_margin)
    lines, too_wide = wrap(text, font, max_box_w - 2 * pad_x)

    text_w = max((font.getlength(plain(line)) for line in lines), default=0)
    box_w = round(text_w + 2 * pad_x)
    box_h = len(lines) * line_h + 2 * pad_y

    band_top = settings.safe_top * HEIGHT
    band_bottom = settings.safe_bottom * HEIGHT
    if settings.text_position == "top":
        y = band_top
    elif settings.text_position == "bottom":
        y = band_bottom - box_h
    else:
        y = (band_top + band_bottom - box_h) / 2
    x = (WIDTH - box_w) / 2
    result = Layout(lines, box_w, box_h, round(x), round(y), pad_x, pad_y, line_h)
    result.too_wide = too_wide
    result.fits_band = box_h <= band_bottom - band_top
    return result


# --------------------------------------------------------------------------
# drawing

SHADOW_BLUR = 14
SHADOW_OFFSET = 8
SHADOW_ALPHA = 80  # out of 255


def render_card(text, settings, size_scale=1.0):
    """Draw the paper box with its text and a soft shadow, as a transparent image.

    Returns (image, left, top): where to paste it in the frame.
    """
    lay = layout(text, settings, size_scale)
    size = round(settings.font_size * size_scale)
    font = load_font(settings.font, size)
    margin = SHADOW_BLUR * 2 + SHADOW_OFFSET
    w, h = lay.box_w + 2 * margin, lay.box_h + 2 * margin
    radius = round(22 * size / 84)

    shadow = Image.new("RGBA", (w, h), (0, 0, 0, 0))
    ImageDraw.Draw(shadow).rounded_rectangle(
        (margin, margin + SHADOW_OFFSET, margin + lay.box_w, margin + lay.box_h + SHADOW_OFFSET),
        radius=radius, fill=(0, 0, 0, SHADOW_ALPHA),
    )
    card = shadow.filter(ImageFilter.GaussianBlur(SHADOW_BLUR))

    draw = ImageDraw.Draw(card)
    draw.rounded_rectangle(
        (margin, margin, margin + lay.box_w, margin + lay.box_h),
        radius=radius, fill=settings.paper,
    )
    emphasis = False
    for i, line in enumerate(lay.lines):
        cy = margin + lay.pad_y + lay.line_h * (i + 0.5)
        x = w / 2 - font.getlength(plain(line)) / 2
        # Draw the line in runs, switching to the accent colour inside *...*
        for k, run in enumerate(line.split("*")):
            if k:
                emphasis = not emphasis
            if run:
                color = settings.accent if emphasis else settings.ink
                draw.text((x, cy), run, font=font, fill=color, anchor="lm")
                x += font.getlength(run)
    return card, lay.x - margin, lay.y - margin
