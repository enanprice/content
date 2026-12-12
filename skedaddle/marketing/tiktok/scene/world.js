// The three sets (temple, caves, jungle), the boulder and the particles. Everything random is seeded
// (mulberry32, copied from shared/rng.js), so every render is identical.
import * as THREE from "three";
import { HEIGHT, U, makeHelmet } from "./rig.js";

// ---- copied from shared/rng.js
export function hashString(s) {
  let h = 2166136261 >>> 0;
  for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); }
  return h >>> 0;
}
export function mulberry32(seed) {
  let a = seed >>> 0;
  return function () {
    a = (a + 0x6D2B79F5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
export const rngFor = name => mulberry32(hashString(name));

/** Smooth 3D value noise from a seeded lattice. */
function makeNoise(seed) {
  const r = mulberry32(seed), P = new Float32Array(4096);
  for (let i = 0; i < P.length; i++) P[i] = r() * 2 - 1;
  const h = (x, y, z) => P[((x * 73856093) ^ (y * 19349663) ^ (z * 83492791)) & 4095];
  const f = t => t * t * (3 - 2 * t);
  const n = (x, y, z) => {
    const xi = Math.floor(x), yi = Math.floor(y), zi = Math.floor(z), xf = f(x - xi), yf = f(y - yi), zf = f(z - zi);
    const l = (a, b, k) => a + (b - a) * k;
    return l(l(l(h(xi, yi, zi), h(xi + 1, yi, zi), xf), l(h(xi, yi + 1, zi), h(xi + 1, yi + 1, zi), xf), yf),
             l(l(h(xi, yi, zi + 1), h(xi + 1, yi, zi + 1), xf), l(h(xi, yi + 1, zi + 1), h(xi + 1, yi + 1, zi + 1), xf), yf), zf);
  };
  return (x, y, z, oct = 3) => { let s = 0, a = 1, fr = 1, t = 0; for (let o = 0; o < oct; o++) { s += n(x * fr, y * fr, z * fr) * a; t += a; a *= 0.5; fr *= 2.03; } return s / t; };
}

const std = (color, o = {}) => new THREE.MeshStandardMaterial({ color, roughness: 0.9, metalness: 0, flatShading: true, ...o });
const shadowed = (m, cast = true, recv = true) => { m.castShadow = cast; m.receiveShadow = recv; return m; };

/** Instanced boxes from a list of { x, y, z, sx, sy, sz, ry, rz, c }. */
function boxes(list, material) {
  const geo = new THREE.BoxGeometry(1, 1, 1);
  const im = new THREE.InstancedMesh(geo, material, list.length);
  const m = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), col = new THREE.Color();
  list.forEach((b, i) => {
    q.setFromEuler(e.set(b.rx || 0, b.ry || 0, b.rz || 0));
    m.compose(new THREE.Vector3(b.x, b.y, b.z), q, new THREE.Vector3(b.sx, b.sy, b.sz));
    im.setMatrixAt(i, m);
    im.setColorAt(i, col.set(b.c));
  });
  im.castShadow = true; im.receiveShadow = true;
  return im;
}
const jitterColor = (hex, r, amt = 0.12) => { const c = new THREE.Color(hex); const k = 1 + (r() - 0.5) * 2 * amt; return c.multiplyScalar(k); };

// ---------------------------------------------------------------- particles (soft round points)
export function createParticles(max = 600) {
  const geo = new THREE.BufferGeometry();
  const pos = new Float32Array(max * 3), col = new Float32Array(max * 3), size = new Float32Array(max), alpha = new Float32Array(max);
  geo.setAttribute("position", new THREE.BufferAttribute(pos, 3));
  geo.setAttribute("color", new THREE.BufferAttribute(col, 3));
  geo.setAttribute("size", new THREE.BufferAttribute(size, 1));
  geo.setAttribute("alpha", new THREE.BufferAttribute(alpha, 1));
  const mat = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false,
    uniforms: { scale: { value: 1000 } },
    vertexShader: `attribute float size; attribute float alpha; attribute vec3 color; varying float vA; varying vec3 vC; uniform float scale;
      void main(){ vec4 mv = modelViewMatrix * vec4(position, 1.0); gl_PointSize = max(1.0, size * scale / -mv.z); gl_Position = projectionMatrix * mv; vA = alpha; vC = color; }`,
    fragmentShader: `varying float vA; varying vec3 vC; void main(){ float d = length(gl_PointCoord - 0.5); if (d > 0.5) discard; gl_FragColor = vec4(vC, vA * smoothstep(0.5, 0.05, d)); }`
  });
  const pts = new THREE.Points(geo, mat); pts.frustumCulled = false; pts.renderOrder = 5;
  const list = [];
  return {
    pts, list,
    spawn(p) { if (list.length < max) list.push({ age: 0, ...p }); },
    step(dt) {
      for (let i = list.length - 1; i >= 0; i--) {
        const p = list[i]; p.age += dt;
        if (p.age >= p.life) { list.splice(i, 1); continue; }
        p.vy -= (p.g || 0) * dt;
        const d = Math.pow(p.drag || 0.4, dt);
        p.vx *= d; p.vy *= d; p.vz *= d;
        p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt;
        if (p.y < 0.01) { p.y = 0.01; p.vy = 0; }
      }
    },
    sync(scale) {
      mat.uniforms.scale.value = scale;
      let n = 0;
      for (const p of list) {
        const k = p.age / p.life;
        pos[n * 3] = p.x; pos[n * 3 + 1] = p.y; pos[n * 3 + 2] = p.z;
        col[n * 3] = p.r; col[n * 3 + 1] = p.g2; col[n * 3 + 2] = p.b;
        size[n] = p.size * (1 + k * (p.grow || 1.5));
        alpha[n] = p.a * Math.min(1, k * 6) * (1 - k);
        n++;
      }
      geo.setDrawRange(0, n);
      for (const a of ["position", "color", "size", "alpha"]) geo.attributes[a].needsUpdate = true;
    },
    clear() { list.length = 0; }
  };
}

