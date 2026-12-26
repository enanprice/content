// The museum, after closing time. Each gallery is one long room along the path: a wall on the far side, a ceiling with
// skylights the moon falls through, and lamps that light him as he passes. The near side is open, for the camera.
// Exhibits are 3D scans of real ones (assets3d/CREDITS.md); the building round them is made here.
import * as T from "./three.js";
import { ASSETS } from "./gl-assets.js";
import { mulberry32 } from "../shared/rng.js";
import { LEN, TAU, pathX, ss, wob, wind, foliage, ground, touch, scatter, mat, piece, kit, tiles } from "./gl-world.js";

/** The photographed horizon: a piece of sphere across the path that travels with the camera. */
export async function horizon(root, file, gain, lift = 8, cloud = .7) {
  const map = await ASSETS.tex(file, { srgb: true, repeat: false }), D = Math.PI / 180;
  const geo = new T.SphereGeometry(140, 60, 24, Math.PI - 85 * D, 170 * D, 40 * D, 62 * D), uv = geo.attributes.uv;
  for (let i = 0; i < uv.count; i++) uv.setX(i, 1 - uv.getX(i));
  const m = new T.Mesh(geo, new T.MeshBasicMaterial({ map, side: T.BackSide })); m.material.color.setScalar(gain);
  // High, wind-combed cloud over a photographed sky that happened to be empty.
  m.material.onBeforeCompile = s => {
    s.vertexShader = "varying vec3 vP;\n" + s.vertexShader.replace("#include <begin_vertex>", "#include <begin_vertex>\nvP = normalize(position);");
    s.fragmentShader = `varying vec3 vP;
      float ch(vec2 p){ p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
      float cn(vec2 p){ vec2 i = floor(p), f = fract(p); f = f*f*(3.-2.*f); return mix(mix(ch(i), ch(i+vec2(1,0)), f.x), mix(ch(i+vec2(0,1)), ch(i+vec2(1,1)), f.x), f.y); }
      float fb(vec2 p){ float a = .5, s = 0.; for (int i = 0; i < 6; i++) { s += a * cn(p); p = mat2(1.6, 1.2, -1.2, 1.6) * p; a *= .52; } return s; }\n` + s.fragmentShader.replace("#include <opaque_fragment>", `
      if (vP.y > .03) { vec2 p = vP.xz / (vP.y + .16); p = mat2(.86, .5, -.5, .86) * p; vec2 w = vec2(fb(p * .9), fb(p * .9 + 4.7));
        float wisp = fb(p * vec2(.55, 2.1) + w * 1.6), puff = fb(p * 1.15 + w * .8 + 9.);
        float k = smoothstep(.50, .86, wisp) * .55 + smoothstep(.53, .78, puff) * .75; k *= smoothstep(.03, .14, vP.y) * ${cloud.toFixed(2)};
        float lum = dot(outgoingLight, vec3(.3, .6, .1)); outgoingLight = mix(outgoingLight, vec3(1.05, 1., .94) * (lum * 1.1 + .42 * ${gain.toFixed(2)}) * mix(1., .8, smoothstep(.7, .95, puff)), min(k, .85)); }
      #include <opaque_fragment>`);
  };
  m.frustumCulled = false; const g = new T.Group(); m.position.y = lift; g.add(m); root.add(g); return g;
}

export const H = Math.PI / 2, turn = z => Math.atan2(pathX(z + .5) - pathX(z - .5), 1), flat = () => 0, one = [new T.Matrix4()];
const LIGHT = [.24, .64, .58];   // which way the moon comes in; the same in every gallery, so a skylight can be placed for its patch of floor

// ---- materials ----
/** A photographed surface. `s`: metres to one repeat. */
async function surface(n, { color = 0xffffff, rough = 1, s = 2, bump = 1 } = {}) {
  const t = k => ASSETS.tex(`museum/tex/${n}_${k}.webp`, { srgb: k === "albedo", aniso: 8 }), [map, normalMap, arm] = await Promise.all(["albedo", "normal", "arm"].map(t));
  const m = new T.MeshStandardMaterial({ map, normalMap, roughnessMap: arm, color, roughness: rough, metalness: 0, side: T.DoubleSide }); m.normalScale.setScalar(bump); m.userData.s = s; return m;
}
const paint = (color, roughness = .6, metalness = 0, more = {}) => new T.MeshStandardMaterial({ color, roughness, metalness, ...more });
const brass = () => paint(0xb98a3c, .28, .95), marble = (c = 0xd8d2c4) => paint(c, .38);

// ---- shapes ----
/** Box faces get UVs in metres, so a photographed surface keeps its size on every block. */
export function block(w, h, d, x = 0, y = 0, z = 0, s = 1) {
  const g = new T.BoxGeometry(w, h, d), p = g.attributes.position, n = g.attributes.normal, u = g.attributes.uv;
  for (let i = 0; i < p.count; i++) { const a = Math.abs(n.getX(i)) > .5 ? p.getZ(i) : p.getX(i), b = Math.abs(n.getY(i)) > .5 ? p.getZ(i) : p.getY(i); u.setXY(i, (a + z) / s, (b + y + h / 2) / s); }
  return g.translate(x, y + h / 2, z);
}
export function group(...parts) { const g = new T.Group(); for (const [geo, m] of parts) g.add(new T.Mesh(geo, m)); return { scene: g }; }
/** Several shapes of one finish as one thing to draw. */
export function merge(list) {
  const l = list.map(g => g.index ? g.toNonIndexed() : g), out = new T.BufferGeometry();
  for (const [k, n] of [["position", 3], ["normal", 3], ["uv", 2]]) { const f = new Float32Array(l.reduce((a, g) => a + g.attributes.position.count * n, 0)); let o = 0; for (const g of l) { g.attributes[k] && f.set(g.attributes[k].array, o); o += g.attributes.position.count * n; } out.setAttribute(k, new T.BufferAttribute(f, n)); }
  return out;
}
/** A moulding or a whole wall: an outline [distance from the path, height] drawn along the gallery. */
export function sweep(pts, { s = 2, steps = 64, z0 = 0, z1 = LEN } = {}) {
  const p = [], uv = []; let along = 0;
  for (let i = 1; i < pts.length; i++) {
    const [a, b] = [pts[i - 1], pts[i]], L = Math.hypot(b[0] - a[0], b[1] - a[1]);
    for (let k = 0; k < steps; k++) { const A = z0 + (z1 - z0) * k / steps, B = z0 + (z1 - z0) * (k + 1) / steps, v = (q, z) => [pathX(z) + q[0], q[1], z];
      for (const [q, z, t] of [[a, A, 0], [a, B, 0], [b, B, L], [a, A, 0], [b, B, L], [b, A, L]]) { p.push(...v(q, z)); uv.push(z / s, (along + t) / s); } }
    along += L;
  }
  const g = new T.BufferGeometry(); g.setAttribute("position", new T.Float32BufferAttribute(p, 3)); g.setAttribute("uv", new T.Float32BufferAttribute(uv, 2)); g.computeVertexNormals(); return g;
}
const lathe = (pts, n = 28) => new T.LatheGeometry(pts.map(([r, y]) => new T.Vector2(r, y)), n);
/** A column with flutes, a base and a plain capital. */
function column(h, r) {
  const g = lathe([[r, .42], [r * .99, h * .4], [r * .86, h - .42]], 40), p = g.attributes.position;
  for (let i = 0; i < p.count; i++) { const a = Math.atan2(p.getZ(i), p.getX(i)), k = 1 - .05 * Math.abs(Math.sin(a * 10)); p.setX(i, p.getX(i) * k); p.setZ(i, p.getZ(i) * k); } g.computeVertexNormals();
  return merge([g, block(r * 2.7, .18, r * 2.7), lathe([[r * 1.3, .18], [r * 1.36, .24], [r * 1.3, .30], [r * 1.12, .33], [r * 1.18, .38], [r, .43]]), lathe([[r * .86, h - .42], [r * .95, h - .38], [r * .88, h - .33], [r * 1.25, h - .16]]), block(r * 2.7, .16, r * 2.7, 0, h - .16)]);
}
const plinth = (w, h, d) => merge([block(w + .12, .10, d + .12), block(w + .05, .05, d + .05, 0, .10), block(w, h - .23, d, 0, .15), block(w + .04, .03, d + .04, 0, h - .08), block(w + .09, .05, d + .09, 0, h - .05)]);

