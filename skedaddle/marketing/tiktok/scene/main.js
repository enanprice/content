// The render page. Playwright calls window.__render(frame) for every frame in order; it advances a
// fixed-step simulation (1/120 s) to t = frame / 30 and draws the scene, the game UI, the browser
// segment or the end card. No requestAnimationFrame, no wall clock, no Math.random.
import * as THREE from "three";
import { EffectComposer } from "three/addons/postprocessing/EffectComposer.js";
import { RenderPass } from "three/addons/postprocessing/RenderPass.js";
import { BokehPass } from "three/addons/postprocessing/BokehPass.js";
import { OutputPass } from "three/addons/postprocessing/OutputPass.js";
import { createExplorer, U, HIP_H, lerp, sstep } from "./rig.js";
import { buildTemple, buildCaves, buildJungle, createBoulder, createParticles, createSplinters, rngFor, BOULDER_R } from "./world.js";
import * as TL from "./timeline.js";
import { setupOverlay, applyUI, syncAnimations, ZONES } from "./overlay.js";
import { renderSoundtrack } from "./audio.js";
import { drawRoute, hangVines } from "/game/client/map.js";
import { WIPES } from "/game/client/zones.js";
import { GAME_NAME, GAME_TAGLINE } from "/game/shared/config.js";

const W = 1080, H = 1920, STEPS = 4, DT = 1 / (TL.FPS * STEPS);
const $ = id => document.getElementById(id);
const params = new URLSearchParams(location.search);

// ---------------------------------------------------------------- renderer and sets
const renderer = new THREE.WebGLRenderer({ canvas: $("gl"), antialias: true, preserveDrawingBuffer: true, powerPreference: "high-performance" });
renderer.setPixelRatio(1); renderer.setSize(W, H, false);
renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.0;
const camera = new THREE.PerspectiveCamera(55, W / H, 0.05, 160);

const R = BOULDER_R;
const sets = {
  temple: buildTemple(),
  cavern: buildCaves(0, 46),
  jungle: buildJungle(14, 100, TL.JUMP.treeX)
};
const EXPOSURE = { temple: 1.15, cavern: 1.25, jungle: 0.92 };
const DUST = { temple: [0.55, 0.45, 0.33], cavern: [0.42, 0.4, 0.38], jungle: [0.5, 0.42, 0.3] };
for (const s of Object.values(sets)) {
  const k = s.key;
  k.shadow.mapSize.set(2048, 2048);
  Object.assign(k.shadow.camera, { left: -11, right: 11, top: 11, bottom: -11, near: 0.5, far: 45 });
  k.shadow.bias = -0.0006; k.shadow.normalBias = 0.02;
}

const explorer = createExplorer();
const boulder = createBoulder();
const particles = createParticles(700);
// Stones skittering ahead of the boulder.
const stoneMesh = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(1, 0), new THREE.MeshStandardMaterial({ color: "#7d6a52", roughness: 0.9, flatShading: true }), 40);
stoneMesh.castShadow = true; stoneMesh.frustumCulled = false;
const stones = [];
const splinters = createSplinters(sets.jungle.scene, TL.JUMP.treeX, sets.jungle.trunkR);
const halves = [0, 1].map(i => {
  const m = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.25, 3.6, 8), new THREE.MeshStandardMaterial({ color: "#4d3d2b", roughness: 0.9, flatShading: true }));
  m.castShadow = true; m.visible = false; sets.jungle.scene.add(m); return m;
});
// A soft fill that rides with the camera, so his face reads under the helmet brim in every set.
const fill = new THREE.PointLight("#ffe6c4", 2.2, 9, 1.2);
const actors = [explorer.root, explorer.tail, boulder.group, particles.pts, stoneMesh, fill];
let current = null;
function useSet(id) {
  if (current === id) return;
  current = id;
  for (const a of actors) sets[id].scene.add(a);
  renderer.toneMappingExposure = EXPOSURE[id];
}

// Depth of field for the opening rack focus.
const composer = new EffectComposer(renderer);
const renderPass = new RenderPass(sets.temple.scene, camera);
const bokeh = new BokehPass(sets.temple.scene, camera, { focus: 1.4, aperture: 0.012, maxblur: 0.014 });
composer.addPass(renderPass); composer.addPass(bokeh); composer.addPass(new OutputPass());
composer.setSize(W, H);

