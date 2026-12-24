// Underground: the temple hall, the caves and the mine. One long room along the path: a wall on the far side, a roof
// with holes the sun falls through, and fires that light him as he passes. The near side is open, for the camera.
import * as T from "./three.js";
import { mulberry32 } from "../shared/rng.js";
import { LEN, TAU, pathX, wob, wind, ground, pebbles, touch, scatter, mat, piece, kit, tiles } from "./gl-world.js";

const H = Math.PI / 2, turn = z => Math.atan2(pathX(z + .5) - pathX(z - .5), 1);
const floor = (x, z) => .02 * wob(x * 2.1, z);

/** A roof of rock that has fallen in every so often; `holes` of them to a tile, each placed so its sunbeam lands on the path. */
function roof(tile, y, holes, size, material) {
  const p = [], uv = [], nx = 60, nz = 112, S = .5, X = i => -13 + i * S, up = (x, z) => y + wob(x * 1.7, z) * .35;
  const open = (x, z) => { for (let h = -1; h <= holes; h++) { const c = (h + .5) * LEN / holes, dx = (x - pathX(c) - y * .375 + .5) / size, dz = (z - c - y * .4) / (size * 1.25); if (dx * dx + dz * dz < .8 + .5 * wob(x * 3, z * 2)) return true; } return false; };
  for (let i = 0; i < nx; i++) for (let k = 0; k < nz; k++) {
    if (open(X(i + .5), (k + .5) * S)) continue;
    for (const [a, b] of [[0, 0], [1, 0], [1, 1], [0, 0], [1, 1], [0, 1]]) { const x = X(i + a), z = (k + b) * S; p.push(x, up(x, z), z); uv.push(x / 3, z / 3); }
  }
  const g = new T.BufferGeometry(); g.setAttribute("position", new T.Float32BufferAttribute(p, 3)); g.setAttribute("uv", new T.Float32BufferAttribute(uv, 2)); g.computeVertexNormals();
  scatter(tile.G, { scene: new T.Mesh(g, material) }, [new T.Matrix4()]);
  const back = new T.Mesh(new T.PlaneGeometry(LEN, y + 3, 28, 6).rotateY(-H).translate(11, (y + 3) / 2 - .3, LEN / 2), material);   // solid rock behind every gap
  scatter(tile.G, { scene: back }, [new T.Matrix4()], { cast: false });
  const sky = new T.Mesh(new T.PlaneGeometry(30, LEN).rotateX(H).translate(2, y + 2, LEN / 2), new T.MeshBasicMaterial({ color: new T.Color(2.2, 2.3, 2.4) }));   // daylight, seen up through the gaps
  scatter(tile.G, { scene: sky }, [new T.Matrix4()], { cast: false, receive: false });
}

/** Fires at the given spots, and three real lights that jump to whichever fires are nearest him. */
function fires(tile, spots, { size = 1, colour = 0xffa868, power = 40 } = {}) {
  const geo = new T.PlaneGeometry(.62 * size, 1.15 * size).translate(0, .45 * size, 0);
  const m = new T.ShaderMaterial({ transparent: true, depthWrite: false, blending: T.AdditiveBlending, uniforms: { t: wind },
    vertexShader: `varying vec2 q; varying float s; void main(){ q = uv; vec4 c = modelMatrix * instanceMatrix * vec4(0., 0., 0., 1.); s = c.z; vec4 v = viewMatrix * c; v.xy += position.xy; gl_Position = projectionMatrix * v; }`,
    fragmentShader: `uniform float t; varying vec2 q; varying float s; float h(vec2 p){ p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
      float n(vec2 p){ vec2 i = floor(p), f = fract(p); f = f*f*(3.-2.*f); return mix(mix(h(i), h(i+vec2(1,0)), f.x), mix(h(i+vec2(0,1)), h(i+vec2(1,1)), f.x), f.y); }
      void main(){ vec2 p = q; float w = n(vec2(p.x * 4. + s, p.y * 3. - t * 3.2)) * .6 + n(vec2(p.x * 9. - s, p.y * 7. - t * 5.)) * .4; float x = abs(p.x - .5 + (w - .5) * .34 * p.y) * 2.; float body = smoothstep(.72 * (1. - p.y) * smoothstep(0., .14, p.y) + .02, 0., x) * smoothstep(1., .25, p.y + (1. - w) * .55);
        gl_FragColor = vec4(mix(vec3(1.4, .22, .02), vec3(5., 2.7, .9), smoothstep(.15, .8, body)) * body * 1.7, body); }` });
  tile.G.forEach(g => { const f = new T.InstancedMesh(geo, m, spots.length); spots.forEach(([x, y, z], i) => f.setMatrixAt(i, new T.Matrix4().makeTranslation(x, y, z))); f.frustumCulled = false; g.add(f); });
  const lamps = [0, 1, 2].map(() => { const l = new T.PointLight(colour, power, 13, 2); tile.root.add(l); return l; });
  return z => {
    const near = []; for (let k = -1; k < 2; k++) for (const [x, y, sz] of spots) { const w = sz + (Math.floor(z / LEN) + k) * LEN; near.push([Math.abs(w - z - 1), x, y, w]); }
    near.sort((a, b) => a[0] - b[0]); touch.lamp.value.set(near[0][1], near[0][2], near[0][3], .75 * Math.max(0, 1 - near[0][0] / 9));
    lamps.forEach((l, i) => { const [, x, y, w] = near[i]; l.position.set(x - .25 - .5 * (size < 1 ? 1 : 0), y + .55 * size, w); l.intensity = power * (.86 + .14 * Math.sin(wind.value * 11 + w) * Math.sin(wind.value * 17.3 + w * 2)); });
  };
}

