// The chase, drawn on one canvas.
//
// An explorer flees a boulder across eight zones (temple, caves, jungle, river, jeep, rope bridge,
// mine cart, airstrip), two or three questions in each. The world scrolls past continuously; the
// boulder's distance behind the explorer is the clock. A right answer is a burst of speed that
// leaves the boulder behind for a moment; running out of time lets it roll over them.
//
// Draw order, back to front: zone layers (parallax) -> live scenery (water, waterfall, flames)
// -> vehicle, explorer, boulder -> particles -> light map (dark zones) -> foreground layer
// -> grade, urgency, wipe, fade.
//
// Every zone's scenery is pre-rendered into repeating tiles (zones.js), kept for the current and
// next zone only, so a frame is a handful of drawImage calls plus the live parts.
import { festive, sleigh } from "./festive.js";
import { mulberry32, hashString } from "../shared/rng.js";
import { createRunner, drawHat, HIP_H } from "./runner.js";
import { createWorld } from "./world.js";
import { ZONES, zoneIndex, paintZoneSteps, WIPES } from "./zones.js";
import { VEHICLES, drawVehicle } from "./vehicles.js";
import { TAU, clamp, lerp, layer, grain, blob, texture } from "./paint.js";
import { createHazards } from "./hazards.js";
import { createClue } from "./clue.js";

const easeInOut = t => t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
const easeIn = t => t * t * t;
const easeOut = t => 1 - Math.pow(1 - t, 3);
const EASES = { in: easeIn, out: easeOut, inOut: easeInOut, linear: t => t };

/** Particle colours kicked up under the boulder, per zone. */
const GRIT = { temple: "170,145,110", cavern: "140,140,150", jungle: "110,85,55", river: "235,245,250", jeep: "190,160,115", gorge: "120,90,60", mine: "120,110,100", airstrip: "200,170,110" };
// Key light on the explorer per zone: direction towards the light, colour tint, rim light, brightness.
const LIGHTS = {
  temple:   { dx: 0.55, dy: -0.83, tint: [255, 168, 100], tk: 0.32, rim: [255, 190, 120], ra: 0.42, amb: 0.92 },
  cavern:   { dx: -0.35, dy: -0.94, tint: [170, 205, 255], tk: 0.22, rim: [150, 210, 255], ra: 0.3, amb: 0.9 },
  jungle:   { dx: 0.35, dy: -0.94, tint: [225, 255, 190], tk: 0.14, rim: [255, 250, 205], ra: 0.34, amb: 1.04 },
  river:    { dx: 0.4, dy: -0.92, tint: [215, 238, 255], tk: 0.14, rim: [235, 248, 255], ra: 0.32, amb: 1.05 },
  jeep:     { dx: 0.5, dy: -0.87, tint: [255, 228, 175], tk: 0.16, rim: [255, 232, 185], ra: 0.32, amb: 1.08 },
  gorge:    { dx: 0.3, dy: -0.95, tint: [228, 230, 242], tk: 0.12, rim: [255, 240, 222], ra: 0.32, amb: 1.0 },
  mine:     { dx: 0.6, dy: -0.8, tint: [255, 178, 108], tk: 0.32, rim: [255, 192, 125], ra: 0.42, amb: 0.9 },
  airstrip: { dx: 0.72, dy: -0.69, tint: [255, 196, 145], tk: 0.24, rim: [255, 186, 135], ra: 0.5, amb: 1.04 }
};
const MOTES = { temple: "255,210,150", cavern: "170,220,255", jungle: "255,250,200", river: "255,255,255", jeep: "255,245,220", gorge: "255,240,220", mine: "255,200,130", airstrip: "255,220,160" };

export { ZONES, zoneIndex };