// ---- light ----
/** Three real lamps that jump to whichever fittings are nearest him, and the pool of light every fitting throws on the wall. */
function lamps(tile, spots, { colour = 0xffd2a0, power = 34, reach = 12 } = {}) {
  const L = [0, 1, 2].map(() => { const l = new T.PointLight(colour, power, reach, 1.8); tile.root.add(l); return l; });
  return z => {
    const near = []; for (let k = -1; k < 2; k++) for (const [x, y, sz] of spots) { const w = sz + (Math.floor(z / LEN) + k) * LEN; near.push([Math.abs(w - z - 1), x, y, w]); }
    near.sort((a, b) => a[0] - b[0]); touch.lamp.value.set(near[0][1], near[0][2], near[0][3], .5 * Math.max(0, 1 - near[0][0] / 7));
    // Each fades up and down as it takes over, so nothing pops.
    L.forEach((l, i) => { const [d, x, y, w] = near[i]; l.position.set(x, y, w); l.intensity = power * Math.min(1, Math.max(0, (near[3] ? near[3][0] : 99) - d) / 1.6); });
  };
}
const poolTex = (() => { let t; return () => { if (t) return t; const c = document.createElement("canvas"); c.width = c.height = 128; const x = c.getContext("2d"), g = x.createRadialGradient(64, 40, 4, 64, 64, 64); g.addColorStop(0, "#fff"); g.addColorStop(.25, "#9a9a9a"); g.addColorStop(.6, "#2c2c2c"); g.addColorStop(1, "#000"); x.fillStyle = g; x.fillRect(0, 0, 128, 128); t = new T.CanvasTexture(c); return t; }; })();
const glow = (w, h, [r, g, b]) => ({ scene: new T.Mesh(new T.PlaneGeometry(w, h), new T.MeshBasicMaterial({ map: poolTex(), color: new T.Color(r, g, b), transparent: true, depthWrite: false, blending: T.AdditiveBlending })) });

/** Ceiling with `n` skylights to a tile. Glazing bars cross each one, and the moon draws them on the floor. */
function ceiling(h, y, n, [w, l], material, { sky = [1.1, 1.5, 2.3], bars = [3, 4], frame = 0x20242a } = {}) {
  const { tile } = h, p = [], step = LEN / n, X0 = -14, X1 = 13, quad = (x0, x1, z0, z1, yy = y) => p.push(block(x1 - x0, .3, z1 - z0, (x0 + x1) / 2, yy, (z0 + z1) / 2, 2)), bar = [], lay = [];
  for (let i = 0; i < n; i++) {
    const land = (i + .5) * step, cx = pathX(land) + y * LIGHT[0] / LIGHT[1], cz = land + y * LIGHT[2] / LIGHT[1], a = cz - step / 2, b = cz + step / 2;
    quad(X0, X1, a, cz - l / 2); quad(X0, X1, cz + l / 2, b); quad(X0, cx - w / 2, cz - l / 2, cz + l / 2); quad(cx + w / 2, X1, cz - l / 2, cz + l / 2);
    for (let k = 0; k <= bars[0]; k++) bar.push(block(.07, .16, l, cx - w / 2 + w * k / bars[0], y + .1, cz)); for (let k = 0; k <= bars[1]; k++) bar.push(block(w, .14, .07, cx, y + .1, cz - l / 2 + l * k / bars[1]));
    for (const [q, r] of [[-1, 0], [1, 0]]) bar.push(block(.14, .34, l + .28, cx + q * (w / 2 + .07) + r, y - .06, cz)); for (const q of [-1, 1]) bar.push(block(w + .28, .34, .14, cx, y - .06, cz + q * (l / 2 + .07)));
    lay.push(new T.PlaneGeometry(w + .4, l + .4).rotateX(H).translate(cx, y + .9, cz));
  }
  scatter(tile.G, { scene: new T.Mesh(merge(p), material) }, one); scatter(tile.G, { scene: new T.Mesh(merge(bar), paint(frame, .5, .4)) }, one);
  scatter(tile.G, { scene: new T.Mesh(merge(lay), new T.MeshBasicMaterial({ color: new T.Color(...sky) })) }, one, { cast: false, receive: false });
}

// ---- a gallery ----
async function hall(scene, { seed, floor, kits, wet = .55, shine = 1, colour = 0xffffff, scale = 3, carpet = null, height = flat, open = false, reach }) {
  const rnd = mulberry32(seed), tile = tiles(scene), { G } = tile, lots = {}, own = {}; G.roofed = !open;
  const [all] = await Promise.all([kit("museum", kits), ground(G, { dir: "museum/tex/", names: [floor, floor], heights: false, height, wet, shine: open ? 0 : shine, scale, colour, carpet, ...(reach && { reach }) })]);
  const find = n => own[n] || all.map(k => piece(k, n)).find(Boolean), spots = [];
  /** d: metres to the far side of the path. */
  const put = (n, z, d, { y = 0, ry = -H, s = 1, tilt = 0, sy = s } = {}) => (lots[n] ||= []).push(mat(pathX(z) + d, y, z, ry + turn(z), s, tilt, sy));
  tile.lots = lots; tile.find = find;   // the Christmas hats need to know where the heads are
  const h = { rnd, tile, G, find, put, spots, own, R: (a, b) => a + rnd() * (b - a),
    wall(pts, m) { scatter(G, { scene: new T.Mesh(sweep(pts, { s: m.userData.s || 2 }), m) }, one); },
    /** A lamp over an exhibit, and its pool on the wall behind. */
    lamp(z, d, y, wall, { w = 3.4, hgt = 5, tone = [.55, .36, .19] } = {}) { spots.push([pathX(z) + d, y, z]); if (wall) { const k = "pool" + tone; own[k] ||= glow(1, 1, tone); (lots[k] ||= []).push(new T.Matrix4().compose(new T.Vector3(pathX(z) + wall - .02, y - hgt * .34, z), new T.Quaternion().setFromEuler(new T.Euler(0, -H + turn(z), 0)), new T.Vector3(w, hgt, 1))); } },
    /** Brass posts and a red rope between them, along the edge of the walk. */
    rope(z0, n, d = 2.15, gap = 1.9) { own.post ||= { scene: new T.Mesh(merge([lathe([[0, 0], [.17, 0], [.17, .02], [.05, .05], [.024, .09], [.024, .9], [.045, .92], [.045, .95], [.02, .97], [.036, 1.0], [.03, 1.04], [0, 1.05]], 18)]), brass()) };
      own.rope ||= { scene: new T.Mesh(new T.TubeGeometry(new T.CatmullRomCurve3([0, .1, .3, .5, .7, .9, 1].map(k => new T.Vector3(0, .88 - .30 * Math.sin(k * Math.PI), k * gap))), 18, .021, 7), paint(0x7c0d16, .85)) };
      for (let i = 0; i <= n; i++) { put("post", z0 + i * gap, d, { ry: 0 }); if (i < n) put("rope", z0 + i * gap, d, { ry: 0 }); } },
    /** A glass case on a stand; what's inside goes in with put(). */
    glass(z, d, [w, hgt, dp], base = .5, m) { const k = `case${w}${hgt}${dp}${base}`; if (!own[k]) { const e = .018, f = [];
      for (const x of [-1, 1]) for (const q of [-1, 1]) f.push(block(e, hgt, e, x * w / 2, base, q * dp / 2)); for (const y of [base, base + hgt]) for (const q of [-1, 1]) f.push(block(w, e, e, 0, y, q * dp / 2), block(e, e, dp, q * w / 2, y, 0));
      own[k] = group([plinth(w, base, dp), m], [merge(f), brass()], [block(w, .04, dp, 0, base + hgt), paint(0x2a2622, .5)]); own[k + "g"] = { scene: new T.Mesh(new T.BoxGeometry(w, hgt, dp).translate(0, base + hgt / 2, 0), new T.MeshStandardMaterial({ color: 0xbfd6dd, transparent: true, opacity: .10, roughness: .04, metalness: 0, depthWrite: false, envMapIntensity: 2.4 })) }; }
      put(k, z, d); put(k + "g", z, d); },
    stand(name, w, hgt, dp, m) { own[name] = { scene: new T.Mesh(plinth(w, hgt, dp), m) }; },
    done() { for (const [n, m] of Object.entries(lots)) { const p = find(n), soft = /^pool|g$/.test(n) && own[n]; p && scatter(G, p, m, soft ? { cast: false, receive: false } : {}); } }
  };
  return h;
}
const finish = (h, o) => { h.done(); const light = lamps(h.tile, h.spots, o); return { ...h.tile, height: flat, log: bench, update: (dt, st) => light(st.z) }; };

/** A gallery bench, left across the way: he hurdles it, the head makes matchwood of it. */
export function bench() {
  const g = new T.Group(), wood = paint(0x4a2a16, .5), pad = paint(0x6e1019, .8);
  g.add(new T.Mesh(merge([block(1.9, .07, .46, 0, .36), ...[-.78, .78].flatMap(x => [-.17, .17].map(z => block(.07, .36, .07, x, 0, z))), block(1.6, .05, .04, 0, .14)]), wood), new T.Mesh(block(1.84, .07, .42, 0, .43), pad));
  g.traverse(o => { if (o.isMesh) o.castShadow = o.receiveShadow = true; }); return g;
}
/** Paintings in gilt frames, hung on a wall at distance d. */
const SHAPES = [1.63, 1.63, .66, .92, .82, .76, .84, 1.27];
async function pictures(h, d, list) {
  const map = await ASSETS.tex("museum/paintings.webp", { srgb: true, repeat: false }), art = new T.MeshStandardMaterial({ map, roughness: .55 }), gilt = paint(0xa87a2e, .42, .75);
  for (const [i, z, y, hgt] of list) { const k = "art" + i + hgt; if (!h.own[k]) { const w = hgt * SHAPES[i], b = .11, geo = new T.PlaneGeometry(w, hgt).translate(0, 0, .02), u = geo.attributes.uv;
    for (let j = 0; j < u.count; j++) u.setXY(j, (i % 4 + u.getX(j)) / 4, (1 - (i >> 2) + u.getY(j)) / 2);
    const bars = [[w + b * 2, b, 0, hgt / 2 + b / 2], [w + b * 2, b, 0, -hgt / 2 - b / 2], [b, hgt, w / 2 + b / 2, 0], [b, hgt, -w / 2 - b / 2, 0]].flatMap(([a, c, x, yy]) => [new T.BoxGeometry(a, c, .07).translate(x, yy, .03), new T.BoxGeometry(a - (a > c ? .06 : .06), c - .06, .11).translate(x, yy, .04)]);
    h.own[k] = group([geo, art], [merge(bars), gilt]); } h.put(k, z, d - .02, { y }); }
}

