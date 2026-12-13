// The explorer's body, drawn over the skeleton in runner.js.
// Every limb is a tapered, shaded form built from its bones (thigh, calf, forearm, a torso with
// chest and back curves), lit by the zone's key light with a rim light on the shadow side.
// Proportions are in u (1/100 of standing height), as in runner.js.

const TAU = Math.PI * 2;
const clamp = (x, a, b) => Math.max(a, Math.min(b, x));
const lerp = (a, b, k) => a + (b - a) * k;
const rgbOf = hex => { const n = parseInt(hex.slice(1), 16); return [(n >> 16) & 255, (n >> 8) & 255, n & 255]; };
const cache = new Map();
const rgb = hex => { let c = cache.get(hex); if (!c) { c = rgbOf(hex); cache.set(hex, c); } return c; };

export const LIGHT_DEFAULT = { dx: 0.45, dy: -0.89, tint: [255, 240, 220], tk: 0.1, rim: [255, 235, 200], ra: 0.3, amb: 1 };

/** A colour function for this frame: base colour x brightness, tinted by the light, faded to a silhouette. */
function toner(L, sil) {
  const k = [0, 1, 2].map(i => 1 - L.tk + L.tk * L.tint[i] / 215);
  return (hex, f = 1, a = 1) => {
    const c = rgb(hex), m = f * L.amb;
    const v = c.map((x, i) => Math.round(clamp(lerp(x * m * k[i], 11, sil), 0, 255)));
    return a < 1 ? `rgba(${v[0]},${v[1]},${v[2]},${a})` : `rgb(${v[0]},${v[1]},${v[2]})`;
  };
}

/** A closed path through the midpoints of `pts`, so every corner is rounded. */
function smoothPath(g, pts) {
  const n = pts.length;
  g.beginPath();
  g.moveTo((pts[n - 1][0] + pts[0][0]) / 2, (pts[n - 1][1] + pts[0][1]) / 2);
  for (let i = 0; i < n; i++) {
    const a = pts[i], b = pts[(i + 1) % n];
    g.quadraticCurveTo(a[0], a[1], (a[0] + b[0]) / 2, (a[1] + b[1]) / 2);
  }
  g.closePath();
}
function smoothLine(g, pts) {
  g.beginPath(); g.moveTo(pts[0][0], pts[0][1]);
  for (let i = 1; i < pts.length - 1; i++) g.quadraticCurveTo(pts[i][0], pts[i][1], (pts[i][0] + pts[i + 1][0]) / 2, (pts[i][1] + pts[i + 1][1]) / 2);
  const z = pts[pts.length - 1]; g.lineTo(z[0], z[1]);
}

/**
 * A limb segment: a tube along `pts` ({x, y, f, b}: centre and the half-widths on its front and back
 * side, in u), shaded across its width from the light, with a rim on the side away from it.
 */
function tube(g, pts, u, color, dark, F) {
  const n = pts.length, fr = [], bk = [];
  let nx = 0, ny = 0;
  for (let i = 0; i < n; i++) {
    const a = pts[Math.max(0, i - 1)], c = pts[Math.min(n - 1, i + 1)];
    let tx = c.x - a.x, ty = c.y - a.y; const d = Math.hypot(tx, ty) || 1; tx /= d; ty /= d;
    nx += ty; ny += -tx;
    const p = pts[i];
    fr.push([p.x + ty * p.f * u, p.y - tx * p.f * u]); bk.push([p.x - ty * p.b * u, p.y + tx * p.b * u]);
  }
  const l = Math.hypot(nx, ny) || 1; nx /= l; ny /= l;
  smoothPath(g, fr.concat(bk.slice().reverse()));
  if (F.sil > 0.98) { g.fillStyle = F.T(color); g.fill(); return; }
  const m = pts[n >> 1], w = Math.max(m.f, m.b) * u, s = nx * F.L.dx + ny * F.L.dy;
  // Lit edge, body colour, core shadow, then a soft rim of back light right at the shadow edge.
  const gr = g.createLinearGradient(m.x + nx * w, m.y + ny * w, m.x - nx * w, m.y - ny * w);
  const rim = (k, at) => gr.addColorStop(at, F.T(color, dark * (0.86 - 0.3 * Math.abs(s)) + k));
  if (s >= 0) {
    gr.addColorStop(0, F.T(color, dark * (1.04 + 0.3 * s))); gr.addColorStop(0.45, F.T(color, dark * 0.98));
    rim(0, 0.82); gr.addColorStop(1, rimTone(F, color, dark * (0.86 - 0.3 * s)));
  } else {
    gr.addColorStop(0, rimTone(F, color, dark * (0.86 + 0.3 * s))); rim(0, 0.18);
    gr.addColorStop(0.55, F.T(color, dark * 0.98)); gr.addColorStop(1, F.T(color, dark * (1.04 - 0.3 * s)));
  }
  g.fillStyle = gr; g.fill();
}
/** The shadow-side colour brightened towards the rim light. */
function rimTone(F, color, f) {
  const k = F.L.ra * (1 - F.sil) * 0.9;
  const c = F.T(color, f).match(/\d+/g).map(Number);
  return `rgb(${c.map((x, i) => Math.round(x + (F.L.rim[i] - x) * k)).join(",")})`;
}

