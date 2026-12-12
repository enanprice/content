// Try first-person tunings on one frame: node tools/povtest.cjs <sec> '<json>' ... -> out/preview/strip.jpg
const fs = require("fs"), path = require("path"), { execFileSync } = require("child_process");
const { openScene } = require("../lib/page.cjs");
(async () => {
  const [sec, ...tunes] = process.argv.slice(2), f = Math.round(Number(sec) * 30);
  const dir = path.join(__dirname, "..", "out", "preview");
  const s = await openScene();
  await s.page.evaluate(f => window.__advance(Math.max(0, f - 1)), f);
  const files = [];
  for (let i = 0; i < tunes.length; i++) {
    await s.page.evaluate(j => { window.__pov = JSON.parse(j); }, tunes[i]);
    await s.page.evaluate(f => window.__render(f), f);
    const file = path.join(dir, `pov-${i}.jpg`); files.push(file);
    await s.page.screenshot({ path: file, type: "jpeg", quality: 80 });
  }
  await s.close();
  execFileSync("ffmpeg", ["-v", "error", "-y", ...files.flatMap(f => ["-i", f]), "-filter_complex", `${files.length > 1 ? `hstack=${files.length},` : ""}scale=${Math.min(2000, 400 * files.length)}:-1`, path.join(dir, "strip.jpg")]);
})().catch(e => { console.error(e); process.exit(1); });
