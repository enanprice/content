// The jungle: a 56 m stretch of rainforest path, laid end to end three times and leap-frogged ahead of the
// explorer. Every piece is a photo scan (assets3d/CREDITS.md); foliage sways and lets sunlight through.
import * as T from "./three.js";
import { ASSETS } from "./gl-assets.js";
import { mulberry32 } from "../shared/rng.js";

const LEN = 56, TAU = Math.PI * 2;
const ss = (a, b, x) => { const k = Math.min(1, Math.max(0, (x - a) / (b - a))); return k * k * (3 - 2 * k); };
/** The path winds gently; it repeats every tile so the ends always meet. */
export const pathX = z => 0.85 * Math.sin(z / LEN * TAU) + 0.35 * Math.sin(z / LEN * TAU * 2 + 1);
const wob = (x, z) => Math.sin(x * .9 + 2 * Math.sin(z / LEN * TAU * 3)) * .5 + Math.sin(z / LEN * TAU * 7 + x * 1.7) * .3 + Math.sin(z / LEN * TAU * 17 - x * 2.9) * .2;
const half = z => 2.35 + 0.35 * Math.sin(z / LEN * TAU * 5) + 0.2 * Math.sin(z / LEN * TAU * 11);
export function heightAt(x, z) {
  const d = Math.abs(x - pathX(z)), h = half(z);
  return ss(h - .5, h + 2.2, d) * (0.34 + 0.18 * wob(x, z)) + ss(4, 15, d) * (x < pathX(z) ? .12 : 1) * (2.2 + wob(x * .4, z) * .7)
    + 0.022 * wob(x * 2.3, z) - 0.035 * Math.exp(-Math.pow((d - .75) / .3, 2));
}

const wind = { value: 0 };
/** Where the boulder and the explorer touch the ground, so the path darkens under them. */
export const touch = { ball: { value: new T.Vector4(0, 0, 0, 1) }, feet: { value: new T.Vector3() } };
/** Sway in the wind, and glow when the sun is behind the leaf. */
function foliage(m, { sway = 1, glow = 0.55, height = 1 } = {}) {
  m.side = T.DoubleSide; m.transparent = false; m.alphaTest = m.alphaTest || 0.4; m.alphaToCoverage = true;
  const vert = s => { s.uniforms.wind = wind; s.vertexShader = "uniform float wind;\n" + s.vertexShader.replace("#include <begin_vertex>", `#include <begin_vertex>
    { vec3 o = vec3(0.); 
      #ifdef USE_INSTANCING
      o = instanceMatrix[3].xyz;
      #endif
      float k = clamp(position.y / ${height.toFixed(2)}, 0., 1.5), f = wind * 1.3 + o.x * .7 + o.z * .5; k *= k;
      transformed.x += (sin(f) * .05 + sin(f * 3.1 + position.z * 3.) * .018) * k * ${sway.toFixed(2)};
      transformed.z += (cos(f * .8) * .04 + sin(f * 4.3 + position.x * 5.) * .014) * k * ${sway.toFixed(2)}; }`); };
  m.onBeforeCompile = s => { vert(s); s.fragmentShader = s.fragmentShader.replace("#include <lights_fragment_maps>", `
    #if NUM_DIR_LIGHTS > 0
    { vec3 L = directionalLights[0].direction; float back = max(0., -dot(geometryNormal, L)) * .7 + pow(max(0., -dot(geometryViewDir, L)), 4.) * .6;
      float sh = 1.;
      #if defined(USE_SHADOWMAP) && NUM_DIR_LIGHT_SHADOWS > 0
      sh = receiveShadow ? getShadow(directionalShadowMap[0], directionalLightShadows[0].shadowMapSize, directionalLightShadows[0].shadowIntensity, directionalLightShadows[0].shadowBias, directionalLightShadows[0].shadowRadius, vDirectionalShadowCoord[0]) : 1.;
      #endif
      reflectedLight.directDiffuse += directionalLights[0].color * diffuseColor.rgb * vec3(.95, 1.15, .45) * back * sh * ${(glow / Math.PI).toFixed(3)}; }
    #endif
    #include <lights_fragment_maps>`); };
  m.customProgramCacheKey = () => `leaf${sway}${glow}${height}`;
  return m;
}

