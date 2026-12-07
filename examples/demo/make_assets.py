"""Make placeholder stills and audio for the demo storyboard.

    python examples/demo/make_assets.py

Writes stills/s1.png..s5.png and audio/voiceover.wav, audio/ambient.mp3 next
to this script. Files that already exist are SKIPPED, never overwritten, so
it's safe to run after you've dropped your real files in.

The stills are ink sketches of what each shot is about, stamped PLACEHOLDER.
The "voiceover" is a soft tone with a click at every cut, so you can hear
whether sound and picture line up. The ambient track is 12 s of brown noise,
shorter than the video on purpose, to prove that inkreel loops it.
"""

import math
import random
import shutil
import struct
import subprocess
import sys
import wave
from pathlib import Path

from PIL import Image, ImageDraw, ImageFilter, ImageFont

HERE = Path(__file__).resolve().parent
FONT = HERE.parents[1] / "inkreel" / "fonts" / "PatrickHand-Regular.ttf"

INK = (27, 27, 27)
BLUE_INK = (36, 62, 120)
PAPER = (244, 239, 230)
SHEET = (252, 250, 245)
WOOD = (139, 101, 67)
WOOD_DARK = (110, 78, 50)
SS = 2  # draw at 2x and shrink, for smooth edges


def font(size):
    return ImageFont.truetype(str(FONT), size * SS)


class Sketch:
    """A canvas in final-pixel coordinates that draws at SS x for anti-aliasing."""

    def __init__(self, w, h, bg):
        self.w, self.h = w, h
        self.img = Image.new("RGB", (w * SS, h * SS), bg)
        self.d = ImageDraw.Draw(self.img)
        self.rng = random.Random(w * 31 + h)

    def _p(self, pts):
        return [(x * SS, y * SS) for x, y in pts]

    def line(self, pts, fill=INK, width=6):
        self.d.line(self._p(pts), fill=fill, width=width * SS, joint="curve")

    def poly(self, pts, fill=None, outline=INK, width=6):
        self.d.polygon(self._p(pts), fill=fill)
        if outline:
            self.line(list(pts) + [pts[0]], outline, width)

    def rect(self, box, fill=None, outline=INK, width=6, radius=0):
        x0, y0, x1, y1 = box
        self.d.rounded_rectangle(
            (x0 * SS, y0 * SS, x1 * SS, y1 * SS), radius=radius * SS,
            fill=fill, outline=outline, width=width * SS if outline else 0,
        )

    def ellipse(self, box, fill=None, outline=INK, width=6):
        x0, y0, x1, y1 = box
        self.d.ellipse((x0 * SS, y0 * SS, x1 * SS, y1 * SS), fill=fill,
                       outline=outline, width=width * SS if outline else 0)

    def text(self, xy, s, size, fill=INK, anchor="la"):
        self.d.text((xy[0] * SS, xy[1] * SS), s, font=font(size), fill=fill, anchor=anchor)

    def wobbly(self, x0, y, x1, amp=8, fill=INK, width=5):
        """A line of 'handwriting': a wavy scribble with word gaps."""
        x = x0
        while x < x1:
            word = self.rng.uniform(40, 130)
            end = min(x + word, x1)
            pts = []
            t = x
            while t <= end:
                pts.append((t, y + amp * math.sin(t / 7.0 + self.rng.random()) *
                            self.rng.uniform(0.5, 1.0)))
                t += 4
            if len(pts) > 1:
                self.line(pts, fill, width)
            x = end + self.rng.uniform(18, 34)

    def stamp(self):
        self.text((self.w - 40, self.h - 40), "PLACEHOLDER", 44, (180, 40, 40), anchor="rd")

    def save(self, path):
        self.img.resize((self.w, self.h), Image.LANCZOS).save(path, optimize=True)


def desk(sk):
    """Wood-grain desk filling the canvas."""
    sk.rect((0, 0, sk.w, sk.h), fill=WOOD, outline=None)
    for i in range(0, sk.h, 46):
        y = i + sk.rng.uniform(-10, 10)
        pts = [(x, y + 10 * math.sin(x / 210 + i)) for x in range(0, sk.w + 40, 40)]
        sk.line(pts, WOOD_DARK, 3)


def sheet(sk, box, angle_pts=None):
    x0, y0, x1, y1 = box
    pts = angle_pts or [(x0, y0), (x1, y0 + 14), (x1 - 10, y1), (x0 - 8, y1 - 12)]
    shadow = [(x + 16, y + 20) for x, y in pts]
    sk.poly(shadow, fill=(90, 64, 40), outline=None)
    sk.poly(pts, fill=SHEET, outline=INK, width=5)


