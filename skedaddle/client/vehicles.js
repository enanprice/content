// The jeep, the mine cart and the biplane, drawn live in side view facing right. Each vehicle is
// drawn in two passes around the explorer: "back" (things behind the body, such as the roll bar)
// and "front" (body panels and wheels, which hide the legs). Coordinates are in u from the
// explorer's hip x and the ground line.
const TAU = Math.PI * 2;

/** Seat height (hip above the ground), and how far the vehicle reaches behind and ahead of the hip. */
export const VEHICLES = {
  jeep: { seat: 42, rear: 98, front: 80 },
  cart: { seat: 42, rear: 52, front: 52 },
  plane: { seat: 66, rear: 112, front: 92 }
};

function wheel(g, x, y, r, spin, u, { tyre = "#1c1a18", hub = "#8a8270", spokes = 5, tread = true } = {}) {
  g.fillStyle = tyre; g.beginPath(); g.arc(x, y, r, 0, TAU); g.fill();
  if (tread) {
    g.strokeStyle = "rgba(255,255,255,0.08)"; g.lineWidth = 1.2 * u;
    for (let k = 0; k < 14; k++) { const a = spin + k * TAU / 14; g.beginPath(); g.moveTo(x + Math.cos(a) * r * 0.82, y + Math.sin(a) * r * 0.82); g.lineTo(x + Math.cos(a) * r, y + Math.sin(a) * r); g.stroke(); }
  }
  const hr = r * 0.58, gr = g.createRadialGradient(x - hr * 0.3, y - hr * 0.3, 0, x, y, hr);
  gr.addColorStop(0, hub); gr.addColorStop(1, "#3a362e");
  g.fillStyle = gr; g.beginPath(); g.arc(x, y, hr, 0, TAU); g.fill();
  g.strokeStyle = "rgba(0,0,0,0.45)"; g.lineWidth = 1.4 * u;
  for (let k = 0; k < spokes; k++) { const a = spin + k * TAU / spokes; g.beginPath(); g.moveTo(x, y); g.lineTo(x + Math.cos(a) * hr * 0.9, y + Math.sin(a) * hr * 0.9); g.stroke(); }
  g.fillStyle = "#2a2722"; g.beginPath(); g.arc(x, y, r * 0.14, 0, TAU); g.fill();
}

export function drawJeep(g, x, y, u, spin, part, mud = 0.5) {
  const X = v => x + v * u, Y = v => y - v * u;
  if (part === "back") {
    // Roll bar and the back of the seat.
    g.strokeStyle = "#3d3a33"; g.lineWidth = 4.5 * u; g.lineCap = "round";
    g.beginPath(); g.moveTo(X(-40), Y(44)); g.lineTo(X(-36), Y(96)); g.lineTo(X(-16), Y(96)); g.lineTo(X(-12), Y(44)); g.stroke();
    g.fillStyle = "#4a3426"; g.beginPath(); g.moveTo(X(-18), Y(40)); g.lineTo(X(-14), Y(74)); g.lineTo(X(-6), Y(74)); g.lineTo(X(-6), Y(40)); g.fill();
    return;
  }
  // Windscreen frame (behind the hands, in front of the body).
  g.strokeStyle = "#4a473d"; g.lineWidth = 3 * u;
  g.beginPath(); g.moveTo(X(24), Y(52)); g.lineTo(X(18), Y(90)); g.stroke();
  g.fillStyle = "rgba(190,220,230,0.25)"; g.beginPath(); g.moveTo(X(24), Y(52)); g.lineTo(X(18), Y(90)); g.lineTo(X(22), Y(90)); g.lineTo(X(28), Y(52)); g.fill();
  // Steering wheel.
  g.strokeStyle = "#1e1c19"; g.lineWidth = 2.6 * u;
  g.beginPath(); g.ellipse(X(17), Y(62), 3 * u, 10 * u, 0.5, 0, TAU); g.stroke();
  g.beginPath(); g.moveTo(X(17), Y(62)); g.lineTo(X(26), Y(50)); g.stroke();
  // Body.
  const body = g.createLinearGradient(0, Y(56), 0, Y(14));
  body.addColorStop(0, "#c8ab72"); body.addColorStop(0.5, "#a88a55"); body.addColorStop(1, "#6e5a38");
  g.fillStyle = body;
  g.beginPath();
  g.moveTo(X(-94), Y(18)); g.lineTo(X(-96), Y(50)); g.lineTo(X(-30), Y(50)); g.lineTo(X(-26), Y(46)); g.lineTo(X(10), Y(46));
  g.lineTo(X(24), Y(54)); g.lineTo(X(70), Y(50)); g.lineTo(X(78), Y(42)); g.lineTo(X(78), Y(18)); g.closePath(); g.fill();
  // Panel lines, a lit top edge, the door cut-out.
  g.strokeStyle = "rgba(255,245,215,0.45)"; g.lineWidth = 1.2 * u;
  g.beginPath(); g.moveTo(X(-96), Y(50)); g.lineTo(X(-30), Y(50)); g.moveTo(X(24), Y(54)); g.lineTo(X(70), Y(50)); g.stroke();
  g.strokeStyle = "rgba(40,30,15,0.5)"; g.lineWidth = 1.2 * u;
  g.beginPath(); g.moveTo(X(-26), Y(46)); g.quadraticCurveTo(X(-8), Y(30), X(10), Y(46)); g.moveTo(X(24), Y(52)); g.lineTo(X(24), Y(20)); g.stroke();
  for (let k = 0; k < 7; k++) { g.fillStyle = "rgba(40,30,15,0.35)"; g.fillRect(X(70), Y(44 - k * 3.6), 7 * u, 1.4 * u); }   // grille
  g.fillStyle = "#f6edc8"; g.beginPath(); g.arc(X(74), Y(46), 4 * u, 0, TAU); g.fill();                                   // headlight
  g.fillStyle = "rgba(0,0,0,0.25)"; g.beginPath(); g.arc(X(74), Y(46), 4 * u, 0.4, Math.PI); g.fill();
  // Spare wheel on the back.
  wheel(g, X(-98), Y(36), 13 * u, 0.3, u, { spokes: 5 });
  // Mud splashed along the bottom.
  g.fillStyle = `rgba(90,62,34,${0.55 * mud})`;
  for (let k = 0; k < 14; k++) { g.beginPath(); g.ellipse(X(-90 + k * 12), Y(20 + (k % 3) * 2), 6 * u, 3 * u, 0, 0, TAU); g.fill(); }
  // Wheel arches and wheels.
  for (const wx of [-60, 46]) {
    g.fillStyle = "#2a2318"; g.beginPath(); g.arc(X(wx), Y(18), 20 * u, Math.PI, TAU); g.fill();
    wheel(g, X(wx), Y(17), 17 * u, spin, u);
  }
}

