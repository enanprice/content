// The eight stretches of the route in 3D. Each zone supplies ground, scenery, light and how he travels; the path,
// the boulder and the physics are the same everywhere. The next zone is built and warmed up while this one plays, a sliver
// per frame, so stepping into it costs nothing; the one behind is let go.
import * as T from "./three.js";
import { ASSETS, used } from "./gl-assets.js";
import { course, lean, verge, wind } from "./gl-world.js";
import { dress } from "./gl-festive.js";
import { buildJungle } from "./gl-jungle.js";
import { buildRiver } from "./gl-river.js";
import { buildTemple, buildCavern, buildMine } from "./gl-stone.js";
import { buildPlains, buildAirstrip, buildGorge } from "./gl-open.js";

/** sun: [direction, colour, strength]; haze: air colour; density: how thick the beams are. speed is m/s. */
const DAY = { sun: [[0.24, 0.64, 0.58], [1, 0.80, 0.55], 17], bounce: [[0.95, 0.86, 0.66], 1.3], haze: [0.17, 0.27, 0.23], density: 0.003, beams: 30, exposure: 0.92, env: 1.25, sky: "jungle/sky.hdr", skyGain: 0.55, skyBlur: 0.35, dust: [0.93, 0.735, 0.495], clods: 0x4a3423 };
/** Indoors: daylight only where the roof has gone, firelight for the rest. room: [light from above, light from below]. */
const INDOORS = { ...DAY, sky: null, skyGain: 1, skyBlur: 0, bounce: [[1, 0.66, 0.40], 1.3], env: 1, density: 0.012, exposure: 1.12, rim: 0.5 };
export const LOOKS = {
  temple: { ...INDOORS, build: buildTemple, speed: 6.8, sun: [DAY.sun[0], [1, 0.80, 0.54], 17], beams: 46, haze: [0.13, 0.10, 0.07], room: [[0.42, 0.40, 0.38], [0.30, 0.20, 0.13]], dust: [0.7, 0.55, 0.4], clods: 0x5b4a38 },
  cavern: { ...INDOORS, build: buildCavern, speed: 6.8, sun: [DAY.sun[0], [0.78, 0.92, 1], 13], beams: 26, haze: [0.06, 0.10, 0.12], room: [[0.50, 0.66, 0.78], [0.20, 0.21, 0.22]], bounce: [[1, 0.80, 0.60], 1.9], rim: 1, dust: [0.5, 0.55, 0.58], clods: 0x43413e },
  mine: { ...INDOORS, build: buildMine, ride: "cart", speed: 11, sun: [DAY.sun[0], [1, 0.84, 0.62], 20], beams: 20, haze: [0.09, 0.065, 0.045], room: [[0.62, 0.55, 0.50], [0.52, 0.36, 0.22]], dust: [0.6, 0.48, 0.36], clods: 0x3a332c },
  jungle: { ...DAY, back: [0.13, 0.19, 0.08], build: buildJungle, animals: true, leaves: true, speed: 6.8 },
  river: { ...DAY, back: [0.13, 0.19, 0.08], build: buildRiver, ride: "swim", ripple: .16, leaves: true, speed: 2.7, dust: [1.5, 1.65, 1.6], clods: 0xcfdcd6, haze: [0.24, 0.38, 0.38] },
  jeep: { ...DAY, motes: 0, build: buildPlains, ride: "jeep", speed: 14, sky: "open/plains.hdr", sun: [[0.24, 0.42, 0.58], [1, 0.86, 0.66], 15], haze: [0.42, 0.55, 0.75], density: 0.0012, beams: 14, env: 1.1, bounce: [[1, 0.72, 0.5], 3.2], dust: [1.05, 0.62, 0.40], clods: 0x6b3a22 },
  gorge: { ...DAY, motes: 0, build: buildGorge, speed: 6.8, sky: "open/valley.hdr", sun: [[0.24, 0.50, 0.58], [1, 0.86, 0.68], 15], haze: [0.38, 0.50, 0.68], density: 0.0022, beams: 14, env: 0.9, bounce: [[1, 0.8, 0.62], 2.2], dust: [0.9, 0.75, 0.58], clods: 0x6b4c30 },
  airstrip: { ...DAY, motes: 0, build: buildAirstrip, ride: "plane", speed: 15, sky: "open/lake.hdr", sun: [[0.24, 0.30, 0.58], [1, 0.78, 0.52], 15], haze: [0.60, 0.62, 0.62], density: 0.0014, beams: 16, env: 0.9, bounce: [[1, 0.8, 0.6], 3.0], dust: [1.15, 0.88, 0.62], clods: 0x7a5a3c }
};
export const lookFor = id => LOOKS[id] || LOOKS.jungle;