def pen(sk, x, y, length=520, angle=-35):
    a = math.radians(angle)
    dx, dy = math.cos(a), math.sin(a)
    nx, ny = -dy, dx
    w = 22
    tip = (x, y)
    body0 = (x + dx * 70, y + dy * 70)
    end = (x + dx * length, y + dy * length)
    sk.poly([tip, (body0[0] + nx * w, body0[1] + ny * w), (body0[0] - nx * w, body0[1] - ny * w)],
            fill=(200, 170, 90), width=4)
    sk.poly([(body0[0] + nx * w, body0[1] + ny * w), (end[0] + nx * w, end[1] + ny * w),
             (end[0] - nx * w, end[1] - ny * w), (body0[0] - nx * w, body0[1] - ny * w)],
            fill=INK, width=4)


def phone(sk, x, y, time_text):
    sk.rect((x, y, x + 260, y + 500), fill=(30, 30, 34), outline=INK, width=6, radius=36)
    sk.rect((x + 18, y + 40, x + 242, y + 460), fill=(58, 70, 96), outline=None, radius=14)
    sk.text((x + 130, y + 170), time_text, 92, (240, 240, 240), anchor="mm")


def mug(sk, cx, cy, r=130):
    sk.ellipse((cx - r - 12, cy - r + 14, cx + r + 20, cy + r + 26), fill=(90, 64, 40), outline=None)
    sk.ellipse((cx - r, cy - r, cx + r, cy + r), fill=(236, 230, 220), outline=INK, width=7)
    sk.ellipse((cx - r + 26, cy - r + 26, cx + r - 26, cy + r - 26), fill=(92, 58, 34), outline=INK, width=4)
    sk.rect((cx + r - 6, cy - 28, cx + r + 70, cy + 28), fill=(236, 230, 220), outline=INK, width=7, radius=26)


def s1(path):
    """Desk. Blank page. Nothing."""
    sk = Sketch(1242, 2208, WOOD)
    desk(sk)
    # The top ~20% of the frame is where the text box sits: keep detail below it.
    sheet(sk, (130, 860, 870, 1900))
    pen(sk, 1010, 1650, angle=-70)
    mug(sk, 250, 640)
    phone(sk, 930, 600, "10:00")
    sk.stamp()
    sk.save(path)


def s2(path):
    """Ten minutes later... (wide, so the pan has somewhere to go)"""
    sk = Sketch(1700, 2208, WOOD)
    desk(sk)
    sheet(sk, (270, 860, 960, 1900))
    for i, y in enumerate((970, 1050)):
        sk.wobbly(340, y, 880 - i * 200, fill=BLUE_INK)
        sk.line([(330, y - 10), (890 - i * 200, y + 12)], INK, 7)  # crossed out
    phone(sk, 1000, 600, "10:10")
    mug(sk, 330, 640)
    for cx, cy, r in ((1380, 1250, 120), (1520, 1560, 95), (1200, 1720, 105), (1560, 980, 80)):
        pts = []
        for k in range(14):
            a = k / 14 * 2 * math.pi
            rr = r * sk.rng.uniform(0.75, 1.1)
            pts.append((cx + rr * math.cos(a), cy + rr * math.sin(a)))
        sk.poly(pts, fill=SHEET, outline=INK, width=5)
        for _ in range(4):
            a = sk.rng.uniform(0, 2 * math.pi)
            sk.line([(cx, cy), (cx + r * 0.7 * math.cos(a), cy + r * 0.7 * math.sin(a))], INK, 3)
    sk.stamp()
    sk.save(path)


def s3(path):
    """Stanford, 2014 - one experiment"""
    sk = Sketch(1242, 2208, (226, 232, 226))
    # lab notebook with grid paper
    sk.rect((140, 640, 1100, 2040), fill=SHEET, outline=INK, width=7, radius=16)
    for y in range(700, 2000, 48):
        sk.line([(160, y), (1080, y)], (205, 215, 225), 2)
    for k in range(9):
        y = 720 + k * 150
        sk.ellipse((100, y, 160, y + 40), fill=(160, 160, 160), outline=INK, width=4)
    sk.text((620, 760), "EXPERIMENT", 96, INK, anchor="mt")
    sk.line([(330, 880), (910, 880)], INK, 5)
    sk.text((240, 930), "Q:", 64, BLUE_INK)
    sk.wobbly(330, 975, 980, fill=BLUE_INK)
    sk.wobbly(240, 1060, 860, fill=BLUE_INK)
    # hand-drawn chart: two conditions
    base, left = 1800, 300
    sk.line([(left, 1180), (left, base), (1000, base)], INK, 7)
    sk.rect((380, 1520, 580, base), fill=(200, 200, 200), outline=INK, width=6)
    sk.rect((700, 1260, 900, base), fill=(120, 150, 205), outline=INK, width=6)
    sk.text((480, base + 30), "A", 72, INK, anchor="mt")
    sk.text((800, base + 30), "B", 72, INK, anchor="mt")
    sk.line([(800, 1180), (800, 1235)], BLUE_INK, 6)
    sk.line([(780, 1215), (800, 1240), (820, 1215)], BLUE_INK, 6)
    sk.stamp()
    sk.save(path)