export async function buildDino(scene) {
  const h = await hall(scene, { seed: 11, floor: "terrazzo", kits: ["dino", "statues"], colour: 0xb8a690, scale: 4, wet: .8 }), stone = await surface("stone", { color: 0xd8c4a8, s: 2.6 }), dark = await surface("stone", { color: 0x8a6a4a, s: 2.6 });
  const W = 7.4, Y = 8;
  // Round-headed arches between tall piers, buff terracotta, like the great Victorian halls.
  const bay = new T.Shape([[-2, 0], [2, 0], [2, Y], [-2, Y]].map(p => new T.Vector2(...p))), hole = new T.Path(); hole.moveTo(-1.25, .9); hole.lineTo(1.25, .9); hole.lineTo(1.25, 4.2); hole.absarc(0, 4.2, 1.25, 0, Math.PI, false); hole.lineTo(-1.25, .9); bay.holes.push(hole);
  const face = new T.ExtrudeGeometry(bay, { depth: .5, bevelEnabled: true, bevelSize: .06, bevelThickness: .06, bevelSegments: 2, curveSegments: 20 }).translate(0, 0, -.25), uv = face.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) / 2.6, uv.getY(i) / 2.6);
  h.own.bay = { scene: new T.Mesh(face, stone) }; h.own.pier = { scene: new T.Mesh(merge([block(.7, Y, .5, 0, 0, 0, 2.6), block(.86, .5, .66, 0, 0, 0, 2.6), block(.86, .16, .66, 0, 4.0), lathe([[.14, .5], [.14, 4]], 14).translate(0, 0, .32), block(.9, .3, .7, 0, 6.6)]), stone) };
  h.wall([[W + .75, 0], [W + .75, Y]], dark); h.wall([[W - .05, 6.4], [W - .16, 6.45], [W - .16, 6.62], [W - .28, 6.7], [W - .28, 6.8], [W, 6.82]], stone);
  for (let i = 0; i < 14; i++) { h.put("bay", i * 4 + 2, W); h.put("pier", i * 4, W - .3); }
  const base = paint(0x3a2c20, .55);
  h.stand("p_rex", 9.6, .32, 2.6, base); h.stand("p_big", 6.6, .32, 2.4, base); h.stand("p_mam", 5.2, .32, 2.3, base); h.stand("p_bust", .5, 1.15, .5, base);
  h.put("p_rex", 12, 4.6); h.put("trex", 12, 4.6, { y: .32 }); h.rope(6.6, 5); for (const z of [9, 15]) h.lamp(z, 3.0, 4.6, W, { w: 4.4, hgt: 6.4 });
  h.put("p_mam", 27.5, 4.5); h.put("mammoth", 27.5, 4.5, { y: .32 }); h.rope(24.6, 3); h.lamp(26, 3.0, 4.6, W, { w: 4.4, hgt: 6.4 }); h.lamp(30.5, 3.0, 4.4, W, { w: 4, hgt: 6 });
  h.put("p_big", 42, 4.5); h.put("triceratops", 42, 4.5, { y: .32 }); h.rope(38.4, 4); for (const z of [40, 45]) h.lamp(z, 3.0, 4.6, W, { w: 4.4, hgt: 6.4 });
  for (const z of [21, 35, 51]) { h.put("p_bust", z, 3.3); h.put("marble_bust_01", z, 3.3, { y: 1.15, s: 1.15 }); } h.lamp(21, 2.6, 4, W); h.lamp(35, 2.6, 4, W); h.lamp(52, 2.6, 4, W);
  h.put("WetFloorSign_01", 33.4, 2.4, { ry: -1.2 });
  ceiling(h, Y, 6, [4.2, 5.6], paint(0x4a4238, .9), { bars: [4, 6] });
  return finish(h, { power: 46, reach: 14 });
}

export async function buildEgypt(scene) {
  const h = await hall(scene, { seed: 23, floor: "slabs", kits: ["egypt"], colour: 0x9a7e60, scale: 3.4, wet: .62 }), wall = await surface("redwall", { color: 0xc08a5a, s: 3 }), sand = await surface("stone", { color: 0xd2a468, s: 2.2 });
  const W = 5.6, Y = 6.4; h.wall([[W, 0], [W, Y]], wall);
  h.wall([[W - .10, 0], [W - .10, .7], [W - .02, .74]], sand); h.wall([[W - .02, 4.9], [W - .30, 5.35], [W - .30, 5.6], [W, 5.62]], sand);   // the cove every Egyptian doorway has
  const c = document.createElement("canvas"); c.width = 1024; c.height = 128; const x = c.getContext("2d"); x.fillStyle = "#c9a15c"; x.fillRect(0, 0, 1024, 128);
  for (let i = 0; i < 32; i++) { x.fillStyle = ["#1f4e79", "#a83a22", "#2f6b4f", "#e6cf94"][i % 4]; x.fillRect(i * 32 + 3, 26, 26, 76); x.fillStyle = "#2a1c10"; x.fillRect(i * 32 + 6, 58, 20, 4); x.beginPath(); x.arc(i * 32 + 16, 42, 7, 0, TAU); x.fill(); } x.fillStyle = "#2a1c10"; for (const y of [0, 16, 108, 122]) x.fillRect(0, y, 1024, 5);
  const band = new T.CanvasTexture(c); band.wrapS = band.wrapT = T.RepeatWrapping; band.colorSpace = T.SRGBColorSpace; band.repeat.set(1, 1 / .5); const frieze = paint(0xffffff, .85, 0, { map: band, side: T.DoubleSide }); frieze.userData.s = 4;
  scatter(h.G, { scene: new T.Mesh(sweep([[W - .03, 4.35], [W - .03, 4.85]], { s: 4 }).translate(0, 0, 0), Object.assign(frieze, {})) }, one, { cast: false }); band.repeat.set(1, 8);
  h.own.pyl = { scene: new T.Mesh(merge([block(1.0, 5, .5, 0, 0, 0, 2.2), block(1.2, .4, .62, 0, 0, 0, 2.2), block(1.2, .34, .7, 0, 4.7, 0, 2.2)]), sand) };
  const base = await surface("stone", { color: 0x8a6c48, s: 1.8 }), black = paint(0x1b1714, .4); h.stand("p_low", 2.0, .42, 1.6, base); h.stand("p_long", 3.3, .5, 1.3, base); h.stand("p_mid", 1.7, .95, 1.4, base); h.stand("p_cat", .62, 1.05, .62, black);
  const warm = { tone: [.62, .36, .15] };
  h.put("p_low", 4, 4.0); h.put("ramesses", 4, 4.0, { y: .42 }); h.lamp(4, 2.2, 5.3, W, warm);
  h.glass(10, 3.7, [2.7, 2.35, .9], .45, black); h.put("mummy", 10, 3.7, { y: .47 }); h.lamp(10, 2.2, 5.3, W, warm);
  h.put("p_mid", 16, 3.9); h.put("colossus", 16, 3.9, { y: .95 }); h.lamp(16, 2.2, 5.3, W, warm);
  h.put("p_long", 22.5, 3.8); h.put("hawk", 22.5, 3.8, { y: .5 }); h.lamp(22.5, 2.2, 5.3, W, warm);
  for (const z of [27.5, 30.5]) { h.put("p_mid", z, 4.1, { s: .8 }); h.put("sekhmet", z, 4.1, { y: .76 }); } h.lamp(29, 2.2, 5.3, W, warm);
  h.put("p_long", 36, 3.8, { sy: .5 }); h.put("hapmen", 36, 3.8, { y: .25 }); h.lamp(36, 2.2, 5.3, W, warm);
  for (const z of [41, 43.4]) { h.put("p_cat", z, 3.4); h.put("cat", z, 3.4, { y: 1.05, s: .8 }); } h.lamp(42.2, 2.2, 5.3, W, warm);
  h.put("p_low", 49, 4.0); h.put("ramesses", 49, 4.0, { y: .42 }); h.lamp(49, 2.2, 5.3, W, warm);
  for (const z of [46, 52.4]) { h.put("p_cat", z, 3.5, { sy: .8 }); h.put("antique_ceramic_vase_01", z, 3.5, { y: .84, s: 1.7 }); }
  for (const z of [1, 7, 13, 19, 25.2, 33, 39.4, 45.6, 52.6]) h.put("pyl", z, W - .2); h.rope(34.2, 2);
  ceiling(h, Y, 5, [2.6, 3.4], paint(0x33241a, .95), { bars: [2, 3] });
  return finish(h, { power: 34, colour: 0xffc27e, reach: 14 });
}

