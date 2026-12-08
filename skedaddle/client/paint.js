// Painting helpers shared by the zones: offscreen canvases, noise textures, rock, foliage, sky.
// Everything here draws into a 2D context in CSS pixels; callers pre-render into tiles once.

export const TAU = Math.PI * 2;
export const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
export const lerp = (a, b, t) => a + (b - a) * t;
export const smoothstep = t => { t = clamp(t, 0, 1); return t * t * (3 - 2 * t); };
export const rgb = hex => { const n = parseInt(hex.slice(1), 16); return [(n >> 16) & 255, (n >> 8) & 255, n & 255]; };
export const mix = (a, b, t) => [0, 1, 2].map(i => a[i] + (b[i] - a[i]) * t);
/** A CSS colour from [r,g,b], scaled by brightness k. */
export const css = (c, a = 1, k = 1) =>
  `rgba(${Math.round(clamp(c[0] * k, 0, 255))},${Math.round(clamp(c[1] * k, 0, 255))},${Math.round(clamp(c[2] * k, 0, 255))},${a})`;

/** An offscreen canvas of w x h CSS pixels at `scale` device pixels per CSS pixel. */
export function layer(w, h, scale = 1) {
  const c = document.createElement("canvas");
  c.width = Math.max(1, Math.round(w * scale)); c.height = Math.max(1, Math.round(h * scale));
  const g = c.getContext("2d"); g.scale(scale, scale);
  return { c, g, w, h };
}

/** Draw fn at x, and again one tile-width to either side when the shape (radius r) crosses an edge. */
export function wrap(tw, x, r, fn) {
  fn(x);
  if (x - r < 0) fn(x + tw);
  if (x + r > tw) fn(x - tw);
}

// ---------- noise ----------
let grainTex = null;
/** Fine grain: grey pixels around mid-grey, for overlay blending. Built once. */
export function grain(rnd) {
  if (grainTex) return grainTex;
  const s = 192, c = document.createElement("canvas"); c.width = c.height = s;
  const g = c.getContext("2d"), img = g.createImageData(s, s);
  for (let i = 0; i < s * s; i++) {
    const v = 128 + (rnd() - 0.5) * 120;
    img.data[i * 4] = img.data[i * 4 + 1] = img.data[i * 4 + 2] = v; img.data[i * 4 + 3] = 255;
  }
  g.putImageData(img, 0, 0);
  grainTex = c;
  return c;
}

/** Soft blotches: a tiny random image scaled up with smoothing. Good for mottled stone, moss, haze. */
export function blotches(rnd, cells = 16) {
  const c = document.createElement("canvas"); c.width = c.height = cells;
  const g = c.getContext("2d"), img = g.createImageData(cells, cells);
  for (let i = 0; i < cells * cells; i++) {
    const v = rnd() * 255;
    img.data[i * 4] = img.data[i * 4 + 1] = img.data[i * 4 + 2] = v; img.data[i * 4 + 3] = 255;
  }
  g.putImageData(img, 0, 0);
  return c;
}

/** Overlay a texture over a region already painted, clipped to the current path if `clip` is set. */
export function texture(g, tex, x, y, w, h, op = "overlay", alpha = 0.35) {
  // Blend on a copy, then keep only what lands on pixels already painted, so grain never shows up
  // as noise in the transparent parts of a layer.
  const c = g.canvas, t = document.createElement("canvas");
  t.width = c.width; t.height = c.height;
  const tg = t.getContext("2d");
  tg.drawImage(c, 0, 0);
  tg.setTransform(g.getTransform());
  tg.globalCompositeOperation = op; tg.globalAlpha = alpha;
  tg.fillStyle = tg.createPattern(tex, "repeat"); tg.fillRect(x, y, w, h);
  tg.setTransform(1, 0, 0, 1, 0, 0); tg.globalAlpha = 1;
  tg.globalCompositeOperation = "destination-in"; tg.drawImage(c, 0, 0);
  g.save(); g.setTransform(1, 0, 0, 1, 0, 0);
  g.clearRect(0, 0, c.width, c.height); g.drawImage(t, 0, 0);
  g.restore();
}

