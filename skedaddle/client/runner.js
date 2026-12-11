// The explorer: a procedural skeleton drawn with canvas strokes, plus a verlet scarf and a sun helmet.
// Every state is a pose function of time; switching states cross-fades the joint angles, so
// nothing pops. Units are "u" (1/100 of the explorer's standing height).
//
// Angles are measured from straight down; positive swings toward the direction of travel (+x).
// A knee bend folds the shin backwards, an elbow bend folds the forearm forwards.
//
// Modes: "foot" (running), "swim" (front crawl at the waterline) and "seat" (driving the jeep,
// riding the mine cart, flying the plane). The scene picks the mode for the zone.

const TAU = Math.PI * 2;
export const LEN = { thigh: 23, shin: 23, torso: 30, neck: 4, head: 7.5, upper: 16, fore: 15 };
export const HIP_H = LEN.thigh + LEN.shin + 2;      // hip height when standing straight
const COLORS = {
  skin: "#c8906c", hair: "#2a1a12", shirt: "#b39a6a", shirtDark: "#8c7650", belt: "#3a2716",
  trousers: "#5f4b37", boot: "#2a211c", scarf: "#c63b2b", scarfDark: "#8e2419", strap: "#3b2a1b", bag: "#7a5a36",
  hat: "#d9c79c", hatShade: "#a8956a", band: "#5a4330"
};
const JOINTS = ["lean", "bob", "dx", "tF", "kF", "tB", "kB", "aF", "eF", "aB", "eB", "head", "look"];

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
/** 0 most of the time, easing up to 1 for a glance over the shoulder every few seconds. */
const glance = (t, k) => { const c = Math.sin(t * (0.9 + k * 0.8)); return c > 0.82 ? Math.min(1, (c - 0.82) * 9) : 0; };