export async function buildStatues(scene) {
  const h = await hall(scene, { seed: 37, floor: "check", kits: ["statues"], colour: 0xd8d4cc, scale: 4.8, wet: .42 }), wall = await surface("plaster", { color: 0x7f9a8c, s: 3 }), white = marble(0xdcd6ca);
  const W = 6.2, Y = 7.6; h.wall([[W, 0], [W, Y]], wall);
  h.wall([[W - .16, 0], [W - .16, .34], [W - .10, .40], [W - .06, .42], [W - .06, 1.02], [W - .12, 1.06], [W - .12, 1.14], [W, 1.18]], white); h.wall([[W, 5.8], [W - .08, 5.84], [W - .08, 6.0], [W - .24, 6.2], [W - .24, 6.36], [W - .5, 6.6], [W - .5, 6.7], [W, 6.72]], white);
  h.own.col = { scene: new T.Mesh(column(5.9, .34), white) }; for (let i = 0; i < 14; i++) h.put("col", i * 4, W - .55);
  const base = marble(0xb9b2a4), grey = marble(0x8d8a84); h.stand("p_a", 2.0, .95, 1.7, base); h.stand("p_w", 3.4, .85, 1.5, base); h.stand("p_s", 1.05, .8, .9, grey); h.stand("p_b", .46, 1.25, .46, grey);
  const cool = { tone: [.42, .38, .30] };
  h.put("p_a", 6, 3.9, { sy: .7 }); h.put("nike", 6, 3.9, { y: .66 }); h.lamp(6, 2.5, 4.8, W, { ...cool, w: 4 });
  h.put("p_s", 14, 3.6); h.put("portrait", 14, 3.6, { y: .8 }); h.lamp(14, 2.5, 4.4, W, cool);
  h.put("p_w", 22, 3.8); h.put("pegasus", 22, 3.8, { y: .85 }); h.lamp(22, 2.5, 5, W, { ...cool, w: 4.4 });
  h.put("p_a", 30, 3.7); h.put("sphinx", 30, 3.7, { y: .95 }); h.lamp(30, 2.5, 4.6, W, cool);
  h.put("p_w", 38, 3.7, { sy: .7 }); h.put("season", 38, 3.7, { y: .6 }); h.lamp(38, 2.5, 4.4, W, cool);
  h.put("p_s", 46, 3.6); h.put("portrait", 46, 3.6, { y: .8, ry: -H + .5 }); h.lamp(46, 2.5, 4.4, W, cool);
  h.put("p_a", 53, 3.7); h.put("sphinx", 53, 3.7, { y: .95, ry: H }); h.lamp(53, 2.5, 4.6, W, cool);
  for (const [i, z] of [10, 18, 26, 34, 42, 50].entries()) { h.put("p_b", z, 3.5); h.put(i % 2 ? "lion_head" : "marble_bust_01", z, 3.5, { y: 1.25, s: 1.2 }); }
  h.rope(3.2, 3); h.rope(19.2, 3); h.rope(35.2, 3);
  ceiling(h, Y, 7, [4.6, 6.2], white, { bars: [4, 6], frame: 0x3a4448 });
  return finish(h, { power: 38, colour: 0xffe2bd });
}

export async function buildArmoury(scene) {
  const h = await hall(scene, { seed: 51, floor: "parquet", kits: ["armoury"], colour: 0xb07a4c, scale: 3, wet: .5, carpet: [1.05, .27, .012, .02] }), panel = await surface("panel", { color: 0xc79a78, s: 2.2, rough: .8 }), red = await surface("damask", { color: 0x9a8070, s: 1.2 }), oak = paint(0x3a2012, .5);
  const W = 5.3, Y = 6.4; h.wall([[W, 2.3], [W, Y]], red); h.wall([[W - .08, 0], [W - .08, 2.2]], panel);
  h.wall([[W - .20, 0], [W - .20, .24], [W - .09, .30]], oak); h.wall([[W - .09, 2.16], [W - .20, 2.22], [W - .20, 2.30], [W, 2.34]], oak); h.wall([[W, 5.3], [W - .12, 5.36], [W - .12, 5.5], [W - .36, 5.7], [W - .36, 5.82], [W, 5.84]], oak);
  h.own.beam = { scene: new T.Mesh(block(.34, .42, 9, 0, Y - .42, 0), oak) }; for (let i = 0; i < 14; i++) h.put("beam", i * 4, 2, { ry: H });
  h.stand("p_kn", .95, .28, .8, oak); h.stand("p_rd", 2.4, .34, 1.9, oak); h.stand("p_c", .8, .95, .6, oak);
  const gold = { tone: [.60, .35, .14] };
  h.put("p_rd", 8, 3.7); h.put("rider", 8, 3.7, { y: .34, ry: -H }); h.lamp(8, 2.4, 4.4, W, { ...gold, w: 4.4 });
  h.put("p_rd", 36, 3.7); h.put("rider", 36, 3.7, { y: .34, ry: -H + .3 }); h.lamp(36, 2.4, 4.4, W, { ...gold, w: 4.4 });
  for (const z of [2, 14, 18, 26, 30, 42, 46, 54]) { h.put("p_kn", z, 3.7); h.put("knight", z, 3.7, { y: .28, ry: -H + h.R(-.25, .25) }); }
  h.lamp(16, 2.4, 4, W, gold); h.lamp(28, 2.4, 4, W, gold); h.lamp(44, 2.4, 4, W, gold); h.lamp(0, 2.4, 4, W, gold);
  h.put("cannon_01", 22, 3.6, { ry: 0, s: .8 }); h.lamp(22, 2.4, 4, W, gold); h.put("cannon_01", 50, 3.6, { ry: 0, s: .8 }); h.lamp(50.5, 2.4, 4, W, gold);
  for (const [i, z] of [12, 32, 40].entries()) { h.glass(z, 3.6, [.7, .75, .55], 1.0, oak); h.put(i === 1 ? "shield" : "joust", z, 3.6, i === 1 ? { y: 1.06, s: .62 } : { y: 1.05, s: 1.15 }); } h.lamp(12.2, 2.4, 3.8, W, gold); h.lamp(32, 2.4, 3.8, W, gold); h.lamp(40, 2.4, 3.8, W, gold);
  for (const z of [16, 28, 44, 54.6]) { h.put("kite_shield", z, W - .12, { y: 2.75, s: 1 }); h.put("antique_estoc", z, W - .1, { y: 2.6, s: 1.1 }); }
  await pictures(h, W, [[2, 22, 3.75, 1.9], [0, 36, 4.0, 1.5], [3, 50, 3.75, 1.7], [4, 4, 3.75, 1.7], [1, 11.5, 3.85, 1.4], [5, 32, 3.75, 1.6], [7, 40.5, 3.75, 1.4]]);
  for (const z of [6, 20, 34, 48]) h.put("lantern_chandelier_01", z, 1.9, { y: 3.9, s: 1 });
  h.rope(6, 2); h.rope(34, 2);
  ceiling(h, Y, 5, [2.4, 4.4], paint(0x2a1a10, .9), { bars: [2, 5] });
  return finish(h, { power: 38, colour: 0xffc486 });
}