// ---------- shapes ----------
/** An irregular closed blob around (cx, cy). */
export function blob(g, cx, cy, rx, ry, rnd, n = 11, jag = 0.22) {
  g.beginPath();
  const pts = [];
  for (let i = 0; i < n; i++) {
    const a = (i / n) * TAU, k = 1 - jag / 2 + rnd() * jag;
    pts.push([cx + Math.cos(a) * rx * k, cy + Math.sin(a) * ry * k]);
  }
  // Smooth through midpoints so the outline reads as rock, not a polygon.
  const mid = (p, q) => [(p[0] + q[0]) / 2, (p[1] + q[1]) / 2];
  let m = mid(pts[n - 1], pts[0]);
  g.moveTo(m[0], m[1]);
  for (let i = 0; i < n; i++) { const p = pts[i], q = pts[(i + 1) % n], mm = mid(p, q); g.quadraticCurveTo(p[0], p[1], mm[0], mm[1]); }
  g.closePath();
}

/** A lit rock: base colour, a highlight on the upper left, shadow underneath, a few cracks. */
export function rock(g, cx, cy, rx, ry, base, rnd, light = 1) {
  blob(g, cx, cy, rx, ry, rnd, 9, 0.3);
  const gr = g.createRadialGradient(cx - rx * 0.35, cy - ry * 0.45, rx * 0.1, cx, cy, Math.max(rx, ry) * 1.1);
  gr.addColorStop(0, css(base, 1, 1.35 * light)); gr.addColorStop(0.55, css(base, 1, 0.9 * light)); gr.addColorStop(1, css(base, 1, 0.45 * light));
  g.fillStyle = gr; g.fill();
  g.strokeStyle = css(base, 0.5, 0.35); g.lineWidth = Math.max(0.6, rx * 0.025);
  for (let k = 0; k < 2; k++) {
    if (rnd() < 0.5) continue;
    g.beginPath(); let x = cx + (rnd() - 0.5) * rx, y = cy - ry * 0.6;
    g.moveTo(x, y);
    for (let s = 0; s < 3; s++) { x += (rnd() - 0.5) * rx * 0.4; y += ry * 0.35; g.lineTo(x, y); }
    g.stroke();
  }
}

/** A single leaf: a pointed ellipse along angle `a`, with a midrib. */
export function leaf(g, x, y, len, wid, a, fill, rib = null) {
  const c = Math.cos(a), s = Math.sin(a), ex = x + c * len, ey = y + s * len;
  const nx = -s * wid, ny = c * wid;
  g.beginPath(); g.moveTo(x, y);
  g.quadraticCurveTo(x + c * len * 0.5 + nx, y + s * len * 0.5 + ny, ex, ey);
  g.quadraticCurveTo(x + c * len * 0.5 - nx, y + s * len * 0.5 - ny, x, y);
  g.fillStyle = fill; g.fill();
  if (rib) { g.strokeStyle = rib; g.lineWidth = Math.max(0.5, wid * 0.12); g.beginPath(); g.moveTo(x, y); g.lineTo(ex, ey); g.stroke(); }
}

/** A palm or fern frond: a curved stem with leaflets on both sides. */
export function frond(g, x, y, len, a, droop, cols, rnd, leaflets = 14, w = 1) {
  let px = x, py = y, ang = a;
  const step = len / leaflets;
  g.strokeStyle = cols[2] || cols[0]; g.lineWidth = Math.max(0.8, len * 0.018 * w); g.lineCap = "round";
  g.beginPath(); g.moveTo(px, py);
  const pts = [];
  for (let i = 0; i < leaflets; i++) {
    ang += droop / leaflets;
    px += Math.cos(ang) * step; py += Math.sin(ang) * step;
    g.lineTo(px, py); pts.push([px, py, ang, i]);
  }
  g.stroke();
  for (const [lx, ly, la, i] of pts) {
    const t = i / leaflets, ll = len * 0.32 * Math.sin(Math.PI * (0.15 + t * 0.85)) * (0.8 + rnd() * 0.4);
    const col = cols[(i + (rnd() < 0.3 ? 1 : 0)) % 2];
    leaf(g, lx, ly, ll, ll * 0.16 * w, la - 1.05 - rnd() * 0.3, col);
    leaf(g, lx, ly, ll, ll * 0.16 * w, la + 1.05 + rnd() * 0.3, col);
  }
}

