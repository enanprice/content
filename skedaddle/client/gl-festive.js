// Christmas in the 3D world, 17 December to 1 January (festive.js decides): trees, presents and strings of lights in
// the galleries, Santa hats on the exhibits, snow and snowmen on the roof. The falling snow is in scene3d.js.
import * as T from "./three.js";
import { mulberry32, hashString } from "../shared/rng.js";
import { LEN, TAU, mat, pathX, scatter } from "./gl-world.js";

const V = (...a) => new T.Vector3(...a);
const merged = (tris, colours) => { const g = new T.BufferGeometry(); g.setAttribute("position", new T.Float32BufferAttribute(tris, 3)); g.setAttribute("color", new T.Float32BufferAttribute(colours, 3)); g.computeVertexNormals(); return g; };

/** A fir, needle by needle: drooping branches in whorls, shorter towards the top, snow along their upper sides if it's outdoors. */
function fir(rnd, snowy) {
  const p = [], c = [], tri = (a, b, d, k) => { p.push(...a.toArray(), ...b.toArray(), ...d.toArray()); for (let i = 0; i < 3; i++) c.push(...k); };
  for (let y = .35; y < 2.95; y += .075) {
    const reach = (3.05 - y) * .40, n = 9;
    for (let i = 0; i < n; i++) {
      const a = i / n * TAU + y * 9 + rnd() * .5, L = reach * (.8 + rnd() * .35), dir = V(Math.cos(a), -.28 - rnd() * .12, Math.sin(a)), side = V(-Math.sin(a), 0, Math.cos(a)), steps = 5 + Math.round(L * 9);
      for (let s = 1; s <= steps; s++) {
        const k = s / steps, at = V(0, y, 0).addScaledVector(dir, L * k); at.y += k * k * .1 * L;
        const len = .14 * (1.15 - k * .5), snow = snowy && rnd() < .3, tone = .6 + rnd() * .6;
        for (const sd of [-1, 1]) tri(at, at.clone().addScaledVector(dir, .075), at.clone().addScaledVector(side, sd * len).addScaledVector(dir, len * .75).add(V(0, .02, 0)), snow ? [.8, .86, .95] : [.025 * tone, .085 * tone, .035 * tone]);
      }
    }
  }
  const g = new T.Group(); g.add(new T.Mesh(merged(p, c), new T.MeshStandardMaterial({ vertexColors: true, roughness: .75, side: T.DoubleSide })));
  const trunk = new T.Mesh(new T.CylinderGeometry(.02, .07, 2.9, 7).translate(0, 1.45, 0), new T.MeshStandardMaterial({ color: 0x2e1d11, roughness: 1 })); g.add(trunk);
  const balls = [[0xb01018, .25], [0xd9a02c, .15], [0x1d4fa0, .2]];
  for (let i = 0; i < 30; i++) { const y = .5 + i / 30 * 2.2, a = i * 2.4, r = (3.05 - y) * .37, [col, rough] = balls[i % 3]; const b = new T.Mesh(new T.SphereGeometry(.042, 9, 6).translate(Math.cos(a) * r, y - .3 * r, Math.sin(a) * r), new T.MeshStandardMaterial({ color: col, roughness: rough, metalness: .6 })); g.add(b); }
  const star = new T.Mesh(new T.SphereGeometry(.07, 5, 4).translate(0, 3.05, 0), new T.MeshStandardMaterial({ color: 0xffc040, emissive: 0xff9a20, emissiveIntensity: 2.5 })); g.add(star);
  return { scene: g };
}