// ---------------------------------------------------------------- simulation
const rnd = rngFor("sim");
let step = 0;                                            // simulation steps taken (t = step * DT)
const footsteps = [];                                    // { at, foot, strength }
explorer.onStep = (foot, at, strength) => footsteps.push({ at, foot, strength });
const slip = { F: null, B: null, log: [], max: 0, frames: 0 };
let crushed = false, helmet = null, helmetStart = null, smashed = false, lastBx = null;
const impulses = [];                                     // camera kicks: { at, px, decay }
const kick = (at, px, decay = 0.25) => impulses.push({ at, px, decay });
kick(TL.T.sweden, 9, 0.3); kick(TL.T.iceland, 9, 0.3);
if (TL.SMASH_T) kick(TL.SMASH_T, 10, 0.35);
kick(TL.JUMP.t1, 4, 0.2);

function stepSim() {
  step++;
  const t = step * DT;
  const zone = TL.zoneAt(t);
  const X = TL.explorerX(t);
  // The explorer.
  if (!crushed) {
    const j = TL.jumpState(t);
    if (j && explorer.state === "run") explorer.setState("jump");
    if (!j && explorer.state === "jump") { explorer.setState("run"); explorer.landed(5); }
    explorer.update(DT, { x: X, v: TL.speedAt(t), effort: TL.effortAt(t), look: TL.povLook(t), panic: TL.closeness(t),
                          jumpK: j ? j.k : 0, jy: j ? j.y : 0 });
    if (t >= TL.T.crush) crush(t, X);
  }
  // The boulder: rolls without sliding (angle = distance / R), hops a little through the tree.
  const gap = TL.boulderGap(t), bx = X - gap - R;
  let hop = 0;
  if (TL.SMASH_T && t >= TL.SMASH_T && t < TL.SMASH_T + 0.4) { const k = (t - TL.SMASH_T) / 0.4; hop = Math.sin(Math.PI * k) * 0.22; }
  boulder.group.position.set(bx, R + hop, 0);
  boulder.spin.rotation.z = -bx / R;
  const bv = lastBx == null ? 0 : (bx - lastBx) / DT; lastBx = bx;
  // Dust from where it meets the ground; stones skittering ahead of it.
  if (!(t >= TL.T.crush + 0.3)) {
    const n = Math.max(0, bv) * 0.55 * DT * 60;
    let k = n; while (k > 0) {
      if (rnd() < k) {
        const c = DUST[zone];
        particles.spawn({ x: bx + (rnd() - 0.3) * R * 0.5, y: 0.08 + rnd() * 0.25, z: (rnd() - 0.5) * R * 1.4, vx: -0.6 + rnd() * 1.6, vy: 0.4 + rnd() * 1.2, vz: (rnd() - 0.5) * 1.6,
                          life: 0.9 + rnd() * 0.9, size: 0.22 + rnd() * 0.3, grow: 2.2, a: 0.32, r: c[0], g2: c[1], b: c[2], g: -0.1, drag: 0.35 });
      }
      k -= 1;
    }
    if (bv > 0.5 && rnd() < DT * 7 && stones.length < 40) {
      stones.push({ x: bx + R * (0.15 + rnd() * 0.25), y: 0.05, z: (rnd() - 0.5) * R * 1.2, vx: bv + 1 + rnd() * 2.5, vy: 0.8 + rnd() * 1.6, vz: (rnd() - 0.5) * 1.2, s: 0.04 + rnd() * 0.06, rx: rnd() * 6, age: 0 });
    }
  }
  for (let i = stones.length - 1; i >= 0; i--) {
    const s = stones[i]; s.age += DT;
    s.vy -= 9.8 * DT; s.x += s.vx * DT; s.y += s.vy * DT; s.z += s.vz * DT; s.rx += s.vx * DT / s.s;
    if (s.y < s.s) { s.y = s.s; s.vy = Math.abs(s.vy) * 0.35; s.vx *= 0.8; }
    if (s.age > 2.2 || s.x < bx) stones.splice(i, 1);
  }
  // The tree in the jungle, and the smash.
  if (TL.SMASH_T && t >= TL.SMASH_T && !smashed) smash(t);
  if (smashed) for (const p of splinters) if (p.m.visible) {
    p.vy -= 9.8 * DT; p.m.position.x += p.vx * DT; p.m.position.y += p.vy * DT; p.m.position.z += p.vz * DT;
    p.m.rotation.x += p.ax * DT; p.m.rotation.y += p.ay * DT;
    if (p.m.position.y < 0.04) { p.m.position.y = 0.04; p.vy *= -0.3; p.vx *= 0.6; p.vz *= 0.6; p.ax *= 0.5; p.ay *= 0.5; }
  }
  particles.step(DT);
}

