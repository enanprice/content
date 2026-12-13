// The explorer in 3D: low-poly rigid parts on a bone hierarchy, driven by a port of the 2D gait in
// client/runner.js (cadenceFor, stride, reach, hermite, POSES.run, POSES.jump, the landing squash).
//
// Units: the gait works in u (1/100 of his height), exactly as runner.js does. The 3D model is in
// metres with u = HEIGHT / 100. x is forward (the 2D +x), y is up, z is to his left.
//
// The one thing added on top of the 2D code: a planted foot is locked to the world point where it
// touched down, and the leg is solved by IK from the hip to that point every frame. The 2D stride
// already moves the stance foot back at exactly the ground speed, so the lock only removes the last
// drift (speed or effort changing mid-stance) instead of fighting the pose.
import * as THREE from "three";

export const HEIGHT = 1.8;
export const U = HEIGHT / 100;
const TAU = Math.PI * 2;
export const LEN = { thigh: 23, shin: 23, torso: 30, neck: 4, head: 7.5, upper: 16, fore: 15 };
export const HIP_H = LEN.thigh + LEN.shin + 2;
const ANKLE = 2;
export const COLORS = {
  skin: "#c8906c", hair: "#2a1a12", shirt: "#b39a6a", shirtDark: "#8c7650", belt: "#3a2716",
  trousers: "#5f4b37", boot: "#2a211c", scarf: "#c63b2b", scarfDark: "#8e2419", strap: "#3b2a1b", bag: "#7a5a36",
  hat: "#d9c79c", hatShade: "#a8956a", band: "#5a4330"
};

// ---------------------------------------------------------------- ported from client/runner.js
export const lerp = (a, b, k) => a + (b - a) * k;
export const sstep = (a, b, x) => { const k = Math.min(1, Math.max(0, (x - a) / (b - a))); return k * k * (3 - 2 * k); };
const smooth = (a, b, k) => a + (b - a) * k;

/** Two-bone IK: the thigh angle and knee bend that put the ankle at (x, y) from the hip (u, y down). */
export function reach(x, y) {
  const L1 = LEN.thigh, L2 = LEN.shin, d = Math.min(Math.hypot(x, y), L1 + L2 - 0.05);
  const phi = Math.atan2(x, y);
  const hipAng = Math.acos(Math.max(-1, Math.min(1, (L1 * L1 + d * d - L2 * L2) / (2 * L1 * d))));
  const thigh = phi + hipAng;
  const kx = Math.sin(thigh) * L1, ky = Math.cos(thigh) * L1;
  const shin = Math.atan2(x - kx, y - ky);
  return [thigh, Math.max(0.04, thigh - shin)];
}
const hermite = (p0, p1, m0, m1, s) => {
  const s2 = s * s, s3 = s2 * s;
  return (2 * s3 - 3 * s2 + 1) * p0 + (s3 - 2 * s2 + s) * m0 + (-2 * s3 + 3 * s2) * p1 + (s3 - s2) * m1;
};
export const cadenceFor = v => 1.15 + v / 380;

/** runner.js stride(): one foot through a running stride. `from` replaces `back` as the swing's start (see lockedStride). */
function stride(c, v, f, duty, gy, effort, from = null) {
  const half = v * duty / (2 * f), front = half * 0.78 + 1.5, back = -half * 1.22 + 1.5;
  if (c < duty) {
    const s = c / duty;
    const heel = sstep(0.6, 1, s) * (0.55 + 0.25 * effort);
    const pitch = Math.PI / 2 + 0.22 * (1 - sstep(0, 0.18, s)) - heel;
    return { x: lerp(front, back, s) + 5 * (1 - Math.cos(heel)), y: gy - Math.sin(heel) * 5, pitch, stance: true, s, heel, base: lerp(front, back, s), front };
  }
  const s = (c - duty) / (1 - duty), T = (1 - duty) / f;
  const x = hermite(from == null ? back : from, front, -v * T * 0.55, -v * T * 0.22, s);
  const lift = (8 + 0.065 * v) * (0.85 + 0.3 * effort) * Math.pow(Math.sin(Math.PI * Math.pow(s, 0.78)), 1.1);
  const pitch = Math.PI / 2 - lerp(0.8, -0.18, sstep(0, 0.9, s));
  return { x, y: gy - Math.sin(0.8 * (1 - s)) * 5 * (1 - s) - lift, pitch, stance: false, s, front };
}

