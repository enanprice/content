// The chase in real 3D (WebGL2 + three.js). Same interface as scene.js, which stays as the fallback for
// browsers without WebGL2. The camera runs alongside, so you watch him go left to right with the boulder behind.
// The boulder in the names below is the head of a statue: a different historical figure every day (shared/figures.js).
// Units are metres. The explorer runs towards +z; scenery tiles are re-laid ahead as they go.
import * as T from "./three.js";
import { createPost } from "./gl-post.js";
import { pathX, heightAt, touch } from "./gl-world.js";
import { createWorlds } from "./gl-zones.js";
import { createRide } from "./gl-ride.js";
import { ZONES, WIPES, zoneIndex } from "./zones.js";
import { ASSETS } from "./gl-assets.js";
import { createSleigh } from "./gl-sleigh.js";
import { createClue } from "./gl-clue.js";
import { hullOf, newHead, stepHead, spring } from "./motion.js";
import { festive } from "./festive.js";
import { londonDate } from "../shared/date.js";
import { figureFor } from "../shared/figures.js";

const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const smooth = k => k * k * (3 - 2 * k);
const damp = (a, b, k, dt) => a + (b - a) * (1 - Math.exp(-k * dt));
const R = 1.6;                        // the head: half its size, on average. How it really rolls comes from its outline (see head())
const STAND = 1.4, EDGE = .8, BASE = .45;    // how high the neck is, half its depth, and the height of the base
const TOUCH = R + 0.42, REACH = 5.2;   // gap between the centres when caught, and the extra at full time
const HURRY = 1.32;                   // how much faster he goes right after a correct answer
const SHARD = [.62, .1, .22];           // a splintered piece of bench
const SPARE_KEY = "skedaddle-detail";   // how many pixels this device draws comfortably, as a share of the usual
const STATE = { idle: "idle", ready: "ready", run: "run", sprint: "sprint", escape: "cheer", crushed: "fall" };

export function supported() {
  // Data saver on, or a connection too slow for the models: the drawn version is a fraction of the size.
  const net = navigator.connection; if (net && (net.saveData || /2g|3g/.test(net.effectiveType || ""))) return false;
  try { return Boolean(document.createElement("canvas").getContext("webgl2")); } catch { return false; }
}

