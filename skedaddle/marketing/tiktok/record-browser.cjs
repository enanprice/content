// The browser segment: a real Playwright screen recording of the demo build, played as a person would.
//   - dist/demo served locally (never the live site, so nothing lands on the real leaderboard)
//   - the date pinned to 8 December 2026 12:00 Europe/London by shifting Date, not by freezing timers
//   - 390x844 at deviceScaleFactor 3, recordVideo at the device-pixel size
//   - the demo-only Demo badge (and the demo-only ribbon) hidden
// Also captures stage 7 onwards at the full 1170x2532 through Chromium's screencast (recordVideo
// only keeps CSS pixels), into out/work/screencast/*.jpg with their times.
// Writes out/work/browser.webm and out/work/browser-log.json (event times in seconds of video).
const { chromium } = require("playwright");
const fs = require("fs"), path = require("path"), { execFileSync } = require("child_process");
const { serve } = require("./lib/serve.cjs");

const GAME = path.resolve(__dirname, "..", "..");
const WORK = path.join(__dirname, "out", "work");
const TARGET = Date.UTC(2026, 11, 8, 12, 0, 0);          // 12:00 in London (GMT in December)
const RUN = [
  ["A country whose name begins with B", ["Brazil"]],
  ["A UK prime minister since 1945", ["Margaret Thatcher"]],
  ["A London airport", ["Heathrow"]],
  ["A colour on a classic Rubik's Cube", ["Blue"]],
  ["A month with 30 days", ["June"]],
  ["A member of Coldplay", ["Chris Martin"]],
  ["A country with a North Sea coastline", ["Sweden", "Iceland"]]
];
const sleep = ms => new Promise(r => setTimeout(r, ms));