const POSES = {
  idle(t) {
    const b = Math.sin(t * 1.9);
    return { lean: 0.03, bob: b * 0.5, dx: 0, tF: 0.07, kF: 0.1, tB: -0.06, kB: 0.08,
             aF: 0.12 + b * 0.02, eF: 0.3, aB: -0.1, eB: 0.25, head: Math.sin(t * 0.45) * 0.08, look: 0 };
  },
  // Startled: half turned towards the noise behind, knees bent, ready to go.
  ready() {
    return { lean: 0.3, bob: 4, dx: 0, tF: 0.55, kF: 1.0, tB: -0.35, kB: 0.55,
             aF: -0.5, eF: 1.3, aB: 0.55, eB: 1.2, head: -0.1, look: 1 };
  },
  // Fleeing: a hard run that gets harder as the boulder closes (k 0-1), with glances back.
  run(t, p, k = 0) {
    const a = 0.66 + 0.18 * k, [tF, kF] = leg(p, a), [tB, kB] = leg(p + Math.PI, a);
    const look = glance(t, k);
    return { lean: 0.22 + 0.14 * k - look * 0.12, bob: -2.4 * Math.abs(Math.cos(p)) + 1, dx: 0, tF, kF, tB, kB,
             aF: -0.85 * (1 + k * 0.2) * Math.sin(p), eF: 1.3, aB: 0.85 * (1 + k * 0.2) * Math.sin(p), eB: 1.3, head: 0.06 - look * 0.3, look };
  },
  sprint(t, p) {
    const [tF, kF] = leg(p, 0.86), [tB, kB] = leg(p + Math.PI, 0.86);
    return { lean: 0.4, bob: -3 * Math.abs(Math.cos(p)) + 1.5, dx: 0, tF, kF, tB, kB,
             aF: -1.05 * Math.sin(p), eF: 1.45, aB: 1.05 * Math.sin(p), eB: 1.45, head: 0.12, look: 0 };
  },
  // Caught: flung forward into a heap (only ever seen as a silhouette for a moment).
  crushed() {
    return { lean: 0.55, bob: 16, dx: 0, tF: 0.9, kF: 1.9, tB: 0.3, kB: 1.7,
             aF: 2.5, eF: 1.9, aB: 2.2, eB: 2.0, head: 0.6, look: 0 };
  },
  // Leaping an obstacle: knees tucked, arms thrown forward and back.
  jump() {
    return { lean: 0.32, bob: -3, dx: 0, tF: 1.3, kF: 1.75, tB: 0.3, kB: 1.55,
             aF: -1.35, eF: 0.8, aB: 1.25, eB: 1.0, head: 0.1, look: 0 };
  },
  escape(t) {
    const hop = t < 1.4 ? Math.abs(Math.sin(t * 6.5)) * 5 : 0;
    return { lean: -0.1, bob: -hop, dx: 0, tF: 0.08, kF: 0.12, tB: -0.08, kB: 0.12,
             aF: 2.75 + Math.sin(t * 5) * 0.08, eF: 0.15, aB: 2.6 - Math.sin(t * 5) * 0.08, eB: 0.15, head: -0.18, look: 0 };
  },

  // ----- swimming: the body lies along the waterline, arms windmill, legs flutter.
  swim(t, p, k = 0) {
    const lean = 1.38, look = glance(t, k) * 0.8;
    const arm = Math.PI / 2 - p - lean * 0.5;
    const kick = Math.sin(p * 3) * (0.16 + 0.08 * k);
    return { lean, bob: Math.sin(p * 2) * 1.2, dx: 0, tF: -lean + 0.05 + kick, kF: 0.2, tB: -lean - 0.05 - kick, kB: 0.25,
             aF: arm, eF: 0.25 + 0.35 * Math.max(0, Math.sin(p)), aB: arm + Math.PI, eB: 0.25 + 0.35 * Math.max(0, -Math.sin(p)),
             head: -0.85 + Math.sin(p) * 0.08, look };
  },
  tread(t) {
    const s = Math.sin(t * 2.4);
    return { lean: 0.18, bob: s * 1.4, dx: 0, tF: 0.4 + s * 0.3, kF: 0.9, tB: -0.2 - s * 0.3, kB: 0.9,
             aF: 1.35 + s * 0.25, eF: 0.3, aB: 1.2 - s * 0.25, eB: 0.3, head: -0.05, look: 0 };
  },
  swimCaught() {
    return { lean: 0.6, bob: 10, dx: 0, tF: 0.5, kF: 1.2, tB: -0.4, kB: 1.0, aF: 2.6, eF: 0.4, aB: 2.4, eB: 0.5, head: 0.4, look: 0 };
  },

  // ----- seated: driving, riding, flying. `bump` is the vehicle's jolt.
  seat(t, k = 0, bump = 0) {
    const look = glance(t, k), j = Math.sin(t * 13) * 0.04 * (0.5 + k);
    return { lean: 0.14 + 0.16 * k - look * 0.18, bob: bump, dx: 0, tF: 1.45, kF: 1.5, tB: 1.35, kB: 1.4,
             aF: 0.95 + j, eF: 0.75, aB: 0.8 - j, eB: 0.85, head: 0.04 - look * 0.25, look };
  },
  seatIdle(t) {
    const b = Math.sin(t * 1.7) * 0.3;
    return { lean: 0.02, bob: b, dx: 0, tF: 1.45, kF: 1.5, tB: 1.35, kB: 1.4, aF: 0.9, eF: 0.8, aB: 0.75, eB: 0.9, head: 0, look: 0 };
  },
  seatReady() {
    return { lean: 0.05, bob: 0, dx: 0, tF: 1.45, kF: 1.5, tB: 1.35, kB: 1.4, aF: 1.05, eF: 0.6, aB: 0.9, eB: 0.7, head: -0.15, look: 1 };
  },
  seatCaught() {
    return { lean: 0.9, bob: 4, dx: 0, tF: 1.45, kF: 1.6, tB: 1.35, kB: 1.5, aF: 2.4, eF: 1.0, aB: 2.2, eB: 1.1, head: 0.7, look: 0 };
  },
  seatEscape(t) {
    return { lean: -0.12, bob: Math.sin(t * 2) * 0.4, dx: 0, tF: 1.45, kF: 1.5, tB: 1.35, kB: 1.4,
             aF: 2.8 + Math.sin(t * 5) * 0.12, eF: 0.2, aB: 0.85, eB: 0.85, head: -0.2, look: 0 };
  }
};