export function createScene(canvas, { reduced = false } = {}) {
  const figure = figureFor(londonDate());
  const q = new URLSearchParams(location.search);
  const phone = matchMedia("(pointer: coarse)").matches, xmas = festive();
  const renderer = new T.WebGLRenderer({ canvas, antialias: false, powerPreference: "high-performance" });
  renderer.toneMapping = T.NoToneMapping; renderer.outputColorSpace = T.LinearSRGBColorSpace;
  renderer.shadowMap.enabled = true; renderer.shadowMap.type = T.PCFShadowMap;
  const scene = new T.Scene(), camera = new T.PerspectiveCamera(38, 1, 0.15, 160);
  const post = createPost(renderer, phone && !q.has("high") ? { samples: 0, steps: 10, aoSamples: 6, taps: 6, lens: 8, hops: 13, motion: !reduced } : { samples: 4, steps: 22, aoSamples: 12, motion: !reduced });

  // ---- light: one sun, ahead of him and a little beyond, so it lights his face, rims the boulder and rakes the ground ----
  const SUN = new T.Vector3(), sun = new T.DirectionalLight();
  sun.castShadow = true; sun.shadow.mapSize.setScalar(phone && !q.has("high") ? 1024 : 2048);
  Object.assign(sun.shadow.camera, { left: -17, right: 17, top: 19, bottom: -19, near: 1, far: 70 });
  sun.shadow.bias = -0.0004; sun.shadow.normalBias = 0.025; sun.shadow.radius = 2.4;
  scene.add(sun, sun.target);
  const bounce = new T.DirectionalLight();   // light coming back off the path, into faces
  scene.add(bounce, bounce.target);
  /** Step into a zone that has loaded: its light, air and footing. */
  function enter(w) {
    const L = w.look, c = post.compose.uniforms;
    ride.board(L.ride || null, runner);
    worlds.show(w); world = w; touch.lamp.value.w = 0;
    SUN.set(...L.sun[0]).normalize(); sun.color.setRGB(...L.sun[1]); sun.intensity = L.sun[2];
    bounce.color.setRGB(...L.bounce[0]); bounce.intensity = L.bounce[1];
    post.air.uniforms.sunDir.value.copy(SUN); post.air.uniforms.density.value = L.density; post.compose.uniforms.calm.value = L.calm || 1;
    c.sunCol.value.copy(sun.color).multiplyScalar(L.beams); c.hazeCol.value.setRGB(...L.haze); post.final.uniforms.exposure.value = L.exposure;
    scene.environment = w.env; scene.environmentIntensity = L.env; scene.background = w.sky; scene.backgroundIntensity = L.skyGain ?? 1; scene.backgroundBlurriness = L.skyBlur ?? 0;
    dust.colour(...L.dust); chips.colour(L.clods); rimGain.value = L.rim ?? 1; post.compose.uniforms.heroBox.value.set(...ride.shield); airborne.leaves.value = L.leaves ? 1 : 0; airborne.motes.value = L.motes ?? 1; post.compose.uniforms.ripple.value = L.ripple ?? .015; post.compose.uniforms.road.value = ride.wheels ? 1 : 0;
    if (log.obj) { scene.remove(log.obj); log.obj = null; } log.next = 3;
    if (w.mirror) { w.mirror.envMap = w.env; w.mirror.envMapIntensity = 2.6; }
  }
  let W = 390, H = 664, floorY = 520, rh = 190, dpr = 1, maxDpr = q.has("dpr") ? +q.get("dpr") : phone ? 1.25 : 1.5, room = 0, shown = 0;
  const BUDGET = phone ? 0.5e6 : 2.2e6;   // most pixels to draw per frame, however big the screen, until this device has shown what it can do
  const first = phone ? .85 : 1;   // a phone starts a touch light and earns sharpness by keeping up
  let spare = first, was = first; try { spare = clamp(+localStorage.getItem(SPARE_KEY) || first, .4, phone ? 1.7 : 1); } catch { /* private mode */ }
  const keep = v => { spare = clamp(v, .4, phone ? 1.7 : 1); try { localStorage.setItem(SPARE_KEY, spare.toFixed(2)); } catch { /* private mode */ } };
  let onEvent = () => {}, world = null, ready = false, contextLost = false, stopped = false;
  const st = { t: 0, z: 0, v: 0, vT: 0, vEase: 3, round: 1, frac: 1, b: { gap: TOUCH + REACH, mode: "hold", on: null, body: null }, knock: { y: 0, v: 0 }, danger: 0, fade: 0, fadeTo: 0, fadeSpeed: 2, lift: 0, crane: 0, craneT: 0, turn: 0, turnTo: 0, wide: 0, fov: 0, jump: 0 };
  const timers = [];
  const after = (sec, fn) => timers.push({ at: st.t + sec, fn });
  const wait = sec => new Promise(r => after(sec, r));

  // ---- actors ----
  const boulder = new T.Group(); scene.add(boulder);
  const plinth = new T.Group(); plinth.visible = false; scene.add(plinth);
  let hull = { pts: [[0, -R, 0]], centre: [0, 0, 0], inertia: [1, 1, 1], rest: R };   // its real shape, once it has loaded
  const settle = () => { st.b.body = newHead(hull, st.b.on === null ? 0 : STAND); }; settle();
  const runner = createRunner(scene, s => { onEvent("step", s); if (!reduced) for (let i = 0; i < 3; i++) { dust.puff(runner.group.position.x + (Math.random() - .5) * .25, 0.05, st.z - .1, 0.26, 0.7); chips.throwUp(runner.group.position.x, 0.03, st.z - .1, 2.2, .5); } });
  const dust = createDust(scene), chips = createChips(scene), shards = createChips(scene, 12, SHARD), loot = createChips(scene, 24, [.13, .09, .3]), airborne = createAir(scene), snow = xmas && !reduced ? createSnow() : null, santa = xmas && !reduced ? createSleigh(scene) : null, clue = createClue(scene), ride = createRide(scene);
  const underHead = createPatch(scene, R * 2.3, R * 2.6), underHim = createPatch(scene, 1.3, 2.7);
  Object.assign(loot.mesh.material, { metalness: .85, roughness: .28 }); loot.colour(0xf0b030);
  let cast = null;
  const worlds = createWorlds(renderer, scene, { phone, festive: xmas, sun, bounce, ride, target: post.thumb(), live: () => ready, stopped: () => stopped, actors: async () => { await cast; return scene.children.filter(o => !o.isLight && !o.isPoints && !(world && o === world.root)); } });
  const RUN = () => world ? world.look.speed : 6.8, touchGap = () => R + ride.rear;   // rear: how far what he's in sticks out behind him

  async function prepare() {
    resize();
    cast = Promise.all([head(figure.id), runner.load(), pedestal(figure)]).then(([h, , p]) => { boulder.add(h.mesh); hull = h.hull; settle(); plinth.add(p); });
    const [w] = await Promise.all([worlds.load(ZONES[zoneIndex(st.round)].id), cast, post.warm()]); if (stopped || contextLost) throw new Error("stopped");
    enter(w); update(0); draw();   // the first picture is the slow one: get it over with behind the loading note
    ready = true; if (worlds.is(ZONES[zoneIndex(st.round)].id)) ahead(); else travel(st.round);   // a run being resumed may have moved on meanwhile
  }
  canvas.addEventListener("webglcontextlost", e => { e.preventDefault(); contextLost = true; if (!stopped) onEvent("lost"); });
  canvas.addEventListener("webglcontextrestored", () => { contextLost = false; });

  function resize() {
    W = canvas.clientWidth || innerWidth; H = canvas.clientHeight || innerHeight;
    dpr = Math.min(maxDpr * Math.max(1, Math.sqrt(spare)), devicePixelRatio || 1, Math.sqrt(BUDGET * spare / (W * H))); if (q.has("dpr")) dpr = +q.get("dpr");
    renderer.setPixelRatio(dpr); renderer.setSize(W, H, false);
    post.setSize(Math.round(W * dpr), Math.round(H * dpr));
    camera.aspect = W / H;
  }
  function setStage({ floor, height, show = 0 }) { floorY = floor; room = height; shown = show; }   // show: the height free for the whole statue before a run
  /** Where he stands across the screen (0 to 1), and how tall he is on it: small enough that the boulder is in the picture too. */
  const upright = () => W < H || W < 600, stand = () => upright() ? 0.76 - (ride.tall.lead ?? ride.lead) : 0.64 - ride.lead;
  const NEAR = 1.8, half = -R * 0.45;   // at full time the boulder is at least this much further off than touching, and most of it is in shot
  const perMetre = () => rh / 1.82 / ride.zoom, shot = () => W * stand() / perMetre() + half;
  function fit() { rh = room * (upright() ? 0.98 : 1.05) / (1 + st.wide * (upright() ? .5 : .3)); rh += (Math.min(rh, (shown || floorY * .9) * 1.82 / 5.6) - rh) * st.wide; rh *= clamp((W * stand() / (NEAR + touchGap() - half)) / perMetre(), 0.62, 1); }   // wide: pulled back to take in the whole statue (5.6 m) before a run

  const gapFor = frac => touchGap() + clamp(shot() - touchGap(), NEAR, REACH) * clamp(frac, 0, 1), AWAY = TOUCH + REACH + 9;
  const moveBoulder = (to, dur, ease, then) =>
    Object.assign(st.b, { mode: "move", from: st.b.gap, to, t: 0, dur, ease, then, free: false });

  const letGo = (goal, brake) => Object.assign(st.b, { mode: "loose", speed: RUN(), goal, brake, free: true });
  /** How hard it's pulled down: lighter under water, and harder in the fast rooms, where it would spend its time in the air. */
  const weight = () => world && world.look.ride === "swim" ? 6 : 13 * Math.max(1, RUN() / 6.8) ** 1.6;

  const camPos = new T.Vector3(), look = new T.Vector3(), up = new T.Vector3(), right = new T.Vector3(), tmp = new T.Vector3(), quat = new T.Quaternion();
  // ---- a fallen log across the path: the explorer hurdles it, the boulder smashes it to splinters ----
  const log = { obj: null, z: -99, next: 3, jumped: false, bits: [] };
  function updateLog(dt) {
    if (!world || !world.log || reduced) return;
    if (!log.obj) { log.obj = world.log(); scene.add(log.obj); log.obj.visible = false; }
    if (st.b.mode === "chase" && !log.obj.visible && (log.next -= dt) <= 0) {
      log.z = st.z + 13; log.jumped = false; log.obj.visible = true;
      log.obj.position.set(pathX(log.z), 0, log.z); log.obj.rotation.y = (Math.random() - .5) * .3;
    }
    if (log.obj.visible) {
      if (!log.jumped && log.z - st.z < st.v * runner.jumpLead) { log.jumped = true; if (log.z > st.z) { runner.once("jump"); onEvent("jump"); } }
      const zb = st.z - st.b.gap;
      if (log.z < zb + R * .8) { log.obj.visible = false; log.next = 4 + Math.random() * 4; dust.ring(log.obj.position, 30); for (let i = 0; i < 26; i++) chips.throwUp(log.obj.position.x + (Math.random() - .5) * 3, .3, log.z, 7, 1.6); for (let i = 0; i < 12; i++) shards.throwUp(log.obj.position.x + (i / 11 - .5) * 3, .45, log.z, 9, 1); onEvent("smash"); }
      else if (log.z < st.z - 34) { log.obj.visible = false; log.next = 3; }
    }
  }

  function placeAll() {
    const zb = st.z - st.b.gap, zh = st.z + (st.caught ? Math.max(0, touchGap() - st.b.gap) : 0), x = pathX(zh);   // caught in something with wheels: the head shunts it along
    runner.group.position.set(x, st.lift, zh);
    runner.group.rotation.set(ride.wheels ? 0 : st.lean || 0, Math.atan2(pathX(st.z + 0.6) - pathX(st.z - 0.6), 1.2) + st.turn, 0);
    const { p, q: way } = st.b.body, zc = zb + p[2]; boulder.position.set(pathX(zc) + p[0], p[1] + (world && world.bed || 0), zc);
    boulder.quaternion.setFromAxisAngle(up.set(0, 1, 0), Math.atan2(pathX(zc + .6) - pathX(zc - .6), 1.2)).multiply(quat.set(...way));
    if (world) world.place(st.z);
    ride.place(x, zh, runner.group, st);

    airborne.t.value = st.t; airborne.at.value.set(x, 0, st.z); if (snow) { snow.u.t.value = st.t; snow.u.at.value.set(x, 0, st.z); }
    const low = p[1] / R; underHead(boulder.position.x, heightAt(boulder.position.x, zc) + (world && world.bed || 0), zc, boulder.visible ? .9 * clamp(2.1 - low, 0, 1) : 0);
    underHim(x, heightAt(x, st.z), st.z, ride.wheels ? .7 : 0);
    touch.ball.value.set(boulder.position.x, boulder.position.y, zc, R); touch.feet.value.set(x, st.lift, st.z);
    for (const [i, n] of ["ball_l", "ball_r"].entries()) { const b = world && !world.look.ride && runner.bone(n), s = touch.soles.value[i]; if (b) { b.getWorldPosition(s); s.y -= .05; } else s.y = 9; }
    post.compose.uniforms.ball.value.copy(touch.ball.value);
    // Camera: alongside, turned back enough to keep the boulder in shot. Distance is set so the explorer
    // fills the band the page layout left for them.
    fit(); const tall = upright(), fov = camera.fov = (tall ? 46 : 36) + st.fov * 5, tan = Math.tan(fov * Math.PI / 360);
    const dist = 1.82 * H / (2 * tan * rh) * ride.zoom, yaw = (tall ? 1.32 + (ride.tall.yaw ?? 0) : 1.40) - st.danger * 0.12 + st.crane * 0.15;
    // The camera keeps pace with the boulder, not with him, so you see him pull ahead and get reeled in.
    const full = gapFor(1), az = st.z + clamp(full - st.b.gap, 0, full - touchGap()) * (1 - st.wide), ax = pathX(az);
    const n = (f, s) => Math.sin(st.t * f + s) * 0.6 + Math.sin(st.t * f * 2.3 + s * 3) * 0.4, sh = reduced ? 0 : 1;
    const run = clamp(st.v / RUN(), 0, 1.4) * sh;
    camPos.set(ax - Math.sin(yaw) * dist + n(0.7, 1) * 0.06 * sh, 0.98 - st.danger * 0.22 + st.crane * 2 + n(0.9, 4) * 0.05 * sh, az + Math.cos(yaw) * dist + n(0.55, 7) * 0.12 * run);
    camPos.y += (.5 - .5 * Math.cos(st.t * 12.6)) * 0.014 * run + st.knock.y;    // the camera operator is running too, and feels the head land
    camPos.y = Math.max(camPos.y, heightAt(camPos.x, camPos.z) + 0.45);
    camera.position.copy(camPos);
    if (world && world.far) world.far.position.set(camPos.x, 0, camPos.z);
    const follow = st.lift * 0.72; camera.position.y += follow; look.set(ax, 1.12 + follow, az); camera.lookAt(look); camera.rotateZ(n(0.5, 2) * 0.007 * sh - st.danger * 0.03 * sh + st.knock.y * .06);
    // Slide the picture so the explorer's feet sit on the floor line, without tilting the view.
    camera.clearViewOffset(); camera.updateMatrixWorld();
    tmp.set(ax, follow, az).project(camera);
    const dy = floorY - (1 - tmp.y) / 2 * H, dx = W * stand() - (tmp.x + 1) / 2 * W;
    camera.setViewOffset(W, H, -dx, -dy, W, H);
    if (world) world.cull(camera, SUN);

    // Sun follows, snapped to whole shadow pixels so shadow edges don't crawl.
    const size = 38 / sun.shadow.mapSize.x;
    right.set(0, 1, 0).cross(SUN).normalize(); up.copy(SUN).cross(right);
    tmp.set(ax + 5, 0, az - 2);
    const a = tmp.dot(right), b = tmp.dot(up);
    tmp.addScaledVector(right, Math.round(a / size) * size - a).addScaledVector(up, Math.round(b / size) * size - b);
    sun.target.position.copy(tmp); sun.position.copy(tmp).addScaledVector(SUN, 40);
    bounce.target.position.set(x, 1, st.z); bounce.position.set(x - 5, 0.6, st.z + 3);
    post.compose.uniforms.focus.value = dist; post.compose.uniforms.hero.value.set(x, 1 + st.lift, st.z);
  }

  function update(dt) {
    dt = Math.min(dt, 0.05); st.t += dt;
    for (let i = timers.length - 1; i >= 0; i--) if (timers[i].at <= st.t) timers.splice(i, 1)[0].fn();
    const b = st.b, before = st.z - b.gap;   // where the boulder is on the ground, before anything moves this frame
    const lead = b.gap; let push = 0;
    st.v = damp(st.v, st.vT, st.vEase, dt);
    if (b.mode === "chase") b.gap = damp(b.gap, gapFor(st.frac), 10, dt);
    else if (b.mode === "move") {
      b.t += dt; const k = clamp(b.t / b.dur, 0, 1), e = b.ease === "smooth" ? smooth(k) : b.ease === "in" ? k * k : 1 - (1 - k) * (1 - k);
      b.gap = b.from + (b.to - b.from) * e;
      if (k >= 1) b.mode = b.then;
    } else if (b.mode === "loose") {   // nobody to chase any more: it carries on at its own speed, slowing down
      b.speed += clamp(b.goal - b.speed, -b.brake * dt, b.brake * dt); b.gap += (st.v - b.speed) * dt;
    } else if (b.mode === "topple") {   // off its plinth: rocks, tips, drops, and comes after him
      b.t += dt; const rock = b.t < 1; push = !rock && b.t < 1.6 ? 9 : 0;
      b.speed = rock ? 0 : Math.min(b.speed + 5 * dt, b.gap > gapFor(1) ? Math.max(3, st.v) : 5.5);
      b.gap += (st.v - b.speed) * dt;
    }
    if (b.onPass && b.gap < touchGap()) { const f = b.onPass; b.onPass = null; f(); }
    // The boulder rolls at one steady speed; he is the one who sprints clear and tires. Only once he's caught, or away for good, does it do its own thing.
    const run = Math.max(0, st.v * dt + (b.free ? 0 : b.gap - lead)); st.z += run; const pace = st.pace || 0; st.pace = damp(pace, dt ? run / dt : 0, 12, dt); st.push = damp(st.push || 0, dt ? clamp((st.pace - pace) / dt, -14, 14) : 0, 8, dt); st.lean = reduced ? 0 : st.push * .022;   // into it as he speeds up, back on his heels as he stops
    const moved = (st.z - b.gap) - before;
    if (b.on !== null && st.z - b.gap > b.on + 3) b.on = null;
    // On its plinth it only rocks as he tugs; from the moment it goes, it's on its own.
    const perched = b.on !== null && !(b.mode === "topple" && b.t >= 1), a = perched && b.mode === "topple" ? Math.sin(b.t * 9) * .06 * b.t : 0;
    if (perched) { b.body.q = [Math.sin(a / 2), 0, 0, Math.cos(a / 2)]; b.body.p[1] = hull.rest + STAND + Math.abs(a) * .6; b.body.w[0] = 0; }
    const hit = perched ? 0 : stepHead(b.body, hull, moved, dt, { g: weight(), steady: reduced ? 4 : 1, push, ...(b.on !== null && { stand: STAND, edge: b.on + EDGE - (st.z - b.gap) + moved }) }); if (hit > 1.6) thump(hit);
    if (!b.body.air && Math.abs(moved) > 0.02) {
      const near = moved / dt; for (let i = 0; i < 2; i++) if (Math.random() < dt * 34) dust.puff(boulder.position.x + (Math.random() - .5) * 2.2, 0.12, boulder.position.z - 0.3 + Math.random() * 1.2, 0.75 + Math.random() * .7, 1.7);
      if (Math.random() < dt * 30) chips.throwUp(boulder.position.x + (Math.random() - .5) * 1.8, 0.05, boulder.position.z + 0.5, near); }
    spring(st.knock, dt); st.danger = damp(st.danger, b.mode === "chase" ? clamp(1 - (b.gap - touchGap()) / REACH, 0, 1) : 0, 2, dt);
    st.fov = damp(st.fov, st.vT > RUN() * 1.2 ? 1 : 0, 3, dt); st.crane = damp(st.crane, st.craneT, 1.2, dt); st.turn = damp(st.turn, st.turnTo, 9, dt); if (b.on === null || b.mode === "topple" && b.t > 1) st.wide = damp(st.wide, 0, 1.6, dt);
    st.fade += clamp(st.fadeTo - st.fade, -st.fadeSpeed * dt, st.fadeSpeed * dt);
    // Now and then he looks back at what's coming, and you hear him breathe.
    if (b.mode === "chase" && (st.glance = (st.glance ?? 2.5) - dt) <= 0) { st.glance = 4 + Math.random() * 3; if (!(log.obj && log.obj.visible)) runner.once("lookback"); onEvent("breath"); }
    // Take-off: the nose comes up, the ground lets go, and the climb eases in.
    if (st.fly) { st.climb = damp(st.climb, st.t - st.fly > 0.7 ? 3.4 : 0, 1.1, dt); st.lift += st.climb * dt; st.nose = damp(st.nose, -0.17, 1.6, dt); }
    updateLog(dt); if (world) clue.update(st, world.id, world.height); runner.update(dt, st.pace); dust.update(dt); chips.update(dt); shards.update(dt); loot.update(dt); santa && santa.update(st, world && world.look.sky, W < H); ride.update(dt, st.pace, st.z, st.push); world && world.update && world.update(dt, st, { dust, chips, boulder }); worlds.update(dt);
  }
  /** It lands: a jolt, dust and grit, all by how hard. */
  function thump(hit) {
    const k = clamp((hit - 2) / 10, 0, 1); ride.kick(k); if (st.b.on !== null || st.b.mode === "topple") { onEvent("gate"); dust.ring(boulder.position, 34); } else if (k > .15 && st.t - (st.thud ?? -1) > .34) { st.thud = st.t; onEvent("thud", k); }   // one boom a turn, or they drown the music
    if (!reduced) st.knock.v -= .25 + k * 2.6;
    for (let i = 0; i < 3 + k * 8; i++) { dust.puff(boulder.position.x + (Math.random() - .5) * 2, .1, boulder.position.z + .4 + Math.random() * .6, .7 + Math.random() * .6, 1.6); chips.throwUp(boulder.position.x + (Math.random() - .5) * 1.6, .05, boulder.position.z + .5, 3); }
  }
  function draw() {
    if (contextLost || !world) return;
    placeAll();
    post.final.uniforms.fade.value = st.fade;
    // The further back the camera stands, the more hazy air it looks through: thin it to match, or a tall phone sees fog.
    const back = camera.position.distanceTo(runner.group.position); post.air.uniforms.density.value = world.look.density * Math.min(1, 11 / back) ** 1.6;
    post.render(scene, camera, sun, st.t);
    // Snow falls outdoors only, and goes on last: drawn with the rest, the motion blur would drag every flake into a dash.
    if (snow && world.look.sky && st.fade < .5) { snow.u.far.value = back; snow.u.dim.value = 1 - st.fade * 2; renderer.setRenderTarget(null); const c = renderer.autoClear; renderer.autoClear = false; renderer.render(snow.scene, camera); renderer.autoClear = c; }
  }

  function restBoulder() { st.wide = 0; Object.assign(st.b, { gap: gapFor(1), mode: "hold", on: null, free: false }); settle(); plinth.visible = false; }
  function resetLook() { timers.length = 0; st.turn = st.turnTo = st.wide = 0; st.fade = st.fadeTo = 0; st.lift = st.nose = st.climb = st.fly = 0; st.caught = false; ride.show(true); st.crane = st.craneT = 0; st.knock.y = st.knock.v = 0; st.b.onPass = null; boulder.visible = true; runner.reset(); dust.clear(); loot.clear(); if (log.obj) log.obj.visible = false; log.next = 3; }
  const fadeColour = (r, g, b) => post.final.uniforms.fadeCol.value.set(r, g, b);

  /** Go straight to a round's zone (resuming a run, or the preview). Shown as soon as it has loaded. */
  async function travel(round) {
    st.round = round; const id = ZONES[zoneIndex(round)].id;
    if (!ready || worlds.is(id)) return;
    try { const w = await worlds.load(id); if (ZONES[zoneIndex(st.round)].id === id && !worlds.is(id)) { if (st.b.mode === "chase") { st.fade = .6; st.fadeTo = 0; st.fadeSpeed = 3; } enter(w); ahead(); } } catch (e) { console.error(e); }   // stay in the zone we have
  }
  /** Get the next zone ready while this one plays, then fetch the files of the one after. */
  function ahead() { const i = zoneIndex(st.round), n = ZONES[i + 1], nn = ZONES[i + 2]; if (n) worlds.load(n.id).then(() => nn && worlds.fetchAhead(nn.id)).catch(() => {}); }

  const api = {
    runner, hazards: null,
    get air() { return false; },
    clue(text) { if (text) clue.arm(text, st.t); else clue.cancel(); }, get clueText() { return clue.text; },
    set onEvent(fn) { onEvent = fn; },
    resize, setStage, get ready() { return ready; },
    zoneFor: round => ZONES[zoneIndex(round)],
    prepare, stop() { stopped = true; }, /** Give the graphics memory back. */ dispose() { renderer.dispose(); renderer.forceContextLoss(); },
    jumpTo(round) { clue.clear(); travel(round); st.v = st.vT = 0; restBoulder(); },
    /** Too slow: draw fewer pixels, by as much as it's running over. False when there's no further to go. */
    degrade(sec = 0.025) { const least = Math.min(0.66, dpr), next = Math.max(least, dpr * clamp(Math.sqrt(0.016 / sec), 0.6, 0.88)); if (dpr <= least + 0.01) return false; was = spare; keep(spare * (next / dpr) ** 2); resize(); return true; },
    /** Drawing less didn't help, so have the sharpness back. */ undo() { keep(was); resize(); },
    /** A whole run without a slow patch: a little sharper next visit. */ easy() { keep(spare * 1.2); },
    setRound(round) { if (!worlds.is(ZONES[zoneIndex(round)].id)) travel(round); st.round = round; },
    update, draw,
    intro({ slam = true } = {}) {
      resetLook(); st.v = st.vT = 0; runner.setState("idle"); restBoulder();
      // Before a run the head is still on its plinth, with him right under its chin.
      if (slam) { const b = st.b; b.gap = 2.5; b.on = st.z - b.gap; settle(); plinth.position.set(pathX(b.on), 0, b.on - EDGE); plinth.visible = true; st.turn = st.turnTo = Math.PI; st.wide = 1; }
    },
    /** He reaches up and tugs at the head; it rocks, tips and drops where he was standing, and he's off. */
    countdown() {
      if (st.b.on === null) return runner.setState("ready");
      runner.setState("escape"); onEvent("retreat"); Object.assign(st.b, { mode: "topple", t: 0, speed: 0, free: true });
      after(.95, () => { st.turnTo = 0; onEvent("jump"); runner.setState("ready"); }); after(1.2, () => { runner.setState("sprint"); st.vT = RUN() * HURRY; st.vEase = 3.2; });
    },
    question(frac, remainingMs) {
      st.frac = frac;
      st.vT = RUN(); st.vEase = 2.6; runner.setState("run");
      if (st.b.mode !== "chase") { moveBoulder(gapFor(frac), 0.8, "smooth", "chase"); }
    },
    setTimer(frac) { st.frac = frac; if (st.b.mode === "move" && st.b.then === "chase") st.b.to = gapFor(frac); },
    jolt() { if (!reduced) st.knock.v -= 1.4; runner.once("stumble"); },
    hold() {},
    async correct(nextRound) { clue.cancel();
      onEvent("retreat"); runner.setState("sprint");
      moveBoulder(gapFor(1), 0.95, "smooth", "away");
      await wait(0.85);
      // A new zone comes up through a flash of its own light (or dark), never a hard cut.
      // Never wait for one: if it isn't ready he runs on through this zone, and setRound() steps in the moment it is.
      const id = ZONES[zoneIndex(nextRound)].id, fresh = !worlds.is(id) && worlds.ready(id);
      if (fresh) { const w = WIPES[id] ? WIPES[id].color : [0, 0, 0]; fadeColour(...w.map(v => (v / 255) ** 2.2)); st.fadeTo = 1; st.fadeSpeed = 5; await wait(0.24); }
      st.round = nextRound; if (fresh) { enter(fresh); fit(); Object.assign(st.b, { gap: gapFor(1), mode: "away" }); st.v = RUN(); st.fadeTo = 0; st.fadeSpeed = 2.2; }
      st.vT = RUN(); st.vEase = 2; runner.setState("run"); ahead();
      await wait(0.1);
    },
    /** Out of time: the boulder reaches the explorer, then fills the lens. */
    async crush(onHit = () => {}) { clue.cancel();
      st.vT = 0; st.vEase = 5;
      letGo(RUN() * .3, RUN() * .4);
      await new Promise(r => { st.b.onPass = () => {
        onEvent("slam"); onHit(); runner.setState("crushed");
        if (!reduced) st.knock.v -= 5;
        // His haul goes everywhere: gold bars, over the head and across the floor.
        const at = runner.group.position; for (let i = 0; i < 22; i++) loot.throwUp(at.x - .4 + Math.random() * .8, .9 + Math.random() * .5, at.z + Math.random() * .5, 9);
        dust.ring(boulder.position, 50); st.caught = ride.wheels; if (!st.caught) after(0.16, () => { runner.group.visible = false; });
        // Long enough to see it land before the lights go.
        fadeColour(0, 0, 0); after(reduced ? 0 : 0.95, () => { st.fadeTo = 0.85; st.fadeSpeed = 1.8; }); after(1.9, () => { runner.group.visible = false; ride.show(false); }); r();
      }; });
      await wait(2.3);
    },
    async escape() {
      letGo(0, RUN() / 1.8);   // it slows to a stop behind him, and rocks
      runner.setState("sprint"); st.vT = RUN() * HURRY * 1.1; st.craneT = 1;
      const flying = ride.flies && !reduced; if (flying) st.fly = st.t;
      await wait(reduced ? 0.3 : 1.8); onEvent("daylight");
      if (!flying) { st.vT = 0; st.vEase = 2; } runner.setState("escape");
      await wait(flying ? 2.6 : 1.6); fadeColour(0.96, 0.87, 0.70); st.fadeTo = 0.35; st.fadeSpeed = 1.2; await wait(0.8);
    },
    aftermath(status, round) {
      resetLook(); st.round = round; st.v = st.vT = 0; st.b.mode = "away"; st.b.gap = AWAY + 20;
      if (status === "escaped") { runner.setState("escape"); fadeColour(0.96, 0.87, 0.70); st.fade = st.fadeTo = 0.35; }
      else { runner.group.visible = false; ride.show(false); fadeColour(0, 0, 0); st.fade = st.fadeTo = 0.88; }
    },
    clearFade() { resetLook(); st.v = st.vT = 0; restBoulder(); runner.setState("idle"); }
  };
  if (q.has("trace")) window.__scene = { get hull() { return hull; }, st, api, camera, scene, renderer, post, sun, runner, T, get world() { return world; }, worlds, enter, log };
  return api;
}

