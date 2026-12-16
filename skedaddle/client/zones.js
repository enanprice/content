// The route: eight stretches the explorer flees through, two or three questions each, with the
// boulder behind them the whole way. Each zone paints its parallax layers once into tiles that
// repeat seamlessly; the scene scrolls them and adds the live parts (flames, water, vehicles).
import { mulberry32, hashString } from "../shared/rng.js";
import { festive, decorate } from "./festive.js";
import { TAU, lerp, rgb, mix, css, layer, wrap, grain, texture, blob, rock, leaf, frond, bush, tree, vine, cloud, ridge, vgrad, glow, grass } from "./paint.js";

/** mode: how the explorer moves. foot | swim | seat. vehicle: what they sit in. dark: lit by a light map. */
export const ZONES = [
  { id: "temple", name: "Temple", from: 1, to: 3, mode: "foot", dark: 0.48, speed: 150 },
  { id: "cavern", name: "Caves", from: 4, to: 5, mode: "foot", dark: 0.42, speed: 150 },
  { id: "jungle", name: "Jungle", from: 6, to: 7, mode: "foot", speed: 160 },
  { id: "river", name: "River", from: 8, to: 9, mode: "swim", speed: 90 },
  { id: "jeep", name: "Jeep", from: 10, to: 12, mode: "seat", vehicle: "jeep", speed: 330 },
  { id: "gorge", name: "Rope bridge", from: 13, to: 14, mode: "foot", speed: 160 },
  { id: "mine", name: "Mine", from: 15, to: 17, mode: "seat", vehicle: "cart", dark: 0.5, speed: 280 },
  { id: "airstrip", name: "Airstrip", from: 18, to: 20, mode: "seat", vehicle: "plane", speed: 260 }
];
export const zoneIndex = round => { const i = ZONES.findIndex(z => round >= z.from && round <= z.to); return i < 0 ? (round > 20 ? ZONES.length - 1 : 0) : i; };
export const zoneFor = round => ZONES[zoneIndex(round)];
/** How the screen wipes from one zone into the next. */
export const WIPES = {
  cavern: { color: [40, 34, 28], kind: "dust" },
  jungle: { color: [255, 246, 220], kind: "light" },
  river: { color: [200, 232, 236], kind: "splash" },
  jeep: { color: [52, 84, 36], kind: "leaves" },
  gorge: { color: [214, 182, 138], kind: "dust" },
  mine: { color: [6, 5, 4], kind: "dark" },
  airstrip: { color: [255, 226, 170], kind: "light" }
};

/**
 * Paint a zone. `o` = { W, H, TW, floorY, rh, u, scale }. Returns
 * { layers: [{ L, f }], fore: [{ L, f }], lights: [{ layer, x, y, kind }], ... } where f is the
 * parallax factor (1 moves with the ground) and lights are in the coordinates of their layer's tile.
 */
/**
 * Paint a zone a layer at a time: each next() paints one layer, and the last returns the art.
 * Lets the scene spread the work over several frames instead of freezing for one long one.
 */
export function* paintZoneSteps(id, o) {
  const rnd = mulberry32(hashString("zone:" + id + ":" + Math.round(o.rh)));
  const art = yield* PAINTERS[id]({ ...o, rnd, G: grain(rnd) });
  yield;
  detail(id, art, { ...o, rnd: mulberry32(hashString("detail:" + id)) });
  if (festive()) { yield; decorate(id, art, { ...o, rnd: mulberry32(hashString("festive:" + id)) }); }
  return art;
}

// Ground clutter laid over each zone's walking surface: pebbles with highlights, cracks, grass and
// ferns outdoors, bones and cobwebs underground. Same seed every time, so it never flickers.
const CLUTTER = {
  temple: { stone: "#8a7252", bones: true, webs: true, cracks: true },
  cavern: { stone: "#6d6a68", bones: true, webs: true, cracks: true, puddles: true },
  jungle: { stone: "#6a5a40", grass: ["#3f5e22", "#567a2c", "#2c4416", "#6d8f35"], ferns: true },
  jeep: { stone: "#9c8460", grass: ["#7d7a3a", "#5d6a2a", "#9a8a4a"], ruts: true },
  mine: { stone: "#5d5650", bones: true, cracks: true },
  airstrip: { stone: "#a88a5c", grass: ["#8a8a4a", "#6f7a34", "#a99a58"], ruts: true },
};
function detail(id, art, o) {
  const c = CLUTTER[id]; if (!c) return;
  const near = [...art.layers, ...(art.post || [])].find(l => l.f === 1); if (!near) return;
  const g = near.L.g, { TW, floorY, u, rnd } = o, stone = rgb(c.stone);
  // Cracks running across the floor.
  if (c.cracks) for (let k = 0; k < 14; k++) {
    let x = rnd() * TW, y = floorY + (2 + rnd() * 14) * u;
    g.strokeStyle = "rgba(0,0,0,0.35)"; g.lineWidth = 0.9 * u; g.beginPath(); g.moveTo(x, y);
    for (let s = 0; s < 5; s++) { x += (6 + rnd() * 10) * u; y += (rnd() - 0.5) * 5 * u; g.lineTo(x, y); }
    g.stroke();
  }
  // Wheel ruts for the jeep track and the airstrip.
  if (c.ruts) for (const dy of [5, 13]) {
    g.strokeStyle = "rgba(40,28,14,0.22)"; g.lineWidth = 2.2 * u; g.beginPath();
    for (let x = 0; x <= TW; x += 20 * u) { const y = floorY + dy * u + Math.sin(x * 0.01 + dy) * 1.2 * u; x ? g.lineTo(x, y) : g.moveTo(x, y); }
    g.stroke();
  }
  if (c.puddles) for (let k = 0; k < 4; k++) {
    const x = rnd() * TW, y = floorY + (8 + rnd() * 10) * u;
    g.fillStyle = "rgba(20,30,40,0.55)"; g.beginPath(); g.ellipse(x, y, (14 + rnd() * 18) * u, 2.2 * u, 0, 0, TAU); g.fill();
    g.fillStyle = "rgba(150,200,230,0.18)"; g.fillRect(x - 6 * u, y - 0.8 * u, 9 * u, 0.8 * u);
  }
  // Pebbles, small at the back of the path, bigger at the front.
  for (let k = 0; k < 70; k++) {
    const d = rnd(), x = rnd() * TW, y = floorY + (1 + d * 22) * u, r = (0.8 + d * 2.6 + rnd()) * u;
    wrap(TW, x, r, xx => { rock(g, xx, y, r, r * 0.62, stone, rnd, 0.75 + d * 0.3); });
  }
  if (c.grass) {
    for (let x = rnd() * 40 * u; x < TW; x += (30 + rnd() * 90) * u) grass(g, x, x + (8 + rnd() * 26) * u, floorY + 1 * u, (5 + rnd() * 9) * u, c.grass, rnd, 0.9, 0.25);
    if (c.ferns) for (let k = 0; k < 7; k++) {
      const x = rnd() * TW;
      wrap(TW, x, 30 * u, xx => frond(g, xx, floorY + 2 * u, (16 + rnd() * 14) * u, -Math.PI * (0.62 + rnd() * 0.2), 0.5, ["#2f4a18", "#3f6122"], rnd, 10, u * 0.8));
    }
  }
  // A skull or a scatter of bones now and then: earlier explorers who were slower.
  if (c.bones) for (let k = 0; k < 3; k++) {
    const x = TW * (0.15 + k * 0.31 + rnd() * 0.1), y = floorY + (4 + rnd() * 6) * u;
    g.fillStyle = "rgba(225,215,190,0.85)"; g.strokeStyle = "rgba(60,50,35,0.7)"; g.lineWidth = 0.8 * u;
    if (k === 1) {
      g.beginPath(); g.ellipse(x, y - 3 * u, 4.2 * u, 3.6 * u, 0, 0, TAU); g.fill(); g.stroke();
      g.fillRect(x - 2.4 * u, y - 0.4 * u, 4.8 * u, 2.2 * u);
      g.fillStyle = "rgba(30,22,14,0.85)"; g.beginPath(); g.arc(x - 1.6 * u, y - 3 * u, 1.1 * u, 0, TAU); g.arc(x + 1.6 * u, y - 3 * u, 1.1 * u, 0, TAU); g.fill();
    } else {
      for (let b = 0; b < 3; b++) {
        const a = (rnd() - 0.5) * 1.4, len = (6 + rnd() * 5) * u, bx = x + b * 4 * u, by = y + (rnd() - 0.5) * 3 * u;
        g.save(); g.translate(bx, by); g.rotate(a);
        g.fillStyle = "rgba(220,208,182,0.8)"; g.fillRect(-len / 2, -0.7 * u, len, 1.4 * u);
        g.beginPath(); g.arc(-len / 2, 0, 1.2 * u, 0, TAU); g.arc(len / 2, 0, 1.2 * u, 0, TAU); g.fill();
        g.restore();
      }
    }
  }
  // Cobwebs in the top corners of doorways and beams, on the wall behind.
  if (c.webs) {
    const wall = art.layers[Math.min(1, art.layers.length - 1)], w = wall.L.g, top = Math.max(8 * u, floorY - o.rh * 3);
    for (let k = 0; k < 4; k++) {
      const x = rnd() * TW, y = top + rnd() * o.rh * 0.6, r = (14 + rnd() * 16) * u, dir = rnd() < 0.5 ? 1 : -1;
      w.strokeStyle = "rgba(230,225,215,0.18)"; w.lineWidth = 0.6 * u;
      for (let s = 0; s < 5; s++) { const a = (s / 4) * Math.PI / 2; w.beginPath(); w.moveTo(x, y); w.lineTo(x + Math.cos(a) * r * dir, y + Math.sin(a) * r); w.stroke(); }
      for (let ring = 1; ring <= 3; ring++) {
        w.beginPath();
        for (let s = 0; s <= 4; s++) { const a = (s / 4) * Math.PI / 2, rr = r * ring / 3.4; const px = x + Math.cos(a) * rr * dir, py = y + Math.sin(a) * rr; s ? w.quadraticCurveTo(x + Math.cos(a - 0.2) * rr * 0.8 * dir, y + Math.sin(a - 0.2) * rr * 0.8, px, py) : w.moveTo(px, py); }
        w.stroke();
      }
    }
  }
}
/** Paint a zone in one go (when it's needed on screen right now). */
export function paintZone(id, o) {
  const steps = paintZoneSteps(id, o);
  for (;;) { const r = steps.next(); if (r.done) return r.value; }
}

