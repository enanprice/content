// Christmas dressing, 17 December to 1 January: snow settles on every surface of every zone,
// fir trees, snowmen and presents line the route, fairy lights and wreaths hang underground, and
// Santa's sleigh crosses the sky. Everything is painted into the zone tiles once, so it costs nothing
// per frame; only the falling snow and Santa's sleigh (scene.js) are live. ?festive / ?nofestive force it on or off.
import { TAU, css } from "./paint.js";

export function festive(now = new Date()) {
  try {
    const q = new URLSearchParams(location.search);
    if (q.has("festive") || document.documentElement.dataset.festive === "1") return true;
    if (q.has("nofestive")) return false;
  } catch { /* no location (tests) */ }
  const m = now.getMonth() + 1, d = now.getDate();
  return (m === 12 && d >= 17) || (m === 1 && d <= 1);
}

const INDOOR = new Set(["temple", "cavern", "mine"]);
const BULBS = ["#ff4a3a", "#ffd23a", "#4ad06a", "#4aa8ff", "#ff7ad0"];

/** Dress a painted zone. Called once per zone paint, after the ground detail. */
export function decorate(id, art, o) {
  const { TW, floorY, rh, u, rnd } = o, indoor = INDOOR.has(id);
  const all = [...art.layers, ...(art.post || [])];
  const near = all.find(l => l.f === 1), sky = art.layers[0];
  const mid = art.layers.filter(l => l.f > 0.4 && l.f < 1).pop();

  // Props first, so the snow settles on them too.
  if (indoor) {
    const wall = art.layers[Math.min(1, art.layers.length - 1)];
    const top = Math.max(10 * u, floorY - rh * 2.6);
    for (let x = 0; x < TW; x += (150 + rnd() * 90) * u) fairyLights(wall.L.g, x, top + rnd() * rh * 0.4, (120 + rnd() * 60) * u, u, rnd);
    for (let k = 0; k < 2; k++) wreath(wall.L.g, TW * (0.22 + k * 0.5 + rnd() * 0.1), floorY - rh * (1.5 + rnd() * 0.4), 11 * u, u);
    if (near) { xmasTree(near.L.g, TW * 0.62, floorY - 1 * u, rh * 1.15, u, rnd); presents(near.L.g, TW * 0.62, floorY - 1 * u, u, rnd); }
  } else {
    if (mid) for (let x = rnd() * 80 * u; x < TW; x += (110 + rnd() * 160) * u) xmasTree(mid.L.g, x, floorY - 8 * u, rh * (1.1 + rnd() * 0.7), u * 0.8, rnd, 0.82);
    if (near) {
      snowman(near.L.g, TW * (0.3 + rnd() * 0.1), floorY - 1 * u, rh * 0.62, u, rnd);
      xmasTree(near.L.g, TW * (0.78 + rnd() * 0.08), floorY - 1 * u, rh * 1.35, u, rnd);
      presents(near.L.g, TW * 0.82, floorY - 1 * u, u, rnd);
    }
  }
  // Snow on top of everything, thicker close up; frost underground.
  for (const l of [...all, ...art.fore]) caps(l.L, Math.max(2, (indoor ? 2.6 : 6) * u * Math.min(1.3, 0.45 + l.f)), indoor ? 0.7 : 1);
  // Drifts along the path.
  if (near) {
    const g = near.L.g;
    // A blanket over the walking surface, thinning towards the front edge, then lumpy drifts on top.
    const gr = g.createLinearGradient(0, floorY - 2 * u, 0, floorY + 26 * u);
    gr.addColorStop(0, indoor ? "rgba(236,242,250,0.55)" : "rgba(248,251,255,0.97)");
    gr.addColorStop(1, indoor ? "rgba(236,242,250,0.15)" : "rgba(226,236,248,0.7)");
    g.save(); g.globalCompositeOperation = "source-atop"; g.fillStyle = gr; g.fillRect(0, floorY - 2 * u, TW, 30 * u); g.restore();
    for (let x = 0; x < TW; x += 9 * u) {
      const y = floorY + (0.5 + rnd() * 2.5) * u, w = (14 + rnd() * 20) * u;
      g.fillStyle = indoor ? "rgba(240,244,250,0.45)" : "rgba(255,255,255,0.95)";
      g.beginPath(); g.ellipse(x, y, w, (2 + rnd() * 2.4) * u, 0, 0, TAU); g.fill();
    }
    for (let k = 0; k < 120; k++) { g.fillStyle = "rgba(255,255,255,0.9)"; g.fillRect(rnd() * TW, floorY + rnd() * 20 * u, 0.9 * u, 0.9 * u); }
  }
}

