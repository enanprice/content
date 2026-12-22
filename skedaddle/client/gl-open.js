// Open country: the red road the jeep tears down, and the airstrip by the lake. The horizon is a photograph of the
// real place, turned so its sun is the sun that casts the shadows.
import * as T from "./three.js";
import { ASSETS } from "./gl-assets.js";
import { mulberry32 } from "../shared/rng.js";
import { LEN, TAU, pathX, half, ss, wob, ground, pebbles, foliage, scatter, mat, piece, kit, tiles } from "./gl-world.js";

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

async function country(scene, { phone }, { seed, names, sky, gain, lift, edge, grass, rocks: nr, rear, scenery = [], sets = [] }) {
  const rnd = mulberry32(seed), tile = tiles(scene), { G } = tile, R = (a, b) => a + rnd() * (b - a);
  let [far, [rocks], [open, cliff]] = await Promise.all([horizon(tile.root, sky, gain, lift), kit("jungle", ["rocks"]), kit("open", ["open", "cliff"]), ground(G, { dir: "open/ground/", names, height: flatland, edge, reach: 95, flat: 2.6 })]);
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
  pebbles(G, rnd, { colour: 0x6e4e36, count: 900, height: flatland });
  const by = {}, put = (n, x, z, s = 1, ry = rnd() * TAU, dy = -.05) => (by[n] ||= []).push(mat(x, flatland(x, z) + dy, z, ry, s)), out = (z, d) => pathX(z) + half(z) + edge + d;
  for (const [n, count, from, to, a, b] of scenery) for (let i = 0; i < count; i++) { const z = (i + rnd()) * LEN / count; put(n, out(z, from + Math.pow(rnd(), 1.4) * (to - from)), z, R(a, b)); }
  for (const [n, z, d, s, ry] of sets) put(n, out(z, d), z, s, ry, 0);
  for (const [n, m] of Object.entries(by)) { const p = piece(open, n) || piece(cliff, n); p && scatter(G, p, m, /acacia|scrub|thorn|grass/.test(n) ? { leafy: { sway: .5, height: 3, glow: .3 } } : {}); }
  return { tile: { ...tile, far, height: flatland,
    /** The trail his back wheels throw up. */
    update(dt, st, { dust, chips }) {
      if (st.v < 4) return;
      for (let i = 0; i < 3; i++) if (Math.random() < dt * 26) dust.puff(pathX(st.z - rear) + (Math.random() < .5 ? -.6 : .6) + (Math.random() - .5) * .3, .15, st.z - rear - Math.random() * .4, .7 + Math.random() * .5, 1.5);
      if (Math.random() < dt * 24) chips.throwUp(pathX(st.z - rear) + (Math.random() < .5 ? -.6 : .6), .05, st.z - rear, 3, .5);
    } } };
}

export const buildPlains = async (scene, o) => (await country(scene, o, { seed: 1012, names: ["red", "dry"], sky: "open/plains.webp", gain: 1.5, lift: 15, edge: 0, grass: 1500, rocks: 40, rear: .8,
  scenery: [["acacia_a", 7, 5, 40, .9, 1.4], ["acacia_b", 8, 4, 46, .8, 1.5], ["scrub_a", 26, .8, 30, .6, 1.2], ["scrub_b", 26, .6, 34, .6, 1.3], ["thorn_a", 26, .3, 12, .6, 1.3], ["termite_a", 5, 2.5, 18, .6, 1.2], ["rock_dry_a", 7, 2, 24, .5, 1.6], ["rock_dry_b", 9, .8, 14, .4, 1.2]] })).tile;
export const buildAirstrip = async (scene, o) => (await country(scene, o, { seed: 1820, names: ["sand", "dry"], sky: "open/lake.webp", gain: 1.4, edge: 2.2, grass: 1300, rocks: 12, rear: -1.6,
  scenery: [["acacia_b", 4, 14, 50, .8, 1.4], ["scrub_b", 14, 5, 36, .5, 1.1], ["thorn_a", 14, 3, 20, .5, 1.1], ["rock_dry_b", 5, 4, 20, .4, 1]],
  sets: [["hut_a", 14, 9, 1, -Math.PI / 2 + .2], ["windsock_a", 24, 6, 1, 0], ["fuel_drum_a", 18.2, 5, 1, 0], ["fuel_drum_a", 19, 5.3, 1, 2], ["fuel_drum_a", 18.5, 5.9, 1, 4], ["crate_a", 20.4, 5.2, 1.3, .4], ["crate_a", 20.5, 5.9, 1.3, 1.2], ["jerrycan_a", 19.8, 4.7, 1, .5]] })).tile;

