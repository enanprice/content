// The sums behind the movement, kept apart from the drawing so they can be tested (test/motion.test.js).
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const STEP = 1 / 240, dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2], cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];

/**
 * The head's shape for the physics: the points that stick out furthest in each of 700 directions, its centre of mass and how hard
 * it is to turn about each axis. p: x, y, z of every vertex, in metres.
 */
export function hullOf(p, dirs = 700) {
  const used = new Set(), c = [0, 0, 0], lo = [9, 9, 9], hi = [-9, -9, -9]; let total = 0;
  for (let i = 0; i < dirs; i++) {
    const y = 1 - 2 * (i + .5) / dirs, r = Math.sqrt(1 - y * y), a = i * 2.399963, d = [r * Math.cos(a), y, r * Math.sin(a)]; let best = -Infinity, at = 0;
    for (let k = 0; k < p.length; k += 3) { const h = p[k] * d[0] + p[k + 1] * d[1] + p[k + 2] * d[2]; if (h > best) { best = h; at = k; } }
    used.add(at); total += best; for (let n = 0; n < 3; n++) c[n] += 3 * best * d[n] / dirs;   // the middle of a solid with this outline, near enough
  }
  const pts = [...used].map(k => [p[k] - c[0], p[k + 1] - c[1], p[k + 2] - c[2]]);
  for (const q of pts) for (let n = 0; n < 3; n++) { lo[n] = Math.min(lo[n], q[n]); hi[n] = Math.max(hi[n], q[n]); }
  const [a, b, d] = [0, 1, 2].map(n => ((hi[n] - lo[n]) / 2) ** 2);
  return { pts, centre: c, inertia: [(b + d) / 5, (a + d) / 5, (a + b) / 5], rest: -lo[1], size: total / dirs };
}

/** The head as a solid body. p: where its middle is (across, up, and ahead of where the game wants it), q: which way round it is. */
export const newHead = (hull, stand = 0) => ({ p: [0, hull.rest + stand, 0], v: [0, 0, 0], w: [0, 0, 0], q: [0, 0, 0, 1], m: [1, 0, 0, 0, 1, 0, 0, 0, 1], air: false });

/**
 * Move the head on while the game wants it `moved` metres further along. It falls, lands, grips the floor, and rolls because it grips:
 * climbing over the chin slows it, dropping off the brow speeds it up, and it lurches sideways off a nose or an ear. A light hand keeps it on course.
 * edge: how far ahead the front of the plinth is, stand: how high. Small steps, so a slow phone gets the same roll. Returns the hardest landing, in m/s.
 */
