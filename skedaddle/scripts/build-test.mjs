// A private copy of the game for trying the 3D on a real phone: npm run -s build-demo && node scripts/build-test.mjs
// Same as the demo, plus a bar to tour the places and read the frame rate. It carries no upcoming questions or answers.
import { cpSync, readFileSync, writeFileSync, rmSync, readdirSync } from "node:fs";
import { execFileSync } from "node:child_process";
import { londonDate } from "../shared/date.js";
const OUT = "dist/test", edit = (f, fn) => writeFileSync(`${OUT}/${f}`, fn(readFileSync(`${OUT}/${f}`, "utf8")));
rmSync(OUT, { recursive: true, force: true }); cpSync("dist/demo", OUT, { recursive: true });
rmSync(`${OUT}/sitemap.xml`);
const { DAYS, PRACTICE } = await import("../dist/demo/client/demo-data.js");
const today = londonDate(Date.now()), dates = Object.keys(DAYS).sort(), used = dates.filter(d => d < today), days = {};
dates.forEach((d, i) => { days[d] = d < today ? DAYS[d] : DAYS[used[i % used.length]].map(q => ({ ...q, date: d, id: q.id.replace(/^\d{4}-\d\d-\d\d/, d) })); });
writeFileSync(`${OUT}/client/demo-data.js`, `export const DAYS = ${JSON.stringify(days)};\nexport const PRACTICE = ${JSON.stringify(PRACTICE)};\n`);
// Radiance skies have no web media type; every host serves .bin.
for (const d of ["open", "jungle"]) for (const f of readdirSync(`${OUT}/assets3d/${d}`)) if (f.endsWith(".hdr")) { cpSync(`${OUT}/assets3d/${d}/${f}`, `${OUT}/assets3d/${d}/${f}.bin`); rmSync(`${OUT}/assets3d/${d}/${f}`); }
edit("client/gl-assets.js", s => s.replace("hdr.loadAsync(url(p))", 'hdr.loadAsync(url(p + ".bin"))'));
edit("client/scene3d.js", s => s.replace('q.has("trace")', "true"));
edit("index.html", s => s.replace(/<title>[^<]*<\/title>/, '<title>Skedaddle 3D test</title>\n<meta name="claude:search" content="A private test of a trivia game in real 3D. Play a full run, or tour the eight places the chase goes through and read the frame rate on this device.">')
  .replace(/<link rel="canonical"[^>]*>\n?|<meta property="og:[^>]*>\n?|<script type="application\/ld\+json">.*?<\/script>\n?/gs, "").replace("</body>", `<style>
#probe{position:fixed;left:max(8px,env(safe-area-inset-left));bottom:max(8px,env(safe-area-inset-bottom));z-index:99;display:flex;gap:6px;align-items:center;font:600 14px/1 system-ui,sans-serif;color:#fff}
#probe button{min-height:44px;padding:0 14px;border:0;border-radius:8px;background:#000b;color:#fff;font:inherit}#probe output{padding:8px 10px;border-radius:8px;background:#000b;font-variant-numeric:tabular-nums}
body.touring>*:not(#scene):not(:has(#scene)):not(#probe){display:none!important}body.touring #scene{opacity:1!important;filter:none!important}</style>
<div id="probe"><button id="tour-go">Tour the places</button><button id="tour-end" hidden>Back to game</button><output id="tour-fps">...</output></div>
<script type="module">
const go = document.getElementById("tour-go"), end = document.getElementById("tour-end"), out = document.getElementById("tour-fps"), rounds = [1, 4, 6, 8, 10, 13, 15, 18];
let i = -1, n = 0, t0 = performance.now(), worst = 0, last = t0, k = 0;
addEventListener("error", e => { out.textContent = "Error: " + e.message; });
(function tick(now) { n++; worst = Math.max(worst, now - last); last = now;
  if (now - t0 > 1000) { const s = window.__scene; out.textContent = (s && s.api.ready ? "" : "loading... ") + Math.round(n * 1000 / (now - t0)) + " fps, slowest " + Math.round(worst) + " ms" + (s ? ", " + s.renderer.domElement.width + " x " + s.renderer.domElement.height : ", flat version"); n = worst = 0; t0 = now; }
  if (i >= 0 && window.__scene) { k += 1 / 900; window.__scene.api.setTimer(.5 - .4 * Math.sin(k * 6)); }
  requestAnimationFrame(tick); })(t0);
go.onclick = async () => { const s = window.__scene; if (!s || !s.api.ready) return; i = (i + 1) % rounds.length; document.body.classList.add("touring"); end.hidden = false; const z = s.api.zoneFor(rounds[i]);
  go.textContent = "Loading " + z.name; go.disabled = true; s.api.resize(); const p = innerWidth < innerHeight; s.api.setStage(p ? { floor: innerHeight * .79, height: innerHeight * .29 } : { floor: innerHeight * .86, height: innerHeight * .5 });
  s.api.jumpTo(rounds[i]); for (let w = 0; w < 600 && !s.worlds.is(z.id); w++) await new Promise(r => setTimeout(r, 100)); s.api.question(.6, 15000); go.disabled = false; go.textContent = z.name + ": next"; };
end.onclick = () => location.reload();
</script></body>`));
// Fewer files, for hosts that cap how many one upload may hold: one script, fonts in their stylesheet, one pack of sounds.
const sounds = `${OUT}/assets3d/sfx`, pack = {};
for (const f of readdirSync(sounds)) if (f.endsWith(".mp3")) { pack[f] = readFileSync(`${sounds}/${f}`).toString("base64"); rmSync(`${sounds}/${f}`); }
writeFileSync(`${sounds}/pack.json`, JSON.stringify(pack));
edit("client/audio.js", s => s.replace("await (await fetch(new URL(f, SFX))).arrayBuffer()", 'Uint8Array.from(atob((await (window.sfxPack ||= fetch(new URL("pack.json", SFX)).then(r => r.json())))[f]), c => c.charCodeAt(0)).buffer'));
execFileSync(process.env.ESBUILD || "npx", [...(process.env.ESBUILD ? [] : ["esbuild@0.25.0"]), `${OUT}/client/main.js`, "--bundle", "--format=esm", `--outfile=${OUT}/client/game.js`]);
for (const d of ["client", "shared"]) for (const f of readdirSync(`${OUT}/${d}`)) if (f.endsWith(".js") && f !== "game.js") rmSync(`${OUT}/${d}/${f}`);
edit("index.html", s => s.replace(/client\/main\.js[^"]*/, "client/game.js"));
edit("fonts/fonts.css", s => s.replace(/url\((["']?)([^)"']+\.woff2)\1\)/g, (_, q, f) => `url(data:font/woff2;base64,${readFileSync(`${OUT}/fonts/${f}`).toString("base64")})`));
for (const f of readdirSync(`${OUT}/fonts`)) if (f !== "fonts.css") rmSync(`${OUT}/fonts/${f}`);
rmSync(`${OUT}/og.png`); rmSync(`${OUT}/assets3d/CREDITS.md`);
for (const d of ["jungle", "open", "stone", "river", "vehicles"]) rmSync(`${OUT}/assets3d/${d}/kit.json`, { force: true });
console.log("Test build in " + OUT + ". Upcoming days use questions from", used[0], "to", used.at(-1));
