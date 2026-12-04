// The corridor, drawn on one canvas.
//
// Layers, back to front (parallax factor in brackets):
//   far maze (0.3) -> mid silhouettes (0.6) -> corridor wall, floor and torches (1.0) -> runner
//   -> light map -> fog -> spike walls -> foreground pillars (1.4) -> dust -> colour grade, vignette, fade
//
// Everything static is pre-rendered once into offscreen canvases (one per chamber, kept for the
// two or three chambers in view), so a frame is a handful of drawImage calls plus the live bits:
// flames, the runner, particles and the walls.
import { mulberry32, hashString } from "../shared/rng.js";
import { createRunner } from "./runner.js";

const TAU = Math.PI * 2;
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const lerp = (a, b, t) => a + (b - a) * t;
const easeInOut = t => t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
const easeIn = t => t * t * t;
const easeOut = t => 1 - Math.pow(1 - t, 3);
const rgb = hex => { const n = parseInt(hex.slice(1), 16); return [(n >> 16) & 255, (n >> 8) & 255, n & 255]; };
const tint = (c, v, a = 1) => `rgba(${Math.round(clamp(c[0] * v, 0, 255))},${Math.round(clamp(c[1] * v, 0, 255))},${Math.round(clamp(c[2] * v, 0, 255))},${a})`;

// Stone colours per chamber; later chambers get darker, redder stone.
const STONES = ["#6e5c47", "#5f5a52", "#56594b", "#6b5143", "#615448", "#585350"];
const STONES_LATE = ["#5a3f35", "#4f3a33", "#5b4238", "#4a3934"];

