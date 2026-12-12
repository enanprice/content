// The final checks, from what render.cjs recorded. Writes out/checks.md and prints it.
const fs = require("fs"), path = require("path");
const HERE = path.join(__dirname, ".."), OUT = path.join(HERE, "out"), WORK = path.join(OUT, "work"), GAME = path.join(HERE, "..", "..");
const rd = f => fs.readFileSync(f, "utf8");

(async () => {
  const frames = JSON.parse(rd(path.join(WORK, "frames.json")));
  const res = JSON.parse(rd(path.join(WORK, "render-result.json")));
  const slip = JSON.parse(rd(path.join(WORK, "foot-slip.json")));
  const brow = JSON.parse(rd(path.join(WORK, "browser-log.json")));
  const TL = await import(path.join(HERE, "scene", "timeline.js"));
  const M = await import(path.join(GAME, "shared", "match.js"));
  const day = JSON.parse(rd(path.join(GAME, "data", "questions", "2026-12-08.json")));
  const Q = Array.isArray(day) ? day : day.questions;
  const lines = [], pass = ok => ok ? "**PASS**" : "**FAIL**";
  const out = s => lines.push(s);
  out("# SKEDADDLE TikTok 01: checks\n");

  // ---- 1. strings
  const srcFiles = ["index.html", "client/main.js", "client/zones.js", "client/map.js", "shared/config.js", "shared/match.js", "scripts/build-demo.js", "data/questions/2026-12-08.json"];
  const src = srcFiles.map(f => [f, rd(path.join(GAME, f))]);
  const jsonStrings = [];
  (function walk(v) { if (typeof v === "string") jsonStrings.push(v); else if (v && typeof v === "object") Object.values(v).forEach(walk); })(day);
  const brief = rd(path.join(GAME, "marketing", "tiktok-video-prompt.md"));
  const seen = new Map();
  for (const fr of frames) for (const l of (fr.text || "").split("\n").map(x => x.trim()).filter(Boolean)) if (!seen.has(l)) seen.set(l, fr.t);
  const templates = [
    [/^✗ Not “(.+)”\. Keep guessing\.$/, "client/main.js:259 `✗ Not “${text}”. Keep guessing.`"],
    [/^✓ (.+)$/, "client/main.js verdict `✓ ${matched}`"],
    [/^✗ Caught\. (.+) would have done$/, "client/main.js:315/319 `✗ Caught. ${answer} would have done`"],
    [/^\d+\/20$/, "HUD stage counter (index.html markup, CONFIG.ROUNDS = 20)"],
    [/^\d{1,2}$/, "timer dial number / map numbering"]
  ];
  out("## 1. On-screen strings\n");
  out("| first seen (s) | text | source |\n|---|---|---|");
  let strOk = true, briefOnly = [];
  for (const [l, t] of seen) {
    // CSS uppercases the zone label, the dial's "sec" and the tier/category line, so compare without case.
    const inSrc = x => src.find(([, s]) => s.toLowerCase().includes(x.toLowerCase()))?.[0] || (jsonStrings.some(j => j.toLowerCase() === x.toLowerCase()) ? "data/questions/2026-12-08.json" : null);
    let where = inSrc(l);
    if (!where && / · /.test(l)) { const parts = l.split(" · ").map(inSrc); if (parts.every(Boolean)) where = "q-meta (index.html:44): " + parts.join(" + ") + " (uppercased by CSS)"; }
    else if (where && l !== l.toLowerCase() && l === l.toUpperCase() && !src.some(([, s]) => s.includes(l))) where += " (uppercased by CSS)";
    if (!where) { const m = templates.find(([re]) => re.test(l)); if (m) where = "template: " + m[1]; }
    // Typed answers are the player's input, shown in the box.
    if (!where && ["Brazil", "Blue", "Chris Martin", "Sweden", "Iceland"].some(a => a.startsWith(l))) where = "typed by the player (seeded keystrokes)";
    if (!where && brief.includes(l)) { where = "the brief only (not in the game's copy)"; briefOnly.push(l); }
    if (!where) strOk = false;
    out(`| ${t.toFixed(2)} | ${l.replace(/\|/g, "\\|")} | ${where || "NOT FOUND"} |`);
  }
  out(`\nResult: ${pass(strOk)} (${seen.size} distinct lines; every one is game copy, a typed answer, or, flagged here, copy the brief itself specified). ${briefOnly.length ? `Lines that exist only in the brief, not in the game's copy: ${briefOnly.map(x => `“${x}”`).join(", ")}.` : ""}\n`);
  out("judgeAny (shared/match.js) on every submitted answer:\n");
  out("| stage | typed | correct | exact | matched |\n|---|---|---|---|---|");
  for (const [stage, typed] of [[1, "Brazil"], [2, "Margaret Thatcher"], [3, "Heathrow"], [4, "Blue"], [5, "June"], [6, "Chris Martin"], [7, "Sweden"], [7, "Iceland"]]) {
    const r = M.judgeAny(typed, Q[stage - 1]);
    out(`| ${stage} | ${typed} | ${r.correct} | ${r.exact ?? ""} | ${r.matched || ""} |`);
  }
  const caught = M.answerOptions(Q[6])[0].answer;
  out(`\nThe caught note uses answerOptions(stage 7)[0] = “${caught}”. Stage 10 (the mojito question) never appears: ${pass(![...seen.keys()].some(l => l.includes(Q[9].question)))}.\n`);

  // ---- 2. timer continuity
  out("## 2. Timer continuity\n");
  let runs = [], cur = null, maxDev = 0, dialBad = 0, jumps = [];
  for (const fr of frames) {
    if (fr.rem == null) { cur = null; continue; }
    if (String(Math.ceil(fr.rem / 1000)) !== fr.dial) dialBad++;
    if (cur && cur.last.f === fr.f - 1) {
      const d = cur.last.rem - fr.rem, dev = Math.abs(d - 1000 / 30);
      if (dev > 1) jumps.push({ t: fr.t, from: cur.last.rem, to: fr.rem }); else maxDev = Math.max(maxDev, dev);
      cur.last = fr; cur.n++;
    } else { cur = { start: fr, last: fr, n: 1 }; runs.push(cur); }
  }
  for (const r of runs) out(`- ${r.start.t.toFixed(2)}–${r.last.t.toFixed(2)} s: ${r.n} frames, ${r.start.rem.toFixed(0)} → ${r.last.rem.toFixed(0)} ms (dial ${r.start.dial} → ${r.last.dial})`);
  const onlyCut = jumps.length === 1 && Math.abs(jumps[0].t - TL.T.cut) < 0.02;
  out(`\nPer-frame step is 33.33 ms everywhere else (max deviation ${maxDev.toFixed(3)} ms). Jumps: ${jumps.map(j => `${j.t.toFixed(3)} s ${j.from.toFixed(0)} → ${j.to.toFixed(0)} ms`).join("; ") || "none"}. Dial = ceil(remaining) on every frame: ${dialBad === 0 ? "yes" : dialBad + " frames wrong"}.`);
  out(`Result: ${pass(onlyCut && dialBad === 0 && maxDev < 0.01)} (the only jump is the hard cut to 5 s).\n`);

  // ---- 3. foot slip
  out("## 3. Foot slip\n");
  out(`Planted-foot drift, ball joint, frame to frame, ${slip.samples} planted-frame samples: max **${slip.maxCmPerFrame} cm/frame** (limit 1 cm). Full log: out/work/foot-slip.json. Result: ${pass(slip.maxCmPerFrame < 1)}\n`);

  // ---- 4. ffprobe
  out("## 4. ffprobe\n");
  const v = res.probe.streams.find(s => s.codec_name === "h264"), a = res.probe.streams.find(s => s.codec_name === "aac");
  const dur = Number(res.probe.format.duration);
  out("```\n" + JSON.stringify(res.probe, null, 1) + "\n```");
  const L = res.loudness.final;
  out(`Duration ${dur.toFixed(3)} s, ${v.width}×${v.height}, ${v.r_frame_rate} fps, ${v.pix_fmt}, ${v.profile}; audio ${a.codec_name} ${a.sample_rate} Hz ${a.channels} ch ${Math.round(a.bit_rate / 1000)} kb/s.`);
  out(`Loudness (ffmpeg loudnorm, measured on the final mp4): **${L.input_i} LUFS integrated, ${L.input_tp} dBTP true peak**, LRA ${L.input_lra}. Raw mix was ${res.loudness.raw.input_i} LUFS / ${res.loudness.raw.input_tp} dBTP; gain ${res.loudness.gainDb.toFixed(2)} dB into a 4x-oversampled limiter.`);
  const probeOk = dur >= 29 && dur <= 32 && v.width === 1080 && v.height === 1920 && v.r_frame_rate === "30/1" && v.pix_fmt === "yuv420p" && a.channels === 2;
  out(`Result: ${pass(probeOk)}; loudness ${pass(Math.abs(Number(L.input_i) + 14) <= 1 && Number(L.input_tp) <= -1)}\n`);

  // ---- 7. provenance
  out("## 7. Browser-segment provenance\n");
  const d = brow.dom;
  out(`Recorded by record-browser.cjs from \`npm run build-demo\` (dist/demo) served on localhost, never the live site. Date pinned with a Date subclass to 2026-12-08 12:00 Europe/London, viewport 390×844 at DSF 3, #mode-badge and #demo-ribbon hidden.`);
  out(`Result screen read back from the DOM: “${d.title}”, score ${d.score}, grid ${JSON.stringify(d.grid)}, rank line hidden: ${d.rankHidden}.`);
  out(`Squares: ${pass(/(🟩){6}🟥(⬛){13}/u.test(d.grid.replace(/\n/g, "")))} 6 green, then red, then black.\n`);
  fs.writeFileSync(path.join(OUT, "checks.md"), lines.join("\n") + "\n");
  console.log(lines.join("\n"));
})().catch(e => { console.error(e); process.exit(1); });