/** Shaded ellipse (hands, the seat of the trousers, the satchel's bulk). */
function blobShape(g, x, y, rx, ry, rot, color, dark, F) {
  g.beginPath(); g.ellipse(x, y, rx, ry, rot, 0, TAU);
  if (F.sil > 0.98) { g.fillStyle = F.T(color); g.fill(); return; }
  const r = Math.max(rx, ry), gr = g.createRadialGradient(x + F.L.dx * r * 0.45, y + F.L.dy * r * 0.45, r * 0.1, x, y, r * 1.1);
  gr.addColorStop(0, F.T(color, dark * 1.18)); gr.addColorStop(1, F.T(color, dark * 0.78));
  g.fillStyle = gr; g.fill();
}

const dir = a => [Math.sin(a), Math.cos(a)];
const add = (p, d, k) => ({ x: p.x + d[0] * k, y: p.y + d[1] * k });

function drawLeg(g, F, hip, thigh, bend, sole, dark, near) {
  const { u, C } = F;
  const dT = dir(thigh), K = add(hip, dT, 23 * u), dS = dir(thigh - bend), A = add(K, dS, 23 * u);
  const kneeCap = 0.55 * clamp(bend / 1.4, 0, 1);
  // Boot: heel behind the ankle, sole along the foot's direction, toe cap in front.
  const fx = Math.sin(sole), fy = Math.cos(sole), ux = fy, uy = -fx;
  const P = (a, b) => [A.x + (fx * a + ux * b) * u, A.y + (fy * a + uy * b) * u];
  const boot = [P(-2.2, 3.6), P(-2.9, 0.8), P(-3.0, -1.4), P(-2.5, -2.3), P(5.0, -2.3), P(6.6, -1.5), P(6.5, 0.1), P(4.4, 1.1), P(2.6, 2.3), P(2.3, 3.6)];
  smoothPath(g, boot);
  g.fillStyle = F.T(C.boot, dark * 1.05); g.fill();
  if (F.sil < 0.98) {
    g.strokeStyle = F.T("#141010", 1); g.lineWidth = 1.1 * u; g.lineCap = "round";
    g.beginPath(); g.moveTo(...P(-2.6, -1.9)); g.lineTo(...P(5.6, -1.9)); g.stroke();               // sole
    g.fillStyle = F.T(C.boot, dark * 1.45, 0.55);
    g.beginPath(); g.ellipse(...P(5.2, -0.4), 1.4 * u, 0.8 * u, Math.PI / 2 - sole, 0, TAU); g.fill();  // toe cap shine
    if (near) {
      g.strokeStyle = F.T("#8a7458", dark, 0.8); g.lineWidth = 0.45 * u;
      for (let k = 0; k < 3; k++) { g.beginPath(); g.moveTo(...P(1.2 + k * 1.1, 2.6 - k * 0.6)); g.lineTo(...P(2.2 + k * 1.1, 2.0 - k * 0.6)); g.stroke(); }
    }
  }
  // Boot shaft up the lower shin, trousers bloused over its top.
  tube(g, [add(K, dS, 12.5 * u), add(K, dS, 18 * u), { ...A, f: 2.6, b: 2.7 }].map((p, i) => ({ ...p, f: [3.0, 2.7, 2.6][i], b: [3.1, 2.8, 2.7][i] })), u, C.boot, dark, F);
  tube(g, [{ ...K, f: 3.5, b: 3.5 }, { ...add(K, dS, 5 * u), f: 3.3, b: 3.9 }, { ...add(K, dS, 10.5 * u), f: 3.2, b: 3.4 }, { ...add(K, dS, 13.5 * u), f: 3.5, b: 3.5 }], u, C.trousers, dark * 0.95, F);
  tube(g, [{ ...add(hip, dT, -3 * u), f: 5.2, b: 5.5 }, { ...add(hip, dT, 6 * u), f: 5.0, b: 5.0 }, { ...add(hip, dT, 15 * u), f: 4.4, b: 4.2 }, { ...K, f: 3.6 + kneeCap, b: 3.5 }, { ...add(K, dT, 1.6 * u), f: 3.2, b: 3.2 }], u, C.trousers, dark, F);
  if (F.sil < 0.98) {
    // The fabric bunches behind a bent knee.
    if (bend > 0.5) {
      const nb = [-Math.cos(thigh), Math.sin(thigh)], kb = add(K, nb, 2.2 * u);
      g.strokeStyle = F.T(C.trousers, dark * 0.6, 0.7 * clamp((bend - 0.5) * 1.5, 0, 1)); g.lineWidth = 0.6 * u;
      g.beginPath(); g.moveTo(kb.x, kb.y); g.quadraticCurveTo(kb.x - dT[0] * 3 * u + nb[0] * 0.8 * u, kb.y - dT[1] * 3 * u + nb[1] * 0.8 * u, kb.x - dT[0] * 6 * u, kb.y - dT[1] * 6 * u); g.stroke();
    }
    if (near) {
      // Cargo pocket on the outside of the thigh.
      const c = add(hip, dT, 11 * u);
      g.save(); g.translate(c.x, c.y); g.rotate(-thigh);
      g.fillStyle = F.T(C.trousers, dark * 0.86); g.beginPath(); g.roundRect(-2.8 * u, -2.6 * u, 5.6 * u, 6.2 * u, 0.8 * u); g.fill();
      g.fillStyle = F.T(C.trousers, dark * 1.08); g.beginPath(); g.roundRect(-3 * u, -2.9 * u, 6 * u, 2.2 * u, 0.6 * u); g.fill();
      g.restore();
    }
  }
  return A;
}