export function createScene(canvas, { reduced = false } = {}) {
  const ctx = canvas.getContext("2d", { alpha: false });
  const runner = createRunner();
  let W = 1, H = 1, dpr = 1, cacheScale = 1;
  let floorY = 400, runnerH = 120, u = 1.2, CW = 400, ceilingY = 0;
  let farTile = null, midTile = null, fogTile = null, wallSprite = null, vignette = null, lateVignette = null, redVignette = null;
  let maxDpr = 1.5;
  let light = null, lctx = null;
  const chambers = new Map();
  let ready = false;

  // Live state.
  const st = {
    t: 0, c: 0.5, cFrom: 0.5, cTo: 0.5, panT: 1, panDur: 0.95, speed: 0,
    round: 1, late: false,
    frac: 1, remaining: 10000, urgent: 0,
    walls: "hidden",           // hidden | enter | timer | hold | retreat | slam | shut
    half: 9999, halfFrom: 0, halfTo: 0, wallT: 0, wallDur: 0.3,
    shake: 0, impulse: 0, fade: 0, fadeTo: 0, fadeSpeed: 1, fadeColor: [0, 0, 0],
    silhouette: 0, gate: 0, gateV: 0, gateDropping: false, gateDone: false,
    escapeLight: 0, glintT: 0, lead: 0
  };
  const dust = [], motes = [], debris = [];
  const timers = [];
  let onEvent = () => {};

  // ---------- sizing ----------
  function resize() {
    const r = canvas.getBoundingClientRect();
    W = Math.max(1, r.width); H = Math.max(1, r.height);
    dpr = Math.min(window.devicePixelRatio || 1, maxDpr);
    if (W * H * dpr * dpr > 4_200_000) dpr = Math.max(1, Math.sqrt(4_200_000 / (W * H)));
    canvas.width = Math.round(W * dpr); canvas.height = Math.round(H * dpr);
    cacheScale = Math.min(dpr, 1.5);
    if (!light) { light = document.createElement("canvas"); lctx = light.getContext("2d"); }
    light.width = Math.ceil(W / 4); light.height = Math.ceil(H / 4);
    rebuild();
  }

  /** Where the runner stands, measured from the page layout: the floor line and the space for the body. */
  function setStage({ floor, height }) {
    const f = Math.round(floor), h = Math.round(clamp(height, 60, 190));
    if (Math.abs(f - floorY) < 2 && Math.abs(h - runnerH) < 2 && ready) return;
    floorY = f; runnerH = h;
    rebuild();
  }

  function rebuild() {
    u = runnerH / 100;
    CW = clamp(Math.round(W * 0.95), 380, 840);
    ceilingY = Math.max(-40 * u, floorY - runnerH * 3.3);
    chambers.clear();
    if (!W || !H) return;
    farTile = makeFar(); midTile = makeMid(); fogTile = makeFog(); wallSprite = makeWall();
    vignette = makeVignette([0, 0, 0], 0.7);
    lateVignette = makeVignette([0, 0, 0], 0.72, "rgba(120,14,4,0.2)"); redVignette = makeVignette([170, 10, 0], 0.9);
    if (st.walls === "timer" || st.walls === "hold") st.half = halfFor(st.frac);
    ready = true;
  }

  const off = (w, h) => {
    const c = document.createElement("canvas");
    c.width = Math.max(1, Math.round(w * cacheScale)); c.height = Math.max(1, Math.round(h * cacheScale));
    const g = c.getContext("2d"); g.scale(cacheScale, cacheScale);
    return { c, g, w, h };
  };

  // ---------- pre-rendered layers ----------
  function bricks(g, x0, y0, w, h, rnd, stone, moss, scale = 1, contrast = 1) {
    const col = rgb(stone);
    const bh = 19 * u * scale, bw = 42 * u * scale, m = Math.max(1, 1.6 * u * scale);
    g.fillStyle = tint(col, 0.35); g.fillRect(x0, y0, w, h);
    for (let row = 0, y = y0 - rnd() * bh; y < y0 + h; row++, y += bh) {
      const shift = (row % 2) * bw / 2 + rnd() * 6 * u;
      for (let x = x0 - shift; x < x0 + w; x += bw) {
        const v = 0.8 + rnd() * 0.36 * contrast;
        g.fillStyle = tint(col, v); g.fillRect(x + m, y + m, bw - m, bh - m);
        g.fillStyle = `rgba(255,235,200,${0.07 * contrast})`; g.fillRect(x + m, y + m, bw - m, Math.max(1, 1.4 * u * scale));
        g.fillStyle = `rgba(0,0,0,${0.25 * contrast})`; g.fillRect(x + m, y + bh - 2.4 * u * scale, bw - m, 1.6 * u * scale);
        if (rnd() < 0.1 * contrast) {          // a crack
          g.strokeStyle = "rgba(0,0,0,0.35)"; g.lineWidth = Math.max(1, 0.8 * u);
          g.beginPath(); let cx = x + bw * (0.2 + rnd() * 0.6), cy = y + m;
          g.moveTo(cx, cy);
          for (let k = 0; k < 3; k++) { cx += (rnd() - 0.5) * 8 * u; cy += bh / 3; g.lineTo(cx, cy); }
          g.stroke();
        }
        if (rnd() < 0.06 * contrast) {          // a chipped corner
          g.fillStyle = tint(col, 0.45);
          g.beginPath(); g.moveTo(x + bw, y + m); g.lineTo(x + bw - 7 * u * scale, y + m); g.lineTo(x + bw, y + 7 * u * scale); g.fill();
        }
        // Moss gathers lower down and near the ceiling.
        const ny = (y - y0) / h, mossChance = moss * (ny > 0.7 ? 0.9 : ny < 0.15 ? 0.6 : 0.12);
        if (rnd() < mossChance) {
          g.fillStyle = `rgba(${70 + rnd() * 30},${96 + rnd() * 30},${38 + rnd() * 15},${0.45 + rnd() * 0.3})`;
          const mx = x + rnd() * bw, my = y + bh - m;
          for (let k = 0; k < 5; k++) { g.beginPath(); g.ellipse(mx + (rnd() - 0.5) * 16 * u, my + (rnd() - 0.6) * 4 * u, (3 + rnd() * 6) * u, (1.5 + rnd() * 2.5) * u, 0, 0, TAU); g.fill(); }
        }
      }
    }
  }

  function ladder(g, x, top, bottom, w, color = "#6a4a2c") {
    const c = rgb(color);
    for (const side of [-1, 1]) {
      g.fillStyle = tint(c, side < 0 ? 1 : 0.8); g.fillRect(x + side * w / 2 - 2 * u, top, 4 * u, bottom - top);
    }
    for (let y = bottom - 12 * u; y > top + 4 * u; y -= 14 * u) {
      g.fillStyle = tint(c, 0.9); g.fillRect(x - w / 2, y, w, 3 * u);
      g.fillStyle = "rgba(0,0,0,0.3)"; g.fillRect(x - w / 2, y + 3 * u, w, 1.2 * u);
    }
  }

  function makeFar() {
    // A deeper level of the maze: bluish, low-contrast walls, walkways, ladders and pinprick torches.
    const tw = 760, L = off(tw, H), g = L.g, rnd = mulberry32(hashString("far"));
    const grd = g.createLinearGradient(0, 0, 0, H);
    grd.addColorStop(0, "#07080a"); grd.addColorStop(0.6, "#0e0f12"); grd.addColorStop(1, "#08080a");
    g.fillStyle = grd; g.fillRect(0, 0, tw, H);
    const save = u; u = save * 0.55;
    for (let i = 0; i < 4; i++) {
      const bx = i * tw / 4 + rnd() * 40, bw = tw / 4 - 30;
      const top = floorY - runnerH * (1.8 + rnd() * 1.2);
      bricks(g, bx, top, bw, floorY - top + 10, rnd, "#33363c", 0.2, 1, 0.6);
      // walkway with a rail
      g.fillStyle = "#1a1b1f"; g.fillRect(bx - 10, top - 6 * save, bw + 20, 5 * save);
      for (let k = 0; k < 6; k++) g.fillRect(bx + k * bw / 5, top - 18 * save, 2 * save, 12 * save);
      g.fillRect(bx, top - 18 * save, bw, 2 * save);
    }
    u = save;
    for (let i = 0; i < 3; i++) ladder(g, 60 + i * 250 + rnd() * 60, floorY - runnerH * 2.8, floorY, 16 * u * 0.6, "#2c2622");
    // Distant torches: baked glows.
    for (let i = 0; i < 4; i++) {
      const x = 90 + i * 190 + rnd() * 50, y = floorY - runnerH * (1.1 + rnd() * 1.4);
      const r = 40 * u, gl = g.createRadialGradient(x, y, 0, x, y, r);
      gl.addColorStop(0, "rgba(255,170,80,0.5)"); gl.addColorStop(0.15, "rgba(230,120,50,0.22)"); gl.addColorStop(1, "rgba(200,90,30,0)");
      g.fillStyle = gl; g.fillRect(x - r, y - r, 2 * r, 2 * r);
      g.fillStyle = "#ffd28a"; g.fillRect(x - 1, y - 2, 2, 3);
    }
    const fogG = g.createLinearGradient(0, floorY - runnerH * 2, 0, floorY + 20);
    fogG.addColorStop(0, "rgba(40,48,58,0)"); fogG.addColorStop(1, "rgba(50,58,68,0.45)");
    g.fillStyle = fogG; g.fillRect(0, 0, tw, H);
    return L;
  }

  function makeMid() {
    // Silhouettes between us and the far maze: pillars, a bridge, hanging chains, a ladder.
    const tw = 980, L = off(tw, H), g = L.g, rnd = mulberry32(hashString("mid"));
    g.clearRect(0, 0, tw, H);
    const dark = "#151210";
    for (let i = 0; i < 3; i++) {
      const x = i * tw / 3 + rnd() * 80, w = 34 * u;
      g.fillStyle = dark; g.fillRect(x, ceilingY, w, floorY - ceilingY + 4);
      g.fillStyle = "rgba(255,190,120,0.06)"; g.fillRect(x + w - 3 * u, ceilingY, 3 * u, floorY - ceilingY);
      g.fillStyle = "#1c1815"; g.fillRect(x - 6 * u, ceilingY + 10 * u, w + 12 * u, 10 * u); g.fillRect(x - 6 * u, floorY - 12 * u, w + 12 * u, 12 * u);
    }
    const by = floorY - runnerH * 2.1;
    g.fillStyle = "#13100e"; g.fillRect(0, by, tw * 0.55, 8 * u);
    for (let x = 0; x < tw * 0.55; x += 22 * u) g.fillRect(x, by - 16 * u, 2.4 * u, 16 * u);
    g.fillRect(0, by - 17 * u, tw * 0.55, 2.4 * u);
    ladder(g, tw * 0.75, by, floorY, 18 * u, "#211913");
    g.strokeStyle = "#191512"; g.lineWidth = 2.5 * u;
    for (let i = 0; i < 4; i++) {
      const x = 80 + rnd() * (tw - 160), len = runnerH * (0.6 + rnd());
      for (let y = ceilingY; y < ceilingY + len; y += 6 * u) { g.beginPath(); g.ellipse(x, y, 2 * u, 3.4 * u, 0, 0, TAU); g.stroke(); }
    }
    return L;
  }

  function makeFog() {
    const tw = 1100, th = runnerH * 1.4, L = off(tw, th), g = L.g, rnd = mulberry32(hashString("fog"));
    for (let i = 0; i < 26; i++) {
      const x = rnd() * tw, y = th * (0.35 + rnd() * 0.5), r = runnerH * (0.35 + rnd() * 0.55);
      for (const dx of [0, -tw, tw]) {
        const gr = g.createRadialGradient(x + dx, y, 0, x + dx, y, r);
        gr.addColorStop(0, "rgba(150,150,145,0.16)"); gr.addColorStop(1, "rgba(150,150,145,0)");
        g.fillStyle = gr; g.fillRect(x + dx - r, y - r, 2 * r, 2 * r);
      }
    }
    return L;
  }

  function makeWall() {
    // The left spike wall; the right one is the same sprite mirrored.
    const slab = Math.ceil(W / 2 + 30), spike = 30 * u, top = Math.min(0, ceilingY), h = floorY + 6 * u - top;
    const L = off(slab + spike, h), g = L.g, rnd = mulberry32(hashString("wall"));
    L.spike = spike; L.slab = slab; L.top = top;
    const iron = g.createLinearGradient(0, 0, slab, 0);
    iron.addColorStop(0, "#1c1b1a"); iron.addColorStop(0.85, "#34312e"); iron.addColorStop(1, "#45403a");
    g.fillStyle = iron; g.fillRect(0, 0, slab, h);
    // Plates and seams.
    const ph = 64 * u;
    for (let y = 0; y < h; y += ph) {
      g.fillStyle = "rgba(0,0,0,0.45)"; g.fillRect(0, y, slab, 2.5 * u);
      g.fillStyle = "rgba(255,255,255,0.05)"; g.fillRect(0, y + 2.5 * u, slab, 1.2 * u);
      for (let x = slab - 12 * u; x > 0; x -= 46 * u) {
        for (const ry of [y + 9 * u, y + ph - 9 * u]) {
          g.fillStyle = "rgba(0,0,0,0.5)"; g.beginPath(); g.arc(x + 0.8 * u, ry + 0.8 * u, 2.6 * u, 0, TAU); g.fill();
          g.fillStyle = "#6a625a"; g.beginPath(); g.arc(x, ry, 2.4 * u, 0, TAU); g.fill();
          g.fillStyle = "rgba(255,240,220,0.35)"; g.beginPath(); g.arc(x - 0.7 * u, ry - 0.7 * u, 0.9 * u, 0, TAU); g.fill();
          if (rnd() < 0.45) {                       // rust bleeding down from the rivet
            const rl = (16 + rnd() * 50) * u, rg = g.createLinearGradient(0, ry, 0, ry + rl);
            rg.addColorStop(0, "rgba(150,70,30,0.55)"); rg.addColorStop(1, "rgba(120,50,20,0)");
            g.fillStyle = rg; g.fillRect(x - (1 + rnd() * 2) * u, ry, (2 + rnd() * 3) * u, rl);
          }
        }
      }
    }
    for (let i = 0; i < 70; i++) {                  // rust streaks (run-off, never splatter), grime and scratches
      const x = rnd() * slab, y = rnd() * h, len = (25 + rnd() * 90) * u, wid = (1.5 + rnd() * 5) * u;
      const rg = g.createLinearGradient(0, y, 0, y + len);
      rg.addColorStop(0, `rgba(${118 + rnd() * 25},${70 + rnd() * 15},${34 + rnd() * 10},0.32)`); rg.addColorStop(1, "rgba(110,68,35,0)");
      g.fillStyle = rg; g.fillRect(x, y, wid, len);
      g.fillStyle = "rgba(0,0,0,0.12)"; g.fillRect(x + wid, y + len * 0.2, wid * 0.6, len * 0.5);
      g.strokeStyle = "rgba(220,210,200,0.08)"; g.lineWidth = 0.8 * u;
      g.beginPath(); g.moveTo(x, y); g.lineTo(x + (rnd() - 0.5) * 40 * u, y + (rnd() - 0.5) * 10 * u); g.stroke();
    }
    // Inner edge: a heavy bevelled frame the spikes are bolted to.
    const fx = slab - 12 * u;
    const fr = g.createLinearGradient(fx, 0, slab, 0);
    fr.addColorStop(0, "#2a2724"); fr.addColorStop(0.5, "#57514a"); fr.addColorStop(1, "#24211e");
    g.fillStyle = fr; g.fillRect(fx, 0, 12 * u, h);
    // Spikes.
    const gap = 27 * u, half = 10 * u;
    L.spikes = [];
    for (let y = -top + ceilingY + 14 * u; y < h - 12 * u; y += gap) {
      L.spikes.push(y);
      g.fillStyle = "#8c8780"; g.beginPath(); g.moveTo(slab, y - half); g.lineTo(slab + spike, y); g.lineTo(slab, y); g.fill();
      g.fillStyle = "#423d38"; g.beginPath(); g.moveTo(slab, y); g.lineTo(slab + spike, y); g.lineTo(slab, y + half); g.fill();
      const rust = g.createLinearGradient(slab, 0, slab + spike, 0);
      rust.addColorStop(0, "rgba(140,60,20,0.6)"); rust.addColorStop(0.55, "rgba(140,60,20,0.08)"); rust.addColorStop(1, "rgba(0,0,0,0)");
      g.fillStyle = rust; g.beginPath(); g.moveTo(slab, y - half); g.lineTo(slab + spike, y); g.lineTo(slab, y + half); g.fill();
      g.fillStyle = "#24211e"; g.fillRect(slab - 2 * u, y - half - 1 * u, 3 * u, 2 * half + 2 * u);
    }
    return L;
  }

  function makeVignette(c, strength, wash = null) {
    const L = off(W, H), g = L.g;
    if (wash) { g.fillStyle = wash; g.fillRect(0, 0, W, H); }
    const r = Math.hypot(W, H) / 2, gr = g.createRadialGradient(W / 2, H * 0.55, r * 0.35, W / 2, H * 0.55, r);
    gr.addColorStop(0, `rgba(${c},0)`); gr.addColorStop(1, `rgba(${c},${strength})`);
    g.fillStyle = gr; g.fillRect(0, 0, W, H);
    return L;
  }

  // ---------- chambers ----------
  function chamber(i) {
    if (chambers.has(i)) return chambers.get(i);
    if (chambers.size > 4) chambers.delete(chambers.keys().next().value);
    const rnd = mulberry32(hashString("chamber" + i));
    const late = i >= 10 && i < 20;
    const stone = late ? STONES_LATE[i % STONES_LATE.length] : STONES[i % STONES.length];
    const L = off(CW, H), g = L.g;
    L.torches = [];
    L.exit = i >= 20;
    L.lights = [];
    // Rock above the ceiling.
    g.fillStyle = "#0d0b09"; g.fillRect(0, 0, CW, H);
    bricks(g, 0, ceilingY, CW, floorY - ceilingY, rnd, stone, 0.25 + rnd() * 0.45);

    // Openings into the deeper maze (cut out, so the far layers show through).
    const openings = [];
    const pattern = L.exit ? 4 : i === 0 ? 0 : Math.floor(rnd() * 4);
    const ow = runnerH * (1.05 + rnd() * 0.3), oh = runnerH * (1.55 + rnd() * 0.35);
    if (pattern === 0) openings.push({ x: CW * 0.8, w: ow, h: oh });
    if (pattern === 1) openings.push({ x: CW * 0.22, w: ow, h: oh });
    if (pattern === 2) { openings.push({ x: CW * 0.18, w: ow * 0.75, h: oh * 0.8 }); openings.push({ x: CW * 0.82, w: ow * 0.75, h: oh * 0.8 }); }
    if (pattern === 3) openings.push({ x: CW * 0.25, w: ow * 1.5, h: runnerH * 0.9, high: true });
    if (pattern === 4) openings.push({ x: CW * 0.62, w: runnerH * 1.9, h: runnerH * 2.3, exit: true });
    for (const o of openings) {
      const bottom = o.high ? floorY - runnerH * 1.5 : floorY, x0 = o.x - o.w / 2, r = o.w / 2;
      const arch = () => { g.beginPath(); g.moveTo(x0, bottom); g.lineTo(x0, bottom - o.h + r); g.arc(o.x, bottom - o.h + r, r, Math.PI, 0); g.lineTo(x0 + o.w, bottom); g.closePath(); };
      if (o.exit) {
        // The way out: open sky over a distant horizon.
        const top = bottom - o.h, sky = g.createLinearGradient(0, top, 0, bottom);
        sky.addColorStop(0, "#fff8e6"); sky.addColorStop(0.65, "#fbe7b8"); sky.addColorStop(1, "#e9cf92");
        g.save(); arch(); g.clip();
        g.fillStyle = sky; g.fillRect(x0, top, o.w, o.h);
        g.fillStyle = "rgba(196,170,112,0.7)";
        g.beginPath(); g.moveTo(x0, bottom - o.h * 0.22);
        for (let k = 0; k <= 8; k++) g.lineTo(x0 + k * o.w / 8, bottom - o.h * (0.2 + 0.07 * Math.sin(k * 1.7)));
        g.lineTo(x0 + o.w, bottom); g.lineTo(x0, bottom); g.fill();
        g.fillStyle = "rgba(150,140,80,0.8)"; g.fillRect(x0, bottom - o.h * 0.08, o.w, o.h * 0.08);
        g.restore();
      } else {
        g.save(); g.globalCompositeOperation = "destination-out"; arch(); g.fill(); g.restore();
      }
      // Voussoirs around the arch.
      g.strokeStyle = tint(rgb(stone), 0.55); g.lineWidth = 9 * u; arch(); g.stroke();
      g.strokeStyle = "rgba(255,230,190,0.08)"; g.lineWidth = 1.5 * u;
      g.beginPath(); g.arc(o.x, bottom - o.h + r, r + 4 * u, Math.PI, 0); g.stroke();
      for (let a = Math.PI; a <= TAU + 0.01; a += Math.PI / 7) {
        g.strokeStyle = "rgba(0,0,0,0.45)"; g.lineWidth = 1.2 * u;
        g.beginPath(); g.moveTo(o.x + Math.cos(a) * (r - 4 * u), bottom - o.h + r + Math.sin(a) * (r - 4 * u));
        g.lineTo(o.x + Math.cos(a) * (r + 5 * u), bottom - o.h + r + Math.sin(a) * (r + 5 * u)); g.stroke();
      }
      if (o.exit) L.lights.push({ x: o.x, y: bottom - o.h * 0.45, r: runnerH * 3.2, day: true, w: o.w, h: o.h, bottom });
    }
    L.openings = openings;

    // Ceiling lintel with hanging roots and moss.
    const lint = g.createLinearGradient(0, ceilingY - 18 * u, 0, ceilingY + 10 * u);
    lint.addColorStop(0, tint(rgb(stone), 0.4)); lint.addColorStop(1, tint(rgb(stone), 0.6));
    g.fillStyle = lint; g.fillRect(0, ceilingY - 18 * u, CW, 26 * u);
    g.fillStyle = "rgba(0,0,0,0.5)"; g.fillRect(0, ceilingY + 8 * u, CW, 3 * u);
    for (let k = 0; k < 9; k++) {
      const x = rnd() * CW, len = (10 + rnd() * 40) * u;
      g.strokeStyle = rnd() < 0.5 ? "rgba(70,95,40,0.7)" : "rgba(60,45,30,0.7)"; g.lineWidth = (1 + rnd() * 1.5) * u;
      g.beginPath(); g.moveTo(x, ceilingY + 8 * u); g.quadraticCurveTo(x + (rnd() - 0.5) * 10 * u, ceilingY + len / 2, x + (rnd() - 0.5) * 6 * u, ceilingY + len); g.stroke();
    }

    // Features: a ladder to a hatch, chains, a banner, a rune tablet, an alcove with a pot.
    const slots = [CW * 0.08, CW * 0.92];
    const features = ["ladder", "chains", "banner", "rune", "alcove", "ladder"];
    for (const sx of slots) {
      if (openings.some(o => Math.abs(o.x - sx) < o.w * 0.75)) continue;
      const f = features[Math.floor(rnd() * features.length)];
      if (f === "ladder") {
        g.fillStyle = "#050404"; g.beginPath(); g.ellipse(sx, ceilingY + 2 * u, 16 * u, 6 * u, 0, 0, TAU); g.fill();
        ladder(g, sx, ceilingY, floorY, 20 * u);
      } else if (f === "chains") {
        for (const dx of [-8, 8]) {
          g.strokeStyle = "#2f2c29"; g.lineWidth = 1.6 * u;
          const len = runnerH * (0.8 + rnd() * 0.6);
          for (let y = ceilingY + 8 * u; y < ceilingY + len; y += 5.5 * u) { g.beginPath(); g.ellipse(sx + dx * u, y, 1.8 * u, 3.2 * u, 0, 0, TAU); g.stroke(); }
          g.lineWidth = 2.2 * u; g.beginPath(); g.arc(sx + dx * u, ceilingY + len + 4 * u, 4 * u, 0, Math.PI); g.stroke();
        }
      } else if (f === "banner") {
        const by = ceilingY + 16 * u, bw = 34 * u, bh = runnerH * 0.95;
        g.fillStyle = "#2a2018"; g.fillRect(sx - bw / 2 - 4 * u, by, bw + 8 * u, 3 * u);
        g.fillStyle = rnd() < 0.5 ? "#5a1f1a" : "#1f2f4a";
        g.beginPath(); g.moveTo(sx - bw / 2, by + 3 * u); g.lineTo(sx + bw / 2, by + 3 * u);
        for (let k = 0; k <= 6; k++) g.lineTo(sx + bw / 2 - k * bw / 6, by + bh - (k % 2) * 10 * u - rnd() * 8 * u);
        g.closePath(); g.fill();
        g.strokeStyle = "rgba(220,180,90,0.45)"; g.lineWidth = 2 * u;
        g.beginPath(); g.moveTo(sx, by + 18 * u); g.lineTo(sx, by + 46 * u); g.moveTo(sx - 9 * u, by + 26 * u); g.lineTo(sx, by + 18 * u); g.lineTo(sx + 9 * u, by + 26 * u); g.stroke();
      } else if (f === "rune") {
        const ty = floorY - runnerH * 1.6, tw = 30 * u, th = 44 * u;
        g.fillStyle = tint(rgb(stone), 0.62); g.fillRect(sx - tw / 2, ty, tw, th);
        g.strokeStyle = "rgba(0,0,0,0.5)"; g.lineWidth = 1.6 * u; g.strokeRect(sx - tw / 2, ty, tw, th);
        g.strokeStyle = "rgba(140,200,190,0.35)"; g.lineWidth = 1.8 * u; g.beginPath();
        for (let k = 0; k < 3; k++) { const yy = ty + 9 * u + k * 12 * u; g.moveTo(sx - 8 * u, yy); g.lineTo(sx + (rnd() - 0.5) * 12 * u, yy + 8 * u); g.lineTo(sx + 8 * u, yy); }
        g.stroke();
      } else if (f === "alcove") {
        const ay = floorY - runnerH * 1.25, aw = 30 * u, ah = 40 * u;
        g.fillStyle = "#0b0908"; g.beginPath(); g.moveTo(sx - aw / 2, ay + ah); g.lineTo(sx - aw / 2, ay + aw / 2); g.arc(sx, ay + aw / 2, aw / 2, Math.PI, 0); g.lineTo(sx + aw / 2, ay + ah); g.fill();
        g.fillStyle = "#7a4e2e"; g.beginPath(); g.ellipse(sx, ay + ah - 9 * u, 8 * u, 9 * u, 0, 0, TAU); g.fill();
        g.fillStyle = "#5a3820"; g.fillRect(sx - 4 * u, ay + ah - 21 * u, 8 * u, 5 * u);
      }
    }

    // Boundary pillar on the left edge (the next chamber draws the one on its own left).
    const pw = 26 * u;
    const pg = g.createLinearGradient(0, 0, pw, 0);
    pg.addColorStop(0, tint(rgb(stone), 0.5)); pg.addColorStop(0.4, tint(rgb(stone), 0.95)); pg.addColorStop(1, tint(rgb(stone), 0.45));
    g.fillStyle = pg; g.fillRect(-pw / 2, ceilingY - 18 * u, pw, floorY - ceilingY + 18 * u);
    for (let y = ceilingY; y < floorY; y += 24 * u) { g.fillStyle = "rgba(0,0,0,0.35)"; g.fillRect(-pw / 2, y, pw, 1.5 * u); }
    g.fillStyle = pg; g.fillRect(CW - pw / 2, ceilingY - 18 * u, pw, floorY - ceilingY + 18 * u);

    // Floor: big slabs with a lit lip, rubble.
    const fg = g.createLinearGradient(0, floorY, 0, H);
    fg.addColorStop(0, tint(rgb(stone), 0.75)); fg.addColorStop(0.12, tint(rgb(stone), 0.45)); fg.addColorStop(1, "#0a0908");
    g.fillStyle = fg; g.fillRect(0, floorY, CW, H - floorY);
    g.fillStyle = "rgba(255,225,180,0.16)"; g.fillRect(0, floorY, CW, 1.6 * u);
    for (let x = rnd() * 60 * u; x < CW; x += (50 + rnd() * 40) * u) { g.fillStyle = "rgba(0,0,0,0.4)"; g.fillRect(x, floorY, 1.4 * u, 14 * u); }
    for (let k = 0; k < 14; k++) {
      const x = rnd() * CW, y = floorY + (rnd() * 0.6 + 0.05) * 10 * u;
      g.fillStyle = tint(rgb(stone), 0.5 + rnd() * 0.4);
      g.beginPath(); g.ellipse(x, y, (1.5 + rnd() * 3) * u, (1 + rnd() * 1.5) * u, 0, 0, TAU); g.fill();
    }

    // Torch brackets (flames are drawn live).
    const ty = floorY - runnerH * (1.3 + rnd() * 0.25);
    for (const tx of [CW * 0.34, CW * 0.66]) {
      if (openings.some(o => Math.abs(o.x - tx) < o.w * 0.6 + 10 * u)) continue;
      g.fillStyle = "#1e1a17"; g.fillRect(tx - 1.5 * u, ty, 3 * u, 16 * u);
      g.fillRect(tx - 5 * u, ty + 14 * u, 10 * u, 3 * u);
      g.fillStyle = "#4a3320"; g.beginPath(); g.moveTo(tx - 4 * u, ty - 2 * u); g.lineTo(tx + 4 * u, ty - 2 * u); g.lineTo(tx + 2 * u, ty + 10 * u); g.lineTo(tx - 2 * u, ty + 10 * u); g.fill();
      // Soot above the torch.
      const sg = g.createRadialGradient(tx, ty - 26 * u, 0, tx, ty - 26 * u, 22 * u);
      sg.addColorStop(0, "rgba(0,0,0,0.4)"); sg.addColorStop(1, "rgba(0,0,0,0)");
      g.fillStyle = sg; g.fillRect(tx - 22 * u, ty - 48 * u, 44 * u, 44 * u);
      L.torches.push({ x: tx, y: ty - 4 * u, seed: rnd() * 100, out: !L.exit && i > 0 && rnd() < 0.12 });
    }
    chambers.set(i, L);
    return L;
  }

  // ---------- particles ----------
  function addDust(x, y, n, spread, up = 0, color = "190,170,140") {
    for (let k = 0; k < n && dust.length < 260; k++) {
      dust.push({ x: x + (Math.random() - 0.5) * spread, y, vx: (Math.random() - 0.5) * 60 * u, vy: -up * Math.random() * u + Math.random() * 20 * u,
                  life: 1, decay: 0.3 + Math.random() * 0.6, size: (0.8 + Math.random() * 2.6) * u, color, g: 130 * u });
    }
  }
  function puff(x, y, n, r) {
    for (let k = 0; k < n && dust.length < 260; k++) {
      const a = Math.random() * TAU, s = (30 + Math.random() * 120) * u;
      dust.push({ x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s * 0.5 - 20 * u, life: 1, decay: 0.45 + Math.random() * 0.5,
                  size: (3 + Math.random() * r) * u, color: "150,135,115", g: -10 * u, cloud: true });
    }
  }
  for (let k = 0; k < (reduced ? 14 : 36); k++) motes.push({ x: Math.random(), y: Math.random(), s: 0.4 + Math.random(), p: Math.random() * TAU });

  // ---------- geometry helpers ----------
  const cx = () => W / 2;
  // `half` is the distance from the centre to the spike tips.
  const gMin = () => 13 * u;
  const gMax = () => Math.min(W / 2 - 10, runnerH * 4);
  const offscreen = () => W / 2 + 24;
  const halfFor = frac => gMin() + (gMax() - gMin()) * clamp(frac, 0, 1);

  function moveWalls(mode, to, dur) {
    st.walls = mode; st.halfFrom = st.half; st.halfTo = to; st.wallT = 0; st.wallDur = dur;
  }
  function after(sec, fn) { timers.push({ at: st.t + sec, fn }); }
  const wait = sec => new Promise(r => after(sec, r));

  // ---------- update ----------
  function update(dt) {
    st.t += dt;
    for (let k = timers.length - 1; k >= 0; k--) if (st.t >= timers[k].at) { const f = timers[k].fn; timers.splice(k, 1); f(); }

    // Camera pan between chambers.
    const prevC = st.c;
    if (st.panT < 1) {
      st.panT = Math.min(1, st.panT + dt / st.panDur);
      const e = reduced ? (st.panT < 0.5 ? 0 : 1) : easeInOut(st.panT);
      st.c = lerp(st.cFrom, st.cTo, e);
    }
    st.speed = dt > 0 ? ((st.c - prevC) * CW / dt) / u : 0;
    st.lead = lerp(st.lead, st.panT < 1 ? 0.06 : 0, Math.min(1, dt * 4));

    // Walls.
    if (st.walls === "timer") {
      st.half = lerp(st.half, halfFor(st.frac), Math.min(1, dt * 14));
    } else if (st.walls !== "hidden" && st.walls !== "shut") {
      st.wallT = Math.min(1, st.wallT + dt / st.wallDur);
      const e = st.walls === "slam" ? easeIn(st.wallT) : st.walls === "retreat" ? easeIn(st.wallT) : easeOut(st.wallT);
      st.half = lerp(st.halfFrom, st.halfTo, e);
      if (st.wallT >= 1) {
        if (st.walls === "enter") st.walls = "timer";
        else if (st.walls === "retreat") st.walls = "hidden";
        else if (st.walls === "slam") st.walls = "shut";
      }
    }
    if (st.walls === "hidden") st.half = offscreen();

    // Pressure: how close the walls are, from 0 (open) to 1 (touching).
    const press = st.walls === "timer" || st.walls === "hold" ? 1 - clamp((st.half - gMin()) / (gMax() - gMin()), 0, 1) : 0;
    const urgentTarget = st.walls === "timer" && st.remaining < 3000 ? 1 : 0;
    st.urgent = lerp(st.urgent, urgentTarget, Math.min(1, dt * 5));
    if (runner.state === "panic") runner.setPanic(st.late ? Math.max(0.45, press) : press, st.late);

    // Screen shake: grows as the walls close, plus impulses from slams. None for reduced motion.
    st.impulse = Math.max(0, st.impulse - dt * 18);
    st.shake = reduced ? 0 : press * press * (st.late ? 4.5 : 3) + st.urgent * 2 + st.impulse;

    // Ceiling dust falls faster as the walls grind closer.
    const rate = (press * press * (st.late ? 60 : 40) + (st.walls === "timer" ? 3 : 0.6)) * (reduced ? 0.3 : 1);
    if (Math.random() < rate * dt) addDust(cx() + (Math.random() - 0.5) * st.half * 2, ceilingY + 12 * u, 1 + (Math.random() < 0.15 ? 6 : 0), 14 * u);

    for (let k = dust.length - 1; k >= 0; k--) {
      const p = dust[k];
      p.vy += p.g * dt; p.vx *= 1 - dt * (p.cloud ? 2.5 : 0.5); p.vy *= p.cloud ? 1 - dt * 2 : 1;
      p.x += p.vx * dt; p.y += p.vy * dt; p.life -= p.decay * dt;
      if (!p.cloud && p.y > floorY) { p.y = floorY; p.vy = 0; p.vx *= 0.5; }
      if (p.life <= 0) dust.splice(k, 1);
    }
    for (let k = debris.length - 1; k >= 0; k--) {
      const d = debris[k];
      d.t += dt; d.vy = Math.min(d.vy + 60 * u * dt, 26 * u);
      d.x += (d.vx + Math.sin(d.t * 5) * 18 * u) * dt; d.y += d.vy * dt; d.rot = Math.sin(d.t * 4) * 0.7;
      if (d.y > floorY - 2 * u) { d.y = floorY - 2 * u; d.vx = 0; d.vy = 0; }
    }

    // Gate (start screen): falls under gravity, bounces once.
    if (st.gateDropping) {
      st.gateV += 9 * dt;                  // in gate-heights per second squared: about half a second to fall
      st.gate += st.gateV * dt;
      if (st.gate >= 1) {
        st.gate = 1;
        if (!st.gateDone) {
          st.gateDone = true; st.gateV = -st.gateV * 0.18; st.impulse = reduced ? 0 : 12;
          const g0 = chamberScreenX(0) + CW * 0.12;
          puff(g0, floorY - 4 * u, reduced ? 8 : 28, 10); addDust(g0, ceilingY + 10 * u, 18, CW * 0.3);
          onEvent("gate");
        } else { st.gateDropping = false; }
      }
    }

    st.fade = lerp(st.fade, st.fadeTo, Math.min(1, dt * st.fadeSpeed));
    st.glintT += dt;
    runner.update(dt, st.speed);
  }

  const chamberScreenX = i => cx() + (i - st.c) * CW;

  // ---------- draw ----------
  function tiled(L, factor, y = 0) {
    if (!L) return;
    const shift = ((st.c * CW * factor) % L.w + L.w) % L.w;
    for (let x = -shift; x < W; x += L.w) ctx.drawImage(L.c, x, y, L.w, L.h);
  }

  function flame(x, y, seed, scale, intensity) {
    const fl = st.late ? 2.1 : 1;
    const t = st.t * fl;
    const n = 0.75 + 0.15 * Math.sin(t * 9 + seed) + 0.1 * Math.sin(t * 23 + seed * 3);
    const k = reduced ? 0.9 + 0.1 * Math.sin(t * 3 + seed) : n;
    const h = 15 * u * scale * k, w = 6 * u * scale;
    const sway = Math.sin(t * 6 + seed) * 2 * u * (reduced ? 0.2 : 1);
    const layers = [["rgba(255,90,30,0.85)", 1], ["rgba(255,170,50,0.95)", 0.72], ["rgba(255,240,190,1)", 0.4]];
    for (const [c, s] of layers) {
      ctx.fillStyle = c; ctx.beginPath();
      ctx.moveTo(x - w * s, y);
      ctx.quadraticCurveTo(x - w * s, y - h * s * 0.6, x + sway * s, y - h * s);
      ctx.quadraticCurveTo(x + w * s, y - h * s * 0.6, x + w * s, y);
      ctx.quadraticCurveTo(x, y + w * s * 0.6, x - w * s, y); ctx.fill();
    }
    return k * intensity;
  }

  function drawWalls() {
    const L = wallSprite; if (!L || st.walls === "hidden") return;
    const half = st.half, top = L.top;
    const tremble = reduced ? 0 : Math.sin(st.t * 40) * 0.6 * st.shake / 3;
    ctx.drawImage(L.c, cx() - half - L.spike - L.slab + tremble, top, L.w, L.h);
    ctx.save(); ctx.translate(cx() + half + L.spike - tremble, top); ctx.scale(-1, 1);
    ctx.drawImage(L.c, -L.slab, 0, L.w, L.h); ctx.restore();
    // A glint runs down the spike tips every couple of seconds.
    const cycle = 2.4, p = (st.glintT % cycle) / 1.2;
    if (p <= 1) {
      const gy = lerp(ceilingY, floorY, p);
      ctx.save(); ctx.globalCompositeOperation = "lighter";
      for (const y0 of L.spikes) {
        const y = y0 + top, d = Math.abs(y - gy) / (40 * u);
        if (d > 1) continue;
        const a = (1 - d) * 0.75;
        for (const side of [-1, 1]) {
          const tipX = cx() + side * half, baseX = tipX + side * L.spike;
          // A highlight along the spike's upper edge, and a small four-point sparkle at the tip.
          ctx.strokeStyle = `rgba(255,245,225,${a * 0.6})`; ctx.lineWidth = 0.9 * u;
          ctx.beginPath(); ctx.moveTo(lerp(baseX, tipX, 0.3), y - 7 * u); ctx.lineTo(tipX, y - 0.6 * u); ctx.stroke();
          if (d < 0.3) {
            const r = 5 * u * (1 - d / 0.3);
            ctx.strokeStyle = `rgba(255,250,235,${a})`; ctx.lineWidth = 0.8 * u;
            ctx.beginPath(); ctx.moveTo(tipX - r, y); ctx.lineTo(tipX + r, y); ctx.moveTo(tipX, y - r); ctx.lineTo(tipX, y + r); ctx.stroke();
          }
        }
      }
      ctx.restore();
    }
  }

  function draw() {
    if (!ready) return;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.fillStyle = "#050404"; ctx.fillRect(0, 0, W, H);
    const sx = st.shake ? (Math.sin(st.t * 61) + Math.sin(st.t * 37) * 0.6) * st.shake * 0.6 : 0;
    const sy = st.shake ? (Math.sin(st.t * 53 + 1) + Math.sin(st.t * 29) * 0.6) * st.shake * 0.6 : 0;
    ctx.save(); ctx.translate(sx, sy);

    // The deeper maze only shows through the openings, so only paint it there.
    const first = Math.floor(st.c - W / 2 / CW - 0.5), last = Math.ceil(st.c + W / 2 / CW + 0.5);
    ctx.save(); ctx.beginPath();
    let holes = 0;
    for (let i = Math.max(0, first); i <= Math.min(20, last); i++) {
      const L = chamber(i), x0 = chamberScreenX(i);
      for (const o of L.openings) {
        if (o.exit) continue;
        const bottom = o.high ? floorY - runnerH * 1.5 : floorY;
        if (x0 + o.x + o.w < 0 || x0 + o.x - o.w > W) continue;
        ctx.rect(x0 + o.x - o.w / 2 - 2, bottom - o.h - 2, o.w + 4, o.h + 4); holes++;
      }
    }
    if (holes) {
      ctx.clip();
      tiled(farTile, 0.3);
      if (fogTile) { ctx.globalAlpha = 0.5; tiled(fogTile, 0.45, floorY - fogTile.h * 0.85); ctx.globalAlpha = 1; }
      tiled(midTile, 0.6);
    }
    ctx.restore();

    // Corridor chambers in view.
    const lights = [];
    for (let i = Math.max(0, first); i <= Math.min(20, last); i++) {
      const L = chamber(i), x0 = chamberScreenX(i);
      if (x0 > W || x0 + CW < 0) continue;
      ctx.drawImage(L.c, x0, 0, L.w, L.h);
      for (const tc of L.torches) {
        if (tc.out) {
          ctx.fillStyle = "rgba(90,80,70,0.35)";
          ctx.beginPath(); ctx.arc(x0 + tc.x + Math.sin(st.t * 2 + tc.seed) * 3 * u, tc.y - 10 * u - (st.t * 8 % 14) * u, 3 * u, 0, TAU); ctx.fill();
          continue;
        }
        const k = flame(x0 + tc.x, tc.y, tc.seed, 1, 1);
        lights.push({ x: x0 + tc.x, y: tc.y - 6 * u, r: runnerH * 2.1 * (0.92 + k * 0.1), k });
      }
      for (const lt of L.lights) lights.push({ ...lt, x: x0 + lt.x, r: lt.r * (0.6 + st.escapeLight * 0.8), k: 1 });
      // The gate in the first chamber.
      if (i === 0) drawGate(x0 + CW * 0.12);
    }

    // Runner.
    const rx = cx() + st.lead * W;
    if (!(st.walls === "shut" && st.silhouette >= 1 && st.fade > 0.97)) runner.draw(ctx, rx, floorY, u, st.silhouette);

    // Light map: darkness with holes cut out by every light, at quarter resolution.
    if (lctx) {
      const s = light.width / W;
      lctx.setTransform(1, 0, 0, 1, 0, 0);
      lctx.globalCompositeOperation = "source-over";
      lctx.fillStyle = `rgba(3,2,2,${st.late ? 0.74 : 0.66})`; lctx.fillRect(0, 0, light.width, light.height);
      lctx.globalCompositeOperation = "destination-out";
      const all = lights.concat([{ x: rx, y: floorY - runnerH * 0.6, r: runnerH * 1.5, k: 0.55 }]);
      for (const l of all) {
        const g = lctx.createRadialGradient(l.x * s, l.y * s, 0, l.x * s, l.y * s, l.r * s);
        g.addColorStop(0, `rgba(0,0,0,${0.95 * Math.min(1, l.k)})`); g.addColorStop(0.5, `rgba(0,0,0,${0.5 * Math.min(1, l.k)})`); g.addColorStop(1, "rgba(0,0,0,0)");
        lctx.fillStyle = g; lctx.fillRect((l.x - l.r) * s, (l.y - l.r) * s, l.r * 2 * s, l.r * 2 * s);
      }
      ctx.drawImage(light, 0, 0, W, H);
    }
    // Warm glow on top.
    ctx.save(); ctx.globalCompositeOperation = "lighter";
    for (const l of lights) {
      const r = l.day ? l.r : runnerH * 0.9;
      const g = ctx.createRadialGradient(l.x, l.y, 0, l.x, l.y, r);
      if (l.day) { g.addColorStop(0, `rgba(255,240,200,${0.35 + st.escapeLight * 0.5})`); g.addColorStop(1, "rgba(255,220,160,0)"); }
      else { g.addColorStop(0, `rgba(255,150,60,${0.16 * l.k})`); g.addColorStop(1, "rgba(255,120,40,0)"); }
      ctx.fillStyle = g; ctx.fillRect(l.x - r, l.y - r, r * 2, r * 2);
    }
    // Shafts of daylight from the way out.
    for (const l of lights) {
      if (!l.day) continue;
      const a = 0.05 + st.escapeLight * 0.12;
      for (let k = 0; k < 5; k++) {
        const sw = Math.sin(st.t * 0.4 + k * 1.7) * 0.05;
        const ang = Math.PI * (0.62 + k * 0.07 + sw), len = runnerH * 4;
        const ox = l.x + (k - 2) * l.w * 0.12, oy = l.bottom - l.h * 0.7;
        const gr = ctx.createLinearGradient(ox, oy, ox + Math.cos(ang) * len, oy + Math.sin(ang) * len);
        gr.addColorStop(0, `rgba(255,236,190,${a})`); gr.addColorStop(1, "rgba(255,236,190,0)");
        ctx.fillStyle = gr; ctx.beginPath(); ctx.moveTo(ox - 8 * u, oy); ctx.lineTo(ox + 8 * u, oy);
        ctx.lineTo(ox + Math.cos(ang + 0.08) * len, oy + Math.sin(ang + 0.08) * len); ctx.lineTo(ox + Math.cos(ang - 0.08) * len, oy + Math.sin(ang - 0.08) * len); ctx.fill();
      }
    }
    // Dust motes drifting in the torchlight.
    for (const m of motes) {
      const x = ((m.x * W + st.t * 6 * m.s - st.c * CW * 0.8) % W + W) % W;
      const y = ceilingY + (floorY - ceilingY) * ((m.y + Math.sin(st.t * 0.3 * m.s + m.p) * 0.04 + 1) % 1);
      ctx.fillStyle = `rgba(255,210,150,${0.12 + 0.1 * Math.sin(st.t * 1.3 + m.p)})`;
      ctx.fillRect(x, y, 1.6 * m.s, 1.6 * m.s);
    }
    ctx.restore();

    // Low fog in front of the runner's feet.
    if (fogTile) { ctx.globalAlpha = 0.55; tiled(fogTile, 0.8 + 0.02, floorY - fogTile.h * 0.62); ctx.globalAlpha = 1; }

    drawWalls();

    // Foreground pillars sweep past during the pan.
    for (let k = Math.floor(st.c) - 1; k <= Math.ceil(st.c) + 1; k++) {
      const x = cx() + (k - st.c) * CW * 1.4;
      if (x < -60 * u || x > W + 60 * u) continue;
      const pw = 46 * u;
      ctx.fillStyle = "#070605"; ctx.fillRect(x - pw / 2, -10, pw, H + 20);
      ctx.fillStyle = "rgba(255,170,90,0.08)"; ctx.fillRect(x + pw / 2 - 3 * u, -10, 3 * u, H + 20);
    }

    // Falling dust and the torn scarf.
    for (const p of dust) {
      ctx.fillStyle = `rgba(${p.color},${clamp(p.life, 0, 1) * (p.cloud ? 0.5 : 0.8)})`;
      if (p.cloud) { ctx.beginPath(); ctx.arc(p.x, p.y, p.size * (1.6 - p.life * 0.6), 0, TAU); ctx.fill(); }
      else ctx.fillRect(p.x, p.y, p.size, p.size);
    }
    for (const d of debris) {
      ctx.save(); ctx.translate(d.x, d.y); ctx.rotate(d.rot);
      ctx.strokeStyle = "#c63b2b"; ctx.lineWidth = 3 * u; ctx.lineCap = "round";
      ctx.beginPath(); d.pts.forEach((p, k) => k ? ctx.lineTo(p.x * u, p.y * u) : ctx.moveTo(p.x * u, p.y * u)); ctx.stroke();
      ctx.restore();
    }
    ctx.restore();

    // Grading: red cast from chamber 11, vignette, red pulse in the last 3 seconds (1 Hz, never a flash).
    const vig = st.late ? lateVignette : vignette;
    if (vig) ctx.drawImage(vig.c, 0, 0, W, H);
    if (st.urgent > 0.01 && redVignette) {
      ctx.globalAlpha = st.urgent * (0.55 + (reduced ? 0 : 0.25 * Math.sin(st.t * TAU)));
      ctx.drawImage(redVignette.c, 0, 0, W, H); ctx.globalAlpha = 1;
    }
    if (st.fade > 0.003) {
      ctx.fillStyle = `rgba(${st.fadeColor},${st.fade})`; ctx.fillRect(0, 0, W, H);
    }
  }

  function drawGate(x) {
    // A portcullis that drops behind the runner on the start screen.
    const h = floorY - ceilingY, top = ceilingY - h + h * st.gate, bars = 4, gap = 15 * u, w = bars * gap;
    ctx.save();
    ctx.beginPath(); ctx.rect(x - w, ceilingY + 6 * u, w * 2, floorY - ceilingY - 6 * u + 8 * u); ctx.clip();
    for (let y = top + 16 * u; y < top + h - 4 * u; y += 26 * u) {
      ctx.fillStyle = "#2e2925"; ctx.fillRect(x - w / 2 - 6 * u, y, w + 12 * u, 5 * u);
      ctx.fillStyle = "rgba(255,200,140,0.25)"; ctx.fillRect(x - w / 2 - 6 * u, y, w + 12 * u, 1.2 * u);
    }
    for (let k = 0; k <= bars; k++) {
      const bx = x - w / 2 + k * gap;
      ctx.fillStyle = "#3b3530"; ctx.fillRect(bx - 2.6 * u, top, 5.2 * u, h);
      ctx.fillStyle = "rgba(255,210,160,0.28)"; ctx.fillRect(bx - 2.6 * u, top, 1.3 * u, h);
      ctx.fillStyle = "#5a5049"; ctx.beginPath(); ctx.moveTo(bx - 3.5 * u, top + h - 2 * u); ctx.lineTo(bx, top + h + 8 * u); ctx.lineTo(bx + 3.5 * u, top + h - 2 * u); ctx.fill();
    }
    ctx.restore();
  }

  // ---------- sequences ----------
  return {
    runner,
    set onEvent(fn) { onEvent = fn; runner.onStep = s => fn("step", s); },
    resize, setStage,
    get ready() { return ready; },
    /** Build every cache up front so START isn't enabled until the first frame is cheap. */
    async prepare() {
      resize();
      for (let i = 0; i < 3; i++) { chamber(i); await new Promise(r => setTimeout(r, 0)); }
    },
    /** Put the camera in the chamber for this round (1-20; 21 is the way out). */
    jumpTo(round) {
      st.round = round; st.late = round >= 11 && round <= 20;
      st.c = st.cFrom = st.cTo = round - 0.5; st.panT = 1;
    },
    /** Drop to 1x rendering when frames run long (called by the main loop). */
    degrade() {
      if (maxDpr <= 1) return false;
      maxDpr = 1; resize(); return true;
    },
    setRound(round) { st.round = round; st.late = round >= 11 && round <= 20; },
    update, draw,

    intro({ slam = true } = {}) {
      st.walls = "hidden"; st.fadeTo = 0; st.fade = 0; st.silhouette = 0; st.escapeLight = 0;
      runner.reset(); runner.setState("idle");
      if (slam) { st.gate = 0; st.gateV = 0; st.gateDone = false; after(0.5, () => { st.gateDropping = true; }); }
      else { st.gate = 1; st.gateDone = true; }
    },
    countdown() { runner.setState("ready"); },

    /** A question has been served: walls slide in from the edges, the runner braces. */
    question(frac, remainingMs) {
      st.frac = frac; st.remaining = remainingMs;
      if (st.walls === "hidden") st.half = offscreen();
      moveWalls("enter", halfFor(frac), reduced ? 0.01 : 0.35);
      runner.setState("panic", { panic: 0 });
      st.glintT = 0;
      const next = st.round;                     // chamber index of the next round
      setTimeout(() => { chamber(next); chamber(next + 1); }, 250);
    },
    /** Called every frame while the clock runs: frac is time left / time limit. */
    setTimer(frac, remainingMs) {
      st.frac = frac; st.remaining = remainingMs;
      if (st.walls === "enter") st.halfTo = halfFor(frac);
    },
    /** Wrong guess: a small jolt in the walls. They don't move closer; only the clock does that. */
    jolt() { st.impulse = reduced ? 0 : 4; },
    /** Answer sent: the walls keep grinding while we wait for the server. */
    hold() { /* walls continue in "timer" mode; nothing to change */ },

    /** Right answer: a beat, the walls grind back, the runner sprints to the next chamber. */
    async correct(nextRound) {
      st.walls = "hold"; st.halfFrom = st.half;
      moveWalls("hold", st.half + 10 * u, 0.15);
      st.impulse = reduced ? 0 : 3;
      await wait(0.4);
      onEvent("retreat");
      moveWalls("retreat", offscreen(), reduced ? 0.01 : 0.45);
      runner.setState("sprint");
      st.cFrom = st.c; st.cTo = nextRound - 0.5; st.panT = 0; st.panDur = reduced ? 0.6 : 0.95;
      await wait(st.panDur);
      st.round = nextRound; st.late = nextRound >= 11 && nextRound <= 20;
      runner.setState("idle");
      await wait(0.12);
    },

    /** Wrong or out of time: slam, dust, a torn bit of scarf, the runner fades to a silhouette, black. */
    async crush() {
      moveWalls("slam", gMin() * 0.4, reduced ? 0.01 : 0.13);
      await wait(reduced ? 0.02 : 0.13);
      onEvent("slam");
      st.impulse = reduced ? 0 : 16;
      runner.setState("crushed");
      const rx = cx() + st.lead * W;
      puff(rx, floorY - runnerH * 0.5, reduced ? 10 : 46, 12);
      addDust(rx, ceilingY + 10 * u, reduced ? 10 : 40, runnerH);
      const piece = runner.tearScarf();
      debris.push({ x: rx - 2 * u, y: floorY - runnerH * 0.82, vx: -14 * u, vy: -30 * u, t: 0, rot: 0, pts: piece.map(p => ({ x: p.x - piece[0].x, y: p.y - piece[0].y })) });
      const start = st.t;
      await new Promise(r => {
        const tick = () => { st.silhouette = clamp((st.t - start) / 0.5, 0, 1); if (st.silhouette < 1) after(0.016, tick); else r(); };
        tick();
      });
      await wait(0.6);
      st.fadeColor = [0, 0, 0]; st.fadeTo = 0.88; st.fadeSpeed = 1.6;
      await wait(1.1);
    },

    /** All twenty: the last walls retreat, the runner sprints into daylight and throws their arms up. */
    async escape() {
      moveWalls("retreat", offscreen(), reduced ? 0.01 : 0.5);
      runner.setState("sprint");
      st.cFrom = st.c; st.cTo = 20.62; st.panT = 0; st.panDur = reduced ? 0.8 : 1.5;
      st.late = false;
      await wait(st.panDur);
      runner.setState("escape");
      onEvent("daylight");
      const start = st.t;
      await new Promise(r => {
        const tick = () => { st.escapeLight = clamp((st.t - start) / 1.4, 0, 1); if (st.escapeLight < 1) after(0.016, tick); else r(); };
        tick();
      });
      st.fadeColor = [246, 232, 200]; st.fadeTo = 0.4; st.fadeSpeed = 1.2;
      await wait(0.9);
    },

    /** The final picture behind the results card when you come back after the run is over. */
    aftermath(status, round) {
      timers.length = 0; dust.length = 0;
      if (status === "escaped") {
        st.c = st.cFrom = st.cTo = 20.62; st.panT = 1; st.late = false; st.walls = "hidden";
        runner.setState("escape"); st.escapeLight = 1; st.fadeColor = [246, 232, 200]; st.fade = st.fadeTo = 0.4;
      } else {
        this.jumpTo(round); st.walls = "shut"; st.half = gMin() * 0.4; runner.setState("crushed");
        st.silhouette = 1; st.fadeColor = [0, 0, 0]; st.fade = st.fadeTo = 0.88;
      }
    },
    /** Lift the fade (used when leaving the results to practise). */
    clearFade() { st.fadeTo = 0; st.fadeSpeed = 3; st.silhouette = 0; st.walls = "hidden"; st.escapeLight = 0; runner.reset(); }
  };
}