// ---------------------------------------------------------------- the boulder
export const BOULDER_R = HEIGHT * 2.6 / 2;
/** Equirect texture: sandstone, darker grime, and two carved bands of simple geometric runes. */
function boulderTexture() {
  const W = 2048, H = 1024, c = document.createElement("canvas"); c.width = W; c.height = H;
  const g = c.getContext("2d"), r = rngFor("boulder-tex"), noise = makeNoise(11);
  const img = g.createImageData(W, H);
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const u = x / W * Math.PI * 2, v = y / H * Math.PI;
    const px = Math.sin(v) * Math.cos(u), py = Math.cos(v), pz = Math.sin(v) * Math.sin(u);
    const n = noise(px * 3 + 9, py * 3, pz * 3, 4), grime = Math.max(0, noise(px * 1.6, py * 1.6 + 4, pz * 1.6, 3)) * 1.9;
    const speck = noise(px * 40, py * 40, pz * 40, 1);
    const k = 1 + n * 0.32 - grime * 0.55 + speck * 0.06;
    const i = (y * W + x) * 4;
    img.data[i] = Math.max(0, Math.min(255, 0xb9 * k)); img.data[i + 1] = Math.max(0, Math.min(255, 0xa2 * k * (1 - grime * 0.05))); img.data[i + 2] = Math.max(0, Math.min(255, 0x7a * k * (1 - grime * 0.12))); img.data[i + 3] = 255;
  }
  g.putImageData(img, 0, 0);
  // Carved bands: a groove line above and below, with runes made of strokes, chevrons, circles and steps.
  const band = (yc, seed) => {
    const rr = mulberry32(seed), h = 70;
    g.lineCap = "round"; g.lineJoin = "round";
    const groove = (y) => { g.strokeStyle = "rgba(58,44,28,0.85)"; g.lineWidth = 9; g.beginPath(); g.moveTo(0, y); g.lineTo(W, y); g.stroke();
                            g.strokeStyle = "rgba(240,225,190,0.35)"; g.lineWidth = 3; g.beginPath(); g.moveTo(0, y + 6); g.lineTo(W, y + 6); g.stroke(); };
    groove(yc - h); groove(yc + h);
    const n = 18, cw = W / n;
    for (let i = 0; i < n; i++) {
      const cx = (i + 0.5) * cw, kind = Math.floor(rr() * 6), s = 42;
      g.save(); g.translate(cx, yc);
      const carve = path => { g.strokeStyle = "rgba(240,225,190,0.32)"; g.lineWidth = 7; g.translate(2, 4); path(); g.stroke(); g.translate(-2, -4); g.strokeStyle = "rgba(52,38,24,0.92)"; g.lineWidth = 11; path(); g.stroke(); };
      carve(() => {
        g.beginPath();
        if (kind === 0) { g.moveTo(-s, s * 0.6); g.lineTo(0, -s * 0.7); g.lineTo(s, s * 0.6); g.moveTo(-s * 0.5, s * 0.6); g.lineTo(0, -s * 0.05); g.lineTo(s * 0.5, s * 0.6); }
        else if (kind === 1) { g.arc(0, 0, s * 0.7, 0, Math.PI * 2); g.moveTo(s * 0.18, 0); g.arc(0, 0, s * 0.18, 0, Math.PI * 2); }
        else if (kind === 2) { g.moveTo(-s, s * 0.7); g.lineTo(-s, s * 0.2); g.lineTo(-s * 0.3, s * 0.2); g.lineTo(-s * 0.3, -s * 0.3); g.lineTo(s * 0.4, -s * 0.3); g.lineTo(s * 0.4, -s * 0.8); }
        else if (kind === 3) { g.moveTo(0, -s * 0.8); g.lineTo(0, s * 0.8); g.moveTo(-s * 0.6, -s * 0.3); g.lineTo(0, s * 0.1); g.lineTo(s * 0.6, -s * 0.3); }
        else if (kind === 4) { g.moveTo(-s * 0.8, -s * 0.6); g.lineTo(s * 0.8, -s * 0.6); g.lineTo(-s * 0.8, s * 0.6); g.lineTo(s * 0.8, s * 0.6); }
        else { g.rect(-s * 0.6, -s * 0.6, s * 1.2, s * 1.2); g.moveTo(-s * 0.6, 0); g.lineTo(s * 0.6, 0); }
      });
      g.restore();
    }
  };
  band(H * 0.36, 3); band(H * 0.64, 4);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 4;
  return tex;
}
export function createBoulder() {
  const R = BOULDER_R, noise = makeNoise(5);
  const geo = new THREE.SphereGeometry(R, 72, 44);
  const p = geo.attributes.position, v = new THREE.Vector3();
  for (let i = 0; i < p.count; i++) {
    v.fromBufferAttribute(p, i).normalize();
    const d = 1 + noise(v.x * 1.8, v.y * 1.8, v.z * 1.8, 3) * 0.075 + noise(v.x * 6, v.y * 6, v.z * 6, 2) * 0.02;
    p.setXYZ(i, v.x * R * d, v.y * R * d, v.z * R * d);
  }
  geo.computeVertexNormals();
  const mesh = shadowed(new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ map: boulderTexture(), roughness: 0.95, metalness: 0, flatShading: true })));
  // The sphere's poles sit on the rolling axis (z), so the carved bands run round the rolling circumference.
  mesh.rotation.x = Math.PI / 2;
  const spin = new THREE.Group(); spin.add(mesh);
  const g = new THREE.Group(); g.add(spin);
  return { group: g, spin, R };
}