/** A clump of broad leaves around a point: bushes, undergrowth. `pal` is an array of [r,g,b]. */
export function bush(g, x, y, r, pal, rnd, n = 40, light = 1) {
  for (let i = 0; i < n; i++) {
    const t = i / n;                                   // back to front: darker to lighter
    const a = -Math.PI / 2 + (rnd() - 0.5) * Math.PI * 1.15;
    const d = r * (0.25 + rnd() * 0.75);
    const lx = x + Math.cos(a) * d * 0.9, ly = y + Math.sin(a) * d * 0.75;
    const c = pal[Math.floor(rnd() * pal.length)];
    const k = (0.55 + t * 0.6) * light;
    leaf(g, lx, ly, r * (0.35 + rnd() * 0.3), r * (0.09 + rnd() * 0.07), a + (rnd() - 0.5) * 0.9, css(c, 1, k), css(c, 0.5, k * 0.6));
  }
}

/** A jungle tree trunk with bark, buttress roots and a canopy of leaf clumps. */
export function tree(g, x, baseY, h, trunkW, bark, pal, rnd, { canopy = true, light = 1, lean = 0 } = {}) {
  const topX = x + lean * h, topY = baseY - h;
  // Buttress roots.
  g.fillStyle = css(bark, 1, 0.7 * light);
  for (const side of [-1, 1]) {
    g.beginPath(); g.moveTo(x + side * trunkW * 0.3, baseY - h * 0.14);
    g.quadraticCurveTo(x + side * trunkW * 0.7, baseY - h * 0.03, x + side * trunkW * 1.6, baseY);
    g.lineTo(x, baseY); g.closePath(); g.fill();
  }
  // Trunk: lit left edge, dark right edge.
  const gr = g.createLinearGradient(x - trunkW / 2, 0, x + trunkW / 2, 0);
  gr.addColorStop(0, css(bark, 1, 1.15 * light)); gr.addColorStop(0.45, css(bark, 1, 0.85 * light)); gr.addColorStop(1, css(bark, 1, 0.45 * light));
  g.fillStyle = gr;
  g.beginPath(); g.moveTo(x - trunkW / 2, baseY); g.lineTo(topX - trunkW * 0.32, topY); g.lineTo(topX + trunkW * 0.32, topY); g.lineTo(x + trunkW / 2, baseY); g.fill();
  // Bark furrows.
  g.strokeStyle = css(bark, 0.55, 0.4 * light); g.lineWidth = Math.max(0.6, trunkW * 0.05);
  for (let k = 0; k < 5; k++) {
    const f = -0.35 + k * 0.17 + (rnd() - 0.5) * 0.05;
    g.beginPath(); g.moveTo(x + f * trunkW, baseY);
    g.bezierCurveTo(x + f * trunkW + (rnd() - 0.5) * trunkW * 0.2, baseY - h * 0.4, topX + f * trunkW * 0.6, topY + h * 0.3, topX + f * trunkW * 0.6, topY);
    g.stroke();
  }
  // Moss patches.
  for (let k = 0; k < 4; k++) {
    g.fillStyle = css(pal[0], 0.5, 0.8 * light);
    g.beginPath(); g.ellipse(lerp(x, topX, rnd()) + (rnd() - 0.5) * trunkW * 0.3, baseY - rnd() * h, trunkW * 0.25, trunkW * 0.5, 0, 0, TAU); g.fill();
  }
  if (canopy) {
    const cr = Math.max(trunkW * 3, h * 0.28);
    for (let k = 0; k < 6; k++) bush(g, topX + (rnd() - 0.5) * cr * 1.6, topY + (rnd() - 0.3) * cr * 0.5, cr * (0.5 + rnd() * 0.4), pal, rnd, 26, light * (0.75 + k * 0.05));
  }
}

