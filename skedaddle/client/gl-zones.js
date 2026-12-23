// The eight stretches of the route in 3D. Each zone supplies ground, scenery, light and how he travels; the path,
// the boulder and the physics are the same everywhere. Zones load one ahead, and the ones behind are let go.
import * as T from "./three.js";
import { ASSETS } from "./gl-assets.js";
import { course, verge, wind } from "./gl-world.js";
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

export function createWorlds(renderer, scene, opts) {
  const built = new Map(), pm = new T.PMREMGenerator(renderer), envs = new Map();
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
  const load = id => {
    id = key(id);
    if (!built.has(id)) built.set(id, (async () => { const L = LOOKS[id], [e, w] = await Promise.all([light(L), L.build(scene, opts)]); w.height ||= verge; if (opts.festive) dress(id, w); return Object.assign(w, e, { id, look: L }); })());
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
