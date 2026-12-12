# SKEDADDLE TikTok #1: "He almost made it"

Paste everything below the line into a fresh Claude Code session that has the `enanprice/content` repo (branch `claude/modest-franklin-5tgvh2`). The game lives in `skedaddle/`.

---

Work in the `enanprice/content` repo on branch `claude/modest-franklin-5tgvh2`. You're making a 30-second vertical TikTok advert for SKEDADDLE, a daily browser trivia game I run. Live at https://enanprice.github.io/skedaddle/. The game is in this repo under `skedaddle/`. Read `skedaddle/index.html`, `skedaddle/client/style.css`, `skedaddle/client/runner.js`, `skedaddle/client/audio.js`, `skedaddle/client/zones.js`, `skedaddle/shared/config.js` and `skedaddle/data/questions/2026-12-08.json` before you write any code. All the facts below come from that code, so if something here disagrees with the repo, the repo wins and you tell me what was different.

## The video in one sentence

A 3D version of the game's explorer sprints from a giant boulder, answers three questions on screen and gets them right. On the fourth he guesses wrong twice, the clock runs out and the boulder flattens him. Then we cut to the real game in a browser on a phone, showing the same run ending and its results screen, and finish on the call to action.

## Deliverables

1. `skedaddle/marketing/tiktok/out/skedaddle-tiktok-01.mp4`: 1080×1920, 30 fps, H.264 (yuv420p, CRF 18) plus AAC 192k stereo, 29 to 32 s long.
2. `skedaddle/marketing/tiktok/out/cover.jpg`: a 1080×1920 cover frame (see Shot 6).
3. The full source under `skedaddle/marketing/tiktok/`, which re-renders the video with one command: `npm run tiktok` (add the script to `skedaddle/package.json`).
4. `skedaddle/marketing/tiktok/out/contact-sheet.png`: one frame every second, in a grid, so I can check it at a glance.

Don't touch the game's own code in `client/` or `shared/`. Everything you build lives in `marketing/tiktok/`. Commit to the branch with a plain message and push. No pull request.

## Toolchain (no choice here, it has to be deterministic)

- Three.js (the npm package, a pinned exact version) in a page served locally, rendered in the pre-installed headless Chromium through Playwright. Don't run `playwright install`.
- Deterministic frames: the page exposes `window.__render(frameIndex)`, which sets the scene to time `t = frameIndex / 30` and draws it. Playwright calls it for every frame and screenshots the canvas plus the HTML UI overlay. No `requestAnimationFrame` and no wall-clock time anywhere in the 3D part. Seeded randomness only (copy `mulberry32` from `shared/rng.js`).
- Pipe the frames to ffmpeg (check it's installed; if it isn't, install it with apt). Mux the audio from step "Sound".
- Render the UI overlay as real HTML/CSS over the WebGL canvas, using the game's own `client/style.css` and the same class names and markup as `index.html`, so the plaque, timer, HUD and answer tray are pixel-identical to the game. Don't redraw the UI in Three.js and don't approximate it.
- The fonts are IM Fell English SC, Special Elite and Alegreya from Google Fonts. Download the woff2 files once into `marketing/tiktok/fonts/` and load them locally so the render never depends on the network. Wait for `document.fonts.ready` before frame 0.

## Hard rules

