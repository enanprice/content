# SKEDADDLE TikTok 01

A 30-second vertical advert (1080×1920, 30 fps), rendered from source:

```
npm run tiktok            # from skedaddle/: installs three (pinned) and runs render.cjs
node render.cjs --record  # also re-records the browser segment from the demo build
```

- `scene/`: the render page. Three.js scene (first person: the camera is the explorer's eyes), the game's own
  HTML/CSS overlay (`/game/index.html` markup, `client/style.css`), the timeline, and the offline soundtrack.
- `record-browser.cjs`: plays the demo build (`npm run build-demo`) in headless Chromium with the date pinned
  to 2026-12-08 and records the end of stage 7 and the results screen.
- `render.cjs`: renders every frame in order through `window.__render(frame)`, pipes them to ffmpeg, renders and
  normalises the soundtrack, muxes, and writes the cover, contact sheet, safe-area frames and `out/checks.md`.
- `tools/`: previews (`preview.cjs`, `seq.cjs`, `camtest.cjs`, `povtest.cjs`), fonts download, `checks.cjs`.
- `fonts/`: the game's Google Fonts, stored locally.