function drawArm(g, F, S, upper, bend, dark, near) {
  const { u, C } = F;
  const dU = dir(upper), E = add(S, dU, 16 * u), dF = dir(upper + bend), Wr = add(E, dF, 15 * u);
  // Forearm (sleeves rolled up), then the fist, then the sleeve and its rolled cuff over the elbow.
  tube(g, [{ ...add(E, dF, -1 * u), f: 2.4, b: 2.4 }, { ...add(E, dF, 4 * u), f: 2.6, b: 2.3 }, { ...add(E, dF, 10 * u), f: 2.1, b: 1.95 }, { ...Wr, f: 1.7, b: 1.6 }], u, C.skin, dark, F);
  const hx = Wr.x + dF[0] * 2 * u, hy = Wr.y + dF[1] * 2 * u, ang = Math.atan2(dF[1], dF[0]);
  g.save(); g.translate(hx, hy); g.rotate(ang);
  g.beginPath(); g.roundRect(-2.4 * u, -2.1 * u, 4.9 * u, 4.2 * u, 1.7 * u);
  if (F.sil > 0.98) g.fillStyle = F.T(C.skin);
  else { const hg = g.createLinearGradient(0, -2.1 * u, 0, 2.1 * u); hg.addColorStop(0, F.T(C.skin, dark * 1.12)); hg.addColorStop(1, F.T(C.skin, dark * 0.8)); g.fillStyle = hg; }
  g.fill(); g.restore();
  if (F.sil < 0.98) {
    const nx = -dF[1], ny = dF[0];
    g.fillStyle = F.T(C.skin, dark * 1.05); g.beginPath(); g.ellipse(hx + nx * 1.6 * u - dF[0] * 0.4 * u, hy + ny * 1.6 * u - dF[1] * 0.4 * u, 1.3 * u, 0.8 * u, ang, 0, TAU); g.fill();
    g.strokeStyle = F.T(C.skin, dark * 0.62, 0.8); g.lineWidth = 0.45 * u;
    g.beginPath(); g.arc(hx, hy, 1.7 * u, ang - 0.9, ang + 0.9); g.stroke();             // knuckles
  }
  tube(g, [{ ...add(S, dU, -3 * u), f: 4.0, b: 4.0 }, { ...add(S, dU, 4 * u), f: 3.6, b: 3.8 }, { ...add(S, dU, 12 * u), f: 3.0, b: 3.0 }, { ...E, f: 2.9, b: 2.9 }], u, C.shirt, dark, F);
  tube(g, [{ ...add(E, dF, -0.6 * u), f: 3.1, b: 3.1 }, { ...add(E, dF, 1.6 * u), f: 3.2, b: 3.2 }, { ...add(E, dF, 3.4 * u), f: 3.0, b: 3.0 }], u, C.shirt, dark * 1.08, F);
  if (F.sil < 0.98 && near) {
    const c = add(E, dF, 1.5 * u), nx = -dF[1], ny = dF[0];
    g.strokeStyle = F.T(C.shirtDark, dark * 0.9, 0.8); g.lineWidth = 0.5 * u;
    g.beginPath(); g.moveTo(c.x + nx * 3 * u, c.y + ny * 3 * u); g.lineTo(c.x - nx * 3 * u, c.y - ny * 3 * u); g.stroke();
  }
  return { E, hand: { x: hx, y: hy } };
}