/** A warm edge where the sun wraps round him, so he stands off the forest. */
const rimGain = { value: 1 };
function rim(m) {
  m.onBeforeCompile = s => { s.uniforms.rimGain = rimGain; s.fragmentShader = "uniform float rimGain;\n" + s.fragmentShader; s.fragmentShader = s.fragmentShader.replace("#include <opaque_fragment>", `
    { float f = pow(1. - max(.2, dot(normal, normalize(vViewPosition))), 3.2); vec3 L = directionalLights[0].direction; outgoingLight += diffuseColor.rgb * directionalLights[0].color * rimGain * f * (.03 + .13 * max(0., dot(normal, L) * .6 + .4)); }
    #include <opaque_fragment>`); };
}

/** What each head is made of, as [colour of the shoulders it left behind, how metallic]. White marble unless it says otherwise. */
const BRONZE = [[.36, .20, .09], .85], CREAM = [[.76, .66, .53], 0], GREY = [[.29, .30, .31], 0], DARK = [[.09, .10, .11], 0];
const STUFF = { franklin: BRONZE, freud: BRONZE, mozart: BRONZE, haydn: BRONZE, aurelius: BRONZE, caesar: CREAM, homer: CREAM, shakespeare: CREAM, davinci: CREAM, hadrian: CREAM, plato: CREAM, euripides: CREAM, socrates: GREY, vespasian: GREY, beethoven: DARK, amenhotep: DARK, nefertiti: [[.60, .44, .26], 0], ramesses: [[.55, .31, .24], 0] };
const stuff = id => STUFF[id] || [[.78, .78, .78], 0];
/** The day's head, and its shape for the physics. */
async function head(id) {
  const [g, arm] = await Promise.all([ASSETS.glb(`heads/${id}.glb`), ASSETS.tex(`heads/${id}_arm.webp`, { aniso: 8 })]), mesh = new T.Group(); mesh.add(g.scene); mesh.updateMatrixWorld(true);
  const at = [], v = new T.Vector3();
  g.scene.traverse(o => { if (!o.isMesh) return; o.castShadow = o.receiveShadow = true; Object.assign(o.material, { aoMap: arm, roughnessMap: arm, roughness: 1, metalness: stuff(id)[1] }); if (!STUFF[id]) o.material.color.setRGB(.78, .78, .78); /* white marble in full sun burns out */ o.material.aoMapIntensity = .8; const p = o.geometry.attributes.position;
    for (let i = 0; i < p.count; i++) { v.fromBufferAttribute(p, i).applyMatrix4(o.matrixWorld); at.push(v.x, v.y, v.z); } });
  const hull = hullOf(at); mesh.position.set(...hull.centre).negate(); return { mesh, hull };
}
/** What stays behind when the head snaps off: the shoulders, on a base with a brass plate. The origin is on the floor under the front edge of the neck. */
async function pedestal({ id, name }) {
  const [p, bust, arm] = await Promise.all([ASSETS.tex("museum/tex/stone_albedo.webp", { srgb: true }), ASSETS.glb("heads/bust.glb"), ASSETS.tex("heads/bust_arm.webp")]), [tint, metalness] = stuff(id), g = new T.Group(), m = new T.MeshStandardMaterial({ map: p, color: 0x8d949c, roughness: .45 });
  const slab = new T.Mesh(new T.BoxGeometry(2.6, BASE, EDGE * 2 + .5), m); slab.position.set(0, BASE / 2, EDGE); slab.castShadow = slab.receiveShadow = true; g.add(slab);
  const b = bust.scene; b.position.set(0, STAND, EDGE); b.traverse(o => { if (!o.isMesh) return; o.castShadow = o.receiveShadow = true; Object.assign(o.material, { aoMap: arm, roughnessMap: arm, roughness: 1, metalness }); o.material.color.setRGB(...tint); }); g.add(b);
  const c = document.createElement("canvas"); c.width = 768; c.height = 160; const x = c.getContext("2d"); x.fillStyle = "#c79a45"; x.fillRect(0, 0, 768, 160); x.strokeStyle = x.fillStyle = "#2a1c08"; x.lineWidth = 6; x.strokeRect(12, 12, 744, 136); x.textAlign = "center"; x.textBaseline = "middle"; x.font = "700 64px Archivo, sans-serif"; x.fillText(name.toUpperCase(), 384, 84, 690);
  const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; const plate = new T.Mesh(new T.PlaneGeometry(1.44, .3), new T.MeshStandardMaterial({ map: t, metalness: .8, roughness: .35 })); plate.position.set(-1.31, BASE * .5, EDGE); plate.rotation.y = -Math.PI / 2; g.add(plate);
  return g;
}