/** POSES.run from runner.js, returning the foot targets as well as the joint angles. */
function runPose(t, p, v, e, acc, look) {
  const f = cadenceFor(v), duty = lerp(0.39, 0.27, e), c = p / TAU;
  const w = (c % 0.5) / 0.5, sd = 2 * duty;
  const bob = lerp(2.1, 2.6, e) + (w < sd ? lerp(1.0, 1.5, e) * Math.sin(Math.PI * w / sd) : -lerp(1.2, 2.0, e) * Math.sin(Math.PI * (w - sd) / (1 - sd)));
  const gy = HIP_H - bob - ANKLE;
  const dx = -0.7 * Math.cos(2 * p);
  const ap = p - 0.3, sw = lerp(0.72, 1.08, e);
  const arm = s => { const a = -sw * Math.sin(s); return a > 0 ? a * 0.82 : a; };
  const elb = a => 1.45 + 0.38 * (a / sw);
  const aF = arm(ap), aB = arm(ap + Math.PI);
  const lean = lerp(0.2, 0.38, e) + acc * 0.18 + 0.025 * Math.sin(2 * p - 0.6) - look * 0.12;
  return { lean, bob, dx, gy, f, duty, c, aF, eF: elb(aF), aB, eB: elb(aB),
           head: -lean * 0.55 + 0.06 + 0.03 * Math.sin(2 * p - 1.2) - look * 0.3, look };
}

/** POSES.jump from runner.js. k: 0 at take-off, 0.5 at the top, 1 landing. */
function jumpPose(k) {
  const K = [
    { lean: 0.36, bob: -1, tF: 1.0, kF: 1.35, tB: -0.45, kB: 0.25, aF: -0.95, eF: 1.25, aB: 1.15, eB: 1.35, head: -0.12 },
    { lean: 0.26, bob: -3, tF: 1.35, kF: 1.95, tB: 0.55, kB: 1.95, aF: 1.45, eF: 0.75, aB: 0.35, eB: 1.0, head: -0.08 },
    { lean: 0.16, bob: 1.5, tF: 0.5, kF: 0.4, tB: -0.05, kB: 1.25, aF: 0.6, eF: 1.1, aB: -0.55, eB: 1.25, head: 0 }];
  const a = k < 0.5 ? K[0] : K[1], b = k < 0.5 ? K[1] : K[2], s = sstep(0, 1, k < 0.5 ? k * 2 : k * 2 - 1);
  const out = { dx: 0, look: 0 };
  for (const j in a) out[j] = lerp(a[j], b[j], s);
  out.fF = Math.PI / 2 - lerp(0.5, 0.05, k); out.fB = Math.PI / 2 - lerp(0.9, 0.3, k);
  return out;
}
/** POSES.ready (startled, half turned). */
const readyPose = () => ({ lean: 0.3, bob: 4, dx: 0, tF: 0.55, kF: 1.0, tB: -0.35, kB: 0.55, aF: -0.5, eF: 1.3, aB: 0.55, eB: 1.2, head: -0.1, look: 1 });
const JOINTS = ["lean", "bob", "dx", "tF", "kF", "tB", "kB", "fF", "fB", "aF", "eF", "aB", "eB", "head", "look"];

// ---------------------------------------------------------------- the model
const mats = {};
function mat(hex, o = {}) {
  const key = hex + JSON.stringify(o);
  if (!mats[key]) mats[key] = new THREE.MeshStandardMaterial({ color: hex, roughness: 0.82, metalness: 0, flatShading: true, ...o });
  return mats[key];
}
/** A tapered limb hanging down from its joint (along -y), length in u. */
function limb(len, r0, r1, color, seg = 7) {
  const g = new THREE.CylinderGeometry(r0 * U, r1 * U, Math.abs(len) * U, seg, 2);
  g.translate(0, -len * U / 2, 0);
  const m = new THREE.Mesh(g, mat(color)); m.castShadow = true; m.receiveShadow = true;
  return m;
}
function ball(r, color, detail = 1) {
  const m = new THREE.Mesh(new THREE.IcosahedronGeometry(r * U, detail), mat(color)); m.castShadow = true; m.receiveShadow = true;
  return m;
}
function box(w, h, d, color) {
  const m = new THREE.Mesh(new THREE.BoxGeometry(w * U, h * U, d * U), mat(color)); m.castShadow = true; m.receiveShadow = true;
  return m;
}
const grp = (parent, x = 0, y = 0, z = 0) => { const g = new THREE.Group(); g.position.set(x * U, y * U, z * U); if (parent) parent.add(g); return g; };

