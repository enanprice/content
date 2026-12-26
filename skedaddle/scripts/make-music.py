#!/usr/bin/env python3
"""The chase music: an original swung caper in D minor, written here note by note and played by FluidSynth with the
FluidR3 GM soundfont (MIT licence). Two loops of exactly the same length: `caper` (always on) and `danger` (fades up as the
head closes in). Needs: apt install fluidsynth fluid-soundfont-gm ffmpeg. Run: python3 scripts/make-music.py"""
import os, random, struct, subprocess, tempfile
BPM, BARS, TPB = 138, 24, 480
OUT = os.path.join(os.path.dirname(__file__), "../assets3d/sfx")
SF = "/usr/share/sounds/sf2/FluidR3_GM.sf2"
LOOP = BARS * 4 * 60 / BPM
random.seed(7)

# root (MIDI, bass octave), chord tones above it; half bars as [first, second]
Dm, G7, Bb7, A7, Gm, C7, F, Bb, Em = (38, (0, 3, 7, 9)), (43, (0, 4, 7, 10)), (46, (0, 4, 7, 10)), (45, (0, 4, 7, 10)), (43, (0, 3, 7, 10)), (36, (0, 4, 7, 10)), (41, (0, 4, 7, 9)), (46, (0, 4, 7, 9)), (40, (0, 3, 6, 10))
A = [[Dm], [Dm], [Bb7], [A7], [Dm], [G7], [Bb7, A7], [Dm, A7]]
FORM = A + A + [[Gm], [C7], [F], [Bb], [Em], [A7], [Dm, Bb7], [Em, A7]]

# The tune: (bar, beat, length, pitch). Off-beats fall at .667: it swings.
T = [(0, 1.667, .3, 57), (0, 2, .6, 62), (0, 2.667, .3, 65), (0, 3, .9, 64), (1, 0, 1.2, 63), (1, 1.667, .3, 62), (1, 2, .5, 57),
     (2, 1.667, .3, 58), (2, 2, .6, 62), (2, 2.667, .3, 68), (2, 3, .9, 67), (3, 0, 1.2, 64), (3, 1.667, .3, 61), (3, 2, .5, 57),
     (4, 1.667, .3, 57), (4, 2, .6, 62), (4, 2.667, .3, 65), (4, 3, .9, 69), (5, 0, .6, 67), (5, .667, .3, 65), (5, 1, .6, 62), (5, 1.667, .3, 59), (5, 3, .3, 59),
     (6, 0, .6, 58), (6, .667, .3, 62), (6, 1, .6, 65), (6, 1.667, .3, 68), (6, 2, .9, 69), (6, 3, .3, 67), (6, 3.667, .3, 64), (7, 0, .3, 62), (7, 1.667, .3, 62), (7, 2, .3, 61)]
B = [(0, 0, 1.6, 70), (0, 1.667, .3, 69), (0, 2, .6, 67), (0, 2.667, 1, 62), (1, 1, .3, 64), (1, 1.667, .3, 67), (1, 2, 1.4, 70), (2, 0, 1.6, 69), (2, 1.667, .3, 67), (2, 2, .6, 65), (2, 2.667, 1, 60),
     (3, 1, .3, 62), (3, 1.667, .3, 65), (3, 2, 1.4, 69), (4, 0, .6, 67), (4, .667, .3, 64), (4, 1, .6, 70), (4, 1.667, .3, 69), (4, 2.667, .3, 67), (5, 0, .6, 64), (5, .667, .3, 61), (5, 1, .6, 67), (5, 1.667, .3, 64), (5, 2.667, .6, 57),
     (6, 0, .3, 62), (6, 1, .3, 62), (6, 1.667, .6, 65), (6, 2.667, .3, 68), (7, 0, .3, 67), (7, 1, .3, 64), (7, 2, .3, 61), (7, 2.667, .3, 64), (7, 3, .3, 69)]

def chord(bar, beat):
    c = FORM[bar % BARS]; return c[-1] if beat >= 2 else c[0]

def caper():
    n = []  # (channel, start beat, length, pitch, velocity)
    for bar in range(BARS):
        at = bar * 4
        # Walking bass: root, a chord tone, another, then a step into the next root.
        for beat in range(4):
            root, tones = chord(bar, beat); nxt = chord(bar + (beat == 3), (beat + 1) % 4)[0]
            p = root if beat == 0 or (beat == 2 and len(FORM[bar]) > 1) else nxt + (1 if (bar + beat) % 3 else -1) if beat == 3 else root + tones[[0, 2, 3][beat] if bar % 2 else [0, 1, 2][beat]]
            n.append((0, at + beat, .86, p, 96 - 10 * (beat % 2)))
        if bar % 4 == 3: n.append((0, at + 2.667, .25, chord(bar, 2)[0] + 12, 60))
        # Plucked strings answer off the beat; the vibraphone lays a soft chord under the second and third times round.
        for beat in ((1, 3) if bar % 2 == 0 else (1, 2.667)):
            root, tones = chord(bar, beat)
            for t in tones[1:]: n.append((1, at + beat, .22, 48 + (root + t) % 12 + 12, 58))
        if bar >= 8:
            root, tones = chord(bar, 0)
            for t in tones[1:]: n.append((2, at + .667 * (bar % 2), 1.8, 60 + (root + t) % 12, 38))
        # Brushes: ding, ding-a-ding, with the hi-hat closing on two and four.
        for beat, v in ((0, 52), (1, 62), (1.667, 40), (2, 52), (3, 62), (3.667, 40)): n.append((9, at + beat, .2, 51, v))
        for beat in (1, 3): n += [(9, at + beat, .2, 44, 66), (9, at + beat, .2, 37, 38)]
        for beat in (0, 1, 2, 3): n.append((9, at + beat, .5, 38, 34 + 14 * (beat % 2)))
        if bar % 8 == 7:
            for i, p in enumerate((48, 47, 45, 43)): n.append((9, at + 2 + i * .5, .2, p, 62 + i * 6))
    for start, tune, lead in ((0, T, 3), (8, T, 4), (16, B, 3)):
        for bar, beat, length, p in tune:
            s = (start + bar) * 4 + beat
            n.append((lead, s, length, p - (12 if lead == 3 and start == 0 else 0) + (12 if lead == 4 else 0), 84))
            n.append((1, s, .25, p + 12, 62) if start != 8 else (3, s, length, p - 12, 62))
    return n, {0: 32, 1: 45, 2: 11, 3: 70, 4: 59}, {0: (112, 64), 1: (100, 40), 2: (74, 88), 3: (104, 72), 4: (72, 54), 9: (84, 64)}