function hull(points) {
  const p = points.slice().sort((a, b) => a[0] - b[0] || a[1] - b[1]);
  const cross = (o, a, b) => (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0]);
  const lo = [], up = [];
  for (const q of p) { while (lo.length > 1 && cross(lo[lo.length - 2], lo[lo.length - 1], q) <= 0) lo.pop(); lo.push(q); }
  for (let i = p.length - 1; i >= 0; i--) { const q = p[i]; while (up.length > 1 && cross(up[up.length - 2], up[up.length - 1], q) <= 0) up.pop(); up.push(q); }
  return lo.slice(0, -1).concat(up.slice(0, -1));
}

// The face in profile: x forward, y down, in head radii, on the centre line.
const PROFILE = [[0.6, -0.62], [0.8, -0.24], [0.76, -0.08], [1.0, 0.17], [0.82, 0.27], [0.85, 0.37], [0.79, 0.48], [0.84, 0.62], [0.62, 0.83], [0.2, 0.82], [-0.25, 0.5]];

/** The head, turned by `yaw` (0 facing the way he runs, PI looking straight back past the camera). */
function drawHead(g, F, C0, tilt, yaw, expr) {
  const { u, C } = F, r = 7.5 * u, c = Math.cos(yaw), s = Math.sin(yaw);
  const X = (x, z) => (x * c - z * s) * r, D = (x, z) => x * s + z * c;   // screen x, and depth (+ toward camera)
  g.save(); g.translate(C0.x, C0.y); g.rotate(tilt);
  // Skull, cheeks and jaw from a handful of points, plus the profile line when side-on.
  const pts = [];
  for (let k = 0; k < 16; k++) { const a = k / 16 * TAU; pts.push([(-0.08 * c * r) + Math.cos(a) * 0.93 * r, -0.08 * r + Math.sin(a) * 0.93 * r]); }
  for (const [x, z, y] of [[0.45, 0.62, 0.3], [0.45, -0.62, 0.3], [0.35, 0.5, 0.66], [0.35, -0.5, 0.66], [0.6, 0, 0.82], [0.2, 0, 0.82]]) pts.push([X(x, z), y * r]);
  const H = hull(pts);
  // The profile (brow, nose, lips, chin) only shows side-on; it shrinks away as the face turns to camera.
  const prof = Math.abs(c) > 0.2 ? [[X(0.1, 0), -0.6 * r], ...PROFILE.map(([x, y]) => [X(x, 0), y * r]), [X(-0.2, 0), 0.2 * r]] : null;
  const fillBoth = style => {
    g.fillStyle = style;
    smoothPath(g, H); g.fill();
    if (prof) { g.beginPath(); prof.forEach(([x, y], i) => i ? g.lineTo(x, y) : g.moveTo(x, y)); g.closePath(); g.fill(); }
  };
  if (F.sil > 0.98) { fillBoth(F.T(C.skin)); g.restore(); return; }
  const gr = g.createRadialGradient(F.L.dx * r * 0.5, F.L.dy * r * 0.5, r * 0.15, 0, 0.1 * r, r * 1.25);
  gr.addColorStop(0, F.T(C.skin, 1.16)); gr.addColorStop(0.6, F.T(C.skin, 0.98)); gr.addColorStop(1, F.T(C.skin, 0.74));
  fillBoth(gr);
  g.save(); smoothPath(g, H); g.clip();
  // Hair: the nape and above the ear, on the side away from the face.
  const ac = Math.abs(c);
  // A big circle set behind the skull: where it overlaps the head is the hairline at the back
  // (side-on) or along the top (face to camera).
  g.fillStyle = F.T(C.hair, 1);
  g.beginPath(); g.arc(-1.22 * c * r, lerp(-1.62, -0.12, ac) * r, 1.0 * r, 0, TAU); g.fill();
  // The brim's shadow across the brow, deeper when the sun is high.
  const sh = g.createLinearGradient(0, -0.62 * r, 0, -0.05 * r);
  sh.addColorStop(0, "rgba(30,15,5,0.3)"); sh.addColorStop(0.55, "rgba(30,15,5,0.1)"); sh.addColorStop(1, "rgba(30,15,5,0)");
  g.fillStyle = sh; g.fillRect(-1.2 * r, -1.2 * r, 2.4 * r, 1.25 * r);
  g.restore();
  // Ear, on the near side while it faces the camera.
  if (D(-0.12, 0.88) > -0.15) {
    const ex = X(-0.12, 0.88);
    g.fillStyle = F.T(C.skin, 0.86); g.beginPath(); g.ellipse(ex, 0.08 * r, 0.2 * r, 0.27 * r, 0.15, 0, TAU); g.fill();
    g.strokeStyle = F.T(C.skin, 0.62); g.lineWidth = 0.35 * u; g.beginPath(); g.arc(ex + 0.03 * r, 0.08 * r, 0.12 * r, -1.2, 1.6); g.stroke();
  }
  if (F.sil < 0.5) {
    // Eyes: whites and pupils, wider when the boulder is close; brows pinch with effort.
    const wide = expr.wide, fwd = Math.sign(c) || 1;
    for (const z of [0.32, -0.32]) {
      if (D(0.6, z) < 0.08) continue;
      const ex = X(0.6, z), ey = -0.1 * r, foreshort = clamp(Math.abs(D(0.6, z)) * 1.4, 0.35, 1);
      g.fillStyle = "#f2ebe0"; g.beginPath(); g.ellipse(ex, ey, 0.16 * r * foreshort, 0.12 * r * wide, 0, 0, TAU); g.fill();
      g.fillStyle = "#1b120c"; g.beginPath(); g.arc(ex + fwd * 0.05 * r * ac, ey + 0.01 * r, 0.075 * r, 0, TAU); g.fill();
      g.strokeStyle = F.T(C.hair, 1, 0.9); g.lineWidth = 0.55 * u; g.lineCap = "round";
      const pinch = expr.brow * 0.08 * r;
      g.beginPath(); g.moveTo(ex - 0.2 * r * foreshort, ey - 0.2 * r + (z > 0 ? 0 : pinch)); g.lineTo(ex + 0.2 * r * foreshort, ey - 0.2 * r + (z > 0 ? pinch : 0)); g.stroke();
    }
    // Mouth: a line at rest, open and gasping when flat out.
    if (D(0.78, 0) > -0.3) {
      const mx = X(0.74, 0), w = (0.1 + 0.22 * Math.abs(s)) * r, h = 0.03 * r + expr.gasp * 0.12 * r;
      g.fillStyle = "#4a2018"; g.beginPath(); g.ellipse(mx - fwd * 0.04 * r * ac, 0.5 * r, w * 0.6, h, 0, 0, TAU); g.fill();
    }
    // Nose shadow when he faces the camera.
    if (Math.abs(s) > 0.5) { g.fillStyle = F.T(C.skin, 0.72, 0.8); g.beginPath(); g.ellipse(X(0.95, 0), 0.24 * r, 0.1 * r, 0.06 * r, 0, 0, TAU); g.fill(); }
  }
  g.restore();
}

