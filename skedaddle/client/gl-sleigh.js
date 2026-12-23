// Santa's sleigh and six reindeer, crossing the sky behind the trees every so often (17 December to 1 January).
import * as T from "./three.js";
import { pathX } from "./gl-world.js";

const BROWN = [.16, .085, .045], PALE = [.42, .33, .24], DARK = [.035, .025, .02], HORN = [.38, .29, .18], RED = [.42, .018, .02], WHITE = [.78, .80, .84], GOLD = [.75, .46, .10], SKIN = [.62, .33, .22], SACK = [.24, .15, .075], LEATHER = [.07, .03, .015];

/** One mesh out of many coloured parts. */
function fuse(parts, opts = {}) {
  const pos = [], nor = [], col = [];
  for (const [geo, c] of parts) { const g = geo.index ? geo.toNonIndexed() : geo; pos.push(...g.attributes.position.array); nor.push(...g.attributes.normal.array); for (let i = 0; i < g.attributes.position.count; i++) col.push(...c); }
  const g = new T.BufferGeometry(); for (const [n, a] of [["position", pos], ["normal", nor], ["color", col]]) g.setAttribute(n, new T.Float32BufferAttribute(a, 3));
  return new T.Mesh(g, new T.MeshStandardMaterial({ vertexColors: true, roughness: .75, side: T.DoubleSide, ...opts }));
}
/** A limb or a body: a round skin over a curve. Each point is [y, z, radius, x]; the world runs along +z. */
function limb(pts, seg = 28, ring = 12) {
  const curve = new T.CatmullRomCurve3(pts.map(([y, z, , x = 0]) => new T.Vector3(x, y, z))), g = new T.TubeGeometry(curve, seg, 1, ring), p = g.attributes.position, at = new T.Vector3(), v = new T.Vector3();
  for (let i = 0; i <= seg; i++) {
    const t = i / seg, k = t * (pts.length - 1), a = Math.min(pts.length - 2, Math.floor(k)), f = k - a, r = (pts[a][2] + (pts[a + 1][2] - pts[a][2]) * f * f * (3 - 2 * f)) * Math.sqrt(Math.min(1, .04 + Math.min(t, 1 - t) * 14));
    curve.getPointAt(t, at); for (let j = 0; j <= ring; j++) { const n = i * (ring + 1) + j; v.fromBufferAttribute(p, n).sub(at).multiplyScalar(r).add(at); p.setXYZ(n, v.x, v.y, v.z); }
  }
  g.computeVertexNormals(); return g;
}
const ball = (r, x, y, z, sx = 1, sy = 1, sz = 1) => new T.SphereGeometry(r, 18, 13).scale(sx, sy, sz).translate(x, y, z);

function deer(lead) {
  const g = new T.Group(), parts = [
    [limb([[1.10, -.80, .13], [1.16, -.62, .25], [1.10, -.2, .27], [1.10, .25, .29], [1.22, .55, .24], [1.48, .80, .15], [1.72, .95, .12]], 40, 16), BROWN],
    [limb([[1.74, .86, .10], [1.78, 1.0, .125], [1.70, 1.18, .085], [1.63, 1.34, .062]], 20, 12), BROWN], [ball(.20, 0, 1.33, .72, .75, 1.3, .8), PALE], [ball(.10, 0, 1.20, -.86, .8, 1.2, .7), WHITE],
    [ball(.27, 0, 1.12, .27, 1.06, 1.12, .16), RED]];
  for (const s of [-1, 1]) {
    parts.push([ball(.05, s * .15, 1.84, .92, 1.6, .7, .5), BROWN], [ball(.02, s * .10, 1.79, 1.06), DARK]);
    parts.push([limb([[1.84, .94, .024, s * .06], [2.10, .80, .022, s * .20], [2.36, .84, .018, s * .30], [2.58, 1.02, .008, s * .26]], 16, 6), HORN]);
    for (const [y, z, x, dy, dz] of [[2.02, .84, .15, .10, .24], [2.26, .82, .27, .20, -.14], [2.44, .90, .29, .20, .02]]) parts.push([limb([[y, z, .016, s * x], [y + dy, z + dz, .006, s * (x + .04)]], 6, 5), HORN]);
  }
  g.add(fuse(parts)); g.add(new T.Mesh(ball(.045, 0, 1.64, 1.39), lead ? new T.MeshStandardMaterial({ color: 0xff2010, emissive: 0xff1808, emissiveIntensity: 5 }) : new T.MeshStandardMaterial({ color: 0x0a0807, roughness: .4 })));
  // Two-part legs, so the gallop bends at the knee.
  g.legs = [];
  for (const [x, z, back] of [[-.13, .42, 0], [.13, .42, 0], [-.14, -.58, 1], [.14, -.58, 1]]) {
    const hip = new T.Group(), knee = new T.Group(); hip.position.set(x, 1.02, z); knee.position.y = -.46; hip.add(fuse([[limb([[.12, 0, .09], [-.1, 0, back ? .13 : .10], [-.46, 0, .052]], 12, 9), BROWN]]), knee);
    knee.add(fuse([[limb([[.03, 0, .05], [-.24, 0, .034], [-.46, 0, .032]], 12, 8), BROWN], [ball(.045, 0, -.49, .02, .8, 1, 1.3), DARK]])); g.add(hip); g.legs.push([hip, knee, back]);
  }
  return g;
}

