---
name: skedaddle-look
description: SKEDADDLE's visual rules and the loop for changing how it looks: the explorer, the chase scenes, the logo, screens and buttons. Use for any design, art, animation or layout change to the game, and to send the owner a demo to approve before it goes live.
---

# How SKEDADDLE looks

## The rules
- **Style:** a pulp-adventure expedition. Old paper maps and logs, dark wood frames with brass corners, red ink for routes, bronze buttons. Fonts: IM Fell English SC for titles, Special Elite for labels, Alegreya for reading.
- **Original only.** The explorer wears a sun helmet and a red scarf. Never a fedora, whip, leather jacket or anything from a film. No film logos, themes or music.
- **The boulder is the clock.** Anything that changes the chase must keep the boulder reaching the explorer exactly when the timer hits zero.
- **Nothing covers the explorer** while a question is on screen. Losing stays non-graphic.
- **Physics should look real:** gravity is 544 u/s² (`client/world.js`). The satchel is a pendulum; stones, grass and ropes are simulated. Don't fake motion that the physics already does.
- **Phones first.** Most players are UK teenagers on phones. Check at 390×844 before desktop.
- **Speed:** the chase must hold about 60 fps in headless Chromium for a full 20-round run. Respect reduced motion.

## The files
`client/figure.js` draws the explorer. `client/runner.js` is the skeleton and its motion. `client/world.js` handles the props and physics. `client/zones.js` holds the painted backgrounds. `client/scene.js` handles camera, light and lens. `client/style.css` and `index.html` hold the screens and the logo. `favicon.svg` and `og.png` are the tab icon and the link preview.

## The loop
1. Make the change, then `npm run build-demo` and serve `dist/demo` locally.
2. Screenshot it with Playwright at phone size, and desktop if relevant. To see the whole route without answering questions, use `?preview`. Look at every screenshot yourself. Fix what looks wrong before showing anyone, and say honestly what still isn't right.
3. Run a full run check for errors and fps, then `npm test`.
4. If the logo or start screen changed, regenerate `og.png` (1200×630 start screen, with the badges, date and owner buttons hidden).
5. Show the owner: send the screenshots, and republish the demo artifact (https://claude.ai/artifact/Wierp2ekBNSGhMBW4WhiUw) from a copy of `dist/demo` with `<title>Skedaddle boulder chase</title>` and the `data-preview` script. List its files first.
6. Commit to the branch. It goes live only when the owner says so (skedaddle-deploy).

For a new visual direction, also use the frontend-design skill for the aesthetic thinking.
