// Open country: the red road the jeep tears down, and the airstrip by the lake. The horizon is a photograph of the
// real place, turned so its sun is the sun that casts the shadows.
import * as T from "./three.js";
import { ASSETS } from "./gl-assets.js";
import { mulberry32 } from "../shared/rng.js";
import { LEN, TAU, pathX, half, ss, wob, ground, foliage, scatter, mat, piece, kit, tiles } from "./gl-world.js";

const flatland = (x, z) => { const d = Math.abs(x - pathX(z)), h = half(z); return ss(h - .3, h + 1.4, d) * (.10 + .09 * wob(x, z)) + ss(6, 40, d) * (x > 0 ? .5 + wob(x * .12, z) * .7 : 0) - .05 * Math.exp(-Math.pow((d - .62) / .2, 2)) + .015 * wob(x * 2.3, z); };

/** The photographed horizon: a piece of sphere across the path that travels with the camera. */
export async function horizon(root, file, gain, lift = 8) {
  const map = await ASSETS.tex(file, { srgb: true, repeat: false }), D = Math.PI / 180;
  const geo = new T.SphereGeometry(140, 60, 24, Math.PI - 85 * D, 170 * D, 40 * D, 62 * D), uv = geo.attributes.uv;
  for (let i = 0; i < uv.count; i++) uv.setX(i, 1 - uv.getX(i));
  const m = new T.Mesh(geo, new T.MeshBasicMaterial({ map, side: T.BackSide })); m.material.color.setScalar(gain);
  m.frustumCulled = false; const g = new T.Group(); m.position.y = lift; g.add(m); root.add(g); return g;
}

/** A tussock of dry grass: real blades, bleached at the tips. */
function tussock(rnd, blades = 34, h = .55, tip = [.56, .41, .19], base = [.20, .14, .06]) {
  const p = [], c = [], n = [];
  for (let b = 0; b < blades; b++) {
    const a = rnd() * TAU, r = rnd() * .11, H = h * (.55 + rnd() * .6), lean = .12 + rnd() * .42, w = .006 + rnd() * .006, dx = Math.cos(a), dz = Math.sin(a), tone = .75 + rnd() * .5;
    const at = k => [dx * (r + lean * H * k * k), H * k * (1 - .18 * k * k), dz * (r + lean * H * k * k)];
    for (let s = 0; s < 3; s++) {
      const k0 = s / 3, k1 = (s + 1) / 3, A = at(k0), B = at(k1), w0 = w * (1 - k0 * .8), w1 = w * (1 - k1 * .95);
      const q = [[A, -w0, k0], [A, w0, k0], [B, w1, k1], [A, -w0, k0], [B, w1, k1], [B, -w1, k1]];
      for (const [P, o, k] of q) { p.push(P[0] - dz * o, P[1], P[2] + dx * o); n.push(dx * .35, .9, dz * .35); for (let i = 0; i < 3; i++) c.push((base[i] + (tip[i] - base[i]) * k) * tone); }
    }
  }
  const g = new T.BufferGeometry(); g.setAttribute("position", new T.Float32BufferAttribute(p, 3)); g.setAttribute("normal", new T.Float32BufferAttribute(n, 3)); g.setAttribute("color", new T.Float32BufferAttribute(c, 3));
  return { scene: new T.Mesh(g, foliage(new T.MeshStandardMaterial({ vertexColors: true, roughness: .8 }), { sway: 1.6, height: h, glow: .12 })) };
}

async function country(scene, { phone }, { seed, names, sky, gain, lift, edge, grass, rocks: nr, rear }) {
  const rnd = mulberry32(seed), tile = tiles(scene), { G } = tile, R = (a, b) => a + rnd() * (b - a);
  let [far, [rocks], [trees]] = await Promise.all([horizon(tile.root, sky, gain, lift), kit("jungle", ["rocks"]), kit("open", ["plants"]), ground(G, { dir: "open/ground/", names, height: flatland, edge, reach: 95, flat: 2.6 })]);
  const lots = [[], [], []], dens = phone ? .5 : 1;
  for (let i = 0; i < grass * dens; i++) {
    const z = R(0, LEN), sd = rnd() < .84 ? 1 : -1, d = edge + (sd > 0 ? Math.pow(rnd(), 2) * 30 : rnd() * 1.6), x = pathX(z) + sd * (half(z) + d); if (wob(x * .8, z) < -.35) continue;
    lots[i % 3].push(mat(x, flatland(x, z) - .02, z, rnd() * TAU, (sd > 0 ? R(.7, 1.5) * (1 + d * .03) : R(.35, .6))));
  }
  lots.forEach((m, i) => scatter(G, tussock(rnd, [34, 26, 44][i], [.55, .42, .7][i]), m, { cast: i === 2 }));
  // The same scanned rocks, sun-baked: the moss goes brown.
  if (rocks) { rocks = { scene: rocks.scene.clone(true) }; rocks.scene.traverse(o => { if (o.isMesh) { o.material = o.material.clone(); o.material.color.setRGB(1.25, .78, .55); } }); }
  const stones = {};
  for (let i = 0; i < nr; i++) { const z = R(0, LEN), s = Math.pow(rnd(), 3) * 1.3 + .12, x = pathX(z) + half(z) + edge + Math.pow(rnd(), 1.5) * 26 + s * .6; (stones["rock_" + "abc"[i % 3]] ||= []).push(mat(x, flatland(x, z) - .12 * s, z, rnd() * TAU, s, R(-.2, .2))); }
  for (let i = 0; i < 70; i++) { const z = R(0, LEN), x = pathX(z) + R(-1, 1) * half(z), s = R(.02, .07); (stones["rock_" + "abc"[i % 3]] ||= []).push(mat(x, flatland(x, z), z, rnd() * TAU, s)); }
  for (const [n, m] of Object.entries(stones)) { const p = piece(rocks, n); p && scatter(G, p, m); }
  return { tile: { ...tile, far, height: flatland,
    /** The trail his back wheels throw up. */
    update(dt, st, { dust, chips }) {
      if (st.v < 4) return;
      for (let i = 0; i < 3; i++) if (Math.random() < dt * 26) dust.puff(pathX(st.z - rear) + (Math.random() < .5 ? -.6 : .6) + (Math.random() - .5) * .3, .15, st.z - rear - Math.random() * .4, .7 + Math.random() * .5, 1.5);
      if (Math.random() < dt * 24) chips.throwUp(pathX(st.z - rear) + (Math.random() < .5 ? -.6 : .6), .05, st.z - rear, 3, .5);
    } }, G, rnd, R, trees };
}

export const buildPlains = async (scene, o) => (await country(scene, o, { seed: 1012, names: ["red", "dry"], sky: "open/plains.webp", gain: 1.5, lift: 15, edge: 0, grass: 1500, rocks: 60, rear: .8 })).tile;
export const buildAirstrip = async (scene, o) => (await country(scene, o, { seed: 1820, names: ["sand", "dry"], sky: "open/lake.webp", gain: 1.4, edge: 2.2, grass: 1300, rocks: 22, rear: -1.6 })).tile;