function smash(t) {
  smashed = true;
  const J = sets.jungle;
  J.fall.visible = false;
  const tx = TL.JUMP.treeX;
  for (const p of splinters) { p.m.visible = true; p.m.position.set(tx, 0.35, p.z); }
  halves.forEach((h, i) => { h.visible = true; h.position.set(tx + 0.3, 0.3, i ? 2.8 : -1.9); h.rotation.set(Math.PI / 2, 0, 0); h.userData = { vz: i ? 3.5 : -3.2, vy: 3.2, spin: i ? 5 : -5 }; });
  for (let k = 0; k < 40; k++) particles.spawn({ x: tx, y: 0.4 + rnd() * 1.2, z: (rnd() - 0.5) * 6, vx: 1 + rnd() * 3, vy: 1 + rnd() * 3, vz: (rnd() - 0.5) * 4, life: 1 + rnd(), size: 0.07 + rnd() * 0.06, grow: 0.2, a: 0.95, r: 0.3, g2: 0.48, b: 0.18, g: 2.5, drag: 0.5 });
  for (let k = 0; k < 24; k++) particles.spawn({ x: tx, y: 0.2, z: (rnd() - 0.5) * 5, vx: 0.5 + rnd() * 2, vy: 0.5 + rnd(), vz: (rnd() - 0.5) * 2, life: 1.2 + rnd(), size: 0.4 + rnd() * 0.4, grow: 2, a: 0.3, r: 0.5, g2: 0.42, b: 0.3, g: -0.1, drag: 0.3 });
}

function crush(t, X) {
  crushed = true;
  helmet = explorer.loseHelmet(sets.jungle.scene); helmetStart = helmet ? helmet.position.clone() : null;
  // Flattened, cartoon-style: face down, splayed, squashed thin. No blood, nothing graphic.
  const P = explorer.parts;
  explorer.tail.visible = false;
  explorer.root.position.set(X + 0.1, 0.04, 0);
  explorer.root.rotation.set(0, 0, -Math.PI / 2 + 0.03);
  explorer.root.scale.set(0.24, 1.04, 1.3);
  P.body.position.y = 0; P.pelvis.position.set(0, HIP_H * U, 0);
  P.spine.rotation.set(0, 0, 0); P.headPitch.rotation.z = 0.15; P.headYaw.rotation.y = 0;
  for (const [L, s] of [[P.legF, 1], [P.legB, -1]]) { L.hip.rotation.set(s * 0.35, 0, 0.05); L.knee.rotation.z = -0.1; L.ankle.rotation.z = Math.PI / 2; L.ballJ.rotation.z = 0; }
  for (const [A, s] of [[P.armF, -1], [P.armB, 1]]) { A.upper.rotation.set(s * 0.55, 0, Math.PI - 0.2); A.elbow.rotation.z = 0.3; }
  for (const e of P.eyes) { e.white.scale.setScalar(1.6); e.pupil.position.set(0.9 * U, 0, 0); }
  for (let k = 0; k < 50; k++) {
    const c = DUST.jungle;
    particles.spawn({ x: X + (rnd() - 0.5) * 2, y: 0.1 + rnd() * 0.4, z: (rnd() - 0.5) * 3, vx: (rnd() - 0.2) * 3, vy: 0.5 + rnd() * 2, vz: (rnd() - 0.5) * 3,
                      life: 1 + rnd(), size: 0.3 + rnd() * 0.4, grow: 2.4, a: 0.4, r: c[0], g2: c[1], b: c[2], g: -0.1, drag: 0.35 });
  }
}

// ---------------------------------------------------------------- per-frame drawing
const tmpV = new THREE.Vector3();