/** The sun helmet, drawn centred on the head at (x, y), tilted by `a`. Also used for the dropped hat. */
export function drawHat(g, x, y, a, u, col = c => c, L = LIGHT_DEFAULT) {
  g.save(); g.translate(x, y); g.rotate(a);
  const r = 7.5 * u, T = typeof col === "function" ? col : c => c;
  const hat = "#d9c79c", shadeC = "#a8956a", band = "#5a4330";
  // Brim: a thin ellipse, lit on top and dark underneath.
  g.fillStyle = T(shadeC === "#a8956a" ? "#6e5f40" : shadeC);
  g.beginPath(); g.ellipse(0, -r * 0.1, r * 1.78, r * 0.25, 0, 0, TAU); g.fill();
  const bg = g.createLinearGradient(0, -r * 0.45, 0, r * 0.1);
  bg.addColorStop(0, T(hat)); bg.addColorStop(1, T(shadeC));
  g.fillStyle = bg; g.beginPath(); g.ellipse(0, -r * 0.16, r * 1.72, r * 0.19, 0, 0, TAU); g.fill();
  // Crown: a dome lit from the key light, with stitched panels.
  const dome = g.createRadialGradient(-r * 0.15 + L.dx * r * 0.5, -r * 0.75 + L.dy * r * 0.3, r * 0.1, 0, -r * 0.35, r * 1.3);
  dome.addColorStop(0, T("#f0e4c0")); dome.addColorStop(0.55, T(hat)); dome.addColorStop(1, T(shadeC));
  g.fillStyle = dome; g.beginPath(); g.ellipse(0, -r * 0.3, r * 1.12, r * 0.98, 0, Math.PI, TAU); g.closePath(); g.fill();
  g.strokeStyle = T("#8a7a55"); g.lineWidth = Math.max(0.5, 0.35 * u);
  g.beginPath(); g.ellipse(0, -r * 0.3, r * 0.42, r * 0.96, 0, Math.PI, TAU); g.stroke();
  g.beginPath(); g.moveTo(0, -r * 1.28); g.lineTo(0, -r * 0.35); g.stroke();
  // Band, and the vent button on top.
  const bd = g.createLinearGradient(0, -r * 0.64, 0, -r * 0.32);
  bd.addColorStop(0, T("#6e5540")); bd.addColorStop(1, T("#3e2e20"));
  g.fillStyle = bd; g.beginPath(); g.roundRect(-r * 1.11, -r * 0.62, r * 2.22, r * 0.3, r * 0.08); g.fill();
  g.fillStyle = T("#c9b88e"); g.beginPath(); g.ellipse(0, -r * 1.28, r * 0.2, r * 0.1, 0, 0, TAU); g.fill();
  g.restore();
}