/** The big files of each zone, fetched two zones ahead so a quick player never outruns the download. */
const FILES = { jungle: ["jungle/plants.glb", "jungle/trunks.glb", "jungle/ruins.glb", "jungle/rocks.glb", "jungle/log.glb"], jeep: ["open/open.glb", "open/cliff.glb", "vehicles/jeep.glb"], mine: ["stone/mine.glb", "stone/cave.glb", "vehicles/cart.glb"], airstrip: ["vehicles/plane.glb"] };
/** opts: phone, festive, sun and bounce (the lights), target (a tiny copy of the buffer the scene is drawn into), ride,
    actors() (resolves to who else is lit by the zone), live() (is it on show yet?), stopped() (given up on). */
export function createWorlds(renderer, scene, opts) {
  const built = new Map(), warmed = new Map(), pm = new T.PMREMGenerator(renderer), envs = new Map();
  /** Light from every direction: a sky photo outdoors, a dim warm-over-cool room underground. */
  async function light(L) {
    const k = (L.sky || String(L.room)) + (L.back || ""); if (envs.has(k)) return envs.get(k);
    let e;
    if (L.sky) { const h = await ASSETS.hdr(L.sky); h.mapping = T.EquirectangularReflectionMapping; e = { env: pm.fromEquirectangular(h).texture, sky: L.back ? new T.Color(...L.back) : h }; }
    else {
      const room = new T.Scene(), geo = new T.SphereGeometry(10, 24, 16), c = new Float32Array(geo.attributes.position.count * 3), [up, down] = L.room;
      for (let i = 0; i < c.length / 3; i++) { const k = geo.attributes.position.getY(i) / 20 + 0.5; for (let j = 0; j < 3; j++) c[i * 3 + j] = down[j] + (up[j] - down[j]) * k; }
      geo.setAttribute("color", new T.BufferAttribute(c, 3)); room.add(new T.Mesh(geo, new T.MeshBasicMaterial({ vertexColors: true, side: T.BackSide, toneMapped: false })));
      e = { env: pm.fromScene(room, 0.04).texture, sky: new T.Color(...L.haze).multiplyScalar(.5) };
    }
    envs.set(k, e); return e;
  }
  const key = id => LOOKS[id] ? id : "jungle";
  // ---- the wings: a zone waits here, lit as it will be on stage, until its turn ----
  const wings = new T.Scene(), eye = new T.PerspectiveCamera(), lit = opts.sun.clone(); lit.shadow.mapSize.setScalar(64); wings.add(lit, lit.target, opts.bounce.clone());
  /** After a few milliseconds' work, let a frame through, and any typing with it. */
  let since = 0; const rest = () => { if (opts.stopped()) throw new Error("stopped"); return performance.now() - since > (opts.live() ? 5 : 14) ? new Promise(r => requestAnimationFrame(() => setTimeout(() => { since = performance.now(); r(); }))) : null; };
  const sent = new WeakSet(); let queue = Promise.resolve();
  const small = f => { renderer.setRenderTarget(opts.target); try { f(); } finally { renderer.setRenderTarget(null); } };
  /** Do now, bit by bit, what the graphics card would otherwise do in one long freeze the first time the zone is drawn. */
  async function warm(w) {
    const things = [], actors = [...await opts.actors(), opts.ride.model(w.look.ride)].filter(Boolean), jobs = [];
    w.root.traverse(o => { if (o.isMesh) things.push(o); });
    for (const t of used([w.root, ...actors])) if (t.isTexture && t.image && !sent.has(t)) { sent.add(t); t.addEventListener("dispose", () => sent.delete(t));
      // A phone shows these a few hundred pixels wide: a quarter of the picture, shrunk off the main thread, uploads without a hitch.
      if (lean && t.image.width > 1024 && window.ImageBitmap && t.image instanceof ImageBitmap) { const big = t.image, s = 1024 / big.width; await createImageBitmap(big, { resizeWidth: 1024, resizeHeight: Math.round(big.height * s), resizeQuality: "high" }).then(b => { t.image = b; t.needsUpdate = true; big.close(); }, () => {}); }
      renderer.initTexture(t); await rest(); }
    const light = () => { wings.environment = w.env; wings.environmentIntensity = w.look.env; }, done = new Set(); w.root.visible = true;
    for (const o of [...things, ...actors]) { const k = o.material ? o.material.uuid + o.receiveShadow + Boolean(o.isInstancedMesh) : o.uuid; if (done.has(k)) continue; done.add(k); small(() => { light(); jobs.push(renderer.compileAsync(o, eye, wings)); }); await rest(); }
    await Promise.race([Promise.all(jobs), new Promise(r => setTimeout(r, 8000))]);
    things.forEach(o => { o.visible = false; });
    const draw = o => {   // whatever the camera would skip is drawn too, off to the side
      const c = o.count, was = []; o.traverse(m => { was.push([m, m.visible, m.frustumCulled]); m.visible = true; m.frustumCulled = false; }); if (o.isInstancedMesh) o.count = Math.max(1, c);
      small(() => { light(); renderer.render(wings, eye); }); was.forEach(([m, v, f]) => { m.visible = v; m.frustumCulled = f; }); if (o.isInstancedMesh) o.count = c;
    };
    for (const o of things) { draw(o); await rest(); }
    for (const o of actors) { const home = o.parent; wings.add(o); draw(o); o.removeFromParent(); home && home.add(o); await rest(); }
    things.forEach(o => { o.visible = true; }); w.root.visible = false;
  }
  const load = id => {
    wanted = id = key(id);
    if (!built.has(id)) built.set(id, (async () => { const L = LOOKS[id], [e, w] = await Promise.all([light(L), L.build(wings, opts), opts.ride.load(L.ride)]);
      w.height ||= verge; await rest(); if (opts.festive) dress(id, w); Object.assign(w, e, { id, look: L });
      await (queue = queue.catch(() => {}).then(() => warm(w))); warmed.set(id, w); return w; })());
    built.get(id).catch(() => built.delete(id));   // a dropped download can be tried again
    return built.get(id);
  };
  let now = null, wanted = "";
  return {
    get now() { return now; }, load, /** The zone, if it can be stepped into this instant. */ ready: id => warmed.get(key(id)),
    async fetchAhead(id) { for (const f of FILES[id] || []) await fetch(ASSETS.url(f), { priority: "low" }).then(r => r.blob()).catch(() => {}); }, is: id => now && now.id === key(id),
    /** Show a zone that has loaded, and let go of any but it and the next. */
    show(w) {
      if (now) now.root.visible = false; now = w;
      scene.add(w.root); w.root.visible = true; course.height = w.height;
      setTimeout(() => { for (const o of [...warmed.values()]) if (o !== now && o.id !== wanted) free(o); }, 1500);   // once he's running again
    },
    update(dt) { wind.value += dt; }
  };
  /** Give the memory back: everything the zones still standing don't share. */
  function free(w) {
    built.delete(w.id); warmed.delete(w.id); w.root.removeFromParent();
    const keep = used([...warmed.values()].map(o => o.root));
    for (const x of used([w.root])) if (!keep.has(x)) x.dispose();
    w.root.traverse(o => { if (o.isInstancedMesh) o.dispose(); });
    if (built.size === warmed.size) ASSETS.sweep(keep);   // not while a zone is half built
  }
}
