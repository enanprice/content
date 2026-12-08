# inkreel

Turns a handful of still images, a voiceover and a small storyboard file into
a vertical short video, ready to upload to TikTok, Reels or Shorts.

- **Output:** `out/video.mp4`, 1080x1920, 30 fps, H.264 (yuv420p) + AAC,
  faststart (starts playing before it has fully downloaded).
- **Each still** gets a slow, eased zoom or pan.
- **Text** is burned in: ink `#1B1B1B` on a paper box `#F4EFE6`.
- **Audio:** voiceover at full level, optional ambient track 20 dB underneath.
- **Loop:** optional. The last frame becomes exactly the first frame, so the
  replay is seamless.

Runs offline. No accounts, no API keys. The only things it ever writes are
`out/video.mp4` and, while building, `out/video.partial.mp4`.

---

## 1. Install (once)

You need **Python 3.9+**, **ffmpeg**, and the **Pillow** image library.

```bash
ffmpeg -version          # if this fails, install ffmpeg:
                         #   macOS:   brew install ffmpeg
                         #   Ubuntu:  sudo apt install ffmpeg
                         #   Windows: winget install --id Gyan.FFmpeg
pip install -e .         # run from the repo root; gives you the `inkreel` command
```

If you'd rather not install anything, `pip install Pillow` and use
`python -m inkreel` everywhere this README says `inkreel`.

## 2. Try it

### The real example: "take a walk" (57 s, 31 cuts, voiceover, music)

`examples/walk/` is a complete explainer told as a discovery. It opens "Why
can't you *think*... at your desk?" and builds the answer from data:

1. **Real data.** Harvard pinged 2,250 people's phones at random moments. Their
   minds were wandering 46.9% of the time (Killingsworth & Gilbert, *Science*,
   2010).
2. **A toy model.** It is labelled TOY MODEL on screen. `idea_model.py`
   scatters 600 ideas on a map and runs 1,000 "focused" searches (circling the
   first idea) and 1,000 "wandering" ones (drift, then the occasional leap).
   Wandering finds about 43% more ideas in the same time. The parameters were
   not tuned to get a bigger number. It illustrates the idea; it isn't brain
   data.
3. **Real data again.** Stanford 2014: walking gave about +60% creative
   output, even on a treadmill facing a blank wall, but it didn't help find
   the single right answer (Oppezzo & Schwartz).
4. **The reframe.** "Thinking has two halves: wander to find ideas, focus to
   pick one."

Then come Darwin, Beethoven and Jobs, and the close: "Stop staring. Take a
walk." It's 57 s, so `check` warns that it's over 45 s. That's a choice: the
data needs the time. Cut lines from `script.json` if you want it shorter.

Four steps:

```bash
pip install edge-tts numpy                    # voiceover step + background music
python examples/walk/make_art.py              # draws the frames, sound effects and music pad (offline, ~1 min)
python examples/walk/make_voiceover.py        # speaks the script, records word timings (online)
python examples/walk/make_storyboard.py       # script + timings -> storyboard.json (offline)
inkreel build examples/walk/storyboard.json   # about 4 minutes
```

To change the video, edit **`examples/walk/script.json`** and re-run the last
three steps. Each line has:

- `say`: the words
- `tone`: the delivery. Options: `hook`, `hushed` (leaning in), `data`
  (walking through numbers), `reveal` (slow and heavy), `awe`, `explain`,
  `flat`, `deadpan`, `excited`, `punchy`, `brisk`, `amazed`, `emphatic`,
  `story`, `warm`, `closer`. They're defined at the top of
  `make_voiceover.py`. `pause_after` adds silence after a line (the beat
  after a reveal).
- `shots`: what's on screen while it's said. A shot's `"at": "some words"`
  cuts to it on those words. `"image": "sim_chart/11"` uses a single frame of
  a flipbook, which is handy for holding a finished chart. Its caption is whatever's spoken during it,
  unless you give `"text"`.

Lines are spoken one at a time so each gets its own delivery, and cuts land on
the audible word. The voice is loudness-normalised to about -14 LUFS, the
level short-video apps play at.

The music is a quiet synthesized pad (`sfx/pad.wav`, original, made by
`make_art.py`), played as the ambient track about 20 dB under the voice.