/** White caps on the upper edge of everything drawn in a layer. */
function caps(L, thick, alpha) {
  const c = L.c, w = c.width, h = c.height, k = w / L.w, d = Math.max(1, Math.round(thick * k));
  const t = document.createElement("canvas"); t.width = w; t.height = h;
  const g = t.getContext("2d");
  g.drawImage(c, 0, 0);
  g.globalCompositeOperation = "destination-out"; g.drawImage(c, 0, d);
  g.globalCompositeOperation = "source-in"; g.fillStyle = `rgba(248,251,255,${alpha})`; g.fillRect(0, 0, w, h);
  g.globalCompositeOperation = "destination-out"; g.fillRect(0, 0, w, d + 1);
  const lg = L.g; lg.save(); lg.setTransform(1, 0, 0, 1, 0, 0); lg.globalCompositeOperation = "source-atop"; lg.drawImage(t, 0, 0); lg.restore();
}

function xmasTree(g, x, base, h, u, rnd, light = 1) {
  const w = h * 0.42;
  g.fillStyle = css([74, 48, 26], 1, light); g.fillRect(x - 2.2 * u, base - h * 0.12, 4.4 * u, h * 0.12);
  for (let t = 0; t < 4; t++) {
    const y0 = base - h * (0.1 + t * 0.2), y1 = y0 - h * 0.34, ww = w * (1 - t * 0.2);
    g.fillStyle = css([28 + t * 4, 82 + t * 6, 46], 1, light);
    g.beginPath(); g.moveTo(x - ww, y0); g.quadraticCurveTo(x - ww * 0.4, y0 - h * 0.05, x, y1); g.quadraticCurveTo(x + ww * 0.4, y0 - h * 0.05, x + ww, y0);
    g.quadraticCurveTo(x, y0 + h * 0.04, x - ww, y0); g.fill();
    for (let b = 0; b < 3 + (3 - t); b++) {
      const bx = x + (rnd() - 0.5) * ww * 1.5, by = y0 - rnd() * h * 0.12;
      g.fillStyle = BULBS[(b + t) % BULBS.length]; g.beginPath(); g.arc(bx, by, 1.7 * u, 0, TAU); g.fill();
      g.fillStyle = "rgba(255,255,255,0.7)"; g.beginPath(); g.arc(bx - 0.5 * u, by - 0.5 * u, 0.6 * u, 0, TAU); g.fill();
    }
  }
  star(g, x, base - h * 0.9, 4.2 * u);
}

function star(g, x, y, r) {
  g.fillStyle = "#ffd84a"; g.beginPath();
  for (let i = 0; i < 10; i++) { const a = -Math.PI / 2 + i * Math.PI / 5, rr = i % 2 ? r * 0.45 : r; g.lineTo(x + Math.cos(a) * rr, y + Math.sin(a) * rr); }
  g.fill();
}

function snowman(g, x, base, h, u, rnd) {
  const r1 = h * 0.24, r2 = h * 0.18, r3 = h * 0.13;
  const y1 = base - r1, y2 = y1 - r1 - r2 * 0.75, y3 = y2 - r2 - r3 * 0.75;
  for (const [yy, r] of [[y1, r1], [y2, r2], [y3, r3]]) {
    const gr = g.createRadialGradient(x - r * 0.3, yy - r * 0.3, r * 0.1, x, yy, r);
    gr.addColorStop(0, "#ffffff"); gr.addColorStop(1, "#c9d4e2");
    g.fillStyle = gr; g.beginPath(); g.arc(x, yy, r, 0, TAU); g.fill();
  }
  // Stick arms.
  g.strokeStyle = "#4a2e16"; g.lineWidth = 1.3 * u; g.lineCap = "round";
  for (const s of [-1, 1]) { g.beginPath(); g.moveTo(x + s * r2 * 0.8, y2); g.lineTo(x + s * r2 * 2.1, y2 - r2 * 0.9); g.moveTo(x + s * r2 * 1.7, y2 - r2 * 0.6); g.lineTo(x + s * r2 * 1.9, y2 - r2 * 1.2); g.stroke(); }
  // Coal buttons and eyes, carrot nose.
  g.fillStyle = "#1a1714";
  for (let k = 0; k < 3; k++) { g.beginPath(); g.arc(x, y2 - r2 * 0.5 + k * r2 * 0.45, 1.1 * u, 0, TAU); g.fill(); }
  for (const s of [-1, 1]) { g.beginPath(); g.arc(x + s * r3 * 0.35, y3 - r3 * 0.2, 1 * u, 0, TAU); g.fill(); }
  g.fillStyle = "#f07a1a"; g.beginPath(); g.moveTo(x, y3); g.lineTo(x + r3 * 1.1, y3 + r3 * 0.15); g.lineTo(x, y3 + r3 * 0.25); g.fill();
  // Red scarf, like the explorer's, and a top hat.
  g.fillStyle = "#c63b2b"; g.fillRect(x - r3 * 1.1, y3 + r3 * 0.7, r3 * 2.2, r3 * 0.35); g.fillRect(x + r3 * 0.4, y3 + r3 * 0.8, r3 * 0.35, r3 * 1.1);
  g.fillStyle = "#1d1a18"; g.fillRect(x - r3 * 1.05, y3 - r3 * 0.95, r3 * 2.1, r3 * 0.22); g.fillRect(x - r3 * 0.7, y3 - r3 * 1.9, r3 * 1.4, r3 * 1);
}

