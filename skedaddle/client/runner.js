// The runner: a procedural skeleton drawn with canvas strokes, plus a verlet scarf.
// Every state is a pose function of time; switching states cross-fades the joint angles,
// so idle -> panic -> sprint never pops. Units are "u" (1/100 of the runner's height).
//
// Angles are measured from straight down; positive swings toward the direction of travel (+x).
// A knee bend folds the shin backwards, an elbow bend folds the forearm forwards.

const TAU = Math.PI * 2;
const LEN = { thigh: 23, shin: 23, torso: 30, neck: 4, head: 7.5, upper: 16, fore: 15 };
const HIP_H = LEN.thigh + LEN.shin + 2;      // hip height when standing straight
const COLORS = {
  skin: "#c8906c", hair: "#2a1a12", tunic: "#4d5b3b", tunicDark: "#36412a", belt: "#3a2716",
  trousers: "#6e5a44", boot: "#2a211c", scarf: "#c63b2b", scarfDark: "#8e2419", strap: "#3b2a1b", bag: "#7a5a36"
};
const JOINTS = ["lean", "bob", "dx", "tF", "kF", "tB", "kB", "aF", "eF", "aB", "eB", "head"];

const smooth = (a, b, k) => a + (b - a) * k;
const shade = (hex, f) => {
  const n = parseInt(hex.slice(1), 16);
  const c = [(n >> 16) & 255, (n >> 8) & 255, n & 255].map(v => Math.round(v * f));
  return `rgb(${c[0]},${c[1]},${c[2]})`;
};

/** Leg pose for a run cycle at phase p, with stride amplitude `amp`. */
function leg(p, amp) {
  const thigh = amp * Math.sin(p);
  // The knee folds while the leg swings forward, and straightens as the foot plants.
  const bend = 0.18 + 1.25 * amp * Math.pow(Math.max(0, Math.cos(p)), 1.3);
  return [thigh, bend];
}

const POSES = {
  idle(t) {
    const b = Math.sin(t * 1.9);
    return { lean: 0.03, bob: b * 0.5, dx: 0, tF: 0.07, kF: 0.1, tB: -0.06, kB: 0.08,
             aF: 0.12 + b * 0.02, eF: 0.3, aB: -0.1, eB: 0.25, head: Math.sin(t * 0.45) * 0.08 };
  },
  ready() {
    return { lean: 0.34, bob: 4, dx: 0, tF: 0.55, kF: 1.0, tB: -0.35, kB: 0.55,
             aF: -0.5, eF: 1.3, aB: 0.55, eB: 1.2, head: 0.15 };
  },
  run(t, p, k = 1) {
    const [tF, kF] = leg(p, 0.6 * k), [tB, kB] = leg(p + Math.PI, 0.6 * k);
    return { lean: 0.16 * k, bob: -2.2 * Math.abs(Math.cos(p)) + 1, dx: 0, tF, kF, tB, kB,
             aF: -0.75 * k * Math.sin(p), eF: 1.25, aB: 0.75 * k * Math.sin(p), eB: 1.25, head: 0.06 };
  },
  sprint(t, p) {
    const [tF, kF] = leg(p, 0.82), [tB, kB] = leg(p + Math.PI, 0.82);
    return { lean: 0.38, bob: -3 * Math.abs(Math.cos(p)) + 1.5, dx: 0, tF, kF, tB, kB,
             aF: -1.0 * Math.sin(p), eF: 1.45, aB: 1.0 * Math.sin(p), eB: 1.45, head: 0.12 };
  },
  // `k` is how close the walls are (0 calm, 1 touching). Frantic rounds shake faster.
  panic(t, p, k, frantic) {
    const f = frantic ? 1.8 : 1;
    const jit = Math.sin(t * 29 * f) * 0.5 + Math.sin(t * 17 * f) * 0.5;
    const look = Math.sin(t * (2.2 + 2.4 * k) * f);
    const brace = Math.min(1, k * 1.3);
    return {
      lean: -0.05 + 0.04 * jit * k, bob: 3 + 4 * brace + jit * 0.8 * k, dx: jit * 0.7 * k,
      tF: 0.28 + 0.1 * brace, kF: 0.4 + 0.45 * brace, tB: -0.28 - 0.1 * brace, kB: 0.4 + 0.45 * brace,
      // Arms push out towards the two walls, harder as they close.
      aF: 0.5 + 1.15 * brace + jit * 0.08, eF: 0.55 - 0.35 * brace,
      aB: -0.5 - 1.15 * brace - jit * 0.08, eB: -0.55 + 0.35 * brace,
      head: look * (0.18 + 0.25 * k)
    };
  },
  crushed() {
    return { lean: 0.55, bob: 16, dx: 0, tF: 0.9, kF: 1.9, tB: 0.3, kB: 1.7,
             aF: 2.5, eF: 1.9, aB: 2.2, eB: 2.0, head: 0.6 };
  },
  escape(t) {
    const hop = t < 1.4 ? Math.abs(Math.sin(t * 6.5)) * 5 : 0;
    return { lean: -0.1, bob: -hop, dx: 0, tF: 0.08, kF: 0.12, tB: -0.08, kB: 0.12,
             aF: 2.75 + Math.sin(t * 5) * 0.08, eF: 0.15, aB: 2.6 - Math.sin(t * 5) * 0.08, eB: 0.15, head: -0.18 };
  }
};