Honest caveat: it's a good synthetic voice, not a person. Your own voice,
recorded on a phone in a quiet room, will beat it, especially on the slow
"reveal" lines.

### The minimal demo

```bash
python examples/demo/make_assets.py           # placeholder stills + audio
inkreel check examples/demo/storyboard.json   # validate, print the timeline
inkreel build examples/demo/storyboard.json   # about a minute; writes out/video.mp4
```

The demo stills are sketches stamped PLACEHOLDER. The "voiceover" is a tone
with a **click on every cut**, so you can hear whether sound and picture line
up. Replace the files in `examples/demo/stills` and `examples/demo/audio` with
your own (same names), or copy the folder and edit the storyboard.
`make_assets.py` never overwrites a file that already exists.

## 3. The storyboard

```json
{
  "voiceover": "audio/voiceover.wav",
  "ambient": "audio/ambient.mp3",
  "loop": true,
  "shots": [
    {"id": "S1", "image": "stills/s1.png", "start": 0, "end": 3,
     "camera": "push_in", "text": "Desk. Blank page. Nothing."},
    {"id": "S4", "image": "stills/s4.png", "start": 17, "end": 24,
     "camera": "pull_out"}
  ]
}
```

File paths are relative to the storyboard file, not to where you run the command.

| field | required | meaning |
|---|---|---|
| `voiceover` | yes | your narration (wav, mp3, m4a: anything ffmpeg reads) |
| `ambient` | no | background sound. Plays 20 dB under the voice, repeats if short, cut to the video length |
| `loop` | no (`false`) | `true` fades the last 0.5 s into the first frame |
| `shots[].id` | yes | a name for error messages, like `"S1"` |
| `shots[].image` | yes | png/jpg. Best at **1242x2208 or larger** (9:16). A **list** of images makes a flipbook (hand-drawn animation) |
| `shots[].fps` | no (8) | flipbook drawings per second |
| `shots[].flip` | no (`loop`) | `loop` cycles the drawings; `once` plays them once and holds the last (counters, things being drawn) |
| `shots[].sfx` | no | a sound file that plays as the shot starts (whoosh, pop...) |
| `shots[].start`, `end` | yes | seconds. Shots must run back to back from 0, with no gaps and no overlaps |
| `shots[].camera` | no (`none`) | `push_in`, `pull_out`, `punch_in`, `pan_left`, `pan_right`, `none` |
| `shots[].text` | no | at most 2 lines on screen. Wrapped for you; `\n` forces a break; `*word*` inks a word in the accent colour |
| `shots[].text_size` | no (1.0) | make one card bigger (e.g. 1.35 for a hook). Must still fit 2 lines |
| `shots[].text_start`, `text_end` | no | seconds (same clock as `start`/`end`). Show the text for only part of the shot. Must sit inside the shot |
| `settings` | no | override any setting below |

**Camera moves.** `punch_in` snaps 10% closer in a quarter second, then keeps
creeping in; use it for emphasis. `push_in` moves 12% closer. `pull_out` is the reverse.
`pan_right` slides the view to the right, revealing what's on the right of the
picture; `pan_left` the opposite. Every move starts and stops gently (eased),
so cuts land on a still moment. Images that aren't 9:16 are cropped to fill the
frame, like a phone wallpaper set to "fill". Wider images give pans more room.

## 4. Settings

Put any of these in a `"settings"` block in your storyboard. For example,
`"settings": {"safe_top": 0.18, "text_position": "middle"}`.