async function ground(G) {
  const t = n => ASSETS.tex(`jungle/ground/${n}.webp`, { srgb: n.endsWith("albedo"), aniso: 12 });
  const [pa, pn, pr, ph, va, vn, vr, vh] = await Promise.all(["path_albedo", "path_normal", "path_arm", "path_height", "verge_albedo", "verge_normal", "verge_arm", "verge_height"].map(t));
  const NX = 150, NZ = 160, WD = 44, geo = new T.PlaneGeometry(WD, LEN, NX, NZ).rotateX(-Math.PI / 2).translate(0, 0, LEN / 2);
  const p = geo.attributes.position, mask = new Float32Array(p.count), uv = geo.attributes.uv;
  for (let i = 0; i < p.count; i++) {
    let x = p.getX(i); const z = p.getZ(i); x = Math.sign(x) * Math.pow(Math.abs(x) / 22, 1.7) * 22;   // finer near the path
    p.setX(i, x); p.setY(i, heightAt(x, z)); uv.setXY(i, x / 2.8, z / 2.8);
    mask[i] = ss(half(z) - .75, half(z) + .7, Math.abs(x - pathX(z)) + wob(x * 3, z) * .35);
  }
  geo.setAttribute("mask", new T.BufferAttribute(mask, 1)); geo.computeVertexNormals();
  const m = new T.MeshStandardMaterial({ map: pa, normalMap: pn, roughnessMap: pr, roughness: 1, metalness: 0 });
  m.normalScale.setScalar(1.25);
  m.onBeforeCompile = s => {
    Object.assign(s.uniforms, { ball: touch.ball, feet: touch.feet, va: { value: va }, vn: { value: vn }, vr: { value: vr }, ph: { value: ph }, vh: { value: vh } });
    s.vertexShader = "attribute float mask; varying float vMask; varying vec2 vG; varying vec3 vW;\n" + s.vertexShader.replace("#include <begin_vertex>", "#include <begin_vertex>\nvMask = mask; vG = uv; vW = (modelMatrix * vec4(transformed, 1.)).xyz;");
    s.fragmentShader = "varying float vMask; varying vec2 vG; varying vec3 vW; uniform vec4 ball; uniform vec3 feet; uniform sampler2D va, vn, vr, ph, vh; float gK; vec3 gArm;\n" + s.fragmentShader
      .replace("#include <map_fragment>", `
        vec2 g2 = mat2(.8, -.6, .6, .8) * vG * .37 + .31;
        float big = texture2D(ph, vG * .11).r, hp = texture2D(ph, vG).r, hv = texture2D(vh, vG).r;
        gK = smoothstep(-.12, .12, (vMask - .5) * 1.5 + (hv - hp) * .55);
        vec3 aP = mix(texture2D(map, vG).rgb, texture2D(map, g2).rgb, smoothstep(.35, .65, big) * .6), aV = mix(texture2D(va, vG).rgb, texture2D(va, g2).rgb, smoothstep(.4, .7, big) * .5);
        diffuseColor.rgb *= mix(aP, aV, gK) * mix(.82, 1.12, texture2D(vh, vG * .043).r);
        gArm = mix(texture2D(roughnessMap, vG).rgb, texture2D(vr, vG).rgb, gK);`)
      .replace("#include <roughnessmap_fragment>", "float roughnessFactor = clamp(gArm.g * mix(.92, 1.05, big), .3, 1.);")
      .replace("#include <normal_fragment_maps>", `vec3 mapN = mix(texture2D(normalMap, vG).xyz, texture2D(vn, vG).xyz, gK) * 2. - 1.; mapN.xy *= normalScale; normal = normalize(tbn * mapN);`)
      .replace("#include <aomap_fragment>", "vec3 tb = ball.xyz - vW; float d2 = dot(tb, tb), sky = 1. - clamp(normalize(tb).y, 0., 1.) * min(1., ball.w * ball.w / d2) * .97; vec2 tf = (feet.xz - vW.xz); sky *= 1. - .45 * exp(-dot(tf, tf) * 7.) * exp(-feet.y * 3.); float core = 1. - .8 * smoothstep(1.05, .15, length(tb.xz)) * step(ball.y, 3.); reflectedLight.directDiffuse *= core; reflectedLight.indirectDiffuse *= gArm.r * sky * core; reflectedLight.indirectSpecular *= gArm.r;");
  };
  G.forEach(g => { const mesh = new T.Mesh(geo, m); mesh.receiveShadow = true; g.add(mesh); });
}

