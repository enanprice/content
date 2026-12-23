// The easter egg in 3D: on a clue round an answer stands beside the path on a board, a couple of seconds into the
// question, once, and nothing says it's a clue. Stone in the temple, weathered timber everywhere else.
import * as T from "./three.js";
import { half, pathX } from "./gl-world.js";

const DELAY = 2.4, W = 1024, H = 300;   // seconds, so the question gets read first
/** How far beyond the path, and how high, the board hangs in places without a verge to stand on. */
const SPOT = { river: [4.6, 1.5], gorge: [-.55, .75], temple: [.55, 1.75], cavern: [.5, 1.7], mine: [.9, 1.9], airstrip: [3.2, 3.5] };

export function createClue(scene) {
  const canvas = document.createElement("canvas"); canvas.width = W; canvas.height = H;
  const map = new T.CanvasTexture(canvas); map.colorSpace = T.SRGBColorSpace; map.anisotropy = 8;
  const face = new T.MeshStandardMaterial({ map, roughness: .88 }), post = new T.MeshStandardMaterial({ color: 0x4a3420, roughness: .9 });
  const root = new T.Group(), board = new T.Mesh(new T.BoxGeometry(.06, .56, 1.9), face); root.add(board);
  for (const z of [-.72, .72]) { const p = new T.Mesh(new T.CylinderGeometry(.045, .055, 4, 8), post); p.position.set(.07, -1.8, z); root.add(p); }
  root.traverse(o => { if (o.isMesh) o.castShadow = o.receiveShadow = true; }); root.rotation.set(0, 0, .03); root.visible = false; scene.add(root);
  let pending = null, shown = null;

  function paint(text, stone) {
    const g = canvas.getContext("2d"), n = Math.random;
    g.fillStyle = stone ? "#b5a183" : "#b48c5a"; g.fillRect(0, 0, W, H);
    for (let i = 0; i < 900; i++) { g.fillStyle = `rgba(${n() < .5 ? "20,12,5" : "210,180,130"},${n() * .12})`; stone ? g.fillRect(n() * W, n() * H, 2 + n() * 9, 2 + n() * 7) : g.fillRect(n() * W, n() * H, 60 + n() * 300, 1 + n() * 2); }
    if (!stone) { g.fillStyle = "rgba(15,8,3,.75)"; for (const y of [98, 200]) g.fillRect(0, y, W, 5); }
    let px = 150; g.textAlign = "center"; g.textBaseline = "middle"; const font = () => (g.font = `${px}px "IM Fell English SC", Georgia, serif`);
    for (font(); px > 40 && g.measureText(text).width > W * .88; px -= 6) font(); font();
    g.fillStyle = "rgba(245,220,170,.6)"; g.fillText(text, W / 2 + 3, H / 2 + 8); g.fillStyle = "#120803"; g.fillText(text, W / 2, H / 2 + 4);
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
        paint(shown, zone === "temple"); root.position.set(x, y || height(x, z) + 1.6, z); root.visible = true;
        root.children.forEach((c, i) => { if (i) c.visible = !y || /river|airstrip/.test(zone); });
      }
      if (shown && st.z > root.position.z + 16) this.clear();
    }
  };
}
