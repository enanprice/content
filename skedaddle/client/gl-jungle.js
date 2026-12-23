// The jungle: rainforest path with what's left of a temple beside it. Every piece is a photo scan (assets3d/CREDITS.md).
import * as T from "./three.js";
import { mulberry32 } from "../shared/rng.js";
import { LEN, TAU, pathX, half, verge, ground, pebbles, canopyShade, forestWall, scatter, mat, piece, kit, tiles } from "./gl-world.js";

/** What's left of a temple beside the path: columns, a broken arch, a carved face, steps, all half swallowed. */
function ruin(G, rnd, ruins) {
  if (!ruins) return;
  const by = {}, H = Math.PI / 2, put = (n, z, d, ry, s = 1, tilt = 0, sink = .12) => { const x = pathX(z) + half(z) + d; (by[n] ||= []).push(mat(x, verge(x, z) - sink, z, ry, s, tilt)); };
  put("column_a", 9, 1.5, .4); put("column_b", 12.4, 1.7, 1.2); put("wall_a", 15.5, 2.6, -H, 1.05); put("arch_a", 21, 2.8, -H + .06, 1.05); put("face_a", 27, 2.5, -H, 1.15, .05, .3); put("column_a", 24, 1.3, 2.2, .92, .1); put("stairs_a", 33, 3.2, -H); put("column_b", 30.4, 1.4, .3); put("wall_a", 38, 4.4, -H + .15, 1.1); put("column_a", 48, 2.2, 1, 1.05, -.12);
  for (let i = 0; i < 11; i++) put("block_a", 7 + rnd() * 34, .5 + rnd() * 3, rnd() * TAU, .5 + rnd() * .6, rnd() * .5 - .25, .1);
  for (let i = 0; i < 9; i++) { const z = 10 + rnd() * 26, x = pathX(z) + (rnd() - .5) * 3.6; (by.paving_a ||= []).push(mat(x, verge(x, z) - .14, z, rnd() * TAU, .6 + rnd() * .4)); }
  for (const [n, m] of Object.entries(by)) { const p = piece(ruins, n); p && scatter(G, p, m); }
}