export function createRunner() {
  let state = "idle", t = 0, stateT = 0, phase = 0, blend = 1;
  const pose = POSES.idle(0), from = { ...pose };
  const opts = { panic: 0, frantic: false };
  let onStep = null, lastSin = 0;

  // Scarf: nodes in u-units relative to the neck. Node 0 is pinned.
  const N = 10, SEG = 3.3;
  const scarf = Array.from({ length: N }, (_, i) => ({ x: -i * SEG, y: i * 0.5, px: -i * SEG, py: i * 0.5 }));
  let scarfLen = N;
  let wind = 0;

  function target() {
    switch (state) {
      case "ready": return POSES.ready();
      case "run": return POSES.run(t, phase);
      case "sprint": return POSES.sprint(t, phase);
      case "panic": return POSES.panic(t, phase, opts.panic, opts.frantic);
      case "crushed": return POSES.crushed();
      case "escape": return POSES.escape(stateT);
      default: return POSES.idle(t);
    }
  }

  function stepScarf(dt, speed) {
    const sub = 2, h = dt / sub;
    // Wind blows backwards when moving, plus a little draught in the corridor.
    const gust = Math.sin(t * 3.1) * 40 + Math.sin(t * 7.3) * 25;
    wind = smooth(wind, -speed * 1.6, Math.min(1, dt * 6));
    for (let s = 0; s < sub; s++) {
      for (let i = 1; i < scarfLen; i++) {
        const n = scarf[i];
        const vx = (n.x - n.px) * 0.94, vy = (n.y - n.py) * 0.94;
        n.px = n.x; n.py = n.y;
        const reach = i / N;
        n.x += vx + (wind * reach + gust * 0.5 * reach) * h * h;
        n.y += vy + (260 + gust * 0.6 * reach) * h * h;
      }
      for (let k = 0; k < 4; k++) {
        scarf[0].x = 0; scarf[0].y = 0;
        for (let i = 1; i < scarfLen; i++) {
          const a = scarf[i - 1], b = scarf[i];
          const dx = b.x - a.x, dy = b.y - a.y, d = Math.hypot(dx, dy) || 0.001;
          const diff = (d - SEG) / d;
          if (i === 1) { b.x -= dx * diff; b.y -= dy * diff; }
          else { a.x += dx * diff * 0.5; a.y += dy * diff * 0.5; b.x -= dx * diff * 0.5; b.y -= dy * diff * 0.5; }
        }
      }
    }
  }

  return {
    get state() { return state; },
    set onStep(fn) { onStep = fn; },
    setState(next, o = {}) {
      Object.assign(opts, o);
      if (next === state) return;
      Object.assign(from, pose);
      state = next; stateT = 0; blend = 0;
    },
    setPanic(k, frantic) { opts.panic = k; opts.frantic = frantic; },
    /** speed: how fast the world is moving past, in u per second (drives the cycle and the scarf). */
    update(dt, speed = 0) {
      t += dt; stateT += dt;
      const cadence = state === "sprint" ? 2.1 : state === "run" ? 1.6 : 0;
      if (cadence) {
        phase = (phase + dt * TAU * cadence) % TAU;
        const sn = Math.sin(phase);
        if ((lastSin < 0) !== (sn < 0) && onStep) onStep(state === "sprint" ? 1 : 0.7);
        lastSin = sn;
      }
      blend = Math.min(1, blend + dt / 0.16);
      const tgt = target();
      const k = blend * blend * (3 - 2 * blend);
      for (const j of JOINTS) pose[j] = smooth(from[j], tgt[j], k);
      stepScarf(dt, state === "crushed" ? 0 : speed);
    },
    /** Tear the end of the scarf off: returns its points (u-units, neck-relative) for the scene to drop. */
    tearScarf() {
      const piece = scarf.slice(5, scarfLen).map(n => ({ x: n.x, y: n.y }));
      scarfLen = 5;
      return piece;
    },
    reset() { scarfLen = N; this.setState("idle"); },
    /**
     * Draw with the feet on (x, floorY) at `u` pixels per unit. `silhouette` (0-1) fades the
     * runner to a flat dark shape, used for the crush instead of anything graphic.
     */
    draw(g, x, floorY, u, silhouette = 0) {
      const P = pose;
      const hip = { x: x + P.dx * u, y: floorY - (HIP_H - P.bob) * u };
      const dir = a => ({ x: Math.sin(a), y: Math.cos(a) });
      const at = (o, a, len) => { const d = dir(a); return { x: o.x + d.x * len * u, y: o.y + d.y * len * u }; };
      const shoulder = { x: hip.x + Math.sin(P.lean) * LEN.torso * u, y: hip.y - Math.cos(P.lean) * LEN.torso * u };
      const neck = { x: shoulder.x + Math.sin(P.lean) * LEN.neck * u, y: shoulder.y - Math.cos(P.lean) * LEN.neck * u };
      const headC = { x: neck.x + Math.sin(P.lean + P.head) * LEN.head * u, y: neck.y - Math.cos(P.lean + P.head) * LEN.head * u };
      const sil = silhouette > 0.98;
      const col = (c, dark = 1) => sil ? "#0a0807" : shade(c, dark * (1 - silhouette * 0.85));

      g.lineCap = "round"; g.lineJoin = "round";
      const limb = (a, b, w, c) => { g.strokeStyle = c; g.lineWidth = w * u; g.beginPath(); g.moveTo(a.x, a.y); g.lineTo(b.x, b.y); g.stroke(); };
      const drawLeg = (thigh, bend, dark) => {
        const knee = at(hip, thigh, LEN.thigh), foot = at(knee, thigh - bend, LEN.shin);
        limb(hip, knee, 7.5, col(COLORS.trousers, dark));
        limb(knee, foot, 6.5, col(COLORS.trousers, dark * 0.92));
        // Boot: a short stroke pointing forward from the ankle.
        const toe = { x: foot.x + 5 * u, y: foot.y + 0.6 * u };
        limb({ x: foot.x - 1 * u, y: foot.y - 1.5 * u }, toe, 5.5, col(COLORS.boot, dark));
      };
      const drawArm = (upper, bend, dark) => {
        const elbow = at(shoulder, upper + P.lean * 0.5, LEN.upper), hand = at(elbow, upper + P.lean * 0.5 + bend, LEN.fore);
        limb(shoulder, elbow, 5.6, col(COLORS.tunic, dark));
        limb(elbow, hand, 4.8, col(COLORS.skin, dark));
        g.fillStyle = col(COLORS.skin, dark); g.beginPath(); g.arc(hand.x, hand.y, 2.7 * u, 0, TAU); g.fill();
      };

      // Back limbs first, a shade darker.
      drawArm(P.aB, P.eB, 0.68);
      drawLeg(P.tB, P.kB, 0.7);

      // Scarf tail streams behind the torso.
      const sx = neck.x - 1 * u, sy = neck.y + 2 * u;
      g.strokeStyle = col(COLORS.scarfDark); g.lineWidth = 4.2 * u;
      g.beginPath(); g.moveTo(sx, sy);
      for (let i = 1; i < scarfLen; i++) g.lineTo(sx + scarf[i].x * u, sy + scarf[i].y * u);
      g.stroke();
      g.strokeStyle = col(COLORS.scarf); g.lineWidth = 2.6 * u;
      g.beginPath(); g.moveTo(sx, sy);
      for (let i = 1; i < scarfLen; i++) g.lineTo(sx + scarf[i].x * u, sy + scarf[i].y * u - 0.6 * u);
      g.stroke();

      // Torso, belt and satchel strap.
      limb(hip, shoulder, 12, col(COLORS.tunic));
      const beltA = at(hip, Math.PI + P.lean, 3), beltB = at(hip, Math.PI + P.lean, 5.5);
      limb(beltA, beltB, 12.4, col(COLORS.belt));
      g.strokeStyle = col(COLORS.strap); g.lineWidth = 1.8 * u;
      g.beginPath(); g.moveTo(shoulder.x + 3 * u, shoulder.y); g.lineTo(hip.x - 4 * u, hip.y - 2 * u); g.stroke();
      g.fillStyle = col(COLORS.bag);
      g.beginPath(); g.ellipse(hip.x - 6 * u, hip.y + 1 * u, 4.5 * u, 3.8 * u, P.lean, 0, TAU); g.fill();

      drawLeg(P.tF, P.kF, 1);

      // Head: skin, hair, an eye looking ahead, and the scarf knot at the throat.
      g.fillStyle = col(COLORS.skin);
      g.beginPath(); g.arc(headC.x, headC.y, LEN.head * u, 0, TAU); g.fill();
      g.fillStyle = col(COLORS.hair);
      g.beginPath(); g.arc(headC.x - 0.8 * u, headC.y - 0.8 * u, LEN.head * 1.02 * u, Math.PI * 0.95 + P.head, Math.PI * 2.08 + P.head); g.fill();
      if (!sil && silhouette < 0.5) {
        const fx = Math.sin(P.lean + P.head + Math.PI / 2), fy = -Math.cos(P.lean + P.head + Math.PI / 2);
        const ex = headC.x + fx * 4 * u - Math.sin(P.lean + P.head) * 1.2 * u, ey = headC.y + fy * 4 * u - Math.cos(P.lean + P.head) * 1.4 * u;
        const wide = state === "panic" ? 1 + opts.panic * 0.7 : 1;
        g.fillStyle = "#f4ecdf"; g.beginPath(); g.arc(ex, ey, 1.5 * wide * u, 0, TAU); g.fill();
        g.fillStyle = "#1b120c"; g.beginPath(); g.arc(ex + 0.5 * u, ey, 0.85 * u, 0, TAU); g.fill();
      }
      g.fillStyle = col(COLORS.scarf);
      g.beginPath(); g.ellipse(neck.x, neck.y + 1.5 * u, 5 * u, 3 * u, P.lean, 0, TAU); g.fill();

      drawArm(P.aF, P.eF, 1);
    }
  };
}