/** Take the near handrail off the bridge, so no rope crosses him while you're reading a question. */
function nearRopes(o) {
  o.updateMatrixWorld(true); const v = new T.Vector3();
  o.traverse(m => {
    if (!m.isMesh) return;
    const g = m.geometry = m.geometry.clone(), p = g.attributes.position, ix = g.index, keep = [], near = i => { v.fromBufferAttribute(p, i).applyMatrix4(m.matrixWorld); return v.x < -.4 && v.y > .1; };
    for (let i = 0; i < ix.count; i += 3) { const t = [ix.getX(i), ix.getX(i + 1), ix.getX(i + 2)]; if (!t.some(near)) keep.push(...t); }
    g.setIndex(keep);
  });
}

/** The gorge: a rope bridge strung over a long drop, a wall of cliff beyond it and the mountains behind that. */
export async function buildGorge(scene, { phone }) {
  const rnd = mulberry32(1314), tile = tiles(scene), { G } = tile, R = (a, b) => a + rnd() * (b - a), by = {}, RIM = 1.2;
  const put = (n, x, y, z, s, ry, tilt = 0) => (by[n] ||= []).push(mat(x, y, z, ry, s, tilt));
  const [far, [open, cliff], albedo, normal] = await Promise.all([horizon(tile.root, "open/valley.webp", 1.4, 10), kit("open", ["open", "cliff"]), ASSETS.tex("open/ground/dry_albedo.webp", { srgb: true }), ASSETS.tex("open/ground/dry_normal.webp")]);
  for (let i = 0; i < 4; i++) for (let r = 0; r < 3; r++) put("cliff_a", 21 + r * -.8 + R(-.6, .6), RIM - 13.8 - r * 13, (i + .5) * 14 + (r % 2) * 7 % 56, 1.78, -Math.PI / 2 + R(-.08, .08));
  for (let i = 0; i < 3; i++) put("cliff_a", 52 + R(-4, 6), RIM - 7, (i + R(.2, .8)) * LEN / 3, R(1.5, 2.1), -Math.PI / 2 + R(-.4, .4));
  const top = new T.PlaneGeometry(70, LEN, 40, 40).rotateX(-Math.PI / 2).translate(55.5, 0, LEN / 2), p = top.attributes.position, uv = top.attributes.uv;
  const rise = (x, z) => RIM + .3 * wob(x * .5, z) + ss(18, 45, x) * 2.5;
  for (let i = 0; i < p.count; i++) { p.setY(i, rise(p.getX(i), p.getZ(i))); uv.setXY(i, p.getX(i) / 4, p.getZ(i) / 4); } top.computeVertexNormals();
  scatter(G, { scene: new T.Mesh(top, new T.MeshStandardMaterial({ map: albedo, normalMap: normal, roughness: .95 })) }, [new T.Matrix4()]);
  for (const [n, c, a, b] of [["acacia_a", 4, 1, 1.5], ["acacia_b", 6, .9, 1.5], ["scrub_a", 22, .7, 1.4], ["scrub_b", 22, .7, 1.4], ["dry_grass_a", phone ? 40 : 90, .8, 1.6], ["dry_grass_b", phone ? 40 : 90, .8, 1.6], ["rock_dry_a", 8, .5, 1.4]])
    for (let i = 0; i < c; i++) { const z = R(0, LEN), x = 21.6 + Math.pow(rnd(), 1.8) * 30; put(n, x, rise(x, z) - .1, z, R(a, b), rnd() * TAU); }
  // The deck is wide enough for the boulder, which is the bad news.
  const deck = piece(open, "bridge_section_a"), N = 14, wide = new T.Matrix4().makeScale(1.75, 1, 1.02);
  if (deck) nearRopes(deck.scene);
  if (deck) scatter(G, deck, Array.from({ length: N }, (_, i) => { const z = (i + .5) * LEN / N; return mat(pathX(z), 0, z, Math.atan2(pathX(z + 2) - pathX(z - 2), 4), 1).multiply(wide); }));
  for (const [n, m] of Object.entries(by)) { const q = piece(open, n) || piece(cliff, n); q && scatter(G, q, m, /acacia|scrub|grass/.test(n) ? { leafy: { sway: .5, height: 3, glow: .3 } } : {}); }
  return { ...tile, far, height: () => -40 };
}