/** The burglar: a skinned, motion-captured human. States cross-fade; footsteps fire on the real foot strikes. */
function createRunner(scene, onStep) {
  const group = new T.Group(); scene.add(group);
  let want = "idle", mixer = null, info = {}, actions = {}, cur = null, curName = "", lastT = 0, one = null;
  let mode = "foot", seat = ""; const elbows = [];
  const play = (name, fade = 0.22) => {
    if (mode === "seat") name = actions["sit_" + seat] ? "sit_" + seat : "sit"; else if (mode === "swim") name = "swim";
    want = name; const a = actions[name] || actions.run; if (!a || a === cur) return;
    a.reset().setEffectiveWeight(1).fadeIn(fade).play();
    // Keep the feet in step between run and sprint.
    if (cur && /run|sprint/.test(name) && /run|sprint/.test(curName)) a.time = (cur.time / cur.getClip().duration) * a.getClip().duration;
    if (cur) cur.fadeOut(fade); cur = a; curName = name; lastT = a.time;
  };
  return {
    group, jumpLead: 0.7, info: () => info, bone: n => group.getObjectByName(n),
    /** Which vehicle he sits in: each has its own grip. */
    set seat(name) { seat = name; }, set mode(m) { if (m === mode) return; mode = m; one = null; play("run", 0); mixer && mixer.update(0); }, get mode() { return mode; },
    async load() {
      const [g, meta] = await Promise.all([ASSETS.glb("burglar.glb"), ASSETS.json("burglar.json").catch(() => ({}))]);
      info = meta; group.add(g.scene);
      g.scene.traverse(o => { if (o.isMesh) { o.castShadow = o.receiveShadow = true; o.frustumCulled = false; rim(o.material); } });
      mixer = new T.AnimationMixer(g.scene); for (const n of ["lowerarm_l", "lowerarm_r"]) { const b = g.scene.getObjectByName(n); elbows.push([b, b.quaternion.clone()]); }
      for (const c of g.animations) actions[c.name] = mixer.clipAction(c);
      for (const n of ["stumble", "jump", "fall", "lookback"]) if (actions[n]) { actions[n].setLoop(T.LoopOnce); actions[n].clampWhenFinished = true; }
      play(want, 0);
    },
    setState(s) { one = null; play(STATE[s] || "run", s === "crushed" ? 0.05 : 0.22); },
    once(name) { if (!actions[name] || one || !/run|sprint/.test(curName)) return; const back = curName; play(name, 0.12); one = { back, end: actions[name].getClip().duration - 0.25 }; },
    reset() { group.visible = true; one = null; },
    update(dt, v) {
      if (!mixer) return;
      const m = info[curName];
      if (cur && m && m.speed > 0.5) { cur.timeScale = clamp(v / m.speed, 0.55, 1.6);
        if (curName === "jump") cur.timeScale += (.8 - cur.timeScale) * clamp((cur.time - .44) / .08, 0, 1) * clamp((1.14 - cur.time) / .06, 0, 1); }   // off the ground he falls like anyone else, however fast he was running
      else if (mode === "swim") cur.timeScale = 0.6 + v * 0.35;
      mixer.update(dt);
      if (mode === "swim" && curName === "swim" && dt) for (const [b, q] of elbows) b.quaternion.slerp(q, .7);   // a long, straight reach: a folded arm hides his face
      if (one && cur.time >= one.end) { const b = one.back; one = null; play(b, 0.18); }
      if (cur && m && m.strikes && v > 1) {
        const t = cur.time;
        for (const { t: s } of m.strikes) if (t >= lastT ? s > lastT && s <= t : s > lastT || s <= t) onStep(curName === "sprint" ? 1.2 : 1);
        lastT = t;
      }
    }
  };
}