function sleigh() {
  // The tub: a side profile with a curled front and a high back, skinned across its width.
  const top = [[1.75, -1.25], [1.42, -1.12], [1.12, -.80], [.98, -.35], [.96, .2], [1.08, .62], [1.36, .88], [1.62, .86]], low = [[1.72, -1.36], [1.1, -1.24], [.62, -.95], [.46, -.45], [.44, .2], [.52, .68], [.84, 1.02], [1.66, 1.0]];
  const curve = a => new T.CatmullRomCurve3(a.map(([y, z]) => new T.Vector3(0, y, z))).getPoints(40), up = curve(top), dn = curve(low), p = [], quad = (a, b, c, d) => p.push(...a, ...b, ...c, ...a, ...c, ...d);
  for (let i = 0; i < 40; i++) {
    for (const s of [-1, 1]) quad([s * .58, up[i].y, up[i].z], [s * .58, up[i + 1].y, up[i + 1].z], [s * .5, dn[i + 1].y, dn[i + 1].z], [s * .5, dn[i].y, dn[i].z]);
    quad([-.5, dn[i].y, dn[i].z], [-.5, dn[i + 1].y, dn[i + 1].z], [.5, dn[i + 1].y, dn[i + 1].z], [.5, dn[i].y, dn[i].z]);
  }
  const tub = new T.BufferGeometry(); tub.setAttribute("position", new T.Float32BufferAttribute(p, 3)); tub.computeVertexNormals();
  const parts = [[tub, RED]];
  for (const s of [-1, 1]) {
    parts.push([limb(top.map(([y, z]) => [y, z, .035, s * .58]), 40, 8), GOLD], [limb([[.12, -1.5, .035, s * .5], [.08, -.8, .035, s * .5], [.08, .6, .035, s * .5], [.16, 1.25, .035, s * .5], [.52, 1.62, .035, s * .5], [.86, 1.5, .03, s * .5], [.84, 1.28, .025, s * .5]], 44, 8), GOLD]);
    for (const z of [-.7, .45]) parts.push([limb([[.5, z, .028, s * .48], [.08, z + .05, .028, s * .5]], 6, 7), GOLD]);
  }
  // The man himself, reins in hand, and the sack behind him.
  parts.push([limb([[.9, .02, .34], [1.15, 0, .37], [1.45, .03, .31], [1.68, .06, .15]], 22, 16), RED], [ball(.36, 0, 1.07, .02, 1, .16, 1), LEATHER], [ball(.15, 0, 1.84, .10), SKIN], [ball(.05, 0, 1.82, .25), SKIN],
    [ball(.17, 0, 1.70, .17, .95, 1.15, .75), WHITE], [ball(.165, 0, 1.93, .07, 1, .3, 1), WHITE], [limb([[1.92, .07, .155], [2.06, .02, .11], [2.14, -.12, .06], [2.08, -.28, .03]], 16, 12), RED], [ball(.055, 0, 2.06, -.30), WHITE],
    [limb([[.95, .2, .15, -.16], [.98, .5, .13, -.17], [.7, .66, .10, -.17]], 14, 10), RED], [limb([[.95, .2, .15, .16], [.98, .5, .13, .17], [.7, .66, .10, .17]], 14, 10), RED],
    [limb([[1.0, -.62, .34], [1.35, -.66, .44], [1.75, -.70, .36], [2.02, -.66, .10], [2.12, -.62, .14]], 24, 16), SACK]);
  for (const s of [-1, 1]) parts.push([limb([[1.56, .06, .12, s * .27], [1.34, .26, .10, s * .36], [1.36, .52, .08, s * .22]], 14, 10), RED], [ball(.085, s * .21, 1.36, .56), WHITE], [ball(.065, s * .20, 1.37, .64), LEATHER]);
  for (const [x, y, z, c] of [[-.25, 1.45, -.95, [.03, .16, .06]], [.22, 1.5, -1.0, [.05, .10, .36]]]) parts.push([new T.BoxGeometry(.32, .32, .32).rotateX(.3).rotateY(.4).translate(x, y, z), c]);
  return fuse(parts, { roughness: .5 });
}

export function createSleigh(scene) {
  const g = new T.Group(), herd = [], rein = []; g.visible = false; scene.add(g);
  g.add(sleigh());
  for (let r = 0; r < 3; r++) for (const s of [-1, 1]) { const d = deer(r === 2 && s < 0); d.position.set(s * .5, 0, 3.1 + r * 2.5); d.phase = r * .9 + (s > 0 ? .5 : 0); herd.push(d); g.add(d); }
  for (const s of [-1, 1]) rein.push([limb([[1.36, .64, .014, s * .2], [1.22, 2.2, .014, s * .4], [1.36, 5.4, .014, s * .22], [1.30, 8.4, .014, s * .3]], 40, 5), LEATHER]);
  g.add(fuse(rein));
  return {
    /** An upright phone sees less, and further behind him. Overtakes from left to right in about eleven seconds, then keeps out of sight for the rest of the round. */
    update(st, outdoors, tall) {
      const PERIOD = 24, k = (st.t % PERIOD) / 11, from = tall ? -28 : -31, to = tall ? 1 : 25; g.visible = Boolean(outdoors) && k < 1 && !st.fly; if (!g.visible) return;
      g.position.set(pathX(st.z) + 22, (tall ? 6.2 : 7.2) + Math.sin(st.t * .9) * .5 + k * 1.2, st.z + from + k * (to - from)); g.rotation.x = -.09 + Math.cos(st.t * .9) * .03;
      for (const d of herd) {
        const a = st.t * 9 + d.phase; d.position.y = Math.sin(a) * .09; d.rotation.x = Math.cos(a) * .05;
        for (const [hip, knee, back] of d.legs) { const q = a + (back ? 2.4 : 0) + (hip.position.x > 0 ? .5 : 0); hip.rotation.x = Math.sin(q) * .75; knee.rotation.x = Math.max(0, Math.cos(q)) * 1.2; }
      }
    }
  };
}