/** A hanging vine with small leaves. */
export function vine(g, x, y0, len, rnd, col, leafCol, w = 1.4) {
  g.strokeStyle = col; g.lineWidth = w; g.lineCap = "round";
  g.beginPath(); g.moveTo(x, y0);
  const sway = (rnd() - 0.5) * len * 0.15;
  g.bezierCurveTo(x + sway, y0 + len * 0.3, x - sway, y0 + len * 0.7, x + sway * 0.3, y0 + len);
  g.stroke();
  for (let t = 0.1; t < 1; t += 0.07 + rnd() * 0.05) {
    const lx = x + sway * Math.sin(t * Math.PI) * 0.7, ly = y0 + len * t;
    leaf(g, lx, ly, w * (4 + rnd() * 4), w * 1.5, Math.PI / 2 + (rnd() < 0.5 ? -1 : 1) * (0.6 + rnd() * 0.6), leafCol);
  }
}

/** A soft cloud made of overlapping radial puffs, lit from above. */
export function cloud(g, x, y, w, h, rnd, lit, shade) {
  // Many soft puffs, bigger in the middle, with a flat shaded base: cumulus rather than bubbles.
  g.save();
  g.beginPath(); g.rect(x - w, y - h * 2, w * 2, h * 2.25); g.clip();
  for (let i = 0; i < 34; i++) {
    const f = (rnd() - 0.5), px = x + f * w, edge = 1 - Math.abs(f) * 1.6;
    const r = h * (0.25 + rnd() * 0.35) * (0.6 + edge * 0.6), py = y - r * (0.2 + rnd() * 0.5) * (0.5 + edge);
    const gr = g.createRadialGradient(px, py - r * 0.35, 0, px, py, r);
    gr.addColorStop(0, lit); gr.addColorStop(0.55, shade); gr.addColorStop(1, shade.replace(/[\d.]+\)$/, "0)"));
    g.fillStyle = gr; g.fillRect(px - r, py - r, r * 2, r * 2);
  }
  g.restore();
}

/** A ridge line across the tile (seamless), filled down to `bottomY`. */
export function ridge(g, tw, baseY, amp, bottomY, fill, rnd, octaves = [[3, 1], [7, 0.45], [19, 0.18]]) {
  const ph = octaves.map(() => rnd() * TAU);
  const yAt = x => baseY - amp * octaves.reduce((s, [f, a], i) => s + a * (0.5 + 0.5 * Math.sin(x / tw * TAU * f + ph[i])), 0) / octaves.reduce((s, [, a]) => s + a, 0);
  g.beginPath(); g.moveTo(0, bottomY);
  for (let x = 0; x <= tw; x += 4) g.lineTo(x, yAt(x));
  g.lineTo(tw, bottomY); g.closePath();
  g.fillStyle = fill; g.fill();
  return yAt;
}

/** Vertical linear gradient helper. */
export function vgrad(g, y0, y1, stops) {
  const gr = g.createLinearGradient(0, y0, 0, y1);
  for (const [t, c] of stops) gr.addColorStop(t, c);
  return gr;
}

/** A radial glow (for baked lights). */
export function glow(g, x, y, r, inner, outer = "rgba(0,0,0,0)") {
  const gr = g.createRadialGradient(x, y, 0, x, y, r);
  gr.addColorStop(0, inner); gr.addColorStop(1, outer);
  g.fillStyle = gr; g.fillRect(x - r, y - r, r * 2, r * 2);
}

/** Grass blades along a line, for verges and the savanna. */
export function grass(g, x0, x1, y, h, pal, rnd, density = 0.7, lean = 0.15) {
  for (let x = x0; x < x1; x += 1 / density) {
    const bh = h * (0.4 + rnd() * 0.8), c = pal[Math.floor(rnd() * pal.length)];
    const tip = x + (lean + (rnd() - 0.5) * 0.4) * bh;
    g.strokeStyle = c; g.lineWidth = 0.6 + rnd() * 1.1;
    g.beginPath(); g.moveTo(x, y + rnd() * 2); g.quadraticCurveTo(x, y - bh * 0.6, tip, y - bh); g.stroke();
  }
}