// ---------------------------------------------------------------- first person: the camera is his eyes
explorer.parts.headC.visible = false;                    // the lens sits inside his head,
for (const m of explorer.parts.neck.children) if (m.isMesh) m.visible = false;   // just above his neck and scarf knot,
explorer.tail.visible = false;                           // and the scarf's tail streams out behind it
explorer.lookSide = 1;                                   // he looks back over his right shoulder (+z)
const eyeV = new THREE.Vector3();
function povCamera(t, X, gap) {
  if (t >= TL.AFTER) {
    // Where he fell, at ground level and tipped over: the boulder rolling on, the helmet tumbling across and out of shot.
    const x0 = TL.explorerX(TL.T.crush);
    return { pos: [x0 - 0.9, 0.14, -0.7], at: [x0 + 2.6, 0.75, 1.5], fov: 74, frameY: 930, roll: 0.38 };
  }
  explorer.root.updateMatrixWorld(true);
  explorer.parts.headC.getWorldPosition(eyeV);
  const S = explorer.S, look = TL.povLook(t), boots = TL.povBoots(t), tree = TL.povTree(t);
  const bx = X - gap - R;
  // Heading: 0 is down the path (+x); a look back swings it round through +z to the boulder (-x).
  const yaw = look * Math.PI - tree.side * 0.62;
  // Pitch: the path ahead, the boulder's middle behind (it fills the frame when it is close), his boots at the start.
  // Behind him, the top of the boulder stands against the canopy just under the plaque (about y 720),
  // so it reads as a ball towering over him however close it is; the lens widens as it closes in.
  const c0 = TL.closeness(t), fov = lerp(74, 74 + 16 * c0, look);
  const D = Math.max(0.6, eyeV.x - bx), dist = Math.hypot(D, R - eyeV.y);
  const topAngle = Math.atan2(R - eyeV.y, D) + Math.asin(Math.min(0.99, R / dist));
  const back = topAngle - Math.atan(210 / (960 / Math.tan(fov * Math.PI / 360)));
  const tune = window.__pov || {};
  let pitch = lerp(lerp(-0.1, back, look), tune.bp ?? -0.72, boots) + tree.up * 0.42 - tree.down * 0.42;
  const fwd = 0.07 + (tune.bf ?? 0.1) * boots;
  let x = eyeV.x + Math.cos(yaw) * fwd, y = eyeV.y + 0.02, z = eyeV.z + Math.sin(yaw) * fwd, roll = 0;
  // Running: each footfall jolts the head down and nods it, with a fast buzz; the stride sways it side to side.
  const amp = 0.55 + 0.75 * S.effort;
  for (let i = footsteps.length - 1; i >= 0 && t - footsteps[i].at < 0.35; i--) {
    const f = footsteps[i], d = t - f.at;
    if (d < 0) continue;
    const e = f.strength * Math.exp(-d / 0.07);
    y -= 0.026 * e * amp;
    pitch -= (0.03 * e + 0.012 * f.strength * Math.sin(d * 92) * Math.exp(-d / 0.05)) * amp;
    roll += (f.foot === "F" ? 1 : -1) * 0.022 * e * amp;
  }
  roll += 0.028 * amp * Math.sin(S.phase);
  z += 0.022 * amp * Math.sin(S.phase);
  // The boulder's rumble through the ground, and the kicks (the wrong guesses, the smash, the landing).
  const c = TL.closeness(t);
  pitch += 0.004 * c * Math.sin(t * 61.3) ; roll += 0.004 * c * Math.sin(t * 47.9 + 1.1);
  for (const k of impulses) if (t >= k.at) { const e = Math.exp(-(t - k.at) / k.decay); pitch += 0.004 * k.px * e * Math.sin((t - k.at) * 55); roll += 0.003 * k.px * e * Math.sin((t - k.at) * 41 + 0.7); }
  const cp = Math.cos(pitch);
  const at = [x + Math.cos(yaw) * cp * 10, y + Math.sin(pitch) * 10, z + Math.sin(yaw) * cp * 10];
  const cam = { pos: [x, y, z], at, fov: lerp(fov, tune.bfov ?? 68, boots), frameY: lerp(930, tune.fy ?? 930, boots), roll };
  if (t < TL.SHOTS[1].from) {
    // The hook's rack focus: his boots, then the boulder, then the way ahead.
    const far = Math.max(1.5, eyeV.x - (bx + R) + 0.6);
    cam.focus = t < 1.85 ? lerp(1.35, far, sstep(0.85, 1.2, t)) : lerp(far, 30, sstep(1.85, 2.1, t));
  }
  return cam;
}
function shakePx(t) {
  let a = t < TL.T.crush ? 2 + 2 * TL.closeness(t) : 0;
  for (const i of impulses) if (t >= i.at) a += i.px * Math.exp(-(t - i.at) / i.decay);
  const nx = Math.sin(t * 37.1) * 0.6 + Math.sin(t * 23.7 + 1.3) * 0.4, ny = Math.sin(t * 31.3 + 2.1) * 0.6 + Math.sin(t * 19.9 + 0.4) * 0.4;
  return [a * nx, a * ny];
}
function draw3D(t) {
  const zone = TL.zoneAt(t), set = sets[zone];
  useSet(zone);
  const X = TL.explorerX(t), gap = TL.boulderGap(t);
  const cam = window.__camOverride ? window.__camOverride(t, X, gap, R) : povCamera(t, X, gap);
  camera.position.set(...cam.pos);
  camera.fov = cam.fov;
  camera.lookAt(tmpV.set(...cam.at));
  if (cam.roll) camera.rotateZ(cam.roll);
  explorer.root.visible = t < TL.AFTER;
  camera.updateProjectionMatrix();
  const [sx, sy] = shakePx(t);
  camera.setViewOffset(W, H, sx, 960 - cam.frameY + sy, W, H);
  fill.position.set(cam.pos[0], cam.pos[1] + 0.6, cam.pos[2]);
  fill.intensity = zone === "jungle" ? 1.2 : 2.6;
  // Key light follows the action.
  set.key.position.set(X + (zone === "jungle" ? 9 : 4), zone === "jungle" ? 20 : 7.5, zone === "jungle" ? 5 : 3.5);
  set.key.target.position.set(X - 2, 0, 0);
  set.update(t, X - 1);
  if (zone === "cavern") set.lamp.position.set(X + 0.4, 1.1, 0.3);
  // A camera-side trunk standing between the lens and him is struck from the set for that shot.
  // Tree: creaks, snaps, falls across the path, settles.
  if (zone === "jungle" && !smashed) {
    const J = set, s = TL.TREE;
    let a = 0;
    if (t >= s.creak) a = 0.07 * Math.min(1, (t - s.creak) / (s.snap - s.creak));
    if (t >= s.snap) a = 0.07 + (Math.PI / 2 - 0.07) * Math.min(1, Math.pow((t - s.snap) / (s.down - s.snap), 2));
    if (t >= s.down) a = Math.PI / 2 - 0.05 * Math.abs(Math.sin((t - s.down) * 14)) * Math.exp(-(t - s.down) * 6);
    J.fall.rotation.x = a; J.fall.position.y = J.trunkR * Math.min(1, a / (Math.PI / 2));
  }
  if (smashed) for (const h of halves) if (h.visible) {
    const d = t - TL.SMASH_T, u = h.userData;
    h.position.y = Math.max(0.25, 0.3 + u.vy * d - 4.9 * d * d); h.position.z = (h.position.z > 0 ? 2.8 : -1.9) + u.vz * Math.min(d, 0.6);
    h.rotation.y = u.spin * Math.min(d, 0.7);
  }
  if (helmet) {
    const d = t - TL.T.crush;
    helmet.position.set(helmetStart.x + 1.6 * d, 0.2 + Math.abs(Math.sin(d * 9)) * 0.25 * Math.exp(-d * 3), helmetStart.z + 4.2 * d);
    helmet.rotation.set(1.25, d * 14, 0.2);
  }
  // Stones.
  const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler();
  for (let i = 0; i < 40; i++) {
    const s = stones[i];
    if (s) m4.compose(new THREE.Vector3(s.x, s.y, s.z), q.setFromEuler(e.set(s.rx, 0, -s.rx)), new THREE.Vector3(s.s, s.s * 0.8, s.s));
    else m4.makeScale(0, 0, 0);
    stoneMesh.setMatrixAt(i, m4);
  }
  stoneMesh.instanceMatrix.needsUpdate = true;
  particles.sync(H / (2 * Math.tan(THREE.MathUtils.degToRad(camera.fov) / 2)));
  if (cam.focus) {
    renderPass.scene = set.scene; bokeh.scene = set.scene;
    bokeh.uniforms.focus.value = cam.focus; bokeh.uniforms.aperture.value = 0.012; bokeh.uniforms.maxblur.value = 0.016;
    composer.render();
  } else renderer.render(set.scene, camera);
}

