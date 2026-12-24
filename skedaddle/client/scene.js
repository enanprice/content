// The light version of the chase, for browsers without WebGL2, slow connections and tired phones: the same
// galleries, burglar and head, but as pictures taken of the 3D ones (assets3d/lite, made by scripts in the workshop).
// Same interface as scene3d.js.
import { ZONES, zoneIndex } from "./zones.js";
import { londonDate } from "../shared/date.js";
import { figureFor } from "../shared/figures.js";

const BASE = new URL("../assets3d/lite/", import.meta.url).href;
const clamp = (v, a, b) => Math.min(b, Math.max(a, v)), damp = (a, b, k, dt) => a + (b - a) * (1 - Math.exp(-k * dt)), smooth = k => k * k * (3 - 2 * k);
const FRAMES = 12, SHEET = { run: 0, swim: 1, idle: 2, cheer: 3 };   // the burglar's sheet: a row per move, 12 frames each (8 make a full stride), 200 x 240
const HEAD = 1.5, SPAN = 4.2, SPEED = 6.4;   // metres: the head's rough radius, what its picture spans, how fast he runs

export function createScene(canvas, { reduced = false } = {}) {
  const g = canvas.getContext("2d", { alpha: false }), timers = [], pics = {};
  let W = 1, H = 1, dpr = 1, floorY = 400, room = 150, onEvent = () => {}, clue = null, step = 0;
  const st = { t: 0, x: 0, v: 0, vT: 0, round: 1, frac: 1, pose: "idle", gap: 9, mode: "hold", from: 0, to: 0, k: 0, dur: 1, then: "hold", pass: null, roll: 0, up: 0, shake: 0, fade: 0, fadeTo: 0, colour: "0,0,0", gone: false };
  const after = (sec, fn) => timers.push({ at: st.t + sec, fn }), wait = sec => new Promise(r => after(sec, r));
  const pic = name => pics[name] || (pics[name] = Object.assign(new Image(), { src: BASE + name + ".webp" }));
  const zone = () => ZONES[zoneIndex(st.round)], ppm = () => Math.min(room, W * .3) / 1.82;   // pixels per metre
  const stand = () => W * (W < 600 ? .76 : .64), touch = HEAD + .4, full = () => clamp(stand() / ppm() - HEAD * .6, touch + 2, touch + 5);
  const gapFor = f => touch + (full() - touch) * clamp(f, 0, 1);
  const move = (to, dur, then) => Object.assign(st, { mode: "move", from: st.gap, to, k: 0, dur, then });
  const rest = () => Object.assign(st, { gap: gapFor(1), mode: "hold", up: 0 });
  function look() { timers.length = 0; Object.assign(st, { fade: 0, fadeTo: 0, shake: 0, pass: null, gone: false }); }
  function resize() {
    W = canvas.clientWidth || innerWidth; H = canvas.clientHeight || innerHeight; dpr = Math.min(devicePixelRatio || 1, 1.5);
    canvas.width = Math.round(W * dpr); canvas.height = Math.round(H * dpr);
  }

  function update(dt) {
    dt = Math.min(dt, .05); st.t += dt;
    for (let i = timers.length - 1; i >= 0; i--) if (timers[i].at <= st.t) timers.splice(i, 1)[0].fn();
    const before = st.gap; st.v = damp(st.v, st.vT, 3, dt);
    if (st.mode === "chase") st.gap = damp(st.gap, gapFor(st.frac), 10, dt);
    else if (st.mode === "move") {
      st.k = Math.min(1, st.k + dt / st.dur); st.gap = st.from + (st.to - st.from) * smooth(st.k);
      if (st.pass && st.gap < touch) { const f = st.pass; st.pass = null; f(); }
      if (st.k >= 1) st.mode = st.then;
    }
    st.x += st.v * dt; st.roll += (st.v * dt + before - st.gap) / HEAD;
    st.shake = damp(st.shake, 0, 5, dt); st.fade += clamp(st.fadeTo - st.fade, -2.4 * dt, 2.4 * dt);
    const s = Math.floor(st.x / 1.35); if (s !== step) { step = s; if (st.v > 1) onEvent("step", 1); }
    if (clue && st.x - clue.x > 26) clue = null;
  }

  function draw() {
    const z = zone(), bg = pic(z.id), m = ppm(), sx = stand(), k = reduced ? 0 : st.shake * 5;
    g.setTransform(dpr, 0, 0, dpr, (Math.random() - .5) * k, (Math.random() - .5) * k);
    g.fillStyle = "#141a2c"; g.fillRect(-9, -9, W + 18, H + 18);
    if (bg.complete && bg.naturalWidth) {   // laid end to end, every other one mirrored, with its floor (78% down) on ours
      const h = Math.max(floorY / .78, (H - floorY) / .22), w = h * bg.naturalWidth / bg.naturalHeight, y = floorY - h * .78;
      for (let i = Math.floor(st.x * m / w), x = i * w - st.x * m; x < W; i++, x += w) { g.save(); g.translate(x + (i & 1 ? w : 0), y); g.scale(i & 1 ? -1 : 1, 1); g.drawImage(bg, 0, 0, w + 1, h); g.restore(); }
    }
    if (clue && st.x > clue.x) {
      const x = sx + (9 - (st.x - clue.x)) * m; g.font = `700 ${Math.round(m * .42)}px Archivo, sans-serif`; const w = g.measureText(clue.text).width + m * .6;
      g.fillStyle = "#efe8d6"; g.fillRect(x, floorY - m * 2.6, w, m * .8); g.fillStyle = "#141a2c"; g.textBaseline = "middle"; g.fillText(clue.text, x + m * .3, floorY - m * 2.2);
    }
    const shadow = (x, r) => { g.fillStyle = "rgba(0,0,0,.35)"; g.beginPath(); g.ellipse(x, floorY, r, r * .16, 0, 0, 7); g.fill(); };
    const hx = sx - st.gap * m, head = pic("../heads/" + figureFor(londonDate()).id), s = SPAN * m;
    if (hx > -s && hx < W + s) {
      if (st.up) { g.fillStyle = "#8d949c"; g.fillRect(hx - m * 1.3, floorY - st.up * m, m * 2.6, st.up * m); g.fillStyle = "#c79a45"; g.fillRect(hx - m * .8, floorY - st.up * m * .6, m * 1.6, m * .3); } else shadow(hx, HEAD * m);
      const bob = Math.abs(Math.sin(st.roll)) * .16;
      if (head.complete && head.naturalWidth) { g.save(); g.translate(hx, floorY - (HEAD + st.up + (st.up ? 0 : bob)) * m); g.rotate(st.roll); g.drawImage(head, -s / 2, -s / 2, s, s); g.restore(); }
    }
    const man = pic("burglar");
    if (!st.gone && man.complete && man.naturalWidth) {
      const pose = st.pose === "run" && z.mode === "swim" ? "swim" : st.pose, f = pose === "run" ? Math.floor(st.x / 2.7 * 8) % 8 : Math.floor(st.t * 12) % FRAMES, h = 2.4 * m, w = h * 200 / 240;
      if (pose !== "swim") shadow(sx, m * .45); g.drawImage(man, f * 200, SHEET[pose] * 240, 200, 240, sx - w / 2, floorY - h * .955, w, h);
    }
    if (st.fade > 0) { g.fillStyle = `rgba(${st.colour},${st.fade})`; g.fillRect(-9, -9, W + 18, H + 18); }
  }

  return {
    set onEvent(fn) { onEvent = fn; }, get ready() { return true; }, get clueText() { return clue && clue.text; },
    resize, update, draw, zoneFor: r => ZONES[zoneIndex(r)],
    setStage({ floor, height }) { floorY = floor; room = height; },
    async prepare() { resize(); await Promise.all([zone().id, "burglar", "../heads/" + figureFor(londonDate()).id].map(n => pic(n).decode().catch(() => {}))); },
    stop() {}, degrade() { return false; },
    clue(text) { clue = text ? { text: String(text).toUpperCase(), x: st.x + SPEED * 2.4 } : clue && st.x > clue.x ? clue : null; },
    jumpTo(r) { clue = null; st.round = r; st.v = st.vT = 0; rest(); }, setRound(r) { st.round = r; },
    intro({ slam = true } = {}) { look(); st.v = st.vT = 0; st.pose = "idle"; st.roll = 0; rest(); if (slam) st.up = 1.2; },
    countdown() { if (!st.up) return; st.pose = "cheer"; onEvent("retreat"); after(1, () => { st.up = 0; st.shake = 1; st.pose = "run"; st.vT = SPEED * 1.3; onEvent("gate"); }); },
    question(frac) { st.frac = frac; st.vT = SPEED; st.pose = "run"; st.up = 0; if (st.mode !== "chase") move(gapFor(frac), .8, "chase"); },
    setTimer(frac) { st.frac = frac; if (st.mode === "move" && st.then === "chase") st.to = gapFor(frac); },
    jolt() { if (!reduced) st.shake = .6; }, hold() {},
    async correct(next) {
      clue = clue && st.x > clue.x ? clue : null; onEvent("retreat"); move(gapFor(1), .95, "away"); await wait(.85);
      if (zoneIndex(next) !== zoneIndex(st.round)) { st.colour = "0,0,0"; st.fadeTo = 1; await wait(.42); st.fadeTo = 0; }
      st.round = next; const n = ZONES[zoneIndex(next) + 1]; if (n) pic(n.id); await wait(.1);
    },
    async crush(onHit = () => {}) {
      clue = null; st.vT = 0; move(-12, 1, "away");
      await new Promise(r => { st.pass = () => { onEvent("slam"); onHit(); st.gone = true; st.shake = 3; st.colour = "0,0,0"; st.fadeTo = .9; r(); }; }); await wait(1.6);
    },
    async escape() { move(st.gap + 9, 1.6, "away"); st.vT = SPEED * 1.4; await wait(1.8); onEvent("daylight"); st.vT = 0; st.pose = "cheer"; await wait(1.4); st.colour = "255,222,170"; st.fadeTo = .35; await wait(.6); },
    aftermath(status, r) { look(); st.round = r; st.v = st.vT = 0; st.mode = "away"; st.gap = 40; const won = status === "escaped"; st.pose = won ? "cheer" : "idle"; st.gone = !won; st.colour = won ? "255,222,170" : "0,0,0"; st.fade = st.fadeTo = won ? .35 : .88; },
    clearFade() { look(); st.v = st.vT = 0; rest(); st.pose = "idle"; }
  };
}
