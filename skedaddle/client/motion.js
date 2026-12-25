// The sums behind the movement, kept apart from the drawing so they can be tested (test/motion.test.js).
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const G = 12, STEP = 1 / 120;

/**
 * Move the head on by `moved` metres in `dt` seconds. It isn't round, so on the floor it turns by however far its middle is
 * from the floor just then, rides up over the chin, leaves the ground if it goes over fast enough, and lands with a thump and a rock.
 * b: { roll, c (height of its middle), vy, w (spin), tilt, tv, air, rest }. reach(roll): its middle to its lowest point. stand: height of what it's on.
 * Small steps, so it rolls the same on a slow phone as on a fast one. Returns the hardest landing, in m/s.
 */
export function rollHead(b, moved, dt, reach, stand = 0, mean = 1.6) {
  if (!(dt > 0)) return 0;
  const n = Math.max(1, Math.round(dt / STEP)), h = dt / n, d = moved / n; let worst = 0;
  for (let i = 0; i < n; i++) {
    b.w = b.air ? b.w : d / h / (reach(b.roll) || mean);   // in the air it keeps the spin it left with
    b.roll += b.w * h;
    const rest = reach(b.roll) + stand, rise = Math.abs(rest - b.rest) < .2 ? (rest - b.rest) / h : 0; b.rest = rest;
    b.vy -= G * h; b.c += b.vy * h; b.air = b.c > rest + .004;
    if (!b.air) {
      const hit = rise - b.vy; b.c = rest; b.vy = clamp(rise, 0, 2);
      if (hit > 1 && moved) { worst = Math.max(worst, hit); b.tv += Math.sin(b.roll * 2.3) * Math.min(hit, 4) * .16; }
    }
    b.tv += (-90 * b.tilt - 7 * b.tv) * h; b.tilt += b.tv * h;
  }
  return worst;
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