export async function buildStores(scene) {
  const h = await hall(scene, { seed: 67, floor: "concrete", kits: ["stores", "statues", "egypt", "dino"], colour: 0xb4b0a6, scale: 3.2, wet: .92 }), wall = await surface("plaster", { color: 0x8c948c, s: 3 }), pipe = paint(0x7a3024, .5, .3), steel = paint(0x8c9296, .45, .6), card = paint(0x8d6f4c, .9);
  const W = 5.4, Y = 4.7; h.wall([[W, 0], [W, Y]], wall); h.wall([[W - .01, 0], [W - .01, 1.35]], paint(0x35524c, .55, 0, { side: T.DoubleSide }));
  for (const [y, r, m] of [[4.35, .07, pipe], [4.1, .05, steel], [3.95, .03, steel]]) h.wall(Array.from({ length: 9 }, (_, i) => [W - .2 + r * Math.cos(i / 8 * TAU), y + r * Math.sin(i / 8 * TAU)]), m);
  // Everything a museum owns and has no room to show: racks of crates, dust sheets, things with labels tied on.
  const sheet = (() => { const g = new T.SphereGeometry(1, 40, 26), p = g.attributes.position; for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), z = p.getZ(i), a = Math.atan2(z, x), down = T.MathUtils.clamp((.55 - y) / 1.2, 0, 1), k = 1 + down * (.10 + .10 * Math.sin(a * 9) + .06 * Math.sin(a * 17 + 2)); p.setXYZ(i, Math.sign(x) * Math.pow(Math.abs(x), .7) * k * .62, Math.max(0, y * .9 + .9) * 1.0, Math.sign(z) * Math.pow(Math.abs(z), .7) * k * .5); } g.computeVertexNormals(); return g; })();
  h.own.sheet = { scene: new T.Mesh(sheet, paint(0xb9b3a4, .95, 0, { side: T.DoubleSide })) };
  for (let i = 0; i < 12; i++) {
    const z = i * LEN / 12 + 1.6, k = i % 6;
    if (k === 2) { h.put("vintage_grandfather_clock_01", z - .7, 4.5); h.put("sheet", z + .7, 4.0, { s: 1.15 }); h.put("bronze_whale_statue", z - 1.9, 4.2); }
    else if (k === 5) { h.put("colossus", z, 4.2, { ry: -H + .4 }); h.put("wooden_crate_02", z + 1.7, 3.9, { ry: .3 }); h.put("cat", z - 1.4, 3.7, { ry: -1.2 }); }
    else { h.put("steel_frame_shelves_03", z, 4.5, { s: 1 }); for (const y of [.12, .82, 1.5, 2.2]) for (let j = 0; j < 4; j++) if (h.rnd() < .8) h.put(h.rnd() < .65 ? "cardboard_box_01" : "antique_ceramic_vase_01", z - .85 + j * .56, 4.5, { y, ry: -H + h.R(-.3, .3), s: h.R(.85, 1.15) }); }
    if (k === 0) { h.put("wooden_crate_01", z + 1.9, 3.7, { ry: h.R(-.4, .4) }); h.put("wooden_crate_01", z + 1.9, 3.7, { y: .52, ry: h.R(-.4, .4), s: .8 }); }
    if (k === 1) h.put("hand_truck", z + 1.6, 3.6, { ry: -2 }); if (k === 3) h.put("industrial_storage_cart", z + 2.2, 3.5, { ry: .1 }); if (k === 4) h.put("old_military_crate", z + 1.9, 3.5, { ry: .3, y: .6 });
  }
  for (const z of [9, 37]) h.put("korean_fire_extinguisher_01", z, W - .2, { y: .9 });
  h.put("triceratops", 28, 4.3, { s: .8 });
  h.own.tube = { scene: new T.Mesh(new T.CylinderGeometry(.022, .022, 1.5, 8).rotateX(H), new T.MeshBasicMaterial({ color: new T.Color(4.4, 3.9, 3.0) })) }; h.own.shade = { scene: new T.Mesh(merge([block(.3, .05, 1.66), block(.02, 1.2, .02, 0, .05, -.6), block(.02, 1.2, .02, 0, .05, .6)]), paint(0x56605c, .5, .4, { side: T.DoubleSide })) };
  for (let i = 0; i < 7; i++) { const z = i * 8 + 4; for (const o of [-.07, .07]) h.put("tube", z, 2.4 + o, { y: 3.72, ry: 0 }); h.put("shade", z, 2.4, { y: 3.76, ry: 0 }); h.lamp(z, 2.3, 3.4, W, { tone: [.36, .29, .18], w: 4.4, hgt: 5 }); }
  // Overhead: joists, a fat silver duct, pipes and a tray of cables, all running his way.
  h.own.joist = { scene: new T.Mesh(merge([block(18, .34, .07, -2), block(18, .05, .26, -2), block(18, .05, .26, -2, .32)]), paint(0x9a5a3e, .6, .1, { emissive: 0x3a1f14, emissiveIntensity: .8 })) }; for (let i = 0; i < 20; i++) h.put("joist", i * 2.8 + .6, 0, { y: Y - .4, ry: 0 });
  const round = (d, y, r, m) => h.wall(Array.from({ length: 13 }, (_, i) => [d + r * Math.cos(i / 12 * TAU), y + r * Math.sin(i / 12 * TAU)]), m);
  round(.7, Y - .72, .27, paint(0xa9adab, .35, .8)); round(3.7, Y - .55, .08, pipe); round(3.45, Y - .55, .05, steel); round(-1.5, Y - .6, .09, pipe); round(-1.8, Y - .55, .05, steel); h.wall([[-.6, Y - .42], [-.6, Y - .55], [-.15, Y - .55], [-.15, Y - .42]], paint(0x33383a, .6, .5));
  h.own.collar = { scene: new T.Mesh(new T.CylinderGeometry(.3, .3, .06, 24, 1).rotateX(H), steel) }; for (let i = 0; i < 28; i++) h.put("collar", i * 2 + 1, .7, { y: Y - .72, ry: 0 });
  // A second tier on the racks, right up to the pipes.
  h.own.shelf2 = { scene: new T.Mesh(merge([block(.62, .05, 2.3), block(.05, 1.0, .05, -.29, 0, -1.12), block(.05, 1.0, .05, -.29, 0, 1.12)]), paint(0x4c5a60, .5, .5)) }; h.own.carton = { scene: new T.Mesh(merge([block(.46, .42, .5), block(.47, .425, .07)]), card) };
  for (let i = 0; i < 24; i++) { const z = i * LEN / 24 + 1; h.put("shelf2", z, 4.95, { y: 2.78, ry: 0 }); for (let j = 0; j < 4; j++) if (h.rnd() < .75) h.put("carton", z - .85 + j * .56, 4.95, { y: 2.83, ry: h.R(-.12, .12), s: h.R(.8, 1.1), sy: h.R(.7, 1.6) }); }
  ceiling(h, Y, 4, [1.7, 2.2], paint(0x6d706a, .95, 0, { emissive: 0x2a2620, emissiveIntensity: .7 }), { bars: [2, 2] });
  return finish(h, { power: 46, colour: 0xffe9c4, reach: 10 });
}