// ---------------------------------------------------------------- the temple
export function buildTemple() {
  const scene = new THREE.Scene(), r = rngFor("temple");
  scene.background = new THREE.Color("#070504");
  scene.fog = new THREE.Fog("#090605", 9, 46);
  const X0 = -40, X1 = 32, HW = 3.1, HH = 6.4;
  // Flagstones.
  const flags = [];
  for (let x = X0; x < X1; x += 1.15) for (let z = -HW; z < HW; z += 1.03) {
    flags.push({ x: x + 0.575 + (r() - 0.5) * 0.03, y: -0.075 + r() * 0.018, z: z + 0.515, sx: 1.1, sy: 0.15, sz: 0.98, ry: (r() - 0.5) * 0.03, rz: (r() - 0.5) * 0.012, c: jitterColor("#6b5640", r, 0.16) });
  }
  scene.add(boxes(flags, std("#ffffff")));
  const under = new THREE.Mesh(new THREE.PlaneGeometry(X1 - X0, HW * 2), std("#120d09")); under.rotation.x = -Math.PI / 2; under.position.set((X0 + X1) / 2, -0.07, 0); scene.add(under);
  // Wall blocks, staggered rows; a carved frieze band of steps and zigzags at head height.
  const blocks = [];
  for (const side of [1, -1]) {
    for (let row = 0; row < 9; row++) {
      const y = row * 0.72 + 0.36, off = row % 2 ? 0.7 : 0;
      for (let x = X0 - off; x < X1; x += 1.42) {
        const w = 1.38 + (r() - 0.5) * 0.06;
        blocks.push({ x: x + 0.71, y, z: side * (HW + 0.25 + r() * 0.04), sx: w, sy: 0.68, sz: 0.5, c: jitterColor(row === 4 ? "#6f5a40" : "#5e4c37", r, 0.14) });
      }
    }
  }
  scene.add(boxes(blocks, std("#ffffff")));
  const glyphs = [];
  for (const side of [1, -1]) {
    for (let x = X0; x < X1; x += 2.4) {
      const z = side * (HW - 0.02), y = 3.2;
      // Steps up, a zigzag, steps down: simple geometric runes, no real script.
      for (let k = 0; k < 3; k++) glyphs.push({ x: x + k * 0.2, y: y - 0.2 + k * 0.12, z, sx: 0.2, sy: 0.05, sz: 0.04, c: "#2a2016" });
      for (let k = 0; k < 4; k++) glyphs.push({ x: x + 0.8 + k * 0.17, y: y + (k % 2 ? 0.08 : -0.08), z, sx: 0.22, sy: 0.05, sz: 0.04, rz: k % 2 ? -0.75 : 0.75, c: "#2a2016" });
      glyphs.push({ x: x + 1.7, y, z, sx: 0.26, sy: 0.26, sz: 0.04, rz: 0.785, c: "#2a2016" });
      glyphs.push({ x: x + 1.7, y, z: z - side * 0.005, sx: 0.12, sy: 0.12, sz: 0.04, rz: 0.785, c: "#6f5a40" });
    }
    glyphs.push({ x: (X0 + X1) / 2, y: 2.85, z: side * (HW - 0.01), sx: X1 - X0, sy: 0.04, sz: 0.03, c: "#2a2016" });
    glyphs.push({ x: (X0 + X1) / 2, y: 3.55, z: side * (HW - 0.01), sx: X1 - X0, sy: 0.04, sz: 0.03, c: "#2a2016" });
  }
  const gl = boxes(glyphs, std("#ffffff")); gl.castShadow = false; scene.add(gl);
  // Pillars with torches; ceiling beams.
  const pil = [], torches = [];
  for (let x = X0 + 2; x < X1; x += 6) for (const side of [1, -1]) {
    pil.push({ x, y: HH / 2, z: side * (HW - 0.12), sx: 0.75, sy: HH, sz: 0.42, c: jitterColor("#55432f", r, 0.08) });
    pil.push({ x, y: 0.18, z: side * (HW - 0.2), sx: 0.95, sy: 0.36, sz: 0.55, c: "#4a3a29" });
    pil.push({ x, y: HH - 0.6, z: side * (HW - 0.2), sx: 0.95, sy: 0.3, sz: 0.55, c: "#4a3a29" });
    torches.push(new THREE.Vector3(x + 0.55, 2.35, side * (HW - 0.35)));
  }
  for (let x = X0; x < X1; x += 3) pil.push({ x, y: HH + 0.2, z: 0, sx: 0.5, sy: 0.4, sz: HW * 2 + 0.6, c: "#2e241a" });
  scene.add(boxes(pil, std("#ffffff")));
  const ceil = new THREE.Mesh(new THREE.PlaneGeometry(X1 - X0, HW * 2 + 1), std("#0f0b08")); ceil.rotation.x = Math.PI / 2; ceil.position.set((X0 + X1) / 2, HH + 0.4, 0); scene.add(ceil);
  // The way out at the end: a dark doorway with dust in the light beyond.
  const doorL = boxes([{ x: X1 - 0.5, y: HH / 2, z: 2.3, sx: 1, sy: HH, sz: 1.6, c: "#4a3a29" }, { x: X1 - 0.5, y: HH / 2, z: -2.3, sx: 1, sy: HH, sz: 1.6, c: "#4a3a29" }, { x: X1 - 0.5, y: HH - 1.0, z: 0, sx: 1, sy: 2, sz: 3.2, c: "#4a3a29" }], std("#ffffff"));
  scene.add(doorL);
  // Torch brackets and flames (flames flicker by seeded sines).
  const flames = [];
  const bracketMat = std("#2b2119"), flameMat = new THREE.MeshBasicMaterial({ color: "#ffb04a" }), coreMat = new THREE.MeshBasicMaterial({ color: "#fff1b8" });
  for (const p of torches) {
    const br = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.035, 0.5, 6), bracketMat); br.position.copy(p); br.position.y -= 0.25; br.rotation.z = 0.25; scene.add(br);
    const cup = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.06, 0.14, 7), bracketMat); cup.position.copy(p); scene.add(cup);
    const f = new THREE.Mesh(new THREE.ConeGeometry(0.11, 0.38, 7), flameMat); f.position.copy(p); f.position.y += 0.22; scene.add(f);
    const c = new THREE.Mesh(new THREE.ConeGeometry(0.05, 0.2, 6), coreMat); c.position.copy(p); c.position.y += 0.15; scene.add(c);
    flames.push({ f, c, seed: r() * 100, base: p });
  }
  // Bones and a skull by the walls: earlier explorers who were slower (as in the 2D temple).
  const boneMat = std("#d9cdb0");
  for (let k = 0; k < 10; k++) {
    const x = X0 + 6 + k * 6.7 + r() * 2, z = (k % 2 ? 1 : -1) * (HW - 0.45 - r() * 0.3);
    if (k % 3 === 1) {
      const sk = new THREE.Mesh(new THREE.IcosahedronGeometry(0.13, 1), boneMat); sk.scale.set(1.15, 0.9, 1); sk.position.set(x, 0.1, z); sk.castShadow = true; scene.add(sk);
      const jaw = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.06, 0.16), boneMat); jaw.position.set(x + 0.06, 0.03, z); scene.add(jaw);
      for (const s of [1, -1]) { const eye = new THREE.Mesh(new THREE.SphereGeometry(0.035, 6, 4), std("#1c140d")); eye.position.set(x + 0.12, 0.12, z + s * 0.05); scene.add(eye); }
    }
    for (let b = 0; b < 3; b++) { const bone = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.018, 0.3 + r() * 0.15, 5), boneMat); bone.rotation.set(Math.PI / 2, 0, r() * 3); bone.position.set(x + b * 0.18 + 0.3, 0.02, z + (r() - 0.5) * 0.3); scene.add(bone); }
  }
  // Light: a dim warm ambience (the game's darkness 0.48) and a key that follows the action for shadows.
  scene.add(new THREE.HemisphereLight("#4a3726", "#0c0806", 0.55));
  const key = new THREE.DirectionalLight("#ffc890", 0.55); key.castShadow = true;
  scene.add(key, key.target);
  const pool = [];
  for (let i = 0; i < 6; i++) { const l = new THREE.PointLight("#ff9a3c", 0, 11, 1.6); scene.add(l); pool.push(l); }
  return {
    id: "temple", scene, key, half: HW, torches, flames,
    update(t, focusX) {
      for (const fl of flames) {
        const s = 1 + 0.18 * Math.sin(t * 17 + fl.seed) + 0.1 * Math.sin(t * 29 + fl.seed * 2);
        fl.f.scale.set(1, s, 1); fl.c.scale.set(1, s, 1);
      }
      // The six torches nearest the action carry real lights.
      const near = torches.map((p, i) => ({ p, i, d: Math.abs(p.x - focusX) })).sort((a, b) => a.d - b.d).slice(0, pool.length);
      near.forEach((n, j) => { const l = pool[j]; l.position.copy(n.p); l.position.y += 0.35; l.intensity = 9 * (1 + 0.15 * Math.sin(t * 15 + n.i * 7)); });
    }
  };
}

