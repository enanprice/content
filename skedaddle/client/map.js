// The expedition map (start and results screens) and the hanging vines, drawn as inline SVG in
// ink on parchment. Flat and still on purpose: the scene behind does the moving.
import { ZONES } from "./zones.js";
import { CONFIG } from "../shared/config.js";

const NS = "http://www.w3.org/2000/svg";
const el = (name, attrs = {}, parent) => {
  const e = document.createElementNS(NS, name);
  for (const [k, v] of Object.entries(attrs)) e.setAttribute(k, v);
  if (parent) parent.appendChild(e);
  return e;
};
// A fixed wobble, so the map is hand-drawn but the same every time.
const rng = seed => () => ((seed = (seed * 16807) % 2147483647) / 2147483647);

const W = 340, H = 152;
/** Where stage n (1-20) sits on the route: a winding line from the temple (left) to the airstrip (right). */
function stop(n) {
  const t = (n - 1) / (CONFIG.ROUNDS - 1);
  const x = 22 + t * (W - 44);
  // Kept inside the middle of the box, so the pictures and names above and below always fit.
  const y = H * 0.5 + Math.sin(t * Math.PI * 2.6 + 0.4) * H * 0.15 + Math.sin(t * 17) * 2.5;
  return { x, y };
}

// Little ink pictures for each zone, drawn around (0, 0), about 22 wide.
const GLYPHS = {
  temple: "M-11 6h22M-9 6v-4h18v4M-7 2v-4h14v4M-5-2v-4h10v4M-2-6v-3h4v3",
  cavern: "M-12 7c0-10 5-15 12-15s12 5 12 15M-6 7c0-6 3-9 6-9s6 3 6 9",
  jungle: "M0 8V-5M0-5c-4-4-9-3-11 0M0-5c4-4 9-3 11 0M0-5c-2-4-1-7 2-8M0-5c-5-1-8 2-8 5M0-5c5-1 8 2 8 5",
  river: "M-12-2c3-3 5 3 8 0s5 3 8 0 5 3 8 0M-12 4c3-3 5 3 8 0s5 3 8 0 5 3 8 0",
  jeep: "M-11 3h22v-5h-6l-3-4h-8l-2 4h-3zM-6 6a2.5 2.5 0 1 0 .1 0M6 6a2.5 2.5 0 1 0 .1 0",
  gorge: "M-12-4c6 6 18 6 24 0M-12 0c6 6 18 6 24 0M-8 1v-3M-4 3v-4M0 4v-4M4 3v-4M8 1v-3M-12-6v10M12-6v10",
  mine: "M-10 7l20-14M-12-5c4-4 10-4 12 1M4 7h-8l-2-6h12z",
  airstrip: "M-12 0h24M-2-8l3 8-3 8M6-3l2 3-2 3M-9-2l-3-2M-9 2l-3 2",
};
const COMPASS = "M0-13l3 10 10 3-10 3-3 10-3-10-10-3 10-3z";

/**
 * Draw the route into an <svg>. `reached`: the stage the run got to (0 = not started);
 * `ended`: "escaped" | "crushed" | null.
 */