/** Wipes between zones (WIPES from client/zones.js), the white flash and the black frames on impact. */
function wash(t) {
  const el = $("wash");
  const tri = (a, m, b) => t < a || t >= b ? 0 : t < m ? (t - a) / (m - a) : 1 - (t - m) / (b - m);
  const c1 = WIPES.cavern.color, c2 = WIPES.jungle.color;
  let col = "#000", op = 0;
  if (t >= 7.5 && t < 8.0) { col = `rgb(${c1})`; op = Math.min(1, 1.5 * tri(7.5, TL.ZONE_SWITCH.caves, 8.0)); }
  else if (t >= 11.8 && t < 12.3) { col = `rgb(${c2})`; op = Math.min(1, 1.5 * tri(11.8, TL.ZONE_SWITCH.jungle, 12.3)); }
  else if (t >= TL.T.crush && t < TL.T.crush + 2 / 30 - 1e-6) { col = "#fff"; op = 1; }
  else if (t >= TL.T.crush + 2 / 30 - 1e-6 && t < TL.T.crush + 8 / 30 - 1e-6) { col = "#000"; op = 1; }
  el.style.background = col; el.style.opacity = op;
}

// ---------------------------------------------------------------- the browser segment and the end card
let rec = null;
async function loadRecording() {
  try { rec = await (await fetch("/out/work/browser-log.json")).json(); } catch { rec = null; }
  if (!rec) return;
  const find = (k, f) => rec.log.find(e => e.k === k && f(e.v));
  rec.slam = find("note", v => v.startsWith("✗ Caught")).t;
  rec.results = find("state", v => v === "RESULTS").t;
  rec.ticks = rec.log.filter(e => e.k === "timer" && ["2", "1"].includes(e.v) && e.t > rec.slam - 3 && e.t < rec.slam).map(e => e.t);
}
/** Video time -> time in the recording: stage 7's last seconds up to the verdict, then the results screen. */
export function recTime(t) {
  const A0 = TL.T.phone, A1 = TL.T.phone + 2.2;
  if (t < A1) return rec.slam - 1.7 + (t - A0);
  return rec.results + 0.05 + (t - A1);
}
const SEG_A_END = TL.T.phone + 2.2;
async function drawPhone(t) {
  $("phone-stage").style.display = "block";
  const tr = recTime(t);
  let f = rec.screencast[0];
  for (const c of rec.screencast) { if (c.t <= tr) f = c; else break; }
  const img = $("screen"), src = "/out/work/screencast/" + f.name;
  if (img.getAttribute("src") !== src) { img.setAttribute("src", src); await img.decode(); }
  // A slight 3D tilt that settles flat, then a gentle push in on the fatal box.
  const k = 1 - Math.pow(1 - Math.min(1, (t - TL.T.phone) / 0.9), 3);
  const p = Math.max(0, Math.min(1, (t - (SEG_A_END + 0.9)) / (TL.T.cta - SEG_A_END - 0.9)));
  const push = 1 + 0.32 * (p * p * (3 - 2 * p));
  const phone = $("phone");
  const fb = rec.dom.fatalRect;
  // The fatal box centre in phone-frame px: 22 px bezel, 58 px bar, 580 / 390 screen scale.
  const ox = 22 + (fb ? (fb.x + fb.width / 2) : 195) * 580 / 390, oy = 22 + 58 + (fb ? (fb.y + fb.height / 2) : 560) * 580 / 390;
  phone.style.transformOrigin = `${ox}px ${oy}px`;
  phone.style.transform = `rotateX(${(1 - k) * 14}deg) rotateY(${(1 - k) * -18}deg) scale(${(0.93 + 0.07 * k) * push})`;
}
function drawCTA(t) {
  $("cta").style.display = "block";
  const k = Math.min(1, (t - TL.T.cta) / 0.35);
  $("cta-box").style.opacity = k;
  $("cta-box").style.transform = `scale(2.307692) translateY(${(1 - k) * 6}px)`;
}

