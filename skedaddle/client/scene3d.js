// The chase in real 3D (WebGL2 + three.js). Same interface as scene.js, which stays as the fallback for
// browsers without WebGL2. The camera runs alongside, so you watch him go left to right with the boulder behind.
// Units are metres. The explorer runs towards +z; scenery tiles are re-laid ahead as they go.
import * as T from "./three.js";
import { createPost } from "./gl-post.js";
import { createCreatures } from "./gl-creatures.js";
import { buildJungle, pathX, heightAt, touch } from "./gl-jungle.js";
import { ZONES, zoneIndex } from "./zones.js";
import { ASSETS } from "./gl-assets.js";

const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const smooth = k => k * k * (3 - 2 * k);
const damp = (a, b, k, dt) => a + (b - a) * (1 - Math.exp(-k * dt));
const R = 1.55;                       // boulder radius
const TOUCH = R + 0.42, REACH = 5.2;   // gap between the centres when caught, and the extra at full time
const RUN = 6.8, SPRINT = 9;
const STATE = { idle: "idle", ready: "ready", run: "run", sprint: "sprint", escape: "cheer", crushed: "fall" };

export function supported() {
  try { return Boolean(document.createElement("canvas").getContext("webgl2")); } catch { return false; }
}

export function createScene(canvas, { reduced = false } = {}) {
  const q = new URLSearchParams(location.search);
  const phone = matchMedia("(pointer: coarse)").matches;
  const renderer = new T.WebGLRenderer({ canvas, antialias: false, powerPreference: "high-performance" });
  renderer.toneMapping = T.NoToneMapping; renderer.outputColorSpace = T.LinearSRGBColorSpace;
  renderer.shadowMap.enabled = true; renderer.shadowMap.type = T.PCFShadowMap;
  const scene = new T.Scene(), camera = new T.PerspectiveCamera(38, 1, 0.15, 160);
  const post = createPost(renderer, phone && !q.has("high") ? { samples: 2, steps: 12, aoSamples: 6, motion: !reduced } : { samples: 4, steps: 22, aoSamples: 12, motion: !reduced });

  // ---- light: one sun, ahead of him and a little beyond, so it lights his face, rims the boulder and rakes the ground ----
  const SUN = new T.Vector3(0.24, 0.64, 0.58).normalize(), sunCol = new T.Color(1.0, 0.80, 0.55);
  const sun = new T.DirectionalLight(sunCol, 17);
  sun.castShadow = true; sun.shadow.mapSize.setScalar(phone && !q.has("high") ? 1536 : 3072);
  Object.assign(sun.shadow.camera, { left: -17, right: 17, top: 19, bottom: -19, near: 1, far: 70 });
  sun.shadow.bias = -0.0004; sun.shadow.normalBias = 0.025; sun.shadow.radius = 1.5;
  scene.add(sun, sun.target);
  const bounce = new T.DirectionalLight(new T.Color(0.95, 0.86, 0.66), 1.3);   // light coming back off the path, into faces
  scene.add(bounce, bounce.target);
  post.air.uniforms.sunDir.value.copy(SUN); post.air.uniforms.density.value = 0.0042;
  post.compose.uniforms.sunCol.value.copy(sunCol).multiplyScalar(30);
  post.compose.uniforms.hazeCol.value.setRGB(0.22, 0.36, 0.34);
  post.final.uniforms.exposure.value = 0.92;

  let W = 390, H = 664, floorY = 520, rh = 190, dpr = 1, maxDpr = q.has("dpr") ? +q.get("dpr") : phone ? 1.5 : 1.5;
  let onEvent = () => {}, jungle = null, creatures = null, ready = false, contextLost = false;
  const st = { t: 0, z: 0, v: 0, vT: 0, vEase: 3, round: 1, frac: 1, b: { gap: TOUCH + REACH, mode: "hold", y: 0, vy: 0, roll: 0 }, impulse: 0, shake: 0, fade: 0, fadeTo: 0, fadeSpeed: 2, lift: 0, crane: 0, craneT: 0, fov: 0, jump: 0 };
  const timers = [];
  const after = (sec, fn) => timers.push({ at: st.t + sec, fn });
  const wait = sec => new Promise(r => after(sec, r));

  // ---- actors ----
  const boulder = new T.Group(); boulder.rotation.order = "YXZ"; scene.add(boulder);
  const runner = createRunner(scene, s => { onEvent("step", s); if (!reduced) for (let i = 0; i < 3; i++) { dust.puff(runner.group.position.x + (Math.random() - .5) * .25, 0.05, st.z - .1, 0.26, 0.7); chips.throwUp(runner.group.position.x, 0.03, st.z - .1, 2.2, .5); } });
  const dust = createDust(scene), chips = createChips(scene), airborne = createAir(scene);

  async function prepare() {
    resize();
    jungle = await buildJungle(renderer, scene, { phone });
    scene.environment = jungle.env; scene.environmentIntensity = 1.25;
    scene.background = jungle.sky || new T.Color(0.62, 0.70, 0.55); scene.backgroundIntensity = 0.55; scene.backgroundBlurriness = 0.35;
    boulder.add(jungle.boulder(R));
    if (!reduced) creatures = await createCreatures(scene, { pathX, heightAt });
    await runner.load().catch(e => { if (!q.has("trace")) throw e; });
    update(0); placeAll();
    renderer.compile(scene, camera);
    ready = true;
  }
  canvas.addEventListener("webglcontextlost", e => { e.preventDefault(); contextLost = true; });
  canvas.addEventListener("webglcontextrestored", () => { contextLost = false; });

  function resize() {
    W = canvas.clientWidth || innerWidth; H = canvas.clientHeight || innerHeight;
    dpr = Math.min(maxDpr, devicePixelRatio || 1); if (q.has("dpr")) dpr = +q.get("dpr");
    renderer.setPixelRatio(dpr); renderer.setSize(W, H, false);
    post.setSize(Math.round(W * dpr), Math.round(H * dpr));
    camera.aspect = W / H;
  }
  function setStage({ floor, height }) { floorY = floor; rh = height * (W < H ? 0.98 : 1.05); }

  const gapFor = frac => TOUCH + REACH * (W < H ? 0.68 : 1) * clamp(frac, 0, 1), AWAY = TOUCH + REACH + 9;
  const moveBoulder = (to, dur, ease, then) => Object.assign(st.b, { mode: "move", from: st.b.gap, to, t: 0, dur, ease, then });

  const camPos = new T.Vector3(), look = new T.Vector3(), up = new T.Vector3(), right = new T.Vector3(), tmp = new T.Vector3();
  // ---- a fallen log across the path: the explorer hurdles it, the boulder smashes it to splinters ----
  const log = { obj: null, z: -99, next: 3, jumped: false, bits: [] };
  function updateLog(dt) {
    if (!jungle || !jungle.log || reduced) return;
    if (!log.obj) { log.obj = jungle.log(); scene.add(log.obj); log.obj.visible = false; }
    if (st.b.mode === "chase" && !log.obj.visible && (log.next -= dt) <= 0) {
      log.z = st.z + 13; log.jumped = false; log.obj.visible = true;
      log.obj.position.set(pathX(log.z), 0, log.z); log.obj.rotation.y = (Math.random() - .5) * .3;
    }
    if (log.obj.visible) {
      if (!log.jumped && log.z - st.z < st.v * runner.jumpLead) { log.jumped = true; if (log.z > st.z) { runner.once("jump"); onEvent("jump"); } }
      const zb = st.z - st.b.gap;
      if (log.z < zb + R * .8) { log.obj.visible = false; log.next = 4 + Math.random() * 4; dust.ring(log.obj.position, 30); for (let i = 0; i < 26; i++) chips.throwUp(log.obj.position.x + (Math.random() - .5) * 3, .3, log.z, 7, 1.6); onEvent("smash"); }
      else if (log.z < st.z - 34) { log.obj.visible = false; log.next = 3; }
    }
  }

  function placeAll() {
    const x = pathX(st.z), zb = st.z - st.b.gap;
    runner.group.position.set(x, st.lift, st.z);
    runner.group.rotation.y = Math.atan2(pathX(st.z + 0.6) - pathX(st.z - 0.6), 1.2);
    boulder.position.set(pathX(zb), R - 0.13 + st.b.y + Math.abs(Math.sin(st.b.roll * 2.3)) * 0.035, zb);
    boulder.rotation.x = st.b.roll;
    jungle && jungle.place(st.z, st.t);

    airborne.t.value = st.t; airborne.at.value.set(x, 0, st.z);
    touch.ball.value.set(boulder.position.x, boulder.position.y, zb, R); touch.feet.value.set(x, st.lift, st.z);
    post.compose.uniforms.ball.value.copy(touch.ball.value);
    const danger = st.b.mode === "chase" ? clamp(1 - (st.b.gap - TOUCH) / REACH, 0, 1) : 0; st.danger = damp(st.danger || 0, danger, 2, 1 / 60);
    // Camera: alongside, turned back enough to keep the boulder in shot. Distance is set so the explorer
    // fills the band the page layout left for them.
    const tall = W < H, fov = camera.fov = (tall ? 46 : 36) + st.fov * 5, tan = Math.tan(fov * Math.PI / 360);
    const dist = 1.82 * H / (2 * tan * rh), yaw = (tall ? 1.32 : 1.40) - st.danger * 0.12 + st.crane * 0.15;
    const n = (f, s) => Math.sin(st.t * f + s) * 0.6 + Math.sin(st.t * f * 2.3 + s * 3) * 0.4, sh = reduced ? 0 : 1;
    const run = clamp(st.v / RUN, 0, 1.4) * sh;
    camPos.set(x - Math.sin(yaw) * dist + n(0.7, 1) * 0.06 * sh, 0.98 - st.danger * 0.22 + st.crane * 2 + n(0.9, 4) * 0.05 * sh, st.z + Math.cos(yaw) * dist + n(0.55, 7) * 0.12 * run);
    camPos.y += Math.abs(Math.sin(st.t * 12.6)) * 0.035 * run;    // the camera operator is running too
    if (st.shake) { camPos.x += (Math.random() - .5) * st.shake * 0.07; camPos.y += (Math.random() - .5) * st.shake * 0.07; }
    camPos.y = Math.max(camPos.y, heightAt(camPos.x, camPos.z) + 0.45);
    camera.position.copy(camPos);
    look.set(x, 1.12, st.z); camera.lookAt(look); camera.rotateZ(n(0.5, 2) * 0.007 * sh - st.danger * 0.03 * sh);
    // Slide the picture so the explorer's feet sit on the floor line, without tilting the view.
    camera.clearViewOffset(); camera.updateMatrixWorld();
    tmp.set(x, 0, st.z).project(camera);
    const dy = floorY - (1 - tmp.y) / 2 * H, dx = W * (tall ? 0.76 : 0.64) - (tmp.x + 1) / 2 * W;
    camera.setViewOffset(W, H, -dx, -dy, W, H);

    // Sun follows, snapped to whole shadow pixels so shadow edges don't crawl.
    const size = 38 / sun.shadow.mapSize.x;
    right.set(0, 1, 0).cross(SUN).normalize(); up.copy(SUN).cross(right);
    tmp.set(x + 5, 0, st.z - 2);
    const a = tmp.dot(right), b = tmp.dot(up);
    tmp.addScaledVector(right, Math.round(a / size) * size - a).addScaledVector(up, Math.round(b / size) * size - b);
    sun.target.position.copy(tmp); sun.position.copy(tmp).addScaledVector(SUN, 40);
    bounce.target.position.set(x, 1, st.z); bounce.position.set(x - 5, 0.6, st.z + 3);
    post.compose.uniforms.focus.value = dist; post.compose.uniforms.hero.value.set(x, 1 + st.lift, st.z);
  }

  function update(dt) {
    dt = Math.min(dt, 0.05); st.t += dt;
    for (let i = timers.length - 1; i >= 0; i--) if (timers[i].at <= st.t) timers.splice(i, 1)[0].fn();
    st.v = damp(st.v, st.vT, st.vEase, dt); st.z += st.v * dt;
    const b = st.b, before = st.z - b.gap;
    if (b.mode === "chase") b.gap = damp(b.gap, gapFor(st.frac), 10, dt);
    else if (b.mode === "move") {
      b.t += dt; const k = clamp(b.t / b.dur, 0, 1), e = b.ease === "in" ? k * k : 1 - (1 - k) * (1 - k);
      b.gap = b.from + (b.to - b.from) * e;
      if (b.onPass && b.gap < TOUCH) { const f = b.onPass; b.onPass = null; f(); }
      if (k >= 1) b.mode = b.then;
    } else if (b.mode === "drop") {
      b.vy -= 14 * dt; b.y += b.vy * dt;
      if (b.y < 0) { b.y = 0; if (b.vy < -2) { onEvent("gate"); st.shake = reduced ? 0 : 1.4; dust.ring(boulder.position, 34); } b.vy = b.vy < -2 ? -b.vy * 0.12 : 0; if (!b.vy) b.mode = "hold"; }
    }
    const moved = (st.z - b.gap) - before + (st.vT === 0 && b.mode === "hold" ? 0 : 0);
    b.roll += moved / R;
    if (!b.y && Math.abs(moved) > 0.02) { b.y = 0; 
      const near = moved / dt; for (let i = 0; i < 2; i++) if (Math.random() < dt * 34) dust.puff(boulder.position.x + (Math.random() - .5) * 2.2, 0.12, boulder.position.z - 0.3 + Math.random() * 1.2, 0.75 + Math.random() * .7, 1.7);
      if (Math.random() < dt * 30) chips.throwUp(boulder.position.x + (Math.random() - .5) * 1.8, 0.05, boulder.position.z + 0.5, near); }
    st.shake = damp(st.shake, 0, 5, dt) + (moved > 0.02 && !reduced ? clamp(1.1 - (b.gap - TOUCH) / 8, 0, 1) * dt * 2.4 : 0);
    if (st.shake < 0.003) st.shake = 0;
    st.fov = damp(st.fov, st.vT > RUN * 1.2 ? 1 : 0, 3, dt); st.crane = damp(st.crane, st.craneT, 1.2, dt);
    st.fade += clamp(st.fadeTo - st.fade, -st.fadeSpeed * dt, st.fadeSpeed * dt);
    // Now and then he looks back at what's coming, and you hear him breathe.
    if (b.mode === "chase" && (st.glance = (st.glance ?? 2.5) - dt) <= 0) { st.glance = 4 + Math.random() * 3; if (!(log.obj && log.obj.visible)) runner.once("lookback"); onEvent("breath"); }
    updateLog(dt); runner.update(dt, st.v); dust.update(dt); chips.update(dt); jungle && jungle.update(dt, st);
    creatures && creatures.update(dt, st.z, st.v, st.b.mode === "chase", n => onEvent("animal", n));
  }
  function draw() {
    if (contextLost || !jungle) return;
    placeAll();
    post.final.uniforms.fade.value = st.fade;
    post.render(scene, camera, sun, st.t);
  }

  function restBoulder() { Object.assign(st.b, { gap: TOUCH + 4.2, mode: "hold", y: 0, vy: 0 }); }
  function resetLook() { timers.length = 0; st.fade = st.fadeTo = 0; st.lift = 0; st.crane = st.craneT = 0; st.shake = 0; st.b.onPass = null; boulder.visible = true; runner.reset(); dust.clear(); creatures && creatures.clear(); if (log.obj) log.obj.visible = false; log.next = 3; }
  const fadeColour = (r, g, b) => post.final.uniforms.fadeCol.value.set(r, g, b);

  const api = {
    runner, hazards: null,
    get air() { return false; },
    clue(text) { jungle && jungle.clue(text, st.z); },
    get clueText() { return jungle ? jungle.clueText : null; },
    set onEvent(fn) { onEvent = fn; },
    resize, setStage, get ready() { return ready; },
    zoneFor: round => ZONES[zoneIndex(round)],
    prepare,
    jumpTo(round) { st.round = round; st.v = st.vT = 0; restBoulder(); },
    degrade() { const next = [1.25, 1, 0.8, 0.66].find(s => s < Math.min(maxDpr, dpr) - 0.01); if (!next) return false; maxDpr = next; resize(); return true; },
    setRound(round) { st.round = round; },
    update, draw,
    intro({ slam = true } = {}) {
      resetLook(); st.v = st.vT = 0; runner.setState("idle"); restBoulder();
      if (slam && !reduced) { st.b.y = 9; st.b.vy = 0; after(0.55, () => { st.b.mode = "drop"; }); }
    },
    countdown() { runner.setState("ready"); },
    question(frac, remainingMs) {
      st.frac = frac;
      st.vT = RUN; st.vEase = 2.6; runner.setState("run");
      if (st.b.mode !== "chase") { st.b.y = 0; moveBoulder(gapFor(frac), 0.8, "out", "chase"); }
    },
    setTimer(frac) { st.frac = frac; if (st.b.mode === "move" && st.b.then === "chase") st.b.to = gapFor(frac); },
    jolt() { if (!reduced) st.shake = 0.6; runner.once("stumble"); },
    hold() {},
    async correct(nextRound) {
      jungle && jungle.clue(null);
      onEvent("retreat"); runner.setState("sprint"); st.vT = SPRINT; st.vEase = 4;
      moveBoulder(AWAY, 1.1, "in", "away");
      await wait(0.85);
      st.round = nextRound; st.vT = RUN; st.vEase = 2; runner.setState("run");
      await wait(0.1);
    },
    /** Out of time: the boulder reaches the explorer, then fills the lens. */
    async crush(onHit = () => {}) {
      jungle && jungle.clue(null);
      st.vT = 0; st.vEase = 5;
      moveBoulder(-12, reduced ? 0.5 : 1.0, "in", "away");
      await new Promise(r => { st.b.onPass = () => {
        onEvent("slam"); onHit(); runner.setState("crushed");
        if (!reduced) st.shake = 3;
        dust.ring(boulder.position, 50); after(0.16, () => { runner.group.visible = false; });
        fadeColour(0, 0, 0); st.fadeTo = 0.9; st.fadeSpeed = 2.4; r();
      }; });
      await wait(2.0);
    },
    async escape() {
      moveBoulder(AWAY + 10, 1.6, "in", "away"); runner.setState("sprint"); st.vT = SPRINT * 1.1; st.craneT = 1;
      await wait(reduced ? 0.3 : 1.8); onEvent("daylight");
      st.vT = 0; st.vEase = 2; runner.setState("escape");
      await wait(1.6); fadeColour(0.96, 0.87, 0.70); st.fadeTo = 0.35; st.fadeSpeed = 1.2; await wait(0.8);
    },
    aftermath(status, round) {
      resetLook(); st.round = round; st.v = st.vT = 0; st.b.mode = "away"; st.b.gap = AWAY + 20;
      if (status === "escaped") { runner.setState("escape"); fadeColour(0.96, 0.87, 0.70); st.fade = st.fadeTo = 0.35; }
      else { runner.group.visible = false; fadeColour(0, 0, 0); st.fade = st.fadeTo = 0.88; }
    },
    clearFade() { resetLook(); st.v = st.vT = 0; restBoulder(); runner.setState("idle"); }
  };
  if (q.has("trace")) window.__scene = { st, api, camera, scene, renderer, post, sun, runner, T, get jungle() { return jungle; }, get creatures() { return creatures; }, log };
  return api;
}