export function createScene(canvas, { reduced = false } = {}) {
  const ctx = canvas.getContext("2d", { alpha: false });
  const runner = createRunner();
  let W = 1, H = 1, dpr = 1, maxDpr = 1.25, tileScale = 1, TW = 1200;
  // Render scales to fall back through when frames run long (laptops with built-in graphics, older phones).
  const STEPS = [1.25, 1, 0.8];
  let floorY = 400, rh = 120, rhRaw = 120, u = 1.2;
  let boulderTex = null, boulderShade = null, vignette = null, redVignette = null;
  let light = null, lctx = null;
  const art = new Map(), painting = new Map();
  let ready = false;
  const ripples = [];

  const st = {
    t: 0, x: 0, v: 0, vT: 0, vEase: 3,
    round: 1, zi: 0,
    frac: 1, remaining: 10000, urgent: 0, press: 0,
    b: { mode: "rest", gap: 0, from: 0, to: 0, tt: 0, dur: 1, ease: "out", then: "rest", ang: 0, y: 0, vy: 0, hy: 0, hvy: 0, landed: true, lastX: null, passed: false, onPass: null },
    jy: 0, jvy: 0, jv0: 0, air: false, tilt: 0, jumpFrom: "run",
    shake: 0, impulse: 0, fade: 0, fadeTo: 0, fadeSpeed: 1, fadeColor: [0, 0, 0],
    silhouette: 0, escapeLight: 0, roll: 0, rollV: 0, lastImpulse: 0, spin: 0, light: null, wipe: null, lift: 0, pitch: 0, wrecked: false, glowExit: 0
  };
  const parts = [], debris = [], motes = [], timers = [];
  let onEvent = () => {};

  const zone = () => ZONES[st.zi];
  const mode = () => zone().mode;
  const veh = () => zone().vehicle ? VEHICLES[zone().vehicle] : null;

  // ---------- sizing ----------
  function resize() {
    const r = canvas.getBoundingClientRect();
    W = Math.max(1, r.width); H = Math.max(1, r.height);
    // The art is painted soft, so past ~2.4 million pixels extra resolution costs frames and buys nothing.
    dpr = Math.min(window.devicePixelRatio || 1, maxDpr);
    if (W * H * dpr * dpr > 2_400_000) dpr = Math.max(Math.min(1, maxDpr), Math.sqrt(2_400_000 / (W * H)));
    canvas.width = Math.round(W * dpr); canvas.height = Math.round(H * dpr);
    tileScale = Math.min(dpr, 1.25);
    if (!light) { light = document.createElement("canvas"); lctx = light.getContext("2d"); }
    light.width = Math.ceil(W / 4); light.height = Math.ceil(H / 4);
    rebuild();
  }

  /** Where the explorer stands, measured from the page layout: the ground line and the space for the body. */
  function setStage({ floor, height }) {
    const f = Math.round(floor), h = Math.round(clamp(height, 60, 190));
    if (Math.abs(f - floorY) < 2 && Math.abs(h - rhRaw) < 2 && ready) return;
    floorY = f; rhRaw = h;
    rebuild();
  }

  function rebuild() {
    // On narrow screens the explorer is sized to the width, so the boulder still has room.
    rh = Math.round(Math.min(rhRaw, Math.max(70, W * 0.36)));
    u = rh / 100;
    TW = Math.round(clamp(W, 1000, 1600));
    art.clear(); painting.clear();
    if (!W || !H) return;
    makeBoulder();
    vignette = makeVignette([0, 0, 0], 0.62);
    redVignette = makeVignette([170, 10, 0], 0.9);
    ripples.length = 0;
    const rnd = mulberry32(hashString("ripples"));
    for (let k = 0; k < 90; k++) ripples.push({ d: rnd(), x: rnd() * 4000, len: 20 + rnd() * 70, a: 0.15 + rnd() * 0.3 });
    getArt(st.zi);
    if (st.b.mode === "chase") st.b.gap = gapFor(st.frac);
    else if (st.b.mode === "rest") st.b.gap = gapFor(1);
    ready = true;
  }

  const zoneOpts = () => ({ W, H, TW, floorY, rh, u, scale: tileScale });
  // Haze that far layers fade into: the air in each place.
  const HAZE = { temple: "52,38,26", cavern: "16,20,30", jungle: "196,222,186", river: "196,218,214", jeep: "236,214,172", gorge: "236,206,190", mine: "22,17,13", airstrip: "255,206,162" };
  /**
   * A camera lens, applied once when a zone is painted: the further a layer, the softer and hazier it
   * gets (depth of field and air), and the near foreground is a touch out of focus too. Tiles wrap,
   * so each layer is blurred with copies of itself either side to keep the seams invisible.
   */
  function lens(l, id) {
    if (reduced) return;
    const L = l.L, f = l.f, cw = L.c.width, ch = L.c.height, px = cw / L.w;
    const blur = f < 0.98 ? (1 - f) * 3.4 * px : f > 1.02 ? Math.min(4, (f - 1) * 5) * px : 0;
    const haze = f < 0.98 ? (1 - f) * 0.26 : 0;
    if (blur < 0.4 && haze < 0.01) return;
    const g = L.c.getContext("2d");
    if (blur >= 0.4 && "filter" in g) {
      const pad = Math.ceil(blur * 3), tmp = document.createElement("canvas");
      tmp.width = cw + pad * 2; tmp.height = ch;
      const t = tmp.getContext("2d");
      t.filter = `blur(${blur.toFixed(1)}px)`;
      for (const dx of [-cw, 0, cw]) t.drawImage(L.c, pad + dx, 0);
      g.save(); g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, cw, ch); g.drawImage(tmp, pad, 0, cw, ch, 0, 0, cw, ch); g.restore();
    }
    if (haze >= 0.01) {
      g.save(); g.setTransform(1, 0, 0, 1, 0, 0); g.globalCompositeOperation = "source-atop";
      g.fillStyle = `rgba(${HAZE[id] || "128,128,128"},${haze})`; g.fillRect(0, 0, cw, ch); g.restore();
    }
  }
  function store(i, a) {
    painting.delete(i);
    for (const l of [...a.layers, ...(a.post || []), ...a.fore]) lens(l, ZONES[i].id);
    for (const k of [...art.keys()]) if (k !== st.zi && k !== i && art.size >= 2) art.delete(k);
    art.set(i, a);
    settle(a);
    return a;
  }
  /** A zone's art, painted now if it isn't ready (finishing a background paint if one is under way). */
  function getArt(i) {
    if (art.has(i)) return art.get(i);
    const steps = painting.get(i) || paintZoneSteps(ZONES[i].id, zoneOpts());
    for (;;) { const r = steps.next(); if (r.done) return store(i, r.value); }
  }
  /**
   * Recording a zone's paint is quick; the browser rasterises each tile the first time it's drawn,
   * which is the slow part. So each layer is pushed through a small probe canvas on its own tick
   * rather than all at once when the zone appears. The probe also finds the band of rows the layer
   * actually covers (a ground strip is the bottom sixth of the screen), so each frame only draws
   * that band instead of a whole screen of transparent pixels.
   */
  const probe = document.createElement("canvas");
  const pctx = probe.getContext("2d", { willReadFrequently: true });
  function measure(L) {
    if (L.band) return;
    const pw = 48, ph = Math.max(8, Math.ceil(L.h / 6));
    probe.width = pw; probe.height = ph;
    pctx.clearRect(0, 0, pw, ph);
    pctx.drawImage(L.c, 0, 0, pw, ph);
    const d = pctx.getImageData(0, 0, pw, ph).data;
    let first = -1, last = -1;
    for (let y = 0; y < ph; y++) {
      for (let x = 0; x < pw; x++) if (d[(y * pw + x) * 4 + 3]) { if (first < 0) first = y; last = y; break; }
    }
    if (first < 0) { L.band = [0, 0]; return; }
    const top = Math.max(0, (first - 1) * L.h / ph), bottom = Math.min(L.h, (last + 2) * L.h / ph);
    L.band = [Math.floor(top), Math.ceil(bottom)];
  }
  function settle(a) {
    const queue = [...a.layers, ...(a.post || []), ...a.fore].map(l => l.L);
    const step = () => { const L = queue.shift(); if (!L) return; if ([...art.values()].includes(a)) measure(L); setTimeout(step, 30); };
    setTimeout(step, 30);
  }
  /** Paint the next zone ahead of time, one layer per tick, so the sprint into it doesn't stutter. */
  function warm(i) {
    if (i < 0 || i >= ZONES.length || art.has(i) || painting.has(i)) return;
    const steps = paintZoneSteps(ZONES[i].id, zoneOpts());
    painting.set(i, steps);
    const step = () => {
      if (painting.get(i) !== steps) return;           // finished on demand, or the screen was resized
      const r = steps.next();
      if (r.done) store(i, r.value); else setTimeout(step, 24);
    };
    setTimeout(step, 60);
  }

  function makeVignette(c, strength) {
    const L = layer(W, H, 1), g = L.g;
    const r = Math.hypot(W, H) / 2, gr = g.createRadialGradient(W / 2, H * 0.5, r * 0.4, W / 2, H * 0.5, r);
    gr.addColorStop(0, `rgba(${c},0)`); gr.addColorStop(1, `rgba(${c},${strength})`);
    g.fillStyle = gr; g.fillRect(0, 0, W, H);
    return L;
  }

  /** The boulder: a mottled stone texture that rotates, under fixed shading that doesn't. */
  function makeBoulder() {
    const r = R(), size = 2 * r + 4, c = size / 2, rnd = mulberry32(hashString("boulder"));
    boulderTex = layer(size, size, tileScale);
    const g = boulderTex.g;
    g.save(); g.beginPath(); g.arc(c, c, r, 0, TAU); g.clip();
    g.fillStyle = "#857561"; g.fillRect(0, 0, size, size);
    for (let k = 0; k < 70; k++) {
      const v = 0.75 + rnd() * 0.45, tone = rnd() < 0.5 ? [138, 122, 100] : [112, 104, 92];
      g.fillStyle = `rgba(${tone.map(x => Math.round(x * v)).join(",")},0.7)`;
      blob(g, rnd() * size, rnd() * size, r * (0.08 + rnd() * 0.25), r * (0.06 + rnd() * 0.2), rnd, 9, 0.4); g.fill();
    }
    // Facets: flat, slightly lighter planes with a dark edge, so it reads as rough-hewn stone.
    for (let k = 0; k < 9; k++) {
      const a = rnd() * TAU, d = r * (0.2 + rnd() * 0.6), fx = c + Math.cos(a) * d, fy = c + Math.sin(a) * d, fr = r * (0.18 + rnd() * 0.2);
      blob(g, fx, fy, fr, fr * 0.8, rnd, 6, 0.3);
      g.fillStyle = "rgba(255,240,215,0.06)"; g.fill();
      g.strokeStyle = "rgba(30,22,14,0.16)"; g.lineWidth = Math.max(1, r * 0.01); g.stroke();
    }
    // Cracks.
    g.strokeStyle = "rgba(25,18,12,0.6)"; g.lineWidth = Math.max(1, r * 0.02); g.lineCap = "round";
    for (let k = 0; k < 6; k++) {
      let x = c + (rnd() - 0.5) * r * 1.6, y = c + (rnd() - 0.5) * r * 1.6;
      g.beginPath(); g.moveTo(x, y);
      for (let s = 0; s < 5; s++) { x += (rnd() - 0.5) * r * 0.35; y += (rnd() - 0.5) * r * 0.35; g.lineTo(x, y); }
      g.stroke();
    }
    // Lichen.
    for (let k = 0; k < 22; k++) {
      g.fillStyle = rnd() < 0.5 ? "rgba(150,160,90,0.45)" : "rgba(200,190,120,0.35)";
      blob(g, rnd() * size, rnd() * size, r * (0.02 + rnd() * 0.06), r * (0.02 + rnd() * 0.05), rnd, 7, 0.5); g.fill();
    }
    texture(g, grain(rnd), 0, 0, size, size, "overlay", 0.5);
    g.restore();
    boulderShade = layer(size, size, tileScale);
    const s = boulderShade.g;
    const sh = s.createRadialGradient(c - r * 0.38, c - r * 0.42, r * 0.05, c, c, r);
    sh.addColorStop(0, "rgba(255,244,225,0.38)"); sh.addColorStop(0.35, "rgba(255,240,220,0.05)");
    sh.addColorStop(0.7, "rgba(0,0,0,0.25)"); sh.addColorStop(1, "rgba(0,0,0,0.72)");
    s.fillStyle = sh; s.beginPath(); s.arc(c, c, r, 0, TAU); s.fill();
    s.strokeStyle = "rgba(255,235,200,0.18)"; s.lineWidth = Math.max(1, r * 0.03);
    s.beginPath(); s.arc(c, c, r - r * 0.02, Math.PI * 1.05, Math.PI * 1.6); s.stroke();
  }

  // ---------- geometry ----------
  const R = () => rh * 0.88;
  /** The explorer's unit: smaller than u when a vehicle would otherwise not fit across the screen. */
  const au = () => mode() === "foot" ? u : Math.min(u, (W * (mode() === "swim" ? 0.4 : 0.56)) / (rearU() + frontU()));
  const rearU = () => mode() === "foot" ? 14 : mode() === "swim" ? 50 : veh().rear;
  const frontU = () => mode() === "foot" ? 22 : mode() === "swim" ? 48 : veh().front;
  /** The x of the explorer's (or vehicle's) back edge: the boulder's target. */
  const rearX = () => Math.max(R() * 0.7, Math.min(W * 0.42, W - (rearU() + frontU()) * au() - 14));
  const hipX = () => rearX() + rearU() * au();
  const gMin = () => 0;   // at zero time the boulder is touching: the clock and the picture agree
  const gMax = () => Math.max(gMin() + 30 * u, Math.min(rearX() - R() * 0.45, rh * 4.4));
  const gapFor = frac => gMin() + (gMax() - gMin()) * clamp(frac, 0, 1);
  const gapOff = () => rearX() + R() * 2.3;
  const waterLine = () => floorY - 42 * u;
  const speed = () => zone().speed * u * (reduced ? 0.5 : 1);
  const boulderX = () => rearX() - st.b.gap - R();
  // The boulder isn't perfectly round: it bobs a little as it turns, and hops over what it hits.
  const boulderY = () => (mode() === "swim" ? waterLine() + R() * 0.12 : floorY - R()) - st.b.y - st.b.hy
    - (mode() !== "swim" && (st.b.mode === "chase" || st.b.mode === "move") && !reduced ? Math.abs(Math.sin(st.b.ang * 1.5)) * 1.2 * u : 0);
  /** Bounce of the vehicle, in u. */
  const bump = () => {
    const k = clamp(st.v / Math.max(1, speed()), 0, 2), z = zone().vehicle;
    if (!z || reduced) return 0;
    if (z === "jeep") return (Math.sin(st.t * 11) * 1.4 + Math.sin(st.t * 6.3) * 1.1) * k;
    if (z === "cart") return Math.sin(st.t * 27) * 0.5 * k;
    return Math.sin(st.t * 9) * 0.5 * k * (1 - st.lift);
  };

  function moveBoulder(to, dur, ease = "out", then = "rest") {
    const b = st.b;
    b.mode = "move"; b.from = b.gap; b.to = to; b.tt = 0; b.dur = Math.max(0.01, reduced ? Math.min(dur, 0.3) : dur); b.ease = ease; b.then = then;
  }
  function after(sec, fn) { timers.push({ at: st.t + sec, fn }); }
  const wait = sec => new Promise(r => after(sec, r));

  function setZone(i) {
    if (st.zi !== clamp(i, 0, ZONES.length - 1)) { hazards.clear(); clue.clear(); }
    st.zi = clamp(i, 0, ZONES.length - 1);
    runner.setMode(mode());
    getArt(st.zi);
  }

  // ---------- particles ----------
  function spray(x, y, n, o) {
    for (let k = 0; k < n && parts.length < 320; k++) {
      const a = (o.angle ?? -Math.PI / 2) + (Math.random() - 0.5) * (o.spread ?? 1.5), s = (o.speed ?? 80) * (0.4 + Math.random() * 0.8) * u;
      parts.push({ x: x + (Math.random() - 0.5) * (o.w || 0), y, vx: Math.cos(a) * s + (o.vx || 0), vy: Math.sin(a) * s, life: 1, decay: o.decay ?? (0.6 + Math.random() * 0.8),
                   size: (o.size ?? 2) * (0.5 + Math.random()) * u, color: o.color, g: (o.g ?? 160) * u, kind: o.kind || "dot", drag: o.drag ?? 0.6, rot: Math.random() * TAU });
    }
  }
  const puff = (x, y, n, color, size = 9) => spray(x, y, n, { angle: -Math.PI / 2, spread: TAU, speed: 70, size, color, g: -12, kind: "cloud", decay: 0.5 + Math.random() * 0.4, drag: 2.4 });
  /** Particles thrown across the screen as a wipe uncovers the next zone. */
  function burst(kind) {
    for (let k = 0; k < 6; k++) {
      const x = W * (0.2 + Math.random() * 0.8), y = H * Math.random();
      if (kind === "dust") puff(x, y, 6, "200,180,150", 16);
      else if (kind === "splash") spray(x, y, 10, { angle: -Math.PI / 2, spread: TAU, speed: 220, size: 2.4, color: "235,248,252", g: 400 });
      else if (kind === "leaves") spray(x, y, 6, { angle: Math.PI, spread: 1.2, speed: 200, size: 4, color: ["70,120,40", "100,140,50", "60,100,30"][k % 3], g: 40, kind: "leaf", decay: 0.5, drag: 0.8 });
    }
  }
  const hazards = createHazards({
    st, runner, reduced, zone, mode, hipX, boulderX, R, puff, spray,
    get W() { return W; }, get H() { return H; }, get u() { return u; }, get rh() { return rh; }, get floorY() { return floorY; },
    grit: () => GRIT[zone().id] || GRIT.temple, onEvent: (...a) => onEvent(...a)
  });
  const clue = createClue({
    st, zone, get ctx() { return ctx; },
    get W() { return W; }, get H() { return H; }, get u() { return u; }, get rh() { return rh; }, get floorY() { return floorY; }
  });
  const world = createWorld({
    st, zone, mode, runner, puff, spray, reduced, boulderX, boulderY, R, hipX, au, veh, waterLine,
    light: () => st.light || LIGHTS.temple,
    get u() { return u; }, get W() { return W; }, get H() { return H; }, get floorY() { return floorY; }, get rh() { return rh; }
  });
  for (let k = 0; k < (reduced ? 14 : 34); k++) motes.push({ x: Math.random(), y: Math.random(), s: 0.4 + Math.random(), p: Math.random() * TAU });

  // ---------- update ----------
  function update(dt) {
    st.t += dt;
    for (let k = timers.length - 1; k >= 0; k--) if (st.t >= timers[k].at) { const f = timers[k].fn; timers.splice(k, 1); f(); }

    st.v = lerp(st.v, st.vT, Math.min(1, dt * st.vEase));
    st.x += st.v * dt;
    if (st.takeoff) {
      // Rolls, rotates, climbs, then keeps climbing ever more gently: no sudden stop at the top.
      const T = st.takeoff, s = Math.max(0, (st.t - T.start) / T.dur), s2 = s * s;
      // Slow roll-off, a steepening climb to the planned height at s = 1, then a gentle level-off
      // that meets it with the same speed (no kink), settling 30% higher.
      st.lift = T.top * (s < 1 ? (3 * s2 - s2 * s) / 2 : 1 + 0.3 * (1 - Math.exp(-5 * (s - 1))));
      st.pitch = 0.16 * Math.sin(Math.min(1, s * 1.6) * Math.PI / 2) / (1 + 0.9 * s2);
      st.escapeLight = Math.min(1, s);
    }

    // Boulder.
    const b = st.b, prevX = boulderX();
    if (b.mode === "chase") b.gap = lerp(b.gap, gapFor(st.frac), Math.min(1, dt * 6));
    else if (b.mode === "move") {
      b.tt = Math.min(1, b.tt + dt / b.dur);
      b.gap = lerp(b.from, b.to, EASES[b.ease](b.tt));
      if (b.tt >= 1) b.mode = b.then;
    } else if (b.mode === "drop") {
      b.vy -= 2400 * u * dt;                   // gravity, scaled to the stage
      b.y += b.vy * dt;
      if (b.y <= 0) {
        b.y = 0;
        if (!b.landed) {
          b.landed = true; b.vy = -b.vy * 0.22; st.impulse = reduced ? 0 : 12;
          puff(boulderX(), floorY - 4 * u, reduced ? 8 : 26, GRIT[zone().id] || GRIT.temple, 10);
          onEvent("gate");
        } else { b.vy = 0; b.mode = "rest"; }
      }
    }
    if (b.mode === "rest" && st.b.y > 0 && b.landed) b.y = 0;
    const bx = boulderX();
    const cv = b.lastX == null ? 0 : (bx - prevX) / Math.max(dt, 1e-4);
    b.lastX = bx;
    if (b.mode !== "drop") b.ang += (cv + st.v) / R() * dt;
    if (b.onPass && bx > hipX() - R() * 0.2) { const f = b.onPass; b.onPass = null; f(); }

    // Pressure: how close the boulder is, 0 (far) to 1 (touching).
    st.press = b.mode === "chase" ? 1 - clamp((b.gap - gMin()) / (gMax() - gMin()), 0, 1) : 0;
    st.urgent = lerp(st.urgent, b.mode === "chase" && st.remaining < 3000 ? 1 : 0, Math.min(1, dt * 5));
    runner.setPanic(st.press, bump() * 0.5);

    clue.update(dt);
    hazards.update(dt, b.mode === "chase" && st.remaining > 3500 && !st.wipe && runner.state === "run");
    st.impulse = Math.max(0, st.impulse - dt * 18);
    st.shake = reduced ? 0 : st.press * st.press * 2.6 + st.urgent * 1.5 + st.impulse;

    // Dust and spray from the boulder, the explorer and the vehicles.
    const id = zone().id, moving = st.v > 10;
    const rolling = (b.mode !== "drop" && b.mode !== "away" && bx > -R() * 1.5 && bx < W + R()) && (Math.abs(cv + st.v) > 20);
    if (rolling && !reduced) {
      const rate = Math.min(60, Math.abs(cv + st.v) / u * 0.35);
      if (id === "river") {
        if (Math.random() < rate * dt * 1.4) spray(bx + R() * 0.8, waterLine(), 3, { angle: -Math.PI * 0.35, spread: 1, speed: 120, size: 1.6, color: "235,245,250", g: 260 });
      } else if (Math.random() < rate * dt) {
        spray(bx + (Math.random() - 0.3) * R() * 0.6, floorY - 2 * u, 2, { angle: -Math.PI * 0.62, spread: 0.9, speed: 90, size: 1.8, color: GRIT[id], g: 240 });
        if (Math.random() < 0.3) puff(bx, floorY - 6 * u, 1, GRIT[id], 7);
        if (id === "mine" && Math.random() < 0.25) spray(bx + R() * 0.3, floorY - 1 * u, 2, { angle: -Math.PI * 0.8, spread: 0.7, speed: 160, size: 1, color: "255,200,90", g: 300, kind: "spark", decay: 2 });
      }
    }
    if (moving && !reduced && runner.visible) {
      const hx = hipX();
      if (id === "jeep" && Math.random() < dt * 30) puff(hx - 62 * au(), floorY - 3 * u, 1, GRIT.jeep, 8);
      if (id === "mine") { if (Math.random() < dt * 6) spray(hx - 30 * au(), floorY - 1 * u, 3, { angle: -Math.PI * 0.85, spread: 0.6, speed: 150, size: 1, color: "255,210,110", g: 300, kind: "spark", decay: 2.2 }); }
      if (id === "river" && runner.state !== "crushed" && Math.random() < dt * 9) spray(hx + 30 * au(), waterLine(), 2, { angle: -Math.PI * 0.5, spread: 1.4, speed: 70, size: 1.4, color: "240,248,252", g: 260 });
      if (id === "airstrip" && st.lift < 0.05 && Math.random() < dt * 14) puff(hx + 30 * au(), floorY - 2 * u, 1, GRIT.airstrip, 6);
    }
    // Grit from the roof as the boulder rumbles closer, underground.
    if (zone().dark && Math.random() < (st.press * st.press * 30 + 1) * dt * (reduced ? 0.3 : 1))
      spray(Math.random() * W, floorY - rh * 3, 1 + (Math.random() < 0.15 ? 5 : 0), { angle: Math.PI / 2, spread: 0.3, speed: 10, size: 1.4, color: "180,160,130", g: 200, decay: 0.4 });
    if (id === "jungle" && Math.random() < dt * 0.8 && !reduced)
      spray(Math.random() * W, -10, 1, { angle: Math.PI / 2, spread: 0.6, speed: 20, size: 3, color: ["80,120,40", "120,140,50", "150,110,40"][Math.floor(Math.random() * 3)], g: 30, kind: "leaf", decay: 0.12, drag: 0.2 });

    for (let k = parts.length - 1; k >= 0; k--) {
      const p = parts[k];
      p.vy += p.g * dt; p.vx *= 1 - dt * p.drag; if (p.kind === "cloud") p.vy *= 1 - dt * 2;
      p.x += (p.vx - (p.kind === "cloud" || p.kind === "dot" ? st.v * 0.6 : st.v * 0.3)) * dt; p.y += p.vy * dt; p.life -= p.decay * dt;
      if (p.kind === "leaf") { p.rot += dt * 3; p.x += Math.sin(st.t * 2 + p.rot) * 20 * u * dt; }
      const ground = mode() === "swim" ? waterLine() + 2 * u : floorY + 4 * u;
      if (p.kind !== "cloud" && p.kind !== "leaf" && p.y > ground && p.vy > 0) { if (mode() === "swim") p.life = 0; else { p.y = ground; p.vy *= -0.2; p.vx *= 0.5; } }
      if (p.life <= 0 || p.x < -50 || p.x > W + 50) parts.splice(k, 1);
    }
    for (const d of debris) {
      d.t += dt;
      const ground = d.float ? waterLine() + Math.sin(st.t * 2 + d.t) * 1.5 * u : floorY - (d.r || 2 * u);
      if (!d.rest) {
        d.vy = Math.min(d.vy + (d.flutter ? 140 : 700) * u / 100 * 6 * dt, d.flutter ? 40 * u : 900 * u);
        d.x += (d.vx + (d.flutter ? Math.sin(d.t * 5) * 30 * u : 0)) * dt; d.y += d.vy * dt;
        d.rot += (d.spin || 0) * dt; if (d.flutter) d.rot = Math.sin(d.t * 4) * 0.6;
        if (d.y >= ground) {
          d.y = ground;
          if (d.bounce && Math.abs(d.vy) > 60 * u) { d.vy = -d.vy * d.bounce; d.vx *= 0.7; }
          else { d.rest = true; d.vy = 0; d.rot = d.flutter ? 0.15 : d.rot; }
        }
      } else { d.y = ground; if (d.roll) { d.x += d.vx * dt; d.vx *= 1 - dt * 1.5; d.rot += d.vx / (d.r || u) * dt; } }
      d.x -= st.v * dt;
    }

    // Wipe between zones.
    if (st.wipe) {
      const w = st.wipe;
      w.t = Math.min(1, w.t + dt / w.dur);
      if (w.t >= 0.5 && !w.switched) { w.switched = true; w.onMid(); }
      if (w.t >= 1) { const done = w.done; st.wipe = null; done(); }
    }

    st.fade = lerp(st.fade, st.fadeTo, Math.min(1, dt * st.fadeSpeed));
    // The explorer's light: torches and lanterns flicker; jungle sun is dappled by the canopy overhead.
    const L0 = LIGHTS[id] || LIGHTS.temple, Lt = { ...L0 };
    if (id === "temple" || id === "mine") Lt.amb = L0.amb * (0.93 + 0.05 * Math.sin(st.t * 9.3) + 0.03 * Math.sin(st.t * 23.1));
    else if (id === "jungle") { const d = Math.sin(st.x * 0.013) * 0.6 + Math.sin(st.x * 0.031 + 1.7) * 0.4; Lt.amb = L0.amb * (0.88 + 0.16 * Math.max(0, d)); Lt.ra = L0.ra * (0.6 + 0.8 * Math.max(0, d)); }
    st.light = Lt;
    runner.setLight(Lt);
    runner.update(dt, st.v / u, st.jy / u);
    world.update(dt);
    // Camera roll: heavy landings and jolts rock the view on a damped spring.
    if (st.impulse > st.lastImpulse + 1 && !reduced) st.rollV += (Math.random() < 0.5 ? -1 : 1) * st.impulse * 0.006;
    st.lastImpulse = st.impulse;
    st.rollV += (-70 * st.roll - 9 * st.rollV) * dt; st.roll += st.rollV * dt;
    st.spin = (b.mode !== "drop" ? (cv + st.v) / R() : 0);
  }

  // ---------- draw ----------
  function tiled(L, f) {
    const shift = ((st.x * f) % TW + TW) % TW;
    const [top, bottom] = L.band || [0, H];
    if (bottom <= top) return;
    const sy = top * L.c.height / L.h, sh = (bottom - top) * L.c.height / L.h;
    for (let x = -shift; x < W; x += TW) ctx.drawImage(L.c, 0, sy, L.c.width, sh, x, top, TW, bottom - top);
  }
  /** Screen positions of a tile-space point on a layer with parallax factor f. */
  function repeats(x, f, margin = 150) {
    const shift = ((st.x * f) % TW + TW) % TW, out = [];
    for (let k = -1; k * TW - shift < W + margin; k++) { const sx = x - shift + k * TW; if (sx > -margin && sx < W + margin) out.push(sx); }
    return out;
  }

  function flame(x, y, seed, scale) {
    const t = st.t;
    const n = reduced ? 0.9 + 0.1 * Math.sin(t * 3 + seed) : 0.75 + 0.15 * Math.sin(t * 9 + seed) + 0.1 * Math.sin(t * 23 + seed * 3);
    const h = 16 * u * scale * n, w = 6 * u * scale;
    // Flames lean back when the world rushes past.
    const sway = Math.sin(t * 6 + seed) * 2 * u * (reduced ? 0.2 : 1) - Math.min(6 * u, st.v / u * 0.02 * u);
    for (const [c, s] of [["rgba(255,90,30,0.85)", 1], ["rgba(255,170,50,0.95)", 0.72], ["rgba(255,240,190,1)", 0.4]]) {
      ctx.fillStyle = c; ctx.beginPath();
      ctx.moveTo(x - w * s, y);
      ctx.quadraticCurveTo(x - w * s, y - h * s * 0.6, x + sway * s, y - h * s);
      ctx.quadraticCurveTo(x + w * s, y - h * s * 0.6, x + w * s, y);
      ctx.quadraticCurveTo(x, y + w * s * 0.6, x - w * s, y); ctx.fill();
    }
    return n;
  }

  function drawWater(A) {
    const w = A.water, top = w.bank;
    const gr = ctx.createLinearGradient(0, top, 0, H);
    gr.addColorStop(0, "#a9c2b8"); gr.addColorStop(0.12, "#7c9a8c"); gr.addColorStop(0.45, "#4a6656"); gr.addColorStop(1, "#16221c");
    ctx.fillStyle = gr; ctx.fillRect(0, top, W, H - top);
    const rf = ctx.createLinearGradient(0, top, 0, top + rh * 0.4);
    rf.addColorStop(0, "rgba(40,70,40,0.55)"); rf.addColorStop(1, "rgba(40,70,40,0)");
    ctx.fillStyle = rf; ctx.fillRect(0, top, W, rh * 0.4);
    // Ripples drift with the current and slide past faster the nearer they are.
    for (const r of ripples) {
      const d = r.d, y = top + (H - top) * Math.pow(d, 1.6), f = 0.3 + 0.75 * d, span = W + 300;
      const x = ((r.x - st.x * f - st.t * 14 * u) % span + span) % span - 150;
      const len = r.len * (0.3 + d) * u;
      ctx.fillStyle = `rgba(230,245,240,${r.a * (0.4 + (1 - d) * 0.6)})`;
      ctx.fillRect(x, y, len, Math.max(1, 1.2 * d * u));
      ctx.fillStyle = `rgba(10,30,25,${r.a * 0.5})`;
      ctx.fillRect(x + len * 0.2, y + 1.5 * d * u, len * 0.7, Math.max(1, d * u));
    }
  }
  function drawWaterFront() {
    const wl = waterLine();
    const gr = ctx.createLinearGradient(0, wl, 0, H);
    gr.addColorStop(0, "rgba(70,105,92,0.55)"); gr.addColorStop(0.25, "rgba(45,72,60,0.8)"); gr.addColorStop(1, "rgba(15,25,20,0.95)");
    ctx.fillStyle = gr;
    ctx.beginPath(); ctx.moveTo(0, H);
    for (let x = 0; x <= W; x += 10) ctx.lineTo(x, wl + Math.sin(x * 0.035 + st.t * 3 + st.x * 0.03) * 1.2 * u);
    ctx.lineTo(W, H); ctx.fill();
    ctx.strokeStyle = "rgba(235,248,245,0.55)"; ctx.lineWidth = 1.2 * u; ctx.beginPath();
    for (let x = 0; x <= W; x += 10) { const y = wl + Math.sin(x * 0.035 + st.t * 3 + st.x * 0.03) * 1.2 * u; x ? ctx.lineTo(x, y) : ctx.moveTo(x, y); }
    ctx.stroke();
    if (runner.visible) {               // foam around the swimmer
      ctx.fillStyle = "rgba(240,250,250,0.45)";
      ctx.beginPath(); ctx.ellipse(hipX() + 8 * au(), wl + 1 * u, 42 * au(), 3 * u, 0, 0, TAU); ctx.fill();
    }
    const bx = boulderX();
    if (bx > -R() * 1.3 && bx < W + R()) { ctx.fillStyle = "rgba(240,250,250,0.6)"; ctx.beginPath(); ctx.ellipse(bx + R() * 0.1, wl + 1 * u, R() * 1.05, 4 * u, 0, 0, TAU); ctx.fill(); }
  }

  function drawWaterfall(A) {
    const fall = A.fall; if (!fall) return;
    const f = A.layers[fall.layer].f;
    for (const x of repeats(fall.x, f, 80)) {
      const w = 26 * u, gr = ctx.createLinearGradient(x - w / 2, 0, x + w / 2, 0);
      gr.addColorStop(0, "rgba(220,240,245,0.15)"); gr.addColorStop(0.5, "rgba(240,250,252,0.75)"); gr.addColorStop(1, "rgba(200,225,235,0.2)");
      ctx.fillStyle = gr; ctx.fillRect(x - w / 2, fall.top, w, fall.bottom - fall.top);
      ctx.fillStyle = "rgba(255,255,255,0.5)";
      for (let k = 0; k < 10; k++) {
        const y = fall.top + (((st.t * 160 * u + k * 53 * u) % (fall.bottom - fall.top)));
        ctx.fillRect(x - w / 2 + ((k * 7) % w), y, 1.5 * u, 18 * u);
      }
      const mist = ctx.createRadialGradient(x, fall.bottom, 0, x, fall.bottom, 60 * u);
      mist.addColorStop(0, "rgba(255,255,255,0.6)"); mist.addColorStop(1, "rgba(255,255,255,0)");
      ctx.fillStyle = mist; ctx.fillRect(x - 60 * u, fall.bottom - 60 * u, 120 * u, 120 * u);
    }
  }

  function drawSunRays(A) {
    if (!A.sun || reduced) return;
    const sx = W * A.sun.x, sy = A.sun.y;
    ctx.save(); ctx.globalCompositeOperation = "lighter";
    for (let k = 0; k < 6; k++) {
      const a = Math.PI * (0.55 + k * 0.075) + Math.sin(st.t * 0.25 + k * 1.3) * 0.03, len = H * 1.2;
      const gr = ctx.createLinearGradient(sx, sy, sx + Math.cos(a) * len, sy + Math.sin(a) * len);
      gr.addColorStop(0, "rgba(255,245,200,0.12)"); gr.addColorStop(1, "rgba(255,245,200,0)");
      ctx.fillStyle = gr; ctx.beginPath(); ctx.moveTo(sx, sy);
      ctx.lineTo(sx + Math.cos(a - 0.035) * len, sy + Math.sin(a - 0.035) * len); ctx.lineTo(sx + Math.cos(a + 0.035) * len, sy + Math.sin(a + 0.035) * len); ctx.fill();
    }
    ctx.restore();
  }

  function drawBoulder() {
    const b = st.b; if (b.mode === "away" || !boulderTex) return;
    const x = boulderX(), y = boulderY(), r = R();
    if (x < -r * 1.2 || x > W + r * 1.2) return;
    // Contact shadow (none over the gorge or in water).
    if (zone().id !== "gorge" && mode() !== "swim") {
      const s = clamp(1 - b.y / (rh * 3), 0, 1);
      ctx.fillStyle = `rgba(0,0,0,${0.45 * s})`;
      ctx.beginPath(); ctx.ellipse(x, floorY + 1 * u, r * (0.9 + 0.2 * (1 - s)), 5 * u, 0, 0, TAU); ctx.fill();
    }
    const size = boulderTex.w;
    ctx.save(); ctx.translate(x, y);
    // Spin blur: the texture smeared back along its own rotation, a frame's worth at speed.
    const smear = reduced ? 0 : clamp(Math.abs(st.spin) / 70, 0, 0.055), dirn = Math.sign(st.spin);
    if (smear > 0.008) {
      for (let k = 3; k >= 1; k--) { ctx.save(); ctx.globalAlpha = 0.28; ctx.rotate(b.ang - smear * dirn * k / 3); ctx.drawImage(boulderTex.c, -size / 2, -size / 2, size, size); ctx.restore(); }
    }
    ctx.rotate(b.ang);
    ctx.drawImage(boulderTex.c, -size / 2, -size / 2, size, size);
    ctx.restore();
    ctx.drawImage(boulderShade.c, x - size / 2, y - size / 2, size, size);
  }

  function drawExplorer() {
    const hx = hipX(), m = mode(), v = zone().vehicle, a = au(), by = bump() * a;
    if (m === "foot") {
      const k = clamp(1 - st.jy / (rh * 0.8), 0.4, 1);
      if (runner.visible) { ctx.fillStyle = `rgba(0,0,0,${0.3 * k})`; ctx.beginPath(); ctx.ellipse(hx + 4 * u, floorY + 1 * u, 16 * u * (1.3 - k * 0.3), 3 * u, 0, 0, TAU); ctx.fill(); }
      runner.draw(ctx, hx, floorY - st.jy, u, st.silhouette);
      return;
    }
    if (m === "swim") { runner.draw(ctx, hx, waterLine() + 3 * a + HIP_H * a, a, st.silhouette); return; }
    if (st.wrecked) return;
    const spin = st.x / ((v === "cart" ? 9 : v === "plane" ? 12 : 17) * a);
    const gy = floorY - by - st.jy;
    ctx.save();
    if (st.tilt) { const px = hx + 10 * a; ctx.translate(px, gy); ctx.rotate(-st.tilt); ctx.translate(-px, -gy); }
    if (v === "plane" && (st.lift > 0 || st.pitch)) {
      const px = hx + 32 * a;
      ctx.translate(px, floorY - st.lift); ctx.rotate(-st.pitch); ctx.translate(-px, -floorY);
    }
    if (v !== "plane" || st.lift < 0.5) { ctx.fillStyle = "rgba(0,0,0,0.3)"; ctx.beginPath(); ctx.ellipse(hx, floorY + 1 * a, (veh().rear + veh().front) * 0.5 * a, 4 * a, 0, 0, TAU); ctx.fill(); }
    drawVehicle(v, ctx, hx, gy, a, spin, "back", st.t);
    runner.draw(ctx, hx, gy - veh().seat * a + HIP_H * a, a, st.silhouette);
    drawVehicle(v, ctx, hx, gy, a, spin, "front", st.t);
    ctx.restore();
  }

  // Falling snow over everything at Christmas (festive.js); lighter underground, none with reduced motion.
  const flakes = [];
  if (festive() && !reduced) for (let k = 0; k < 110; k++) flakes.push({ x: Math.random(), y: Math.random(), r: 0.5 + Math.random() * 1.6, p: Math.random() * TAU });
  let snowT = null;
  // Santa crosses the sky now and then, behind the trees, in the outdoor zones.
  const santa = festive();
  function drawSanta() {
    if (!santa || zone().dark) return;
    const span = W + 400 * u, period = reduced ? 1e9 : 14;
    const k = (st.t % period) / period, x = -200 * u + k * span * 1.2;
    if (x > W + 200 * u) return;
    sleigh(ctx, x, H * 0.3 + Math.sin(st.t * 1.3) * 6 * u, u * 1.9);
  }
  function drawSnow() {
    if (!flakes.length) return;
    const dt = snowT === null ? 0 : clamp(st.t - snowT, 0, 0.1); snowT = st.t;
    const dark = zone().dark, n = dark ? flakes.length / 3 : flakes.length, run = zone().speed * u;
    ctx.fillStyle = dark ? "rgba(235,240,250,0.55)" : "rgba(255,255,255,0.9)";
    ctx.beginPath();
    for (let k = 0; k < n; k++) {
      const f = flakes[k];
      f.y += (16 + f.r * 14) * u * dt / H; f.p += dt * (0.8 + f.r * 0.3);
      f.x += (Math.sin(f.p) * 6 * u - run * 0.12 * f.r) * dt / W;
      if (f.y > 1.02) { f.y = -0.02; f.x = Math.random(); }
      f.x = ((f.x % 1) + 1) % 1;
      const x = f.x * W, y = f.y * H, r = f.r * u * 0.9;
      ctx.moveTo(x + r, y); ctx.arc(x, y, r, 0, TAU);
    }
    ctx.fill();
  }

  function drawParticles() {
    for (const p of parts) {
      const a = clamp(p.life, 0, 1);
      if (p.kind === "cloud") { ctx.fillStyle = `rgba(${p.color},${a * 0.45})`; ctx.beginPath(); ctx.arc(p.x, p.y, p.size * (1.7 - a * 0.7), 0, TAU); ctx.fill(); }
      else if (p.kind === "spark") { ctx.strokeStyle = `rgba(${p.color},${a})`; ctx.lineWidth = p.size; ctx.beginPath(); ctx.moveTo(p.x, p.y); ctx.lineTo(p.x - p.vx * 0.03, p.y - p.vy * 0.03); ctx.stroke(); }
      else if (p.kind === "leaf") { ctx.save(); ctx.translate(p.x, p.y); ctx.rotate(p.rot); ctx.fillStyle = `rgba(${p.color},${Math.min(1, a * 2)})`; ctx.beginPath(); ctx.ellipse(0, 0, p.size * 1.6, p.size * 0.6, 0, 0, TAU); ctx.fill(); ctx.restore(); }
      else { ctx.fillStyle = `rgba(${p.color},${a * 0.85})`; ctx.fillRect(p.x, p.y, p.size, p.size); }
    }
    for (const d of debris) {
      ctx.save(); ctx.translate(d.x, d.y); ctx.rotate(d.rot);
      if (d.kind === "hat") drawHat(ctx, 0, 0, 0, u);
      else if (d.kind === "wheel") { ctx.fillStyle = "#1c1a18"; ctx.beginPath(); ctx.arc(0, 0, d.r, 0, TAU); ctx.fill(); ctx.fillStyle = "#8a8270"; ctx.beginPath(); ctx.arc(0, 0, d.r * 0.55, 0, TAU); ctx.fill(); ctx.strokeStyle = "#3a362e"; ctx.lineWidth = 1.5 * u; ctx.beginPath(); ctx.moveTo(-d.r * 0.5, 0); ctx.lineTo(d.r * 0.5, 0); ctx.moveTo(0, -d.r * 0.5); ctx.lineTo(0, d.r * 0.5); ctx.stroke(); }
      else if (d.kind === "scarf") { ctx.strokeStyle = "#c63b2b"; ctx.lineWidth = 3 * u; ctx.lineCap = "round"; ctx.beginPath(); d.pts.forEach((p, k) => k ? ctx.lineTo(p.x * u, p.y * u) : ctx.moveTo(p.x * u, p.y * u)); ctx.stroke(); }
      ctx.restore();
    }
  }

  function drawLights(A) {
    const lights = [];
    for (const l of A.lights) {
      const f = A.layers[l.layer].f;
      for (const x of repeats(l.x, f)) lights.push({ x, y: l.y, kind: l.kind, seed: l.x * 0.01 });
    }
    // Daylight at the cave mouth on the last cave question.
    if (zone().id === "cavern" && st.round >= 5) st.glowExit = lerp(st.glowExit, 1, 0.02); else st.glowExit = lerp(st.glowExit, 0, 0.05);
    const ks = lights.map(l => l.kind === "torch" ? flameStrength(l) : l.kind === "lantern" ? 0.85 + 0.15 * Math.sin(st.t * 7 + l.seed) : 0.8 + 0.2 * Math.sin(st.t * 1.5 + l.seed));
    if (zone().dark && lctx) {
      const s = light.width / W;
      lctx.setTransform(1, 0, 0, 1, 0, 0);
      lctx.globalCompositeOperation = "source-over";
      lctx.clearRect(0, 0, light.width, light.height);
      lctx.fillStyle = `rgba(3,2,2,${zone().dark})`; lctx.fillRect(0, 0, light.width, light.height);
      lctx.globalCompositeOperation = "destination-out";
      const holes = lights.map((l, i) => ({ x: l.x, y: l.y, r: rh * (l.kind === "crystal" ? 1.6 : 2.1), k: ks[i] }));
      holes.push({ x: hipX(), y: floorY - rh * 0.6, r: rh * 1.7, k: 0.6 });
      holes.push({ x: boulderX(), y: boulderY(), r: R() * 1.7, k: 0.6 });
      if (st.glowExit > 0.01) holes.push({ x: W * 1.05, y: floorY - rh, r: rh * 4 * st.glowExit, k: st.glowExit });
      for (const l of holes) {
        const g = lctx.createRadialGradient(l.x * s, l.y * s, 0, l.x * s, l.y * s, l.r * s);
        g.addColorStop(0, `rgba(0,0,0,${0.95 * Math.min(1, l.k)})`); g.addColorStop(0.5, `rgba(0,0,0,${0.5 * Math.min(1, l.k)})`); g.addColorStop(1, "rgba(0,0,0,0)");
        lctx.fillStyle = g; lctx.fillRect((l.x - l.r) * s, (l.y - l.r) * s, l.r * 2 * s, l.r * 2 * s);
      }
      ctx.drawImage(light, 0, 0, W, H);
    }
    // Flames on top of the darkness, then a warm (or cold) bloom.
    ctx.save(); ctx.globalCompositeOperation = "lighter";
    lights.forEach((l, i) => {
      const r = l.kind === "crystal" ? rh * 0.9 : rh * 0.85, k = ks[i];
      const g = ctx.createRadialGradient(l.x, l.y, 0, l.x, l.y, r);
      const c = l.kind === "crystal" ? "120,210,255" : "255,150,60";
      g.addColorStop(0, `rgba(${c},${0.2 * k})`); g.addColorStop(1, `rgba(${c},0)`);
      ctx.fillStyle = g; ctx.fillRect(l.x - r, l.y - r, r * 2, r * 2);
    });
    if (st.glowExit > 0.01) {
      const g = ctx.createRadialGradient(W, floorY - rh, 0, W, floorY - rh, rh * 3);
      g.addColorStop(0, `rgba(255,240,200,${0.35 * st.glowExit})`); g.addColorStop(1, "rgba(255,240,200,0)");
      ctx.fillStyle = g; ctx.fillRect(W - rh * 3, floorY - rh * 4, rh * 3, rh * 6);
    }
    // Motes drifting in the light.
    for (const m of motes) {
      const x = ((m.x * W + st.t * 6 * m.s - st.x * 0.8) % W + W) % W;
      const y = floorY - rh * 3 + rh * 3.2 * ((m.y + Math.sin(st.t * 0.3 * m.s + m.p) * 0.04 + 1) % 1);
      ctx.fillStyle = `rgba(${MOTES[zone().id]},${0.1 + 0.08 * Math.sin(st.t * 1.3 + m.p)})`;
      ctx.fillRect(x, y, 1.6 * m.s, 1.6 * m.s);
    }
    ctx.restore();
  }
  const flameStrength = l => 0.75 + 0.15 * Math.sin(st.t * 9 + l.seed) + 0.1 * Math.sin(st.t * 23 + l.seed * 3);

  function drawWipe() {
    const w = st.wipe; if (!w) return;
    const c = w.color.join(",");
    if (reduced) { ctx.fillStyle = `rgba(${c},${Math.sin(w.t * Math.PI)})`; ctx.fillRect(0, 0, W, H); return; }
    // A band sweeps in from the right (the way we're heading), covers the screen at the midpoint,
    // and carries on out to the left.
    const p = easeInOut(w.t), edge = 0.35 * W;
    const lead = lerp(W + edge, -edge, Math.min(1, p * 2)), tail = lerp(W + edge * 2, -edge, Math.max(0, p * 2 - 1));
    const g = ctx.createLinearGradient(lead - edge, 0, tail + edge, 0);
    g.addColorStop(0, `rgba(${c},0)`); g.addColorStop(clamp(edge / (tail - lead + 2 * edge), 0.01, 0.49), `rgba(${c},1)`);
    g.addColorStop(clamp(1 - edge / (tail - lead + 2 * edge), 0.51, 0.99), `rgba(${c},1)`); g.addColorStop(1, `rgba(${c},0)`);
    ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
  }

  function draw() {
    if (!ready) return;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.fillStyle = "#050404"; ctx.fillRect(0, 0, W, H);
    const A = getArt(st.zi);
    const sx = st.shake ? (Math.sin(st.t * 61) + Math.sin(st.t * 37) * 0.6) * st.shake * 0.6 : 0;
    const sy = st.shake ? (Math.sin(st.t * 53 + 1) + Math.sin(st.t * 29) * 0.6) * st.shake * 0.6 : 0;
    ctx.save(); ctx.translate(sx, sy);
    // Roll: the ground shudders as it closes, and rocks after a heavy hit; scaled to keep the edges covered.
    const roll = reduced ? 0 : st.roll + 0.0035 * st.press * st.press * Math.sin(st.t * 17);
    if (Math.abs(roll) > 0.0002) { const k = 1 + Math.abs(roll) * 2.6; ctx.translate(W / 2, H / 2); ctx.rotate(roll); ctx.scale(k, k); ctx.translate(-W / 2, -H / 2); }

    // Push in a little as the boulder closes: the camera leans towards the explorer.
    const zoom = reduced ? 1 : 1 + 0.035 * st.urgent + 0.012 * st.press;
    if (zoom > 1.0005) { const cx = hipX(), cy = floorY - rh * 0.7; ctx.translate(cx, cy); ctx.scale(zoom, zoom); ctx.translate(-cx, -cy); }
    A.layers.forEach((l, i) => {
      tiled(l.L, l.f);
      if (i === 0) drawSanta();
      if (i === 1) drawWaterfall(A);
      for (const t of A.lights) if (t.layer === i && t.kind === "torch") for (const x of repeats(t.x, l.f)) flame(x, t.y, t.x * 0.01, 1);
      if (i === A.layers.length - 2) { clue.drawSky(ctx); hazards.drawSky(ctx); }
    });
    if (A.water) drawWater(A);
    if (A.post) for (const l of A.post) tiled(l.L, l.f);
    drawSunRays(A);
    clue.drawWorld(ctx);
    hazards.drawGround(ctx);
    world.drawBack(ctx);

    drawExplorer();
    drawBoulder();
    world.drawFront(ctx);
    if (A.water) drawWaterFront();
    drawParticles();
    drawLights(A);
    for (const l of A.fore) tiled(l.L, l.f);
    drawSnow();
    ctx.restore();

    if (vignette) ctx.drawImage(vignette.c, 0, 0, W, H);
    if (st.escapeLight > 0.01) { ctx.fillStyle = `rgba(255,214,150,${0.25 * st.escapeLight})`; ctx.fillRect(0, 0, W, H); }
    if (st.urgent > 0.01 && redVignette) {
      ctx.globalAlpha = st.urgent * (0.55 + (reduced ? 0 : 0.25 * Math.sin(st.t * TAU)));
      ctx.drawImage(redVignette.c, 0, 0, W, H); ctx.globalAlpha = 1;
    }
    drawWipe();
    if (st.fade > 0.003) { ctx.fillStyle = `rgba(${st.fadeColor},${st.fade})`; ctx.fillRect(0, 0, W, H); }
  }

  // ---------- sequences ----------
  function startRunning() {
    st.vT = speed(); st.vEase = 2.5;
    runner.setState("run");
  }
  function restBoulder() { const b = st.b; b.mode = "rest"; b.gap = gapFor(1); b.y = 0; b.vy = 0; b.landed = true; b.onPass = null; b.lastX = null; }
  function resetLook() {
    timers.length = 0; parts.length = 0; debris.length = 0; clue.clear(); hazards.clear(); st.b.hy = st.b.hvy = 0;
    st.fade = st.fadeTo = 0; st.silhouette = 0; st.escapeLight = 0; st.lift = 0; st.pitch = 0; st.takeoff = null; st.wrecked = false; st.wipe = null;
    runner.reset();
  }

  // ?trace: lets a test read the live state (used to check the take-off runs smoothly).
  try { if (/[?&]trace\b/.test(location.search)) window.__scene = { st, hipX, zone }; } catch { /* no window */ }
  return {
    runner, hazards,
    get air() { return st.air; },
    /** The easter egg: show this answer somewhere in the scenery, once, a moment into the question. */
    clue(text) { if (text) clue.arm(text); else clue.cancel(); },
    get clueText() { return clue.text; },
    set onEvent(fn) { onEvent = fn; runner.onStep = s => { world.step(s); fn("step", s); }; },
    resize, setStage,
    get ready() { return ready; },
    /** The zone a round is in (for the HUD). */
    zoneFor: round => ZONES[zoneIndex(round)],
    /** Build the scenery up front so START isn't enabled until the first frame is cheap. */
    async prepare() {
      resize();
      const a = getArt(st.zi);
      for (const l of [...a.layers, ...(a.post || []), ...a.fore]) { measure(l.L); await new Promise(r => setTimeout(r, 0)); }
    },
    /** Put the explorer in the zone for this round (1-20), standing still with the boulder behind. */
    jumpTo(round) {
      st.round = round;
      setZone(zoneIndex(round));
      st.v = st.vT = 0;
      restBoulder();
      warm(zoneIndex(round + 1));
    },
    /** Step down a render scale when frames run long (called by the main loop). */
    degrade() {
      const next = STEPS.find(s => s < Math.min(maxDpr, dpr) - 0.01);
      if (!next) return false;
      maxDpr = next; resize(); return true;
    },
    setRound(round) {
      st.round = round;
      const z = zoneIndex(round);
      if (z !== st.zi) { setZone(z); st.b.gap = gapOff(); st.b.mode = "away"; }
    },
    update, draw,

    intro({ slam = true } = {}) {
      resetLook();
      st.v = st.vT = 0;
      runner.setState("idle");
      restBoulder();
      if (slam && !reduced) {
        // The boulder drops out of the roof behind the explorer.
        const b = st.b; b.mode = "drop"; b.y = H; b.vy = 0; b.landed = false;
        b.mode = "hold";
        after(0.55, () => { b.mode = "drop"; });
      }
    },
    countdown() { runner.setState("ready"); },

    /** A question has been served: the explorer runs, and the boulder rolls up behind. */
    question(frac, remainingMs) {
      st.frac = frac; st.remaining = remainingMs;
      if (st.vT < speed() * 0.9) startRunning();
      else runner.setState("run");
      const b = st.b;
      if (b.mode !== "chase") {
        if (b.mode === "away" || b.gap > gapFor(1) + 10 * u) b.gap = Math.max(b.gap, gapOff());
        b.y = 0; b.landed = true;
        moveBoulder(gapFor(frac), 0.8, "out", "chase");
      }
    },
    /** Called every frame while the clock runs: frac is time left / time limit. */
    setTimer(frac, remainingMs) {
      st.frac = frac; st.remaining = remainingMs;
      if (st.b.mode === "move" && st.b.then === "chase") st.b.to = gapFor(frac);
    },
    /** Wrong guess: a stumble. Only the clock brings the boulder closer. */
    jolt() { st.impulse = reduced ? 0 : 4; },
    hold() {},

    /** Right answer: a burst of speed, the boulder drops back, and on into the next stretch. */
    async correct(nextRound) {
      clue.cancel();
      onEvent("retreat");
      runner.setState("sprint");
      st.vT = speed() * 1.9; st.vEase = 4;
      moveBoulder(gapOff(), 1.1, "in", "away");
      // Paint the zone after the next question now, while everything is moving anyway.
      warm(zoneIndex(nextRound + 1));
      const nz = zoneIndex(nextRound);
      if (nz !== st.zi) {
        await wait(0.4);
        const W8 = WIPES[ZONES[nz].id] || { color: [0, 0, 0] };
        await new Promise(done => {
          st.wipe = { t: 0, dur: reduced ? 0.5 : 1.0, color: W8.color, kind: W8.kind, switched: false, done,
            onMid: () => {
              setZone(nz); st.round = nextRound;
              st.b.mode = "away"; st.b.gap = gapOff(); parts.length = 0;
              st.v = speed() * 1.6; st.vT = speed() * 1.6;
              runner.setState("sprint");
              if (!reduced) burst(W8.kind);
            } };
        });
      } else await wait(0.85);
      st.round = nextRound;
      st.vT = speed(); st.vEase = 2;
      runner.setState("run");
      await wait(0.1);
    },

    /** Out of time: the boulder rolls over the explorer (who becomes a silhouette first); the hat flutters down. */
    async crush(onHit = () => {}) {
      clue.cancel();
      const b = st.b, hx = hipX();
      st.vT = 0; st.vEase = 5;
      runner.setState("ready");
      // It is already touching, so it goes straight over: no pause, no wind-up.
      moveBoulder(-(rearU() + frontU()) * au() - R() * 2.6 - W * 0.5, reduced ? 0.4 : 0.9, "in", "away");
      await new Promise(r => {
        b.onPass = () => {
          onEvent("slam");
          onHit();
          st.impulse = reduced ? 0 : 16;
          st.silhouette = 1;
          runner.setState("crushed");
          const h = runner.head;
          if (runner.loseHat()) debris.push({ kind: "hat", x: h.x, y: h.y, vx: 30 * u, vy: -260 * u, t: 0, rot: 0, flutter: true, float: mode() === "swim" });
          const piece = runner.tearScarf();
          debris.push({ kind: "scarf", x: hx - 2 * u, y: floorY - rh * 0.8, vx: 20 * u, vy: -200 * u, t: 0, rot: 0, flutter: true, float: mode() === "swim", pts: piece.map(p => ({ x: p.x - piece[0].x, y: p.y - piece[0].y })) });
          if (zone().vehicle && zone().vehicle !== "plane") debris.push({ kind: "wheel", x: hx + 40 * au(), y: floorY - 17 * au(), r: (zone().vehicle === "cart" ? 9 : 17) * au(), vx: 220 * u, vy: -380 * u, t: 0, rot: 0, spin: 8, bounce: 0.45, roll: true });
          if (mode() === "swim") spray(hx, waterLine(), reduced ? 10 : 60, { angle: -Math.PI / 2, spread: 2.2, speed: 260, size: 2, color: "240,248,252", g: 500 });
          else puff(hx, floorY - rh * 0.5, reduced ? 10 : 44, GRIT[zone().id] || GRIT.temple, 12);
          after(0.12, () => { runner.visible = false; st.wrecked = true; });
          r();
        };
      });
      await wait(1.0);
      st.fadeColor = [0, 0, 0]; st.fadeTo = 0.88; st.fadeSpeed = 1.6;
      await wait(1.0);
    },

    /** All twenty: the plane takes off and the boulder is left behind on the strip. */
    async escape() {
      moveBoulder(gapOff(), 1.6, "in", "away");
      runner.setState("sprint");
      st.vT = speed() * 2.4; st.vEase = 1.5;
      await wait(reduced ? 0.3 : 0.9);
      onEvent("daylight");
      if (zone().vehicle === "plane") {
        // The climb is worked out every frame in update(), so it's as smooth as the screen allows.
        const dur = reduced ? 0.8 : 2.4;
        st.takeoff = { start: st.t, dur, top: Math.min(floorY - H * 0.42, rh * 2.4) };
        await wait(dur * 0.5); runner.setState("escape");
        await wait(dur * 0.5);
      } else {
        runner.setState("escape"); st.escapeLight = 1;
      }
      st.fadeColor = [246, 222, 180]; st.fadeTo = 0.35; st.fadeSpeed = 1.2;
      await wait(0.8);
    },

    /** The picture behind the results card when you come back after the run is over. */
    aftermath(status, round) {
      resetLook();
      if (status === "escaped") {
        setZone(ZONES.length - 1); st.round = 20;
        st.b.mode = "away"; st.b.gap = gapOff();
        st.v = st.vT = speed() * 1.5;
        st.lift = Math.min(floorY - H * 0.42, rh * 2.4) * 1.25; st.pitch = 0.05; runner.setState("escape");
        st.escapeLight = 1; st.fadeColor = [246, 222, 180]; st.fade = st.fadeTo = 0.35;
      } else {
        this.jumpTo(round);
        st.b.mode = "away"; st.b.gap = gapOff();
        runner.visible = false; st.wrecked = true; runner.loseHat();
        const hx = hipX(), hatY = mode() === "swim" ? waterLine() : floorY - 2 * u;
        debris.push({ kind: "hat", x: hx, y: hatY, vx: 0, vy: 0, t: 0, rot: 0.15, flutter: true, rest: true, float: mode() === "swim" });
        st.fadeColor = [0, 0, 0]; st.fade = st.fadeTo = 0.88;
      }
    },
    /** Lift the fade (used when leaving the results to practise). */
    clearFade() { resetLook(); st.fadeTo = 0; st.v = st.vT = 0; restBoulder(); runner.setState("idle"); }
  };
}