// ---- the aquarium: he has fallen in the big tank ----
const sandy = (x, z) => { const d = x - pathX(z); return -1.05 + .10 * wob(x * 1.4, z) + ss(2.2, 7, Math.abs(d)) * (.5 + .35 * wob(x * .5, z)) + .03 * Math.sin(x * 9 + z * TAU / LEN * 40 + 2 * wob(x, z)); };
export async function buildAquarium(scene) {
  const h = await hall(scene, { seed: 83, floor: "sand", kits: ["sea"], colour: 0x9ab4b0, scale: 2.6, wet: 1.2, height: sandy }), { G, tile, rnd, R } = h, W = 11;
  // The surface from below: bright where the lamps come through, folding all the time.
  const top = new T.MeshBasicMaterial({ color: 0x0a3440, side: T.DoubleSide, fog: false }); top.onBeforeCompile = s => { s.uniforms.t = wind; s.vertexShader = "varying vec3 vW;\n" + s.vertexShader.replace("#include <begin_vertex>", "#include <begin_vertex>\nvW = (modelMatrix * vec4(transformed, 1.)).xyz;");
    s.fragmentShader = `varying vec3 vW; uniform float t; ${CAUSTIC}\n` + s.fragmentShader.replace("#include <opaque_fragment>", "float off = length(vW - cameraPosition), c = caustic(vW.xz * 1.15, t) * smoothstep(26., 4., off); outgoingLight = mix(vec3(.02, .17, .22), vec3(.01, .085, .12), smoothstep(5., 22., off)) + vec3(.45, .95, .95) * c * c * .55;\n#include <opaque_fragment>"); };
  G.forEach(g => { const m = new T.Mesh(new T.PlaneGeometry(44, LEN).rotateX(-H).translate(3, 5.2, LEN / 2), top); m.frustumCulled = false; g.add(m); });
  // Beyond the rocks, the glass: the dark visitors' gallery, with its lamps left on.
  h.wall([[W, -2], [W, 6]], paint(0x04222b, .15)); h.own.bar = { scene: new T.Mesh(block(.3, 8, .5, 0, -2), paint(0x0b161a, .5)) }; for (let i = 0; i < 7; i++) h.put("bar", i * 8, W - .1, { ry: 0 });
  h.own.lampw = glow(1, 1, [.10, .34, .36]); for (let i = 0; i < 7; i++) h.put("lampw", i * 8 + 4, W - .3, { y: 2.2, s: 7 });
  // Rocks with weed and coral on them.
  const stone = (seed, r) => { const g = new T.SphereGeometry(1, 40, 28), p = g.attributes.position, c = []; for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), z = p.getZ(i), n = Math.sin(x * 2.3 + seed) * Math.sin(y * 2.9 + seed * 2) * .30 + Math.sin(z * 4.7 + x * 3 + seed) * .14 + Math.sin(x * 11 + y * 9) * Math.sin(z * 13 + seed) * .06, k = 1 + n; p.setXYZ(i, x * k * r, y * k * r * .8, z * k * r); const up = Math.max(0, y) * (.6 + .4 * Math.sin(x * 9 + z * 7 + seed)); c.push(.07 + up * .04, .08 + up * .13, .07 + up * .03); } g.setAttribute("color", new T.Float32BufferAttribute(c, 3)); g.computeVertexNormals(); return { scene: new T.Mesh(g, paint(0xffffff, .95, 0, { vertexColors: true })) }; };
  for (let k = 0; k < 3; k++) h.own["rock" + k] = stone(k * 3.1 + 1, 1);
  const kelp = () => { const p = [], c = [], n = [], q = []; for (let b = 0; b < 7; b++) { const a = rnd() * TAU, r = rnd() * .35, H0 = R(1.6, 3.4), w = R(.05, .10), f = rnd() * 6; for (let s = 0; s < 16; s++) for (const [k, o] of [[s, -1], [s, 1], [s + 1, 1], [s, -1], [s + 1, 1], [s + 1, -1]]) { const t = k / 16, ww = w * Math.sin(Math.min(1, t * 1.05 + .12) * 2.9) * (1 + .25 * Math.sin(k * 2.2)); p.push(Math.cos(a) * r + o * ww * Math.cos(f + t * 3), t * H0, Math.sin(a) * r + o * ww * Math.sin(f + t * 3)); n.push(-Math.sin(f + t * 3), .2, Math.cos(f + t * 3)); c.push(.10 + t * .16, .16 + t * .20, .03); } } const g = new T.BufferGeometry(); for (const [k, v] of [["position", p], ["normal", n], ["color", c]]) g.setAttribute(k, new T.Float32BufferAttribute(v, 3)); return { scene: new T.Mesh(g, foliage(paint(0xffffff, .6, 0, { vertexColors: true }), { sway: 7, height: 2.6, glow: .5 })) }; };
  const fan = (col, sp) => { const p = [], n = [], grow = (x, y, a, l, w, d) => { const X = x + Math.sin(a) * l, Y = y + Math.cos(a) * l, u = Math.cos(a) * w, v = -Math.sin(a) * w; for (const [ax, ay, az] of [[x - u, y - v, 0], [x + u, y + v, 0], [X + u * .7, Y + v * .7, 0], [x - u, y - v, 0], [X + u * .7, Y + v * .7, 0], [X - u * .7, Y - v * .7, 0]]) { p.push(ax, ay, az + Math.sin(ax * 9) * .05); n.push(0, .3, 1); } if (d) for (const s of d > 4 ? [-sp, 0, sp] : [-sp, sp]) grow(X, Y, a + s * (.7 + rnd() * .6), l * .80, w * .72, d - 1); }; grow(0, 0, 0, .16, .022, 6); const g = new T.BufferGeometry(); g.setAttribute("position", new T.Float32BufferAttribute(p, 3)); g.setAttribute("normal", new T.Float32BufferAttribute(n, 3)); return { scene: new T.Mesh(g, foliage(paint(col, .8), { sway: 1.2, height: 1, glow: .4 })) }; };
  Object.assign(h.own, { kelp0: kelp(), kelp1: kelp(), fan0: fan(0xb03a4a, .5), fan1: fan(0xd08a2a, .42), fan2: fan(0x7a4aa0, .55) });
  const at = (n, z, d, o = {}) => h.put(n, z, d, { ry: rnd() * TAU, ...o, y: sandy(pathX(z) + d, z) + (o.y || 0) });
  for (let i = 0; i < 26; i++) { const z = (i + rnd()) * LEN / 26, d = R(4.4, 9.5), s = R(.35, 1.3); at("rock" + i % 3, z, d, { s }); for (let k = 0; k < 2; k++) at(rnd() < .5 || d < 6.5 ? "fan" + (i + k) % 3 : "kelp" + k, z + R(-.7, .7), d - R(.2, .9) * s, { s: R(.6, 1.1), y: .1, ry: R(-.6, .6) - H }); }
  for (let i = 0; i < 20; i++) at("kelp" + i % 2, (i + rnd()) * LEN / 20, R(5.6, 10), { s: R(.8, 1.4) });
  for (let i = 0; i < 16; i++) at("fan" + i % 3, (i + rnd()) * LEN / 16, R(2.2, 3.4), { s: R(.35, .6), ry: -H + R(-.5, .5) });
  h.put("dutch_ship_large_01", 30, 7.6, { y: -.8, ry: .5, s: .17, tilt: .22 });
  h.done();
  // The fish: each swims its own slow line across the back of the tank, against or along with him.
  const swim = [], add = (n, count, spec) => { const p = h.find(n); if (!p) return; for (let i = 0; i < count; i++) { const o = p.scene.clone(); o.traverse(m => { if (m.isMesh) { m.castShadow = true; m.frustumCulled = false; swimming(m.material, n); } }); o.position.set(0, 0, 0); o.rotation.set(0, 0, 0); const g = new T.Group(); g.add(o); tile.root.add(g); swim.push({ g, n, off: i * spec.gap + spec.at, v: spec.v * (1 + i * .13), d: spec.d + i * spec.dd, y: spec.y + i * spec.dy, s: spec.s }); } };
  add("shark", 2, { at: 4, gap: 19, v: 1.7, d: 5.4, dd: 1.4, y: 1.9, dy: .7, s: 1.05 }); add("hammer", 1, { at: 16, gap: 0, v: 1.2, d: 7, dd: 0, y: 2.6, dy: 0, s: 1 }); add("turtle", 2, { at: 9, gap: 15, v: .9, d: 4.2, dd: 1.6, y: 2.3, dy: .5, s: .9 }); add("whale", 1, { at: 26, gap: 0, v: .7, d: 9.0, dd: 0, y: .2, dy: 0, s: .55 });
  // A shoal, as one mesh: every little fish keeps its place and flicks its tail.
  const N = 170, one1 = (() => { const g = new T.SphereGeometry(1, 10, 6), p = g.attributes.position; for (let i = 0; i < p.count; i++) { const z = p.getZ(i); p.setXYZ(i, p.getX(i) * .018, p.getY(i) * .045 * (1 + (z < -.6 ? (-.6 - z) * 3 : 0)), z * .12); } g.computeVertexNormals(); return g; })(), shoal = new T.InstancedMesh(one1, paint(0xe8a23a, .35, .3), N), dum = new T.Object3D(), seat = Array.from({ length: N }, () => [R(-1, 1), R(-.6, .6), R(-2.4, 2.4), rnd() * TAU]); shoal.frustumCulled = false; tile.root.add(shoal);
  let t = 0; tile.root.add(bubbles.mesh());
  return { ...tile, height: sandy, bed: -1.05, update(dt, st, { chips, dust, boulder }) {
    t += dt;
    for (const f of swim) { const z = st.z + ((f.off + t * f.v - st.z * .35) % 38 + 38) % 38 - 15, x = pathX(st.z) + f.d + Math.sin(t * .3 + f.off) * .5, w = Math.sin(t * 2.1 + f.off); f.g.position.set(x, f.y + Math.sin(t * .5 + f.off) * .25, z); f.g.rotation.set(0, (FACE[f.n] || 0) + w * .05, w * .04); f.g.scale.setScalar(f.s); }
    const cz = st.z + ((t * .9 - st.z * .4) % 30 + 30) % 30 - 10; seat.forEach(([x, y, z, a], i) => { const c = Math.sin(t * .8 + a) * .25; const two = i % 2; dum.position.set(pathX(st.z) + 3.4 + two * 1.8 + x + c, 1.5 + two * 1.3 + y + Math.sin(t + a) * .1, cz + two * 9 + z + Math.cos(t * .7 + a) * .3); dum.rotation.set(0, Math.sin(t * 11 + a) * .22 + .1, 0); dum.scale.setScalar(.8 + (i % 5) * .12); dum.updateMatrix(); shoal.setMatrixAt(i, dum.matrix); }); shoal.instanceMatrix.needsUpdate = true;
    if (st.v > .5) { const b = boulder.position; if (Math.random() < dt * 24) dust.puff(b.x + (Math.random() - .5) * 2, sandy(b.x, b.z) + .3, b.z + (Math.random() - .3) * 2, .8, 1.6); bubbles.from(b.x + (Math.random() - .5) * 2.4, b.y + (Math.random() - .3) * 1.4, b.z + (Math.random() - .5) * 2.4, dt * 34); bubbles.from(pathX(st.z) + (Math.random() - .5) * .3, .35, st.z + .5 + Math.random() * .3, dt * 12); }
    bubbles.update(dt);
  } };
}
/** Bends a swimmer from side to side, more towards the tail (the whale, up and down). */
function swimming(m, n) {
  if (m.userData.swims || n === "turtle") return; m.userData.swims = 1; const to = n === "shark" ? -1 : 1, L = { shark: 1.4, hammer: 1.8, whale: 5.5 }[n], amp = { shark: .16, hammer: .2, whale: .5 }[n];
  m.onBeforeCompile = s => { s.uniforms.wind = wind; s.vertexShader = "uniform float wind;\n" + s.vertexShader.replace("#include <begin_vertex>", `#include <begin_vertex>\n{ float k = clamp(.35 + position.x * ${(to / L).toFixed(3)}, 0., 1.4); transformed.${n === "whale" ? "y" : "z"} += sin(wind * ${n === "whale" ? "1.4" : "5."} - k * 2.6) * k * k * ${amp.toFixed(2)}; }`); };
  m.customProgramCacheKey = () => "swims" + n;
}
/** Strings of bubbles, wobbling up to the surface. */
const bubbles = (() => { let m, k = 0; const N = 140, L = [], o = new T.Object3D(); return {
  mesh() { if (!m) { m = new T.InstancedMesh(new T.SphereGeometry(1, 8, 6), new T.MeshStandardMaterial({ color: 0xcfeef0, roughness: .05, transparent: true, opacity: .45, envMapIntensity: 3 }), N); m.frustumCulled = false; o.scale.setScalar(0); o.updateMatrix(); for (let i = 0; i < N; i++) m.setMatrixAt(i, o.matrix); } return m; },
  from(x, y, z, n) { if (Math.random() < n) L[k++ % N] = { x, y, z, s: .012 + Math.random() ** 3 * .05, a: Math.random() * 9, t: 0 }; },
  update(dt) { if (!m) return; for (let i = 0; i < N; i++) { const b = L[i]; if (!b) continue; b.t += dt; b.y += dt * (.7 + b.s * 14); o.position.set(b.x + Math.sin(b.t * 7 + b.a) * .04, b.y, b.z + Math.cos(b.t * 6 + b.a) * .04); o.scale.setScalar(b.y > 5 ? 0 : b.s); o.updateMatrix(); m.setMatrixAt(i, o.matrix); } m.instanceMatrix.needsUpdate = true; } }; })();