/** Lay out the tile. The camera is on the -x side, so tall things stand on the far (+x) side only. */
/** `bank` pushes the far side back (for a river); then nothing grows on the near side either. */
export function plant(G, rnd, { plants, trunks, rocks, log }, phone, { heightAt = verge, bank = 0 } = {}) {
  if (!plants) return;
  const lots = {}, dens = phone ? .6 : 1;
  const near = (x, z) => bank && x < pathX(z);
  const put = (n, x, z, s, tilt = 0, dy = 0) => near(x, z) || (lots[n] ||= []).push(mat(x, heightAt(x, z) + dy, z, rnd() * TAU, s, tilt));
  const pick = a => a[Math.floor(rnd() * a.length)], R = (a, b) => a + rnd() * (b - a);
  const edge = (z, side, d) => pathX(z) + side * (half(z) + d + bank);
  for (let i = 0; i < 520 * dens; i++) { const z = R(0, LEN), sd = rnd() < .62 ? 1 : -1; put(sd < 0 ? "groundleaf_a" : pick(["grass_a", "groundleaf_a", "groundleaf_a", "fern_b"]), edge(z, sd, Math.pow(rnd(), 1.7) * (sd > 0 ? 7 : 2.5) + (sd > 0 ? -.35 : .3)), z, R(.6, 1.15), R(-.15, .15), -.02); }
  for (let i = 0; i < 210 * dens; i++) { const z = R(0, LEN); put(pick(["fern_a", "fern_b", "calathea_a", "birdsnest_a", "shrub_a", "shrub_b"]), edge(z, 1, .7 + Math.pow(rnd(), 1.3) * 11), z, R(.8, 1.5), R(-.1, .1), -.04); }
  for (let i = 0; i < 40 * dens; i++) { const z = R(0, LEN); put(pick(["fern_a", "fern_b", "calathea_a"]), edge(z, -1, 1.1 + rnd() * 1.4), z, R(.4, .6), 0, -.05); }  // low plants between lens and path
  for (let i = 0; i < 80 * dens; i++) { const z = R(0, LEN); put(pick(["bigleaf_a", "bigleaf_b", "pachira_a", "palm_a", "shrub_b"]), edge(z, 1, 2.6 + rnd() * 13), z, R(.9, 1.6), R(-.08, .08), -.05); }
  // Trees: big ones spaced out near the path, thinner ones filling the depth.
  const T3 = {}; const tree = (n, x, z, s) => near(x, z) || (T3[n] ||= []).push(mat(x, heightAt(x, z) - .25, z, rnd() * TAU, s, R(-.07, .07)));
  for (let i = 0; i < 9; i++) { const z = (i + R(-.3, 1.2)) * LEN / 9; tree(i % 2 ? "trunk_a" : "trunk_b", edge(z, 1, R(2.6, 6)), z, R(.8, 1.15)); }
  for (let i = 0; i < 40; i++) { const z = R(0, LEN); tree(pick(["trunk_c", "trunk_c", "trunk_a", "trunk_b"]), edge(z, 1, 7 + Math.sqrt(rnd()) * 17), z, R(.55, 1.6)); }
  for (let i = 0; i < 16; i++) { const z = R(0, LEN); tree("trunk_c", edge(z, -1, R(9, 18)), z, R(.9, 1.3)); }
  for (let i = 0; i < 120 * dens; i++) { const z = R(0, LEN), x = pathX(z) + bank * .6 + R(4, 24); (lots[pick(["canopy_a", "canopy_b", "canopy_c", "palmcrown_a"])] ||= []).push(mat(x, Math.max(R(4.6, 11), 9.5 - (x - pathX(z)) * .45), z, rnd() * TAU, R(1, 1.9), R(-.3, .3))); }
  for (let i = 0; i < 12; i++) { const z = R(0, LEN), x = pathX(z) + R(5, 15); (lots[pick(["vine_a", "vine_curtain_a"])] ||= []).push(mat(x, R(5, 9), z, rnd() * TAU, R(.9, 1.4))); }
  for (let i = 0; i < 6; i++) { const z = (i + R(0, .8)) * LEN / 6, x = pathX(z) + bank + R(4, 12); (T3.liana_a ||= []).push(mat(x, R(6.6, 8.4), z, R(-.6, .6) + Math.PI / 2, R(1.4, 1.9))); }
  const stones = {};
  for (let i = 0; i < 46; i++) { const z = R(0, LEN), s = R(.35, 1.25), sd = i % 5 || bank ? 1 : -1; (stones[pick(["rock_a", "rock_b", "rock_c"])] ||= []).push(((x) => mat(x, heightAt(x, z) - .1 * s, z, rnd() * TAU, sd > 0 ? s : s * .45, R(-.15, .15)))(edge(z, sd, R(.6, sd > 0 ? 9 : 2)))); }
  if (!bank) for (let i = 0; i < 60; i++) { const z = R(0, LEN), s = R(.05, .16), x = pathX(z) + R(-1, 1) * half(z); (stones[pick(["rock_a", "rock_b", "rock_c"])] ||= []).push(mat(x, heightAt(x, z) - .02, z, rnd() * TAU, s)); }   // pebbles on the path
  for (const [n, m] of Object.entries(stones)) { const p = piece(rocks, n); p && scatter(G, p, m); }
  if (log) scatter(G, log, [0, 1, 2].map(i => { const z = (i + R(.2, .8)) * LEN / 3, x = edge(z, 1, R(1.6, 5)); return mat(x, heightAt(x, z) - .08, z, R(.6, 2.4), R(.9, 1.4), R(-.08, .08)); }));   // others lie where they fell
  const low = /grass|groundleaf/;   // overhead leaves don't cast: canopyShade() lays down the dapple instead
  for (const [n, m] of Object.entries(lots)) { const p = piece(plants, n); p && scatter(G, p, m, { leafy: { all: true, sway: /canopy|vine/.test(n) ? .6 : 1, height: 1, glow: .8 }, cast: !low.test(n) && !/canopy|vine|crown/.test(n) }); }
  for (const [n, m] of Object.entries(T3)) { const p = piece(trunks, n); p && scatter(G, p, m); }
}

export async function buildJungle(scene, { phone }) {
  const rnd = mulberry32(20261222), tile = tiles(scene), { G } = tile;
  await ground(G); canopyShade(G, rnd); pebbles(G, rnd, { colour: 0x4a4032, count: 500 });
  const [plants, trunks, ruins, rocks, logG] = await kit("jungle", ["plants", "trunks", "ruins", "rocks", "log"]);
  plant(G, rnd, { plants, trunks, rocks, log: logG }, phone);
  ruin(G, rnd, ruins);
  return { ...tile, far: await forestWall(tile.root), log: logG && (() => { const g = new T.Group(); g.add(logG.scene.clone(true)); g.scale.setScalar(1.05); g.traverse(o => { if (o.isMesh) o.castShadow = o.receiveShadow = true; }); return g; }) };
}