/** The leaf canopy overhead, seen only through the light it lets past: it casts the dapple and the beams. */
function canopyShade(G, rnd) {
  const c = document.createElement("canvas"); c.width = c.height = 1024; const x = c.getContext("2d");
  const leaf = (px, py, s, a) => { x.save(); x.translate(px, py); x.rotate(a); x.beginPath(); x.moveTo(0, -s); x.quadraticCurveTo(s * .45, 0, 0, s); x.quadraticCurveTo(-s * .45, 0, 0, -s); x.fill(); x.restore(); };
  x.fillStyle = "#000";
  for (let i = 0; i < 330; i++) { const cx = rnd() * 1024, cy = rnd() * 1024; if (Math.sin(cx / 1024 * TAU * 2 + 1) + Math.sin(cy / 1024 * TAU * 3) + Math.sin((cx + cy) / 1024 * TAU) > .75) continue; const n = 8 + rnd() * 16, sp = 20 + rnd() * 44;
    for (let j = 0; j < n; j++) { const a = rnd() * TAU, d = Math.sqrt(rnd()) * sp, s = 7 + rnd() * 13; for (const ox of [-1024, 0, 1024]) for (const oy of [-1024, 0, 1024]) leaf(cx + Math.cos(a) * d + ox, cy + Math.sin(a) * d + oy, s, a + j); } }
  const t = new T.CanvasTexture(c); t.wrapS = t.wrapT = T.RepeatWrapping; t.repeat.set(4, 3);
  const m = new T.MeshBasicMaterial({ map: t, alphaTest: .5, side: T.DoubleSide, colorWrite: false, depthWrite: false });
  const geo = new T.PlaneGeometry(70, LEN).rotateX(-Math.PI / 2).translate(0, 12, LEN / 2);
  G.forEach(g => { const mesh = new T.Mesh(geo, m); mesh.castShadow = true; g.add(mesh); });
}

/** Instance every mesh of a model at the given matrices, in all three tiles. */
function scatter(G, gltf, mats, { leafy = null, cast = true, receive = true } = {}) {
  if (!mats.length) return;
  gltf.scene.updateMatrixWorld(true);
  gltf.scene.traverse(o => {
    if (!o.isMesh) return;
    if (leafy && !o.material.userData.leaf && (o.material.alphaTest || o.material.transparent || leafy.all)) { foliage(o.material, leafy); o.material.userData.leaf = 1; }
    let shared = null;
    for (const g of G) {
      const im = new T.InstancedMesh(o.geometry, o.material, mats.length);
      if (!shared) { mats.forEach((m, i) => im.setMatrixAt(i, m.clone().multiply(o.matrixWorld))); shared = im.instanceMatrix; } else im.instanceMatrix = shared;
      im.castShadow = cast; im.receiveShadow = receive; im.computeBoundingSphere(); g.add(im);
    }
  });
}
const mat = (x, y, z, ry, s, tilt = 0, sy = s) => new T.Matrix4().compose(new T.Vector3(x, y, z), new T.Quaternion().setFromEuler(new T.Euler(tilt, ry, tilt * .6)), new T.Vector3(s, sy, s));

/** What's left of a temple beside the path: columns, a broken arch, a carved face, steps, all half swallowed. */
function ruin(G, rnd, ruins) {
  if (!ruins) return;
  const by = {}, H = Math.PI / 2, put = (n, z, d, ry, s = 1, tilt = 0, sink = .12) => { const x = pathX(z) + half(z) + d; (by[n] ||= []).push(mat(x, heightAt(x, z) - sink, z, ry, s, tilt)); };
  put("column_a", 9, 1.5, .4); put("column_b", 12.4, 1.7, 1.2); put("wall_a", 15.5, 2.6, -H, 1.05); put("arch_a", 21, 2.8, -H + .06, 1.05); put("face_a", 27, 2.5, -H, 1.15, .05, .3); put("column_a", 24, 1.3, 2.2, .92, .1); put("stairs_a", 33, 3.2, -H); put("column_b", 30.4, 1.4, .3); put("wall_a", 38, 4.4, -H + .15, 1.1); put("column_a", 48, 2.2, 1, 1.05, -.12);
  for (let i = 0; i < 11; i++) put("block_a", 7 + rnd() * 34, .5 + rnd() * 3, rnd() * TAU, .5 + rnd() * .6, rnd() * .5 - .25, .1);
  for (let i = 0; i < 9; i++) { const z = 10 + rnd() * 26, x = pathX(z) + (rnd() - .5) * 3.6; (by.paving_a ||= []).push(mat(x, heightAt(x, z) - .14, z, rnd() * TAU, .6 + rnd() * .4)); }
  for (const [n, m] of Object.entries(by)) { const p = piece(ruins, n); p && scatter(G, p, m); }
}

