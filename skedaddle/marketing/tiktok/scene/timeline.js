// The edit: every time in the video, in seconds (30 fps). Shots, the game clock, the typing, the
// boulder's distance, the explorer's effort and glances, and the cameras all come from here.
import { mulberry32, hashString } from "./world.js";
import { sstep, lerp } from "./rig.js";

export const FPS = 30;
export const DURATION = 31.0;

export const SHOTS = [
  { id: "s1-hook", from: 0.0, to: 2.2 },
  { id: "s2-stage1", from: 2.2, to: 6.5 },
  { id: "s3-flash2", from: 6.5, to: 7.0 },
  { id: "s3-flash3", from: 7.0, to: 7.5 },
  { id: "s3-tocave", from: 7.5, to: 8.0 },
  { id: "s4-stage4", from: 8.0, to: 11.3 },
  { id: "s4-flash5", from: 11.3, to: 11.8 },
  { id: "s4-tojungle", from: 11.8, to: 12.5 },
  { id: "s5-stage6", from: 12.5, to: 17.5 },
  { id: "s6-stage7", from: 17.5, to: 19.4 },
  { id: "s6-cut", from: 19.4, to: 23.9 },
  { id: "s6-caught", from: 23.9, to: 24.5 },
  { id: "s7-browser", from: 24.5, to: 29.0 },
  { id: "s8-cta", from: 29.0, to: 31.0 }
];
export const shotAt = t => SHOTS.find(s => t >= s.from && t < s.to) || SHOTS[SHOTS.length - 1];

// Zones in the 3D run. The switch happens under a wipe, as in the game.
export const ZONE_SWITCH = { caves: 7.75, jungle: 12.05 };
export const zoneAt = t => t < ZONE_SWITCH.caves ? "temple" : t < ZONE_SWITCH.jungle ? "cavern" : "jungle";
// Ground speed in u/s, from client/zones.js (speed: 150 temple, 150 caves, 160 jungle).
export const SPEED = { temple: 150, cavern: 150, jungle: 160 };

// ---- the game clock (what the timer dial shows). Stage 7 has the one hidden jump, at the hard cut.
export const T = {
  countdown: [0.0, 0.6, 1.2], go: 1.8,
  s1: 2.2, brazil: 4.5,
  thatcher: 6.5, heathrow: 7.0,
  s4: 8.0, blue: 9.6,
  june: 11.3,
  s6: 12.5, chris: 16.0,
  s7: 17.5, sweden: 18.8, cut: 19.4, iceland: 20.8, crush: 23.9,
  phone: 24.5, cta: 29.0
};
export const REM_AFTER_CUT = 4.5;           // the dial reads 5 straight after the cut
export const COVER_T = 21.4;                // timer red on 3, boulder at its closest

/** Remaining ms on the clock for the stage live at time t, or null when no clock is running. */
export function clock(t) {
  const live = (start, end, limit = 15) => t >= start && t < end ? Math.max(0, limit - (t - start)) * 1000 : null;
  return live(T.s1, T.brazil) ?? live(T.s4, T.blue) ?? live(T.s6, T.chris)
    ?? live(T.s7, T.cut) ?? (t >= T.cut && t < T.crush ? Math.max(0, REM_AFTER_CUT - (t - T.cut)) * 1000 : null);
}

// ---- typing: a seeded human rhythm, 80-140 ms a key (Blue is typed fast and sure).
export function keystrokes(text, submitAt, seed, fast = false) {
  const r = mulberry32(hashString(seed));
  const gaps = [...text].map(() => fast ? 80 + r() * 15 : 80 + r() * 60);
  const total = gaps.reduce((a, b) => a + b, 0) + 160;
  let at = submitAt - total / 1000;
  const keys = [];
  for (let i = 0; i < text.length; i++) { at += gaps[i] / 1000; keys.push({ at, value: text.slice(0, i + 1) }); }
  return keys;
}
export const TYPING = [
  { round: 1, text: "Brazil", submit: T.brazil, keys: keystrokes("Brazil", T.brazil, "brazil") },
  { round: 4, text: "Blue", submit: T.blue, keys: keystrokes("Blue", T.blue, "blue", true) },
  { round: 6, text: "Chris Martin", submit: T.chris, keys: keystrokes("Chris Martin", T.chris, "chris") },
  { round: 7, text: "Sweden", submit: T.sweden, keys: keystrokes("Sweden", T.sweden, "sweden") },
  { round: 7, text: "Iceland", submit: T.iceland, keys: keystrokes("Iceland", T.iceland, "iceland") }
];