async function hall(scene, { seed, floorTex, wet = 1, shine = 1, kits = ["cave", "mine"] }) {
  const rnd = mulberry32(seed), tile = tiles(scene), { G } = tile, lots = {}; G.roofed = true;   // here the walls and roof are what keep the sun out
  const [all] = await Promise.all([kit("stone", kits), ground(G, { dir: "stone/ground/", names: [floorTex, floorTex], heights: false, height: floor, wet, shine, scale: 3.2 })]);
  const find = n => all.map(k => piece(k, n)).find(Boolean);
  /** d: metres to the far side of the path. */
  const put = (n, z, d, { y = 0, ry = -H, s = 1, tilt = 0, sy = s } = {}) => (lots[n] ||= []).push(mat(pathX(z) + d, y, z, ry + turn(z), s, tilt, sy));
  pebbles(G, rnd, { colour: 0x7a7064, height: floor });
  return { rnd, tile, G, find, put, R: (a, b) => a + rnd() * (b - a), done() { for (const [n, m] of Object.entries(lots)) { const p = find(n); p && scatter(G, p, m); } } };
}
const stoneOf = (h, n) => { let m; const p = h.find(n); p && p.scene.traverse(o => { m ||= o.material; }); m = m ? m.clone() : new T.MeshStandardMaterial({ color: 0x4a4038 }); m.side = T.DoubleSide; return m; };
const rubble = (h, n, from, ore = true) => { for (let i = 0; i < n; i++) h.put(ore && i % 3 ? "ore_pile" : "stalagmite_b", h.R(0, LEN), from + h.rnd() * 1.2, { s: h.R(.18, .55), ry: h.rnd() * TAU, y: -.02 }); };

export async function buildTemple(scene) {
  const h = await hall(scene, { seed: 11, floorTex: "temple_floor", wet: .85, kits: ["temple"] }), spots = [];
  for (let i = 0; i < 14; i++) {   // fourteen 4 m bays: wall, wall, arch, wall..., a column between each
    const z = i * 4 + 2, arch = i % 7 === 3;
    if (arch) { h.put("temple_arch", z, 3.5, { s: .92 }); h.put("temple_wall", z, 8.5, { s: 1.4 }); } else h.put("temple_wall", z, 3.5, { ry: -H });
    h.put("temple_wall", z, 3.62, { y: 4.02 });
    h.put("temple_column", z + 2, 3.05); h.put("temple_column", z + 2, 3.15, { y: 4.1, s: .96, ry: 1 });
    if (i % 3 === 1) { h.put("temple_brazier", z, 2.55, { ry: i }); spots.push([pathX(z) + 2.55, .98, z]); }
  }
  roof(h.tile, 7.7, 5, 1.5, stoneOf(h, "temple_wall")); h.done();
  const light = fires(h.tile, spots);
  return { ...h.tile, height: floor, update: (dt, st) => light(st.z) };
}

