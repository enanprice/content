---
name: skedaddle-look
description: SKEDADDLE's visual rules and the loop for changing how it looks: the burglar, the statue heads, the museum galleries, the logo, screens and buttons. Use for any design, art, animation or layout change to the game, to add a new historical figure, and to send the owner a demo to approve before it goes live.
---

# How SKEDADDLE looks

## The rules
- **Story:** a museum break-in. A burglar tries to steal a statue; its head falls off, the shoulders stay on the plinth, and the head rolls after them. A different historical figure every day.
- **Style:** photographic 3D galleries; screens like museum labels and a floor plan: ivory card, ink, one red. Fonts: Bowlby One for titles, Archivo for everything else.
- **Original only.** Masked burglar, striped jumper, swag bag. Never a fedora, whip, leather jacket or anything from a film.
- **Figures:** long dead, clothed, not religious, not hateful. The scan must be CC0 or CC BY and credited in `assets3d/CREDITS.md`.
- **The head is the clock.** It must reach the burglar exactly when the timer hits zero. The head rolls at a steady speed; the burglar is the one who sprints and tires.
- **Nothing covers the burglar** while a question is on screen. Losing stays non-graphic.
- **Physics should look real.** A head isn't round: `reach(roll)` in `scene3d.js` is its real outline, so it lurches and thumps without sliding.
- **Phones first.** Check at 390x844 before desktop. The game must start even if the 3D doesn't.

## The files
`client/scene3d.js` is the chase, camera and opening. `gl-museum.js` builds the galleries, `gl-zones.js` swaps them, `gl-ride.js` the vehicles, `gl-clue.js` the labels. `client/scene.js` is the lite version made of pictures (`?flat`). `shared/figures.js` is who falls on which day. `style.css`, `index.html` and `client/map.js` hold the screens, logo and floor plan. `og.png` is the link preview.

## A new figure
Add it to `shared/figures.js` with `assets3d/heads/<id>.glb`, `<id>_arm.webp` and `<id>.webp` (side view for the lite version), its credit, its material in `STUFF` (`scene3d.js`) and its questions. Look at it in the game before shipping: many scans are hollow, spiky or barely a likeness.

## The loop
1. Make the change, then `npm run build-demo` and serve `dist/demo` locally.
2. Screenshot at phone size, and desktop if relevant. Look at every picture yourself, fix what looks wrong, and say honestly what still isn't right.
3. Check a full run for errors and speed, then `npm test`.
4. If the logo or opening changed, regenerate `og.png` (1200x630).
5. Send the owner the pictures. Commit to the branch. It goes live only when the owner says so (skedaddle-deploy).
