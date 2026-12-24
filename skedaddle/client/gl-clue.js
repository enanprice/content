// The easter egg in 3D: on a clue round an answer stands beside the path on a board, a couple of seconds into the
// question, once, and nothing says it's a clue.
// It looks like one of the museum's own labels.
import * as T from "./three.js";
import { half, pathX } from "./gl-world.js";

const DELAY = 2.4, W = 1024, H = 300;   // seconds, so the question gets read first
/** How far beyond the path, and how high, the board hangs in places without a verge to stand on. */
const SPOT = { aquarium: [1.4, .7], roof: [.4, 1.7] };

export function createClue(scene) {
  const canvas = document.createElement("canvas"); canvas.width = W; canvas.height = H;
  const map = new T.CanvasTexture(canvas); map.colorSpace = T.SRGBColorSpace; map.anisotropy = 8;
  const face = new T.MeshStandardMaterial({ map, roughness: .88 }), post = new T.MeshStandardMaterial({ color: 0x8c8f94, metalness: .8, roughness: .4 });
  const root = new T.Group(), board = new T.Mesh(new T.BoxGeometry(.06, .56, 1.9), face); root.add(board);
  for (const z of [-.72, .72]) { const p = new T.Mesh(new T.CylinderGeometry(.045, .055, 4, 8), post); p.position.set(.07, -1.8, z); root.add(p); }
  root.traverse(o => { if (o.isMesh) o.castShadow = o.receiveShadow = true; }); root.rotation.set(0, 0, 0); root.visible = false; scene.add(root);
  let pending = null, shown = null;

  function paint(text) {   // a gallery label: ivory card, ink letters, a red band
    const g = canvas.getContext("2d"); g.fillStyle = "#efe8d6"; g.fillRect(0, 0, W, H); g.fillStyle = "#c3281a"; g.fillRect(0, H - 34, W, 34);
    let px = 150; g.textAlign = "center"; g.textBaseline = "middle"; const font = () => (g.font = `700 ${px}px Archivo, sans-serif`);
    for (font(); px > 40 && g.measureText(text).width > W * .88; px -= 6) font(); font();
    g.fillStyle = "#141a2c"; g.fillText(text, W / 2, (H - 34) / 2 + 6);
    map.needsUpdate = true;
  }
  return {
    arm(text, t) { pending = { text: String(text).toUpperCase(), at: t + DELAY }; },
    /** The question ended: a clue that hasn't appeared yet never will (one already in view goes by). */
    cancel() { pending = null; },
    clear() { pending = shown = null; root.visible = false; },
    get text() { return shown; },
    update(st, zone, height) {
      if (pending && st.t >= pending.at) {
        const z = st.z + 13, [d, y] = SPOT[zone] || [.9, 0], x = pathX(z) + half(z) + d; shown = pending.text; pending = null;
        paint(shown); root.position.set(x, y || height(x, z) + 1.6, z); root.visible = true;
        root.children.forEach((c, i) => { if (i) c.visible = !y || /aquarium/.test(zone); });
      }
      if (shown && st.z > root.position.z + 16) this.clear();
    }
  };
}
