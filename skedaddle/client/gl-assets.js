// Loads the 3D scene's models, textures and recordings from assets3d/, once each.
import { GLTFLoader, HDRLoader, TextureLoader, MeshoptDecoder, RepeatWrapping, SRGBColorSpace, NoColorSpace } from "./three.js";
const BASE = new URL("../assets3d/", import.meta.url);
const gltf = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder), tex = new TextureLoader(), hdr = new HDRLoader();
const cache = new Map();
const once = (k, f) => { if (!cache.has(k)) cache.set(k, f()); return cache.get(k); };
const url = p => new URL(p, BASE).href;
export const ASSETS = {
  url,
  glb: p => once(p, () => gltf.loadAsync(url(p))),
  hdr: p => once(p, () => hdr.loadAsync(url(p))),
  json: p => once(p, async () => { const r = await fetch(url(p)); if (!r.ok) throw new Error(p + " " + r.status); return r.json(); }),
  tex: (p, { srgb = false, repeat = true, aniso = 8 } = {}) => once(p, async () => { const t = await tex.loadAsync(url(p)); t.colorSpace = srgb ? SRGBColorSpace : NoColorSpace; if (repeat) t.wrapS = t.wrapT = RepeatWrapping; t.anisotropy = aniso; return t; })
};