/** Ribbon of fabric through the scarf's verlet nodes, twisting as it flaps. */
function drawScarf(g, F, ax, ay, nodes, len, flutter) {
  const { u, C, t } = F, P = [];
  for (let i = 0; i < len; i++) P.push([ax + nodes[i].x * u, ay + nodes[i].y * u]);
  for (let i = 0; i < len - 1; i++) {
    const a = P[i], b = P[i + 1], tx = b[0] - a[0], ty = b[1] - a[1], d = Math.hypot(tx, ty) || 1;
    const nx = -ty / d, ny = tx / d;
    const tw0 = Math.cos(t * 11 - i * 0.9) * flutter, tw1 = Math.cos(t * 11 - (i + 1) * 0.9) * flutter;
    const w0 = (2.3 - 1.0 * i / len) * u * (0.4 + 0.6 * Math.abs(Math.cos(Math.asin(clamp(tw0, -1, 1))))), w1 = (2.3 - 1.0 * (i + 1) / len) * u * (0.4 + 0.6 * Math.abs(Math.cos(Math.asin(clamp(tw1, -1, 1)))));
    const lit = (tw0 + tw1) / 2;
    g.fillStyle = F.T(C.scarf, 0.66 + 0.24 * (lit + 1) + 0.06 * Math.sin(i * 1.7));
    g.beginPath();
    g.moveTo(a[0] + nx * w0, a[1] + ny * w0); g.lineTo(b[0] + nx * w1, b[1] + ny * w1);
    g.lineTo(b[0] - nx * w1, b[1] - ny * w1); g.lineTo(a[0] - nx * w0, a[1] - ny * w0); g.closePath(); g.fill();
    // Close the seam between quads.
    g.strokeStyle = g.fillStyle; g.lineWidth = 0.3 * u; g.stroke();
  }
}

/**
 * Draw the whole figure. R: { P (pose), x, floorY, u, sil, L (light), squash, mode, scarf, scarfLen,
 * bagA (satchel swing), hat, hatA, panic, effort, state, t, breath, C (colours), LEN, HIP_H }.
 * Returns where the head and the ankles ended up, in screen px.
 */
