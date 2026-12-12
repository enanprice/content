// Render frames in order from 0 (or from a start, advancing without drawing) and save chosen ones:
// node tools/seq.cjs <fromSec> <toSec> <saveSec...>. Writes out/preview/s<sec>.jpg.
const fs = require("fs"), path = require("path");
const { openScene } = require("../lib/page.cjs");
(async () => {
  const [from, to, ...save] = process.argv.slice(2).map(Number);
  const dir = path.join(__dirname, "..", "out", "preview"); fs.mkdirSync(dir, { recursive: true });
  const s = await openScene();
  const f0 = Math.round(from * 30), f1 = Math.round(to * 30), keep = new Set(save.map(x => Math.round(x * 30)));
  if (f0 > 0) await s.page.evaluate(f => window.__advance(f), f0);
  for (let f = f0; f <= f1; f++) {
    await s.page.evaluate(f => window.__render(f), f);
    if (keep.has(f)) await s.page.screenshot({ path: path.join(dir, `s${+(f / 30).toFixed(2)}.jpg`), type: "jpeg", quality: 85 });
  }
  if (s.errors.length) console.log("ERRORS", s.errors);
  await s.close();
})().catch(e => { console.error(e); process.exit(1); });
