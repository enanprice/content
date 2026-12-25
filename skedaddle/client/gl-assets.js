// Loads the 3D scene's models, textures and recordings from assets3d/, once each.
import { Texture, GLTFLoader, HDRLoader, TextureLoader, MeshoptDecoder, RepeatWrapping, SRGBColorSpace, NoColorSpace, DoubleSide } from "./three.js";
const FrontSide = 0, BASE = new URL("../assets3d/", import.meta.url);
const gltf = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder), tex = new TextureLoader(), hdr = new HDRLoader();
const cache = new Map();
// Unpacked off the main thread where the browser can (older Safari gets the options wrong), so a big picture never holds up a frame.
const old = /^((?!chrome|android).)*safari/i.test(navigator.userAgent) && +(/Version\/(\d+)/.exec(navigator.userAgent) || [0, 0])[1] < 17;
async function picture(u) {
  if (old || !window.createImageBitmap) return tex.loadAsync(u);
  const r = await fetch(u); if (!r.ok) throw new Error(u + " " + r.status);
  const t = new Texture(await createImageBitmap(await r.blob(), { imageOrientation: "flipY", premultiplyAlpha: "none", colorSpaceConversion: "none" }));
  t.flipY = false; t.needsUpdate = true; return t;
}
const once = (k, f) => { if (!cache.has(k)) { const p = f(); cache.set(k, p); p.then(v => { p.value = v; }, () => cache.delete(k)); } return cache.get(k); };   // a dropped download can be tried again
/** Every shape and picture used under these objects. */
export function used(roots) {
  const all = new Set(), add = v => { if (v && v.isTexture) all.add(v); };
  for (const r of roots) r.traverse(o => { if (o.geometry) all.add(o.geometry); for (const m of [].concat(o.material || [])) { Object.values(m).forEach(add); Object.values(m.uniforms || {}).forEach(u => add(u.value)); (m.userData.maps || []).forEach(add); } });
  return all;
}
const url = p => new URL(p, BASE).href;
// Solid models show their outside only: drawn double-sided, slivers of the inside catch the sun as bright dots along every outline.
const solid = m => { if (m.side === DoubleSide && !m.alphaTest && !m.transparent && m.name !== "sock") m.side = FrontSide; };
export const ASSETS = {
  url,
  /** Forget scenery that nothing in `keep` uses, so its pictures leave memory. The browser still has the files. */
  sweep(keep) {
    for (const [k, p] of cache) {
      if (!/^museum\/.*\.(glb|webp)$/.test(k) || !p.value) continue;
      const parts = p.value.isTexture ? [p.value] : [...used([p.value.scene])]; if (parts.some(x => keep.has(x))) continue;
      parts.forEach(x => x.dispose()); cache.delete(k);
    }
  },
  glb: p => once(p, async () => { const g = await gltf.loadAsync(url(p)); g.scene.traverse(o => o.isMesh && [].concat(o.material).forEach(solid)); return g; }),
  hdr: p => once(p, () => hdr.loadAsync(url(p))),
  json: p => once(p, async () => { const r = await fetch(url(p)); if (!r.ok) throw new Error(p + " " + r.status); return r.json(); }),
  tex: (p, { srgb = false, repeat = true, aniso = 4 } = {}) => once(p, async () => { const t = await picture(url(p)); t.colorSpace = srgb ? SRGBColorSpace : NoColorSpace; if (repeat) t.wrapS = t.wrapT = RepeatWrapping; t.anisotropy = matchMedia("(pointer: coarse)").matches ? Math.min(aniso, 2) : aniso; return t; })
};