export function drawCart(g, x, y, u, spin, part) {
  if (part === "back") return;
  const X = v => x + v * u, Y = v => y - v * u;
  for (const wx of [-30, 30]) wheel(g, X(wx), Y(9), 9 * u, spin, u, { tyre: "#2e2a26", hub: "#6a625a", spokes: 4, tread: false });
  const body = g.createLinearGradient(0, Y(60), 0, Y(14));
  body.addColorStop(0, "#7d5a3c"); body.addColorStop(0.4, "#5e4630"); body.addColorStop(1, "#3a2c20");
  g.fillStyle = body;
  g.beginPath(); g.moveTo(X(-44), Y(14)); g.lineTo(X(-52), Y(58)); g.lineTo(X(52), Y(58)); g.lineTo(X(44), Y(14)); g.closePath(); g.fill();
  // Iron bands and rivets, rust streaks.
  g.fillStyle = "#3b3632";
  for (const by of [56, 36, 16]) g.fillRect(X(-52 + (58 - by) * 0.18), Y(by + 3), (104 - (58 - by) * 0.36) * u, 4 * u);
  g.fillStyle = "#9a9188";
  for (const by of [54.5, 34.5, 14.5]) for (let k = -46; k <= 46; k += 9) { g.beginPath(); g.arc(X(k * (0.85 + by / 58 * 0.15)), Y(by), 1 * u, 0, TAU); g.fill(); }
  for (let k = 0; k < 6; k++) { g.fillStyle = "rgba(160,80,30,0.35)"; g.fillRect(X(-40 + k * 15), Y(52), 2.5 * u, 30 * u); }
  g.fillStyle = "rgba(255,230,190,0.3)"; g.fillRect(X(-52), Y(59), 104 * u, 1.4 * u);
}