- **Original character only.** This is a generic pulp-adventure explorer. Don't use a fedora, whip, leather jacket or stubble-hero face, don't play the famous theme or anything like it, and don't put any film or game logo in shot. He wears a pith-style sun helmet and a red scarf. Nobody should be able to say he's Indiana Jones.
- **Every word on screen must be real game copy.** Each question, answer, note and label is listed below exactly as the game shows it: copy-paste them, don't retype them. Curly quotes stay curly.
- **No made-up stats.** No "10,000 players", no fake leaderboard, no "Ahead of X%" line. The browser segment is a real recording, so it only shows what the game really shows.
- **No alcohol on screen.** Stage 10 of this day is a mojito question. We never reach it, so it must not appear anywhere.
- Text stays inside the TikTok safe area: nothing important in the top 150 px, the bottom 380 px or the right 140 px (that's where the caption, buttons and username sit). The game UI is laid out for a phone, so scale the whole overlay to fit inside x 40–940, y 150–1540.

## The real game data (the run of 8 December 2026)

Config, from `shared/config.js`: 20 stages; a 15-second timer for stages 1–10 and 10 seconds from stage 11. The tiers are easy (1–5), medium (6–10), hard (11–15) and brutal (16–20). The tagline is "20 questions. One boulder. One run a day."

Zones, from `client/zones.js`:

| Stages | Zone label (HUD) | How he moves |
|---|---|---|
| 1–3 | Temple | on foot, dark stone corridor (darkness 0.48) |
| 4–5 | Caves | on foot (darkness 0.42) |
| 6–7 | Jungle | on foot, and a falling tree he jumps |
| 8–9 | River | swimming |
| 10–12 | Jeep | driving |

We only use Temple, Caves and Jungle. He's on foot the whole time, which is why he dies in stage 7.

The questions we show, each one checked against the game's own matcher (`judgeAny` in `shared/match.js`):

| Stage | Tab text (rendered uppercase by CSS) | Question | Typed | Result in game |
|---|---|---|---|---|
| 1 | easy · geography | A country whose name begins with B | Brazil | ✓ first guess |
| 4 | easy · sport & games | A colour on a classic Rubik's Cube | Blue | ✓ first guess |
| 6 | medium · music & film | A member of Coldplay | Chris Martin | ✓ first guess |
| 7 | medium · geography | A country with a North Sea coastline | Sweden, then Iceland | ✗ ✗, then time runs out |

Stages 2, 3 and 5 appear only as half-second flashes (see Shot 3). Their real answers, typed first time: stage 2 "A UK prime minister since 1945" → Margaret Thatcher (type the full name: typing just "Thatcher" makes the game show `✓ Margaret Thatcher`, which wouldn't match the typing); stage 3 "A London airport" → Heathrow; stage 5 "A month with 30 days" → June.

Stage 7's right answers are France, Germany, United Kingdom, Norway, Belgium, Netherlands and Denmark. The game counts Sweden and Iceland as wrong (Sweden's coast is on the Skagerrak and Kattegat, which the game doesn't treat as North Sea). That's the hook: half the comments will argue about Sweden.

### Exact UI strings (from `client/main.js` and `index.html`)

- HUD plate, top left: zone label (e.g. `Temple`, uppercase via CSS), then `<b>1</b>/20`, then the little trail.
- Timer, top centre: the brass dial with the number and `sec` under it. It gets the `urgent` class (red) at 3 s or less.
- Question plaque: the `.q-meta` tab, then `.q-text`.
- Answer tray: the input has the placeholder `Type your answer`, the button says `Go` and the note under it reads `Enter to guess, as often as you like. Small typos are forgiven.`
- Right answer: the note becomes `✓ Brazil` (the matched answer) and the chime plays.
- Wrong guess: `✗ Not “Sweden”. Keep guessing.` (curly quotes), the "nope" sound plays and the scene jolts.
- Caught, as the boulder hits: `✗ Caught. France would have done` (the game reveals the first listed answer).
- Before each run, a 3, 2, 1 countdown in huge type (class `countdown pop`), with a tick on each number and "go" at the end.

Look these up in the code and use the real markup. Don't trust my retyping over the source.

## The explorer (3D)

Build him procedurally in Three.js: low-poly, flat-shaded with soft lighting, a stylised game-trailer look, not photoreal. He has to read as the same man as the 2D sprite in `client/runner.js`.

- **Colours** (from `COLORS` in `runner.js`): skin #c8906c, hair #2a1a12, shirt #b39a6a (shadow #8c7650), belt #3a2716, trousers #5f4b37, boots #2a211c, scarf #c63b2b (dark #8e2419), strap #3b2a1b, satchel #7a5a36, sun helmet #d9c79c (shade #a8956a, band #5a4330).
- **Proportions** (from `LEN`, in units where u = 1/100 of his height): thigh 23, shin 23, torso 30, neck 4, head 7.5, upper arm 16, forearm 15.
- **Rig:** hips → spine → chest → neck → head; shoulders → upper arm → forearm → hand; hips → thigh → shin → foot with a toe joint. You can use a simple skinned mesh or rigid low-poly parts parented to bones. Rigid parts are fine if the joints are hidden by sleeves and boots.
- **Secondary motion:** the scarf is a 6-segment verlet chain trailing behind him, longer at sprint. The satchel bounces on a damped spring off the hip. The helmet lags the head very slightly on a spring.

### Movement (this is what sells it, so port it, don't invent it)

Port the gait from `client/runner.js` into 3D: `cadenceFor`, `stride`, `reach` (two-bone IK), `hermite` and `POSES.run`, plus the jump keyframes and the landing squash. That code already plants the feet: the measured foot slip is a median of 0. Keep it that way in 3D.

- Cadence is `cadenceFor(v) = 1.15 + v/380` cycles per second, with v in u/s. On foot in these zones, v = 150 (Temple, Caves) and 160 (Jungle).
- Stance feet are locked to the ground, with IK from the hip. During stance, the ground under the foot moves at exactly the camera-relative speed. Check it: log the world-space x of a planted foot over its stance; it must drift by less than 1 cm per frame.
- Hip bob follows `POSES.run` (bob lerps 2.1 → 2.6 with effort, a dip at mid-stance, a rise in flight). Forward lean lerps from 0.2 to 0.38 rad with effort. The arms counter-swing, lagging 0.3 rad, with elbows at about 1.45 ± 0.38 rad. The head stays level, which a real runner does.
- Effort: 0.3 in Temple, building to 0.6 with panic, and 1.0 (full sprint) in the last 5 seconds of stage 7.
- He glances back at the boulder over his shoulder twice in the video (eased with `sstep(0.7, 0.93, …)`, as in the game), with his eyes widening.
- The jump (Shot 5): take-off, tuck and land keyframes from `POSES.jump`, a 0.1 s blend in and 0.16 s out, and the landing squash spring.

### The boulder

A rough sphere about 2.6× his height. Use an icosahedron with displaced noise and flat shading, pale sandstone #b9a27a with darker grime, plus a few carved glyph bands of simple geometric runes (no real-world script). It rolls at the right angular speed (ω = v / R) so it never looks like it's sliding. Dust kicks up from its contact point, and small stones skitter ahead. There's a camera shake of 2–4 px, rising as it closes in.

## Shots (30 fps; times in seconds)

**Shot 1, 0.0–2.2: the hook.** Low camera, a tight shot of his boots slamming onto temple flagstones, then a rack focus to the boulder filling the corridor behind him. The 3, 2, 1 countdown plays in the real `.countdown` element, compressed to 0.6 s per number. The first audio frame is a tick. No logo yet; the boulder is the logo.

**Shot 2, 2.2–6.5: stage 1, Temple.** Camera: a three-quarter front tracking shot, 1.2 m ahead of him and slightly low, with the boulder looming behind. The HUD shows `TEMPLE` `1/20`. The timer starts at 15 and counts down in real time. The plaque shows `EASY · GEOGRAPHY` / `A country whose name begins with B`. Show "Brazil" being typed into the real input at a human rhythm (80–140 ms per key, seeded jitter) and submitted at about 4.5 s. Then `✓ Brazil` and the chime play, and the boulder falls back a few metres with the "retreat" sound. The timer must have counted continuously while it's on screen; never jump it.

**Shot 3, 6.5–8.0: the montage.** Three 0.5 s flashes, each a different camera angle: stage 2 (`TEMPLE 2/20`, `A UK prime minister since 1945`, `✓ Margaret Thatcher`), stage 3 (`TEMPLE 3/20`, `✓ Heathrow`), then the cut into the cave. A "gate" boom plays on the zone change to Caves. In each flash, show the plaque and the ✓ note only; don't show the timer (so time compression never shows).

**Shot 4, 8.0–12.5: stage 4, Caves, then stage 5.** It's darker, lit by his own lamp glow and amber light falling from the cave mouth. The plaque shows `EASY · SPORT & GAMES` / `A colour on a classic Rubik's Cube`. Type "Blue" fast (he's confident) at about 9.6 s; `✓ Blue` and the chime. Then a 0.5 s flash of stage 5 (`CAVES 5/20`, `✓ June`) and the gate boom into the jungle.

**Shot 5, 12.5–17.5: stage 6, Jungle.** Daylight with dappled green (leaf #3f6b2a), mist and hanging vines. The plaque shows `MEDIUM · MUSIC & FILM` / `A member of Coldplay`. A tree creaks and falls across the path at about 13.5 s; he jumps it (take-off, tuck, land with squash) while the boulder smashes straight through it in splinters. Type "Chris Martin" at about 16 s; `✓ Chris Martin` and the chime. The camera swings round to a side-on view, like the 2D game, so the next shot echoes the real thing.

**Shot 6, 17.5–24.5: stage 7, the fail.** `JUNGLE 7/20`, `MEDIUM · GEOGRAPHY` / `A country with a North Sea coastline`. The timer starts at 15. At 18.8 s he types "Sweden" and submits: `✗ Not “Sweden”. Keep guessing.`, the nope sound and a camera jolt. The boulder gains. Hard cut to the timer at 5 (this is the only time jump, and it's hidden by the cut). He types "Iceland" and submits at about 20.8 s: `✗ Not “Iceland”. Keep guessing.` Now he's in a full sprint (effort 1.0) and the grind gets frantic. At 3, 2 and 1 the timer turns urgent red with a tick on each. He glances back and his eyes widen. At exactly 0, the boulder hits: crush sound, a white flash of 2 frames, then black for 6 frames. The caught note `✗ Caught. France would have done` lands as the boulder hits, never before. Keep it tasteful: he's knocked flat under the boulder's shadow and his helmet rolls out of shot. No blood, no gore. It should land as funny, not grim.

Cover frame for `cover.jpg`: the 3 s point of Shot 6, with the boulder at its closest and the timer red, showing `3`.

**Shot 7, 24.5–29.0: the browser.** A real screen recording of the actual game (see "Browser segment"), placed in a clean phone frame: a generic rounded black bezel with no brand, no notch logo and no Apple or Samsung styling, plus a minimal generic browser bar showing `enanprice.github.io/skedaddle`. The phone sits on a dark warm background (#1b120a) with a slight 3D tilt that settles flat. It shows the same run's end: the 2D runner on stage 7 crushed by the 2D boulder, then the results screen: `The boulder caught you in stage 7`, the score `6` `/20` `stages survived`, the route map, and the fatal box with `Stage 7: A country with a North Sea coastline`, `Any of these would have done: France, Germany, United Kingdom, Norway, Belgium, Netherlands, Denmark`, and `✗ Out of time. Your guesses: Sweden, Iceland`. Push in gently on the fatal box at the end.

**Shot 8, 29.0–31.0: the CTA.** Over the dark background, in the game's fonts and palette (paper #e6d3a7, ink #2a1a0b, red ink #8c2714, brass #c9973f):
- `SKEDADDLE` (IM Fell English SC, large, in the logo style from `.logo` in style.css)
- `20 questions. One boulder. One run a day.`
- `Free in your browser · enanprice.github.io/skedaddle`
- `New run every midnight`

Hold for 1.5 s with the last boulder rumble fading.

## Browser segment (real footage, not a mock-up)

Record it with Playwright from the demo build. Don't use the live site, because a run there would land on the real leaderboard.

1. `cd skedaddle && npm run build-demo`, then serve `dist/demo` on a local port.
2. Pin the game's date to 8 December 2026 without freezing timers. Use an init script that subclasses `Date` so that `Date.now()` and `new Date()` return the real time shifted by a fixed offset to 2026-12-08 12:00 Europe/London. Don't use `page.clock.install`: it breaks the scene's animation. Leave `performance.now` alone.
3. Viewport 390×844 with `deviceScaleFactor: 3`, `recordVideo` at that size. Hide the `Demo` badge with an injected style `#mode-badge{display:none!important}` (it only exists in demo builds).
4. Press Start, then answer stages 1–6 first time (Brazil, Margaret Thatcher, Heathrow, Blue, June, Chris Martin), waiting about 2 s on each like a person would. At stage 7, type Sweden, then Iceland, and let the timer run out. Wait for the results screen and 3 s more.
5. Use only stage 7's last ~2 s plus the results screen. Check the results show 6 green squares, then a red one, then black ones. That only happens if every earlier answer was right first time; if it doesn't, the answers were typed wrong.
6. Don't add anything the game didn't draw. In demo mode there's no rank line. Good: leave it that way.

## Sound (generated, so it matches the game exactly)

Render the whole soundtrack offline with `OfflineAudioContext` (48 kHz stereo) in the same headless browser, porting the synth recipes in `client/audio.js` so the sounds are the game's own. Write it to a WAV file and mux it. The recipes, which you check against the file:

- **step:** a 0.07 s noise burst through a 380 Hz lowpass plus an 85 Hz tone. Fire it on every foot contact from the gait (half-cycles), panned slightly left/right per foot.
- **grind** (the boulder loop): bandpass noise centred at 140 + k²·520 Hz (700 when frantic), where k is the boulder's closeness 0–1, plus a 38 Hz sawtooth hum. It rises with proximity and runs under everything from Shot 1 to the crush.
- **chime** (right): sines at 880, 1320 and 1760 Hz. **nope** (wrong): a 150→95 Hz square. **tick:** a 660 Hz square. **go:** a 990 Hz square.
- **gate** (zone change): 70→40 Hz plus a burst. **retreat:** a bandpass burst as the boulder falls back.
- **crush:** a 160→60 Hz square, a 52→30 Hz sine, a 1.1 s lowpass burst and the bandpass layer, exactly as in the file.
- Add only: a typing click per keypress (a short 2 kHz-bandpassed noise tick, quiet), the falling tree's creak and crack (filtered noise), and a soft low drone bed for Shots 7–8. No music that imitates any film score.
- Mix: peak −1 dBFS, around −14 LUFS integrated. Measure with ffmpeg `loudnorm` and report it.
- Sync: every sound is scheduled from the same frame clock as the visuals. Steps land on the exact frame a foot touches down; the crush lands on the frame of impact.

## Before you tell me it's done

Run these checks and report each one as pass or fail, with numbers:

1. Every question and answer string on screen is grep-identical to `data/questions/2026-12-08.json` and `client/main.js`. Run every typed answer through `judgeAny` and print the results: Brazil, Blue, Chris Martin, Margaret Thatcher, Heathrow and June must be true, and the `matched` value must equal what was typed; Sweden and Iceland false.
2. The timer is continuous in every shot where it's visible. The only jump is at the hard cut in Shot 6.
3. Foot slip: the planted-foot drift log, with its maximum.
4. Duration 29–32 s, 1080×1920, 30 fps, audio present. Print `ffprobe` output.
5. Safe area: take frames at 3, 10, 16, 22 and 27 s with the safe-area boxes drawn on top (debug copies only) and confirm nothing important crosses them.
6. Nothing resembling a famous film character, logo or theme. Describe in one line what he wears.
7. The browser segment is from the demo build with the date pinned and the Demo badge hidden, and the results match the 3D run (stage 7, score 6, guesses Sweden and Iceland).
8. Send me the mp4, the cover and the contact sheet.

If any of this can't be done exactly as written, say which part and why, and give the closest honest alternative. Don't quietly fake it.