/** Motes in the sunlight and leaves coming down: they drift past close to the lens. */
/** Falling snow: a box of flakes that travels with him and wraps round, each drifting its own way. */
/** The dark patch under something heavy. The lamps' glow on the floor washes the real shadow out, and a head with no shadow floats. */
function createPatch(scene, w, l) {
  const m = new T.Mesh(new T.PlaneGeometry(w, l), new T.ShaderMaterial({ transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4, uniforms: { k: { value: 1 } },
    vertexShader: "varying vec2 q; void main(){ q = uv * 2. - 1.; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }",
    fragmentShader: "uniform float k; varying vec2 q; void main(){ float d = 1. - min(1., length(q)); gl_FragColor = vec4(.01, .01, .015, k * d * d * (3. - 2. * d)); }" }));
  m.rotation.x = -Math.PI / 2; m.renderOrder = 1; m.frustumCulled = false; scene.add(m);
  return (x, y, z, k) => { m.visible = k > .02; m.position.set(x, y + .012, z); m.material.uniforms.k.value = k; };
}

function createSnow(N = 420) {
  const geo = new T.BufferGeometry(), seed = new Float32Array(N * 3); for (let i = 0; i < N * 3; i++) seed[i] = Math.random();
  geo.setAttribute("position", new T.BufferAttribute(seed, 3));
  const mat = new T.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { dim: { value: 1 }, t: { value: 0 }, far: { value: 9 }, at: { value: new T.Vector3() } },
    vertexShader: `uniform float t, far; uniform vec3 at; varying float a; void main(){ vec3 box = vec3(20., 9., 24.), p = position * box; float own = fract(position.x * 57.3 + position.z * 31.7);
      p.x += sin(t * (.5 + own) + own * 40.) * .5; p.z -= t * .7; p = mod(p - at, box) + at - box * vec3(.4, 0., .5); p.y = mod(position.y * 9. - t * (.7 + own * .7), 9.) - .3;
      vec4 m = viewMatrix * vec4(p, 1.); a = smoothstep(1.2, 2.6, -m.z) * max(step(-m.z, far - 1.2), step(3.4, p.y)) * (.45 + .55 * own); gl_Position = projectionMatrix * m; gl_PointSize = max(4., projectionMatrix[1][1] * (9. + 16. * own * own) * 2.4 / -m.z); }`,
    fragmentShader: `uniform float dim; varying float a; void main(){ float d = smoothstep(.5, .1, length(gl_PointCoord - .5)); gl_FragColor = vec4(vec3(.97, .98, 1.), d * a * .85 * dim); if (gl_FragColor.a < .01) discard; }` });
  const pts = new T.Points(geo, mat); pts.frustumCulled = false; const scene = new T.Scene(); scene.add(pts); return { scene, u: mat.uniforms };
}

