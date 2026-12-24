// The museum floor plan (start and results screens), as inline SVG: eight rooms, and the way out through them.
import { ZONES } from "./zones.js";
import { CONFIG } from "../shared/config.js";

const NS = "http://www.w3.org/2000/svg";
const el = (name, attrs = {}, parent) => {
  const e = document.createElementNS(NS, name);
  for (const [k, v] of Object.entries(attrs)) e.setAttribute(k, v);
  if (parent) parent.appendChild(e);
  return e;
};
const W = 340, H = 132, CW = 83, RH = 62, X0 = 4, Y0 = 4, DOWN = X0 + CW * 3.88;   // DOWN: the stairs from the Aquarium to the Space Hall
const SHORT = { dino: "Dinosaurs", egypt: "Egypt", statues: "Sculpture", aquarium: "Aquarium", space: "Space", armoury: "Armoury", stores: "Stores", roof: "Rooftop" };
/** Top row left to right, then back along the bottom row. */
const room = i => ({ x: X0 + (i < 4 ? i : 7 - i) * CW, y: Y0 + (i < 4 ? 0 : RH), back: i > 3 });
/** Where stage n (1-20) sits: spread along its room's width, in the running direction. */
function stop(n) {
  const i = ZONES.findIndex(z => n >= z.from && n <= z.to), z = ZONES[i], r = room(i), k = (n - z.from + 1) / (z.to - z.from + 2);
  return { x: r.x + CW * (r.back ? 1 - k : k), y: r.y + 40 };
}

/** Draw the plan into an <svg>. `reached`: the stage the run got to (0 = not started); `ended`: "escaped" | "crushed" | null. */
export function drawRoute(svg, { reached = 0, ended = null } = {}) {
  svg.replaceChildren();
  svg.setAttribute("viewBox", `0 0 ${W} ${H}`);
  ZONES.forEach((z, i) => {
    const r = room(i);
    el("rect", { x: r.x, y: r.y, width: CW, height: RH, class: reached >= z.from ? "map-room done" : "map-room" }, svg);
  });
  ZONES.forEach((z, i) => {   // the names, then a doorway to the next room
    const r = room(i), t = el("text", { x: r.x + CW / 2, y: r.y + 20, class: "map-name" }, svg); t.textContent = SHORT[z.id];
    if (i === 7) return;
    const d = i === 3 ? `M${DOWN - 7} ${r.y + RH}h15.6` : `M${r.back ? r.x : r.x + CW} ${r.y + 31}v18`;
    el("path", { d, stroke: "#fff", "stroke-width": 3.4 }, svg);
  });
  const pts = Array.from({ length: CONFIG.ROUNDS }, (_, i) => stop(i + 1));
  const line = n => pts.slice(0, n).map((p, i) => `${i ? "L" : "M"}${p.x.toFixed(1)} ${p.y.toFixed(1)}`).join("").replace(/L([\d.]+) 106(?:\.0)?/, `L${DOWN} 44L${DOWN} 106L$1 106`);
  el("path", { d: line(pts.length), class: "map-route" }, svg);
  if (reached > 1) el("path", { d: line(Math.min(reached, pts.length)), class: "map-route done" }, svg);
  pts.forEach((p, i) => {
    const n = i + 1, passed = n < reached || (ended === "escaped" && n <= reached);
    el("circle", { cx: p.x.toFixed(1), cy: p.y, r: 3.4, class: passed ? "map-stop done" : "map-stop" }, svg);
  });
  if (!ended || !reached) return;   // a star if you got out, a cross where the head got you
  const p = stop(Math.min(reached, CONFIG.ROUNDS));
  if (ended === "escaped") el("path", { d: "M0-9l2.6 6 6.4.6-4.8 4.3 1.4 6.4L0 5l-5.6 3.3 1.4-6.4L-9-2.4l6.4-.6z", class: "map-star", transform: `translate(${p.x.toFixed(1)} ${p.y})` }, svg);
  else el("path", { d: `M${p.x - 6} ${p.y - 6}l12 12M${p.x + 6} ${p.y - 6}l-12 12`, class: "map-x" }, svg);
}
