// Try several cameras on one frame: node tools/camtest.cjs <sec> '<js expr>' '<js expr>' ...
// Each expr may use t, X, gap, R and returns { pos, at, fov, frameY }. Writes out/preview/cam-<i>.jpg and a strip.
const fs = require("fs"), path = require("path"), { execFileSync } = require("child_process");
const { openScene } = require("../lib/page.cjs");
(async () => {
  const [sec, ...cams] = process.argv.slice(2), f = Math.round(Number(sec) * 30);
  const dir = path.join(__dirname, "..", "out", "preview"); fs.mkdirSync(dir, { recursive: true });
  const s = await openScene();
  await s.page.evaluate(f => window.__advance(Math.max(0, f - 1)), f);
  const files = [];
  for (let i = 0; i < cams.length; i++) {
    await s.page.evaluate(c => { window.__camOverride = c === "-" ? null : new Function("t", "X", "gap", "R", "return " + c); }, cams[i]);
    await s.page.evaluate(f => window.__render(f), f);
    const file = path.join(dir, `cam-${i}.jpg`); files.push(file);
    await s.page.screenshot({ path: file, type: "jpeg", quality: 80 });
  }
  if (s.errors.length) console.log("ERRORS", s.errors);
  await s.close();
  const args = files.flatMap(f => ["-i", f]);
  execFileSync("ffmpeg", ["-v", "error", "-y", ...args, "-filter_complex", `${files.length > 1 ? `hstack=${files.length},` : ""}scale=${Math.min(1600, 400 * files.length)}:-1`, path.join(dir, "strip.jpg")]);
})().catch(e => { console.error(e); process.exit(1); });