function createAir(scene, N = 150) {
  const geo = new T.BufferGeometry(), seed = new Float32Array(N * 3); for (let i = 0; i < N * 3; i++) seed[i] = Math.random();
  geo.setAttribute("position", new T.BufferAttribute(seed, 3));
  const mat = new T.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { leaves: { value: 1 }, motes: { value: 1 }, t: { value: 0 }, at: { value: new T.Vector3() } },
    vertexShader: `uniform float t, leaves, motes; uniform vec3 at; varying float a, leaf, r; void main(){ vec3 box = vec3(13., 5., 16.); leaf = step(.86, position.x) * leaves;
      vec3 p = position * box; p.y -= t * mix(.05, .75, leaf); p.x += sin(t * .9 + position.z * 40.) * mix(.2, .7, leaf); p = mod(p - at, box) + at - box * vec3(.45, 0., .5); p.y = mod(position.y * 5. - t * mix(.05, .75, leaf), 5.);
      vec4 m = viewMatrix * vec4(p, 1.); r = t * (1.5 + position.y * 3.) + position.x * 50.; a = smoothstep(.6, 2., -m.z) * smoothstep(11., 5., -m.z) * mix(motes, 1., leaf); gl_Position = projectionMatrix * m; gl_PointSize = projectionMatrix[1][1] * mix(1.7, 34., leaf) * (.6 + position.y) * 4. / -m.z; }`,
    fragmentShader: `varying float a, leaf, r; void main(){ vec2 q = gl_PointCoord - .5; float c = cos(r), s = sin(r); vec2 k = mat2(c, -s, s, c) * q; k.x /= max(.18, abs(sin(r * .7))) * .5; float l = 1. - smoothstep(.40, .46, length(k)); float d = smoothstep(.5, .1, length(q)); gl_FragColor = leaf > .5 ? vec4(vec3(.42, .30, .08) * (1. + .8 * sin(r)), l * a) : vec4(vec3(1.7, 1.35, .85), d * a * .3); if (gl_FragColor.a < .01) discard; }` });
  const pts = new T.Points(geo, mat); pts.frustumCulled = false; scene.add(pts); return mat.uniforms;
}