function snowman(rnd) {
  const g = new T.Group(), white = new T.MeshStandardMaterial({ color: 0xdfe6ee, roughness: .8 }), coal = new T.MeshStandardMaterial({ color: 0x0c0b0a, roughness: .6 }), wood = new T.MeshStandardMaterial({ color: 0x3a2616, roughness: 1 }), red = new T.MeshStandardMaterial({ color: 0x9a1016, roughness: .9 });
  const add = (geo, m, x, y, z, rx = 0, rz = 0) => { const o = new T.Mesh(geo, m); o.position.set(x, y, z); o.rotation.set(rx, 0, rz); g.add(o); };
  for (const [r, y] of [[.40, .33], [.29, .86], [.20, 1.26]]) { const s = new T.SphereGeometry(r, 28, 20), q = s.attributes.position; for (let i = 0; i < q.count; i++) { const k = 1 + .035 * Math.sin(q.getX(i) * 17 + y * 9) * Math.sin(q.getY(i) * 19) + .02 * Math.sin(q.getZ(i) * 41); q.setXYZ(i, q.getX(i) * k, q.getY(i) * k * .94, q.getZ(i) * k); } s.computeVertexNormals(); add(s, white, 0, y, 0); }
  // He faces the camera, which is on the -x side.
  for (const z of [-.07, .07]) add(new T.SphereGeometry(.024, 8, 6), coal, -.18, 1.32, z);
  for (const y of [.78, .90, 1.0]) add(new T.SphereGeometry(.024, 8, 6), coal, -.285, y, 0);
  add(new T.CylinderGeometry(.004, .03, .2, 9), new T.MeshStandardMaterial({ color: 0xc8521a, roughness: .7 }), -.28, 1.26, 0, 0, Math.PI / 2);
  add(new T.CylinderGeometry(.19, .21, .09, 20), red, 0, 1.09, 0); add(new T.BoxGeometry(.05, .32, .09), red, -.24, .95, .1, .15, -.25);
  add(new T.CylinderGeometry(.24, .24, .025, 22), coal, 0, 1.43, 0); add(new T.CylinderGeometry(.15, .16, .24, 22), coal, 0, 1.56, 0); add(new T.CylinderGeometry(.163, .163, .05, 22), red, 0, 1.47, 0);
  for (const s of [-1, 1]) add(new T.CylinderGeometry(.008, .017, .55, 6), wood, 0, 1.02, s * .48, s * 1.1);
  return { scene: g };
}

function present(col, ribbon) {
  const g = new T.Group(), rib = new T.MeshStandardMaterial({ color: ribbon, roughness: .35, metalness: .2 }), box = new T.Mesh(new T.BoxGeometry(.34, .26, .34).translate(0, .13, 0), new T.MeshStandardMaterial({ color: col, roughness: .5 })); g.add(box);
  g.add(new T.Mesh(new T.BoxGeometry(.35, .27, .05).translate(0, .132, 0), rib), new T.Mesh(new T.BoxGeometry(.05, .27, .35).translate(0, .132, 0), rib));
  for (const s of [-1, 1]) g.add(new T.Mesh(new T.SphereGeometry(.05, 10, 7).scale(1, .6, .6).translate(0, .29, s * .05), rib));
  return { scene: g };
}

/** One mesh per finish instead of one per part: thirty baubles are one thing to draw, not thirty. */
function bake({ scene }) {
  const by = {}, out = new T.Group(); scene.updateMatrixWorld(true);
  scene.traverse(o => {
    if (!o.isMesh) return;
    let g = o.geometry.clone().applyMatrix4(o.matrixWorld); if (g.index) g = g.toNonIndexed();
    const m = o.material, l = by[`${m.metalness}${m.emissiveIntensity}`] ||= { m, p: [], n: [], c: [] }, own = g.attributes.color, N = g.attributes.position.count;
    l.p.push(g.attributes.position.array); l.n.push(g.attributes.normal.array); l.c.push(own ? own.array : Float32Array.from({ length: N * 3 }, (_, i) => m.color.toArray()[i % 3]));
  });
  const join = a => { const f = new Float32Array(a.reduce((n, x) => n + x.length, 0)); let k = 0; for (const x of a) { f.set(x, k); k += x.length; } return new T.BufferAttribute(f, 3); };
  for (const l of Object.values(by)) { const g = new T.BufferGeometry(), m = l.m.clone(); g.setAttribute("position", join(l.p)); g.setAttribute("normal", join(l.n)); g.setAttribute("color", join(l.c)); m.color.set(0xffffff); m.vertexColors = true; out.add(new T.Mesh(g, m)); }
  return { scene: out };
}