function presents(g, x, base, u, rnd) {
  const cols = [["#c63b2b", "#ffd84a"], ["#2f7a44", "#f4efe4"], ["#2a5aa8", "#ffd84a"]];
  let px = x + 14 * u;
  for (const [box, rib] of cols) {
    const w = (7 + rnd() * 5) * u, h = (6 + rnd() * 5) * u;
    g.fillStyle = box; g.fillRect(px, base - h, w, h);
    g.fillStyle = rib; g.fillRect(px + w / 2 - 0.8 * u, base - h, 1.6 * u, h); g.fillRect(px, base - h * 0.6, w, 1.4 * u);
    g.beginPath(); g.ellipse(px + w / 2 - 1.6 * u, base - h - 1 * u, 1.8 * u, 1 * u, -0.5, 0, TAU); g.ellipse(px + w / 2 + 1.6 * u, base - h - 1 * u, 1.8 * u, 1 * u, 0.5, 0, TAU); g.fill();
    px += w + 2 * u;
  }
}

function fairyLights(g, x, y, span, u, rnd) {
  const sag = span * 0.16;
  g.strokeStyle = "rgba(30,40,24,0.9)"; g.lineWidth = 0.8 * u;
  g.beginPath(); g.moveTo(x, y); g.quadraticCurveTo(x + span / 2, y + sag * 2, x + span, y); g.stroke();
  for (let k = 1; k < 12; k++) {
    const t = k / 12, bx = x + span * t, by = y + sag * 4 * t * (1 - t) + 1.5 * u, col = BULBS[k % BULBS.length];
    const gl = g.createRadialGradient(bx, by, 0, bx, by, 6 * u); gl.addColorStop(0, col + "aa"); gl.addColorStop(1, col + "00");
    g.fillStyle = gl; g.beginPath(); g.arc(bx, by, 6 * u, 0, TAU); g.fill();
    g.fillStyle = col; g.beginPath(); g.ellipse(bx, by, 1.2 * u, 1.8 * u, 0, 0, TAU); g.fill();
  }
}

function wreath(g, x, y, r, u) {
  g.strokeStyle = "#245a30"; g.lineWidth = r * 0.55; g.beginPath(); g.arc(x, y, r, 0, TAU); g.stroke();
  g.strokeStyle = "#2f7a3e"; g.lineWidth = r * 0.25; g.beginPath(); g.arc(x, y, r * 0.95, 0, TAU); g.stroke();
  g.fillStyle = "#d8352a";
  for (let k = 0; k < 7; k++) { const a = k * TAU / 7; g.beginPath(); g.arc(x + Math.cos(a) * r, y + Math.sin(a) * r, 1.3 * u, 0, TAU); g.fill(); }
  g.beginPath(); g.moveTo(x, y + r); g.lineTo(x - 4 * u, y + r + 5 * u); g.lineTo(x - 1 * u, y + r + 5 * u); g.closePath(); g.fill();
  g.beginPath(); g.moveTo(x, y + r); g.lineTo(x + 4 * u, y + r + 5 * u); g.lineTo(x + 1 * u, y + r + 5 * u); g.closePath(); g.fill();
}