// ---------------------------------------------------------------- the API Playwright uses
let ready = false;
async function init() {
  await setupOverlay($("ui"));
  $("cta-logo").textContent = GAME_NAME;
  $("cta-tagline").textContent = GAME_TAGLINE;
  drawRoute($("cta-map"), { reached: 0 });
  hangVines($("cta-chart"), [170, 0, 120]);
  await loadRecording();
  await document.fonts.ready;
  // Compile every set's shaders up front.
  for (const id of ["jungle", "cavern", "temple"]) { useSet(id); renderer.compile(sets[id].scene, camera); }
  current = null;
  ready = true;
}
const initDone = init();

window.__ready = () => initDone.then(() => ready);
/** Step the simulation without drawing (for previews of single frames). */
window.__advance = async frame => { await initDone; while (step < frame * STEPS) stepSim(); };
window.__render = async frame => {
  await initDone;
  const target = frame * STEPS;
  if (target < step) throw new Error(`frames must go forward (asked ${frame}, at step ${step})`);
  while (step < target) stepSim();
  const t = frame / TL.FPS;
  const shot = TL.shotAt(t);
  const in3D = t < TL.T.phone;
  $("phone-stage").style.display = "none"; $("cta").style.display = "none";
  $("gl").style.visibility = in3D ? "visible" : "hidden";
  if (in3D) { draw3D(t); logFeet(frame, t); }
  wash(in3D ? t : -1);
  const ui = applyUI(t, in3D);
  if (t >= TL.T.phone && t < TL.T.cta) await drawPhone(t);
  if (t >= TL.T.cta) drawCTA(t);
  syncAnimations(t);
  // For the checks: the timer as the game would hold it and as the dial shows it, and every word on screen.
  let text = in3D ? $("app").innerText : t >= TL.T.cta ? $("cta").innerText : $("phone").innerText;
  if (in3D) { const inp = document.querySelector("#app input"); text += "\n" + (inp.value || inp.placeholder); }
  return { t, shot: shot.id, rem: in3D && ui.timer != null ? ui.timer : null, dial: in3D && $("timer").classList.contains("show") ? $("timer-num").textContent : null, text };
};

