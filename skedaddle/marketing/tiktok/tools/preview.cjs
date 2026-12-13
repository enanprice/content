// Preview single frames: node tools/preview.cjs 3 10.5 16 ... (seconds). Writes out/preview/t<sec>.jpg.
const fs = require("fs"), path = require("path");
const { openScene } = require("../lib/page.cjs");
(async () => {
  const times = process.argv.slice(2).map(Number).sort((a, b) => a - b);
  const dir = path.join(__dirname, "..", "out", "preview"); fs.mkdirSync(dir, { recursive: true });
  const s = await openScene();
  if (process.env.CAM) await s.page.evaluate(c => { window.__camOverride = new Function("t", "X", "gap", "R", "return " + c); }, process.env.CAM);
  for (const t of times) {
    const f = Math.round(t * 30);
    const t0 = Date.now();
    await s.page.evaluate(f => window.__advance(Math.max(0, f - 1)), f);
    if (f > 0) await s.page.evaluate(f => window.__render(f - 1), f);
    const r = await s.page.evaluate(f => window.__render(f), f);
    await s.page.screenshot({ path: path.join(dir, `t${t}.jpg`), type: "jpeg", quality: 85 });
    console.log(t, r.shot, Date.now() - t0, "ms");
  }
  if (s.errors.length) console.log("ERRORS", s.errors);
  await s.close();
})().catch(e => { console.error(e); process.exit(1); });
