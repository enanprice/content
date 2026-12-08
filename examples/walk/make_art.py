"""Draw every scene for the "take a walk" video, plus its sound effects.

    python examples/walk/make_art.py            # skips files that already exist
    python examples/walk/make_art.py --force    # redraw everything this script makes

Single pictures go to stills/<name>.png. Animated scenes (flipbooks) go to
stills/<name>/00.png, 01.png, ... Sound effects go to sfx/<name>.wav.

Everything is drawn in code, ink-on-paper style, so it runs offline. Real
people are drawn as recognisable cartoons (Darwin's beard, Beethoven's
hair, Jobs's black turtleneck) and labelled by name.
"""

import math
import random
import struct
import sys
import wave
from pathlib import Path

from PIL import Image, ImageDraw, ImageFont

HERE = Path(__file__).resolve().parent
FONT = HERE.parents[1] / "inkreel" / "fonts" / "PatrickHand-Regular.ttf"
W, H = 1242, 2208      # 9:16 with room for camera moves
SS = 2                 # draw at 2x, shrink at the end: smooth edges
GROUND = 1720          # feet line for full-body scenes (78% down)
WALK_FRAMES = 8        # one full stride cycle

INK = (27, 27, 27)
PAPER = (244, 239, 230)
SHEET = (252, 250, 245)
BLUE = (36, 62, 120)
RED = (184, 58, 46)
SKIN = (241, 201, 165)
WALL = (233, 223, 207)
WOOD = (150, 108, 70)
SKY = (207, 227, 234)
GRASS = (130, 168, 104)
GRASS_DARK = (98, 135, 80)
PATH = (222, 205, 170)
BULB = (250, 214, 92)

FORCE = "--force" in sys.argv


# ---------------------------------------------------------------------------
# canvas


def font(size):
    return ImageFont.truetype(str(FONT), int(size * SS))


def shade(c, k):
    return tuple(max(0, min(255, int(v * k))) for v in c)


class Canvas:
    """Coordinates are final pixels; drawing happens at SS x for anti-aliasing."""

    def __init__(self, bg=PAPER, w=W, h=H):
        self.w, self.h = w, h
        self.img = Image.new("RGB", (w * SS, h * SS), bg)
        self.d = ImageDraw.Draw(self.img)

    def _p(self, pts):
        return [(x * SS, y * SS) for x, y in pts]

    def line(self, pts, fill=INK, width=7):
        self.d.line(self._p(pts), fill=fill, width=int(width * SS), joint="curve")
        r = width * SS / 2
        for x, y in (pts[0], pts[-1]):  # round caps
            self.d.ellipse((x * SS - r, y * SS - r, x * SS + r, y * SS + r), fill=fill)

    def limb(self, pts, color, width):
        """A rounded, ink-outlined limb (arm, leg) through the given joints."""
        self.line(pts, INK, width + 10)
        self.line(pts, color, width)

    def poly(self, pts, fill=None, outline=INK, width=7):
        if fill:
            self.d.polygon(self._p(pts), fill=fill)
        if outline:
            self.line(list(pts) + [pts[0]], outline, width)

    def rect(self, box, fill=None, outline=INK, width=7, radius=0):
        x0, y0, x1, y1 = box
        self.d.rounded_rectangle((x0 * SS, y0 * SS, x1 * SS, y1 * SS), radius=radius * SS,
                                 fill=fill, outline=outline if width else None,
                                 width=int(width * SS) if outline else 0)

    def circle(self, cx, cy, r, fill=None, outline=INK, width=7):
        self.d.ellipse(((cx - r) * SS, (cy - r) * SS, (cx + r) * SS, (cy + r) * SS),
                       fill=fill, outline=outline if outline else None,
                       width=int(width * SS) if outline else 0)

    def ellipse(self, box, fill=None, outline=INK, width=7):
        x0, y0, x1, y1 = box
        self.d.ellipse((x0 * SS, y0 * SS, x1 * SS, y1 * SS), fill=fill,
                       outline=outline if outline else None,
                       width=int(width * SS) if outline else 0)

    def pie(self, cx, cy, r, start, end, fill):
        self.d.pieslice(((cx - r) * SS, (cy - r) * SS, (cx + r) * SS, (cy + r) * SS),
                        start, end, fill=fill)

    def arc(self, cx, cy, r, start, end, fill=INK, width=6):
        self.d.arc(((cx - r) * SS, (cy - r) * SS, (cx + r) * SS, (cy + r) * SS),
                   start, end, fill=fill, width=int(width * SS))

    def text(self, xy, s, size, fill=INK, anchor="mm"):
        self.d.text((xy[0] * SS, xy[1] * SS), s, font=font(size), fill=fill, anchor=anchor)

    def zoom(self, z, focus):
        """Crop in around `focus` by z and fill the frame again (a tighter shot).

        Works on the 2x image, so it stays sharp. Returns a function that maps
        old coordinates to new ones, for drawing overlays after the zoom.
        """
        cw, ch = self.w / z, self.h / z
        left = min(max(0, focus[0] - cw / 2), self.w - cw)
        top = min(max(0, focus[1] - ch / 2), self.h - ch)
        box = tuple(int(v * SS) for v in (left, top, left + cw, top + ch))
        self.img = self.img.crop(box).resize((self.w * SS, self.h * SS), Image.LANCZOS)
        self.d = ImageDraw.Draw(self.img)
        return lambda x, y: ((x - left) * z, (y - top) * z)

    def save(self, path):
        path.parent.mkdir(parents=True, exist_ok=True)
        self.img.resize((self.w, self.h), Image.LANCZOS).save(path, optimize=True)


# ---------------------------------------------------------------------------
# people (side view, facing right)


def polar(origin, angle_deg, length):
    """Point `length` away from origin; angle 0 = straight down, positive = forward."""
    a = math.radians(angle_deg)
    return (origin[0] + length * math.sin(a), origin[1] + length * math.cos(a))


class Look:
    def __init__(self, shirt=(84, 120, 170), trousers=(60, 66, 80), shoes=INK,
                 skin=SKIN, hair="short", hair_color=(70, 50, 35), coat=None,
                 glasses=False, stubble=False, stick=False, paper=False):
        self.__dict__.update(locals())
        del self.__dict__["self"]


EVERYONE = Look()
JOBS = Look(shirt=(28, 28, 30), trousers=(70, 96, 140), shoes=(150, 150, 150),
            hair="short", hair_color=(120, 115, 110), glasses=True, stubble=True)
FRIEND = Look(shirt=(190, 120, 80), trousers=(90, 80, 70), hair="short",
              hair_color=(40, 30, 25))
DARWIN = Look(shirt=(60, 55, 50), trousers=(55, 50, 48), coat=(48, 44, 42),
              hair="bald_beard", hair_color=(236, 234, 228), stick=True)
BEETHOVEN = Look(shirt=(240, 236, 228), trousers=(50, 50, 60), coat=(52, 60, 82),
                 hair="wild", hair_color=(78, 72, 70), paper=True)


def head(c, cx, cy, r, look, mood="calm"):
    if look.hair == "wild":  # big storm of hair behind the head
        rng = random.Random(7)
        pts = []
        for k in range(26):
            a = math.radians(95 + k * 11)
            rr = r * rng.uniform(1.25, 1.55)
            pts.append((cx + rr * math.cos(a) - r * 0.15, cy + rr * math.sin(a) - r * 0.1))
        c.poly([(cx, cy + r * 0.5)] + pts, fill=look.hair_color, width=6)
    c.circle(cx, cy, r, fill=look.skin, width=7)
    if look.hair == "short":
        c.pie(cx, cy, r, 125, 345, look.hair_color)
        c.arc(cx, cy, r, 125, 345, INK, 7)
    elif look.hair == "bald_beard":
        c.pie(cx, cy, r, 140, 205, look.hair_color)  # white fringe at the back
        beard = [(cx - r * 0.15, cy + r * 0.1), (cx + r * 0.85, cy + r * 0.25),
                 (cx + r * 0.9, cy + r * 1.0), (cx + r * 0.55, cy + r * 2.0),
                 (cx + r * 0.1, cy + r * 2.2), (cx - r * 0.3, cy + r * 1.3)]
        c.poly(beard, fill=look.hair_color, width=6)
        c.line([(cx + r * 0.35, cy - r * 0.32), (cx + r * 0.75, cy - r * 0.38)], (236, 234, 228), 12)
    elif look.hair == "wild":
        c.pie(cx, cy, r * 1.02, 150, 330, look.hair_color)
    # face
    ex, ey = cx + r * 0.5, cy - r * 0.12
    if mood == "tired":
        c.line([(ex - 14, ey), (ex + 14, ey)], INK, 6)
        c.arc(ex, ey + 8, 14, 20, 160, INK, 3)
    elif mood == "bright":
        c.circle(ex, ey, 9, fill=INK, outline=None)
        c.arc(cx + r * 0.55, cy + r * 0.35, r * 0.28, 10, 120, INK, 6)  # smile
    else:
        c.circle(ex, ey, 8, fill=INK, outline=None)
    if look.glasses:
        c.circle(ex + 4, ey, 22, outline=INK, width=5)
        c.line([(ex - 18, ey - 2), (cx - r * 0.1, ey - 6)], INK, 4)
    if look.stubble:
        rng = random.Random(3)
        for _ in range(22):
            a = math.radians(rng.uniform(10, 80))
            rr = r * rng.uniform(0.7, 0.9)
            c.circle(cx + rr * math.cos(a), cy + rr * math.sin(a), 2.5, fill=(110, 105, 100), outline=None)
    c.line([(cx + r * 0.92, cy + r * 0.02), (cx + r * 1.08, cy + r * 0.22), (cx + r * 0.9, cy + r * 0.3)], INK, 5)
    if look.hair != "bald_beard" and mood == "calm":
        c.line([(cx + r * 0.45, cy + r * 0.55), (cx + r * 0.7, cy + r * 0.52)], INK, 5)
    c.arc(cx - r * 0.12, cy + r * 0.05, r * 0.2, 90, 270, INK, 5)  # ear