export function drawPlane(g, x, y, u, spin, part, t) {
  const X = v => x + v * u, Y = v => y - v * u;
  if (part === "back") {
    // Upper wing struts and the far side of the cockpit.
    g.strokeStyle = "#3c342a"; g.lineWidth = 2 * u;
    for (const sx of [28, 58]) { g.beginPath(); g.moveTo(X(sx), Y(52)); g.lineTo(X(sx - 4), Y(112)); g.stroke(); }
    return;
  }
  // Tail skid and main gear.
  g.strokeStyle = "#2a2622"; g.lineWidth = 2.4 * u;
  g.beginPath(); g.moveTo(X(-98), Y(22)); g.lineTo(X(-104), Y(3)); g.stroke();
  g.beginPath(); g.moveTo(X(22), Y(40)); g.lineTo(X(32), Y(12)); g.lineTo(X(46), Y(40)); g.stroke();
  wheel(g, X(32), Y(12), 12 * u, spin, u, { spokes: 6 });
  // Fuselage: cream with a red stripe, tapering to the tail.
  const fus = g.createLinearGradient(0, Y(84), 0, Y(30));
  fus.addColorStop(0, "#f3ead2"); fus.addColorStop(0.55, "#d9ccab"); fus.addColorStop(1, "#9c8f72");
  g.fillStyle = fus;
  g.beginPath(); g.moveTo(X(-108), Y(36)); g.lineTo(X(-110), Y(52)); g.quadraticCurveTo(X(-40), Y(78), X(-18), Y(74));
  g.lineTo(X(16), Y(74)); g.quadraticCurveTo(X(70), Y(80), X(80), Y(66)); g.lineTo(X(80), Y(40)); g.quadraticCurveTo(X(40), Y(32), X(-108), Y(36)); g.fill();
  g.fillStyle = "#a8322a";
  g.beginPath(); g.moveTo(X(-106), Y(46)); g.quadraticCurveTo(X(-20), Y(58), X(80), Y(56)); g.lineTo(X(80), Y(50)); g.quadraticCurveTo(X(-20), Y(52), X(-106), Y(42)); g.fill();
  // Cockpit rim.
  g.strokeStyle = "#4a3426"; g.lineWidth = 3 * u; g.beginPath(); g.moveTo(X(-20), Y(74)); g.quadraticCurveTo(X(0), Y(70), X(16), Y(74)); g.stroke();
  // Windscreen.
  g.fillStyle = "rgba(200,225,235,0.45)"; g.beginPath(); g.moveTo(X(18), Y(74)); g.lineTo(X(22), Y(88)); g.lineTo(X(28), Y(76)); g.fill();
  // Engine cowling and exhaust.
  const cowl = g.createLinearGradient(0, Y(72), 0, Y(38)); cowl.addColorStop(0, "#5c5852"); cowl.addColorStop(1, "#2a2826");
  g.fillStyle = cowl; g.beginPath(); g.moveTo(X(62), Y(72)); g.quadraticCurveTo(X(86), Y(70), X(88), Y(56)); g.quadraticCurveTo(X(86), Y(40), X(62), Y(38)); g.fill();
  for (let k = 0; k < 5; k++) { g.fillStyle = "rgba(255,255,255,0.12)"; g.fillRect(X(64 + k * 4), Y(70), 1.2 * u, 30 * u); }
  // Tail fin and stabiliser.
  g.fillStyle = "#a8322a"; g.beginPath(); g.moveTo(X(-110), Y(50)); g.lineTo(X(-114), Y(86)); g.quadraticCurveTo(X(-100), Y(88), X(-86), Y(58)); g.fill();
  g.fillStyle = "#c9bc98"; g.beginPath(); g.ellipse(X(-96), Y(48), 22 * u, 3.5 * u, -0.05, 0, TAU); g.fill();
  // Wings, seen edge-on: thin aerofoils.
  const wing = (wy, x0, x1) => {
    const gr = g.createLinearGradient(0, Y(wy + 5), 0, Y(wy - 4)); gr.addColorStop(0, "#c2443a"); gr.addColorStop(1, "#7a2620");
    g.fillStyle = gr; g.beginPath(); g.moveTo(X(x0), Y(wy)); g.quadraticCurveTo(X(x1 - 6), Y(wy + 8), X(x1), Y(wy + 1)); g.quadraticCurveTo(X((x0 + x1) / 2), Y(wy - 4), X(x0), Y(wy)); g.fill();
  };
  wing(112, 18, 72); wing(48, 20, 72);
  g.strokeStyle = "#3c342a"; g.lineWidth = 1 * u;
  g.beginPath(); g.moveTo(X(28), Y(52)); g.lineTo(X(54), Y(110)); g.moveTo(X(58), Y(52)); g.lineTo(X(24), Y(110)); g.stroke();
  // Propeller: a hub and a blur disc, with a blade caught now and then.
  g.fillStyle = "#3a3632"; g.beginPath(); g.ellipse(X(90), Y(56), 3 * u, 5 * u, 0, 0, TAU); g.fill();
  g.fillStyle = "rgba(220,210,190,0.2)"; g.beginPath(); g.ellipse(X(92), Y(56), 3 * u, 34 * u, 0, 0, TAU); g.fill();
  // The blade's shadow turns slowly and steadily with time, not with distance, so it reads as a
  // fast spin instead of flickering at random from frame to frame.
  const a = t * 7;
  g.strokeStyle = "rgba(60,45,30,0.35)"; g.lineWidth = 3 * u;
  g.beginPath(); g.moveTo(X(92), Y(56) - Math.sin(a) * 32 * u); g.lineTo(X(92), Y(56) + Math.sin(a) * 32 * u); g.stroke();
  void spin;
}

export function drawVehicle(kind, g, x, y, u, spin, part, t) {
  if (kind === "jeep") drawJeep(g, x, y, u, spin, part);
  else if (kind === "cart") drawCart(g, x, y, u, spin, part);
  else if (kind === "plane") drawPlane(g, x, y, u, spin, part, t);
}
