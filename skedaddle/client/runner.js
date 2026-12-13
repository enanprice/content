// The explorer: a procedural skeleton drawn with canvas strokes, plus a verlet scarf and a sun helmet.
// Every state is a pose function of time; switching states cross-fades the joint angles, so
// nothing pops. Units are "u" (1/100 of the explorer's standing height).
//
// Angles are measured from straight down; positive swings toward the direction of travel (+x).
// A knee bend folds the shin backwards, an elbow bend folds the forearm forwards.
//
// Modes: "foot" (running), "swim" (front crawl at the waterline) and "seat" (driving the jeep,
// riding the mine cart, flying the plane). The scene picks the mode for the zone.

import { drawFigure, LIGHT_DEFAULT } from "./figure.js";
export { drawHat } from "./figure.js";

const TAU = Math.PI * 2;
export const LEN = { thigh: 23, shin: 23, torso: 30, neck: 4, head: 7.5, upper: 16, fore: 15 };
export const HIP_H = LEN.thigh + LEN.shin + 2;      // hip height when standing straight
const COLORS = {
  skin: "#c8906c", hair: "#2a1a12", shirt: "#b39a6a", shirtDark: "#8c7650", belt: "#3a2716",
  trousers: "#5f4b37", boot: "#2a211c", scarf: "#c63b2b", scarfDark: "#8e2419", strap: "#3b2a1b", bag: "#7a5a36",
  hat: "#d9c79c", hatShade: "#a8956a", band: "#5a4330"
};
// fF/fB: the direction the sole points (same convention: PI/2 is flat, pointing forward).
const JOINTS = ["lean", "bob", "dx", "tF", "kF", "tB", "kB", "fF", "fB", "aF", "eF", "aB", "eB", "head", "look"];
const ANKLE = 2;                                     // the ankle's height above the ground when standing

const smooth = (a, b, k) => a + (b - a) * k;
const shade = (hex, f) => {
  const n = parseInt(hex.slice(1), 16);
  const c = [(n >> 16) & 255, (n >> 8) & 255, n & 255].map(v => Math.round(v * f));
  return `rgb(${c[0]},${c[1]},${c[2]})`;
};

const lerp = (a, b, k) => a + (b - a) * k;
const sstep = (a, b, x) => { const k = Math.min(1, Math.max(0, (x - a) / (b - a))); return k * k * (3 - 2 * k); };

/** Two-bone IK: the thigh angle and knee bend that put the ankle at (x, y) from the hip (u, y down). */
function reach(x, y) {
  const L1 = LEN.thigh, L2 = LEN.shin, d = Math.min(Math.hypot(x, y), L1 + L2 - 0.05);
  const phi = Math.atan2(x, y);                                     // from straight down, + forward
  const hipAng = Math.acos(Math.max(-1, Math.min(1, (L1 * L1 + d * d - L2 * L2) / (2 * L1 * d))));
  const thigh = phi + hipAng;                                       // the knee points forward
  const kx = Math.sin(thigh) * L1, ky = Math.cos(thigh) * L1;
  const shin = Math.atan2(x - kx, y - ky);
  return [thigh, Math.max(0.04, thigh - shin)];
}
/** Cubic Hermite from p0 to p1 with end tangents m0, m1. */
const hermite = (p0, p1, m0, m1, s) => {
  const s2 = s * s, s3 = s2 * s;
  return (2 * s3 - 3 * s2 + 1) * p0 + (s3 - 2 * s2 + s) * m0 + (-2 * s3 + 3 * s2) * p1 + (s3 - s2) * m1;
};
/** Stride cycles per second at a ground speed (u/s): longer strides first, then quicker ones. */
export const cadenceFor = v => 1.15 + v / 380;

/**
 * One foot through a running stride. c: 0-1 through this leg's cycle (stance first, then swing).
 * The foot is planted for the stance and moves back at exactly the ground's speed, so it never
 * skates; then it peels off heel-first, folds up behind, and the knee drives it through to land.
 * Returns the ankle's position from the hip and the sole's direction.
 */