export function stepHead(b, hull, moved, dt, { g = 9.81, edge = -Infinity, stand = 0, push = 0, steady = 1 } = {}) {
  if (!(dt > 0)) return 0;
  const n = Math.max(1, Math.round(dt / STEP)), h = dt / n, want = moved / dt, { p, v, w, q, m } = b, { pts, inertia: I, size = 1.6 } = hull; let worst = 0;
  const rolling = Math.abs(want) > .3, brisk = Math.max(1, want / 6.8) ** 2, hold = steady * brisk;
  for (let i = 0; i < n; i++) {
    // A lumpy stone at this speed leaves the floor over every brow and chin: skims mostly, a real hop now and then, and it falls as fast as anything does.
    // shortcut: the way up is braked, or the biggest hops would take it out of the picture.
    v[1] -= g * h; if (b.air && v[1] > 0) v[1] *= Math.exp(-14 * h); v[0] -= (6 * brisk * p[0] + 4 * v[0]) * h; w[0] += push * h;
    if (rolling) { v[2] += ((want - v[2]) * 9 - p[2] * 40 * brisk) * h; w[0] += (want / size - w[0]) * 14 * h; }   // keeps turning even off a flat neck
    const slow = Math.exp(-(rolling ? .1 : 1.6) * h); for (let k = 0; k < 3; k++) w[k] *= slow;   // the floor takes a little out of every turn
    // Ears level, more or less.
    w[1] += (m[6] * 22 * hold - w[1] * 5 * steady) * h; w[2] += (-m[3] * 22 * hold - w[2] * 5 * steady) * h;
    p[0] += v[0] * h; p[1] += v[1] * h; p[2] += (v[2] - want) * h; edge -= want * h;
    const [x, y, z, s] = q, [wx, wy, wz] = w, f = h / 2;
    q[0] += f * (wx * s + wy * z - wz * y); q[1] += f * (wy * s + wz * x - wx * z); q[2] += f * (wz * s + wx * y - wy * x); q[3] -= f * (wx * x + wy * y + wz * z);
    const l = 1 / Math.hypot(...q); for (let k = 0; k < 4; k++) q[k] *= l; turn(q, m);
    // What it's standing on: the lowest points, blended, so it rolls like stone and not like a fifty-pence piece.
    const near = [], floor = d => edge === -Infinity ? 0 : stand * clamp((edge - d) / .25 + 1, 0, 1); let low = Infinity, shove = 0;
    for (const a of pts) {
      const up = m[3] * a[0] + m[4] * a[1] + m[5] * a[2]; let gap = p[1] + up; if (gap - stand > low + .05) continue;
      const rz = m[6] * a[0] + m[7] * a[1] + m[8] * a[2]; const top = floor(p[2] + rz); gap -= top; if (top && gap < -.2) { shove = 10; continue; }   // it's against the front of the plinth, not on top of it
      if (gap < low + .05) near.push([gap, m[0] * a[0] + m[1] * a[1] + m[2] * a[2], up, rz]); low = Math.min(low, gap);
    }
    v[2] += shove * h; b.air = low > .004; if (low > 0) continue;
    const r = [0, 0, 0]; let sum = 0; for (const [gap, ...at] of near) { const k = Math.exp((low - gap) / .012); sum += k; for (let j = 0; j < 3; j++) r[j] += at[j] * k; } for (let j = 0; j < 3; j++) r[j] /= sum;
    p[1] -= low;
    const spin = cross(w, r), u = [v[0] + spin[0], v[1] + spin[1], v[2] + spin[2]]; if (u[1] >= 0) continue;
    if (-u[1] > worst) worst = -u[1];
    // Stop it there, bar a small bounce (rock dropped on concrete gives back 0.3 to 0.7 of its speed: Wang et al. 2018, doi 10.5194/nhess-18-3045-2018; the low end for something this heavy), and grip: as much sideways push as it takes, up to .7 of the weight on it.
    const give = d => { const t = cross(r, d), a = [0, 1, 2].map(k => (m[k] * t[0] + m[3 + k] * t[1] + m[6 + k] * t[2]) / I[k]); return [0, 1, 2].map(k => m[k * 3] * a[0] + m[k * 3 + 1] * a[1] + m[k * 3 + 2] * a[2]); };
    const K = [[1, 0, 0], [0, 1, 0], [0, 0, 1]].map(d => { const e = cross(give(d), r); return [d[0] + e[0], d[1] + e[1], d[2] + e[2]]; });   // columns: how the touching point answers a push
    const goal = [-u[0], -u[1] * (u[1] < -.9 ? 1.3 : 1), -u[2]], D = dot(K[0], cross(K[1], K[2])); let j = [dot(goal, cross(K[1], K[2])) / D, dot(K[0], cross(goal, K[2])) / D, dot(K[0], cross(K[1], goal)) / D];
    const side = Math.hypot(j[0], j[2]); if (j[1] <= 0 || side > .7 * j[1]) { const s = side || 1, d = [.7 * j[0] / s, 1, .7 * j[2] / s], up = d[0] * K[0][1] + K[1][1] + d[2] * K[2][1]; j = d.map(k => k * goal[1] / Math.max(.2, up)); }
    const dw = give(j); for (let k = 0; k < 3; k++) { v[k] += j[k]; w[k] += dw[k]; }
  }
  return worst;
}
/** Quaternion to rotation matrix, row by row. */
function turn([x, y, z, w], m) {
  m[0] = 1 - 2 * (y * y + z * z); m[1] = 2 * (x * y - z * w); m[2] = 2 * (x * z + y * w); m[3] = 2 * (x * y + z * w); m[4] = 1 - 2 * (x * x + z * z); m[5] = 2 * (y * z - x * w); m[6] = 2 * (x * z - y * w); m[7] = 2 * (y * z + x * w); m[8] = 1 - 2 * (x * x + y * y);
}

/** A knock to the camera: it dips and springs back, about five times a second, gone in under half a second. s: { y, v }. */
export function spring(s, dt) { const n = Math.max(1, Math.round(dt / STEP)), h = dt / n; for (let i = 0; i < n; i++) { s.v += (-1000 * s.y - 22 * s.v) * h; s.y += s.v * h; } }

/**
 * Screens refresh evenly but a browser's clock doesn't quite: feed each frame its own uneven time and everything judders.
 * Hand out the running average instead, and pay back the difference little by little, so it never drifts from the real clock.
 */
export function createPacer() {
  let avg = 0, owed = 0;
  return raw => {
    if (!avg || raw > .1 || raw > avg * 2.5) { const all = raw + owed; avg = Math.min(raw, .034); owed = 0; return Math.max(0, all); }   // a real hitch: catch up at once
    avg += (raw - avg) * .08; owed += raw - avg; const pay = clamp(owed * .12, -avg * .25, avg * .25); owed -= pay; return avg + pay;
  };
}

/**
 * How finely to draw, from how long the last frames took. Fewer pixels while that helps; if it doesn't, or there are none left to
 * drop, a steady 30 a second beats a wobbly 45. Low Power Mode on an iPhone looks just like that, and shouldn't cost any sharpness.
 */
export function createGovernor({ window = 45 } = {}) {
  let n = 0, sum = 0, late = 0, before = 0;
  const g = { steady: false,
    /** null, or "less" (draw fewer pixels), "steady" (hold 30), "undo" (hold 30 and give the pixels back). */
    frame(raw) {
      n++; sum += raw; if (raw > (g.steady ? .045 : .021)) late++;
      if (n < window) return null;
      const mean = sum / n, slow = late > window / 3; n = sum = late = 0; g.mean = mean;
      if (!slow) { before = 0; return null; }
      if (!g.steady && before && mean < .037 && mean > before * .92) { g.steady = true; before = 0; return "undo"; }
      before = mean; return "less";
    },
    floor() { if (!g.steady) { g.steady = true; before = 0; return true; } return false; } };
  return g;
}