def s4(path):
    """(no text) The page fills up - pull_out reveals the desk around it."""
    sk = Sketch(1242, 2208, WOOD)
    desk(sk)
    sheet(sk, (170, 380, 1080, 1900))
    for k, y in enumerate(range(470, 1820, 62)):
        indent = 240 if k % 5 == 0 else 230
        sk.wobbly(indent, y, sk.rng.uniform(860, 1010), fill=BLUE_INK, width=5)
    sk.ellipse((640, 1000, 980, 1180), outline=(190, 50, 40), width=7)  # circled idea
    sk.line([(1000, 1090), (1100, 980)], (190, 50, 40), 7)
    pen(sk, 1060, 1960, angle=-50)
    sk.stamp()
    sk.save(path)


def s5(path):
    """Catch it before it dries. Close-up nib and a wet line of ink."""
    sk = Sketch(1242, 2208, SHEET)
    for y in range(160, 2208, 120):
        sk.line([(0, y), (1242, y)], (215, 225, 235), 3)
    # fresh ink stroke ending in the nib
    pts = [(120 + t, 1500 + 90 * math.sin(t / 120)) for t in range(0, 560, 6)]
    sk.line(pts, BLUE_INK, 26)
    tip = pts[-1]
    # wet blob with a highlight
    sk.ellipse((tip[0] - 70, tip[1] - 56, tip[0] + 70, tip[1] + 62), fill=BLUE_INK, outline=None)
    sk.ellipse((tip[0] - 34, tip[1] - 30, tip[0] - 4, tip[1] - 12), fill=(170, 190, 230), outline=None)
    # nib (big, coming in from the top right)
    nib = [tip, (tip[0] + 420, tip[1] - 520), (tip[0] + 640, tip[1] - 320)]
    sk.poly(nib, fill=(212, 175, 95), outline=INK, width=8)
    sk.line([tip, (tip[0] + 470, tip[1] - 380)], INK, 6)
    sk.ellipse((tip[0] + 330, tip[1] - 360, tip[0] + 380, tip[1] - 310), fill=SHEET, outline=INK, width=6)
    sk.poly([(tip[0] + 420, tip[1] - 520), (tip[0] + 960, tip[1] - 1160),
             (tip[0] + 1180, tip[1] - 960), (tip[0] + 640, tip[1] - 320)], fill=INK, width=8)
    sk.stamp()
    sk.save(path)


def write_voiceover(path, seconds=27.6, cuts=(0, 3, 8, 17, 24), rate=48000):
    """Soft tone (changes pitch each shot) plus a click on every cut."""
    pitches = (220.0, 247.0, 196.0, 262.0, 233.0)
    frames = bytearray()
    for i in range(int(seconds * rate)):
        t = i / rate
        shot = sum(1 for c in cuts if t >= c) - 1
        tone = 0.12 * math.sin(2 * math.pi * pitches[shot] * t)
        since_cut = min(t - c for c in cuts if t >= c)
        click = 0.6 * math.sin(2 * math.pi * 1500 * t) * math.exp(-since_cut * 40)
        fade = min(1.0, t / 0.05, (seconds - t) / 0.3)
        frames += struct.pack("<h", int(max(-1, min(1, (tone + click) * fade)) * 32000))
    with wave.open(str(path), "wb") as w:
        w.setnchannels(1)
        w.setsampwidth(2)
        w.setframerate(rate)
        w.writeframes(bytes(frames))


def write_ambient(path):
    ffmpeg = shutil.which("ffmpeg")
    if not ffmpeg:
        print("  ffmpeg not found; skipping ambient.mp3")
        return
    subprocess.run(
        [ffmpeg, "-loglevel", "error", "-n", "-f", "lavfi",
         "-i", "anoisesrc=color=brown:amplitude=0.5:duration=12:sample_rate=48000",
         "-af", "lowpass=f=900,afade=t=in:d=1,afade=t=out:st=11:d=1",
         "-c:a", "libmp3lame", "-q:a", "4", str(path)],
        check=True,
    )


def main():
    jobs = [
        ("stills/s1.png", s1), ("stills/s2.png", s2), ("stills/s3.png", s3),
        ("stills/s4.png", s4), ("stills/s5.png", s5),
        ("audio/voiceover.wav", write_voiceover), ("audio/ambient.mp3", write_ambient),
    ]
    for rel, make in jobs:
        path = HERE / rel
        if path.exists():
            print(f"  skip  {rel} (already exists, not touching it)")
            continue
        path.parent.mkdir(parents=True, exist_ok=True)
        make(path)
        print(f"  made  {rel}")
    return 0


if __name__ == "__main__":
    sys.exit(main())