/** Snow lies on whatever faces the sky, lit like everything else. Water, and anything see-through, stays clear. */
function settle(root) {
  root.traverse(o => o.isMesh && [].concat(o.material).forEach(m => {
    if (!m.isMeshStandardMaterial || m.userData.snow || m.roughness < .1) return;
    const before = m.onBeforeCompile, key = m.customProgramCacheKey(); m.userData.snow = true;
    m.onBeforeCompile = (s, r) => { before.call(m, s, r); s.fragmentShader = s.fragmentShader.replace("#include <common>", `#include <common>
      float sh(vec2 p){ p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
      float sn(vec2 p){ vec2 i = floor(p), f = fract(p); f = f*f*(3.-2.*f); return mix(mix(sh(i), sh(i+vec2(1,0)), f.x), mix(sh(i+vec2(0,1)), sh(i+vec2(1,1)), f.x), f.y); }`).replace("#include <lights_physical_fragment>", `{
      vec3 sw = cameraPosition - vViewPosition * mat3(viewMatrix); float up = dot(normal, mat3(viewMatrix) * vec3(0., 1., 0.));
      float lie = smoothstep(.42, .72, up + sn(sw.xz * 1.7) * .3 + sn(sw.xz * 7.) * .15 - .2); diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.40, .47, .58) * (.9 + .2 * sn(sw.xz * 23.)), lie); roughnessFactor = mix(roughnessFactor, .72, lie); }
      #include <lights_physical_fragment>`); };
    m.customProgramCacheKey = () => key + before + "snow"; m.needsUpdate = true;
  }));
}

/** A Santa hat, brim at the origin, for a head about 20 cm across. */
function hat() {
  const g = new T.Group(), p = [], red = new T.MeshStandardMaterial({ color: 0xa80f18, roughness: .9, side: T.DoubleSide }), fur = new T.MeshStandardMaterial({ color: 0xe9ebef, roughness: 1 });
  const at = k => V(0, .06 + .24 * Math.sin(k * 1.9) , .20 * k * k), r = k => .125 * (1 - k) + .012, N = 14;
  for (let i = 0; i < 10; i++) for (let j = 0; j < N; j++) { const v = (k, a) => { const c = at(k); return [Math.cos(a) * r(k), c.y + Math.sin(a) * r(k) * -.6 * k, c.z + Math.sin(a) * r(k)]; }, k0 = i / 10, k1 = (i + 1) / 10, a0 = j / N * TAU, a1 = (j + 1) / N * TAU; p.push(...v(k0, a0), ...v(k1, a0), ...v(k1, a1), ...v(k0, a0), ...v(k1, a1), ...v(k0, a1)); }
  const cone = new T.BufferGeometry(); cone.setAttribute("position", new T.Float32BufferAttribute(p, 3)); cone.computeVertexNormals();
  const end = at(1), band = []; for (let i = 0; i <= 24; i++) { const a = i / 24 * TAU; band.push(V(Math.cos(a) * .128, .045, Math.sin(a) * .128)); }
  g.add(new T.Mesh(cone, red), new T.Mesh(new T.TubeGeometry(new T.CatmullRomCurve3(band), 24, .034, 8), fur), new T.Mesh(new T.SphereGeometry(.045, 12, 9).translate(end.x, end.y, end.z), fur)); return { scene: g };
}
/** The top of an exhibit's head, in its own space. `end`: only look at one end of it. */
function crown(root, end) {
  const v = V(), best = V(0, -9, 0); root.updateMatrixWorld(true); const inv = new T.Matrix4().copy(root.matrixWorld).invert();
  root.traverse(o => { if (!o.isMesh) return; const p = o.geometry.attributes.position; for (let i = 0; i < p.count; i++) { v.fromBufferAttribute(p, i).applyMatrix4(o.matrixWorld).applyMatrix4(inv); if (v.y > best.y && (!end || v.x < end)) best.copy(v); } }); return best;
}
const HATS = { dino: [["trex", 2.2, -4.0], ["marble_bust_01", 1]], statues: [["portrait", 1.05], ["marble_bust_01", 1]], armoury: [["knight", 1.15]], space: [["suit", 1.6]], egypt: [["cat", .8]], stores: [["colossus", 1.1]] };
/** Where the trees stand: [how far along, how far from the path]. */
const TREES = { dino: [[19, 3.5], [49, 3.7]], egypt: [[32.8, 3.8]], statues: [[12, 3.7], [48.2, 3.7]], armoury: [[24.4, 3.6]], stores: [[33.6, 3.5]] };
/** Lights strung along the far wall: [distance, height]. */
const STRINGS = { dino: [6.9, 4.4], egypt: [5.3, 4.1], statues: [5.0, 4.2], armoury: [5.1, 2.55], stores: [5.0, 3.3], roof: [6.7, 2.35] };
const BOXES = [[0xa3121a, 0xe8c25a], [0x14603a, 0xd8dde2], [0x1c3f86, 0xe8c25a]];

