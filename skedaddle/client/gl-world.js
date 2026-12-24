// What every 3D zone is built from: one gently winding path, 56 m tiles laid end to end and leap-frogged ahead of
// the explorer, layered photo-scanned ground, foliage that sways and lets sunlight through, instanced scenery.
import * as T from "./three.js";
import { ASSETS } from "./gl-assets.js";

/** Phones and tablets: the same picture with fewer texture reads per pixel, which is where nearly all of their frame goes. */
export const lean = matchMedia("(pointer: coarse)").matches;
if (lean) {   // one soft-edged shadow read instead of five
  const k = "shadowmap_pars_fragment", five = /shadow = \(\s*texture\( shadowMap, vec3\( shadowCoord\.xy \+ vogelDiskSample\( 0, 5[\s\S]*?\) \* 0\.2;/;
  T.ShaderChunk[k] = T.ShaderChunk[k].replace(five, "shadow = texture( shadowMap, shadowCoord.xyz );");
}

export const LEN = 56, TAU = Math.PI * 2;
export const ss = (a, b, x) => { const k = Math.min(1, Math.max(0, (x - a) / (b - a))); return k * k * (3 - 2 * k); };
/** The path winds gently; it repeats every tile so the ends always meet. */
export const pathX = z => 0.85 * Math.sin(z / LEN * TAU) + 0.35 * Math.sin(z / LEN * TAU * 2 + 1);
export const wob = (x, z) => Math.sin(x * .9 + 2 * Math.sin(z / LEN * TAU * 3)) * .5 + Math.sin(z / LEN * TAU * 7 + x * 1.7) * .3 + Math.sin(z / LEN * TAU * 17 - x * 2.9) * .2;
export const half = z => 2.35 + 0.35 * Math.sin(z / LEN * TAU * 5) + 0.2 * Math.sin(z / LEN * TAU * 11);
/** The lie of the land in the zone he's in now; each zone may bring its own. */
export const course = { height: verge };
export const heightAt = (x, z) => course.height(x, z);
export function verge(x, z) {
  const d = Math.abs(x - pathX(z)), h = half(z);
  return ss(h - .5, h + 2.2, d) * (0.34 + 0.18 * wob(x, z)) + ss(4, 15, d) * (x < pathX(z) ? .12 : 1) * (2.2 + wob(x * .4, z) * .7)
    + 0.022 * wob(x * 2.3, z) - 0.035 * Math.exp(-Math.pow((d - .75) / .3, 2));
}

export const wind = { value: 0 };
/** Where the boulder and the explorer touch the ground, so the path darkens under them. */
export const touch = { ball: { value: new T.Vector4(0, 0, 0, 1) }, feet: { value: new T.Vector3() }, soles: { value: [new T.Vector3(0, 9), new T.Vector3(0, 9)] }, lamp: { value: new T.Vector4(0, 1, 0, 0) } };   // lamp: the nearest fire, and how strongly it throws his shadow
/** Sway in the wind, and glow when the sun is behind the leaf. */
export function foliage(m, { sway = 1, glow = 0.55, height = 1 } = {}) {
  m.side = T.DoubleSide; m.transparent = false; m.alphaTest = m.alphaTest || 0.4; m.alphaToCoverage = !lean;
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

/** Two scanned surfaces blended along the path. `dir` holds {path,verge}_{albedo,normal,arm,height}.webp; `wet` lowers the roughness. */
export async function ground(G, { dir = "jungle/ground/", names = ["path", "verge"], height = verge, wet = 1, edge = 0, reach = 22, flat = 1.7, heights = true, scale = 2.8, shine = 0, colour = 0xffffff, carpet = null } = {}) {
  const t = n => ASSETS.tex(`${dir}${n}.webp`, { srgb: n.endsWith("albedo"), aniso: lean ? 2 : 12 });
  const [pa, pn, pr, ph, va, vn, vr, vh] = await Promise.all(names.flatMap(n => ["albedo", "normal", "arm", "height"].map(k => t(`${n}_${heights || k !== "height" ? k : "arm"}`))));
  const NX = lean ? 90 : 150, NZ = lean ? 112 : 160, WD = 44, geo = new T.PlaneGeometry(WD, LEN, NX, NZ).rotateX(-Math.PI / 2).translate(0, 0, LEN / 2);
  const p = geo.attributes.position, mask = new Float32Array(p.count), uv = geo.attributes.uv;
  for (let i = 0; i < p.count; i++) {
    let x = p.getX(i); const z = p.getZ(i); x = Math.sign(x) * Math.pow(Math.abs(x) / 22, flat) * reach;   // finer near the path
    p.setX(i, x); p.setY(i, height(x, z)); uv.setXY(i, x / scale, z / scale);
    mask[i] = carpet ? x - pathX(z) : ss(half(z) + edge - .75, half(z) + edge + .7, Math.abs(x - pathX(z)) + wob(x * 3, z) * .35);
  }
  geo.setAttribute("mask", new T.BufferAttribute(mask, 1)); geo.computeVertexNormals();
  const m = new T.MeshStandardMaterial({ map: pa, normalMap: pn, roughnessMap: pr, roughness: wet, metalness: 0, color: colour });
  m.customProgramCacheKey = () => "ground" + carpet + wet; m.normalScale.setScalar(1.25); m.userData.maps = [va, vn, vr, ph, vh];
  m.onBeforeCompile = s => {
    Object.assign(s.uniforms, { ball: touch.ball, feet: touch.feet, soles: touch.soles, lamp: touch.lamp, shine: { value: shine }, va: { value: va }, vn: { value: vn }, vr: { value: vr }, ph: { value: ph }, vh: { value: vh } });
    s.vertexShader = "attribute float mask; varying float vMask; varying vec2 vG; varying vec3 vW;\n" + s.vertexShader.replace("#include <begin_vertex>", "#include <begin_vertex>\nvMask = mask; vG = uv; vW = (modelMatrix * vec4(transformed, 1.)).xyz;");
    s.fragmentShader = "varying float vMask; varying vec2 vG; varying vec3 vW; uniform vec4 ball, lamp; uniform float shine; uniform vec3 feet, soles[2]; uniform sampler2D va, vn, vr, ph, vh; float gK; vec3 gArm;\n" + s.fragmentShader
      .replace("#include <map_fragment>", `
        vec2 g2 = mat2(.8, -.6, .6, .8) * vG * .37 + .31;
        float big = texture2D(ph, vG * .11).r, hp = texture2D(ph, vG).r, hv = texture2D(vh, vG).r;
        gK = ${carpet ? "0." : "smoothstep(-.12, .12, (vMask - .5) * 1.5 + (hv - hp) * .55)"};
        vec3 aP = ${lean ? "texture2D(map, vG).rgb, aV = texture2D(va, vG).rgb" : "mix(texture2D(map, vG).rgb, texture2D(map, g2).rgb, smoothstep(.35, .65, big) * .6), aV = mix(texture2D(va, vG).rgb, texture2D(va, g2).rgb, smoothstep(.4, .7, big) * .5)"};
        diffuseColor.rgb *= mix(aP, aV, gK) * mix(.82, 1.12, texture2D(vh, vG * .043).r);
        gArm = mix(texture2D(roughnessMap, vG).rgb, texture2D(vr, vG).rgb, gK);${carpet ? `
        float cd = abs(vMask), ck = smoothstep(${carpet[0].toFixed(2)} + .008, ${carpet[0].toFixed(2)} - .008, cd), weave = .8 + .4 * fract(sin(dot(floor(vW.xz * 90.), vec2(12.9898, 78.233))) * 43758.5453);
        diffuseColor.rgb = mix(diffuseColor.rgb, mix(vec3(${carpet.slice(1).join(", ")}), vec3(.42, .25, .06), smoothstep(.022, .014, abs(cd - ${(carpet[0] - .12).toFixed(2)}))) * weave, ck); gArm = mix(gArm, vec3(1., ${(1 / wet).toFixed(2)}, 0.), ck);` : ""}`)
      .replace("#include <roughnessmap_fragment>", "float roughnessFactor = clamp(gArm.g * mix(.92, 1.05, big) * roughness, .06, 1.);")
      .replace("#include <normal_fragment_maps>", `vec3 mapN = mix(texture2D(normalMap, vG).xyz, texture2D(vn, vG).xyz, gK) * 2. - 1.; mapN.xy *= normalScale; normal = normalize(tbn * mapN);`)
      .replace("#include <aomap_fragment>", "vec3 tb = ball.xyz - vW; float d2 = dot(tb, tb), sky = 1. - clamp(normalize(tb).y, 0., 1.) * min(1., ball.w * ball.w / d2) * .97; vec2 tf = (feet.xz - vW.xz); float near = exp(-feet.y * 3.); sky *= 1. - .7 * exp(-dot(tf, tf) * 6.) * near; if (lamp.w > 0.) { vec2 away = normalize(feet.xz - lamp.xz), r = -tf; float al = dot(r, away), side = abs(dot(r, vec2(-away.y, away.x))); float thrown = smoothstep(.16 + max(0., al) * .16, 0., side - .1) * smoothstep(-.25, .1, al) * exp(-max(0., al) * .55); reflectedLight.directDiffuse *= 1. - thrown * lamp.w * near; reflectedLight.indirectDiffuse *= 1. - thrown * lamp.w * .4 * near; } float core = 1. - .8 * smoothstep(1.05, .15, length(tb.xz)) * step(ball.y, 3.); for (int i = 0; i < 2; i++) { vec2 s = (vW.xz - soles[i].xz) * vec2(1.5, 1.); core *= 1. - .72 * exp(-dot(s, s) * 26.) * exp(-max(0., soles[i].y - vW.y - .08) * 7.); } reflectedLight.directDiffuse *= core; reflectedLight.indirectDiffuse *= gArm.r * sky * core; reflectedLight.indirectSpecular *= gArm.r * (1. - .8 * shine * smoothstep(.42, .16, roughnessFactor));")
      .replace("#include <opaque_fragment>", "#include <opaque_fragment>\ngl_FragColor.a = 1. - smoothstep(.42, .16, roughnessFactor) * shine;");
  };
  G.forEach(g => { const mesh = new T.Mesh(geo, m); mesh.receiveShadow = true; g.add(mesh); });
}

/** The leaf canopy overhead, seen only through the light it lets past: it casts the dapple and the beams. */
export function canopyShade(G, rnd) {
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

/** Load named models from a kit folder; a missing one comes back null, so a zone still opens without it. */
export const kit = (dir, names) => Promise.all(names.map(n => ASSETS.glb(`${dir}/${n}.glb`).catch(() => null)));
/** Three tiles in one group, so a whole zone can be shown or hidden at once. G.lots: what is scattered over them. */
export function tiles(scene) {
  const root = new T.Group(); root.visible = false; scene.add(root);   // stays hidden while it's being built
  const G = [0, 1, 2].map(() => { const g = new T.Group(); root.add(g); return g; });
  G.root = root; G.lots = [];
  return { root, G, cull: (camera, sun) => cull(G.lots, camera, sun), place(z) { const m0 = Math.floor((z + 16) / LEN); G.forEach((g, i) => { const k = m0 - ((m0 - i) % 3 + 3) % 3; g.position.z = k * LEN; }); } };
}

/** Send the graphics card only the copies that are in the picture, or whose shadow falls into it. Most of a zone never is. */
const view = new T.Matrix4(), MARGIN = 3.4;   // metres of slack at the sides: a lot is only looked at again once he has run on a bit
function cull(lots, camera, sun) {
  const e = view.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse).elements, c = camera.position, P = [];
  for (const s of [1, -1]) { const x = e[3] + s * e[0], y = e[7] + s * e[4], z = e[11] + s * e[8], k = 1 / Math.hypot(x, y, z); P.push(x * k, y * k, z * k, (e[15] + s * e[12]) * k); }   // left and right edges of the picture
  const seen = (x, y, z, r) => P[0] * x + P[1] * y + P[2] * z + P[3] > -r && P[4] * x + P[5] * y + P[6] * z + P[7] > -r;
  lots.forEach((l, n) => {
    if (Math.abs(c.z - l.z) < 1.2 + n % 6 * .2 && Math.abs(P[0] - l.a) + Math.abs(P[4] - l.b) < .04) return;   // staggered, so they don't all come due in one frame
    l.z = c.z; l.a = P[0]; l.b = P[4]; const to = l.im.instanceMatrix.array, m0 = Math.floor(c.z / LEN); let k = 0;
    for (let i = 0; i < l.ball.length; i += 4) {
      const x = l.ball[i], y = l.ball[i + 1], r = l.ball[i + 3];
      for (let m = m0 - 1; m <= m0 + 1; m++) {
        const z = l.ball[i + 2] + m * LEN; if (r < .0018 * Math.hypot(x - c.x, y - c.y, z - c.z)) continue;   // under a pixel
        let ok = seen(x, y, z, r + MARGIN);
        if (!ok && l.im.castShadow && y > 0) for (const h of [.5, 1]) { const t = h * y / sun.y; ok ||= seen(x - sun.x * t, y - h * y, z - sun.z * t, r + MARGIN); }
        if (!ok) continue;
        to.set(l.at.subarray(i * 4, i * 4 + 16), k * 16); to[k++ * 16 + 14] += m * LEN;
      }
    }
    l.im.count = k; l.im.instanceMatrix.clearUpdateRanges(); l.im.instanceMatrix.addUpdateRange(0, k * 16); l.im.instanceMatrix.needsUpdate = true;
  });
}

/** Lay a model out at the given matrices, repeating every tile. cull() decides which copies are drawn. */
export function scatter(G, gltf, mats, { leafy = null, cast = true, receive = true } = {}) {
  if (!mats.length) return;
  gltf.scene.updateMatrixWorld(true);
  gltf.scene.traverse(o => {
    if (!o.isMesh) return;
    if (leafy && !o.material.userData.leaf && (o.material.alphaTest || o.material.transparent || leafy.all)) { foliage(o.material, leafy); o.material.userData.leaf = 1; }
    const im = new T.InstancedMesh(o.geometry, o.material, mats.length * 3), at = new Float32Array(mats.length * 16), ball = new Float32Array(mats.length * 4), m4 = new T.Matrix4(), v = new T.Vector3();
    if (!o.geometry.boundingSphere) o.geometry.computeBoundingSphere();
    const { center, radius } = o.geometry.boundingSphere;
    mats.forEach((m, i) => { m4.multiplyMatrices(m, o.matrixWorld).toArray(at, i * 16); v.copy(center).applyMatrix4(m4).toArray(ball, i * 4); ball[i * 4 + 3] = radius * m4.getMaxScaleOnAxis(); });
    im.instanceMatrix.setUsage(T.DynamicDrawUsage); im.castShadow = cast && (!lean || !!G.roofed);   // outdoors on a phone only he, his ride and the boulder cast: scenery shadows are a third of a jungle frame
    im.receiveShadow = receive; im.frustumCulled = false; im.count = 0; im.renderOrder = leafy ? 1 : 0;   // solid things first: they hide leaves that then cost nothing
    G.root.add(im); G.lots.push({ im, at, ball, z: NaN });
  });
}
export const mat = (x, y, z, ry, s, tilt = 0, sy = s) => new T.Matrix4().compose(new T.Vector3(x, y, z), new T.Quaternion().setFromEuler(new T.Euler(tilt, ry, tilt * .6)), new T.Vector3(s, sy, s));

/** Pick one named piece out of a kit file. */
export const piece = (g, n) => { const o = g && g.scene.getObjectByName(n); return o ? { scene: o } : null; };

/** Loose stones along the way: small, half-buried, thickest at the edges of the path. */
export function pebbles(G, rnd, { colour = 0x8a7a66, count = 700, height = verge, map = null } = {}) {
  const v = new T.Vector3();
  for (let kind = 0; kind < 3; kind++) {
    const g = new T.SphereGeometry(1, 7, 5), p = g.attributes.position, a = rnd() * 9;
    for (let i = 0; i < p.count; i++) { v.fromBufferAttribute(p, i); const k = 1 + .22 * Math.sin(v.x * 2.3 + a) + .16 * Math.sin(v.y * 3.1 - a + v.z * 2) + .06 * Math.sin(v.z * 7 + v.x * 5); p.setXYZ(i, v.x * k, v.y * k * .6, v.z * k * .8); }
    g.computeVertexNormals();
    const at = Array.from({ length: Math.round(count / 3) }, () => { const z = rnd() * LEN, side = rnd() < .5 ? -1 : 1, d = rnd() < .3 ? rnd() * 2 : 1.3 + Math.pow(rnd(), 1.6) * 4.2, x = pathX(z) + side * d, s = .012 + Math.pow(rnd(), 5) * .07; return mat(x, height(x, z) + s * .15, z, rnd() * TAU, s); });
    scatter(G, { scene: new T.Mesh(g, new T.MeshStandardMaterial({ color: new T.Color(colour).multiplyScalar(.8 + kind * .2), roughness: .9, map })) }, at);
  }
}

/** The forest beyond the forest: a soft, out-of-focus wall that moves with the camera, so no gap shows empty air. */
export async function forestWall(root) {
  const map = await ASSETS.tex("jungle/backdrop.webp", { srgb: true }); map.repeat.set(1.5, 1);
  const geo = new T.CylinderGeometry(48, 48, 30, 40, 1, true, 0, Math.PI), m = new T.Mesh(geo, new T.MeshBasicMaterial({ map, side: T.BackSide }));
  m.position.y = 12; m.frustumCulled = false; const g = new T.Group(); g.add(m); root.add(g); return g;
}