/** Soft dust: lit sprites that swell, drift and fade. */
function createDust(scene, N = 160) {
  const geo = new T.BufferGeometry(), pos = new Float32Array(N * 3), dat = new Float32Array(N * 2), p = [];
  geo.setAttribute("position", new T.BufferAttribute(pos, 3)); geo.setAttribute("dat", new T.BufferAttribute(dat, 2));
  const mat = new T.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { tint: { value: new T.Vector3(.93, .735, .495) } },
    vertexShader: `attribute vec2 dat; varying float a; varying float s; void main(){ vec4 m = modelViewMatrix * vec4(position, 1.); a = dat.y; s = position.x * 7. + position.z; gl_Position = projectionMatrix * m; gl_PointSize = dat.x * projectionMatrix[1][1] * 420. / -m.z; }`,
    fragmentShader: `uniform vec3 tint; varying float a; varying float s; void main(){ vec2 q = gl_PointCoord - .5; float r = length(q); float w = sin(q.x * 11. + s) * sin(q.y * 13. - s) * .12; float k = smoothstep(.5, .05, r + w); gl_FragColor = vec4(tint, k * k * a); }` });
  const pts = new T.Points(geo, mat); pts.frustumCulled = false; scene.add(pts);
  const add = (x, y, z, vx, vy, vz, size, life, al) => { if (p.length >= N) p.shift(); p.push({ x, y, z, vx, vy, vz, size, life, t: 0, al }); };
  return {
    colour(r, g, b) { mat.uniforms.tint.value.set(r, g, b); },
    puff(x, y, z, size = 0.5, life = 1) { add(x, y, z, (Math.random() - .5) * .8, .5 + Math.random() * .6, -.3, size, life, .2); },
    ring(at, n) { for (let i = 0; i < n; i++) { const a = i / n * 6.283; add(at.x + Math.cos(a) * 1.2, .15, at.z + Math.sin(a) * 1.2, Math.cos(a) * 3 * Math.random(), .4 + Math.random() * 1.3, Math.sin(a) * 3 * Math.random(), 1.1, 1.9, .26); } },
    clear() { p.length = 0; },
    update(dt) {
      for (let i = p.length - 1; i >= 0; i--) { const o = p[i]; o.t += dt; if (o.t > o.life) { p.splice(i, 1); continue; } const d = Math.exp(-1.8 * dt); o.vx *= d; o.vy *= d; o.vz *= d; o.x += o.vx * dt; o.y += o.vy * dt; o.z += o.vz * dt; }
      dat.fill(0);
      p.forEach((o, i) => { const k = o.t / o.life; pos.set([o.x, o.y, o.z], i * 3); dat[i * 2] = o.size * (.5 + k * 1.6); dat[i * 2 + 1] = o.al * Math.sin(Math.min(1, k * 5) * 1.571) * (1 - k); });
      geo.attributes.position.needsUpdate = geo.attributes.dat.needsUpdate = true;
    }
  };
}