def walker(c, x, phase, look=EVERYONE, scale=1.15, ground=GROUND, mood="calm", lean=6):
    """Full-body person mid-stride. phase 0..2*pi is one full stride."""
    s = scale
    thigh, shin = 200 * s, 195 * s
    legs = []
    for ph, back in ((phase + math.pi, True), (phase, False)):
        a = 28 * math.sin(ph)
        bend = 50 * max(0.0, math.cos(ph))
        legs.append((a, a - bend, back))
    # lift the hips so the lowest foot touches the ground
    drop = max(thigh * math.cos(math.radians(a1)) + shin * math.cos(math.radians(a2))
               for a1, a2, _ in legs)
    hip = (x, ground - drop - 14 * s)
    shoulder = polar(hip, 180 - lean, 250 * s)
    arm_swing = [(-24 * math.sin(phase + math.pi * (0 if back else 1)), back)
                 for _, _, back in legs]
    torso_w = 86 * s

    def leg(a1, a2, back):
        knee = polar(hip, a1, thigh)
        ankle = polar(knee, a2, shin)
        color = shade(look.trousers, 0.78) if back else look.trousers
        c.limb([hip, knee, ankle], color, 38 * s)
        toe = (ankle[0] + 50 * s, ankle[1] + 4 * s)
        c.poly([(ankle[0] - 20 * s, ankle[1] - 16 * s), (toe[0], toe[1] - 14 * s),
                (toe[0] + 8 * s, toe[1] + 10 * s), (ankle[0] - 22 * s, ankle[1] + 12 * s)],
               fill=shade(look.shoes, 0.8) if back else look.shoes, width=6)

    def arm(swing, back):
        elbow = polar(shoulder, swing, 145 * s)
        hand = polar(elbow, swing + 28, 135 * s)
        color = shade(look.coat or look.shirt, 0.78) if back else (look.coat or look.shirt)
        c.limb([shoulder, elbow, hand], color, 30 * s)
        c.circle(hand[0], hand[1], 17 * s, fill=look.skin, width=5)
        return hand

    arm(*arm_swing[0])
    leg(*legs[0])
    # torso (and coat tails)
    body = look.coat or look.shirt
    c.line([hip, shoulder], INK, torso_w + 12)
    c.line([hip, shoulder], body, torso_w)
    if look.coat:
        tail = [(hip[0] - 46 * s, hip[1] - 20 * s), (hip[0] + 44 * s, hip[1] - 20 * s),
                (hip[0] + 40 * s, hip[1] + 130 * s), (hip[0] - 52 * s, hip[1] + 120 * s)]
        c.poly(tail, fill=body, width=7)
        if look.hair == "wild":  # Beethoven's white cravat
            c.poly([(shoulder[0] + 10 * s, shoulder[1] - 6 * s), (shoulder[0] + 44 * s, shoulder[1] + 4 * s),
                    (shoulder[0] + 26 * s, shoulder[1] + 60 * s)], fill=look.shirt, width=5)
    if look.paper:  # music paper sticking out of the coat pocket
        px, py = hip[0] - 30 * s, hip[1] + 10 * s
        c.poly([(px, py), (px + 40 * s, py - 70 * s), (px + 80 * s, py - 56 * s), (px + 44 * s, py + 14 * s)],
               fill=SHEET, width=5)
        for k in range(3):
            c.line([(px + (10 + k * 8) * s, py - (10 + k * 18) * s), (px + (52 + k * 8) * s, py - (4 + k * 18) * s)], INK, 3)
    leg(*legs[1])
    hand = arm(*arm_swing[1])
    if look.stick:  # Darwin's walking stick
        tip = (hand[0] + 60 * s, ground)
        c.line([(hand[0] - 6 * s, hand[1] - 40 * s), tip], (95, 70, 45), 12 * s)
        c.line([(hand[0] - 6 * s, hand[1] - 40 * s), tip], INK, 4)
    hx, hy = polar(shoulder, 180 - lean * 1.5, 90 * s)
    head(c, hx, hy, 62 * s, look, mood)
    return (hx, hy - 62 * s)  # top of head


def sitter(c, x, look=EVERYONE, chair_y=1420, slump=0.0, mood="tired", hand_on_head=True):
    """Person sitting on a chair at a desk to their right. slump 0..1."""
    hip = (x, chair_y)
    knee = (x + 190, chair_y + 10)
    ankle = (x + 200, chair_y + 290)
    shoulder = polar(hip, 180 - 8 - 30 * slump, 250)
    c.rect((x - 110, chair_y + 20, x + 60, chair_y + 50), fill=(90, 70, 55), width=6)
    c.line([(x - 90, chair_y + 50), (x - 90, chair_y + 300)], INK, 12)
    c.line([(x + 40, chair_y + 50), (x + 40, chair_y + 300)], INK, 12)
    c.line([(x - 100, chair_y + 20), (x - 120, chair_y - 260)], INK, 16)
    c.limb([hip, knee, ankle], shade(look.trousers, 0.78), 38)
    c.limb([hip, (knee[0] + 10, knee[1] - 6), (ankle[0] + 16, ankle[1])], look.trousers, 38)
    c.poly([(ankle[0] - 4, ankle[1] - 16), (ankle[0] + 76, ankle[1] - 12), (ankle[0] + 80, ankle[1] + 12),
            (ankle[0] - 8, ankle[1] + 12)], fill=look.shoes, width=6)
    c.line([hip, shoulder], INK, 98)
    c.line([hip, shoulder], look.shirt, 86)
    hx, hy = polar(shoulder, 180 - 14 - 40 * slump, 92)
    if hand_on_head:
        elbow = (shoulder[0] + 150, chair_y - 130)
        hand = (hx + 30, hy + 60)
        head(c, hx, hy, 62, look, mood)
        c.limb([shoulder, elbow, hand], look.shirt, 30)
        c.circle(hand[0], hand[1], 18, fill=look.skin, width=5)
        return hx, hy
    else:
        elbow = (shoulder[0] + 120, chair_y - 60)
        hand = (shoulder[0] + 250, chair_y - 120)
        c.limb([shoulder, elbow, hand], look.shirt, 30)
        c.circle(hand[0], hand[1], 18, fill=look.skin, width=5)
        head(c, hx, hy, 62, look, mood)
        return hx, hy


def label(c, x, y, name, pointer=None):
    """A handwritten name tag with an arrow."""
    f = font(64)
    w = f.getlength(name) / SS
    c.rect((x - w / 2 - 28, y - 46, x + w / 2 + 28, y + 46), fill=SHEET, width=6, radius=14)
    c.text((x, y), name, 64)
    if pointer:
        c.line([(x, y + 46), pointer], INK, 6)
        px, py = pointer
        c.line([(px - 16, py - 22), (px, py), (px + 18, py - 20)], INK, 6)


# ---------------------------------------------------------------------------
# backgrounds


def office(c):
    c.rect((0, 0, W, H), fill=WALL, outline=None, width=0)
    c.rect((0, GROUND, W, H), fill=(196, 178, 152), outline=None, width=0)
    c.line([(0, GROUND), (W, GROUND)], INK, 7)
    # framed picture on the wall (decor, mid-height)
    c.rect((140, 760, 420, 960), fill=SHEET, width=7, radius=6)
    c.poly([(170, 930), (250, 840), (310, 900), (350, 860), (400, 930)], fill=(170, 190, 150), width=5)