// ---------------------------------------------------------------- the caves
export function buildCaves(X0, X1) {
  const scene = new THREE.Scene(), r = rngFor("caves"), noise = makeNoise(21);
  scene.background = new THREE.Color("#050404");
  scene.fog = new THREE.Fog("#070606", 7, 34);
  const len = X1 - X0;
  // The tunnel: a tube along x, its inside surface pushed about by noise, floor flattened.
  const tube = new THREE.CylinderGeometry(5.2, 5.2, len, 40, Math.ceil(len * 1.6), true);
  tube.rotateZ(Math.PI / 2);
  const p = tube.attributes.position, v = new THREE.Vector3(), cols = [];
  for (let i = 0; i < p.count; i++) {
    v.fromBufferAttribute(p, i);
    const a = Math.atan2(v.y, v.z), x = v.x;
    const n = noise(x * 0.35, Math.cos(a) * 1.4, Math.sin(a) * 1.4, 4);
    let rad = 5.2 * (1 + n * 0.28) * (0.85 + 0.15 * Math.abs(Math.sin(a)));
    let y = Math.sin(a) * rad * 0.9 + 1.6, z = Math.cos(a) * rad * 0.82;
    if (y < 0) y = -0.05 - Math.abs(n) * 0.1;
    p.setXYZ(i, x + (X0 + X1) / 2, y, z);
    const c = new THREE.Color("#5f5a55").multiplyScalar(0.8 + n * 0.5 + (y > 5 ? -0.15 : 0));
    cols.push(c.r, c.g, c.b);
  }
  tube.setAttribute("color", new THREE.Float32BufferAttribute(cols, 3));
  tube.computeVertexNormals();
  const walls = shadowed(new THREE.Mesh(tube, std("#ffffff", { vertexColors: true, side: THREE.BackSide })), false, true);
  scene.add(walls);
  // Floor: uneven rock, a few dark puddles that catch the light.
  const fl = new THREE.PlaneGeometry(len, 9, Math.ceil(len * 2), 18); fl.rotateX(-Math.PI / 2);
  const fp = fl.attributes.position;
  for (let i = 0; i < fp.count; i++) { const x = fp.getX(i), z = fp.getZ(i); fp.setY(i, Math.abs(z) < 1.6 ? noise(x, z, 3) * 0.02 : Math.max(0, noise(x * 0.8, z * 0.8, 1, 3) * 0.5 + (Math.abs(z) - 1.6) * 0.18)); fp.setX(i, x + (X0 + X1) / 2); }
  fl.computeVertexNormals();
  scene.add(shadowed(new THREE.Mesh(fl, std("#4a4541")), false, true));
  const puddleMat = new THREE.MeshStandardMaterial({ color: "#141c24", roughness: 0.08, metalness: 0.6 });
  for (let k = 0; k < 7; k++) {
    const pd = new THREE.Mesh(new THREE.CircleGeometry(0.5 + r() * 0.6, 12), puddleMat); pd.rotation.x = -Math.PI / 2; pd.scale.set(1.8, 0.7, 1);
    pd.position.set(X0 + 4 + r() * (len - 8), 0.025, (r() - 0.5) * 2.6); pd.receiveShadow = true; scene.add(pd);
  }
  // Stalactites, stalagmites and loose rocks.
  const coneMat = std("#57524c"), rockMat = std("#625c55");
  for (let k = 0; k < 70; k++) {
    const x = X0 + r() * len, z = (r() - 0.5) * 7, h = 0.5 + r() * 1.8;
    const c = new THREE.Mesh(new THREE.ConeGeometry(0.12 + r() * 0.22, h, 6), coneMat); c.rotation.x = Math.PI; c.position.set(x, 5.6 - r() * 0.8 - h / 2 + 1.2, z); scene.add(c);
  }
  for (let k = 0; k < 28; k++) {
    const x = X0 + r() * len, side = r() < 0.5 ? 1 : -1, h = 0.4 + r() * 1.3;
    const c = shadowed(new THREE.Mesh(new THREE.ConeGeometry(0.15 + r() * 0.25, h, 6), coneMat)); c.position.set(x, h / 2, side * (2.3 + r() * 1.3)); scene.add(c);
  }
  for (let k = 0; k < 60; k++) {
    const rock = shadowed(new THREE.Mesh(new THREE.IcosahedronGeometry(0.05 + r() * 0.22, 0), rockMat));
    rock.position.set(X0 + r() * len, 0.03, (r() - 0.5) * 5.2); rock.rotation.set(r() * 3, r() * 3, r() * 3); scene.add(rock);
  }
  // The cave mouth ahead: a warm amber opening, its light falling back down the tunnel in shafts.
  const mouthX = X1 - 3;
  const mouth = new THREE.Mesh(new THREE.CircleGeometry(3.2, 20), new THREE.MeshBasicMaterial({ color: "#ffc77a", fog: false }));
  mouth.rotation.y = -Math.PI / 2; mouth.position.set(mouthX, 2.4, 0); mouth.scale.set(1, 0.9, 1.25); scene.add(mouth);
  const shaftMat = new THREE.MeshBasicMaterial({ color: "#ffb35a", transparent: true, opacity: 0.07, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide });
  for (let k = 0; k < 5; k++) {
    const sh = new THREE.Mesh(new THREE.CylinderGeometry(0.4 + r() * 0.5, 1.4 + r(), 7, 10, 1, true), shaftMat);
    sh.position.set(X0 + 6 + k * (len - 12) / 4 + r() * 2, 3.2, (r() - 0.5) * 2); sh.rotation.z = 0.35 + r() * 0.3; scene.add(sh);
  }
  scene.add(new THREE.HemisphereLight("#3c3630", "#0b0907", 0.45));
  const amber = new THREE.SpotLight("#ffae55", 60, 40, 0.55, 0.6, 1.2); amber.position.set(mouthX - 1, 4.5, 0); amber.castShadow = true;
  amber.shadow.mapSize.set(1024, 1024);
  scene.add(amber, amber.target);
  const lamp = new THREE.PointLight("#ffb874", 6, 8, 1.5); scene.add(lamp);
  const key = new THREE.DirectionalLight("#ffc68a", 0.35); key.castShadow = true; scene.add(key, key.target);
  return {
    id: "caves", scene, key, lamp, amber, mouthX,
    update(t, focusX) {
      amber.target.position.set(focusX - 4, 0, 0);
      lamp.intensity = 6 * (1 + 0.06 * Math.sin(t * 9) + 0.04 * Math.sin(t * 23));
    }
  };
}