/** Pick one named piece out of a kit file. */
const piece = (g, n) => { const o = g && g.scene.getObjectByName(n); return o ? { scene: o } : null; };

/** Lay out the tile. The camera is on the -x side, so tall things stand on the far (+x) side only. */
function plant(G, rnd, { plants, trunks, rocks, log }, phone) {
  if (!plants) return;
  const lots = {}, dens = phone ? .6 : 1;
  const put = (n, x, z, s, tilt = 0, dy = 0) => (lots[n] ||= []).push(mat(x, heightAt(x, z) + dy, z, rnd() * TAU, s, tilt));
  const pick = a => a[Math.floor(rnd() * a.length)], R = (a, b) => a + rnd() * (b - a);
  const edge = (z, side, d) => pathX(z) + side * (half(z) + d);
  for (let i = 0; i < 520 * dens; i++) { const z = R(0, LEN), sd = rnd() < .62 ? 1 : -1; put(sd < 0 ? "groundleaf_a" : pick(["grass_a", "groundleaf_a", "groundleaf_a", "fern_b"]), edge(z, sd, Math.pow(rnd(), 1.7) * (sd > 0 ? 7 : 2.5) + (sd > 0 ? -.35 : .3)), z, R(.6, 1.15), R(-.15, .15), -.02); }
  for (let i = 0; i < 210 * dens; i++) { const z = R(0, LEN); put(pick(["fern_a", "fern_b", "calathea_a", "birdsnest_a", "shrub_a", "shrub_b"]), edge(z, 1, .7 + Math.pow(rnd(), 1.3) * 11), z, R(.8, 1.5), R(-.1, .1), -.04); }
  for (let i = 0; i < 40 * dens; i++) { const z = R(0, LEN); put(pick(["fern_a", "fern_b", "calathea_a"]), edge(z, -1, 1.1 + rnd() * 1.4), z, R(.4, .6), 0, -.05); }  // low plants between lens and path
  for (let i = 0; i < 80 * dens; i++) { const z = R(0, LEN); put(pick(["bigleaf_a", "bigleaf_b", "pachira_a", "palm_a", "shrub_b"]), edge(z, 1, 2.6 + rnd() * 13), z, R(.9, 1.6), R(-.08, .08), -.05); }
  // Trees: big ones spaced out near the path, thinner ones filling the depth.
  const T3 = {}; const tree = (n, x, z, s) => (T3[n] ||= []).push(mat(x, heightAt(x, z) - .25, z, rnd() * TAU, s, R(-.07, .07)));
  for (let i = 0; i < 9; i++) { const z = (i + R(-.3, 1.2)) * LEN / 9; tree(i % 2 ? "trunk_a" : "trunk_b", edge(z, 1, R(2.6, 6)), z, R(.8, 1.15)); }
  for (let i = 0; i < 40; i++) { const z = R(0, LEN); tree(pick(["trunk_c", "trunk_c", "trunk_a", "trunk_b"]), edge(z, 1, 7 + Math.sqrt(rnd()) * 17), z, R(.55, 1.6)); }
  for (let i = 0; i < 16; i++) { const z = R(0, LEN); tree("trunk_c", edge(z, -1, R(9, 18)), z, R(.9, 1.3)); }
  for (let i = 0; i < 120 * dens; i++) { const z = R(0, LEN), x = pathX(z) + R(4, 24); (lots[pick(["canopy_a", "canopy_b", "canopy_c", "palmcrown_a"])] ||= []).push(mat(x, Math.max(R(4.6, 11), 9.5 - (x - pathX(z)) * .45), z, rnd() * TAU, R(1, 1.9), R(-.3, .3))); }
  for (let i = 0; i < 12; i++) { const z = R(0, LEN), x = pathX(z) + R(5, 15); (lots[pick(["vine_a", "vine_curtain_a"])] ||= []).push(mat(x, R(5, 9), z, rnd() * TAU, R(.9, 1.4))); }
  for (let i = 0; i < 12; i++) { const z = R(0, LEN), x = pathX(z) + R(4, 12); (T3.liana_a ||= []).push(mat(x, R(4.2, 7), z, R(-.6, .6) + Math.PI / 2, R(.9, 1.5))); }
  const stones = {};
  for (let i = 0; i < 46; i++) { const z = R(0, LEN), s = R(.35, 1.25), sd = i % 5 ? 1 : -1; (stones[pick(["rock_a", "rock_b", "rock_c"])] ||= []).push(((x) => mat(x, heightAt(x, z) - .1 * s, z, rnd() * TAU, sd > 0 ? s : s * .45, R(-.15, .15)))(edge(z, sd, R(.6, sd > 0 ? 9 : 2)))); }
  for (let i = 0; i < 60; i++) { const z = R(0, LEN), s = R(.05, .16), x = pathX(z) + R(-1, 1) * half(z); (stones[pick(["rock_a", "rock_b", "rock_c"])] ||= []).push(mat(x, heightAt(x, z) - .02, z, rnd() * TAU, s)); }   // pebbles on the path
  for (const [n, m] of Object.entries(stones)) { const p = piece(rocks, n); p && scatter(G, p, m); }
  if (log) scatter(G, log, [0, 1, 2].map(i => { const z = (i + R(.2, .8)) * LEN / 3, x = edge(z, 1, R(1.6, 5)); return mat(x, heightAt(x, z) - .08, z, R(.6, 2.4), R(.9, 1.4), R(-.08, .08)); }));   // others lie where they fell
  const low = /grass|groundleaf/;   // overhead leaves don't cast: canopyShade() lays down the dapple instead
  for (const [n, m] of Object.entries(lots)) { const p = piece(plants, n); p && scatter(G, p, m, { leafy: { all: true, sway: /canopy|vine/.test(n) ? .6 : 1, height: 1, glow: .8 }, cast: !low.test(n) && !/canopy|vine|crown/.test(n) }); }
  for (const [n, m] of Object.entries(T3)) { const p = piece(trunks, n); p && scatter(G, p, m); }
}