export function drawFigure(g, R) {
  const { P, u, LEN, C } = R;
  const F = { u, C, L: R.L, sil: R.sil, T: toner(R.L, R.sil), t: R.t };
  const hip = { x: R.x + P.dx * u, y: R.floorY - (R.HIP_H - P.bob - R.squash) * u };
  const up = [Math.sin(P.lean), -Math.cos(P.lean)], fw = [Math.cos(P.lean), Math.sin(P.lean)];
  const breathe = 1 + 0.035 * Math.sin(R.breath) * (0.4 + R.effort);
  const TP = (s, w) => [hip.x + up[0] * s * LEN.torso * u + fw[0] * w * u, hip.y + up[1] * s * LEN.torso * u + fw[1] * w * u];
  // The shoulders turn against the hips: the near shoulder comes forward with its arm.
  const twist = clamp((P.aF - P.aB) * 0.55, -1.6, 1.6);
  const shF = { x: TP(0.9, -0.4 + twist)[0], y: TP(0.9, -0.4 + twist)[1] };
  const shB = { x: TP(0.92, -0.8 - twist * 0.6)[0], y: TP(0.92, -0.8 - twist * 0.6)[1] };
  const neck = { x: hip.x + up[0] * (LEN.torso + LEN.neck) * u, y: hip.y + up[1] * (LEN.torso + LEN.neck) * u };
  const ha = P.lean + P.head;
  const headC = { x: neck.x + Math.sin(ha) * 6.2 * u, y: neck.y - Math.cos(ha) * 6.2 * u };
  const legHip = hip;   // a landing squash is already solved into the leg angles by the runner

  // Foot shadows, before anything else.
  if (R.mode === "foot" && R.sil < 0.98) {
    for (const [th, k] of [[P.tF, P.kF], [P.tB, P.kB]]) {
      const kx = Math.sin(th) * LEN.thigh + Math.sin(th - k) * LEN.shin, ky = Math.cos(th) * LEN.thigh + Math.cos(th - k) * LEN.shin;
      const ax = hip.x + kx * u, ay = hip.y + ky * u, h = clamp((R.floorY - ay) / u - 2, 0, 30);
      const a = 0.32 * (1 - h / 30);
      if (a > 0.01) { g.fillStyle = `rgba(0,0,0,${a})`; g.beginPath(); g.ellipse(ax + 2 * u, R.floorY + 0.4 * u, (5.5 - h * 0.08) * u, 1.3 * u, 0, 0, TAU); g.fill(); }
    }
  }

  // Back arm and back leg, in shade.
  const armB = drawArm(g, F, shB, P.aB + P.lean * 0.5, P.eB, 0.66, false);
  const ankB = drawLeg(g, F, legHip, P.tB, P.kB, P.fB, 0.7, false);

  // Scarf tail streaming from the back of the neck.
  const sa = TP(1.02, -1.5);
  drawScarf(g, F, sa[0], sa[1] + 1 * u, R.scarf, R.scarfLen, clamp(R.flutter, 0.15, 1));

  // Satchel on its strap, swinging behind the hip.
  const piv = TP(0.06, -5.2), bagA = R.bagA;
  const bx = piv[0] + Math.sin(bagA) * 4.5 * u, by = piv[1] + Math.cos(bagA) * 4.5 * u;
  g.save(); g.translate(bx, by); g.rotate(-bagA * 0.8 + P.lean * 0.3);
  g.beginPath(); g.roundRect(-4.8 * u, -3.2 * u, 9.6 * u, 7.4 * u, 1.8 * u);
  if (F.sil > 0.98) { g.fillStyle = F.T(C.bag); g.fill(); }
  else {
    const bgr = g.createLinearGradient(-4 * u, -4 * u, 4 * u, 4 * u);
    bgr.addColorStop(0, F.T(C.bag, 1.15)); bgr.addColorStop(1, F.T(C.bag, 0.7));
    g.fillStyle = bgr; g.fill();
    g.fillStyle = F.T(C.bag, 0.82); g.beginPath(); g.roundRect(-4.8 * u, -3.2 * u, 9.6 * u, 3.6 * u, [1.8 * u, 1.8 * u, 1 * u, 1 * u]); g.fill();
    g.fillStyle = F.T("#c9973f", 1); g.fillRect(-0.7 * u, 0, 1.4 * u, 1.3 * u);
  }
  g.restore();

  // Seat of the trousers, then the near leg, then the shirt over the top of it.
  blobShape(g, ...TP(-0.04, -0.3), 5.9 * u, 5.0 * u, -P.lean, C.trousers, 0.92, F);
  const ankF = drawLeg(g, F, legHip, P.tF, P.kF, P.fF, 1, true);

  const shirt = [[0.02, 5.3], [0.25, 5.0], [0.5, 5.5 * breathe], [0.7, 6.1 * breathe], [0.86, 5.5 * breathe], [0.97, 3.8], [1.04, 2.2],
                 [1.04, -2.0], [0.98, -4.4], [0.84, -5.8], [0.6, -5.4], [0.4, -4.7], [0.2, -4.9], [0.02, -5.6]].map(([s, w]) => TP(s, w));
  smoothPath(g, shirt);
  if (F.sil > 0.98) { g.fillStyle = F.T(C.shirt); g.fill(); }
  else {
    const s = fw[0] * F.L.dx + fw[1] * F.L.dy, a = TP(0.6, 6.5), b = TP(0.6, -6.5);
    const gr = g.createLinearGradient(a[0], a[1], b[0], b[1]);
    gr.addColorStop(0, F.T(C.shirt, 1.04 + 0.28 * s)); gr.addColorStop(0.5, F.T(C.shirt, 0.98)); gr.addColorStop(1, F.T(C.shirt, 0.84 - 0.28 * s));
    g.fillStyle = gr; g.fill();
    // Shade under the chest towards the belt.
    const lo = TP(0, 0), hi = TP(0.45, 0), vg = g.createLinearGradient(lo[0], lo[1], hi[0], hi[1]);
    vg.addColorStop(0, "rgba(20,12,6,0.28)"); vg.addColorStop(1, "rgba(20,12,6,0)");
    g.fillStyle = vg; g.fill();
    // Folds pulled by the turning shoulders, the button placket and a chest pocket.
    g.strokeStyle = F.T(C.shirtDark, 0.85, 0.55); g.lineWidth = 0.55 * u; g.lineCap = "round";
    smoothLine(g, [TP(0.84, -2.5 + twist * 0.5), TP(0.5, -0.8 + twist * 0.3), TP(0.12, 1.5)]); g.stroke();
    smoothLine(g, [TP(0.78, 1.8 + twist * 0.4), TP(0.48, 2.6), TP(0.2, 3.6)]); g.stroke();
    g.strokeStyle = F.T(C.shirtDark, 0.9, 0.7); g.lineWidth = 0.4 * u;
    smoothLine(g, [TP(0.12, 4.6), TP(0.5, 5.0 * breathe), TP(0.9, 4.8)]); g.stroke();
    const pk = TP(0.7, 2.6);
    g.save(); g.translate(pk[0], pk[1]); g.rotate(P.lean);
    g.fillStyle = F.T(C.shirt, 0.9); g.beginPath(); g.roundRect(-1.8 * u, -1.6 * u, 3.6 * u, 3.8 * u, 0.6 * u); g.fill();
    g.fillStyle = F.T(C.shirt, 1.08); g.beginPath(); g.roundRect(-1.9 * u, -1.8 * u, 3.8 * u, 1.4 * u, 0.5 * u); g.fill();
    g.restore();
  }
  // Belt, with a brass buckle.
  smoothPath(g, [TP(-0.03, -5.9), TP(-0.03, 5.5), TP(0.1, 5.3), TP(0.1, -5.2)]);
  g.fillStyle = F.T(C.belt, 1); g.fill();
  if (F.sil < 0.98) {
    const bk = TP(0.035, 4.5);
    g.save(); g.translate(bk[0], bk[1]); g.rotate(P.lean);
    g.strokeStyle = F.T("#c9973f", 1.1); g.lineWidth = 0.6 * u; g.strokeRect(-1.4 * u, -1.6 * u, 2.4 * u, 3.0 * u);
    g.restore();
  }
  // Strap across the chest to the satchel.
  const s0 = TP(0.97, 2.4), s1 = TP(0.08, -4.8);
  g.strokeStyle = F.T(C.strap, 1); g.lineWidth = 1.7 * u; g.lineCap = "butt";
  g.beginPath(); g.moveTo(...s0); g.lineTo(...s1); g.stroke();
  if (F.sil < 0.98) { g.strokeStyle = F.T(C.strap, 1.6, 0.6); g.lineWidth = 0.4 * u; g.beginPath(); g.moveTo(s0[0] + fw[0] * 0.5 * u, s0[1] + fw[1] * 0.5 * u); g.lineTo(s1[0] + fw[0] * 0.5 * u, s1[1] + fw[1] * 0.5 * u); g.stroke(); }

  // Neck, head, scarf knot, helmet.
  tube(g, [{ x: TP(0.95, 0.3)[0], y: TP(0.95, 0.3)[1], f: 2.5, b: 2.8 }, { x: neck.x, y: neck.y, f: 2.3, b: 2.6 }, { x: neck.x + Math.sin(ha) * 2 * u, y: neck.y - Math.cos(ha) * 2 * u, f: 2.2, b: 2.6 }], u, C.skin, 0.82, F);
  const yaw = P.look * Math.PI * 0.92;
  drawHead(g, F, headC, ha, yaw, { wide: 1 + R.panic * 0.5 + (R.state === "ready" ? 0.5 : 0), brow: R.panic + R.effort * 0.5, gasp: clamp(R.effort * 0.8 + R.panic * 0.4, 0, 1) * (0.6 + 0.4 * Math.sin(R.breath)) });
  const kn = TP(1.0, 0.6);
  blobShape(g, kn[0], kn[1], 5.2 * u, 3.0 * u, P.lean, C.scarf, 1, F);
  blobShape(g, kn[0] + fw[0] * 3.2 * u, kn[1] + fw[1] * 3.2 * u + 0.6 * u, 1.6 * u, 1.3 * u, P.lean, C.scarfDark, 1.1, F);
  const hatPos = { x: headC.x + Math.sin(ha) * 3.3 * u, y: headC.y - Math.cos(ha) * 3.3 * u, a: ha * 0.9 + R.hatA };
  if (R.hat) drawHat(g, hatPos.x, hatPos.y, hatPos.a, u, c => F.T(c), F.L);

  // Near arm last, in front of everything.
  const armF = drawArm(g, F, shF, P.aF + P.lean * 0.5, P.eF, 1, true);
  return { head: hatPos, feet: [ankF, ankB], hands: [armF.hand, armB.hand] };
}