/** Foot-slip check: the world x of each planted foot's ball joint, frame to frame, within one stance. */
function logFeet(frame, t) {
  if (crushed) return;
  const f = explorer.feet();
  for (const L of ["F", "B"]) {
    const ft = f[L];
    if (ft.planted && explorer.state === "run") {
      const prev = slip[L];
      if (prev && prev.frame === frame - 1 && prev.lock === explorer.S.locks[L]) {
        const d = Math.abs(ft.ball.x - prev.x);
        slip.max = Math.max(slip.max, d); slip.frames++;
        slip.log.push({ frame, foot: L, dx: +(d * 100).toFixed(4) });
      }
      slip[L] = { frame, x: ft.ball.x, lock: explorer.S.locks[L] };
    } else slip[L] = null;
  }
}
window.__slip = () => ({ maxCmPerFrame: +(slip.max * 100).toFixed(4), samples: slip.frames, log: slip.log });
window.__footsteps = () => footsteps;

/** Render the whole soundtrack offline (48 kHz stereo) and return it as a WAV, base64. */
window.__soundtrack = async () => {
  await initDone;
  const phoneCues = [];
  if (rec) {
    // The game's own sounds for what the recording shows: ticks on 2 and 1, the crush on the hit.
    const toVideo = tr => TL.T.phone + (tr - (rec.slam - 1.7));
    for (const tk of rec.ticks) if (toVideo(tk) >= TL.T.phone) phoneCues.push({ at: toVideo(tk), name: "tick" });
    phoneCues.push({ at: toVideo(rec.slam), name: "crush", arg: 0.7 });
  }
  return renderSoundtrack({ cues: TL.cueList(), phoneCues, footsteps: footsteps.map(f => ({ ...f, at: Math.ceil(f.at * TL.FPS - 1e-6) / TL.FPS })),
                            closeness: TL.closeness, duration: TL.DURATION, crush: TL.T.crush, phone: TL.T.phone, cta: TL.T.cta, frantic: t => t >= TL.T.crush - 5 });
};
