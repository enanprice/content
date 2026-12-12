// Renders the advert end to end: node render.cjs [--record | --post]
//   --post redoes only steps 3 and 4 from the picture and raw soundtrack already in out/work
//   1. records the browser segment from the demo build if it is missing (or with --record)
//   2. renders all 930 frames in order through window.__render and pipes them to ffmpeg (H.264, CRF 18)
//   3. renders the soundtrack offline, measures it, normalises it to -14 LUFS / -1 dBTP and muxes it (AAC 192k)
//   4. writes the cover, the contact sheet, the safe-area debug frames and out/checks.md
const fs = require("fs"), path = require("path"), { spawn, execFileSync } = require("child_process");
const { openScene } = require("./lib/page.cjs");

const HERE = __dirname, OUT = path.join(HERE, "out"), WORK = path.join(OUT, "work"), GAME = path.join(HERE, "..", "..");
const FPS = 30, FRAMES = 930, COVER_T = 21.4, SAFE_T = [3, 10, 16, 22, 27];
const sh = (cmd, args, opts = {}) => execFileSync(cmd, args, { encoding: "utf8", maxBuffer: 64 << 20, ...opts });
const log = (...a) => console.log(new Date().toISOString().slice(11, 19), ...a);

(async () => {
  fs.mkdirSync(WORK, { recursive: true });
  const POST = process.argv.includes("--post");
  const silent = path.join(WORK, "picture.mp4"), raw = path.join(WORK, "soundtrack-raw.wav"), norm = path.join(WORK, "soundtrack.wav");
  let slip, peakRaw;
  if (POST) {
    slip = JSON.parse(fs.readFileSync(path.join(WORK, "foot-slip.json"), "utf8"));
    peakRaw = JSON.parse(fs.readFileSync(path.join(WORK, "render-result.json"), "utf8")).peakRaw;
  } else {
  if (process.argv.includes("--record") || !fs.existsSync(path.join(WORK, "browser-log.json"))) {
    log("recording the browser segment");
    sh("node", [path.join(HERE, "record-browser.cjs")], { stdio: "inherit" });
  }

  // ---- picture
  const s = await openScene();
  const ff = spawn("ffmpeg", ["-v", "error", "-y", "-f", "image2pipe", "-framerate", String(FPS), "-c:v", "png", "-i", "-",
    "-c:v", "libx264", "-preset", "medium", "-crf", "18", "-pix_fmt", "yuv420p", "-r", String(FPS), "-movflags", "+faststart", silent],
    { stdio: ["pipe", "inherit", "inherit"] });
  const ffDone = new Promise((res, rej) => ff.on("close", c => c ? rej(new Error("ffmpeg " + c)) : res()));
  const frames = [];
  const keep = new Map([[Math.round(COVER_T * FPS), "cover"], ...SAFE_T.map(t => [t * FPS, `safe-${t}s`])]);
  const t0 = Date.now();
  for (let f = 0; f < FRAMES; f++) {
    const r = await s.page.evaluate(f => window.__render(f), f);
    const png = await s.page.screenshot({ type: "png" });
    if (!ff.stdin.write(png)) await new Promise(r => ff.stdin.once("drain", r));
    if (keep.has(f)) fs.writeFileSync(path.join(WORK, keep.get(f) + ".png"), png);
    frames.push({ f, t: r.t, shot: r.shot, rem: r.rem, dial: r.dial, text: r.text });
    if (f % 60 === 0) log(`frame ${f}/${FRAMES} (${r.shot}) ${((Date.now() - t0) / (f + 1) / 1000).toFixed(2)} s/frame`);
  }
  ff.stdin.end(); await ffDone;
  slip = await s.page.evaluate(() => window.__slip());
  log("picture done; rendering the soundtrack");
  const snd = await s.page.evaluate(() => window.__soundtrack());
  if (s.errors.length) log("page errors:", s.errors);
  await s.close();
  fs.writeFileSync(path.join(WORK, "frames.json"), JSON.stringify(frames));
  fs.writeFileSync(path.join(WORK, "foot-slip.json"), JSON.stringify(slip, null, 1));
  fs.writeFileSync(raw, Buffer.from(snd.wav, "base64"));
  peakRaw = snd.peak;
  }

  // ---- sound: measure, normalise, measure again
  const loud = file => {
    const r = require("child_process").spawnSync("ffmpeg", ["-hide_banner", "-nostats", "-i", file, "-af", "loudnorm=I=-14:TP=-1:LRA=11:print_format=json", "-f", "null", "-"], { encoding: "utf8" });
    return JSON.parse(r.stderr.slice(r.stderr.lastIndexOf("{"), r.stderr.lastIndexOf("}") + 1));
  };
  // Gain to -14 LUFS, then a brickwall limiter run at 4x the sample rate (so it catches inter-sample peaks)
  // at -3 dBFS: AAC encoding overshoots by up to two decibels, and the -1 dBTP limit is checked on the mp4.
  // Measure, correct the gain once, measure again.
  const m1 = loud(raw);
  const master = gain => sh("ffmpeg", ["-v", "error", "-y", "-i", raw, "-af",
    `volume=${gain.toFixed(2)}dB,aresample=192000,alimiter=limit=0.708:attack=2:release=60:level=false,aresample=48000`, "-c:a", "pcm_f32le", norm]);
  let gain = -14 - Number(m1.input_i);
  master(gain);
  let m2 = loud(norm);
  gain += -14 - Number(m2.input_i);
  master(gain);
  m2 = loud(norm);

  // ---- mux
  const mp4 = path.join(OUT, "skedaddle-tiktok-01.mp4");
  sh("ffmpeg", ["-v", "error", "-y", "-i", silent, "-i", norm, "-map", "0:v", "-map", "1:a", "-c:v", "copy", "-c:a", "aac", "-b:a", "192k", "-ar", "48000", "-ac", "2", "-shortest", "-movflags", "+faststart", mp4]);
  const probe = JSON.parse(sh("ffprobe", ["-v", "error", "-show_entries", "format=duration,size:stream=codec_name,profile,width,height,pix_fmt,r_frame_rate,nb_frames,sample_rate,channels,bit_rate", "-of", "json", mp4]));
  const m3 = loud(mp4);

  // ---- cover, contact sheet, safe-area frames
  sh("ffmpeg", ["-v", "error", "-y", "-i", path.join(WORK, "cover.png"), "-q:v", "2", path.join(OUT, "cover.jpg")]);
  sh("ffmpeg", ["-v", "error", "-y", "-i", mp4, "-vf", "fps=1,scale=270:480,tile=8x4:padding=6:margin=6:color=0x1b120a", "-frames:v", "1", path.join(OUT, "contact-sheet.png")]);
  const SAFE = path.join(OUT, "safe-area"); fs.mkdirSync(SAFE, { recursive: true });
  const boxes = "drawbox=x=0:y=0:w=1080:h=150:color=red@0.35:t=fill,drawbox=x=0:y=1540:w=1080:h=380:color=red@0.35:t=fill," +
                "drawbox=x=940:y=150:w=140:h=1390:color=red@0.35:t=fill,drawbox=x=40:y=150:w=900:h=1390:color=yellow@0.9:t=4";
  for (const t of SAFE_T) sh("ffmpeg", ["-v", "error", "-y", "-i", path.join(WORK, `safe-${t}s.png`), "-vf", boxes, "-q:v", "3", path.join(SAFE, `safe-${t}s.jpg`)]);

  fs.writeFileSync(path.join(WORK, "render-result.json"), JSON.stringify({ probe, loudness: { raw: m1, normalised: m2, final: m3, gainDb: gain }, peakRaw, slipMax: slip.maxCmPerFrame, slipSamples: slip.samples }, null, 1));
  log("done:", mp4);
  sh("node", [path.join(HERE, "tools", "checks.cjs")], { stdio: "inherit" });
})().catch(e => { console.error(e); process.exit(1); });