| setting | default | what it does |
|---|---|---|
| `safe_top` / `safe_bottom` | 0.15 / 0.70 | text stays between these fractions of frame height (apps cover the top and bottom) |
| `side_margin` | 0.08 | text box keeps this fraction of width clear on each side |
| `text_position` | `"top"` | where the box sits in the safe area: `top`, `middle`, `bottom` |
| `font`, `font_size` | Patrick Hand, 84 | any .ttf/.otf path. Bigger font = fewer words fit in 2 lines |
| `ink`, `paper`, `accent` | `#1B1B1B`, `#F4EFE6`, `#B83A2E` | text, box and *emphasis* colours |
| `zoom` | 1.12 | how far push_in/pull_out travel |
| `pan_zoom`, `pan_max_travel` | 1.15, 0.30 | zoom used while panning, and the longest pan (fraction of width) |
| `ambient_db` | -20 | ambient level relative to its file |
| `sfx_db` | -12 | sound-effect level relative to their files (keep them under the voice) |
| `punch`, `punch_time` | 1.10, 0.25 | how far and how fast `punch_in` snaps |
| `words_per_second` | 3.5 | reading speed `check` assumes for text |
| `captions` | false | `true` if your text is the voiceover's words (people hear it as they read): skips the reading-speed warning |
| `loop_fade` | 0.5 | seconds of the loop cross-fade |
| `target_seconds`, `max_seconds` | 28, 45 | `check` warns above `max_seconds` |

## 5. What `check` tells you

**Errors** stop a build:

- missing or unreadable files
- shots that overlap, or leave a gap
- a first shot that doesn't start at 0
- an unknown camera name
- text that needs more than 2 lines
- `text_start`/`text_end` outside the shot
- duplicate ids
- typos in field names

`check` lists every error at once, not one per run.

**Warnings** still build, but read them:

- video longer than 45 s
- voiceover noticeably longer than the video (the end of the speech gets cut)
  or shorter than it
- an image so small it will look soft
- text on screen too briefly to read (about 3.5 words per second, plus half a
  second)
- a still held for more than 6 s with no camera move

Exit code: 0 = OK, 1 = errors, 2 = ffmpeg missing.

## 6. Making it good to watch (the tool can't do this for you)

- **Keep the top ~15-30% of each still free of anything important.** The text
  box sits there. In the first demo draft it covered the phone showing
  "10:00 → 10:10", which was the whole point of the shot.
- **Frame 1 is your thumbnail and your hook.** inkreel shows the first text
  fully on frame 1, with no fade-in. Make that image and line the strongest
  you have.
- **Cut often, and keep something moving.** The walk example averages 1.5 s
  a shot, and every shot has either a camera move or a flipbook. A still
  held for 9 s is where people scroll away.
- **One point per video.** Open on the question, close on the instruction,
  and make everything in between evidence for it.
- **Match the voiceover to the timeline.** Record first, then set shot times
  to where the words actually land. `check` prints the voiceover length next
  to the video length.
- **One idea per text card, short enough to read twice.** If `check` says
  it's too fast to read, it is.
- **Use big stills.** 1242x2208 or larger, so zooms stay sharp.
- **Cite the claim.** "Stanford, 2014 - one experiment" will get
  "which study?" comments. Have the reference ready for the description.

## 7. How it works (short version)

1. `storyboard.py` reads the JSON and collects every error and warning.
   Flipbooks are just lists of images, picked by time.
2. `camera.py` treats each still as a picture under a moving window (zoom and
   centre). Pillow draws each frame with sub-pixel accuracy, so slow moves
   glide. ffmpeg's own `zoompan` filter moves in whole pixels and visibly
   shakes on slow zooms, which is why it isn't used.
3. `text.py` measures and wraps the text in the real font. Two-line text is
   balanced ("Stanford, 2014 - / one experiment", not a lone word on line 2).
   It also draws the paper card with a soft shadow.
4. `render.py` streams the frames straight into ffmpeg (no temp images). It
   adds the eased text entrance (0.25 s fade and rise) and the loop
   cross-fade, then mixes the audio. Mono audio is copied to both speakers at
   full level, because ffmpeg's default would quietly lower it by 3 dB. A
   limiter catches clipping only if voice plus ambient go over the top.
5. The MP4 is written as `out/video.partial.mp4` and renamed only when
   ffmpeg succeeds, so a failed build never leaves you a broken video.

## 8. Tests

```bash
pip install pytest
python -m pytest
```

About a minute. The suite covers:

- validation rules and timing (seconds to frames)
- camera bounds and easing
- text wrapping and animation timing
- the loop (last frame = first frame)
- a real 2-second build, checked for the exact output format, faststart,
  ambient at -20 dB and voiceover at full level

The build tests skip themselves if ffmpeg isn't installed.

Font: Patrick Hand, by Patrick Wagesreiter, SIL Open Font License
(`inkreel/fonts/PatrickHand-OFL.txt`).