/** Santa's sleigh and four reindeer, flying right, small against the sky. */
export function sleigh(g, x, y, u) {
  g.save(); g.translate(x, y);
  // Reindeer in a line ahead, with the harness.
  g.strokeStyle = "rgba(60,30,14,0.9)"; g.lineWidth = 0.7 * u;
  g.beginPath(); g.moveTo(14 * u, -2 * u); g.lineTo(78 * u, -8 * u); g.stroke();
  for (let k = 0; k < 4; k++) {
    const rx = 26 * u + k * 15 * u, ry = -3 * u - k * 1.6 * u;
    g.fillStyle = "#7a4a26";
    g.beginPath(); g.ellipse(rx, ry, 5 * u, 2.2 * u, -0.1, 0, TAU); g.fill();          // body
    g.beginPath(); g.ellipse(rx + 5.5 * u, ry - 2.6 * u, 1.8 * u, 1.3 * u, -0.4, 0, TAU); g.fill(); // head
    g.strokeStyle = "#7a4a26"; g.lineWidth = 1 * u;
    g.beginPath(); g.moveTo(rx + 4 * u, ry - 1 * u); g.lineTo(rx + 5 * u, ry - 2.4 * u); g.stroke(); // neck
    g.lineWidth = 0.8 * u; g.beginPath();                                               // legs, mid-gallop
    g.moveTo(rx - 3 * u, ry + 1 * u); g.lineTo(rx - 6 * u, ry + 4 * u); g.moveTo(rx - 2 * u, ry + 1.5 * u); g.lineTo(rx - 4 * u, ry + 5 * u);
    g.moveTo(rx + 3 * u, ry + 1 * u); g.lineTo(rx + 6 * u, ry + 3 * u); g.moveTo(rx + 2 * u, ry + 1.5 * u); g.lineTo(rx + 5 * u, ry + 4.5 * u); g.stroke();
    g.strokeStyle = "#e8d2a6"; g.lineWidth = 0.6 * u; g.beginPath();                    // antlers
    g.moveTo(rx + 5.5 * u, ry - 3.6 * u); g.lineTo(rx + 4.5 * u, ry - 6.5 * u); g.lineTo(rx + 3.2 * u, ry - 7 * u);
    g.moveTo(rx + 4.9 * u, ry - 5.2 * u); g.lineTo(rx + 6.2 * u, ry - 6.6 * u); g.stroke();
    if (k === 3) { g.fillStyle = "#ff3a2a"; g.beginPath(); g.arc(rx + 7.3 * u, ry - 2.4 * u, 1 * u, 0, TAU); g.fill(); } // the red nose leads
  }
  // The sleigh.
  g.fillStyle = "#b8231c";
  g.beginPath(); g.moveTo(-14 * u, -8 * u); g.quadraticCurveTo(-16 * u, 2 * u, -6 * u, 2 * u); g.lineTo(10 * u, 2 * u); g.quadraticCurveTo(15 * u, 1 * u, 14 * u, -4 * u);
  g.lineTo(4 * u, -3 * u); g.lineTo(-2 * u, -9 * u); g.closePath(); g.fill();
  g.strokeStyle = "#e0b040"; g.lineWidth = 1 * u;
  g.beginPath(); g.moveTo(-15 * u, 5 * u); g.lineTo(13 * u, 5 * u); g.quadraticCurveTo(18 * u, 5 * u, 17 * u, 1 * u); g.stroke();  // runner
  g.beginPath(); g.moveTo(-8 * u, 2 * u); g.lineTo(-8 * u, 5 * u); g.moveTo(8 * u, 2 * u); g.lineTo(8 * u, 5 * u); g.stroke();
  // Santa: red suit, white trim and beard, hat with a bobble; a sack behind him.
  g.fillStyle = "#6b4a2a"; g.beginPath(); g.ellipse(-9 * u, -10 * u, 5 * u, 4.5 * u, 0, 0, TAU); g.fill();
  g.fillStyle = "#d42a22"; g.beginPath(); g.ellipse(0, -9 * u, 4.2 * u, 4.6 * u, 0, 0, TAU); g.fill();
  g.fillStyle = "#f6d2b0"; g.beginPath(); g.arc(1 * u, -15.5 * u, 2.4 * u, 0, TAU); g.fill();
  g.fillStyle = "#ffffff"; g.beginPath(); g.ellipse(1.8 * u, -13.6 * u, 2.6 * u, 2.4 * u, 0, 0, TAU); g.fill();
  g.fillStyle = "#d42a22"; g.beginPath(); g.moveTo(-1.6 * u, -17 * u); g.lineTo(3.4 * u, -17 * u); g.lineTo(-3.5 * u, -21 * u); g.closePath(); g.fill();
  g.fillStyle = "#ffffff"; g.fillRect(-1.8 * u, -17.6 * u, 5.4 * u, 1.3 * u); g.beginPath(); g.arc(-3.6 * u, -21 * u, 1.1 * u, 0, TAU); g.fill();
  g.strokeStyle = "#d42a22"; g.lineWidth = 1.4 * u; g.beginPath(); g.moveTo(2.5 * u, -10 * u); g.lineTo(9 * u, -6.5 * u); g.stroke(); // arm on the reins
  g.restore();
}