// ---- the explorer's ground position (m). Constant pace per zone, so the planted feet never skate.
export function explorerX(t) {
  const U = 0.018, v1 = SPEED.temple * U, v3 = SPEED.jungle * U, tc = Math.min(t, T.crush);
  return tc < ZONE_SWITCH.jungle ? v1 * tc : v1 * ZONE_SWITCH.jungle + v3 * (tc - ZONE_SWITCH.jungle);
}
export const speedAt = t => SPEED[zoneAt(t)];

// ---- the boulder: distance (m) from his hips back to its front surface.
const chase = rem => 0.25 + 4.4 * (rem / 15000);
const ease = (a, b, t0, t1, t) => lerp(a, b, sstep(t0, t1, t));
export function boulderGap(t) {
  if (t < T.s1) return ease(5.4, 4.65, 0, 2.2, t);
  if (t < T.brazil) return chase(clock(t));
  if (t < T.thatcher) return ease(chase(15000 - (T.brazil - T.s1) * 1000), 8.6, T.brazil, T.thatcher, t);
  if (t < T.heathrow) return 3.0;
  if (t < 7.5) return 3.4;
  if (t < T.s4) return ease(3.4, 4.6, 7.5, 8.0, t);
  if (t < T.blue) return chase(clock(t));
  if (t < T.june) return ease(chase(15000 - (T.blue - T.s4) * 1000), 8.6, T.blue, T.june - 0.2, t);
  if (t < 11.8) return 3.3;
  if (t < T.s6) return ease(3.3, 4.65, 11.8, 12.5, t);
  if (t < T.chris) return chase(clock(t));
  if (t < T.s7) return ease(chase(15000 - (T.chris - T.s6) * 1000), 8.0, T.chris, T.s7, t);
  // Stage 7 starts with the boulder rolling back up; the wrong guess costs ground ("the boulder gains").
  if (t < T.cut) return ease(8.0, chase(clock(t)), T.s7, T.s7 + 0.8, t) - 0.55 * sstep(T.sweden, T.sweden + 0.45, t);
  if (t < T.crush) return chase(clock(t));
  // Over him and on (all of this happens under the flash and the black frames), then rolling away.
  const k = Math.min(1, (t - T.crush) / 0.27);
  return lerp(0.25, -(2.34 + 1.6), k) - Math.max(0, t - T.crush - 0.27) * 3.6;
}
/** How close the boulder is, 0 (far) to 1 (touching): drives the grind, the shake and his panic. */
export const closeness = t => Math.max(0, Math.min(1, 1 - (boulderGap(t) - 0.25) / 4.4));

// ---- effort, glances, the jump
export function effortAt(t) {
  if (t >= T.crush - 5) return 1.0;                                  // the last five seconds: flat out
  const k = closeness(t);
  const burst = [T.brazil, T.blue, T.chris].some(a => t >= a && t < a + 1.0) ? 0.8 : 0;
  return Math.max(burst, Math.min(0.6, 0.3 + 0.3 * k * (t > 12 ? 1.2 : 1)));
}
// The falling tree and the jump over it (client/hazards.js: JUMP_G 2000 u/s^2, clearance h + 9u).
export const JUMP = (() => {
  const G = 2000, h = 0.5 / 0.018, clear = h + 9, v0 = Math.sqrt(2 * G * clear), T0 = 13.95;
  const dur = 2 * v0 / G, vU = SPEED.jungle;
  return { G, v0, t0: T0, t1: T0 + dur, dur, treeX: 0 /* set below */, lead: vU * dur * 0.5 * 0.018 };
})();
JUMP.treeX = explorerX(JUMP.t0) + JUMP.lead;
export const TREE = { creak: 12.65, snap: 12.95, down: 13.3 };   // down early enough to see it lying across the path ahead
export function jumpState(t) {
  if (t < JUMP.t0 || t >= JUMP.t1) return null;
  const tau = t - JUMP.t0;
  return { k: tau / JUMP.dur, y: JUMP.v0 * tau - 0.5 * JUMP.G * tau * tau };
}
/** When the boulder's front reaches the fallen trunk. */
export const SMASH_T = (() => {
  for (let t = JUMP.t1; t < T.chris + 2; t += 1 / 240) {
    // The boulder's front surface reaches the trunk lying across the path.
    if (explorerX(t) - boulderGap(t) > JUMP.treeX - 0.25) return Math.round(t * 240) / 240;
  }
  return null;
})();