def danger():
    n = []
    for bar in range(BARS):
        at = bar * 4
        for i in range(8):
            beat = i // 2 + (.667 if i % 2 else 0); root, tones = chord(bar, beat)
            p = root + (12 if i in (3, 6) else 0) + (1 if i == 7 else 0)
            n += [(0, at + beat, .24, p + 12, 92 if i % 2 == 0 else 70), (1, at + beat, .22, p, 84 if i % 2 == 0 else 60)]
        root, tones = chord(bar, 0)
        for t in (tones[1], tones[2]): n.append((2, at, 3.9, 60 + (root + t) % 12 + (12 if bar % 4 > 1 else 0), 54 + 6 * (bar % 4)))
        n += [(3, at, .8, root, 92), (3, at + 2.667, .3, root, 64), (3, at + 3, .6, root, 78)]
        for beat, p, v in ((0, 41, 90), (.667, 43, 56), (1, 43, 66), (1.667, 45, 56), (2, 41, 84), (2.667, 43, 60), (3, 45, 74), (3.667, 45, 62)): n.append((9, at + beat, .2, p, v))
        if bar % 4 == 3: n += [(4, at + 2, .4, chord(bar, 2)[0] + 24, 88), (4, at + 2.667, .9, chord(bar, 2)[0] + 25, 96)]
    return n, {0: 48, 1: 43, 2: 44, 3: 47, 4: 60}, {0: (104, 50), 1: (100, 74), 2: (70, 64), 3: (104, 64), 4: (80, 60), 9: (92, 64)}

def vlq(v):
    out = [v & 127]
    while v > 127: v >>= 7; out.append(v & 127 | 128)
    return bytes(reversed(out))

def render(name, part, brate, channels):
    notes, programs, mix = part(); ev = [(0, bytes([0xC0 | 9, 40]))]
    for ch, p in programs.items(): ev.append((0, bytes([0xC0 | ch, p])))
    for ch, (vol, pan) in mix.items(): ev += [(0, bytes([0xB0 | ch, 7, vol])), (0, bytes([0xB0 | ch, 10, pan])), (0, bytes([0xB0 | ch, 91, 34]))]
    notes = [(ch, s, d, p, v + random.gauss(0, 4), random.gauss(0, 5)) for ch, s, d, p, v in notes]   # a human touch, the same every lap
    for lap in range(3):   # played three times over: the middle one has the last one's echoes in it, so the join can't be heard
        for ch, s, d, p, v, late in notes:
            on = max(0, round((lap * BARS * 4 + s) * TPB + late)); vel = max(1, min(127, round(v)))
            ev += [(on, bytes([0x90 | ch, p, vel])), (on + round(d * TPB), bytes([0x80 | ch, p, 0]))]
    ev.sort(key=lambda e: (e[0], e[1][0] >> 4 != 0xC, e[1][0] >> 4 != 8)); data = b"\0\xff\x51\x03" + struct.pack(">I", round(6e7 / BPM))[1:]; t = 0
    for at, b in ev: data += vlq(at - t) + b; t = at
    data += b"\0\xff\x2f\0"
    with tempfile.TemporaryDirectory() as d:
        mid, wav = d + "/a.mid", d + "/a.wav"
        open(mid, "wb").write(b"MThd" + struct.pack(">IHHH", 6, 0, 1, TPB) + b"MTrk" + struct.pack(">I", len(data)) + data)
        subprocess.run(["fluidsynth", "-ni", "-q", "-g", "0.5", "-r", "44100", "-F", wav, SF, mid], check=True)
        subprocess.run(["ffmpeg", "-y", "-loglevel", "error", "-ss", f"{LOOP - .1:.5f}", "-t", f"{LOOP + .3:.5f}", "-i", wav, "-af", "highpass=f=55,acompressor=threshold=-18dB:ratio=2.5:attack=12:release=160:makeup=2,volume=VOLdB".replace("VOL", "3"), "-ac", str(channels), "-b:a", brate, f"{OUT}/{name}.mp3"], check=True)

for job in (("music_caper", caper, "96k", 2), ("music_danger", danger, "64k", 1)): render(*job)
print("loop seconds", round(LOOP, 5))