/** A warm edge where the sun wraps round him, so he stands off the forest. */
function rim(m) {
  m.onBeforeCompile = s => { s.fragmentShader = s.fragmentShader.replace("#include <opaque_fragment>", `
    { float f = pow(1. - max(0., dot(normal, normalize(vViewPosition))), 3.2); vec3 L = directionalLights[0].direction; outgoingLight += diffuseColor.rgb * directionalLights[0].color * f * (.03 + .13 * max(0., dot(normal, L) * .6 + .4)); }
    #include <opaque_fragment>`); };
}

/** The explorer: a skinned, motion-captured human. States cross-fade; footsteps fire on the real foot strikes. */
function createRunner(scene, onStep) {
  const group = new T.Group(); scene.add(group);
  let mixer = null, info = {}, actions = {}, cur = null, curName = "", lastT = 0, one = null;
  const play = (name, fade = 0.22) => {
    const a = actions[name] || actions.run; if (!a || a === cur) return;
    a.reset().setEffectiveWeight(1).fadeIn(fade).play();
    // Keep the feet in step between run and sprint.
    if (cur && /run|sprint/.test(name) && /run|sprint/.test(curName)) a.time = (cur.time / cur.getClip().duration) * a.getClip().duration;
    if (cur) cur.fadeOut(fade); cur = a; curName = name; lastT = a.time;
  };
  return {
    group, jumpLead: 0.5,
    async load() {
      const [g, meta] = await Promise.all([ASSETS.glb("explorer.glb"), ASSETS.json("explorer.json").catch(() => ({}))]);
      info = meta; group.add(g.scene);
      g.scene.traverse(o => { if (o.isMesh) { o.castShadow = o.receiveShadow = true; o.frustumCulled = false; rim(o.material); } });
      mixer = new T.AnimationMixer(g.scene);
      for (const c of g.animations) actions[c.name] = mixer.clipAction(c);
      for (const n of ["stumble", "jump", "fall", "lookback"]) if (actions[n]) { actions[n].setLoop(T.LoopOnce); actions[n].clampWhenFinished = true; }
      play("idle", 0);
    },
    setState(s) { one = null; play(STATE[s] || "run", s === "crushed" ? 0.05 : 0.22); },
    once(name) { if (!actions[name] || one || !/run|sprint/.test(curName)) return; const back = curName; play(name, 0.12); one = { back, end: actions[name].getClip().duration - 0.25 }; },
    reset() { group.visible = true; one = null; },
    update(dt, v) {
      if (!mixer) return;
      const m = info[curName];
      if (cur && m && m.speed > 0.5) cur.timeScale = clamp(v / m.speed, 0.55, 1.6);
      mixer.update(dt);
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
function createAir(scene, N = 150) {
  const geo = new T.BufferGeometry(), seed = new Float32Array(N * 3); for (let i = 0; i < N * 3; i++) seed[i] = Math.random();
  geo.setAttribute("position", new T.BufferAttribute(seed, 3));
  const mat = new T.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { t: { value: 0 }, at: { value: new T.Vector3() } },
    vertexShader: `uniform float t; uniform vec3 at; varying float a, leaf, r; void main(){ vec3 box = vec3(13., 5., 16.); leaf = step(.86, position.x);
      vec3 p = position * box; p.y -= t * mix(.05, .75, leaf); p.x += sin(t * .9 + position.z * 40.) * mix(.2, .7, leaf); p = mod(p - at, box) + at - box * vec3(.45, 0., .5); p.y = mod(position.y * 5. - t * mix(.05, .75, leaf), 5.);
      vec4 m = viewMatrix * vec4(p, 1.); r = t * (1.5 + position.y * 3.) + position.x * 50.; a = smoothstep(.6, 2., -m.z) * smoothstep(11., 5., -m.z); gl_Position = projectionMatrix * m; gl_PointSize = projectionMatrix[1][1] * mix(1.7, 34., leaf) * (.6 + position.y) * 4. / -m.z; }`,
    fragmentShader: `varying float a, leaf, r; void main(){ vec2 q = gl_PointCoord - .5; float c = cos(r), s = sin(r); vec2 k = mat2(c, -s, s, c) * q; k.x /= max(.18, abs(sin(r * .7))) * .5; float l = 1. - smoothstep(.40, .46, length(k)); float d = smoothstep(.5, .1, length(q)); gl_FragColor = leaf > .5 ? vec4(vec3(.42, .30, .08) * (1. + .8 * sin(r)), l * a) : vec4(vec3(3.2, 2.5, 1.5), d * a * .34); if (gl_FragColor.a < .01) discard; }` });
  const pts = new T.Points(geo, mat); pts.frustumCulled = false; scene.add(pts); return mat.uniforms;
}

/** Soft dust: lit sprites that swell, drift and fade. */
function createDust(scene, N = 160) {
  const geo = new T.BufferGeometry(), pos = new Float32Array(N * 3), dat = new Float32Array(N * 2), p = [];
  geo.setAttribute("position", new T.BufferAttribute(pos, 3)); geo.setAttribute("dat", new T.BufferAttribute(dat, 2));
  const mat = new T.ShaderMaterial({ transparent: true, depthWrite: false,
    vertexShader: `attribute vec2 dat; varying float a; varying float s; void main(){ vec4 m = modelViewMatrix * vec4(position, 1.); a = dat.y; s = position.x * 7. + position.z; gl_Position = projectionMatrix * m; gl_PointSize = dat.x * projectionMatrix[1][1] * 420. / -m.z; }`,
    fragmentShader: `varying float a; varying float s; void main(){ vec2 q = gl_PointCoord - .5; float r = length(q); float w = sin(q.x * 11. + s) * sin(q.y * 13. - s) * .12; float k = smoothstep(.5, .05, r + w); gl_FragColor = vec4(vec3(.62, .49, .33) * 1.5, k * k * a); }` });
  const pts = new T.Points(geo, mat); pts.frustumCulled = false; scene.add(pts);
  const add = (x, y, z, vx, vy, vz, size, life, al) => { if (p.length >= N) p.shift(); p.push({ x, y, z, vx, vy, vz, size, life, t: 0, al }); };
  return {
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
function createChips(scene, N = 90) {
  const geo = new T.SphereGeometry(1, 6, 5), p = geo.attributes.position;
  for (let i = 0; i < p.count; i++) { const h = Math.sin(p.getX(i) * 9 + p.getY(i) * 7 + p.getZ(i) * 11) * .28 + 1; p.setXYZ(i, p.getX(i) * h, p.getY(i) * h * .7, p.getZ(i) * h * .85); }
  geo.computeVertexNormals();
  const mesh = new T.InstancedMesh(geo, new T.MeshStandardMaterial({ color: 0x4a3423, roughness: 1 }), N), o = new T.Object3D(), list = [];
  mesh.castShadow = mesh.receiveShadow = true; mesh.frustumCulled = false; o.scale.setScalar(0); o.updateMatrix(); for (let i = 0; i < N; i++) mesh.setMatrixAt(i, o.matrix); scene.add(mesh);
  let k = 0;
  return {
    throwUp(x, y, z, v, size = 1) { list[k++ % N] = { x, y, z, vx: (Math.random() - .5) * 2.4, vy: 1 + Math.random() * v * .5, vz: v * (.3 + Math.random() * .6), s: (.012 + Math.random() ** 2 * .05) * size, r: Math.random() * 6, w: Math.random() * 20 }; },
    update(dt) {
      list.forEach((c, i) => { c.vy -= 9.81 * dt; c.x += c.vx * dt; c.y += c.vy * dt; c.z += c.vz * dt; c.r += c.w * dt;
        const g = heightAt(c.x, c.z) + c.s * .5; if (c.y < g) { c.y = g; c.vy = Math.abs(c.vy) * .3; c.vx *= .5; c.vz *= .5; c.w *= .4; }
        o.position.set(c.x, c.y, c.z); o.rotation.set(c.r, c.r * .7, i); o.scale.setScalar(c.s); o.updateMatrix(); mesh.setMatrixAt(i, o.matrix); });
      mesh.instanceMatrix.needsUpdate = true;
    }
  };
}