/** The sun helmet: a pith-style dome with a wide brim and a band. Separate, so it can come off. */
export function makeHelmet() {
  // A pith-style sun helmet: a tall rounded dome, a narrow brim that slopes down all round and is a
  // little longer front and back, a band, and a small vent button on top. Not a fedora: no crease,
  // no pinch, no flat brim.
  const h = new THREE.Group();
  const r = LEN.head;
  const pts = [];
  for (let i = 0; i <= 10; i++) { const a = (i / 10) * Math.PI / 2; pts.push(new THREE.Vector2(Math.cos(a) * r * 1.18 * U, Math.sin(a) * r * 1.38 * U)); }
  const domeG = new THREE.LatheGeometry(pts, 14);
  domeG.scale(1.14, 1, 1);
  const dome = new THREE.Mesh(domeG, mat(COLORS.hat)); dome.castShadow = true; dome.position.y = 0.1 * r * U;
  // Brim: a shallow cone (wider at the bottom), sloping down from the dome.
  const brimG = new THREE.CylinderGeometry(r * 1.2 * U, r * 1.62 * U, r * 0.32 * U, 16, 1, true);
  brimG.scale(1.22, 1, 1);
  const brim = new THREE.Mesh(brimG, mat(COLORS.hatShade, { side: THREE.DoubleSide })); brim.castShadow = true; brim.position.y = -0.04 * r * U;
  const band = new THREE.Mesh(new THREE.CylinderGeometry(r * 1.19 * U, r * 1.2 * U, 1.5 * U, 16, 1), mat(COLORS.band));
  band.scale.set(1.14, 1, 1); band.position.y = 0.2 * r * U + 0.75 * U;
  const tip = new THREE.Mesh(new THREE.CylinderGeometry(0.7 * U, 1.0 * U, 0.9 * U, 8), mat(COLORS.hatShade)); tip.position.y = (0.1 + 1.38) * r * U;
  h.add(dome, brim, band, tip);
  return h;
}