async function main() {
  fs.mkdirSync(WORK, { recursive: true });
  execFileSync("npm", ["run", "build-demo"], { cwd: GAME, stdio: "inherit" });
  const { server, url } = await serve({ "/": path.join(GAME, "dist", "demo") });
  // Without this flag headless Chromium's screencast only delivers CSS pixels.
  const browser = await chromium.launch({ args: ["--force-device-scale-factor=3"] });
  const vidDir = path.join(WORK, "video-tmp");
  fs.rmSync(vidDir, { recursive: true, force: true });
  const context = await browser.newContext({
    viewport: { width: 390, height: 844 }, deviceScaleFactor: 3, isMobile: true, hasTouch: false,
    locale: "en-GB", timezoneId: "Europe/London",
    recordVideo: { dir: vidDir, size: { width: 390, height: 844 } }
  });
  // Shift the wall clock to the 8th; performance.now and every timer keep running for real.
  await context.addInitScript(`(() => {
    const Real = Date, offset = ${TARGET} - Real.now();
    class Shifted extends Real {
      constructor(...a) { if (a.length) super(...a); else super(Real.now() + offset); }
      static now() { return Real.now() + offset; }
    }
    Shifted.UTC = Real.UTC; Shifted.parse = Real.parse;
    window.Date = Shifted;
    // Real (unshifted) epoch times of what the page does, for cutting the video afterwards.
    window.__log = [];
    const mark = (k, v) => window.__log.push({ k, v, at: performance.timeOrigin + performance.now() });
    document.addEventListener("DOMContentLoaded", () => {
      new MutationObserver(() => mark("state", document.body.dataset.state)).observe(document.body, { attributes: true, attributeFilter: ["data-state"] });
      new MutationObserver(() => mark("note", document.getElementById("answer-note").textContent)).observe(document.getElementById("answer-note"), { childList: true, characterData: true, subtree: true });
      new MutationObserver(() => mark("timer", document.getElementById("timer-num").textContent)).observe(document.getElementById("timer-num"), { childList: true, characterData: true, subtree: true });
    });
  })();`);
  // The Demo badge exists only in demo builds; so does the ribbon explaining the demo. Neither is in the real game.
  await context.addInitScript(`document.addEventListener("DOMContentLoaded", () => {
    const s = document.createElement("style"); s.textContent = "#mode-badge{display:none!important} #demo-ribbon{display:none!important}";
    document.head.append(s);
  });`);
  // The same Google Fonts the page asks for, served from the local copies.
  const fontsDir = path.join(__dirname, "fonts");
  await context.route(/fonts\.(googleapis|gstatic)\.com/, route => {
    const u = route.request().url();
    if (u.includes("googleapis")) {
      const css = fs.readFileSync(path.join(fontsDir, "fonts.css"), "utf8").replace(/url\(([^)]+)\)/g, "url(https://fonts.gstatic.com/local/$1)");
      return route.fulfill({ contentType: "text/css", body: css });
    }
    return route.fulfill({ contentType: "font/woff2", body: fs.readFileSync(path.join(fontsDir, path.basename(u))) });
  });
  const page = await context.newPage();
  const videoStart = Date.now();
  // recordVideo only captures CSS pixels (390x844). Chromium's own screencast of the same page gives
  // the full 1170x2532 device pixels: every frame it paints, with its time, saved as it arrives.
  const shots = path.join(WORK, "screencast");
  fs.rmSync(shots, { recursive: true, force: true }); fs.mkdirSync(shots);
  const cdp = await context.newCDPSession(page), frames = [];
  cdp.on("Page.screencastFrame", f => {
    const name = String(frames.length).padStart(5, "0") + ".jpg";
    fs.writeFileSync(path.join(shots, name), Buffer.from(f.data, "base64"));
    frames.push({ name, at: f.metadata.timestamp * 1000 });
    cdp.send("Page.screencastFrameAck", { sessionId: f.sessionId }).catch(() => {});
  });
  const startCast = () => cdp.send("Page.startScreencast", { format: "jpeg", quality: 92, maxWidth: 1170, maxHeight: 2532, everyNthFrame: 1 });
  await page.goto(url + "/index.html");
  await page.waitForFunction(() => !document.getElementById("start").disabled, null, { timeout: 30000 });
  await page.evaluate(() => document.fonts.ready);
  await sleep(1500);
  const dateShown = await page.textContent("#intro-note");
  console.log("intro note:", dateShown);
  await page.click("#start");
  const rnd = (() => { let a = 7; return () => { a = (a * 1103515245 + 12345) % 2147483648; return a / 2147483648; }; })();
  for (const [q, guesses] of RUN) {
    // Only stage 7 onwards is used, so only that part is captured at full resolution.
    if (q === RUN[RUN.length - 1][0]) await startCast();
    await page.waitForFunction(t => document.getElementById("q-text").textContent === t && document.body.dataset.state === "QUESTION_ACTIVE", q, { timeout: 20000 });
    await sleep(1800 + rnd() * 400);
    for (let i = 0; i < guesses.length; i++) {
      for (const ch of guesses[i]) { await page.keyboard.type(ch); await sleep(80 + rnd() * 60); }
      await sleep(150);
      await page.keyboard.press("Enter");
      if (i < guesses.length - 1) await sleep(1700);
    }
  }
  await page.waitForSelector("#results:not([hidden])", { timeout: 30000 });
  await sleep(3000);
  const log = await page.evaluate(() => window.__log);
  const dom = await page.evaluate(() => ({
    title: document.getElementById("r-title").textContent, score: document.getElementById("r-score").textContent,
    kicker: document.getElementById("r-kicker").textContent, fatalQ: document.getElementById("fatal-q").textContent,
    fatalA: document.getElementById("fatal-a").textContent, fatalYou: document.getElementById("fatal-you").textContent,
    fatalWhy: document.getElementById("fatal-why").textContent, grid: document.getElementById("grid").textContent,
    rankHidden: document.getElementById("r-rank").hidden, badgeShown: getComputedStyle(document.getElementById("mode-badge")).display !== "none",
    mode: window.__skedaddle.game.daily.mode, date: window.__skedaddle.game.session.date
  }));
  await cdp.send("Page.stopScreencast");
  const video = page.video();
  await context.close();
  fs.copyFileSync(await video.path(), path.join(WORK, "browser.webm"));
  fs.rmSync(vidDir, { recursive: true, force: true });
  await browser.close(); server.close();
  const rel = log.map(e => ({ ...e, t: +((e.at - videoStart) / 1000).toFixed(3) }));
  const cast = frames.map(f => ({ name: f.name, t: +((f.at - videoStart) / 1000).toFixed(3) }));
  fs.writeFileSync(path.join(WORK, "browser-log.json"), JSON.stringify({ dom, log: rel, screencast: cast }, null, 2));
  console.log("screencast frames:", cast.length);
  console.log(JSON.stringify(dom, null, 2));
}
main().catch(e => { console.error(e); process.exit(1); });