const FACE = { shark: -H, hammer: H, turtle: H, whale: H };
/** Light through moving water: bright threads that wander and cross. Shared by the surface and by everything lit under it. */
export const CAUSTIC = `float caustic(vec2 p, float t){ mat2 m = mat2(.8, .6, -.6, .8); float a = 1.; vec2 q = p; for (int i = 0; i < 3; i++) { q = m * q * 1.25 + vec2(sin(q.y * 1.7 + t * .7 + float(i)), cos(q.x * 1.5 - t * .6)) * .55; a = min(a, abs(sin(q.x) * .5 + sin(q.y + t * .25) * .5)); } return pow(1. - a, 7.); }`;

// ---- the Space Hall: a moon you can drive across, under a black ceiling full of stars ----
const CRATERS = [[7, 9, 2.6], [20, 6.5, 1.7], [31, 12, 3.6], [44, 7.5, 2.2], [52, 14, 3.2], [14, 17, 4], [38, 5.6, 1.1], [3, 5.2, .9], [27, 5.4, .8]];
const lunar = (x, z) => { const d = Math.abs(x - pathX(z)); let y = ss(2, 5, d) * (.16 + .16 * wob(x * .7, z)) + ss(7, 26, d) * (1.1 + wob(x * .16, z) * .9) - .045 * Math.exp(-Math.pow((d - .75) / .2, 2)) + .012 * wob(x * 2.3, z);
  if (x > pathX(z)) for (const [cz, cd, r] of CRATERS) { let dz = Math.abs(z - cz); dz = Math.min(dz, LEN - dz); const q = Math.hypot(dz, x - cd) / r; if (q < 1.7) y += (q < 1 ? (q * q - .75) * .42 : .105 * Math.exp(-Math.pow((q - 1) * 2.6, 2))) * r * .5; } return y; };
export async function buildSpace(scene) {
  const tile = tiles(scene), { G } = tile, rnd = mulberry32(1969), R = (a, b) => a + rnd() * (b - a);
  const [[g], [rocks], earthMap] = await Promise.all([kit("museum", ["space"]), kit("museum", ["rocks"]), ASSETS.tex("museum/earth.webp", { srgb: true }), ground(G, { dir: "museum/tex/", names: ["moon", "moon"], heights: false, height: lunar, scale: 3.2, colour: 0xb9b6b0, reach: 60, flat: 2.2, wet: 1.1 })]);
  const lots = tile.lots = {}, put = (n, z, d, { y = 0, ry = -H, s = 1, tilt = 0 } = {}) => { const x = pathX(z) + d; (lots[n] ||= []).push(mat(x, lunar(x, z) + y, z, ry, s, tilt)); }, own = {}, frame = paint(0x3a4046, .4, .7);
  put("capsule", 9, 5.0, { y: -.05, ry: .6, s: 1.15 }); put("suit", 17.2, 6.6, { ry: -H + .3 }); put("suit", 22.4, 7.6, { ry: -H - .5 }); put("sputnik", 33, 4.6, { y: 1.5, ry: .4, s: .9 }); put("capsule", 47, 6.6, { y: -.05, ry: 2.4, s: 1.15 }); put("suit", 41, 6.9, { ry: -H + .1 });
  tile.find = n => piece(g, n);
  const pole = new T.CylinderGeometry(.02, .02, 3.2, 8).translate(0, 1.6, 0); own.pole = { scene: new T.Mesh(pole, frame) }; put("pole", 33, 4.6);
  // The lights that make it day: a truss across the hall every fourteen metres, lamps burning.
  const bars = []; for (const y of [0, .5]) for (const z of [0, .5]) bars.push(block(44, .05, .05, 6, y, z)); for (let i = 0; i < 44; i++) bars.push(new T.BoxGeometry(.03, .72, .03).rotateZ(i % 2 ? .75 : -.75).translate(-15.5 + i, .27, i % 4 < 2 ? 0 : .5)); own.truss = { scene: new T.Mesh(merge(bars), frame) };
  const cans = [], discs = []; for (let i = 0; i < 9; i++) { cans.push(new T.CylinderGeometry(.16, .22, .42, 14).rotateX(-.5).translate(-12 + i * 4.4, -.32, .25)); discs.push(new T.CircleGeometry(.19, 18).rotateX(H - .5).translate(-12 + i * 4.4, -.52, .36)); } own.cans = { scene: new T.Mesh(merge(cans), paint(0x15181b, .5, .5)) }; own.discs = { scene: new T.Mesh(merge(discs), new T.MeshBasicMaterial({ color: new T.Color(9, 9, 8.6), side: T.DoubleSide })) };
  for (let i = 0; i < 4; i++) for (const n of ["truss", "cans", "discs"]) (lots[n] ||= []).push(mat(0, 7.6, i * 14 + 5, 0, 1));
  put("x1", 26, 8.5, { y: 4.1, ry: -.35, tilt: -.12 });
  if (rocks) { const grey = {}; for (const k of "abc") { const p = piece(rocks, "rock_" + k); if (!p) continue; p.scene = p.scene.clone(true); p.scene.traverse(o => { if (o.isMesh) { o.material = o.material.clone(); o.material.color.setRGB(.95, .95, 1); o.material.map = null; o.material.color.setRGB(.24, .235, .225); } }); own["rock" + k] = p; } for (let i = 0; i < 90; i++) { const z = R(0, LEN), s = .05 + Math.pow(rnd(), 4) * .9; put("rock" + "abc"[i % 3], z, 2.5 + Math.pow(rnd(), 1.6) * 24, { y: -.1 * s, ry: rnd() * TAU, s }); } }
  for (const [n, m] of Object.entries(lots)) { const p = own[n] || piece(g, n); p && scatter(G, p, m, n === "discs" ? { cast: false, receive: false } : {}); }
  // The far wall is painted black and pricked with lights; the planets hang in front of it.
  const far = new T.Group(), sky = new T.Mesh(new T.SphereGeometry(120, 48, 24), new T.ShaderMaterial({ side: T.BackSide, depthWrite: false, vertexShader: "varying vec3 d; void main(){ d = position / 120.; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }",
    fragmentShader: `varying vec3 d; float h(vec3 p){ p = fract(p * .3183 + .1); p *= 17.; return fract(p.x * p.y * p.z * (p.x + p.y + p.z)); } float n(vec3 p){ vec3 i = floor(p), f = fract(p); f = f*f*(3.-2.*f); return mix(mix(mix(h(i),h(i+vec3(1,0,0)),f.x),mix(h(i+vec3(0,1,0)),h(i+vec3(1,1,0)),f.x),f.y),mix(mix(h(i+vec3(0,0,1)),h(i+vec3(1,0,1)),f.x),mix(h(i+vec3(0,1,1)),h(i+vec3(1,1,1)),f.x),f.y),f.z); }
      void main(){ vec3 p = d * 190., i = floor(p), f = fract(p) - .5; float r = h(i), s = smoothstep(.22, .0, length(f)) * step(.982, r); float band = exp(-pow((d.y - .30 - d.z * .25) * 4.2, 2.)); float cl = n(d * 5.) * .6 + n(d * 13.) * .3 + n(d * 31.) * .15; vec3 c = vec3(.004, .006, .012) + vec3(.050, .045, .075) * band * smoothstep(.35, .9, cl) + mix(vec3(1., .8, .6), vec3(.7, .85, 1.), h(i + 3.)) * s * (1. + 5. * h(i + 9.)) * (1. + band); gl_FragColor = vec4(c, 1.); }` }));
  sky.frustumCulled = false; far.add(sky); const ball = (r, m, x, y, z) => { const o = new T.Mesh(new T.SphereGeometry(r, 48, 32), m); o.position.set(x, y, z); o.frustumCulled = false; far.add(o); return o; };
  const world = ball(9, new T.MeshStandardMaterial({ map: earthMap, roughness: .8 }), 62, 19, 10); world.rotation.set(.2, 2.2, -.3);
  const c = document.createElement("canvas"); c.width = 8; c.height = 256; const x = c.getContext("2d"); for (let y = 0; y < 256; y++) { const k = .55 + .2 * Math.sin(y * .13) + .12 * Math.sin(y * .37 + 1) + .06 * Math.sin(y * .9); x.fillStyle = `rgb(${220 * k + 30},${180 * k + 25},${120 * k + 20})`; x.fillRect(0, y, 8, 1); } const bands = new T.CanvasTexture(c); bands.colorSpace = T.SRGBColorSpace;
  const saturn = ball(4.2, new T.MeshStandardMaterial({ map: bands, roughness: .9 }), 58, 25, -30), ring = new T.Mesh(new T.RingGeometry(5.4, 9, 90, 1), new T.MeshStandardMaterial({ color: 0xb59a70, side: T.DoubleSide, transparent: true, opacity: .75, roughness: .9 })); ring.rotation.x = 1.25; ring.frustumCulled = false; saturn.add(ring); saturn.rotation.z = .35; tile.root.add(far);
  return { ...tile, far, height: lunar, update(dt, st, { dust, chips }) { world.rotation.y += dt * .03; if (st.v < 4) return;
    for (let i = 0; i < 2; i++) if (Math.random() < dt * 36) dust.puff(pathX(st.z - 1.1) + (Math.random() < .5 ? -.75 : .75), .12, st.z - 1.2 - Math.random() * .4, .6 + Math.random() * .6, 1.3);
    if (Math.random() < dt * 30) chips.throwUp(pathX(st.z - 1.1) + (Math.random() < .5 ? -.75 : .75), .05, st.z - 1.1, 4, .5); } };
}