// ---------------------------------------------------------------- the jungle
export function buildJungle(X0, X1, treeX) {
  const scene = new THREE.Scene(), r = rngFor("jungle"), noise = makeNoise(31);
  scene.background = new THREE.Color("#b6c9a2");
  scene.fog = new THREE.FogExp2("#a9bf95", 0.042);
  const len = X1 - X0;
  // Ground: a dirt path through grass, gently uneven away from the path.
  const gr = new THREE.PlaneGeometry(len, 70, Math.ceil(len * 1.2), 70); gr.rotateX(-Math.PI / 2);
  const gp = gr.attributes.position, gc = [];
  for (let i = 0; i < gp.count; i++) {
    const x = gp.getX(i) + (X0 + X1) / 2, z = gp.getZ(i);
    const path = Math.abs(z + Math.sin(x * 0.15) * 0.15) < 1.7;
    const n = noise(x * 0.4, z * 0.4, 7, 3);
    gp.setX(i, x); gp.setY(i, path ? n * 0.015 : Math.max(0, n * 0.25 + Math.max(0, Math.abs(z) - 2) * 0.04));
    const c = new THREE.Color(path ? "#6a5a40" : "#3f5e22").multiplyScalar(0.85 + n * 0.4);
    gc.push(c.r, c.g, c.b);
  }
  gr.setAttribute("color", new THREE.Float32BufferAttribute(gc, 3));
  gr.computeVertexNormals();
  scene.add(shadowed(new THREE.Mesh(gr, std("#ffffff", { vertexColors: true })), false, true));
  const leafCols = ["#3f6b2a", "#567a2c", "#2c4416", "#4b7a30", "#35591f"];
  const leafMats = leafCols.map(c => std(c));
  const trunkMat = std("#4d3d2b"), trunkMat2 = std("#3b3025");
  const near = []; // trees on the camera side of the path, hidden when they would block the shot
  const tree = (x, z, h, rad) => {
    const g = new THREE.Group();
    const tr = shadowed(new THREE.Mesh(new THREE.CylinderGeometry(rad * 0.7, rad, h, 7), r() < 0.5 ? trunkMat : trunkMat2)); tr.position.y = h / 2; g.add(tr);
    const n = 3 + Math.floor(r() * 3);
    for (let k = 0; k < n; k++) {
      const s = 1.4 + r() * 2.2;
      const blob = shadowed(new THREE.Mesh(new THREE.IcosahedronGeometry(s, 1), leafMats[Math.floor(r() * leafMats.length)]));
      blob.scale.set(1.3, 0.55 + r() * 0.3, 1.2); blob.position.set((r() - 0.5) * 3, h - 0.5 + r() * 2.2, (r() - 0.5) * 3); blob.rotation.y = r() * 3; g.add(blob);
    }
    g.position.set(x, 0, z); scene.add(g);
    if (z > 0) near.push(g);
    return g;
  };
  for (let x = X0; x < X1; x += 2.2 + r() * 2.4) {
    for (const side of [1, -1]) {
      const z = side * (3.3 + r() * 3.2);
      tree(x + r(), z, 9 + r() * 7, 0.25 + r() * 0.3);
      if (r() < 0.75) tree(x + r() * 2, side * (8 + r() * 10), 11 + r() * 8, 0.35 + r() * 0.35);
    }
  }
  // A canopy overhead, broken up so the sun comes through in patches (the dappled light).
  for (let x = X0; x < X1; x += 2.4) for (let z = -5; z <= 5; z += 3.2) {
    if (r() < 0.38) continue;
    const blob = new THREE.Mesh(new THREE.IcosahedronGeometry(1.2 + r() * 1.3, 0), leafMats[Math.floor(r() * leafMats.length)]);
    blob.castShadow = true; blob.scale.set(1.3, 0.35, 1.2); blob.position.set(x + r() * 2, 12 + r() * 3, z + r() * 2); scene.add(blob);
  }
  // Ferns and grass tufts along the path; hanging vines.
  const fernMat = std("#35591f", { side: THREE.DoubleSide });
  for (let k = 0; k < 260; k++) {
    const x = X0 + r() * len, side = r() < 0.5 ? 1 : -1, z = side * (1.9 + r() * 5);
    const f = shadowed(new THREE.Mesh(new THREE.ConeGeometry(0.25 + r() * 0.35, 0.5 + r() * 0.8, 5, 1, true), r() < 0.5 ? fernMat : leafMats[Math.floor(r() * 5)]));
    f.position.set(x, 0.25, z); f.rotation.set((r() - 0.5) * 0.5, r() * 3, (r() - 0.5) * 0.5); scene.add(f);
  }
  const vineMat = std("#354f1a"), vineLeaf = std("#5b8030", { side: THREE.DoubleSide });
  for (let k = 0; k < 34; k++) {
    const x = X0 + r() * len, z = (r() - 0.5) * 9, top = 13, bottom = 2.2 + r() * 4.5;
    const pts = []; for (let i = 0; i <= 6; i++) { const y = top - (top - bottom) * i / 6; pts.push(new THREE.Vector3(x + Math.sin(i * 1.3 + k) * 0.25, y, z + Math.cos(i * 0.9 + k) * 0.2)); }
    const curve = new THREE.CatmullRomCurve3(pts);
    scene.add(new THREE.Mesh(new THREE.TubeGeometry(curve, 16, 0.035, 4), vineMat));
    for (let i = 0; i < 7; i++) {
      const lp = curve.getPoint(0.3 + i * 0.1);
      const leaf = new THREE.Mesh(new THREE.CircleGeometry(0.14, 5), vineLeaf); leaf.scale.set(1, 1.6, 1);
      leaf.position.copy(lp); leaf.rotation.set(r() * 3, r() * 3, r() * 3); scene.add(leaf);
    }
  }
  // Light shafts through the canopy, and a few banks of mist low down.
  const shaftMat = new THREE.MeshBasicMaterial({ color: "#fff6d8", transparent: true, opacity: 0.08, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide });
  for (let k = 0; k < 14; k++) {
    const sh = new THREE.Mesh(new THREE.PlaneGeometry(1.2 + r() * 1.5, 22), shaftMat);
    sh.position.set(X0 + r() * len, 8, -3 - r() * 8); sh.rotation.z = 0.5; sh.rotation.y = (r() - 0.5) * 0.6; scene.add(sh);
  }
  const mistMat = new THREE.MeshBasicMaterial({ color: "#e6efd8", transparent: true, opacity: 0.12, depthWrite: false });
  for (let k = 0; k < 12; k++) {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(14, 2.2), mistMat); m.position.set(X0 + r() * len, 0.9, -4 - r() * 8); scene.add(m);
  }
  // Sun and sky.
  scene.add(new THREE.HemisphereLight("#d9ecc4", "#2a3a1a", 1.15));
  const key = new THREE.DirectionalLight("#fff0c8", 2.4); key.castShadow = true; scene.add(key, key.target);

  // The tree that falls across the path: pivots at its base on the left of the path and comes down across it.
  const fall = new THREE.Group(); fall.position.set(treeX, 0, -3.9); scene.add(fall);
  const trunkLen = 8.6, trunkR = 0.25;
  const trunkG = new THREE.CylinderGeometry(trunkR * 0.85, trunkR, trunkLen, 8); trunkG.translate(0, trunkLen / 2, 0);
  // Paler, fresher bark than the standing trees, so it reads lying across the dark path.
  const fallMat = new THREE.MeshStandardMaterial({ color: "#8a6a45", emissive: "#2a1d10", roughness: 0.9, flatShading: true });
  const trunk = shadowed(new THREE.Mesh(trunkG, fallMat)); fall.add(trunk);
  const crown = new THREE.Group(); crown.position.y = trunkLen; fall.add(crown);
  for (let k = 0; k < 4; k++) { const b = shadowed(new THREE.Mesh(new THREE.IcosahedronGeometry(1.0 + r() * 0.6, 1), leafMats[k % 5])); b.scale.set(1.2, 0.6, 1.1); b.position.set((r() - 0.5) * 1.6, (r() - 0.2) * 1.2, (r() - 0.5) * 1.6); crown.add(b); }
  const stump = shadowed(new THREE.Mesh(new THREE.CylinderGeometry(trunkR * 1.05, trunkR * 1.2, 0.5, 8), trunkMat)); stump.position.set(treeX, 0.25, -3.9); scene.add(stump);
  return { id: "jungle", scene, key, fall, trunk, crown, trunkR, trunkLen, treeX, near, update() {} };
}

/** Pieces for when the boulder smashes the fallen trunk: two halves and a spray of splinters. */
export function createSplinters(scene, treeX, trunkR) {
  const r = rngFor("splinters"), mat = std("#6b4f33"), pale = std("#c9a46a");
  const pieces = [];
  for (let k = 0; k < 26; k++) {
    const m = shadowed(new THREE.Mesh(new THREE.BoxGeometry(0.05 + r() * 0.08, 0.05 + r() * 0.06, 0.3 + r() * 0.6), r() < 0.5 ? mat : pale));
    m.visible = false; scene.add(m);
    pieces.push({ m, vx: 1 + r() * 5, vy: 3 + r() * 6, vz: (r() - 0.5) * 7, ax: (r() - 0.5) * 20, ay: (r() - 0.5) * 20, z: (r() - 0.5) * 6 });
  }
  return pieces;
}
export { makeHelmet };