export function createExplorer() {
  const root = new THREE.Group();          // on the ground, at his position, facing +x
  const body = grp(root);                  // jump height
  const pelvis = grp(body, 0, HIP_H);
  const hipMesh = box(11, 7, 17, COLORS.trousers); hipMesh.position.y = 1 * U; pelvis.add(hipMesh);

  // Legs: F is his left leg (z+), B his right. Each: thigh -> knee -> ankle -> ball (toe joint).
  const leg = side => {
    const z = side * 4.8;
    const hip = grp(pelvis, 0, 0, z);
    hip.add(limb(LEN.thigh, 4.3, 3.5, COLORS.trousers));
    const hj = ball(4.2, COLORS.trousers); hip.add(hj);
    const knee = grp(hip, 0, -LEN.thigh, 0);
    knee.add(limb(LEN.shin, 3.4, 2.7, COLORS.trousers));
    const kj = ball(3.5, COLORS.trousers); knee.add(kj);
    const ankle = grp(knee, 0, -LEN.shin, 0);
    // The boot: local -y is the sole's direction (forward when flat), local +x is up. Its sole sits ANKLE u below the ankle.
    const cuff = new THREE.Mesh(new THREE.CylinderGeometry(3.2 * U, 3.0 * U, 6 * U, 7), mat(COLORS.boot)); cuff.castShadow = true;
    cuff.rotation.z = Math.PI / 2; cuff.position.set(1.2 * U, 0.2 * U, 0); ankle.add(cuff);
    const sole = box(3.6, 6.2, 4.4, COLORS.boot); sole.position.set(-0.2 * U, -1.9 * U, 0); ankle.add(sole);
    const ballJ = grp(ankle, 0, -5, 0);
    const toe = box(3.0, 3.2, 4.4, COLORS.boot); toe.position.set(-0.5 * U, -1.4 * U, 0); ballJ.add(toe);
    const heel = box(2.4, 2.0, 4.0, "#1d1713"); heel.position.set(-1.0 * U, 1.0 * U, 0); ankle.add(heel);
    return { hip, knee, ankle, ballJ, side };
  };
  const legF = leg(1), legB = leg(-1);

  // Spine: leans forward by rotating about z (negative = towards +x).
  const spine = grp(pelvis, 0, 2);
  const torsoG = new THREE.CylinderGeometry(9.2 * U, 7.4 * U, (LEN.torso - 2) * U, 8, 2);
  torsoG.translate(0, (LEN.torso - 2) / 2 * U, 0); torsoG.scale(0.82, 1, 1.05);
  const torso = new THREE.Mesh(torsoG, mat(COLORS.shirt)); torso.castShadow = true; torso.receiveShadow = true; spine.add(torso);
  // Shirt pockets and placket in the shadow colour, a belt with a buckle.
  const placket = box(0.6, 20, 1.2, COLORS.shirtDark); placket.position.set(7.4 * U, 15 * U, 0); spine.add(placket);
  for (const s of [1, -1]) { const p = box(1, 4.5, 4.4, COLORS.shirtDark); p.position.set(7.3 * U, 20 * U, s * 4 * U); spine.add(p); }
  const belt = new THREE.Mesh(new THREE.CylinderGeometry(7.8 * U, 7.8 * U, 3.2 * U, 10), mat(COLORS.belt)); belt.scale.set(0.84, 1, 1.07); belt.position.y = 1.2 * U; spine.add(belt);
  const buckle = box(1, 2.6, 3, "#9b7b3a"); buckle.position.set(6.6 * U, 1.2 * U, 0); spine.add(buckle);
  // Strap across the chest, right shoulder to left hip; the satchel hangs on the left hip on a spring.
  const strapG = new THREE.BoxGeometry(1.1 * U, 36 * U, 2.4 * U);
  const strap = new THREE.Mesh(strapG, mat(COLORS.strap)); strap.position.set(0, 14 * U, 0); strap.rotation.x = -0.62;
  const strapF = new THREE.Group(); strapF.position.set(7.1 * U, 0, 0); strapF.add(strap); spine.add(strapF);
  const strapBk = strap.clone(); const strapB = new THREE.Group(); strapB.position.set(-7.1 * U, 0, 0); strapB.add(strapBk); spine.add(strapB);
  const bagPivot = grp(pelvis, -1, 1, 9.6);
  const bag = box(8, 7.5, 3.6, COLORS.bag); bag.position.y = -2 * U; bagPivot.add(bag);
  const flap = box(8.4, 3.2, 4, "#5e4428"); flap.position.y = 0.6 * U; bagPivot.add(flap);

  const neck = grp(spine, 0, LEN.torso);
  neck.add(limb(-LEN.neck, 2.6, 2.6, COLORS.skin));
  // Scarf knot around the neck.
  const knot = new THREE.Mesh(new THREE.TorusGeometry(4.4 * U, 1.9 * U, 5, 10), mat(COLORS.scarf)); knot.rotation.x = Math.PI / 2; knot.position.y = 1.2 * U; knot.castShadow = true; neck.add(knot);
  const knotTip = ball(2.0, COLORS.scarf, 0); knotTip.position.set(4.2 * U, 0.2 * U, 1.5 * U); neck.add(knotTip);

  const headYaw = grp(neck, 0, LEN.neck);
  const headPitch = grp(headYaw);
  const headC = grp(headPitch, 0, LEN.head);
  const skull = ball(LEN.head, COLORS.skin, 2); skull.scale.set(0.98, 1.04, 0.9); headC.add(skull);
  const hairG = new THREE.SphereGeometry(LEN.head * 1.04 * U, 10, 7, Math.PI * 1.5, Math.PI, 0.25, Math.PI * 0.55);
  const hair = new THREE.Mesh(hairG, mat(COLORS.hair)); hair.castShadow = true; headC.add(hair);
  const nose = box(2.4, 2.6, 2.0, "#b97d5b"); nose.position.set(7.0 * U, -0.8 * U, 0); headC.add(nose);
  const ear = s => { const e = ball(1.6, "#b97d5b", 0); e.scale.set(0.6, 1, 0.5); e.position.set(-0.5 * U, -0.5 * U, s * 6.6 * U); headC.add(e); };
  ear(1); ear(-1);
  const eyes = [];
  for (const s of [1, -1]) {
    const eye = grp(headC, 5.7, 1.0, s * 2.7);
    const white = new THREE.Mesh(new THREE.SphereGeometry(1.6 * U, 10, 8), new THREE.MeshStandardMaterial({ color: "#f4ecdf", roughness: 0.4, emissive: "#3a352c" }));
    const pupil = new THREE.Mesh(new THREE.SphereGeometry(0.8 * U, 6, 5), new THREE.MeshStandardMaterial({ color: "#1b120c", roughness: 0.3 }));
    pupil.position.x = 1.0 * U;
    const brow = box(0.7, 0.6, 3.2, "#3c2314"); brow.position.set(0.9 * U, 2.6 * U, 0);
    eye.add(white, pupil, brow);
    eyes.push({ eye, white, pupil, brow, s });
  }
  const mouth = box(0.6, 0.7, 3.0, "#6d3a26"); mouth.position.set(6.6 * U, -4.2 * U, 0); headC.add(mouth);
  const chin = ball(3.2, COLORS.skin, 1); chin.scale.set(1, 0.7, 1.2); chin.position.set(3.5 * U, -5 * U, 0); headC.add(chin);

  // The helmet rides on a spring above the head; it can be knocked off (taken out of the rig).
  const hatMount = grp(headC, -0.4, 2.6);
  const hatLag = grp(hatMount);
  const helmet = makeHelmet(); hatLag.add(helmet);

  // Arms: the arm swinging with leg F is on the opposite side (his right), as a runner's would be.
  const arm = side => {
    const sh = grp(spine, 0, LEN.torso - 3, side * 9.6);
    const upper = grp(sh);
    upper.add(limb(LEN.upper, 3.0, 2.6, COLORS.shirt));
    const sj = ball(3.3, COLORS.shirt); upper.add(sj);
    const cuffM = limb(3, 3.0, 3.0, COLORS.shirtDark); cuffM.position.y = -(LEN.upper - 3.2) * U; upper.add(cuffM);
    const elbow = grp(upper, 0, -LEN.upper);
    elbow.add(limb(LEN.fore, 2.3, 1.9, COLORS.skin));
    const hand = ball(2.7, COLORS.skin, 1); hand.position.y = -LEN.fore * U; elbow.add(hand);
    return { sh, upper, elbow, side };
  };
  const armF = arm(-1), armB = arm(1);

  // Scarf tail: a 6-segment verlet chain from the back of the neck, drawn as a flat ribbon.
  const SEGS = 6;
  const tailGeo = new THREE.BufferGeometry();
  const tailPos = new Float32Array((SEGS + 1) * 2 * 3);
  tailGeo.setAttribute("position", new THREE.BufferAttribute(tailPos, 3));
  const idx = [];
  for (let i = 0; i < SEGS; i++) { const a = i * 2; idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); }
  tailGeo.setIndex(idx);
  const tail = new THREE.Mesh(tailGeo, new THREE.MeshStandardMaterial({ color: COLORS.scarf, roughness: 0.9, side: THREE.DoubleSide, flatShading: true }));
  tail.castShadow = true; tail.frustumCulled = false;
  const scarfNodes = Array.from({ length: SEGS + 1 }, () => ({ p: new THREE.Vector3(), q: new THREE.Vector3() }));
  const scarfAnchor = grp(neck, -3.8, 1.5, 0);

  const parts = { root, body, pelvis, spine, neck, headYaw, headPitch, headC, hatMount, hatLag, helmet, legF, legB, armF, armB, bagPivot, eyes, tail };

  // ------------------------------------------------------------ state (ported from createRunner)
  const S = {
    t: 0, phase: 0, effort: 0.3, acc: 0, state: "run", blend: 1, blendDur: 0.22, from: null, pose: null,
    air: 0, jy: 0, land: { y: 0, v: 0 }, bag: { y: 0, v: 0 }, hatS: { a: 0, v: 0 }, prevBob: 0, prevBobV: 0,
    look: 0, panic: 0, wide: 1, hat: true, scarfInit: false,
    locks: { F: null, B: null }, lift: { F: null, B: null }, wasStance: { F: false, B: false }
  };
  let onStep = null;

  function setState(next) {
    if (next === S.state) return;
    if (S.state === "jump" && next === "run") S.phase = 0.02 * TAU;   // land on the leading foot, mid-stride
    S.from = { ...S.pose };
    S.blendDur = next === "jump" ? 0.1 : S.state === "jump" ? 0.16 : next === "crushed" ? 0.12 : 0.24;
    S.state = next; S.blend = 0;
  }

  // World x of the body origin (set from outside every step).
  let worldX = 0;

  /**
   * Advance by dt. o: { x (world, m), v (u/s), effort (target 0-1), look (0-1), panic, jumpK (0-1 or null), jy (u) }.
   * Feet in stance are locked to world points; everything else follows runner.js.
   */
  function update(dt, o) {
    S.t += dt;
    worldX = o.x;
    const want = o.effort;
    S.effort = smooth(S.effort, want, Math.min(1, dt * (want > S.effort ? 3.5 : 1.2)));
    S.look = o.look; S.panic = o.panic;
    S.jy = o.jy || 0;
    const v = o.v;
    if (S.state === "run") {
      S.phase = (S.phase + dt * TAU * cadenceFor(Math.max(v, 40))) % TAU;
    }
    S.blend = Math.min(1, S.blend + dt / S.blendDur);
    const k = S.blend * S.blend * (3 - 2 * S.blend);
    let tgt, R = null;
    if (S.state === "run") {
      R = runPose(S.t, S.phase, v, S.effort, S.acc, S.look);
      tgt = { lean: R.lean, bob: R.bob, dx: R.dx, aF: R.aF, eF: R.eF, aB: R.aB, eB: R.eB, head: R.head, look: R.look };
    } else if (S.state === "jump") tgt = jumpPose(o.jumpK);
    else if (S.state === "ready") tgt = readyPose();
    else tgt = { ...S.pose };
    if (!S.pose) { S.pose = { ...tgt }; S.from = { ...tgt }; }
    const P = {};
    for (const j of JOINTS) if (tgt[j] !== undefined) P[j] = S.from[j] !== undefined && S.blend < 1 ? smooth(S.from[j], tgt[j], k) : tgt[j];

    // Landing squash: a stiff, well-damped spring (runner.js).
    S.land.v += (-180 * S.land.y - 18 * S.land.v) * dt; S.land.y += S.land.v * dt;
    const squash = Math.max(0, S.land.y);

    // Legs.
    const legs = [["F", 0, "tF", "kF", "fF"], ["B", 0.5, "tB", "kB", "fB"]];
    for (const [L, off, tk, kk, fk] of legs) {
      if (S.state === "run") {
        const c = (R.c + off) % 1;
        const lift = S.lift[L];
        const A = stride(c, v, R.f, R.duty, R.gy, S.effort, lift);
        let ax = A.x, ay = A.y, pitch = A.pitch;
        if (A.stance) {
          if (!S.wasStance[L] || !S.locks[L]) {
            // Touchdown: lock where the 2D stride puts the foot, and say so (a footstep).
            S.locks[L] = worldX / U + A.base;
            if (S.wasStance[L] === false && onStep) onStep(L, S.t, 0.6 + S.effort * 0.4);
          }
          // Body-relative x of the locked point, plus the heel-to-toe roll from runner.js.
          ax = S.locks[L] - worldX / U + 5 * (1 - Math.cos(A.heel));
          S.lift[L] = null;
        } else {
          if (S.wasStance[L] && S.locks[L] != null) S.lift[L] = S.locks[L] - worldX / U;   // the swing starts where the foot really was
          S.locks[L] = null;
        }
        S.wasStance[L] = A.stance;
        // The hips sit dx forward and bob down; solve the leg from the hip to the ankle target.
        const hipY = HIP_H - P.bob - squash;
        // The ankle's target depth below the hip: on the ground it is ANKLE u up, lifted by (gy - y) in the swing.
        const [th, kb] = reach(ax - P.dx, hipY - ANKLE - (R.gy - ay));
        P[tk] = th; P[kk] = kb; P[fk] = pitch;
        P["toe" + L] = A.stance ? Math.max(0, Math.PI / 2 - pitch) : Math.max(0, (Math.PI / 2 - pitch) * 0.3);
        P["plant" + L] = A.stance;
      } else {
        S.locks[L] = null; S.lift[L] = null; S.wasStance[L] = null;
        if (P[fk] === undefined) P[fk] = P[tk] - P[kk] + Math.PI / 2;
        P["toe" + L] = 0; P["plant" + L] = false;
        if (squash > 0.05 && S.state !== "crushed") {
          const kx = Math.sin(P[tk]) * LEN.thigh, ky = Math.cos(P[tk]) * LEN.thigh;
          const ax = kx + Math.sin(P[tk] - P[kk]) * LEN.shin, ay = ky + Math.cos(P[tk] - P[kk]) * LEN.shin;
          [P[tk], P[kk]] = reach(ax, ay - squash);
        }
      }
    }
    // Leg angles from a blend (jump out) for the swing leg; a planted leg is always exact.
    if (S.blend < 1 && S.from) for (const [L, , tk, kk, fk] of legs) {
      if (P["plant" + L] && S.state === "run") continue;
      if (S.from[tk] !== undefined) { P[tk] = smooth(S.from[tk], P[tk], k); P[kk] = smooth(S.from[kk], P[kk], k); P[fk] = smooth(S.from[fk], P[fk], k); }
    }
    S.pose = P;

    // Secondary motion (runner.js): the satchel lags the hips' bounce, the hat lags the head's nod.
    const bobV = (P.bob - S.prevBob) / Math.max(dt, 1e-3), bobA = (bobV - S.prevBobV) / Math.max(dt, 1e-3);
    S.prevBob = P.bob; S.prevBobV = bobV;
    S.bag.v += (-260 * S.bag.y - 14 * S.bag.v - Math.max(-3000, Math.min(3000, bobA)) * 0.02) * dt; S.bag.y += S.bag.v * dt;
    S.hatS.v += (-320 * S.hatS.a - 16 * S.hatS.v + Math.max(-3000, Math.min(3000, bobA)) * 0.00012) * dt; S.hatS.a += S.hatS.v * dt;
    S.bag.y = Math.max(-3, Math.min(3, S.bag.y)); S.hatS.a = Math.max(-0.12, Math.min(0.12, S.hatS.a));

    S.wide = S.state === "ready" ? 1.5 : 1 + S.panic * 0.6;
    apply(P, squash);
    stepScarf(dt, v, o.windOff);
  }

  /** Put the pose on the bones. */
  function apply(P, squash) {
    root.position.x = worldX;
    body.position.y = S.jy * U;
    pelvis.position.set(P.dx * U, (HIP_H - P.bob - squash) * U, 0);
    for (const [Lg, tk, kk, fk, L] of [[legF, "tF", "kF", "fF", "F"], [legB, "tB", "kB", "fB", "B"]]) {
      Lg.hip.rotation.z = P[tk];
      Lg.knee.rotation.z = -P[kk];
      Lg.ankle.rotation.z = P[fk] - (P[tk] - P[kk]);
      Lg.ballJ.rotation.z = P["toe" + L] || 0;
    }
    spine.rotation.z = -P.lean;
    spine.rotation.y = -S.look * 0.42 * lookSide;
    headPitch.rotation.z = -P.head + S.look * 0.18;
    headYaw.rotation.y = -S.look * 1.35 * lookSide;
    for (const [A, ak, ek] of [[armF, "aF", "eF"], [armB, "aB", "eB"]]) {
      A.upper.rotation.z = P[ak] + 1.5 * P.lean;
      A.upper.rotation.x = A.side * 0.12;
      A.elbow.rotation.z = P[ek];
    }
    bagPivot.position.y = (1 + S.bag.y) * U;
    bagPivot.rotation.z = -P.lean * 0.4 + S.bag.y * 0.06;
    hatLag.rotation.z = -S.hatS.a;
    for (const e of eyes) {
      e.white.scale.setScalar(S.wide);
      // Looking back: the pupils slide to the corner nearest the boulder.
      e.pupil.position.set((1.0 - S.look * 0.5) * U * S.wide, 0, -lookSide * S.look * 0.7 * U);
      e.brow.position.y = (2.5 + (S.wide - 1) * 1.6) * U;
      e.brow.rotation.x = e.s * S.panic * 0.25;
    }
  }

  // Scarf: verlet in world space, pinned at the back of the neck, blown back by the run.
  const tmp = new THREE.Vector3(), anchorW = new THREE.Vector3();
  let wind = 0;
  function stepScarf(dt, v, windOff) {
    root.updateMatrixWorld(true);
    scarfAnchor.getWorldPosition(anchorW);
    const seg = (2.9 + 0.5 * S.effort) * U;
    if (!S.scarfInit) {
      scarfNodes.forEach((n, i) => { n.p.set(anchorW.x - i * seg, anchorW.y - i * 0.3 * U, anchorW.z); n.q.copy(n.p); });
      S.scarfInit = true;
    }
    // Air speed past him: his own speed backwards, stronger with effort; a seeded flutter on top.
    wind = smooth(wind, windOff ? 0 : -(v * U) * (1.4 + 0.8 * S.effort), Math.min(1, dt * 6));
    const sub = 3, h = dt / sub;
    for (let s = 0; s < sub; s++) {
      for (let i = 1; i < scarfNodes.length; i++) {
        const n = scarfNodes[i], r = i / SEGS;
        tmp.copy(n.p).sub(n.q).multiplyScalar(0.93);
        n.q.copy(n.p);
        const flut = Math.sin(S.t * 13.1 + i * 1.7) * 0.9 + Math.sin(S.t * 7.3 + i) * 0.6;
        // The body moves forward through the air: relative to the world the scarf is dragged by the
        // anchor; the wind term pulls each node back towards where the air leaves it.
        n.p.add(tmp);
        n.p.x += ((wind * 2.2) * r * 0.5 - (n.p.x - (anchorW.x - i * seg)) * 6) * h * h * (windOff ? 0 : 1);
        n.p.y += (-9.8 * (windOff ? 1 : 0.35) + flut * 2.4 * r) * h * h;
        n.p.z += (flut * 1.4 * r - (n.p.z - anchorW.z) * 3) * h * h;
      }
      for (let it = 0; it < 4; it++) {
        scarfNodes[0].p.copy(anchorW);
        for (let i = 1; i < scarfNodes.length; i++) {
          const a = scarfNodes[i - 1].p, b = scarfNodes[i].p;
          tmp.copy(b).sub(a); const d = tmp.length() || 1e-4, diff = (d - seg) / d;
          if (i === 1) b.addScaledVector(tmp, -diff);
          else { a.addScaledVector(tmp, diff * 0.5); b.addScaledVector(tmp, -diff * 0.5); }
        }
        // Never through the floor.
        for (const n of scarfNodes) if (n.p.y < 0.02) n.p.y = 0.02;
      }
    }
    // Ribbon: width across z, tapering a little to the end.
    const pos = tail.geometry.attributes.position;
    scarfNodes.forEach((n, i) => {
      const w = (2.6 - i * 0.18) * U;
      pos.setXYZ(i * 2, n.p.x, n.p.y + 0.4 * U, n.p.z - w);
      pos.setXYZ(i * 2 + 1, n.p.x, n.p.y - 0.4 * U, n.p.z + w);
    });
    pos.needsUpdate = true; tail.geometry.computeVertexNormals(); tail.geometry.computeBoundingSphere();
  }

  let lookSide = 1;
  return {
    root, tail, parts, S,
    set onStep(fn) { onStep = fn; },
    set lookSide(s) { lookSide = s; },
    update, setState,
    landed(strength = 5) { S.land.v += strength * 22; },
    get state() { return S.state; },
    /** World position of a foot's ankle and ball (toe joint), for the foot-slip check. */
    feet() {
      root.updateMatrixWorld(true);
      const out = {};
      for (const [L, Lg] of [["F", legF], ["B", legB]]) {
        out[L] = { ankle: Lg.ankle.getWorldPosition(new THREE.Vector3()), ball: Lg.ballJ.getWorldPosition(new THREE.Vector3()),
                   planted: !!(S.pose && S.pose["plant" + L]), heel: S.pose && S.pose["f" + L] < Math.PI / 2 - 0.01 };
      }
      return out;
    },
    /** Knock the helmet off: returns it (detached, in world space) for the scene to roll away. */
    loseHelmet(scene) {
      if (!S.hat) return null;
      S.hat = false;
      helmet.updateMatrixWorld(true);
      const m = helmet.matrixWorld.clone();
      hatLag.remove(helmet);
      m.decompose(helmet.position, helmet.quaternion, helmet.scale);
      scene.add(helmet);
      return helmet;
    }
  };
}