def desk(c, page_marks=0):
    c.rect((760, 1300, 1242, 1340), fill=WOOD, width=7)
    c.line([(800, 1340), (800, GROUND)], INK, 16)
    c.line([(1200, 1340), (1200, GROUND)], INK, 16)
    c.poly([(840, 1300), (1080, 1300), (1100, 1282), (860, 1282)], fill=SHEET, width=5)  # page
    c.rect((1110, 1200, 1170, 1300), fill=(230, 226, 216), width=6, radius=10)          # mug
    c.arc(1170, 1250, 24, 270, 90, INK, 6)


def outdoors(c, phase=0.0, stride=260, path_color=PATH, trees=True, gravel=False):
    """Sky, hills, a path. Ground details slide left with the stride so walking reads."""
    c.rect((0, 0, W, H), fill=SKY, outline=None, width=0)
    c.poly([(0, 1250), (300, 1120), (700, 1200), (1000, 1100), (W, 1160), (W, GROUND), (0, GROUND)],
           fill=GRASS, outline=None)
    c.line([(0, 1250), (300, 1120), (700, 1200), (1000, 1100), (W, 1160)], INK, 6)
    if trees:
        for tx, ty, r in ((160, 1080, 120), (1080, 1020, 150), (560, 1110, 90)):
            c.line([(tx, ty), (tx, ty + 230)], (110, 80, 55), 22)
            c.circle(tx, ty - r * 0.4, r, fill=GRASS_DARK, width=6)
    c.rect((0, GROUND - 40, W, H), fill=path_color, outline=None, width=0)
    c.line([(0, GROUND - 40), (W, GROUND - 40)], INK, 6)
    c.rect((0, GROUND + 120, W, H), fill=GRASS, outline=None, width=0)
    c.line([(0, GROUND + 120), (W, GROUND + 120)], INK, 6)
    shift = -(phase / (2 * math.pi)) * stride
    rng = random.Random(11)
    marks = [(rng.uniform(0, stride), rng.uniform(GROUND - 20, GROUND + 100)) for _ in range(9 if gravel else 3)]
    for rep in range(-1, W // stride + 2):
        for mx, my in marks:
            x = mx + rep * stride + shift
            if gravel:
                c.circle(x, my, 6, fill=(160, 150, 130), outline=None)
            else:
                c.line([(x, my), (x + 40, my)], shade(path_color, 0.8), 5)


# ---------------------------------------------------------------------------
# scenes. Each function draws one picture; flipbooks take a frame index.


def phase_of(i, frames=WALK_FRAMES):
    return 2 * math.pi * (i % frames) / frames


DESK_ZOOM, DESK_FOCUS = 1.45, (760, 1220)  # tight shot of the person at the desk


def scene_desk_stuck(i):
    """Slumped at the desk. Thought bubble with dots that 'boil' (2 frames)."""
    c = Canvas(WALL)
    office(c)
    desk(c)
    hx, hy = sitter(c, 520, slump=0.5, mood="tired")
    to = c.zoom(DESK_ZOOM, DESK_FOCUS)
    hx, hy = to(hx, hy)
    # thought bubble beside the head (above it is where the caption goes)
    for bx, by, r in ((hx + 105, hy + 30, 14), (hx + 150, hy + 5, 20)):
        c.circle(bx, by, r, fill=SHEET, width=6)
    c.ellipse((hx + 185, hy - 110, hx + 535, hy + 70), fill=SHEET, width=7)
    for k in range(3 if i % 2 == 0 else 2):
        c.circle(hx + 270 + k * 90, hy - 20, 16, fill=INK, outline=None)
    return c


def scene_stare(i):
    """Close-up face staring. Frames: open x4, half, shut, half."""
    seq = ["open", "open", "open", "open", "half", "shut", "half"]
    state = seq[i % len(seq)]
    c = Canvas((226, 214, 196))
    c.circle(W / 2, 1180, 520, fill=SKIN, width=10)
    c.pie(W / 2, 1180, 520, 180, 360, (70, 50, 35))
    c.arc(W / 2, 1180, 520, 180, 360, INK, 10)
    for ex in (W / 2 - 200, W / 2 + 200):
        ey = 1180
        if state == "shut":
            c.line([(ex - 110, ey + 10), (ex + 110, ey + 10)], INK, 12)
        else:
            open_h = 80 if state == "open" else 34
            c.ellipse((ex - 120, ey - open_h, ex + 120, ey + open_h), fill=(252, 252, 250), width=10)
            c.circle(ex, ey + 4, min(46, open_h - 6), fill=INK, outline=None)
            c.circle(ex + 14, ey - 10, 10, fill=(250, 250, 250), outline=None)
            c.line([(ex - 120, ey - open_h + 18), (ex + 120, ey - open_h + 18)], (200, 160, 130), 10)
        c.arc(ex, ey + 120, 90, 200, 340, (170, 130, 110), 7)  # eye bags
        c.line([(ex - 110, ey - 150), (ex + 100, ey - 140)], INK, 16)  # flat brows
    c.line([(W / 2 - 80, 1520), (W / 2 + 80, 1520)], INK, 12)  # flat mouth
    return c


def scene_scroll(i):
    """Thumb scrolling a feed: cards slide up each frame (4 frames)."""
    c = Canvas((60, 66, 80))
    px0, py0, px1, py1 = 300, 640, 940, 1900
    c.rect((px0, py0, px1, py1), fill=(25, 25, 28), width=8, radius=60)
    c.rect((px0 + 30, py0 + 80, px1 - 30, py1 - 80), fill=(240, 240, 240), outline=None, width=0, radius=20)
    card_h, gap = 300, 40
    offset = (i % 4) * (card_h + gap) / 4
    colors = [(230, 150, 130), (150, 190, 220), (200, 210, 140), (220, 180, 220)]
    for k in range(-1, 6):
        top = py0 + 110 + k * (card_h + gap) - offset
        if top > py1 - 120 or top + card_h < py0 + 90:
            continue
        t0, t1 = max(top, py0 + 90), min(top + card_h, py1 - 90)
        col = colors[(k + int(i // 4) * 0) % 4]
        c.rect((px0 + 60, t0, px1 - 60, t1), fill=col, outline=None, width=0, radius=14)
    # hand + thumb
    c.poly([(220, 2208), (260, 1500), (330, 1380), (380, 1500), (400, 2208)], fill=SKIN, width=8)
    tx = 640 + 10 * math.sin(i)
    ty = 1500 - (i % 4) * 30
    c.limb([(380, 1560), (520, ty + 40), (tx, ty)], SKIN, 70)
    return c


def scene_nothing(i):
    """Blank page under a wall clock that ticks (4 frames)."""
    c = Canvas(WALL)
    c.rect((0, 1350, W, H), fill=WOOD, outline=None, width=0)
    c.line([(0, 1350), (W, 1350)], INK, 7)
    c.poly([(330, 1430), (920, 1410), (950, 2100), (300, 2120)], fill=SHEET, width=7)
    cx, cy, r = W / 2, 960, 230
    c.circle(cx, cy, r, fill=SHEET, width=12)
    for k in range(12):
        a = math.radians(k * 30)
        c.line([(cx + (r - 40) * math.sin(a), cy - (r - 40) * math.cos(a)),
                (cx + (r - 14) * math.sin(a), cy - (r - 14) * math.cos(a))], INK, 8)
    c.line([(cx, cy), (cx, cy - 150)], INK, 14)        # 12 o'clock
    c.line([(cx, cy), (cx + 90, cy + 40)], INK, 18)    # hour hand near 2
    a = math.radians(90 + i * 6)
    c.line([(cx, cy), (cx + 190 * math.sin(a), cy - 190 * math.cos(a))], RED, 6)
    c.circle(cx, cy, 14, fill=INK, outline=None)
    return c


def scene_stand_up(i):
    """Sitting -> up and stepping away from the desk (once)."""
    c = Canvas(WALL)
    office(c)
    desk(c)
    if i == 0:
        sitter(c, 520, slump=0.0, mood="calm", hand_on_head=False)
    else:
        walker(c, 560, [0.0, 0.0, math.pi / 2, math.pi][i], mood="bright", lean=4, scale=1.0)
    c.zoom(DESK_ZOOM, DESK_FOCUS)
    return c


def scene_walk_out(i):
    c = Canvas(SKY)
    outdoors(c, phase_of(i))
    walker(c, 600, phase_of(i), mood="bright")
    return c


def scene_ideas(i):
    """Walking while light bulbs pop up around the head, one every 2 frames."""
    c = Canvas(SKY)
    outdoors(c, phase_of(i))
    top = walker(c, 600, phase_of(i), mood="bright")
    spots = [(-300, 120), (290, 60), (-250, -90), (320, 280), (-330, 330), (250, -120)]
    for k, (dx, dy) in enumerate(spots[:min(len(spots), i // 2 + 1)]):
        bx, by = top[0] + dx, top[1] + dy
        c.circle(bx, by, 52, fill=BULB, width=7)
        c.rect((bx - 24, by + 44, bx + 24, by + 84), fill=(170, 170, 170), width=6, radius=6)
        for a in range(0, 360, 60):
            ra = math.radians(a)
            c.line([(bx + 70 * math.cos(ra), by + 70 * math.sin(ra)),
                    (bx + 92 * math.cos(ra), by + 92 * math.sin(ra))], INK, 6)
    return c


def study_card(place, year, lines, footer=None):
    c = Canvas((222, 230, 224))
    c.rect((150, 620, 1090, 1960), fill=SHEET, width=8, radius=18)
    for y in range(700, 1920, 52):
        c.line([(175, y), (1065, y)], (205, 215, 225), 3)
    c.text((W / 2, 780), place, 130, INK)
    c.text((W / 2, 930), year, 150, RED)
    c.line([(330, 1030), (910, 1030)], INK, 7)
    for k, line in enumerate(lines):
        c.text((W / 2, 1150 + k * 110), line, 80 if k == 0 else 76, BLUE)
    c.circle(W / 2, 1640, 150, outline=RED, width=10)
    c.text((W / 2, 1640), "?", 200, RED)
    return c


def scene_harvard():
    return study_card("HARVARD", "2010", ["Experiment:", "where does your mind", "go all day?"])


def scene_stanford():
    c = Canvas((222, 230, 224))
    c.rect((150, 620, 1090, 1960), fill=SHEET, width=8, radius=18)
    for y in range(700, 1920, 52):
        c.line([(175, y), (1065, y)], (205, 215, 225), 3)
    c.text((W / 2, 780), "STANFORD", 130, INK)
    c.text((W / 2, 930), "2014", 150, RED)
    c.line([(330, 1030), (910, 1030)], INK, 7)
    c.text((W / 2, 1150), "Experiment:", 80, BLUE)
    c.text((W / 2, 1270), "does walking make", 76, BLUE)
    c.text((W / 2, 1370), "people more creative?", 76, BLUE)
    c.circle(W / 2, 1640, 150, outline=RED, width=10)
    c.text((W / 2, 1640), "?", 200, RED)
    return c


def obj_brick(c, cx, cy):
    c.poly([(cx - 220, cy - 40), (cx + 160, cy - 40), (cx + 240, cy - 110), (cx - 140, cy - 110)], fill=(200, 100, 70), width=8)
    c.rect((cx - 220, cy - 40, cx + 160, cy + 110), fill=(184, 84, 60), width=8)
    c.poly([(cx + 160, cy - 40), (cx + 240, cy - 110), (cx + 240, cy + 40), (cx + 160, cy + 110)], fill=(150, 66, 48), width=8)


def obj_paperclip(c, cx, cy):
    pts = [(cx - 200, cy + 60), (cx + 160, cy + 60), (cx + 160, cy - 60), (cx - 160, cy - 60),
           (cx - 160, cy + 20), (cx + 120, cy + 20), (cx + 120, cy - 20), (cx - 100, cy - 20)]
    c.line(pts, (120, 130, 140), 22)


def obj_tyre(c, cx, cy):
    c.circle(cx, cy, 190, fill=(50, 50, 52), width=8)
    c.circle(cx, cy, 90, fill=SHEET, width=8)
    for a in range(0, 360, 30):
        ra = math.radians(a)
        c.line([(cx + 150 * math.cos(ra), cy + 150 * math.sin(ra)),
                (cx + 182 * math.cos(ra), cy + 182 * math.sin(ra))], (110, 110, 110), 8)


def obj_mug(c, cx, cy):
    c.rect((cx - 140, cy - 150, cx + 120, cy + 150), fill=(110, 160, 200), width=8, radius=24)
    c.arc(cx + 120, cy, 80, 270, 90, INK, 26)


def scene_task(i):
    """'Name as many uses as you can for...' cycling through everyday objects."""
    c = Canvas((222, 230, 224))
    c.rect((130, 640, 1110, 1900), fill=SHEET, width=8, radius=18)
    c.text((W / 2, 760), "List every use you can", 70, INK)
    c.text((W / 2, 850), "think of for a...", 70, INK)
    objs = [("brick", obj_brick), ("paperclip", obj_paperclip), ("tyre", obj_tyre), ("mug", obj_mug)]
    name, draw = objs[i % len(objs)]
    draw(c, W / 2, 1300)
    c.text((W / 2, 1680), name.upper(), 110, BLUE)
    return c


def counter(c, label_text, n, total, color, y=560):
    """Big tally card: label, number, and a row of idea bulbs that light up."""
    c.rect((170, y - 150, 1072, y + 170), fill=SHEET, width=8, radius=24)
    c.text((440, y - 40), label_text, 88, INK)
    c.text((880, y - 40), str(n), 170, color)
    for k in range(total):
        bx = 250 + k * 106
        c.circle(bx, y + 100, 36, fill=BULB if k < n else SHEET, width=6)


def scene_sit_count(i):
    """Sitting: ideas tick up slowly to 5 (5 frames, played slowly)."""
    c = Canvas(WALL)
    office(c)
    desk(c)
    sitter(c, 520, slump=0.35, mood="tired")
    c.zoom(1.25, (720, 1420))
    counter(c, "SITTING", min(i + 1, 5), 8, INK)
    return c


def scene_walk_count(i):
    """Walking on a treadmill: ideas race to 8 (about 60% more than 5)."""
    c = Canvas((214, 218, 222))
    c.rect((0, GROUND + 60, W, H), fill=(170, 174, 180), outline=None, width=0)
    treadmill(c, i)
    walker(c, 560, phase_of(i), mood="bright", ground=GROUND - 10)
    counter(c, "WALKING", min(8, 1 + i * 7 // 11), 8, RED)
    return c


def treadmill(c, i, x0=230, x1=1010):
    y = GROUND - 10
    c.rect((x0, y, x1, y + 60), fill=(60, 62, 68), width=8, radius=28)
    for k in range(9):  # belt stripes sliding left
        sx = x0 + 40 + ((k * 90 - i * 30) % (x1 - x0 - 80))
        c.line([(sx, y + 14), (sx, y + 46)], (140, 140, 145), 8)
    c.line([(x1 - 60, y), (x1 + 20, y - 560)], INK, 18)
    c.rect((x1 - 80, y - 620, x1 + 110, y - 540), fill=(80, 82, 90), width=7, radius=10)


def scene_chart(i):
    """Bars grow: sitting 100 vs walking 160 (+60%). 8 frames, once."""
    c = Canvas((222, 230, 224))
    c.rect((130, 620, 1110, 1950), fill=SHEET, width=8, radius=18)
    c.text((W / 2, 740), "Creative ideas", 80, INK)
    base, left = 1780, 250
    c.line([(left, 900), (left, base), (1000, base)], INK, 9)
    k = min(1.0, (i + 1) / 8)
    k = 1 - (1 - k) ** 3
    full = 760
    sit_h = full / 1.6 * k
    walk_h = full * k
    c.rect((340, base - sit_h, 560, base), fill=(190, 190, 190), width=8)
    c.rect((700, base - walk_h, 920, base), fill=(110, 145, 205), width=8)
    c.text((450, base + 70), "sitting", 70, INK)
    c.text((810, base + 70), "walking", 70, INK)
    return c


def scene_plus60():
    c = Canvas(SHEET)
    rng = random.Random(5)
    for _ in range(40):  # ink splatter
        x, y = rng.uniform(150, 1100), rng.uniform(800, 1700)
        c.circle(x, y, rng.uniform(4, 16), fill=shade(RED, 1.1), outline=None)
    c.circle(W / 2, 1220, 380, outline=RED, width=16)
    c.text((W / 2, 1180), "+60%", 300, RED)
    c.text((W / 2, 1420), "more ideas", 90, INK)
    c.text((W / 2, 1520), "(on average)", 60, INK)
    return c


def scene_treadmill(i):
    c = Canvas((214, 218, 222))
    c.rect((0, GROUND + 60, W, H), fill=(170, 174, 180), outline=None, width=0)
    treadmill(c, i)
    walker(c, 560, phase_of(i), ground=GROUND - 10)
    return c


def scene_blank_wall(i):
    """On a treadmill, nose almost touching a plain wall."""
    c = Canvas((214, 218, 222))
    c.rect((0, GROUND + 60, W, H), fill=(170, 174, 180), outline=None, width=0)
    treadmill(c, i, x0=120, x1=840)
    c.rect((960, 0, W, H), fill=(236, 233, 226), width=8)
    c.text((1100, 900), "blank", 60, (170, 165, 155))
    c.text((1100, 970), "wall", 60, (170, 165, 155))
    walker(c, 560, phase_of(i), ground=GROUND - 10)
    return c


def scene_view_crossed(i):
    """A lovely view... then a red X scrawled over it (once)."""
    c = Canvas(WALL)
    c.rect((170, 640, 1072, 1720), fill=(120, 90, 60), width=10, radius=8)
    inner = Canvas(SKY, 862, 1040)
    outdoors_mini(inner)
    c.img.paste(inner.img, (190 * SS, 660 * SS))
    c.line([(621, 660), (621, 1700)], (120, 90, 60), 18)
    c.line([(190, 1180), (1052, 1180)], (120, 90, 60), 18)
    if i >= 1:
        c.line([(220, 700), (1020, 1660)], RED, 40)
    if i >= 2:
        c.line([(1020, 700), (220, 1660)], RED, 40)
    return c


def outdoors_mini(c):
    c.circle(680, 180, 90, fill=(250, 220, 120), width=6)
    c.poly([(0, 640), (260, 420), (480, 600), (700, 380), (862, 520), (862, 1040), (0, 1040)], fill=GRASS, width=6)
    c.poly([(260, 420), (330, 480), (190, 480)], fill=SHEET, outline=None)


def scene_feet(i):
    """Close-up walking legs and shoes on a path (8 frames)."""
    c = Canvas(SKY)
    phase = phase_of(i)
    c.rect((0, 0, W, H), fill=GRASS, outline=None, width=0)
    c.rect((0, 1500, W, H), fill=PATH, outline=None, width=0)
    c.line([(0, 1500), (W, 1500)], INK, 8)
    shift = -(phase / (2 * math.pi)) * 640
    for rep in range(-1, 4):
        for mx, my in ((80, 1600), (330, 1800), (520, 1650)):
            x = mx + rep * 640 + shift
            c.line([(x, my), (x + 90, my)], shade(PATH, 0.8), 8)
    walker(c, 560, phase, scale=2.3, ground=1640)  # so big only the legs fit
    return c


def scene_jobs(i):
    c = Canvas(SKY)
    outdoors(c, phase_of(i))
    walker(c, 330, phase_of(i + 3), look=FRIEND, scale=1.05)
    walker(c, 760, phase_of(i), look=JOBS)
    label(c, 760, 700, "Steve Jobs", pointer=(780, 800))
    return c


def scene_darwin(i):
    c = Canvas(SKY)
    outdoors(c, phase_of(i), gravel=True)
    walker(c, 600, phase_of(i), look=DARWIN, lean=10)
    label(c, 600, 700, "Charles Darwin", pointer=(620, 800))
    c.text((W / 2, 1900), "his \"thinking path\"", 70, INK)
    return c


def scene_beethoven(i):
    c = Canvas(SKY)
    outdoors(c, phase_of(i))
    walker(c, 600, phase_of(i), look=BEETHOVEN)
    label(c, 600, 700, "Beethoven", pointer=(600, 770))
    return c


def scene_door(i):
    """Walking out of the office into the sunshine."""
    c = Canvas(WALL)
    outside = Canvas(SKY)
    outdoors(outside, phase_of(i))
    c.img.paste(outside.img.crop((640 * SS, 0, W * SS, H * SS)), (640 * SS, 0))
    c.rect((0, GROUND, 640, H), fill=(196, 178, 152), outline=None, width=0)
    c.line([(0, GROUND), (640, GROUND)], INK, 7)
    c.rect((610, 700, 670, GROUND), fill=(160, 120, 80), width=7)          # door frame
    c.poly([(670, 700), (430, 760), (430, GROUND - 40), (670, GROUND)], fill=(186, 140, 96), width=7)  # open door
    c.circle(470, 1260, 14, fill=INK, outline=None)
    sun = (1040, 560)
    c.circle(*sun, 110, fill=(250, 220, 120), width=7)
    walker(c, 640 + i * 18, phase_of(i), mood="bright")
    return c


# ---------------------------------------------------------------------------
# the "why" scenes


PINK = (238, 176, 186)
PINK_DARK = (205, 130, 145)
GREEN = (70, 140, 80)
GREY_IDEA = (200, 200, 196)


def bulb(c, x, y, r=52, lit=True):
    c.circle(x, y, r, fill=BULB if lit else GREY_IDEA, width=7)
    c.rect((x - r * 0.46, y + r * 0.85, x + r * 0.46, y + r * 1.6), fill=(170, 170, 170), width=6, radius=6)
    if lit:
        for a in range(0, 360, 60):
            ra = math.radians(a)
            c.line([(x + r * 1.35 * math.cos(ra), y + r * 1.35 * math.sin(ra)),
                    (x + r * 1.75 * math.cos(ra), y + r * 1.75 * math.sin(ra))], INK, 6)


def brain(c, cx, cy, r):
    """A cartoon brain, side view: lumpy outline, folds, a little stem."""
    c.poly([(cx - r * 0.1, cy + r * 0.6), (cx + r * 0.1, cy + r * 1.05), (cx + r * 0.3, cy + r * 1.0),
            (cx + r * 0.25, cy + r * 0.55)], fill=PINK_DARK, width=7)
    pts = []
    for k in range(72):
        a = 2 * math.pi * k / 72
        bump = 1 + 0.05 * math.sin(9 * a)
        pts.append((cx + r * 1.25 * bump * math.cos(a), cy + r * 0.85 * bump * math.sin(a)))
    c.poly(pts, fill=PINK, width=8)
    rng = random.Random(9)
    for _ in range(9):  # folds
        x0 = cx + rng.uniform(-0.9, 0.7) * r
        y0 = cy + rng.uniform(-0.55, 0.4) * r
        fold = [(x0 + t * 14, y0 + 16 * math.sin(t * 0.9)) for t in range(10)]
        c.line(fold, PINK_DARK, 7)
    c.line([(cx - r * 1.1, cy + r * 0.05), (cx + r * 1.1, cy - r * 0.05)], PINK_DARK, 6)


def scene_shower(i):
    """Head and shoulders in the shower; water falls; the idea arrives."""
    c = Canvas((206, 226, 232))
    for x in range(0, W, 150):
        c.line([(x, 0), (x, H)], (184, 206, 214), 4)
    for y in range(0, H, 150):
        c.line([(0, y), (W, y)], (184, 206, 214), 4)
    c.line([(1000, 560), (1000, 700), (860, 760)], (150, 150, 155), 22)
    c.ellipse((760, 740, 940, 800), fill=(170, 170, 175), width=7)
    rng = random.Random(i)
    for k in range(16):  # falling water, different each frame
        x = 780 + k * 10 + rng.uniform(-6, 6)
        y0 = 820 + ((i * 70 + k * 53) % 200)
        c.line([(x, y0), (x - 30, y0 + 120)], (120, 170, 220), 5)
    for k in range(5):  # steam, behind the person
        x = 120 + k * 250
        c.arc(x, 1950 - (i * 25 + k * 60) % 300, 60, 200, 340, (240, 246, 248), 10)
    # shoulders (rounded) + neck + head
    c.rect((360, 1560, 900, H + 200), fill=SKIN, width=8, radius=170)
    c.rect((570, 1400, 680, 1600), fill=SKIN, outline=None, width=0)
    c.line([(570, 1420), (570, 1570)], INK, 7)
    c.line([(680, 1420), (680, 1570)], INK, 7)
    head(c, 620, 1270, 150, Look(hair="short", hair_color=(70, 50, 35)), mood="bright" if i >= 3 else "calm")
    if i >= 3:
        bulb(c, 380, 960, r=60 + min(3, i - 3) * 8)
    return c


def scene_here_why():
    c = Canvas(SHEET)
    brain(c, W / 2, 1180, 330)
    c.circle(W / 2 + 330, 820, 110, fill=SHEET, outline=RED, width=10)
    c.text((W / 2 + 330, 820), "?", 170, RED)
    return c


def scene_fixation(i):
    """One idea, an arrow circling it; the other ideas sit grey and out of reach."""
    c = Canvas(WALL)
    for x, y in ((230, 760), (1010, 820), (190, 1560), (1040, 1520), (620, 1880), (1060, 1180)):
        bulb(c, x, y, r=40, lit=False)
    cx, cy = W / 2, 1200
    bulb(c, cx, cy - 40, r=80)
    r = 260
    start = (i * 45) % 360
    c.arc(cx, cy, r, start, start + 290, RED, 14)
    a = math.radians(start + 290)
    tip = (cx + r * math.cos(a), cy + r * math.sin(a))
    back = math.radians(start + 270)
    for side in (-1, 1):
        wing = (tip[0] - 50 * math.cos(back + side * 0.6) * 0 + side * 0, tip[1])
    tx, ty = -math.sin(a), math.cos(a)  # direction of travel
    c.poly([(tip[0] + tx * 50, tip[1] + ty * 50),
            (tip[0] - tx * 10 + math.cos(a) * 40, tip[1] - ty * 10 + math.sin(a) * 40),
            (tip[0] - tx * 10 - math.cos(a) * 40, tip[1] - ty * 10 - math.sin(a) * 40)],
           fill=RED, width=5)
    c.text((cx, 1620), "idea #1", 80, INK)
    return c


def scene_fixation_stamp():
    c = Canvas(SHEET)
    c.rect((140, 980, 1102, 1340), outline=RED, width=16, radius=20)
    c.text((W / 2, 1160), "FIXATION", 190, RED)
    c.text((W / 2, 1460), "stuck on your first idea", 76, INK)
    return c


DMN_NODES = [(-0.85, -0.15), (-0.55, 0.25), (0.05, -0.45), (0.15, 0.1), (0.75, -0.2), (0.6, 0.35)]


def scene_dmn(i):
    """The default mode network lighting up, node by node."""
    c = Canvas((232, 228, 240))
    cx, cy, r = W / 2, 1180, 360
    brain(c, cx, cy, r)
    nodes = [(cx + x * r, cy + y * r) for x, y in DMN_NODES]
    on = min(len(nodes), i + 1)
    for a in range(on):
        for b in range(a):
            c.line([nodes[a], nodes[b]], (240, 200, 60), 8)
    for k, (x, y) in enumerate(nodes):
        c.circle(x, y, 34 if k < on else 22, fill=BULB if k < on else PINK_DARK, width=6)
    c.text((W / 2, 1720), "default mode network", 88, BLUE)
    return c


def scene_daydream(i):
    """Mind wandering: loose ideas drift, then join up."""
    c = Canvas(SKY)
    outdoors(c, 0.0, trees=False)
    walker(c, 420, phase_of(i), mood="bright", scale=1.0)
    c.ellipse((560, 640, 1180, 1140), fill=SHEET, width=8)
    for bx, by, r in ((520, 1180, 18), (560, 1130, 26)):
        c.circle(bx, by, r, fill=SHEET, width=6)
    pts = [(700, 760), (1000, 790), (760, 1010), (1060, 980), (880, 900)]
    drift = [(math.sin(i * 0.8 + k) * 18, math.cos(i * 0.7 + k) * 14) for k in range(5)]
    pts = [(x + dx, y + dy) for (x, y), (dx, dy) in zip(pts, drift)]
    links = min(4, i // 2)
    for k in range(links):
        c.line([pts[k], pts[4]], (240, 200, 60), 7)
    shapes = ["star", "note", "gear", "drop", "bulb"]
    for k, ((x, y), kind) in enumerate(zip(pts, shapes)):
        if kind == "bulb":
            bulb(c, x, y, r=40, lit=links >= 4)
        elif kind == "star":
            star = [(x + (38 if j % 2 == 0 else 16) * math.cos(math.radians(j * 36 - 90)),
                     y + (38 if j % 2 == 0 else 16) * math.sin(math.radians(j * 36 - 90))) for j in range(10)]
            c.poly(star, fill=(250, 200, 80), width=5)
        elif kind == "note":
            c.circle(x, y + 20, 18, fill=INK, outline=None)
            c.line([(x + 16, y + 20), (x + 16, y - 40), (x + 44, y - 30)], INK, 7)
        elif kind == "gear":
            c.circle(x, y, 30, fill=(150, 160, 175), width=6)
            c.circle(x, y, 10, fill=SHEET, width=4)
        else:
            c.poly([(x, y - 36), (x + 24, y + 8), (x, y + 30), (x - 24, y + 8)], fill=(120, 170, 220), width=5)
    return c


def scene_easy_tasks(i):
    """Washing up, showering, walking: easy things for the body."""
    if i % 3 == 1:
        c = scene_shower(5)
        name = "showering"
    elif i % 3 == 2:
        c = scene_walk_out(2)
        name = "walking"
    else:
        c = Canvas((214, 226, 220))
        c.rect((0, 1300, W, H), fill=(190, 196, 200), outline=None, width=0)
        c.rect((180, 1180, 1062, 1420), fill=(160, 170, 178), width=8, radius=20)   # sink
        for k in range(14):
            x = 250 + k * 56 + (k % 3) * 8
            c.circle(x, 1180 - (k % 4) * 30, 24 + (k % 3) * 8, fill=(246, 250, 252), width=4)
        c.ellipse((430, 1000, 820, 1200), fill=SHEET, width=8)                       # plate
        c.ellipse((520, 1060, 730, 1140), outline=(200, 200, 200), width=6)
        c.limb([(120, 1500), (330, 1220), (460, 1100)], SKIN, 70)                   # arm + sponge
        c.rect((440, 1050, 560, 1120), fill=(250, 214, 92), width=6, radius=10)
        name = "washing up"
    c.rect((W / 2 - 230, 1840, W / 2 + 230, 1940), fill=SHEET, width=6, radius=14)
    c.text((W / 2, 1890), name, 64, INK)
    return c


def scene_study2012(i):
    """2012 study: an easy, boring break beat simply resting."""
    c = Canvas((222, 230, 224))
    c.rect((110, 620, 1132, 1980), fill=SHEET, width=8, radius=18)
    c.text((W / 2, 730), "2012 STUDY", 100, INK)
    c.line([(330, 810), (910, 810)], INK, 6)
    rows = [("break: just rest", 1050, 3, 3, INK, "no change"),
            ("break: easy, boring task", 1520, 3, 3 + min(1, i), GREEN, "more creative")]
    for label_text, y, before, after, color, verdict in rows:
        c.text((W / 2, y - 120), label_text, 70, INK)
        for k in range(6):
            bulb(c, 230 + k * 155, y + 40, r=40, lit=k < after)
        c.text((W / 2, y + 190), verdict, 74, color)
    return c


def scene_generate_vs_pick():
    """The catch: walking helps you come up with ideas, not pick the right one."""
    c = Canvas((222, 230, 224))
    c.text((W / 2, 700), "THE CATCH", 110, RED)
    for (x0, title1, title2, good) in ((90, "come up", "with ideas", True), (650, "pick the", "right one", False)):
        c.rect((x0, 820, x0 + 500, 1780), fill=SHEET, width=8, radius=18)
        c.text((x0 + 250, 920), title1, 72, INK)
        c.text((x0 + 250, 1000), title2, 72, INK)
        if good:
            for k, (dx, dy) in enumerate(((-120, 1180), (0, 1240), (120, 1180), (-70, 1380), (80, 1390))):
                bulb(c, x0 + 250 + dx, dy, r=40)
            c.line([(x0 + 170, 1600), (x0 + 230, 1670), (x0 + 350, 1520)], GREEN, 22)
        else:
            for rr, col in ((150, RED), (100, SHEET), (55, RED)):
                c.circle(x0 + 250, 1260, rr, fill=col, width=6)
            c.text((x0 + 250, 1600), "no boost", 76, INK)
    c.text((W / 2, 1880), "(walking)", 60, INK)
    return c


def scene_desk_decide(i):
    """Back at the desk, calm, ticking the best idea."""
    c = Canvas(WALL)
    office(c)
    desk(c)
    sitter(c, 520, slump=0.0, mood="bright", hand_on_head=False)
    c.zoom(DESK_ZOOM, DESK_FOCUS)
    c.rect((620, 760, 1080, 1100), fill=SHEET, width=7, radius=10)
    for k in range(3):
        c.line([(680, 830 + k * 90), (930, 830 + k * 90)], BLUE, 8)
    if i >= 1:
        c.line([(960, 920), (995, 960), (1050, 880)], GREEN, 14)
    return c


def sfx_thud():
    out = []
    ph = 0.0
    for k in range(int(0.45 * RATE)):
        t = k / RATE
        ph += 2 * math.pi * (95 * math.exp(-t * 6) + 42) / RATE
        out.append(math.sin(ph) * math.exp(-t * 9) + (random.uniform(-1, 1) * 0.3 * math.exp(-t * 80)))
    return out


# ---------------------------------------------------------------------------
# the "discovery" scenes: data, charts and a model, in a researcher's notebook


SOFT_BLUE = (196, 212, 236)
SOFT_RED = (238, 200, 196)


def notebook(c, title=None):
    """Grid paper, like a lab notebook."""
    c.rect((0, 0, W, H), fill=SHEET, outline=None, width=0)
    for x in range(0, W, 46):
        c.line([(x, 0), (x, H)], (226, 232, 238), 2)
    for y in range(0, H, 46):
        c.line([(0, y), (W, y)], (226, 232, 238), 2)
    if title:
        c.text((W / 2, 680), title, 72, INK)


def footnote(c, text):
    c.text((W / 2, 1985), text, 46, (110, 110, 110))


def model_tag(c):
    c.rect((W - 380, 1830, W - 60, 1920), outline=RED, width=6, radius=10)
    c.text((W - 220, 1875), "TOY MODEL", 52, RED)


def scene_phone_ping(i):
    """Random moments: the phone buzzes with the study's question."""
    c = Canvas((60, 66, 80))
    dx = (-10, 10, 0)[i % 3]
    px0, py0, px1, py1 = 260 + dx, 640, 980 + dx, 2000
    c.rect((px0, py0, px1, py1), fill=(25, 25, 28), width=8, radius=60)
    c.rect((px0 + 30, py0 + 80, px1 - 30, py1 - 80), fill=(70, 82, 110), outline=None, width=0, radius=20)
    c.rect((px0 + 60, 900, px1 - 60, 1420), fill=SHEET, width=6, radius=26)
    for k, line in enumerate(["Are you thinking about", "something other than", "what you're doing?"]):
        c.text(((px0 + px1) / 2, 990 + k * 80), line, 60, INK)
    for k, (word, col) in enumerate((("Yes", BLUE), ("No", (120, 120, 120)))):
        bx = px0 + 120 + k * 260
        c.rect((bx, 1250, bx + 220, 1350), fill=col, outline=None, width=0, radius=20)
        c.text((bx + 110, 1300), word, 60, SHEET)
    if i % 3 != 2:  # buzz marks
        for side in (-1, 1):
            x = (px0 if side < 0 else px1) + side * 40
            for k in range(3):
                c.line([(x + side * k * 26, 1000 + k * 30), (x + side * k * 26, 1120 + k * 30)], (230, 230, 230), 8)
    return c


def scene_mind_donut(i, n=10):
    """46.9% of waking moments: mind wandering (Killingsworth & Gilbert 2010)."""
    c = Canvas(SHEET)
    notebook(c, "When the phone buzzed...")
    k = (i + 1) / n
    k = 1 - (1 - k) ** 3
    share = 0.469 * k
    cx, cy, r = W / 2, 1180, 340
    c.circle(cx, cy, r, fill=SOFT_BLUE, width=8)
    c.pie(cx, cy, r, -90, -90 + 360 * share, RED)
    c.circle(cx, cy, 205, fill=SHEET, width=8)
    c.arc(cx, cy, r, 0, 360, INK, 8)
    c.text((cx, cy - 20), f"{share * 100:.1f}%", 130, RED)
    c.text((cx, cy + 80), "mind wandering", 56, INK)
    c.text((W / 2, 1640), "of waking moments", 70, INK)
    footnote(c, "Killingsworth & Gilbert, Science 2010 · 2,250 people")
    return c


SQUARE = (140, 740, 1100, 1700)  # where idea space is drawn


def to_px(x, y):
    x0, y0, x1, y1 = SQUARE
    return x0 + x * (x1 - x0), y0 + y * (y1 - y0)


def draw_idea_space(c, found=()):
    c.rect(SQUARE, fill=(250, 248, 242), width=6, radius=8)
    for k, (x, y) in enumerate(MODEL_PTS):
        px, py = to_px(x, y)
        if k in found:
            c.circle(px, py, 11, fill=BULB, width=3)
        else:
            c.circle(px, py, 5, fill=GREY_IDEA, outline=None)


def found_set(points):
    out = set()
    for x, y in points:
        for k, (ix, iy) in enumerate(MODEL_PTS):
            if (ix - x) ** 2 + (iy - y) ** 2 <= idea_model.RADIUS ** 2:
                out.add(k)
    return out


def scene_idea_space():
    c = Canvas(SHEET)
    notebook(c, "Every idea you could have")
    draw_idea_space(c)
    sx, sy = to_px(*idea_model.START)
    bulb(c, sx, sy - 10, r=34)
    c.text((sx, sy + 90), "idea #1", 56, INK)
    model_tag(c)
    return c


def scene_search(i, kind, n=12):
    c = Canvas(SHEET)
    title = "Focused: circling" if kind == "focused" else "Wandering: roaming"
    notebook(c, title)
    full = EXAMPLE_PATHS[kind]
    upto = max(2, int(len(full) * (i + 1) / n))
    pts = full[:upto]
    found = found_set(pts)
    draw_idea_space(c, found)
    color = RED if kind == "focused" else BLUE
    c.line([to_px(x, y) for x, y in pts], color, 5)
    hx, hy = to_px(*pts[-1])
    c.circle(hx, hy, 16, fill=color, width=4)
    c.text((W / 2, 1790), f"ideas found: {len(found)}", 80, color)
    model_tag(c)
    return c


def scene_search_focused(i):
    return scene_search(i, "focused")


def scene_search_wander(i):
    return scene_search(i, "wandering")


def scene_sim_chart(i, n=12):
    """Ideas found vs time, mean and 10-90% band, over 1,000 runs of each."""
    c = Canvas(SHEET)
    notebook(c, "1,000 searches of each kind")
    x0, y0, x1, y1 = 230, 800, 1060, 1600
    ymax = 100
    steps = idea_model.STEPS
    upto = max(2, int((steps + 1) * (i + 1) / n))
    c.line([(x0, y0 - 20), (x0, y1), (x1 + 20, y1)], INK, 7)
    for v in (0, 25, 50, 75, 100):
        y = y1 - (y1 - y0) * v / ymax
        c.line([(x0 - 16, y), (x0, y)], INK, 5)
        c.text((x0 - 30, y), str(v), 42, INK, anchor="rm")
    c.text((x0 - 120, (y0 + y1) / 2 - 330), "ideas", 50, INK)
    c.text(((x0 + x1) / 2, y1 + 70), "time spent searching →", 52, INK)

    def xy(t, v):
        return x0 + (x1 - x0) * t / steps, y1 - (y1 - y0) * v / ymax

    for kind, line_col, band_col in (("focused", RED, SOFT_RED), ("wandering", BLUE, SOFT_BLUE)):
        r = MODEL_RESULTS[kind]
        top = [xy(t, r["hi"][t]) for t in range(upto)]
        bottom = [xy(t, r["lo"][t]) for t in reversed(range(upto))]
        c.poly(top + bottom, fill=band_col, outline=None)
    for kind, line_col in (("focused", RED), ("wandering", BLUE)):
        r = MODEL_RESULTS[kind]
        c.line([xy(t, r["mean"][t]) for t in range(upto)], line_col, 9)
    if upto >= steps:
        fy = xy(steps, MODEL_RESULTS["focused"]["mean"][-1])[1]
        wy = xy(steps, MODEL_RESULTS["wandering"]["mean"][-1])[1]
        c.text((x1 - 10, wy - 50), "wandering", 54, BLUE, anchor="rm")
        c.text((x1 - 10, fy + 55), "focused", 54, RED, anchor="rm")
        c.text((W / 2, 1780), f"+{(MODEL_RATIO - 1) * 100:.0f}% more ideas, same time", 72, INK)
    model_tag(c)
    return c


def scene_walk_chart(i, n=8):
    """Stanford 2014: creative output, sitting vs walking (+60% on average)."""
    c = Canvas(SHEET)
    notebook(c, "Real experiment: creative output")
    base, left = 1600, 250
    c.line([(left, 820), (left, base), (1000, base)], INK, 9)
    k = 1 - (1 - min(1.0, (i + 1) / n)) ** 3
    full = 640
    c.rect((340, base - full / 1.6 * k, 560, base), fill=(190, 190, 190), width=8)
    c.rect((700, base - full * k, 920, base), fill=(110, 145, 205), width=8)
    c.text((450, base + 70), "sitting", 66, INK)
    c.text((810, base + 70), "walking", 66, INK)
    if i >= n - 1:
        c.text((810, base - full - 70), "+60%", 96, RED)
    footnote(c, "Oppezzo & Schwartz, Stanford 2014 · average increase")
    return c


def scene_two_halves():
    """The reframe: thinking has two halves."""
    c = Canvas(SHEET)
    notebook(c, "Thinking has two halves")
    focus, wander = EXAMPLE_PATHS["focused"], EXAMPLE_PATHS["wandering"]
    for (x0, name, sub, pts, col) in ((80, "WANDER", "to find ideas", wander, BLUE),
                                      (650, "FOCUS", "to pick one", focus, RED)):
        c.rect((x0, 790, x0 + 510, 1700), fill=(250, 248, 242), width=7, radius=16)
        c.text((x0 + 255, 880), name, 96, col)
        bx0, by0, size = x0 + 45, 960, 420
        c.line([(bx0 + x * size, by0 + y * size) for x, y in pts], col, 4)
        c.text((x0 + 255, 1500), sub, 64, INK)
    c.text((W / 2, 1830), "walk  ·  desk", 76, INK)
    return c


try:
    import idea_model
except ImportError:  # run from the repo root
    sys.path.insert(0, str(HERE))
    import idea_model
MODEL_PTS = idea_model.ideas()
_, MODEL_RESULTS, MODEL_RATIO = idea_model.run()
_f, _w = idea_model.example_paths()
EXAMPLE_PATHS = {"focused": _f, "wandering": _w}


def sfx_riser():
    """Rising filtered noise and tone, about 2 s: builds into the reveal."""
    rng = random.Random(6)
    out, lp, ph = [], 0.0, 0.0
    n = int(2.0 * RATE)
    for k in range(n):
        t = k / n
        lp += (0.01 + 0.3 * t * t) * (rng.uniform(-1, 1) - lp)
        ph += 2 * math.pi * (180 + 520 * t * t) / RATE
        out.append((lp * 0.8 + 0.25 * math.sin(ph)) * t ** 1.5)
    return out


def write_pad(path, seconds=75, rate=24000):
    """A slow, warm synth pad (original): four suspended chords, 8 s each."""
    try:
        import numpy as np
    except ImportError:
        print("  skip  music pad (needs numpy:  pip install numpy)")
        return
    chords = [
        (110.0, 164.81, 246.94, 329.63, 493.88),   # A sus/add9 colour
        (87.31, 130.81, 220.0, 329.63, 392.0),     # F maj7-ish
        (130.81, 196.0, 293.66, 392.0, 587.33),    # C add9
        (98.0, 146.83, 220.0, 293.66, 440.0),      # G sus
    ]
    t = np.arange(int(seconds * rate)) / rate
    out = np.zeros_like(t)
    seg = 8.0
    for k in range(int(seconds / seg) + 1):
        notes = chords[k % len(chords)]
        start = k * seg
        env = np.clip((t - start + 2) / 3, 0, 1) * np.clip((start + seg + 2 - t) / 3, 0, 1)
        if not env.any():
            continue
        for f in notes:
            for detune in (-0.0018, 0.0, 0.0021):
                out += env * np.sin(2 * np.pi * f * (1 + detune) * t + k) * (0.6 if f < 120 else 1.0)
    out *= 0.85 + 0.15 * np.sin(2 * np.pi * 0.11 * t)  # slow breathing
    # gentle low-pass (moving average) to take the edge off
    kernel = np.ones(9) / 9
    out = np.convolve(out, kernel, mode="same")
    out /= np.max(np.abs(out)) + 1e-9
    data = (out * 0.85 * 32767).astype("<i2").tobytes()
    path.parent.mkdir(parents=True, exist_ok=True)
    with wave.open(str(path), "wb") as w:
        w.setnchannels(1)
        w.setsampwidth(2)
        w.setframerate(rate)
        w.writeframes(data)


# ---------------------------------------------------------------------------
# sound effects (48 kHz mono, synthesised)


RATE = 48000


def write_wav(path, samples):
    path.parent.mkdir(parents=True, exist_ok=True)
    peak = max(1e-9, max(abs(s) for s in samples))
    with wave.open(str(path), "wb") as w:
        w.setnchannels(1)
        w.setsampwidth(2)
        w.setframerate(RATE)
        w.writeframes(b"".join(struct.pack("<h", int(s / peak * 0.9 * 32767)) for s in samples))


def sfx_whoosh():
    rng = random.Random(1)
    n, out, lp = int(0.4 * RATE), [], 0.0
    for k in range(n):
        t = k / n
        cutoff = 0.02 + 0.25 * math.sin(math.pi * t)  # filter opens then closes
        lp += cutoff * (rng.uniform(-1, 1) - lp)
        out.append(lp * math.sin(math.pi * t) ** 2)
    return out


def sfx_pop():
    out, ph = [], 0.0
    for k in range(int(0.14 * RATE)):
        t = k / RATE
        ph += 2 * math.pi * (700 * math.exp(-t * 18) + 220) / RATE
        out.append(math.sin(ph) * math.exp(-t * 30))
    return out


def sfx_tick():
    rng = random.Random(2)
    return [(rng.uniform(-1, 1) * 0.6 + math.sin(2 * math.pi * 2600 * k / RATE)) * math.exp(-k / RATE * 120)
            for k in range(int(0.06 * RATE))]


def sfx_ding():
    parts = [(1320, 1.0), (2640, 0.4), (3640, 0.25)]
    return [sum(a * math.sin(2 * math.pi * f * k / RATE) for f, a in parts) * math.exp(-k / RATE * 3.5)
            for k in range(int(1.2 * RATE))]


def sfx_scribble():
    rng = random.Random(4)
    out, lp = [], 0.0
    for k in range(int(0.35 * RATE)):
        t = k / RATE
        lp += 0.35 * (rng.uniform(-1, 1) - lp)
        out.append(lp * (0.5 + 0.5 * math.sin(2 * math.pi * 14 * t)) * min(1, (0.35 - t) * 20))
    return out


# ---------------------------------------------------------------------------


SINGLES = {"stanford": scene_stanford, "plus60": scene_plus60, "here_why": scene_here_why,
           "fixation_stamp": scene_fixation_stamp, "generate_vs_pick": scene_generate_vs_pick,
           "idea_space": scene_idea_space, "harvard": scene_harvard, "two_halves": scene_two_halves}
FLIPBOOKS = {  # name: (function, number of frames)
    "desk_stuck": (scene_desk_stuck, 2),
    "stare": (scene_stare, 7),
    "scroll": (scene_scroll, 4),
    "nothing": (scene_nothing, 4),
    "stand_up": (scene_stand_up, 4),
    "walk_out": (scene_walk_out, WALK_FRAMES),
    "ideas": (scene_ideas, 14),
    "task": (scene_task, 4),
    "sit_count": (scene_sit_count, 5),
    "walk_count": (scene_walk_count, 24),
    "chart": (scene_chart, 8),
    "treadmill": (scene_treadmill, WALK_FRAMES),
    "blank_wall": (scene_blank_wall, WALK_FRAMES),
    "view_crossed": (scene_view_crossed, 3),
    "feet": (scene_feet, WALK_FRAMES),
    "jobs": (scene_jobs, WALK_FRAMES),
    "darwin": (scene_darwin, WALK_FRAMES),
    "beethoven": (scene_beethoven, WALK_FRAMES),
    "door": (scene_door, WALK_FRAMES),
    "shower": (scene_shower, 8),
    "fixation": (scene_fixation, 8),
    "dmn": (scene_dmn, 8),
    "daydream": (scene_daydream, 12),
    "easy_tasks": (scene_easy_tasks, 3),
    "study2012": (scene_study2012, 4),
    "desk_decide": (scene_desk_decide, 2),
    "phone_ping": (scene_phone_ping, 3),
    "mind_donut": (scene_mind_donut, 10),
    "search_focused": (scene_search_focused, 12),
    "search_wander": (scene_search_wander, 12),
    "sim_chart": (scene_sim_chart, 12),
    "walk_chart": (scene_walk_chart, 8),
}
SOUNDS = {"whoosh": sfx_whoosh, "pop": sfx_pop, "tick": sfx_tick, "ding": sfx_ding,
          "scribble": sfx_scribble, "thud": sfx_thud, "riser": sfx_riser}


def main():
    only = [a for a in sys.argv[1:] if not a.startswith("--")]
    made = skipped = 0
    for name, draw in SINGLES.items():
        if only and name not in only:
            continue
        path = HERE / "stills" / f"{name}.png"
        if path.exists() and not FORCE:
            skipped += 1
            continue
        draw().save(path)
        made += 1
    for name, (draw, count) in FLIPBOOKS.items():
        if only and name not in only:
            continue
        for i in range(count):
            path = HERE / "stills" / name / f"{i:02d}.png"
            if path.exists() and not FORCE:
                skipped += 1
                continue
            draw(i).save(path)
            made += 1
    for name, make in SOUNDS.items():
        path = HERE / "sfx" / f"{name}.wav"
        if path.exists() and not FORCE:
            skipped += 1
            continue
        write_wav(path, make())
        made += 1
    pad = HERE / "sfx" / "pad.wav"
    if pad.exists() and not FORCE:
        skipped += 1
    elif not only:
        write_pad(pad)
        made += pad.exists()
    print(f"made {made} files, skipped {skipped} that already existed (use --force to redraw)")


if __name__ == "__main__":
    main()