/** Dress a gallery that has just been built. */
export function dress(id, w) {
  const rnd = mulberry32(hashString("festive:" + id)), R = (a, b) => a + rnd() * (b - a);
  if (id === "roof") {
    settle(w.root);
    scatter(w.G, bake(fir(rnd, true)), [4.4, 13, 21.6, 30.2, 38.4, 53].map(z => mat(pathX(z) + R(3.6, 5), 0, z, rnd() * TAU, R(.8, 1))));
    scatter(w.G, bake(snowman(rnd)), [[10.8, 3.5], [35, 3.8]].map(([z, d]) => mat(pathX(z) + d, -.03, z, R(-.3, .3), 1.05)));
    BOXES.forEach((c, i) => scatter(w.G, bake(present(...c)), [11.8, 28].map(z => mat(pathX(z + i * .45) + 3.4 + i % 2 * .4, 0, z + i * .45, rnd() * TAU, R(.8, 1.2)))));
  }
  for (const [n, s, end] of HATS[id] || []) { const p = w.find && w.find(n), at = w.lots && w.lots[n]; if (!p || !at) continue; const c = crown(p.scene, end); c.y -= .05 * s;
    scatter(w.G, hat(), at.filter((_, i) => i % 3 === 0).map(m => { const v = c.clone().applyMatrix4(m), k = m.getMaxScaleOnAxis(); return mat(v.x, v.y, v.z, R(-.6, .6), s * k); })); }
  const T0 = TREES[id] || [];
  if (T0.length) { scatter(w.G, bake(fir(rnd, false)), T0.map(([z, d]) => mat(pathX(z) + d, 0, z, 0, 1)));
    BOXES.forEach((c, i) => scatter(w.G, bake(present(...c)), T0.flatMap(([z, d]) => [mat(pathX(z) + d - .9 + i * .1, 0, z - .5 + i * .5, rnd() * TAU, R(.8, 1.1))]))); }
  if (!STRINGS[id]) return;
  const [x0, top] = STRINGS[id], at = [[], [], [], []], line = [];
  for (let s = 0; s < 14; s++) for (let i = 0; i < 16; i++) { const k = i / 16, z = (s + k) * LEN / 14; at[i % 4].push(mat(pathX(z) + x0, top - Math.sin(k * Math.PI) * .55, z, 0, 1)); }
  for (let s = 0; s <= 224; s++) { const z = s / 16 * LEN / 14; line.push(V(pathX(z) + x0, top - Math.sin(s / 16 % 1 * Math.PI) * .55 + .03, z)); }
  scatter(w.G, { scene: new T.Mesh(new T.TubeGeometry(new T.CatmullRomCurve3(line), 448, .008, 4), new T.MeshStandardMaterial({ color: 0x10180f })) }, [new T.Matrix4()], { cast: false });
  [[1, .07, .04], [1, .62, .12], [.08, .8, .2], [.12, .35, 1]].forEach((c, i) => scatter(w.G, { scene: new T.Mesh(new T.SphereGeometry(.034, 7, 5).scale(1, 1.4, 1), new T.MeshBasicMaterial({ color: new T.Color(...c).multiplyScalar(4.5) })) }, at[i], { cast: false, receive: false }));
}