// ---- out on the roof, with the sun coming up over the harbour ----
export async function buildRoof(scene) {
  const h = await hall(scene, { seed: 97, floor: "roof", kits: ["rooftop"], colour: 0xb8aca0, scale: 3.4, wet: 1, height: flat, open: true, reach: 7.4 }), { G, tile, rnd, R } = h, W = 6.6, stone = await surface("stone", { color: 0xb8a892, s: 2.4 }), lead = paint(0x5a6266, .5, .5), white = paint(0xc9c4ba, .7);
  h.wall([[W, -3], [W, .95], [W - .12, .98], [W - .12, 1.12], [W + .5, 1.12], [W + .5, -14]], stone); h.own.pier = { scene: new T.Mesh(merge([block(.62, 1.5, .62, 0, 0, 0, 2.4), block(.78, .14, .78, 0, 1.5), lathe([[.0, 1.64], [.26, 1.66], [.13, 1.76], [.30, 1.98], [.27, 2.2], [.09, 2.36], [.05, 2.5], [0, 2.52]])]), stone) }; for (let i = 0; i < 8; i++) h.put("pier", i * 7 + 2, W + .18);
  // Lanterns over the galleries below, still lit.
  const pane = new T.MeshBasicMaterial({ color: new T.Color(1.05, .66, .32) }), roofl = (() => { const s = new T.Shape([[-1.1, 0], [1.1, 0], [0, .85]].map(p => new T.Vector2(...p))); return new T.ExtrudeGeometry(s, { depth: 3.4, bevelEnabled: false }).translate(0, .5, -1.7); })(), ribs = []; for (let i = 0; i <= 6; i++) for (const s of [-1, 1]) ribs.push(new T.BoxGeometry(1.42, .06, .05).rotateZ(-s * .658).translate(s * .55, .94, -1.7 + i * 3.4 / 6)); ribs.push(block(.12, .1, 3.5, 0, 1.31), block(2.3, .5, 3.6)); h.own.light = group([roofl, pane], [merge(ribs), white]);
  for (const z of [7, 24, 41]) { h.put("light", z, 4.2, { ry: 0 }); h.spots.push([pathX(z) + 3.2, 1.6, z]); }
  h.own.vent = { scene: new T.Mesh(merge([lathe([[.16, 0], [.16, .7], [.3, .72], [.3, .84], [0, .98]], 16)]), lead) }; h.own.stack = { scene: new T.Mesh(merge([block(.8, 1.7, 1.6, 0, 0, 0, 2.4), block(.95, .14, 1.75, 0, 1.7), ...[-.5, 0, .5].map(z => lathe([[.13, 1.84], [.11, 2.3], [.14, 2.32], [.14, 2.38]], 12).translate(0, 0, z))]), stone) };
  for (const z of [15.5, 33, 50]) { h.put("exterior_aircon_unit", z, 4.6, { y: .34, s: 1.2 }); h.put("vent", z + 2.6, 3.8); h.put("vent", z - 2.4, 4.9, { s: .8 }); } h.put("stack", 18.5, 5.4, { ry: 0 }); h.put("stack", 46.5, 5.4, { ry: 0 }); h.own.pole = group([lathe([[.07, 0], [.045, 5.2], [.09, 5.24], [.09, 5.34], [0, 5.4]], 12), white]); h.put("pole", 36, 5.6);
  // The city below: roofs and lit windows, thinning out towards the water.
  const c = document.createElement("canvas"); c.width = c.height = 1024; const x = c.getContext("2d"); x.fillStyle = "#5b5049"; x.fillRect(0, 0, 1024, 1024);
  for (let i = 0; i < 5200; i++) { x.fillStyle = `rgba(${rnd() < .5 ? "20,14,12" : "190,160,140"},.07)`; x.fillRect((rnd() * 128 | 0) * 8, (rnd() * 170 | 0) * 6, 16, 5); }   // brick
  const gl = document.createElement("canvas"); gl.width = gl.height = 1024; const y2 = gl.getContext("2d"); y2.fillStyle = "#000"; y2.fillRect(0, 0, 1024, 1024);
  for (let j = 0; j < 8; j++) { x.fillStyle = "#8a7c6c"; x.fillRect(0, j * 128 + 118, 1024, j % 4 ? 3 : 10); x.fillStyle = "rgba(0,0,0,.35)"; x.fillRect(0, j * 128 + (j % 4 ? 121 : 128), 1024, 4); for (let i = 0; i < 8; i++) {
    const X = i * 128 + 36, Yy = j * 128 + 22, on = rnd() < .17, w = 54, hh = 84; x.fillStyle = "#9a8b79"; x.fillRect(X - 7, Yy - 10, w + 14, 9); x.fillRect(X - 9, Yy + hh, w + 18, 7); x.fillStyle = "rgba(0,0,0,.4)"; x.fillRect(X - 5, Yy + hh + 7, w + 10, 5);
    const g = x.createLinearGradient(0, Yy, 0, Yy + hh); g.addColorStop(0, on ? "#ffd694" : "#2a3444"); g.addColorStop(1, on ? "#c98a45" : "#151a22"); x.fillStyle = g; x.fillRect(X, Yy, w, hh); if (on) { y2.fillStyle = rnd() < .5 ? "#a87236" : "#7a5630"; y2.fillRect(X, Yy, w, hh); }
    if (rnd() < .5) for (const q of [x, on && y2]) if (q) { q.fillStyle = on ? "#7a4a26" : "#39404a"; q.fillRect(X, Yy, 12, hh); q.fillRect(X + w - 12, Yy, 12, hh); }   // curtains
    for (const q of [x, y2]) { q.fillStyle = q === x ? "#d8cfc0" : "#000"; q.fillRect(X + w / 2 - 2, Yy, 4, hh); q.fillRect(X, Yy + hh / 2 - 2, w, 4); } } }
  const texture = q => { const m = new T.CanvasTexture(q); m.wrapS = m.wrapT = T.RepeatWrapping; m.colorSpace = T.SRGBColorSpace; m.anisotropy = 4; return m; };
  const town = new T.MeshStandardMaterial({ map: texture(c), emissiveMap: texture(gl), emissive: 0xffffff, emissiveIntensity: .8, roughness: .85, color: 0x6c7088 }), tops = paint(0x343644, .9), trim = paint(0x5c5c6c, .85), b1 = [], b2 = [], b3 = [];
  // Near roofs sit well below the parapet, so he always has open sky behind him; the skyline climbs further off.
  for (let i = 0; i < 64; i++) { const d = 15 + Math.pow(rnd(), 1.2) * 74, z = R(0, LEN), w = R(6, 12), l = R(6, 11), t = d < 34 ? -R(3.5, 8) : -R(1, 6) - d * .06 + (rnd() < .3 ? R(5, 13) : 0);
    b1.push(block(w, 30, l, d, t - 30, z, 13)); b3.push(block(w + .7, .35, l + .7, d, t - .1, z), block(w + .3, .5, l + .3, d, t + .25, z));
    if (rnd() < .55) b2.push(new T.CylinderGeometry(.35 * w, .72 * w, 2.6, 4, 1).rotateY(Math.PI / 4).scale(1, 1, l / w).translate(d, t + 2, z)); else b2.push(block(w * .4, 1.6, 2.5, d, t + .6, z), lathe([[0, 0], [.9, 0], [.9, 1.5], [0, 2.1]], 12).translate(d + w * .25, t + 1.4, z + l * .25));
    for (let k = 0; k < 2; k++) { const cz = z + (k ? .36 : -.36) * l; b3.push(block(1.1, 2.6, .8, d - w * .3, t + .6, cz)); for (const o of [-.28, .28]) b2.push(block(.24, .5, .24, d - w * .3 + o, t + 3.2, cz)); } }
  for (const [geo, m] of [[b1, town], [b2, tops], [b3, trim]]) scatter(G, { scene: new T.Mesh(merge(geo), m) }, one, { cast: false });
  h.done(); const lights = lamps(tile, h.spots, { colour: 0xffc070, power: 14, reach: 7 });
  return { ...tile, far: await horizon(tile.root, "museum/dawn.webp", 1.15, 4, .35), height: (x, z) => x - pathX(z) > W ? -14 : 0, update(dt, st, { dust }) { lights(st.z); if (st.v > 4 && Math.random() < dt * 14) dust.puff(pathX(st.z) + (Math.random() - .5) * 1.4, .1, st.z - .8, .4, .9); } };
}