/** The sun helmet, drawn centred on the head at (x, y), tilted by `a`. Also used for the dropped hat. */
export function drawHat(g, x, y, a, u, col = c => c) {
  g.save(); g.translate(x, y); g.rotate(a);
  const r = LEN.head * u;
  g.fillStyle = col(COLORS.hatShade);
  g.beginPath(); g.ellipse(0, -r * 0.15, r * 1.75, r * 0.32, 0, 0, TAU); g.fill();            // brim
  const dome = g.createLinearGradient(-r, -r * 1.4, r, 0);
  dome.addColorStop(0, col(COLORS.hat)); dome.addColorStop(1, col(COLORS.hatShade));
  g.fillStyle = dome;
  g.beginPath(); g.ellipse(0, -r * 0.35, r * 1.18, r * 1.12, 0, Math.PI, TAU); g.fill();        // crown
  g.fillStyle = col(COLORS.band); g.fillRect(-r * 1.17, -r * 0.62, r * 2.34, r * 0.3);
  g.fillStyle = "rgba(255,255,240,0.25)";
  g.beginPath(); g.ellipse(-r * 0.4, -r * 1.05, r * 0.35, r * 0.18, -0.4, 0, TAU); g.fill();
  g.restore();
}

export function createRunner() {
  let state = "idle", mode = "foot", t = 0, stateT = 0, phase = 0, blend = 1;
  const pose = POSES.idle(0), from = { ...pose };
  const opts = { panic: 0, bump: 0 };
  let onStep = null, lastSin = 0, hat = true, visible = true;

  // Scarf: nodes in u-units relative to the neck. Node 0 is pinned.
  const N = 10, SEG = 3.3;
  const scarf = Array.from({ length: N }, (_, i) => ({ x: -i * SEG, y: i * 0.5, px: -i * SEG, py: i * 0.5 }));
  let scarfLen = N;
  let wind = 0;

  function target() {
    if (mode === "swim") {
      if (state === "run" || state === "sprint" || state === "jump") return POSES.swim(t, phase, state === "sprint" ? 1 : opts.panic);
      if (state === "crushed") return POSES.swimCaught();
      return POSES.tread(t);
    }
    if (mode === "seat") {
      switch (state) {
        case "run": return POSES.seat(t, opts.panic, opts.bump);
        case "sprint": case "jump": return POSES.seat(t, 1, opts.bump);
        case "ready": return POSES.seatReady();
        case "crushed": return POSES.seatCaught();
        case "escape": return POSES.seatEscape(stateT);
        default: return POSES.seatIdle(t);
      }
    }
    switch (state) {
      case "ready": return POSES.ready();
      case "run": return POSES.run(t, phase, opts.panic);
      case "sprint": return POSES.sprint(t, phase);
      case "jump": return POSES.jump();
      case "crushed": return POSES.crushed();
      case "escape": return POSES.escape(stateT);
      default: return POSES.idle(t);
    }
  }

  function stepScarf(dt, speed) {
    const sub = 2, h = dt / sub;
    // Wind blows backwards when moving, plus a little draught.
    const gust = Math.sin(t * 3.1) * 40 + Math.sin(t * 7.3) * 25;
    wind = smooth(wind, -speed * 1.6, Math.min(1, dt * 6));
    const grav = mode === "swim" ? 60 : 260;
    for (let s = 0; s < sub; s++) {
      for (let i = 1; i < scarfLen; i++) {
        const n = scarf[i];
        const vx = (n.x - n.px) * 0.94, vy = (n.y - n.py) * 0.94;
        n.px = n.x; n.py = n.y;
        const reach = i / N;
        n.x += vx + (wind * reach + gust * 0.5 * reach) * h * h;
        n.y += vy + (grav + gust * 0.6 * reach) * h * h;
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

  let headPos = { x: 0, y: 0, a: 0 };

  return {
    get state() { return state; },
    get mode() { return mode; },
    get hat() { return hat; },
    /** Where the head was last drawn (screen px), for dropping the hat. */
    get head() { return headPos; },
    set visible(v) { visible = v; },
    get visible() { return visible; },
    set onStep(fn) { onStep = fn; },
    setMode(m) { if (m === mode) return; Object.assign(from, pose); mode = m; blend = 0; },
    setState(next, o = {}) {
      Object.assign(opts, o);
      if (next === state) return;
      Object.assign(from, pose);
      state = next; stateT = 0; blend = 0;
    },
    /** k: how close the boulder is, 0-1. bump: the vehicle's jolt in u. */
    setPanic(k, bump = 0) { opts.panic = k; opts.bump = bump; },
    /** speed: how fast the world is moving past, in u per second (drives the cycle and the scarf). */
    update(dt, speed = 0) {
      t += dt; stateT += dt;
      const moving = state === "run" || state === "sprint";
      const cadence = !moving || mode === "seat" ? 0 : mode === "swim" ? (state === "sprint" ? 1.1 : 0.8 + opts.panic * 0.3)
        : state === "sprint" ? 2.2 : 1.7 + opts.panic * 0.4;
      if (cadence) {
        phase = (phase + dt * TAU * cadence) % TAU;
        const sn = Math.sin(phase);
        if ((lastSin < 0) !== (sn < 0) && onStep && mode === "foot") onStep(state === "sprint" ? 1 : 0.7);
        lastSin = sn;
      }
      blend = Math.min(1, blend + dt / 0.18);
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
    loseHat() { const had = hat; hat = false; return had; },
    reset() { scarfLen = N; hat = true; visible = true; this.setState("idle"); },
    /**
     * Draw with the feet on (x, floorY) at `u` pixels per unit (for seated and swimming poses,
     * floorY is wherever a standing body's feet would be, so the hip lands on the seat or the water).
     * `silhouette` (0-1) fades the explorer to a flat dark shape, used when caught instead of anything graphic.
     */
    draw(g, x, floorY, u, silhouette = 0) {
      if (!visible) return;
      const P = pose;
      const hip = { x: x + P.dx * u, y: floorY - (HIP_H - P.bob) * u };
      const dir = a => ({ x: Math.sin(a), y: Math.cos(a) });
      const at = (o, a, len) => { const d = dir(a); return { x: o.x + d.x * len * u, y: o.y + d.y * len * u }; };
      const shoulder = { x: hip.x + Math.sin(P.lean) * LEN.torso * u, y: hip.y - Math.cos(P.lean) * LEN.torso * u };
      const neck = { x: shoulder.x + Math.sin(P.lean) * LEN.neck * u, y: shoulder.y - Math.cos(P.lean) * LEN.neck * u };
      const ha = P.lean + P.head;
      const headC = { x: neck.x + Math.sin(ha) * LEN.head * u, y: neck.y - Math.cos(ha) * LEN.head * u };
      const sil = silhouette > 0.98;
      const col = (c, dark = 1) => sil ? "#0a0807" : shade(c, dark * (1 - silhouette * 0.85));

      g.lineCap = "round"; g.lineJoin = "round";
      const limb = (a, b, w, c) => { g.strokeStyle = c; g.lineWidth = w * u; g.beginPath(); g.moveTo(a.x, a.y); g.lineTo(b.x, b.y); g.stroke(); };
      const drawLeg = (thigh, bend, dark) => {
        const knee = at(hip, thigh, LEN.thigh), foot = at(knee, thigh - bend, LEN.shin);
        limb(hip, knee, 7.5, col(COLORS.trousers, dark));
        limb(knee, foot, 6.5, col(COLORS.trousers, dark * 0.92));
        // Boot: a short stroke along the sole, pointing forward from the ankle.
        const s = thigh - bend + Math.PI / 2;
        const toe = { x: foot.x + Math.sin(s) * 5 * u, y: foot.y + Math.cos(s) * 5 * u + 0.6 * u };
        limb({ x: foot.x - Math.sin(s) * 1 * u, y: foot.y - 1.5 * u }, toe, 5.5, col(COLORS.boot, dark));
      };
      const drawArm = (upper, bend, dark) => {
        const elbow = at(shoulder, upper + P.lean * 0.5, LEN.upper), hand = at(elbow, upper + P.lean * 0.5 + bend, LEN.fore);
        limb(shoulder, elbow, 5.6, col(COLORS.shirt, dark));
        limb(elbow, hand, 4.8, col(COLORS.skin, dark));
        g.fillStyle = col(COLORS.skin, dark); g.beginPath(); g.arc(hand.x, hand.y, 2.7 * u, 0, TAU); g.fill();
      };

      // Back limbs first, a shade darker.
      drawArm(P.aB, P.eB, 0.68);
      drawLeg(P.tB, P.kB, 0.7);

      // Scarf tail streams behind.
      const sx = neck.x - 1 * u, sy = neck.y + 2 * u;
      g.strokeStyle = col(COLORS.scarfDark); g.lineWidth = 4.2 * u;
      g.beginPath(); g.moveTo(sx, sy);
      for (let i = 1; i < scarfLen; i++) g.lineTo(sx + scarf[i].x * u, sy + scarf[i].y * u);
      g.stroke();
      g.strokeStyle = col(COLORS.scarf); g.lineWidth = 2.6 * u;
      g.beginPath(); g.moveTo(sx, sy);
      for (let i = 1; i < scarfLen; i++) g.lineTo(sx + scarf[i].x * u, sy + scarf[i].y * u - 0.6 * u);
      g.stroke();

      // Torso with a lit front edge, belt, satchel.
      limb(hip, shoulder, 12, col(COLORS.shirt));
      if (!sil) {
        const ox = Math.cos(P.lean) * 3.2 * u, oy = Math.sin(P.lean) * 3.2 * u;
        limb({ x: hip.x + ox, y: hip.y + oy }, { x: shoulder.x + ox, y: shoulder.y + oy }, 3, col(COLORS.shirt, 1.12));
        limb({ x: hip.x - ox, y: hip.y - oy }, { x: shoulder.x - ox, y: shoulder.y - oy }, 3, col(COLORS.shirtDark, 0.9));
      }
      const beltA = at(hip, Math.PI + P.lean, 3), beltB = at(hip, Math.PI + P.lean, 5.5);
      limb(beltA, beltB, 12.4, col(COLORS.belt));
      g.strokeStyle = col(COLORS.strap); g.lineWidth = 1.8 * u;
      g.beginPath(); g.moveTo(shoulder.x + 3 * u, shoulder.y); g.lineTo(hip.x - 4 * u, hip.y - 2 * u); g.stroke();
      g.fillStyle = col(COLORS.bag);
      g.beginPath(); g.ellipse(hip.x - 6 * u, hip.y + 1 * u, 4.5 * u, 3.8 * u, P.lean, 0, TAU); g.fill();

      drawLeg(P.tF, P.kF, 1);

      // Head: skin, hair at the nape, an eye (looking ahead, or back over the shoulder).
      g.fillStyle = col(COLORS.skin);
      g.beginPath(); g.arc(headC.x, headC.y, LEN.head * u, 0, TAU); g.fill();
      g.fillStyle = col(COLORS.hair);
      g.beginPath(); g.arc(headC.x - 1 * u, headC.y - 0.5 * u, LEN.head * 1.0 * u, Math.PI * 0.55 + ha, Math.PI * 1.2 + ha); g.fill();
      if (!sil && silhouette < 0.5) {
        const side = 1 - 2 * P.look;            // 1 = facing forward, -1 = looking back
        const fx = Math.cos(ha) * side, fy = Math.sin(ha) * side;
        const ex = headC.x + fx * 4 * u - Math.sin(ha) * 1.2 * u, ey = headC.y + fy * 4 * u + Math.cos(ha) * 0.4 * u;
        const wide = state === "run" ? 1 + opts.panic * 0.6 : state === "ready" ? 1.5 : 1;
        g.fillStyle = "#f4ecdf"; g.beginPath(); g.arc(ex, ey, 1.5 * wide * u, 0, TAU); g.fill();
        g.fillStyle = "#1b120c"; g.beginPath(); g.arc(ex + 0.5 * side * u, ey, 0.85 * u, 0, TAU); g.fill();
        // Brow, which tightens as the boulder closes.
        g.strokeStyle = "rgba(60,35,20,0.8)"; g.lineWidth = 0.9 * u;
        g.beginPath(); g.moveTo(ex - 1.8 * u, ey - 2.4 * u - opts.panic * 0.6 * u); g.lineTo(ex + 1.8 * u, ey - 2.0 * u); g.stroke();
      }
      if (hat) drawHat(g, headC.x, headC.y - 1.5 * u, ha * 0.9, u, c => col(c));
      headPos = { x: headC.x, y: headC.y - 1.5 * u, a: ha * 0.9 };
      g.fillStyle = col(COLORS.scarf);
      g.beginPath(); g.ellipse(neck.x, neck.y + 1.5 * u, 5 * u, 3 * u, P.lean, 0, TAU); g.fill();

      drawArm(P.aF, P.eF, 1);
    }
  };
}
