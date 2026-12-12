// The easter egg's scenery: on a clue round (shared/clues.js picks them), an answer drifts past in
// the background a couple of seconds into the question, once, and never says it's a clue.
//   temple   carved into a stone tablet set in the wall
//   cavern   daubed in red ochre on the rock, beside a handprint
//   jungle   cut into a wooden sign hanging on vines
//   mine     chalked on a pit prop
//   open sky towed on a banner behind a biplane (river, jeep, rope bridge, airstrip)
// Carriers ride the parallax of the layer they belong to, so they sit in the world, not on the glass.
import { TAU } from "./paint.js";

const CARRIER = { temple: ["tablet", 0.72], cavern: ["ochre", 0.75], jungle: ["sign", 0.62], mine: ["chalk", 0.6],
                  river: ["plane"], jeep: ["plane"], gorge: ["plane"], airstrip: ["plane"] };
const DELAY = 2.4;        // seconds into the question, so the question gets read first
const FONT = '"IM Fell English SC", "Cinzel", Georgia, serif';

export function createClue(S) {
  let item = null, pending = null;

  function arm(text) { pending = { text: String(text), at: S.st.t + DELAY }; item = null; }
  function clear() { pending = null; item = null; }
  /** The question ended: a clue that hasn't appeared yet never will (one already in view drifts on). */
  function cancel() { pending = null; }

  function start() {
    const [kind, f = 0] = CARRIER[S.zone().id] || ["plane"];
    const u = S.u, px = Math.round(Math.max(12, 10.5 * u));
    const g = S.ctx; g.save(); g.font = `${px}px ${FONT}`;
    const tw = g.measureText(pending.text.toUpperCase()).width; g.restore();
    item = { kind, f, text: pending.text.toUpperCase(), px, tw, t: 0, flap: Math.random() * TAU };
    if (kind === "plane") { item.x = S.W + 40 * u; item.y = Math.max(S.floorY - S.rh * 2.5, S.H * 0.3); }
    else { item.lx = S.st.x * f + S.W + tw * 0.5 + 30 * u; item.y = S.floorY - S.rh * (kind === "sign" ? 1.7 : 1.45); }
    pending = null;
  }

  function update(dt) {
    if (pending && S.st.t >= pending.at && !S.st.wipe) start();
    if (!item) return;
    item.t += dt;
    if (item.kind === "plane") item.x -= (S.W * 0.16 + 40 * S.u + S.st.v * 0.08) * dt;
    const x = sx();
    if (x < -(item.tw + (item.kind === "plane" ? 140 : 60) * S.u)) item = null;
  }
  const sx = () => item.kind === "plane" ? item.x : item.lx - S.st.x * item.f;

  /** Wall-bound carriers: drawn with the ground objects, behind the explorer. */
  function drawWorld(g) {
    if (!item || item.kind === "plane") return;
    const u = S.u, x = sx(), y = item.y, w = item.tw + 18 * u, h = item.px + 12 * u;
    g.save();
    g.font = `${item.px}px ${FONT}`; g.textAlign = "center"; g.textBaseline = "middle";
    if (item.kind === "tablet") {
      g.fillStyle = "rgba(30,22,14,0.55)"; g.fillRect(x - w / 2 + 2 * u, y - h / 2 + 3 * u, w, h);      // recess shadow
      g.fillStyle = "#7d6a4d"; g.fillRect(x - w / 2, y - h / 2, w, h);
      g.strokeStyle = "rgba(40,28,16,0.7)"; g.lineWidth = 1.2 * u; g.strokeRect(x - w / 2 + 2.5 * u, y - h / 2 + 2.5 * u, w - 5 * u, h - 5 * u);
      g.fillStyle = "rgba(255,236,200,0.22)"; g.fillText(item.text, x + 0.6 * u, y + 0.9 * u);             // lit lower lip of the cut
      g.fillStyle = "rgba(34,24,14,0.88)"; g.fillText(item.text, x, y);
    } else if (item.kind === "ochre") {
      g.globalAlpha = 0.62;
      g.fillStyle = "#9a3b1e"; g.fillText(item.text, x, y);
      g.globalAlpha = 0.25; g.fillText(item.text, x + 0.8 * u, y - 0.5 * u);                              // a second, dry-brush pass
      g.globalAlpha = 0.5; hand(g, x - item.tw / 2 - 10 * u, y + 1 * u, u);
    } else if (item.kind === "sign") {
      const sway = Math.sin(item.t * 1.6) * 0.04;
      g.translate(x, y - h / 2); g.rotate(sway); g.translate(-x, -(y - h / 2));
      g.strokeStyle = "#3d5a22"; g.lineWidth = 1.6 * u;                                                     // vines up into the canopy
      for (const s of [-1, 1]) { g.beginPath(); g.moveTo(x + s * w * 0.36, y - h / 2); g.quadraticCurveTo(x + s * w * 0.42, y - h * 2, x + s * w * 0.3, -10); g.stroke(); }
      g.fillStyle = "#5a3e24"; g.fillRect(x - w / 2, y - h / 2, w, h);
      g.fillStyle = "rgba(0,0,0,0.18)"; for (let k = 1; k < 3; k++) g.fillRect(x - w / 2, y - h / 2 + (h * k) / 3, w, 0.8 * u);
      g.fillStyle = "rgba(225,190,135,0.85)"; g.fillText(item.text, x, y + 0.5 * u);                         // fresh-cut wood
      g.fillStyle = "#4f7a2a"; for (const s of [-1, 1]) { g.beginPath(); g.ellipse(x + s * w * 0.38, y - h / 2 - 2 * u, 3.4 * u, 1.6 * u, s * 0.6, 0, TAU); g.fill(); }
    } else if (item.kind === "chalk") {
      g.fillStyle = "#4a3726"; g.fillRect(x - w / 2, y - h / 2, w, h);                                       // a plank nailed to the prop
      g.fillStyle = "rgba(0,0,0,0.25)"; g.fillRect(x - w / 2, y + h / 2 - 2 * u, w, 2 * u);
      g.fillStyle = "#8f8f8f"; for (const s of [-1, 1]) { g.beginPath(); g.arc(x + s * (w / 2 - 3 * u), y, 1 * u, 0, TAU); g.fill(); }
      g.globalAlpha = 0.78; g.fillStyle = "#e8e4d8"; g.fillText(item.text, x, y + 0.5 * u);
      g.globalAlpha = 0.3; g.fillText(item.text, x + 0.5 * u, y + 0.2 * u);
    }
    g.restore();
  }

  /** The biplane and its banner: drawn in the sky pass. */
  function drawSky(g) {
    if (!item || item.kind !== "plane") return;
    const u = S.u, x = item.x, y = item.y + Math.sin(item.t * 1.3) * 3 * u, t = item.t;
    g.save();
    // Banner first, trailing behind (to the right): tow line, then a cloth that ripples.
    const bx = x + 34 * u, bw = item.tw + 16 * u, bh = item.px + 8 * u;
    g.strokeStyle = "rgba(40,30,20,0.7)"; g.lineWidth = 0.8 * u;
    g.beginPath(); g.moveTo(x + 8 * u, y + 1 * u); g.lineTo(bx, y + 2 * u); g.stroke();
    g.beginPath();
    const N = 12;
    for (let i = 0; i <= N; i++) { const px = bx + (bw * i) / N, wy = Math.sin(t * 7 - i * 0.7) * 1.6 * u * (i / N); i ? g.lineTo(px, y - bh / 2 + 2 * u + wy) : g.moveTo(px, y - bh / 2 + 2 * u + wy); }
    for (let i = N; i >= 0; i--) { const px = bx + (bw * i) / N, wy = Math.sin(t * 7 - i * 0.7) * 1.6 * u * (i / N); g.lineTo(px, y + bh / 2 + 2 * u + wy); }
    g.closePath(); g.fillStyle = "#efe3c4"; g.fill(); g.strokeStyle = "rgba(120,40,20,0.7)"; g.lineWidth = 0.8 * u; g.stroke();
    g.font = `${item.px}px ${FONT}`; g.textAlign = "center"; g.textBaseline = "middle";
    g.fillStyle = "#7a2414"; g.fillText(item.text, bx + bw / 2, y + 2.5 * u + Math.sin(t * 7 - N * 0.35) * 0.8 * u);
    // The biplane, flying left: fuselage, two wings and struts, tail, a spinning prop.
    g.fillStyle = "#8c2a18";
    g.beginPath(); g.moveTo(x - 14 * u, y); g.quadraticCurveTo(x - 12 * u, y - 3.5 * u, x - 2 * u, y - 2.6 * u); g.lineTo(x + 12 * u, y - 1 * u);
    g.lineTo(x + 14 * u, y - 6 * u); g.lineTo(x + 16 * u, y - 6 * u); g.lineTo(x + 15 * u, y + 1 * u); g.quadraticCurveTo(x - 4 * u, y + 3.2 * u, x - 14 * u, y + 1.5 * u); g.closePath(); g.fill();
    g.fillStyle = "#c9a35c"; g.fillRect(x - 9 * u, y - 7.5 * u, 13 * u, 1.8 * u); g.fillRect(x - 10 * u, y + 0.5 * u, 14 * u, 1.8 * u);
    g.strokeStyle = "#3a2516"; g.lineWidth = 0.7 * u; g.beginPath();
    for (const k of [-7, 1]) { g.moveTo(x + k * u, y - 5.7 * u); g.lineTo(x + k * u, y + 0.5 * u); } g.stroke();
    g.fillStyle = "#2a1a10"; g.beginPath(); g.arc(x - 4 * u, y - 3.5 * u, 1.2 * u, 0, TAU); g.fill();       // pilot
    g.fillStyle = `rgba(60,50,40,${0.35 + 0.2 * Math.sin(t * 60)})`;
    g.beginPath(); g.ellipse(x - 14.6 * u, y + 0.4 * u, 0.9 * u, 5 * u, 0, 0, TAU); g.fill();
    g.restore();
  }

  return { arm, clear, cancel, update, drawWorld, drawSky, get active() { return !!item || !!pending; }, get text() { return item ? item.text : pending ? pending.text : null; } };
}

function hand(g, x, y, u) {
  g.beginPath(); g.ellipse(x, y + 2 * u, 3.2 * u, 3.6 * u, 0, 0, TAU); g.fill();
  for (const [dx, a, l] of [[-2.6, -0.5, 4.2], [-1, -0.15, 5.2], [0.7, 0.05, 5.4], [2.3, 0.3, 4.6], [3.4, 1.0, 3.6]]) {
    g.save(); g.translate(x + dx * u, y); g.rotate(a); g.beginPath(); g.ellipse(0, -l * 0.5 * u, 0.85 * u, l * 0.5 * u, 0, 0, TAU); g.fill(); g.restore();
  }
}