export async function buildCavern(scene) {
  const h = await hall(scene, { seed: 23, floorTex: "cave_floor", wet: .6 }), spots = [], hung = [];
  for (let i = 0; i < 12; i++) {
    const z = i * LEN / 12, a = i % 2 ? "cave_wall_a" : "cave_wall_b", b = i % 2 ? "cave_wall_b" : "cave_wall_a";
    h.put(a, z, 3.9 + h.R(-.3, .7), { s: h.R(.98, 1.1), ry: -H + h.R(-.16, .16) }); h.put(b, z + 2, 3.6 + h.R(0, .5), { y: 4.6, s: 1.08, ry: -H + h.R(-.1, .1), tilt: -.12 });
  }
  for (let i = 0; i < 20; i++) h.put(i % 2 ? "cave_wall_a" : "cave_wall_b", (i >> 1) * LEN / 10 + 2.6, 5.1, { y: i % 2 ? 4.4 : -.1, s: 1.12 });   // rock behind the joins
  for (let i = 0; i < 30; i++) h.put(i % 3 ? "stalagmite_b" : "stalagmite_a", h.R(0, LEN), 2.15 + h.rnd() * 1.5, { s: h.R(.5, 1.5), ry: h.rnd() * TAU });
  for (let i = 0; i < 26; i++) h.put("stalactite_a", h.R(0, LEN), 1.6 + h.rnd() * 2.4, { y: h.R(4.6, 6.6), s: h.R(.6, 1.5), ry: h.rnd() * TAU });
  for (let i = 0; i < 6; i++) { const z = (i + .5) * LEN / 6 + 2; h.put("lantern_a", z, 2.75, { y: 2.55, s: 1.5 }); hung.push(mat(pathX(z) + 2.75, 3.0, z, 0, 1)); spots.push([pathX(z) + 2.75, 2.6, z]); }
  scatter(h.G, { scene: new T.Mesh(new T.CylinderGeometry(.012, .012, 5, 5).translate(0, 2.5, 0), new T.MeshStandardMaterial({ color: 0x2a2420, roughness: .7 })) }, hung);   // the lanterns hang from the roof
  rubble(h, 60, 1.9, false); roof(h.tile, 7, 6, 1.7, stoneOf(h, "cave_wall_a")); h.done();
  const light = fires(h.tile, spots, { size: .16, power: 26, colour: 0xffb070 });
  return { ...h.tile, height: floor, update: (dt, st) => light(st.z) };
}

export async function buildMine(scene) {
  const h = await hall(scene, { seed: 37, floorTex: "cave_floor", wet: .95 }), spots = [];
  for (let i = 0; i < 14; i++) {
    const z = i * 4 + 2;
    h.put("mine_wall_a", z, 4.9, { s: 1.0 }); h.put("cave_wall_" + "ab"[i % 2], z + 1, 4.4, { y: 2.95, s: .92 });
    // The props stand on the far side of the rails, so nothing passes in front of him.
    h.put("prop_frame_a", z + 2, 4.25, { ry: 0 });
    if (i % 2 === 0) { h.put("lantern_a", z + 2, 1.98, { y: 1.75, s: 1.5, ry: i }); spots.push([pathX(z + 2) + 1.98, 1.8, z + 2]); }
    if (i % 4 === 1) h.put("pickaxe_a", z + h.R(-1, 1), 4.5, { ry: h.R(-2, 0), tilt: -.18 });
  }
  for (let i = 0; i < 16; i++) h.put("rail_track_a", (i + .5) * LEN / 16, 0, { ry: 0, s: .97 });
  for (let i = 0; i < 16; i++) h.put("ore_pile", h.R(0, LEN), 3 + h.rnd() * 1.4, { s: h.R(.6, 1.5), ry: h.rnd() * TAU });
  rubble(h, 40, 1.9); roof(h.tile, 6.4, 5, 1.1, stoneOf(h, "cave_wall_a")); h.done();
  const light = fires(h.tile, spots, { size: .16, power: 24, colour: 0xffb478 });
  return { ...h.tile, height: floor, update: (dt, st) => light(st.z) };
}