// ---- first person. The camera is his eyes. These are the turns of his head: [start, turn, hold, back],
// a whip round over his right shoulder to the boulder and back again. A turn of 0 is a cut (the flashes).
export const LOOKS = [
  [0.75, 0.45, 0.6, 0.25],     // the hook: up from his boots and round to the boulder; GO (1.8) whips him forward
  [2.85, 0.22, 0.55, 0.25],
  [4.75, 0.2, 0.5, 0.25],      // it drops back after "Brazil"
  [6.5, 0, 0.5, 0],            // flash, stage 2
  [8.6, 0.2, 0.5, 0.22],
  [9.85, 0.2, 0.45, 0.22],     // it drops back after "Blue"
  [11.3, 0, 0.5, 0],           // flash, stage 5
  [15.12, 0.2, 0.62, 0.25],    // it smashes through the fallen tree
  [16.35, 0.18, 0.35, 0.2],    // and drops back after "Chris Martin"
  [18.95, 0.15, 0.3, 0.15],    // "Sweden": it gains
  [19.75, 0.15, 0.35, 0.18],
  [21.05, 0.15, 0.55, 0.18],   // on 3 (the cover frame)
  [22.1, 0.14, 0.4, 0.16],
  [22.95, 0.14, 0.3, 0.15],
  [23.45, 0.15, 9, 0]          // the last look, into it
];
const whip = x => x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2;
/** How far round he is looking: 0 straight ahead, 1 straight back at the boulder. */
export function povLook(t) {
  let k = 0;
  for (const [a, up, hold, down] of LOOKS) {
    if (t < a || t >= a + up + hold + down) continue;
    const u = t - a;
    k = Math.max(k, u < up ? whip(u / up) : u < up + hold ? 1 : 1 - whip((u - up - hold) / down));
  }
  return k;
}
/** Eyes down on the flagstones rushing under him at the start (0 to 1). */
export const povBoots = t => 1 - sstep(0.7, 1.15, t);
/** Eyes up and left to the creaking tree, then down with it as it falls across the path. */
export function povTree(t) {
  const up = sstep(TREE.creak - 0.1, TREE.creak + 0.25, t) * (1 - sstep(TREE.snap, TREE.down + 0.1, t));
  const side = sstep(TREE.creak - 0.1, TREE.creak + 0.25, t) * (1 - sstep(TREE.snap + 0.05, TREE.down + 0.05, t));
  // then down at the log lying across the path, until he takes off over it
  const down = sstep(TREE.snap + 0.1, TREE.down + 0.05, t) * (1 - sstep(JUMP.t0 - 0.05, JUMP.t0 + 0.2, t));
  return { up, side, down };
}
/** The shot after the impact: his view from the ground. */
export const AFTER = T.crush + 8 / 30;

// ---- sound cues that come from the edit (the footsteps come from the gait, the grind from closeness)
export function cueList() {
  const c = [];
  for (const at of T.countdown) c.push({ at, name: "tick" });
  c.push({ at: T.go, name: "go" });
  for (const at of [T.brazil, T.thatcher, T.heathrow, T.blue, T.june, T.chris]) c.push({ at, name: "chime" });
  for (const at of [T.brazil, T.blue, T.chris]) c.push({ at, name: "retreat" });
  c.push({ at: ZONE_SWITCH.caves, name: "gate" }, { at: ZONE_SWITCH.jungle, name: "gate" });
  c.push({ at: T.sweden, name: "nope" }, { at: T.iceland, name: "nope" });
  // The dial's ticks at 3, 2 and 1 (main.js plays "tick" when the shown number changes to 3, 2 or 1).
  for (const n of [3, 2, 1]) c.push({ at: T.crush - n, name: "tick" });
  c.push({ at: T.crush, name: "crush" });
  for (const ty of TYPING) for (const k of ty.keys) c.push({ at: k.at, name: "key" });
  for (const ty of TYPING) c.push({ at: ty.submit - 0.02, name: "key", arg: 1.4 });     // Enter
  c.push({ at: TREE.creak, name: "creak" }, { at: TREE.snap, name: "crack" }, { at: TREE.down, name: "thud" });
  if (SMASH_T) c.push({ at: SMASH_T, name: "smash" });
  c.push({ at: JUMP.t1, name: "step", arg: 1, pan: 0 });
  return c;
}