function stride(c, v, f, duty, gy, effort) {
  const half = v * duty / (2 * f), front = half * 0.78 + 1.5, back = -half * 1.22 + 1.5;
  if (c < duty) {
    const s = c / duty;
    // Heel strike (toe up a touch), flat, then the heel lifts and the foot rolls onto the toe.
    const heel = sstep(0.6, 1, s) * (0.55 + 0.25 * effort);
    const pitch = Math.PI / 2 + 0.22 * (1 - sstep(0, 0.18, s)) - heel;
    // As the heel lifts the foot pivots on the toe, so the ankle rises and creeps forward.
    return { x: lerp(front, back, s) + 5 * (1 - Math.cos(heel)), y: gy - Math.sin(heel) * 5, pitch };
  }
  const s = (c - duty) / (1 - duty), T = (1 - duty) / f;
  const x = hermite(back, front, -v * T * 0.55, -v * T * 0.22, s);
  const lift = (8 + 0.065 * v) * (0.85 + 0.3 * effort) * Math.pow(Math.sin(Math.PI * Math.pow(s, 0.78)), 1.1);
  const pitch = Math.PI / 2 - lerp(0.8, -0.18, sstep(0, 0.9, s));
  return { x, y: gy - Math.sin(0.8 * (1 - s)) * 5 * (1 - s) - lift, pitch };
}