const PAINTERS = {
  // ---------------------------------------------------------------- temple
  *temple(o) {
    const { H, TW, floorY, rh, u, rnd, G } = o, s = o.scale;
    const ceil = Math.min(floorY - rh * 3.1, H * 0.1);
    const stone = rgb("#7a6347"), dark = rgb("#2a2118");
    // Back: a deeper hall seen through doorways, almost black, with far torches.
    const back = layer(TW, H, s * 0.75), b = back.g;
    b.fillStyle = vgrad(b, 0, H, [[0, "#050403"], [0.6, "#0d0a07"], [1, "#050403"]]); b.fillRect(0, 0, TW, H);
    for (let x = 40; x < TW; x += 150 + rnd() * 80) {
      const w = 60 * u, top = floorY - rh * (1.6 + rnd() * 0.6);
      b.fillStyle = css(stone, 1, 0.16); b.fillRect(x, top, w, floorY - top);
      b.fillStyle = css(stone, 1, 0.1); b.fillRect(x - 8 * u, top - 8 * u, w + 16 * u, 10 * u);
      glow(b, x + w + 40 * u, floorY - rh * 1.2, 70 * u, "rgba(255,150,60,0.22)");
      b.fillStyle = "rgba(255,200,120,0.6)"; b.fillRect(x + w + 39 * u, floorY - rh * 1.2 - 2, 2, 3);
    }
    b.fillStyle = vgrad(b, floorY - rh * 0.6, floorY + 10, [[0, "rgba(60,50,40,0)"], [1, "rgba(60,50,40,0.5)"]]); b.fillRect(0, 0, TW, H);

    // Wall: carved sandstone blocks with a relief frieze, doorways cut through, torches.
    yield;
    const wall = layer(TW, H, s), g = wall.g;
    g.fillStyle = css(stone, 1, 0.3); g.fillRect(0, ceil, TW, floorY - ceil);
    const bh = 26 * u;
    for (let row = 0, y = ceil; y < floorY; row++, y += bh) {
      let x = -(row % 2) * 30 * u - rnd() * 20 * u;
      while (x < TW) {
        const bw = (48 + rnd() * 40) * u, v = 0.62 + rnd() * 0.3;
        const gr = g.createLinearGradient(0, y, 0, y + bh);
        gr.addColorStop(0, css(stone, 1, v * 1.12)); gr.addColorStop(1, css(stone, 1, v * 0.8));
        g.fillStyle = gr; g.fillRect(x + 1.5 * u, y + 1.5 * u, bw - 3 * u, bh - 3 * u);
        g.fillStyle = "rgba(255,230,180,0.1)"; g.fillRect(x + 1.5 * u, y + 1.5 * u, bw - 3 * u, 1.2 * u);
        g.fillStyle = "rgba(0,0,0,0.3)"; g.fillRect(x + 1.5 * u, y + bh - 3 * u, bw - 3 * u, 1.5 * u);
        if (rnd() < 0.18) { g.fillStyle = "rgba(0,0,0,0.18)"; blob(g, x + bw * rnd(), y + bh * 0.5, bw * 0.2, bh * 0.25, rnd); g.fill(); }
        x += bw;
      }
    }
    // Frieze: a carved band of spirals, steps and zigzags at shoulder height.
    const fy = floorY - rh * 1.95, fh = 30 * u;
    g.fillStyle = css(stone, 1, 0.82); g.fillRect(0, fy, TW, fh);
    g.fillStyle = "rgba(0,0,0,0.35)"; g.fillRect(0, fy + fh - 2 * u, TW, 2 * u);
    g.fillStyle = "rgba(255,230,180,0.14)"; g.fillRect(0, fy, TW, 1.5 * u);
    const motif = 46 * u;
    for (let x = 0; x < TW; x += motif) {
      const m = Math.floor(x / motif) % 3, cx = x + motif / 2, cy = fy + fh / 2;
      g.lineWidth = 2.2 * u; g.lineCap = "round";
      for (const [dy, col] of [[1 * u, "rgba(255,230,190,0.18)"], [0, "rgba(20,12,6,0.55)"]]) {
        g.strokeStyle = col; g.beginPath();
        if (m === 0) { for (let a = 0; a < TAU * 2.2; a += 0.2) { const r = a * 1.5 * u; const px = cx + Math.cos(a) * r, py = cy + dy + Math.sin(a) * r; a ? g.lineTo(px, py) : g.moveTo(px, py); } }
        else if (m === 1) { g.moveTo(x + 4 * u, cy + dy + 8 * u); for (let k = 0; k < 4; k++) { g.lineTo(x + (4 + k * 10) * u, cy + dy + (8 - k * 5) * u); g.lineTo(x + (14 + k * 10) * u, cy + dy + (8 - k * 5) * u); } }
        else { g.moveTo(x + 2 * u, cy + dy); for (let k = 0; k < 5; k++) g.lineTo(x + (2 + k * 9) * u, cy + dy + (k % 2 ? -8 : 8) * u); }
        g.stroke();
      }
    }
    texture(g, G, 0, ceil, TW, floorY - ceil, "overlay", 0.4);
    // Moss and water stains.
    for (let k = 0; k < 26; k++) {
      const x = rnd() * TW, y = lerp(ceil, floorY, rnd() < 0.5 ? rnd() * 0.2 : 0.75 + rnd() * 0.25);
      g.fillStyle = `rgba(${60 + rnd() * 30},${85 + rnd() * 30},${30 + rnd() * 15},${0.25 + rnd() * 0.3})`;
      blob(g, x, y, (8 + rnd() * 22) * u, (3 + rnd() * 6) * u, rnd); g.fill();
    }
    for (let k = 0; k < 10; k++) {
      const x = rnd() * TW, len = (40 + rnd() * 120) * u;
      g.fillStyle = vgrad(g, ceil, ceil + len, [[0, "rgba(10,8,5,0.4)"], [1, "rgba(10,8,5,0)"]]); g.fillRect(x, ceil, (4 + rnd() * 10) * u, len);
    }
    // Doorways into the dark hall behind (cut out so the back layer shows).
    const doors = [TW * 0.22, TW * 0.72];
    for (const dx of doors) {
      const w = rh * 0.85, h = rh * 1.45, x0 = dx - w / 2;
      g.save(); g.globalCompositeOperation = "destination-out"; g.fillStyle = "#000";
      g.beginPath(); g.moveTo(x0, floorY); g.lineTo(x0, floorY - h + w * 0.25); g.lineTo(dx, floorY - h - w * 0.1); g.lineTo(x0 + w, floorY - h + w * 0.25); g.lineTo(x0 + w, floorY); g.fill();
      g.restore();
      // Corbelled frame.
      g.strokeStyle = css(stone, 1, 0.45); g.lineWidth = 8 * u;
      g.beginPath(); g.moveTo(x0 - 4 * u, floorY); g.lineTo(x0 - 4 * u, floorY - h + w * 0.25); g.lineTo(dx, floorY - h - w * 0.1 - 5 * u); g.lineTo(x0 + w + 4 * u, floorY - h + w * 0.25); g.lineTo(x0 + w + 4 * u, floorY); g.stroke();
    }
    // Torch brackets between the doors.
    const lights = [];
    for (const tx of [TW * 0.47, TW * 0.97]) {
      const ty = floorY - rh * 1.35;
      g.fillStyle = "#1c150f"; g.fillRect(tx - 2 * u, ty, 4 * u, 18 * u); g.fillRect(tx - 6 * u, ty + 16 * u, 12 * u, 3 * u);
      g.fillStyle = "#4a3320"; g.beginPath(); g.moveTo(tx - 5 * u, ty - 2 * u); g.lineTo(tx + 5 * u, ty - 2 * u); g.lineTo(tx + 2.5 * u, ty + 11 * u); g.lineTo(tx - 2.5 * u, ty + 11 * u); g.fill();
      g.fillStyle = vgrad(g, ty - 60 * u, ty, [[0, "rgba(0,0,0,0)"], [1, "rgba(0,0,0,0.45)"]]); g.fillRect(tx - 14 * u, ty - 60 * u, 28 * u, 58 * u);
      lights.push({ layer: 1, x: tx, y: ty - 4 * u, kind: "torch" });
    }

    // Near: floor slabs, a lintel overhead, two carved pillars, rubble.
    yield;
    const near = layer(TW, H, s), n = near.g;
    n.fillStyle = vgrad(n, floorY, H, [[0, css(stone, 1, 0.75)], [0.05, css(stone, 1, 0.5)], [0.4, css(dark, 1, 0.6)], [1, "#060504"]]);
    n.fillRect(0, floorY, TW, H - floorY);
    for (let x = rnd() * 50 * u; x < TW; x += (70 + rnd() * 50) * u) {
      n.fillStyle = "rgba(0,0,0,0.45)"; n.fillRect(x, floorY, 1.5 * u, 22 * u);
      n.fillStyle = "rgba(255,230,180,0.08)"; n.fillRect(x + 1.5 * u, floorY, 1 * u, 22 * u);
    }
    n.fillStyle = "rgba(255,225,170,0.22)"; n.fillRect(0, floorY, TW, 1.5 * u);
    texture(n, G, 0, floorY, TW, H - floorY, "overlay", 0.35);
    for (let k = 0; k < 18; k++) rock(n, rnd() * TW, floorY + (1 + rnd() * 3) * u, (2 + rnd() * 5) * u, (1.5 + rnd() * 2.5) * u, stone, rnd, 0.8);
    // Lintel.
    const lt = ceil - 20 * u;
    n.fillStyle = "#070605"; n.fillRect(0, 0, TW, Math.max(0, lt));
    n.fillStyle = vgrad(n, lt, ceil + 14 * u, [[0, css(stone, 1, 0.35)], [0.7, css(stone, 1, 0.55)], [1, css(stone, 1, 0.25)]]); n.fillRect(0, lt, TW, ceil + 14 * u - lt);
    for (let k = 0; k < 16; k++) vine(n, rnd() * TW, ceil + 12 * u, (12 + rnd() * 60) * u, rnd, rnd() < 0.5 ? "rgba(70,60,40,0.85)" : "rgba(60,80,35,0.85)", "rgba(70,100,40,0.8)", 1.2 * u);
    for (const px of [TW * 0.05, TW * 0.55]) {
      const pw = 34 * u;
      const pg = n.createLinearGradient(px - pw / 2, 0, px + pw / 2, 0);
      pg.addColorStop(0, css(stone, 1, 0.45)); pg.addColorStop(0.35, css(stone, 1, 0.95)); pg.addColorStop(1, css(stone, 1, 0.35));
      n.fillStyle = pg; n.fillRect(px - pw / 2, ceil, pw, floorY - ceil);
      n.fillRect(px - pw * 0.7, ceil, pw * 1.4, 12 * u); n.fillRect(px - pw * 0.7, floorY - 12 * u, pw * 1.4, 12 * u);
      for (let y = ceil + 20 * u; y < floorY - 16 * u; y += 22 * u) { n.fillStyle = "rgba(0,0,0,0.3)"; n.fillRect(px - pw / 2, y, pw, 1.5 * u); }
      // A carved face on the pillar.
      const fy2 = floorY - rh * 1.7;
      n.fillStyle = "rgba(0,0,0,0.4)"; n.fillRect(px - 9 * u, fy2, 5 * u, 3 * u); n.fillRect(px + 4 * u, fy2, 5 * u, 3 * u); n.fillRect(px - 6 * u, fy2 + 12 * u, 12 * u, 3 * u);
      texture(n, G, px - pw * 0.7, ceil, pw * 1.4, floorY - ceil, "overlay", 0.35);
    }

    // Fore: dark pillar silhouettes and roots.
    yield;
    const fore = layer(TW, H, s * 0.75), f = fore.g;
    // Only overhead: a broken lintel and roots. Nothing in the foreground may hide the explorer.
    f.fillStyle = "#050403"; blob(f, TW * 0.35, Math.min(ceil, H * 0.1) - 10 * u, 120 * u, 34 * u, rnd, 9, 0.3); f.fill();
    for (let k = 0; k < 6; k++) vine(f, rnd() * TW, -5, (30 + rnd() * 70) * u, rnd, "#0b0906", "#0f0d08", 2.2 * u);
    return { layers: [{ L: back, f: 0.35 }, { L: wall, f: 0.72 }, { L: near, f: 1 }], fore: [{ L: fore, f: 1.45 }], lights, floor: floorY };
  },

  // ---------------------------------------------------------------- cavern
  *cavern(o) {
    const { H, TW, floorY, rh, u, rnd, G } = o, s = o.scale;
    const rockC = rgb("#4e4b52"), warm = rgb("#5d5048");
    const back = layer(TW, H, s * 0.75), b = back.g;
    b.fillStyle = vgrad(b, 0, H, [[0, "#04050a"], [0.55, "#0b0e16"], [1, "#040406"]]); b.fillRect(0, 0, TW, H);
    for (let k = 0; k < 9; k++) { b.fillStyle = css(rockC, 1, 0.18 + rnd() * 0.1); blob(b, rnd() * TW, floorY - rh * (0.5 + rnd() * 1.8), (60 + rnd() * 120) * u, (60 + rnd() * 140) * u, rnd, 12, 0.35); b.fill(); }
    glow(b, TW * 0.6, floorY - rh * 1.4, rh * 1.6, "rgba(60,110,140,0.12)");

    // Far: rock walls with glowing crystal clusters.
    yield;
    const far = layer(TW, H, s), g = far.g, lights = [];
    const yTop = ridge(g, TW, floorY - rh * 2.6, rh * 1.4, floorY + 4, css(rockC, 1, 0.42), rnd);
    for (let k = 0; k < 40; k++) { const x = rnd() * TW; g.fillStyle = css(rnd() < 0.5 ? rockC : warm, 0.6, 0.3 + rnd() * 0.35); blob(g, x, lerp(yTop(x), floorY, rnd()), (14 + rnd() * 40) * u, (8 + rnd() * 26) * u, rnd); g.fill(); }
    texture(g, G, 0, 0, TW, floorY, "overlay", 0.45);
    // Strata lines.
    for (let k = 0; k < 7; k++) {
      const y0 = floorY - rh * (0.3 + k * 0.32);
      g.strokeStyle = `rgba(0,0,0,${0.2 + rnd() * 0.15})`; g.lineWidth = 1.5 * u; g.beginPath();
      for (let x = 0; x <= TW; x += 12) { const y = y0 + Math.sin(x / TW * TAU * 3 + k) * 6 * u; if (y < yTop(x) + 6) { g.moveTo(x, y); continue; } g.lineTo(x, y); }
      g.stroke();
    }
    for (const cxf of [0.08, 0.3, 0.52, 0.7, 0.9]) {
      const cx = TW * cxf, cy = floorY - rh * (0.15 + rnd() * 1.2);
      for (let k = 0; k < 7; k++) {
        const a = -Math.PI / 2 + (rnd() - 0.5) * 1.6, len = (10 + rnd() * 22) * u, w = (2.5 + rnd() * 3) * u;
        const ex = cx + Math.cos(a) * len, ey = cy + Math.sin(a) * len, nx = -Math.sin(a) * w, ny = Math.cos(a) * w;
        g.fillStyle = `rgba(${120 + rnd() * 40},${210 + rnd() * 40},255,0.9)`;
        g.beginPath(); g.moveTo(cx + nx, cy + ny); g.lineTo(ex, ey); g.lineTo(cx - nx, cy - ny); g.fill();
        g.fillStyle = "rgba(255,255,255,0.6)"; g.beginPath(); g.moveTo(cx + nx * 0.3, cy + ny * 0.3); g.lineTo(ex, ey); g.lineTo(cx, cy); g.fill();
      }
      lights.push({ layer: 1, x: cx, y: cy - 10 * u, kind: "crystal" });
    }

    // Mid: stalagmites and stalactites.
    yield;
    const mid = layer(TW, H, s), m = mid.g;
    const top = Math.min(floorY - rh * 3.1, H * 0.1);
    m.fillStyle = "#07070a"; m.fillRect(0, 0, TW, Math.max(0, top + 20 * u));
    ridge(m, TW, top + 40 * u, 40 * u, -10, "#07070a", rnd);
    const cone = (x, base, len, w, up) => {
      const gr = m.createLinearGradient(x - w, 0, x + w, 0);
      gr.addColorStop(0, css(rockC, 1, 0.7)); gr.addColorStop(0.4, css(rockC, 1, 0.45)); gr.addColorStop(1, css(rockC, 1, 0.15));
      m.fillStyle = gr; m.beginPath(); m.moveTo(x - w, base);
      m.quadraticCurveTo(x - w * 0.3, base + (up ? -len * 0.6 : len * 0.6), x, base + (up ? -len : len));
      m.quadraticCurveTo(x + w * 0.3, base + (up ? -len * 0.6 : len * 0.6), x + w, base); m.fill();
      m.fillStyle = "rgba(180,220,255,0.12)"; m.fillRect(x - w * 0.55, up ? base - len * 0.6 : base, 1.5 * u, len * 0.6);
    };
    for (let k = 0; k < 12; k++) { const x = rnd() * TW; wrap(TW, x, 40 * u, xx => cone(xx, top + 30 * u, (40 + rnd() * 110) * u, (10 + rnd() * 18) * u, false)); }
    for (let k = 0; k < 7; k++) { const x = rnd() * TW; wrap(TW, x, 40 * u, xx => cone(xx, floorY + 2, (30 + rnd() * 80) * u, (12 + rnd() * 16) * u, true)); }
    // A column where they meet.
    const colX = TW * 0.38, cw = 26 * u;
    { const gr = m.createLinearGradient(colX - cw, 0, colX + cw, 0); gr.addColorStop(0, css(rockC, 1, 0.65)); gr.addColorStop(1, css(rockC, 1, 0.15)); m.fillStyle = gr; }
    m.beginPath(); m.moveTo(colX - cw * 1.6, floorY); m.quadraticCurveTo(colX - cw * 0.4, floorY - rh * 1.4, colX - cw * 1.4, top + 30 * u); m.lineTo(colX + cw * 1.4, top + 30 * u); m.quadraticCurveTo(colX + cw * 0.4, floorY - rh * 1.4, colX + cw * 1.6, floorY); m.fill();
    texture(m, G, 0, 0, TW, floorY, "overlay", 0.3);

    // Near: rough floor with puddles.
    yield;
    const near = layer(TW, H, s), n = near.g;
    n.fillStyle = vgrad(n, floorY - 4 * u, H, [[0, css(rockC, 1, 0.6)], [0.06, css(rockC, 1, 0.38)], [1, "#030304"]]);
    n.beginPath(); n.moveTo(0, H);
    for (let x = 0; x <= TW; x += 8) n.lineTo(x, floorY - 2 * u + Math.sin(x / TW * TAU * 9) * 1.5 * u);
    n.lineTo(TW, H); n.fill();
    for (let k = 0; k < 5; k++) {
      const x = rnd() * TW, w = (30 + rnd() * 60) * u;
      n.fillStyle = vgrad(n, floorY + 4 * u, floorY + 12 * u, [[0, "rgba(120,170,200,0.35)"], [1, "rgba(30,50,70,0.2)"]]);
      n.beginPath(); n.ellipse(x, floorY + 8 * u, w, 3.5 * u, 0, 0, TAU); n.fill();
    }
    for (let k = 0; k < 26; k++) rock(n, rnd() * TW, floorY + rnd() * 6 * u, (3 + rnd() * 10) * u, (2 + rnd() * 5) * u, rockC, rnd, 0.7);
    texture(n, G, 0, floorY, TW, H - floorY, "overlay", 0.35);

    yield;
    const fore = layer(TW, H, s * 0.75), f = fore.g;
    for (let k = 0; k < 3; k++) {
      const x = rnd() * TW, w = (24 + rnd() * 30) * u, len = (80 + rnd() * 160) * u;
      f.fillStyle = "#030304"; f.beginPath(); f.moveTo(x - w, -10); f.quadraticCurveTo(x - w * 0.2, len * 0.6, x, len); f.quadraticCurveTo(x + w * 0.2, len * 0.6, x + w, -10); f.fill();
    }
    f.fillStyle = "#030304"; blob(f, TW * 0.7, H + 20 * u, 160 * u, 70 * u, rnd); f.fill();
    return { layers: [{ L: back, f: 0.2 }, { L: far, f: 0.45 }, { L: mid, f: 0.75 }, { L: near, f: 1 }], fore: [{ L: fore, f: 1.5 }], lights, floor: floorY };
  },

  // ---------------------------------------------------------------- jungle
  *jungle(o) {
    const { H, TW, floorY, rh, u, rnd, G } = o, s = o.scale;
    const pal = ["#2f5a24", "#3f6e2b", "#4f7f33", "#284a1f", "#5d8c3a"].map(rgb);
    const bark = rgb("#5b4632");
    const back = layer(TW, H, s * 0.6), b = back.g;
    b.fillStyle = vgrad(b, 0, floorY, [[0, "#cfe0c4"], [0.45, "#e9e6c2"], [1, "#b8c9a0"]]); b.fillRect(0, 0, TW, H);
    glow(b, TW * 0.7, floorY - rh * 2.6, rh * 2.4, "rgba(255,250,215,0.85)");
    ridge(b, TW, floorY - rh * 1.6, rh * 0.9, H, "rgba(140,170,130,0.75)", rnd, [[5, 1], [13, 0.5], [31, 0.25]]);
    ridge(b, TW, floorY - rh * 1.0, rh * 0.7, H, "rgba(110,145,100,0.85)", rnd, [[7, 1], [17, 0.5], [41, 0.25]]);

    yield;
    const far = layer(TW, H, s * 0.8), g = far.g;
    const hazePal = pal.map(c => mix(c, [175, 200, 160], 0.55));
    for (let k = 0; k < 9; k++) {
      const x = (k + rnd() * 0.6) * TW / 9, h = rh * (2.3 + rnd() * 1.4);
      wrap(TW, x, rh, xx => tree(g, xx, floorY - rh * 0.1, h, (10 + rnd() * 8) * u, mix(bark, [170, 190, 160], 0.5), hazePal, rnd, { light: 1.05 }));
    }
    g.fillStyle = vgrad(g, floorY - rh * 2, floorY, [[0, "rgba(215,225,195,0)"], [1, "rgba(215,225,195,0.55)"]]); g.fillRect(0, 0, TW, floorY);

    yield;
    const mid = layer(TW, H, s), m = mid.g;
    for (let k = 0; k < 6; k++) {
      const x = (k + rnd() * 0.5) * TW / 6, h = rh * (2.8 + rnd() * 1.2);
      wrap(TW, x, rh * 1.2, xx => tree(m, xx, floorY - rh * 0.05, h, (16 + rnd() * 12) * u, bark, pal, rnd, { light: 0.8, lean: (rnd() - 0.5) * 0.08 }));
    }
    for (let k = 0; k < 4; k++) {               // palms
      const x = rnd() * TW, h = rh * (1.6 + rnd() * 0.8), tx = x + (rnd() - 0.5) * 30 * u;
      wrap(TW, x, rh * 1.4, xx => {
        m.strokeStyle = css(bark, 1, 0.9); m.lineWidth = 7 * u; m.lineCap = "round";
        m.beginPath(); m.moveTo(xx, floorY); m.quadraticCurveTo(xx + (tx - x) * 0.2, floorY - h * 0.6, xx + (tx - x), floorY - h); m.stroke();
        for (let y = floorY - 8 * u; y > floorY - h; y -= 7 * u) { m.strokeStyle = "rgba(0,0,0,0.25)"; m.lineWidth = 1.2 * u; m.beginPath(); m.moveTo(xx - 3.5 * u + (tx - x) * (floorY - y) / h, y); m.lineTo(xx + 3.5 * u + (tx - x) * (floorY - y) / h, y - 2 * u); m.stroke(); }
        for (let f = 0; f < 9; f++) frond(m, xx + (tx - x), floorY - h, rh * (0.6 + rnd() * 0.35), -Math.PI / 2 + (f / 8 - 0.5) * 3.4, 1.1 * (f < 4.5 ? -1 : 1), [css(pal[1]), css(pal[2]), css(pal[3])], rnd, 14);
      });
    }
    for (let k = 0; k < 14; k++) vine(m, rnd() * TW, -10, (rh * 0.8 + rnd() * rh * 1.6), rnd, "#3c3a22", css(pal[2]), 1.6 * u);
    for (let k = 0; k < 22; k++) { const x = rnd() * TW; wrap(TW, x, rh * 0.6, xx => bush(m, xx, floorY - 6 * u, rh * (0.3 + rnd() * 0.35), pal, rnd, 34, 0.85)); }
    texture(m, G, 0, 0, TW, floorY, "overlay", 0.18);

    yield;
    const near = layer(TW, H, s), n = near.g;
    const dirt = rgb("#6d5135");
    n.fillStyle = vgrad(n, floorY - 3 * u, H, [[0, css(dirt, 1, 1.15)], [0.05, css(dirt, 1, 0.85)], [0.35, css(dirt, 1, 0.45)], [1, "#140f09"]]);
    n.fillRect(0, floorY - 3 * u, TW, H);
    texture(n, G, 0, floorY, TW, H - floorY, "overlay", 0.5);
    for (let k = 0; k < 9; k++) {                // roots across the path
      const x = rnd() * TW, w = (40 + rnd() * 70) * u;
      n.strokeStyle = css(bark, 1, 0.75); n.lineWidth = (3 + rnd() * 3) * u; n.lineCap = "round";
      n.beginPath(); n.moveTo(x, floorY + 14 * u); n.bezierCurveTo(x + w * 0.3, floorY - 3 * u, x + w * 0.6, floorY + 2 * u, x + w, floorY + 18 * u); n.stroke();
      n.strokeStyle = "rgba(255,230,180,0.18)"; n.lineWidth = 1 * u; n.stroke();
    }
    for (let k = 0; k < 60; k++) leaf(n, rnd() * TW, floorY + rnd() * 30 * u, (3 + rnd() * 5) * u, (1.2 + rnd()) * u, rnd() * TAU, css(mix(dirt, [140, 120, 50], rnd()), 0.9, 0.9));
    for (let k = 0; k < 20; k++) rock(n, rnd() * TW, floorY + rnd() * 20 * u, (3 + rnd() * 7) * u, (2 + rnd() * 4) * u, rgb("#7a7364"), rnd);
    grass(n, 0, TW, floorY + 1, 9 * u, ["#4f7f33", "#3f6e2b", "#6a8f3a"].map(c => c), rnd, 0.35);

    yield;
    const fore = layer(TW, H, s * 0.8), f = fore.g;
    const darkPal = pal.map(c => mix(c, [5, 15, 5], 0.6));
    for (let k = 0; k < 3; k++) { const x = rnd() * TW; wrap(TW, x, rh, xx => bush(f, xx, H + 10 * u, rh * (0.6 + rnd() * 0.4), darkPal, rnd, 40, 1)); }
    for (let k = 0; k < 5; k++) { const x = rnd() * TW; wrap(TW, x, rh, xx => frond(f, xx, -10, rh * (0.7 + rnd() * 0.6), Math.PI / 2 + (rnd() - 0.5), (rnd() - 0.5) * 1.2, [css(darkPal[0]), css(darkPal[1]), css(darkPal[3])], rnd, 12, 1.3)); }
    return { layers: [{ L: back, f: 0.08 }, { L: far, f: 0.3 }, { L: mid, f: 0.62 }, { L: near, f: 1 }], fore: [{ L: fore, f: 1.6 }], lights: [], floor: floorY, sun: { x: 0.7, y: floorY - rh * 2.6 } };
  },

  // ---------------------------------------------------------------- river
  *river(o) {
    const { H, TW, floorY, rh, u, rnd, G } = o, s = o.scale;
    const bank = floorY - rh * 1.05;
    const pal = ["#2e5526", "#3d6a2e", "#4b7a36", "#24441c"].map(rgb);
    const back = layer(TW, H, s * 0.6), b = back.g;
    b.fillStyle = vgrad(b, 0, bank, [[0, "#9cc4d8"], [0.7, "#d8e6dc"], [1, "#e8ead4"]]); b.fillRect(0, 0, TW, H);
    for (let k = 0; k < 6; k++) cloud(b, rnd() * TW, bank - rh * (1.8 + rnd() * 1.4), rh * 1.2, rh * 0.45, rnd, "rgba(255,255,255,0.8)", "rgba(220,228,235,0.4)");
    ridge(b, TW, bank - rh * 1.1, rh * 1.0, H, "rgba(120,150,150,0.8)", rnd, [[3, 1], [8, 0.45], [21, 0.2]]);
    ridge(b, TW, bank - rh * 0.5, rh * 0.6, H, "rgba(96,130,110,0.9)", rnd, [[5, 1], [13, 0.4]]);

    yield;
    const far = layer(TW, H, s * 0.8), g = far.g;
    for (let k = 0; k < 16; k++) { const x = rnd() * TW; wrap(TW, x, rh * 0.6, xx => bush(g, xx, bank - rh * (0.15 + rnd() * 0.4), rh * (0.4 + rnd() * 0.4), pal.map(c => mix(c, [150, 180, 150], 0.35)), rnd, 30, 0.95)); }
    for (let k = 0; k < 5; k++) { const x = rnd() * TW; wrap(TW, x, rh, xx => tree(g, xx, bank, rh * (1.6 + rnd()), 9 * u, rgb("#6d5a48"), pal.map(c => mix(c, [150, 180, 150], 0.3)), rnd)); }
    g.fillStyle = "rgba(70,90,60,0.9)"; g.fillRect(0, bank - 4 * u, TW, 6 * u);
    // Mist sitting on the water.
    g.fillStyle = vgrad(g, bank - rh * 0.6, bank + 4 * u, [[0, "rgba(230,235,225,0)"], [1, "rgba(230,235,225,0.6)"]]); g.fillRect(0, bank - rh * 0.6, TW, rh * 0.6 + 4 * u);

    yield;
    const mid = layer(TW, H, s), m = mid.g;
    const stone = rgb("#6b6a62");
    for (let k = 0; k < 6; k++) {
      const x = rnd() * TW, y = lerp(bank + 6 * u, floorY - 20 * u, rnd()), r = (10 + rnd() * 26) * u;
      wrap(TW, x, r * 2, xx => { rock(m, xx, y, r * 1.5, r * 0.8, stone, rnd); m.fillStyle = "rgba(240,248,250,0.5)"; m.beginPath(); m.ellipse(xx, y + r * 0.6, r * 1.7, r * 0.18, 0, 0, TAU); m.fill(); });
    }
    for (let k = 0; k < 3; k++) {               // overhanging branches with leaves
      const x = rnd() * TW;
      wrap(TW, x, rh * 1.5, xx => {
        m.strokeStyle = "#4a3a28"; m.lineWidth = 5 * u; m.beginPath(); m.moveTo(xx - rh, -10); m.quadraticCurveTo(xx, rh * 0.4, xx + rh * 1.2, rh * 0.25); m.stroke();
        for (let j = 0; j < 5; j++) bush(m, xx - rh * 0.6 + j * rh * 0.4, rh * (0.2 + rnd() * 0.25), rh * 0.3, pal, rnd, 22, 0.8);
      });
    }
    // Near: reeds along the near edge and drifting leaves.
    yield;
    const near = layer(TW, H, s), n = near.g;
    for (let k = 0; k < 7; k++) { const x = rnd() * TW; wrap(TW, x, 30 * u, xx => { n.fillStyle = "rgba(60,110,50,0.9)"; n.beginPath(); n.ellipse(xx, floorY + (18 + rnd() * 30) * u, (6 + rnd() * 8) * u, (2 + rnd() * 2) * u, 0, 0, TAU); n.fill(); }); }
    yield;
    const fore = layer(TW, H, s * 0.8), f = fore.g;
    for (let k = 0; k < 5; k++) {
      const x = rnd() * TW;
      wrap(TW, x, 60 * u, xx => { for (let j = 0; j < 14; j++) { const bx = xx + (rnd() - 0.5) * 50 * u, hh = rh * (0.25 + rnd() * 0.35); f.strokeStyle = rnd() < 0.5 ? "#1f3a18" : "#2c4c1f"; f.lineWidth = (1.5 + rnd() * 2) * u; f.beginPath(); f.moveTo(bx, H + 5); f.quadraticCurveTo(bx, H - hh * 0.6, bx + (rnd() - 0.3) * 30 * u, H - hh); f.stroke(); } });
    }
    return { layers: [{ L: back, f: 0.08 }, { L: far, f: 0.28 }, { L: mid, f: 0.6 }], post: [{ L: near, f: 1 }], fore: [{ L: fore, f: 1.6 }], lights: [], floor: floorY, water: { bank, line: floorY - 14 * u } };
  },

  // ---------------------------------------------------------------- jeep track
  *jeep(o) {
    const { H, TW, floorY, rh, u, rnd, G } = o, s = o.scale;
    const pal = ["#3a6b2a", "#4c7d33", "#5e8f3c", "#2d5521"].map(rgb);
    const back = layer(TW, H, s * 0.6), b = back.g;
    b.fillStyle = vgrad(b, 0, floorY, [[0, "#5e9dd0"], [0.6, "#a9cde0"], [1, "#e2e8d8"]]); b.fillRect(0, 0, TW, H);
    glow(b, TW * 0.25, floorY - rh * 3, rh * 1.5, "rgba(255,252,230,0.9)");
    for (let k = 0; k < 7; k++) cloud(b, rnd() * TW, floorY - rh * (2 + rnd() * 1.6), rh * (1 + rnd()), rh * 0.4, rnd, "rgba(255,255,255,0.95)", "rgba(215,225,235,0.5)");
    yield;
    const far = layer(TW, H, s * 0.6), g = far.g;
    ridge(g, TW, floorY - rh * 1.5, rh * 1.4, H, "#8fa9b5", rnd, [[2, 1], [5, 0.5], [13, 0.2]]);
    ridge(g, TW, floorY - rh * 0.9, rh * 0.9, H, "#6f9179", rnd, [[3, 1], [9, 0.4], [23, 0.2]]);
    yield;
    const far2 = layer(TW, H, s * 0.8), g2 = far2.g;
    for (let k = 0; k < 30; k++) { const x = rnd() * TW; wrap(TW, x, rh * 0.6, xx => bush(g2, xx, floorY - rh * (0.2 + rnd() * 0.25), rh * (0.35 + rnd() * 0.35), pal.map(c => mix(c, [140, 170, 150], 0.4)), rnd, 26, 1)); }
    g2.fillStyle = "rgba(85,120,70,1)"; g2.fillRect(0, floorY - rh * 0.25, TW, rh * 0.3);
    yield;
    const mid = layer(TW, H, s), m = mid.g;
    for (let k = 0; k < 5; k++) {
      const x = rnd() * TW, h = rh * (1.5 + rnd() * 1.1), tx = x + (rnd() - 0.4) * 40 * u;
      wrap(TW, x, rh * 1.3, xx => {
        m.strokeStyle = "#6e5a40"; m.lineWidth = 7 * u; m.lineCap = "round";
        m.beginPath(); m.moveTo(xx, floorY - 10 * u); m.quadraticCurveTo(xx, floorY - h * 0.6, xx + tx - x, floorY - h); m.stroke();
        for (let f = 0; f < 9; f++) frond(m, xx + tx - x, floorY - h, rh * (0.55 + rnd() * 0.3), -Math.PI / 2 + (f / 8 - 0.5) * 3.3, 1.0 * (f < 4.5 ? -1 : 1), [css(pal[1]), css(pal[2]), css(pal[3])], rnd, 13);
      });
    }
    for (let k = 0; k < 16; k++) { const x = rnd() * TW; wrap(TW, x, rh * 0.5, xx => bush(m, xx, floorY - 8 * u, rh * (0.25 + rnd() * 0.3), pal, rnd, 30, 0.95)); }
    yield;
    const near = layer(TW, H, s), n = near.g;
    const road = rgb("#a07b52");
    n.fillStyle = vgrad(n, floorY - 6 * u, floorY + 24 * u, [[0, css(road, 1, 1.1)], [1, css(road, 1, 0.8)]]); n.fillRect(0, floorY - 6 * u, TW, 30 * u);
    for (const ry of [floorY - 1 * u, floorY + 12 * u]) { n.fillStyle = css(road, 1, 0.68); n.fillRect(0, ry, TW, 5 * u); n.fillStyle = "rgba(255,240,210,0.2)"; n.fillRect(0, ry + 5 * u, TW, 1 * u); }
    n.fillStyle = vgrad(n, floorY + 24 * u, H, [[0, "#5a7a34"], [0.3, "#3f5a26"], [1, "#151d0c"]]); n.fillRect(0, floorY + 24 * u, TW, H);
    texture(n, G, 0, floorY - 6 * u, TW, H, "overlay", 0.5);
    for (let k = 0; k < 30; k++) rock(n, rnd() * TW, floorY + rnd() * 20 * u, (1.5 + rnd() * 4) * u, (1 + rnd() * 2) * u, rgb("#8b7a62"), rnd);
    for (let k = 0; k < 4; k++) { n.fillStyle = "rgba(90,70,45,0.55)"; n.beginPath(); n.ellipse(rnd() * TW, floorY + 6 * u, (14 + rnd() * 20) * u, 2.5 * u, 0, 0, TAU); n.fill(); }
    grass(n, 0, TW, floorY - 5 * u, 10 * u, ["#5e8f3c", "#4c7d33", "#7a9a48"], rnd, 0.4);
    grass(n, 0, TW, floorY + 26 * u, 14 * u, ["#4c7d33", "#3a6b2a", "#6a8f3a"], rnd, 0.5);
    yield;
    const fore = layer(TW, H, s * 0.8), f = fore.g;
    for (let k = 0; k < 4; k++) { const x = rnd() * TW; wrap(TW, x, rh, xx => bush(f, xx, H + 5 * u, rh * (0.45 + rnd() * 0.4), pal.map(c => mix(c, [0, 10, 0], 0.55)), rnd, 36, 1)); }
    return { layers: [{ L: back, f: 0.04 }, { L: far, f: 0.12 }, { L: far2, f: 0.35 }, { L: mid, f: 0.65 }, { L: near, f: 1 }], fore: [{ L: fore, f: 1.7 }], lights: [], floor: floorY };
  },

  // ---------------------------------------------------------------- gorge and rope bridge
  *gorge(o) {
    const { H, TW, floorY, rh, u, rnd, G } = o, s = o.scale;
    const red = rgb("#a8603a"), sand = rgb("#c9925c");
    const back = layer(TW, H, s * 0.6), b = back.g;
    b.fillStyle = vgrad(b, 0, H, [[0, "#6fa3cf"], [0.45, "#cfe0e6"], [0.75, "#f0dcc0"], [1, "#d9b48a"]]); b.fillRect(0, 0, TW, H);
    for (let k = 0; k < 5; k++) cloud(b, rnd() * TW, floorY - rh * (2.2 + rnd() * 1.4), rh * 1.4, rh * 0.4, rnd, "rgba(255,250,240,0.9)", "rgba(230,215,200,0.4)");
    // Distant mesas, hazy.
    // Distant mesas: flat tops (a ridge cut off at a level) with hazy, sloping flanks.
    for (const [base, amp, haze] of [[floorY - rh * 1.5, rh * 1.0, 0.62], [floorY - rh * 0.8, rh * 1.1, 0.42]]) {
      const ph = [rnd() * TAU, rnd() * TAU, rnd() * TAU], cap = base - amp * 0.62;
      const yAt = x => Math.max(cap, base - amp * (0.55 * (0.5 + 0.5 * Math.sin(x / TW * TAU * 3 + ph[0])) + 0.3 * (0.5 + 0.5 * Math.sin(x / TW * TAU * 7 + ph[1])) + 0.15 * (0.5 + 0.5 * Math.sin(x / TW * TAU * 17 + ph[2]))));
      b.fillStyle = vgrad(b, cap, base + rh, [[0, css(mix(red, [215, 200, 205], haze))], [1, css(mix(red, [230, 215, 210], haze + 0.15))]]);
      b.beginPath(); b.moveTo(0, H); for (let x = 0; x <= TW; x += 4) b.lineTo(x, yAt(x)); b.lineTo(TW, H); b.fill();
      for (let k = 0; k < 5; k++) { b.fillStyle = `rgba(120,60,40,${0.08 + rnd() * 0.06})`; b.fillRect(0, cap + (k + 1) * amp * 0.12, TW, 2 * u); }
    }
    // Far: the gorge walls with strata, a waterfall, the river far below.
    yield;
    const far = layer(TW, H, s * 0.85), g = far.g;
    const deep = floorY + rh * 2.2;
    g.fillStyle = vgrad(g, floorY - rh * 0.6, deep, [[0, css(red, 1, 0.9)], [1, css(red, 1, 0.35)]]);
    const wallTop = ridge(g, TW, floorY - rh * 0.4, rh * 0.8, deep + 40 * u, "rgba(0,0,0,0)", rnd);
    g.beginPath(); g.moveTo(0, deep + 40 * u); for (let x = 0; x <= TW; x += 4) g.lineTo(x, wallTop(x)); g.lineTo(TW, deep + 40 * u); g.fill();
    for (let k = 0; k < 14; k++) {
      const y0 = floorY - rh * 0.4 + k * 12 * u;
      g.strokeStyle = k % 2 ? "rgba(255,210,160,0.18)" : "rgba(60,20,10,0.2)"; g.lineWidth = (2 + rnd() * 4) * u;
      g.beginPath(); for (let x = 0; x <= TW; x += 10) { const y = y0 + Math.sin(x / TW * TAU * 2 + k) * 4 * u; if (y < wallTop(x)) { g.moveTo(x, y); continue; } g.lineTo(x, y); } g.stroke();
    }
    for (let k = 0; k < 18; k++) { const x = rnd() * TW; g.fillStyle = "rgba(50,20,10,0.25)"; g.fillRect(x, wallTop(x), (1 + rnd() * 2) * u, rh * (0.3 + rnd())); }
    texture(g, G, 0, floorY - rh, TW, rh * 4, "overlay", 0.45);
    for (let k = 0; k < 10; k++) { const x = rnd() * TW; bush(g, x, wallTop(x) + 4 * u, rh * 0.18, ["#4f6e33", "#647f3c", "#3e5a2a"].map(rgb), rnd, 16, 0.9); }
    const fallX = TW * 0.42;
    g.fillStyle = "#2b5560"; g.fillRect(0, deep, TW, 40 * u);
    g.fillStyle = "rgba(200,230,240,0.4)"; for (let x = 0; x < TW; x += 18 * u) g.fillRect(x + rnd() * 10 * u, deep + rnd() * 30 * u, 8 * u, 1 * u);
    g.fillStyle = vgrad(g, floorY, deep + 40 * u, [[0, "rgba(235,225,215,0)"], [1, "rgba(235,225,215,0.55)"]]); g.fillRect(0, floorY, TW, deep + 40 * u - floorY);

    // Mid: near cliff spires fading into mist below.
    yield;
    const mid = layer(TW, H, s), m = mid.g;
    for (let k = 0; k < 3; k++) {
      const x = (k + 0.2 + rnd() * 0.5) * TW / 3, w = rh * (0.6 + rnd() * 0.5), top = floorY - rh * (0.4 + rnd() * 1.6);
      wrap(TW, x, w * 1.2, xx => {
        const gr = m.createLinearGradient(xx - w, 0, xx + w, 0);
        gr.addColorStop(0, css(sand, 1, 1)); gr.addColorStop(0.5, css(red, 1, 0.8)); gr.addColorStop(1, css(red, 1, 0.45));
        // A weathered outline: ledges and overhangs down each side.
        const side = (sgn, x0) => { const pts = []; for (let y = top; y < H; y += (10 + rnd() * 16) * u) pts.push([xx + sgn * (x0 + (rnd() - 0.3) * w * 0.25 + (y - top) * 0.06), y]); return pts; };
        const L1 = side(-1, w * 0.55), R1 = side(1, w * 0.6);
        m.fillStyle = gr; m.beginPath(); m.moveTo(L1[0][0], top + 8 * u);
        for (const [px, py] of L1) m.lineTo(px, py);
        m.lineTo(xx - w * 1.4, H); m.lineTo(xx + w * 1.4, H);
        for (const [px, py] of R1.reverse()) m.lineTo(px, py);
        m.lineTo(xx + w * 0.2, top - 4 * u); m.lineTo(xx - w * 0.2, top); m.closePath(); m.fill();
        m.save(); m.clip();
        for (let j = 0; j < 14; j++) { m.fillStyle = j % 2 ? "rgba(255,220,170,0.13)" : "rgba(60,20,10,0.22)"; m.fillRect(xx - w * 1.5, top + 12 * u + j * 13 * u + rnd() * 4 * u, w * 3, (2 + rnd() * 4) * u); }
        for (let j = 0; j < 8; j++) { m.fillStyle = "rgba(40,15,8,0.3)"; m.fillRect(xx - w + rnd() * w * 2, top + rnd() * rh, (1 + rnd() * 1.5) * u, rh * (0.3 + rnd() * 0.8)); }
        m.fillStyle = "rgba(40,15,8,0.35)"; m.fillRect(xx + w * 0.15, top - 10, w * 1.5, H);
        m.restore();
        bush(m, xx - w * 0.1, top + 2 * u, rh * 0.25, ["#4f6e33", "#647f3c", "#3e5a2a"].map(rgb), rnd, 20, 0.95);
      });
    }
    texture(m, G, 0, 0, TW, H, "overlay", 0.3);
    m.fillStyle = vgrad(m, floorY + rh * 0.3, H, [[0, "rgba(240,232,222,0)"], [1, "rgba(240,232,222,0.85)"]]); m.fillRect(0, floorY, TW, H - floorY);

    // Near: the rope bridge. Planks, two rope rails, posts at each span's ends.
    yield;
    const near = layer(TW, H, s), n = near.g;
    const span = TW / 2, railY = floorY - rh * 0.5;
    const plank = rgb("#7a5a3a");
    for (let x = 0; x < TW; x += 9 * u) {
      const w = 7 * u + rnd() * 1.2 * u, tilt = (rnd() - 0.5) * 1.2 * u, v = 0.7 + rnd() * 0.4;
      if (rnd() < 0.03) continue;                       // a missing plank
      n.fillStyle = css(plank, 1, v); n.fillRect(x, floorY - 1 * u + tilt, w, 6 * u);
      n.fillStyle = "rgba(255,230,190,0.25)"; n.fillRect(x, floorY - 1 * u + tilt, w, 1 * u);
      n.fillStyle = "rgba(0,0,0,0.35)"; n.fillRect(x, floorY + 4 * u + tilt, w, 1.2 * u);
    }
    n.strokeStyle = "#8a7550"; n.lineWidth = 2.2 * u;
    for (const yy of [floorY + 2 * u, floorY + 5 * u]) { n.beginPath(); n.moveTo(0, yy); n.lineTo(TW, yy); n.stroke(); }
    for (let k = 0; k < 2; k++) {
      const x0 = k * span, x1 = x0 + span;
      const sag = x => railY + Math.sin((x - x0) / span * Math.PI) * 12 * u;
      for (let x = x0 + 14 * u; x < x1 - 10 * u; x += 18 * u) { n.strokeStyle = "rgba(120,100,70,0.9)"; n.lineWidth = 1.1 * u; n.beginPath(); n.moveTo(x, sag(x)); n.lineTo(x, floorY); n.stroke(); }
      n.strokeStyle = "#a08a60"; n.lineWidth = 2.6 * u; n.beginPath(); for (let x = x0; x <= x1; x += 6) x === x0 ? n.moveTo(x, sag(x)) : n.lineTo(x, sag(x)); n.stroke();
      n.strokeStyle = "rgba(60,40,20,0.5)"; n.lineWidth = 1 * u; n.stroke();
      // Post.
      const pg = n.createLinearGradient(x0 - 5 * u, 0, x0 + 5 * u, 0); pg.addColorStop(0, "#8c6a44"); pg.addColorStop(1, "#4a3420");
      n.fillStyle = pg; n.fillRect(x0 - 5 * u, railY - 14 * u, 10 * u, floorY + 30 * u - railY);
      n.fillStyle = "#3c2a18"; n.fillRect(x0 - 6 * u, railY - 3 * u, 12 * u, 4 * u);
    }
    yield;
    const fore = layer(TW, H, s * 0.7), f = fore.g;
    for (let k = 0; k < 5; k++) { const x = rnd() * TW; glow(f, x, floorY + rh * (0.4 + rnd() * 0.6), rh * (0.8 + rnd() * 0.6), "rgba(245,240,232,0.5)"); }
    for (let k = 0; k < 4; k++) vine(f, rnd() * TW, -10, rh * (0.6 + rnd()), rnd, "#2c3a1c", "#3a5226", 2.4 * u);
    return { layers: [{ L: back, f: 0.05 }, { L: far, f: 0.2 }, { L: mid, f: 0.5 }, { L: near, f: 1 }], fore: [{ L: fore, f: 1.5 }], lights: [], floor: floorY, fall: { layer: 1, x: fallX, top: floorY - rh * 0.5, bottom: deep } };
  },

  // ---------------------------------------------------------------- mine
  *mine(o) {
    const { H, TW, floorY, rh, u, rnd, G } = o, s = o.scale;
    const rockC = rgb("#4f4237"), wood = rgb("#6b4c2e");
    const top = Math.min(floorY - rh * 2.4, H * 0.16);
    const back = layer(TW, H, s * 0.7), b = back.g;
    b.fillStyle = "#050403"; b.fillRect(0, 0, TW, H);
    for (let x = 30; x < TW; x += 120 * u) { b.strokeStyle = "rgba(90,65,40,0.35)"; b.lineWidth = 5 * u; b.strokeRect(x, top + rh * 0.9, 50 * u, floorY - top - rh * 0.9); }
    glow(b, TW * 0.5, floorY - rh, rh * 1.4, "rgba(255,150,60,0.08)");
    yield;
    const far = layer(TW, H, s), g = far.g;
    g.fillStyle = css(rockC, 1, 0.45); g.fillRect(0, top - 20 * u, TW, floorY - top + 20 * u);
    for (let k = 0; k < 70; k++) { g.fillStyle = css(rockC, 0.7, 0.3 + rnd() * 0.45); blob(g, rnd() * TW, lerp(top, floorY, rnd()), (10 + rnd() * 30) * u, (6 + rnd() * 18) * u, rnd); g.fill(); }
    for (let k = 0; k < 6; k++) {                     // gold-bearing veins
      g.strokeStyle = "rgba(220,180,80,0.55)"; g.lineWidth = (1 + rnd() * 2) * u;
      g.beginPath(); let x = rnd() * TW, y = lerp(top, floorY, rnd()); g.moveTo(x, y);
      for (let j = 0; j < 6; j++) { x += (10 + rnd() * 30) * u; y += (rnd() - 0.5) * 18 * u; g.lineTo(x, y); }
      g.stroke();
      for (let j = 0; j < 8; j++) { g.fillStyle = "rgba(255,220,120,0.8)"; g.fillRect(x - rnd() * 100 * u, y + (rnd() - 0.5) * 20 * u, 1.5 * u, 1.5 * u); }
    }
    texture(g, G, 0, top - 20 * u, TW, floorY - top + 20 * u, "overlay", 0.5);
    g.fillStyle = "#060504"; g.fillRect(0, 0, TW, top - 20 * u);
    ridge(g, TW, top, 24 * u, -10, "#060504", rnd);
    yield;
    const mid = layer(TW, H, s), m = mid.g, lights = [];
    const frame = 260 * u;
    for (let x = frame * 0.3; x < TW + frame; x += frame) {
      const xx = x % TW;
      wrap(TW, xx, 30 * u, X => {
        for (const px of [X - 4 * u, X + frame * 0.55]) {
          const pg = m.createLinearGradient(px - 7 * u, 0, px + 7 * u, 0); pg.addColorStop(0, css(wood, 1, 1)); pg.addColorStop(1, css(wood, 1, 0.45));
          m.fillStyle = pg; m.fillRect(px - 7 * u, top - 8 * u, 14 * u, floorY - top + 8 * u);
          for (let y = top; y < floorY; y += 9 * u) { m.fillStyle = "rgba(0,0,0,0.2)"; m.fillRect(px - 7 * u, y + rnd() * 4 * u, 14 * u, 0.8 * u); }
        }
        m.fillStyle = css(wood, 1, 0.8); m.fillRect(X - 14 * u, top - 12 * u, frame * 0.55 + 28 * u, 14 * u);
        m.fillStyle = "rgba(255,220,170,0.15)"; m.fillRect(X - 14 * u, top - 12 * u, frame * 0.55 + 28 * u, 1.5 * u);
        // Lantern hanging from the beam.
        const lx = X + frame * 0.27, ly = top + 26 * u;
        m.strokeStyle = "#1a1410"; m.lineWidth = 1 * u; m.beginPath(); m.moveTo(lx, top + 2 * u); m.lineTo(lx, ly - 7 * u); m.stroke();
        m.fillStyle = "#2a2018"; m.fillRect(lx - 5 * u, ly - 8 * u, 10 * u, 3 * u); m.fillRect(lx - 4 * u, ly + 6 * u, 8 * u, 2.5 * u);
        m.fillStyle = "rgba(255,200,110,0.9)"; m.fillRect(lx - 3.5 * u, ly - 5 * u, 7 * u, 11 * u);
        m.strokeStyle = "#2a2018"; m.lineWidth = 1 * u; m.strokeRect(lx - 3.5 * u, ly - 5 * u, 7 * u, 11 * u);
      });
      lights.push({ layer: 2, x: xx + frame * 0.27, y: top + 26 * u, kind: "lantern" });
      if (xx + frame * 0.27 > TW) lights[lights.length - 1].x -= TW;
    }
    yield;
    const near = layer(TW, H, s), n = near.g;
    n.fillStyle = vgrad(n, floorY - 4 * u, H, [[0, "#3e342a"], [0.2, "#211b15"], [1, "#050403"]]); n.fillRect(0, floorY - 4 * u, TW, H);
    for (let k = 0; k < 140; k++) rock(n, rnd() * TW, floorY + (2 + rnd() * 16) * u, (1 + rnd() * 3) * u, (0.8 + rnd() * 1.6) * u, rgb("#6a5c4e"), rnd, 0.8);
    for (let x = 0; x < TW; x += 22 * u) { n.fillStyle = "#3a281a"; n.fillRect(x, floorY + 3 * u, 14 * u, 5 * u); n.fillStyle = "rgba(255,220,170,0.12)"; n.fillRect(x, floorY + 3 * u, 14 * u, 1 * u); }
    n.fillStyle = vgrad(n, floorY - 2 * u, floorY + 3 * u, [[0, "#c9c2b8"], [0.3, "#77706a"], [1, "#2a2724"]]); n.fillRect(0, floorY - 2 * u, TW, 5 * u);
    texture(n, G, 0, floorY, TW, H - floorY, "overlay", 0.4);
    yield;
    const fore = layer(TW, H, s * 0.7), f = fore.g;
    f.fillStyle = "#040302"; f.fillRect(TW * 0.6 - 40 * u, top - 34 * u, 120 * u, 18 * u);
    for (let k = 0; k < 4; k++) { f.strokeStyle = "#0a0806"; f.lineWidth = 1.5 * u; f.beginPath(); f.moveTo(TW * 0.6 + k * 25 * u, top - 16 * u); f.quadraticCurveTo(TW * 0.6 + k * 25 * u + 6 * u, top + 20 * u, TW * 0.6 + k * 25 * u + 12 * u, top - 16 * u); f.stroke(); }
    return { layers: [{ L: back, f: 0.3 }, { L: far, f: 0.6 }, { L: mid, f: 0.85 }, { L: near, f: 1 }], fore: [{ L: fore, f: 1.5 }], lights, floor: floorY };
  },

  // ---------------------------------------------------------------- airstrip
  *airstrip(o) {
    const { H, TW, floorY, rh, u, rnd, G } = o, s = o.scale;
    const horizon = floorY - rh * 0.55;
    const back = layer(TW, H, s * 0.6), b = back.g;
    b.fillStyle = vgrad(b, 0, horizon, [[0, "#3b3f6e"], [0.35, "#a5617a"], [0.7, "#f2a35e"], [1, "#ffd59a"]]); b.fillRect(0, 0, TW, H);
    glow(b, TW * 0.68, horizon - rh * 0.35, rh * 2.6, "rgba(255,200,120,0.55)");
    b.fillStyle = "#fff2c8"; b.beginPath(); b.arc(TW * 0.68, horizon - rh * 0.35, rh * 0.32, 0, TAU); b.fill();
    // Long streaks of evening cloud, lit pink underneath.
    for (let k = 0; k < 9; k++) {
      const cx = rnd() * TW, cy = horizon - rh * (1.2 + rnd() * 2.2), w = rh * (1.2 + rnd() * 1.8), h = rh * (0.05 + rnd() * 0.06);
      wrap(TW, cx, w, xx => {
        for (let j = 0; j < 4; j++) {
          b.save(); b.translate(xx + (rnd() - 0.5) * w * 0.4, cy + j * h * 0.6); b.scale(1, h / w);
          const gr = b.createRadialGradient(0, 0, 0, 0, 0, w * (0.6 + rnd() * 0.4));
          gr.addColorStop(0, `rgba(255,${170 + j * 10},${140 + j * 10},${0.5 - j * 0.08})`); gr.addColorStop(1, "rgba(200,110,130,0)");
          b.fillStyle = gr; b.beginPath(); b.arc(0, 0, w, 0, TAU); b.fill(); b.restore();
        }
      });
    }
    ridge(b, TW, horizon - rh * 0.35, rh * 0.6, H, "rgba(120,70,90,0.85)", rnd, [[2, 1], [6, 0.4], [17, 0.2]]);
    yield;
    const far = layer(TW, H, s * 0.8), g = far.g;
    ridge(g, TW, horizon - 4 * u, rh * 0.25, H, "#6b4632", rnd, [[3, 1], [11, 0.3]]);
    const acacia = (G2, x, base, h, col) => {
      G2.strokeStyle = col; G2.lineWidth = h * 0.05; G2.lineCap = "round";
      G2.beginPath(); G2.moveTo(x, base); G2.lineTo(x + h * 0.05, base - h * 0.6); G2.lineTo(x - h * 0.25, base - h * 0.85); G2.moveTo(x + h * 0.05, base - h * 0.6); G2.lineTo(x + h * 0.3, base - h * 0.9); G2.stroke();
      G2.fillStyle = col; G2.beginPath(); G2.ellipse(x + h * 0.02, base - h * 0.92, h * 0.55, h * 0.12, 0, 0, TAU); G2.fill();
    };
    for (let k = 0; k < 6; k++) { const x = rnd() * TW; wrap(TW, x, rh * 0.4, xx => acacia(g, xx, horizon, rh * (0.4 + rnd() * 0.3), "#3e2620")); }
    yield;
    const mid = layer(TW, H, s), m = mid.g;
    m.fillStyle = vgrad(m, horizon, floorY, [[0, "#b88a4a"], [1, "#9a7036"]]); m.fillRect(0, horizon, TW, floorY - horizon + 4);
    grass(m, 0, TW, horizon + 6 * u, 10 * u, ["#c99a52", "#b3833e", "#d8ae64"], rnd, 0.6, 0.25);
    for (let k = 0; k < 3; k++) { const x = rnd() * TW; wrap(TW, x, rh, xx => acacia(m, xx, horizon + 10 * u, rh * (0.75 + rnd() * 0.35), "#2a1a14")); }
    // Hangar, windsock and fuel drums.
    const hx = TW * 0.15, hw = rh * 1.5, hh = rh * 0.75;
    m.fillStyle = "#5a4636"; m.beginPath(); m.moveTo(hx, horizon + 12 * u); m.lineTo(hx, horizon + 12 * u - hh * 0.7); m.quadraticCurveTo(hx + hw / 2, horizon + 12 * u - hh * 1.25, hx + hw, horizon + 12 * u - hh * 0.7); m.lineTo(hx + hw, horizon + 12 * u); m.fill();
    for (let x = hx + 6 * u; x < hx + hw; x += 7 * u) { m.fillStyle = "rgba(0,0,0,0.18)"; m.fillRect(x, horizon + 12 * u - hh, 1 * u, hh); }
    m.fillStyle = "#1f1712"; m.fillRect(hx + hw * 0.3, horizon + 12 * u - hh * 0.55, hw * 0.4, hh * 0.55);
    const wx = TW * 0.62;
    m.strokeStyle = "#3a2e26"; m.lineWidth = 2 * u; m.beginPath(); m.moveTo(wx, horizon + 14 * u); m.lineTo(wx, horizon - rh * 0.6); m.stroke();
    for (let k = 0; k < 4; k++) { m.fillStyle = k % 2 ? "#f0ece0" : "#e0582c"; m.beginPath(); const x0 = wx + k * 8 * u; m.moveTo(x0, horizon - rh * 0.6 - (5 - k) * u); m.lineTo(x0 + 8 * u, horizon - rh * 0.6 - (4.5 - k) * u + 2 * u); m.lineTo(x0 + 8 * u, horizon - rh * 0.6 + (4.5 - k) * u); m.lineTo(x0, horizon - rh * 0.6 + (5 - k) * u); m.fill(); }
    for (let k = 0; k < 3; k++) { const dx = TW * 0.8 + k * 13 * u; m.fillStyle = k === 1 ? "#5a2e22" : "#3c4a5a"; m.fillRect(dx, horizon + 2 * u, 11 * u, 15 * u); m.fillStyle = "rgba(255,210,160,0.3)"; m.fillRect(dx, horizon + 2 * u, 2 * u, 15 * u); }
    yield;
    const near = layer(TW, H, s), n = near.g;
    n.fillStyle = vgrad(n, floorY - 8 * u, H, [[0, "#a7843f"], [0.1, "#8b6a2e"], [0.5, "#5a431c"], [1, "#1d150a"]]); n.fillRect(0, floorY - 8 * u, TW, H);
    for (let x = 0; x < TW; x += 120 * u) { n.fillStyle = "rgba(255,230,160,0.07)"; n.fillRect(x, floorY - 8 * u, 60 * u, H); }
    for (const ty of [floorY - 1 * u, floorY + 9 * u]) { n.fillStyle = "rgba(90,60,30,0.6)"; n.fillRect(0, ty, TW, 3.5 * u); }
    texture(n, G, 0, floorY - 8 * u, TW, H, "overlay", 0.5);
    grass(n, 0, TW, floorY - 7 * u, 8 * u, ["#c99a52", "#a67c3a", "#dcb46a"], rnd, 0.5, 0.3);
    grass(n, 0, TW, floorY + 22 * u, 12 * u, ["#a67c3a", "#8b6a2e", "#c99a52"], rnd, 0.6, 0.3);
    yield;
    const fore = layer(TW, H, s * 0.8), f = fore.g;
    for (let k = 0; k < 5; k++) { const x = rnd() * TW; grass(f, x - 50 * u, x + 50 * u, H + 4, rh * 0.5, ["#3a2614", "#4a3018", "#2c1d10"], rnd, 0.35, 0.35); }
    return { layers: [{ L: back, f: 0.03 }, { L: far, f: 0.15 }, { L: mid, f: 0.45 }, { L: near, f: 1 }], fore: [{ L: fore, f: 1.7 }], lights: [], floor: floorY, sun: { x: 0.68, y: horizon - rh * 0.35 } };
  }
};
