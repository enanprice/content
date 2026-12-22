// The eight stretches of the route in 3D. Each zone supplies ground, scenery, light and how he travels; the path,
// the boulder and the physics are the same everywhere. Zones load one ahead, and the ones behind are let go.
import * as T from "./three.js";
import { ASSETS } from "./gl-assets.js";
import { course, verge, wind } from "./gl-world.js";
import { buildJungle } from "./gl-jungle.js";
import { buildRiver } from "./gl-river.js";

/** sun: [direction, colour, strength]; haze: air colour; density: how thick the beams are. speed is m/s. */
const DAY = { sun: [[0.24, 0.64, 0.58], [1, 0.80, 0.55], 17], bounce: [[0.95, 0.86, 0.66], 1.3], haze: [0.22, 0.36, 0.34], density: 0.0042, beams: 30, exposure: 0.92, env: 1.25, sky: "jungle/sky.hdr", skyGain: 0.55, skyBlur: 0.35, dust: [0.93, 0.735, 0.495], clods: 0x4a3423 };
export const LOOKS = {
  jungle: { ...DAY, build: buildJungle, animals: true, leaves: true, speed: 6.8 },
  river: { ...DAY, build: buildRiver, ride: "swim", leaves: true, speed: 2.7, dust: [1.5, 1.65, 1.6], clods: 0xcfdcd6, haze: [0.24, 0.38, 0.38] }
};
export const lookFor = id => LOOKS[id] || LOOKS.jungle;

export function createWorlds(renderer, scene, opts) {
  const built = new Map(), pm = new T.PMREMGenerator(renderer), envs = new Map();
  /** Light from every direction: a sky photo outdoors, a dim warm-over-cool room underground. */
  async function light(L) {
    const k = L.sky || String(L.room); if (envs.has(k)) return envs.get(k);
    let e;
    if (L.sky) { const h = await ASSETS.hdr(L.sky); h.mapping = T.EquirectangularReflectionMapping; e = { env: pm.fromEquirectangular(h).texture, sky: h }; }
    else {
      const room = new T.Scene(), geo = new T.SphereGeometry(10, 24, 16), c = new Float32Array(geo.attributes.position.count * 3), [up, down] = L.room;
      for (let i = 0; i < c.length / 3; i++) { const k = geo.attributes.position.getY(i) / 20 + 0.5; for (let j = 0; j < 3; j++) c[i * 3 + j] = down[j] + (up[j] - down[j]) * k; }
      geo.setAttribute("color", new T.BufferAttribute(c, 3)); room.add(new T.Mesh(geo, new T.MeshBasicMaterial({ vertexColors: true, side: T.BackSide, toneMapped: false })));
      e = { env: pm.fromScene(room, 0.04).texture, sky: new T.Color(...L.haze) };
    }
    envs.set(k, e); return e;
  }
  const key = id => LOOKS[id] ? id : "jungle";
  const load = id => {
    id = key(id);
    if (!built.has(id)) built.set(id, (async () => { const L = LOOKS[id], [e, w] = await Promise.all([light(L), L.build(scene, opts)]); w.root.visible = false; return Object.assign(w, e, { id, look: L, height: w.height || verge }); })());
    built.get(id).catch(() => built.delete(id));   // a dropped download can be tried again
    return built.get(id);
  };
  let now = null;
  return {
    get now() { return now; }, load, is: id => now && now.id === key(id),
    /** Show a zone that has loaded, and let go of any that aren't it or the one before. */
    show(w) {
      const last = now; if (last === w) return; now = w;
      for (const [id, p] of built) p.then(o => { if (now !== o) o.root.visible = false; if (o !== now && o === last) free(id, o); }).catch(() => {});
      w.root.visible = true; course.height = w.height;
    },
    update(dt) { wind.value += dt; }
  };
  /** Give the graphics memory back; the files stay cached, so coming back is quick. */
  function free(id, w) {
    if (opts.phone && id !== "jungle") { built.delete(id); scene.remove(w.root); w.root.traverse(o => { if (o.isInstancedMesh) o.dispose(); }); }
  }
}