export function drawRoute(svg, { reached = 0, ended = null } = {}) {
  svg.replaceChildren();
  svg.setAttribute("viewBox", `0 0 ${W} ${H}`);
  const r = rng(11);
  // Faint grid lines, as on a survey map.
  const grid = el("g", { class: "map-grid" }, svg);
  for (let x = 40; x < W; x += 40) el("path", { d: `M${x} 4V${H - 4}` }, grid);
  for (let y = 26; y < H; y += 26) el("path", { d: `M4 ${y}H${W - 4}` }, grid);
  // The route: dashed ink through every stop; the part already run is solid.
  const pts = Array.from({ length: CONFIG.ROUNDS }, (_, i) => stop(i + 1));
  const line = (a, b) => pts.slice(a, b).map((p, i) => `${i ? "L" : "M"}${p.x.toFixed(1)} ${p.y.toFixed(1)}`).join("");
  el("path", { d: line(0, pts.length), class: "map-route" }, svg);
  if (reached > 1) el("path", { d: line(0, Math.min(reached, pts.length)), class: "map-route done" }, svg);
  // Zone pictures and names, alternating above and below the line.
  ZONES.forEach((z, i) => {
    const mid = stop((z.from + z.to) / 2), up = i % 2 === 0;
    const gy = mid.y + (up ? -26 : 26) + (r() - 0.5) * 4;
    el("path", { d: GLYPHS[z.id] || "", class: "map-glyph", transform: `translate(${mid.x.toFixed(1)} ${gy.toFixed(1)})` }, svg);
    const t = el("text", { x: mid.x.toFixed(1), y: (gy + (up ? -12 : 19)).toFixed(1), class: "map-name" }, svg);
    t.textContent = z.name;
  });
  // The stops.
  pts.forEach((p, i) => {
    const n = i + 1, passed = n < reached || (ended === "escaped" && n <= reached);
    el("circle", { cx: p.x.toFixed(1), cy: p.y.toFixed(1), r: n === 1 || n === CONFIG.ROUNDS ? 3.6 : 2.4, class: passed ? "map-stop done" : "map-stop" }, svg);
  });
  // Where the run ended: an X where the boulder caught you, a star if you got out.
  if (ended && reached) {
    const p = stop(Math.min(reached, CONFIG.ROUNDS));
    if (ended === "escaped") el("path", { d: COMPASS, class: "map-star", transform: `translate(${p.x.toFixed(1)} ${p.y.toFixed(1)}) scale(.7)` }, svg);
    else el("path", { d: `M${p.x - 6} ${p.y - 6}l12 12M${p.x + 6} ${p.y - 6}l-12 12`, class: "map-x" }, svg);
  }
  // A compass rose in the corner.
  const c = el("g", { class: "map-compass", transform: `translate(${W - 22} 22)` }, svg);
  el("circle", { r: 11 }, c);
  el("path", { d: COMPASS }, c);
  const nn = el("text", { y: -15, class: "map-n" }, c); nn.textContent = "N";
}

/** A vine hanging from the top edge: a wavy stem with leaves. `len` in px, `seed` picks its shape. */
function vine(len, seed) {
  const r = rng(seed), svg = el("svg", { class: "vine", viewBox: `-30 0 60 ${len}`, width: 60, height: len, "aria-hidden": "true" });
  let d = "M0 0", x = 0;
  const pts = [];
  for (let y = 0; y < len; y += 18) {
    const nx = Math.sin(y / 23 + seed) * 7 + (r() - 0.5) * 3;
    d += `Q${(x + nx) / 2 + (r() - 0.5) * 6} ${y + 9} ${nx.toFixed(1)} ${y + 18}`;
    x = nx; pts.push({ x: nx, y: y + 18 });
  }
  el("path", { d, class: "vine-stem" }, svg);
  pts.forEach((p, i) => {
    if (p.y > len - 6) return;
    const side = i % 2 ? 1 : -1, size = 0.7 + r() * 0.5 - (p.y / len) * 0.3, rot = side * (35 + r() * 30);
    el("path", { d: "M0 0c4-6 12-7 16-3-4 5-11 7-16 3z", class: i % 3 ? "vine-leaf" : "vine-leaf dark",
      transform: `translate(${p.x.toFixed(1)} ${p.y.toFixed(1)}) rotate(${(side > 0 ? rot : 180 + rot).toFixed(0)}) scale(${size.toFixed(2)})` }, svg);
  });
  return svg;
}

/** Hang vines over a box's top corners (and a short one in between). Idempotent. */
export function hangVines(box, lengths = [150, 70, 110]) {
  if (!box || box.querySelector(":scope > .vines")) return;
  const wrap = document.createElement("div");
  wrap.className = "vines";
  wrap.setAttribute("aria-hidden", "true");
  const spots = ["left", "mid", "right"];
  lengths.forEach((len, i) => {
    if (!len) return;
    const v = vine(len, 3 + i * 7);
    v.classList.add(`vine-${spots[i]}`);
    wrap.appendChild(v);
  });
  box.prepend(wrap);
}
