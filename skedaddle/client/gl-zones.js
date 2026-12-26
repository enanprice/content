// The eight galleries of the museum in 3D. Each supplies ground, scenery, light and how he travels; the path,
// the boulder and the physics are the same everywhere. The next zone is built and warmed up while this one plays, a sliver
// per frame, so stepping into it costs nothing; the one behind is let go.
import * as T from "./three.js";
import { ASSETS, used } from "./gl-assets.js";
import { course, lean, verge, wind } from "./gl-world.js";
import { dress } from "./gl-festive.js";
import { buildDino, buildEgypt, buildStatues, buildAquarium, buildSpace, buildArmoury, buildStores, buildRoof } from "./gl-museum.js";

/** sun: [direction, colour, strength]; haze: air colour; density: how thick the beams are. speed is m/s. */
/** The museum at night: moonlight through the skylights, lamps for the rest. room: [light from above, light from below]. */
const NIGHT = { sun: [[0.24, 0.64, 0.58], [0.60, 0.78, 1], 15], bounce: [[1, 0.78, 0.55], 1.7], haze: [0.026, 0.034, 0.05], density: 0.0062, beams: 27, exposure: 1.22, env: .86, sky: null, skyGain: 1, skyBlur: 0, rim: 0.7, motes: 0.6, dust: [0.55, 0.55, 0.56], clods: 0x8d8a84, room: [[0.40, 0.44, 0.54], [0.34, 0.27, 0.21]] };
export const LOOKS = {
  dino: { ...NIGHT, build: buildDino, speed: 6.8, clods: 0x9a7a5c },
  egypt: { ...NIGHT, build: buildEgypt, speed: 6.8, sun: [NIGHT.sun[0], [0.62, 0.78, 1], 12], haze: [0.04, 0.028, 0.02], room: [[0.40, 0.38, 0.40], [0.36, 0.24, 0.14]], clods: 0x7a5c40 },
  statues: { ...NIGHT, build: buildStatues, speed: 6.8, sun: [NIGHT.sun[0], [0.62, 0.80, 1], 14], haze: [0.03, 0.04, 0.058], room: [[0.46, 0.54, 0.64], [0.34, 0.33, 0.32]], clods: 0xb9b2a4 },
  aquarium: { ...NIGHT, build: buildAquarium, ride: "swim", speed: 2.7, sun: [[0.20, 0.86, 0.36], [0.62, 1, 0.94], 9], bounce: [[0.55, 0.95, 0.90], 2.6], haze: [0.003, 0.034, 0.055], density: 0.0105, beams: 3.5, exposure: 1.06, room: [[0.16, 0.50, 0.60], [0.05, 0.16, 0.18]], rim: 2.4, motes: 1.4, dust: [0.42, 0.55, 0.50], clods: 0x9a8a66, water: true },
  space: { ...NIGHT, build: buildSpace, ride: "buggy", speed: 12, sun: [[0.24, 0.50, 0.58], [1, 0.97, 0.90], 13], bounce: [[0.62, 0.74, 1], 2.0], haze: [0.03, 0.035, 0.05], density: 0.0016, beams: 6, exposure: 1.05, room: [[0.16, 0.18, 0.24], [0.26, 0.25, 0.24]], rim: 1, motes: 0, dust: [0.62, 0.60, 0.57], clods: 0x6c6963 },
  armoury: { ...NIGHT, build: buildArmoury, speed: 6.8, sun: [NIGHT.sun[0], [0.62, 0.78, 1], 13], haze: [0.04, 0.028, 0.022], room: [[0.56, 0.48, 0.44], [0.44, 0.28, 0.18]], rim: 1.8, clods: 0x6a4426 },
  stores: { ...NIGHT, build: buildStores, ride: "trolley", speed: 10, sun: [NIGHT.sun[0], [0.70, 0.84, 1], 12], haze: [0.036, 0.032, 0.025], room: [[0.50, 0.49, 0.44], [0.34, 0.29, 0.24]], rim: 1.5, bounce: [[1, 0.94, 0.82], 1.9], clods: 0x77756f },
  roof: { ...NIGHT, build: buildRoof, ride: "flyer", speed: 12.5, sky: "museum/dawn.hdr", skyBlur: 0.3, sun: [[0.24, 0.24, 0.58], [1, 0.66, 0.40], 12], haze: [0.70, 0.46, 0.34], density: 0.0010, beams: 7, exposure: .96, env: 0.85, rim: 1.3, bounce: [[1, 0.86, 0.76], 2.6], motes: 0, dust: [0.95, 0.78, 0.62], clods: 0x5a5650 }
};
export const lookFor = id => LOOKS[id] || LOOKS.dino;

/** The big files of each zone, fetched two zones ahead so a quick player never outruns the download. */
const FILES = Object.fromEntries(Object.entries({ egypt: ["egypt"], statues: ["statues"], aquarium: ["sea"], space: ["space", "buggy"], armoury: ["armoury"], stores: ["stores", "trolley"], roof: ["rooftop", "flyer"] }).map(([k, l]) => [k, l.map(n => `${/buggy|trolley|flyer/.test(n) ? "vehicles" : "museum"}/${n}.glb`)]));
/** opts: phone, festive, sun and bounce (the lights), target (a tiny copy of the buffer the scene is drawn into), ride,
    actors() (resolves to who else is lit by the zone), live() (is it on show yet?), stopped() (given up on). */
export function createWorlds(renderer, scene, opts) {
  const built = new Map(), warmed = new Map(), pm = new T.PMREMGenerator(renderer), envs = new Map();
  /** Light from every direction: a sky photo outdoors, a dim warm-over-cool room . */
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
  const key = id => LOOKS[id] ? id : "dino";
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