export async function buildJungle(renderer, scene, { phone }) {
  const rnd = mulberry32(20261222), G = [0, 1, 2].map(() => { const g = new T.Group(); scene.add(g); return g; });
  await ground(G); canopyShade(G, rnd);
  const kit = await ASSETS.json("jungle/kit.json").catch(() => null);
  const pm = new T.PMREMGenerator(renderer);
  const out = { env: null, sky: null, clueText: null };
  const hdr = await ASSETS.hdr("jungle/" + (kit?.hdri?.file || "sky.hdr")).catch(() => null);
  if (hdr) { hdr.mapping = T.EquirectangularReflectionMapping; out.env = pm.fromEquirectangular(hdr).texture; out.sky = hdr; }
  const [rock, plants, trunks, ruins, rocks, logG] = await Promise.all(["boulder", "plants", "trunks", "ruins", "rocks", "log"].map(n => ASSETS.glb(`jungle/${n}.glb`).catch(() => null)));
  plant(G, rnd, { plants, trunks, rocks, log: logG }, phone);
  ruin(G, rnd, ruins);
  return Object.assign(out, {
    boulder(R) {
      if (!rock) return new T.Mesh(new T.SphereGeometry(R, 48, 32), new T.MeshStandardMaterial({ color: 0x6b5f4e, roughness: .95 }));
      const g = rock.scene; g.scale.setScalar(R); g.traverse(o => { if (o.isMesh) o.castShadow = o.receiveShadow = true; }); return g;
    },
    log: logG && (() => { const g = new T.Group(); g.add(logG.scene.clone(true)); g.scale.setScalar(1.05); g.traverse(o => { if (o.isMesh) o.castShadow = o.receiveShadow = true; }); return g; }),
    clue() {},
    place(z) { const m0 = Math.floor((z + 16) / LEN); G.forEach((g, i) => { const k = m0 - ((m0 - i) % 3 + 3) % 3; g.position.z = k * LEN; }); },
    update(dt) { wind.value += dt; }
  });
}