/** 0 most of the time, easing up to 1 for a glance over the shoulder every few seconds, and back. */
const glance = (t, k) => sstep(0.7, 0.93, Math.sin(t * (0.9 + k * 0.8)));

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
  /**
   * Fleeing. p: stride phase; v: ground speed (u/s); e: effort 0-1 (a jog when the boulder is far,
   * a flat-out sprint after a right answer or when it's close); acc: how hard they're speeding up.
   * The feet are placed (so they stay put on the ground) and the legs solved to reach them.
   */
  run(t, p, v, e, acc = 0, look = 0) {
    const f = cadenceFor(v), duty = lerp(0.39, 0.27, e), c = p / TAU;
    // The hips drop as each foot takes the weight, and rise in the float between steps.
    const w = (c % 0.5) / 0.5, sd = 2 * duty;
    const bob = lerp(2.1, 2.6, e) + (w < sd ? lerp(1.0, 1.5, e) * Math.sin(Math.PI * w / sd) : -lerp(1.2, 2.0, e) * Math.sin(Math.PI * (w - sd) / (1 - sd)));
    const gy = HIP_H - bob - ANKLE;
    const A = stride(c, v, f, duty, gy, e), B = stride((c + 0.5) % 1, v, f, duty, gy, e);
    // The hips surge a little on each push and check on each landing; the feet stay where they are.
    const dx = -0.7 * Math.cos(2 * p);
    const [tF, kF] = reach(A.x - dx, A.y), [tB, kB] = reach(B.x - dx, B.y);
    // Arms swing against the legs, a beat behind them; the elbow closes on the way forward.
    const ap = p - 0.3, sw = lerp(0.72, 1.08, e);
    const arm = s => { const a = -sw * Math.sin(s); return a > 0 ? a * 0.82 : a; };
    const elb = a => 1.45 + 0.38 * (a / sw);
    const aF = arm(ap), aB = arm(ap + Math.PI);
    const lean = lerp(0.2, 0.38, e) + acc * 0.18 + 0.025 * Math.sin(2 * p - 0.6) - look * 0.12;
    return { lean, bob, dx, tF, kF, tB, kB, fF: A.pitch, fB: B.pitch,
             aF, eF: elb(aF), aB, eB: elb(aB),
             // The head stays level while the body pitches, with a little nod on each landing.
             head: -lean * 0.55 + 0.06 + 0.03 * Math.sin(2 * p - 1.2) - look * 0.3, look };
  },
  // Caught: flung forward into a heap (only ever seen as a silhouette for a moment).
  crushed() {
    return { lean: 0.55, bob: 16, dx: 0, tF: 0.9, kF: 1.9, tB: 0.3, kB: 1.7,
             aF: 2.5, eF: 1.9, aB: 2.2, eB: 2.0, head: 0.6, look: 0 };
  },
  // Leaping an obstacle. k: 0 at take-off, 0.5 at the top, 1 landing. Push off the back foot with
  // the front knee driving, tuck over the top with the arms up for balance, reach for the ground.
  jump(k) {
    const K = [
      { lean: 0.36, bob: -1, tF: 1.0, kF: 1.35, tB: -0.45, kB: 0.25, aF: -0.95, eF: 1.25, aB: 1.15, eB: 1.35, head: -0.12 },
      { lean: 0.26, bob: -3, tF: 1.35, kF: 1.95, tB: 0.55, kB: 1.95, aF: 1.45, eF: 0.75, aB: 0.35, eB: 1.0, head: -0.08 },
      { lean: 0.16, bob: 1.5, tF: 0.5, kF: 0.4, tB: -0.05, kB: 1.25, aF: 0.6, eF: 1.1, aB: -0.55, eB: 1.25, head: 0 }];
    const a = k < 0.5 ? K[0] : K[1], b = k < 0.5 ? K[1] : K[2], s = sstep(0, 1, k < 0.5 ? k * 2 : k * 2 - 1);
    const out = { dx: 0, look: 0 };
    for (const j in a) out[j] = lerp(a[j], b[j], s);
    out.fF = Math.PI / 2 - lerp(0.5, 0.05, k); out.fB = Math.PI / 2 - lerp(0.9, 0.3, k);
    return out;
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

export function createRunner() {
  let state = "idle", mode = "foot", t = 0, stateT = 0, phase = 0, blend = 1, blendDur = 0.22;
  const withFeet = P => { if (P.fF === undefined) { P.fF = P.tF - P.kF + Math.PI / 2; P.fB = P.tB - P.kB + Math.PI / 2; } return P; };
  const pose = withFeet(POSES.idle(0)), from = { ...pose };
  const opts = { panic: 0, bump: 0, air: 0 };
  let onStep = null, lastSin = 0, hat = true, visible = true;
  // Ground speed (u/s), effort and acceleration, smoothed so every change in pace eases in.
  let speedU = 0, effort = 0, accel = 0, lastHalf = 0;
  // Secondary motion: the satchel and the hat ride on springs; a landing squashes the legs.
  const bag = { y: 0, v: 0 }, hatS = { a: 0, v: 0 }, land = { y: 0, v: 0 };
  let prevBob = 0, prevBobV = 0;
  // The satchel is a pendulum hanging from the hip: gravity, the hip's own motion and the air.
  const bagP = { a: 0.2, v: 0 }, piv = { x: 0, y: 0, vx: 0, vy: 0, init: false };
  let light = LIGHT_DEFAULT, breath = 0, lift = 0;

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
      case "run": case "sprint": return POSES.run(t, phase, speedU, effort, accel, glance(t, opts.panic) * (1 - effort * 0.7));
      case "jump": return POSES.jump(Math.min(1, Math.max(0, (1 - opts.air) / 2)));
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

  let headPos = { x: 0, y: 0, a: 0 }, feetPos = null, handsPos = null;

  return {
    get state() { return state; },
    get mode() { return mode; },
    get hat() { return hat; },
    /** Where the head was last drawn (screen px), for dropping the hat. */
    get head() { return headPos; },
    /** Ankles and hands where they were last drawn (screen px): [near, far]. */
    get feet() { return feetPos; },
    get hands() { return handsPos; },
    set visible(v) { visible = v; },
    get visible() { return visible; },
    set onStep(fn) { onStep = fn; },
    setMode(m) { if (m === mode) return; Object.assign(from, pose); mode = m; blend = 0; },
    setState(next, o = {}) {
      Object.assign(opts, o);
      if (next === state) return;
      // Run and sprint are the same stride at different efforts: no cross-fade between them.
      const pace = s => s === "run" || s === "sprint";
      if (mode === "foot" && pace(state) && pace(next)) { state = next; return; }
      if (state === "jump" && pace(next)) phase = 0.02;      // land on the leading foot, mid-stride
      Object.assign(from, pose);
      blendDur = next === "jump" ? 0.1 : state === "jump" ? 0.16 : next === "crushed" ? 0.12 : 0.24;
      state = next; stateT = 0; blend = 0;
    },
    /** In the air: r is the vertical speed over the take-off speed (1 going up, -1 coming down). */
    setAir(r) { opts.air = r; },
    /** Touchdown: the legs soak it up (strength in u of squash). */
    landed(strength = 4) { land.v += strength * 22; },
    /** k: how close the boulder is, 0-1. bump: the vehicle's jolt in u. */
    setPanic(k, bump = 0) { opts.panic = k; opts.bump = bump; },
    /** speed: how fast the world is moving past, in u per second (drives the cycle and the scarf). */
    /** The zone's key light (see figure.js LIGHT_DEFAULT). */
    setLight(L) { light = L; },
    update(dt, speed = 0, liftU = 0) {
      t += dt; stateT += dt; lift = liftU;
      dt = Math.min(dt, 0.05);
      const moving = state === "run" || state === "sprint";
      // Pace follows the ground: the stride is solved from the real speed, so the feet stay put.
      const was = speedU;
      speedU = speed;
      accel = smooth(accel, Math.max(0, Math.min(1, (speedU - was) / Math.max(dt, 1e-3) / 400)), Math.min(1, dt * 4));
      const want = state === "sprint" ? 1 : Math.min(1, 0.15 + opts.panic * 0.75);
      effort = smooth(effort, want, Math.min(1, dt * (want > effort ? 3.5 : 1.2)));
      const cadence = !moving || mode === "seat" ? 0 : mode === "swim" ? (state === "sprint" ? 1.1 : 0.8 + opts.panic * 0.3)
        : cadenceFor(Math.max(speedU, 40));
      if (cadence) {
        phase = (phase + dt * TAU * cadence) % TAU;
        if (mode === "foot") {
          const half = Math.floor(phase / Math.PI);            // a new foot touches down each half cycle
          if (half !== lastHalf && onStep) onStep(0.6 + effort * 0.4);
          lastHalf = half;
        } else {
          const sn = Math.sin(phase);
          lastSin = sn;
        }
      }
      blend = Math.min(1, blend + dt / blendDur);
      const tgt = withFeet(target());
      const k = blend * blend * (3 - 2 * blend);
      for (const j of JOINTS) pose[j] = smooth(from[j], tgt[j], k);

      // Landing squash: a stiff, well-damped spring added on top of the pose.
      land.v += (-180 * land.y - 18 * land.v) * dt; land.y += land.v * dt;
      // The satchel lags the hips' bounce; the hat lags the head's nod.
      const bobV = (pose.bob - prevBob) / Math.max(dt, 1e-3), bobA = (bobV - prevBobV) / Math.max(dt, 1e-3);
      prevBob = pose.bob; prevBobV = bobV;
      bag.v += (-260 * bag.y - 14 * bag.v - Math.max(-3000, Math.min(3000, bobA)) * 0.02) * dt; bag.y += bag.v * dt;
      hatS.v += (-320 * hatS.a - 16 * hatS.v + Math.max(-3000, Math.min(3000, bobA)) * 0.00012) * dt; hatS.a += hatS.v * dt;
      bag.y = Math.max(-3, Math.min(3, bag.y)); hatS.a = Math.max(-0.12, Math.min(0.12, hatS.a));
      // Pendulum: phi'' = (-ax cos phi - (g - ay) sin phi) / L - c phi', with the pivot's acceleration
      // taken from the hip (bob, surge, jumps) and a drag that trails it behind at speed. u/s^2, g = 544.
      const px = pose.dx, py = -(HIP_H - pose.bob - land.y) - lift;
      if (!piv.init) { piv.x = px; piv.y = py; piv.init = true; }
      const dd = Math.max(dt, 1e-3), nvx = (px - piv.x) / dd, nvy = (py - piv.y) / dd;
      const ax = Math.max(-4000, Math.min(4000, (nvx - piv.vx) / dd)), ay = Math.max(-4000, Math.min(4000, (nvy - piv.vy) / dd));
      piv.x = px; piv.y = py; piv.vx = nvx; piv.vy = nvy;
      const Lb = 4.5, g0 = mode === "swim" ? 120 : 544, drag = mode === "foot" ? speed * speed * 0.004 : 0;
      for (let k = 0; k < 2; k++) {
        const h = dt / 2;
        bagP.v += ((-(ax + drag) * Math.cos(bagP.a) - (g0 - ay) * Math.sin(bagP.a)) / Lb - 5 * bagP.v) * h;
        bagP.a = Math.max(-1.3, Math.min(1.3, bagP.a + bagP.v * h));
      }
      breath += dt * (1.3 + effort * 2.4 + opts.panic * 1.2);
      stepScarf(dt, state === "crushed" ? 0 : speed * 0.9);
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
      const squash = Math.max(0, land.y);
      let P = pose;
      // A landing squash bends the knees rather than sinking the feet into the ground.
      if (squash > 0.05 && mode === "foot") {
        P = { ...pose };
        for (const [tk, kk] of [["tF", "kF"], ["tB", "kB"]]) {
          const th = pose[tk], bd = pose[kk];
          const ax = Math.sin(th) * LEN.thigh + Math.sin(th - bd) * LEN.shin, ay = Math.cos(th) * LEN.thigh + Math.cos(th - bd) * LEN.shin;
          [P[tk], P[kk]] = reach(ax, ay - squash);
        }
      }
      const out = drawFigure(g, {
        P, x, floorY, u, sil: silhouette, L: light, squash, mode, scarf, scarfLen, bagA: bagP.a, hat, hatA: hatS.a,
        panic: opts.panic, effort, state, t, breath, flutter: Math.min(1, speedU / 260 + 0.15), C: COLORS, LEN, HIP_H
      });
      headPos = out.head; feetPos = out.feet; handsPos = out.hands;
    }
  };
}