/** Clods and stones kicked up by the boulder and by his boots: thrown, spun, bounced, left behind. */
function createChips(scene, N = 90, shard) {
  const geo = shard ? new T.BoxGeometry(...shard) : new T.SphereGeometry(1, 6, 5), p = geo.attributes.position;
  if (!shard) for (let i = 0; i < p.count; i++) { const h = Math.sin(p.getX(i) * 9 + p.getY(i) * 7 + p.getZ(i) * 11) * .28 + 1; p.setXYZ(i, p.getX(i) * h, p.getY(i) * h * .7, p.getZ(i) * h * .85); }
  geo.computeVertexNormals();
  const mesh = new T.InstancedMesh(geo, new T.MeshStandardMaterial({ color: 0x4a3423, roughness: 1 }), N), o = new T.Object3D(), list = [];
  mesh.castShadow = mesh.receiveShadow = true; mesh.frustumCulled = false; o.scale.setScalar(0); o.updateMatrix(); for (let i = 0; i < N; i++) mesh.setMatrixAt(i, o.matrix); scene.add(mesh);
  let k = 0; const none = new T.Matrix4().makeScale(0, 0, 0);
  return { mesh,
    colour(c) { mesh.material.color.set(c); }, clear() { list.length = k = 0; for (let i = 0; i < N; i++) mesh.setMatrixAt(i, none); mesh.instanceMatrix.needsUpdate = true; },
    throwUp(x, y, z, v, size = 1) { list[k++ % N] = { x, y, z, vx: (Math.random() - .5) * 2.4, vy: 1 + Math.random() * v * .5, vz: v * (.3 + Math.random() * .6), s: shard ? .6 + Math.random() * .7 : (.012 + Math.random() ** 2 * .05) * size, r: Math.random() * 6, w: Math.random() * 20 }; },
    update(dt) {
      list.forEach((c, i) => { c.vy -= 9.81 * dt; c.x += c.vx * dt; c.y += c.vy * dt; c.z += c.vz * dt; c.r += c.w * dt;
        const g = heightAt(c.x, c.z) + c.s * (shard ? .06 : .5); if (c.y < g) { c.y = g; c.vy = Math.abs(c.vy) * .3; c.vx *= .5; c.vz *= .5; c.w *= .4; }
        o.position.set(c.x, c.y, c.z); o.rotation.set(c.r, c.r * .7, i); o.scale.setScalar(c.s); o.updateMatrix(); mesh.setMatrixAt(i, o.matrix); });
      mesh.instanceMatrix.needsUpdate = true;
    }
  };
}
