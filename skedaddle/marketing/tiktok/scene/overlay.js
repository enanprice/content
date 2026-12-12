// The game's own UI over the 3D scene: the real markup from index.html, styled by the real
// client/style.css, with the real strings. Question text comes straight from the day's JSON, the
// verdicts from shared/match.js (judgeAny, answerOptions), written with the same templates main.js
// uses. Every CSS animation and transition is paused and clocked from the frame time, so a frame
// renders the same however long the browser took to get there.
import { CONFIG, tierFor } from "/game/shared/config.js";
import { judgeAny, answerOptions } from "/game/shared/match.js";
import { ZONES, zoneFor } from "/game/client/zones.js";
import { T, TYPING, clock, REM_AFTER_CUT } from "./timeline.js";

const $ = id => document.getElementById(id);
let Q = null, HINT = "", form, input, note;

export async function setupOverlay(root) {
  const html = await (await fetch("/game/index.html")).text();
  // The play UI exactly as index.html has it: <div class="app" id="app"> ... </div> (intro and results stay hidden).
  const start = html.indexOf('<div class="app" id="app">'), end = html.indexOf('<p class="demo-ribbon"');
  root.innerHTML = html.slice(start, end);
  Q = await (await fetch("/game/data/questions/2026-12-08.json")).json();
  form = $("answer-form"); input = $("answer"); note = $("answer-note");
  HINT = note.textContent;
  // As main.js does once sound is unlocked: the mute button shows sound on.
  $("mute").setAttribute("aria-pressed", "false");
  $("mute").setAttribute("aria-label", "Sound is on. Mute (M)");
  document.body.classList.add("playing");
  input.focus({ preventScroll: true });
  return { questions: Q, hint: HINT };
}

// ---- copied from client/main.js
function drawTrail(round, doneCount) {
  const svg = $("trail");
  const pts = Array.from({ length: CONFIG.ROUNDS }, (_, i) => [4 + i * 5.9, 9 + Math.sin(i * 1.3) * 4.5]);
  let html = `<path class="route" d="M${pts.map(p => p.join(",")).join(" L")}"/>`;
  pts.forEach(([x, y], i) => {
    if (i === round - 1 && doneCount < CONFIG.ROUNDS) html += `<path class="x" d="M${x - 2.6},${y - 2.6} l5.2,5.2 M${x + 2.6},${y - 2.6} l-5.2,5.2"/>`;
    else html += `<circle cx="${x}" cy="${y}" r="1.9" class="${i < doneCount ? "done" : ""}"/>`;
  });
  svg.innerHTML = html;
}

/** What the game would show at time t. */
export function uiState(t) {
  const q = r => Q[r - 1];
  const verdictRight = (r, typed) => `✓ ${judgeAny(typed, q(r)).matched}`;
  const s = { round: 1, done: 0, advanceAt: null, play: true, away: true, timer: null, placeholder: "Type any one",
              qRound: null, value: "", cls: [], note: HINT, countdown: "", popAt: null, locked: false, nopeAt: null, cut: false };
  const at = (round, done, advanceAt = null) => { s.round = round; s.done = done; s.advanceAt = advanceAt; };
  // Typing into the box for the stage live now.
  const typed = (list, t) => { let v = ""; for (const k of list) if (t >= k.at) v = k.value; return v; };
  const ask = r => { s.qRound = r; s.away = false; };

  if (t < T.s1) {
    // The countdown: the play UI is up but the plaque is away, the box says "Get ready…" (main.js onStart).
    at(1, 0); s.placeholder = "Get ready…"; s.locked = true;
    const n = T.countdown.filter(c => t >= c).length;
    s.countdown = t < T.go ? ["", "3", "2", "1"][n] : ""; s.popAt = t < T.go ? T.countdown[n - 1] : null;
  } else if (t < T.thatcher) {
    at(1, 0); ask(1);
    const ty = TYPING[0];
    if (t < ty.submit) { s.timer = clock(t); s.value = typed(ty.keys, t); }
    else {
      s.value = ty.text; s.cls = ["right", "locked"]; s.note = verdictRight(1, ty.text);
      if (t >= ty.submit + 0.38) s.away = true;
      if (t >= ty.submit + 0.95) at(2, 1, ty.submit + 0.95);
    }
  } else if (t < T.heathrow) {
    at(2, 1); ask(2); s.cut = t < T.thatcher + 1 / 60;
    s.value = "Margaret Thatcher"; s.cls = ["right", "locked"]; s.note = verdictRight(2, "Margaret Thatcher");
  } else if (t < 7.5) {
    at(3, 2); ask(3); s.cut = t < T.heathrow + 1 / 60;
    s.value = "Heathrow"; s.cls = ["right", "locked"]; s.note = verdictRight(3, "Heathrow");
  } else if (t < T.s4) {
    at(3, 2); s.qRound = 3; s.away = true;
    s.value = "Heathrow"; s.cls = ["right", "locked"]; s.note = verdictRight(3, "Heathrow");
    if (t >= 7.75) at(4, 3, 7.75);
  } else if (t < T.june) {
    at(4, 3); ask(4);
    const ty = TYPING[1];
    if (t < ty.submit) { s.timer = clock(t); s.value = typed(ty.keys, t); }
    else {
      s.value = ty.text; s.cls = ["right", "locked"]; s.note = verdictRight(4, ty.text);
      if (t >= ty.submit + 0.38) s.away = true;
      if (t >= ty.submit + 0.95) at(5, 4, ty.submit + 0.95);
    }
  } else if (t < 11.8) {
    at(5, 4); ask(5); s.cut = t < T.june + 1 / 60;
    s.value = "June"; s.cls = ["right", "locked"]; s.note = verdictRight(5, "June");
  } else if (t < T.s6) {
    at(5, 4); s.qRound = 5; s.away = true;
    s.value = "June"; s.cls = ["right", "locked"]; s.note = verdictRight(5, "June");
    if (t >= 12.05) at(6, 5, 12.05);
  } else if (t < T.s7) {
    at(6, 5); ask(6);
    const ty = TYPING[2];
    if (t < ty.submit) { s.timer = clock(t); s.value = typed(ty.keys, t); }
    else {
      s.value = ty.text; s.cls = ["right", "locked"]; s.note = verdictRight(6, ty.text);
      if (t >= ty.submit + 0.38) s.away = true;
      if (t >= ty.submit + 0.95) at(7, 6, ty.submit + 0.95);
    }
  } else if (t < T.crush) {
    at(7, 6); ask(7); s.timer = clock(t);
    const [sw, ic] = [TYPING[3], TYPING[4]];
    const wrong = text => { s.note = `✗ Not “${text}”. Keep guessing.`; };   // main.js onWrongGuess
    if (t < sw.submit) s.value = typed(sw.keys, t);
    else if (t < ic.keys[0].at) { s.value = ""; s.cls = ["wrong", "nope"]; s.nopeAt = sw.submit; wrong(sw.text); }
    else if (t < ic.submit) { s.value = typed(ic.keys, t); wrong(sw.text); }   // typing clears the red, the note stays
    else { s.value = ""; s.cls = ["wrong", "nope"]; s.nopeAt = ic.submit; wrong(ic.text); }
    if (t >= T.cut) s.cut = t < T.cut + 1 / 60;
  } else {
    // Caught: the verdict lands with the boulder (main.js onCrushed), "France would have done".
    at(7, 6); s.qRound = 7; s.away = false; s.timer = null; s.locked = true;
    const opts = answerOptions(q(7)), many = opts.length > 1, answer = opts[0].answer;
    const reveal = many ? `${answer} would have done` : `It was ${answer}`;
    s.value = ""; s.cls = ["wrong", "nope", "locked"]; s.note = `✗ Caught. ${reveal}`;
  }
  return s;
}

// ---- applying a state to the DOM
let last = {};
const animStart = new Map();
function retrigger(el, cls) { el.classList.remove(cls); void el.offsetWidth; el.classList.add(cls); }

export function applyUI(t, visible) {
  const s = uiState(t);
  $("app").style.visibility = visible ? "visible" : "hidden";
  if (!visible) { syncAnimations(t); return s; }
  if (last.round === undefined) s.cut = true;                // the first frame starts settled
  // HUD: the stage plate and its trail (setChamber in main.js), the tear animation when it advances.
  if (last.round !== s.round || last.done !== s.done) {
    $("chamber").textContent = s.round;
    $("map-label").textContent = zoneFor(s.round).name;
    $("map").setAttribute("aria-label", `Stage ${s.round} of ${CONFIG.ROUNDS}: ${zoneFor(s.round).name}`);
    drawTrail(s.round, s.done);
    if (s.advanceAt != null && last.advanceAt !== s.advanceAt) retrigger($("map"), "advance");
  }
  // The plaque.
  if (s.qRound && last.qRound !== s.qRound) {
    const q = Q[s.qRound - 1];
    $("q-text").textContent = q.question;
    $("q-tier").textContent = tierFor(s.qRound);          // what the server sends as difficulty
    $("q-cat").textContent = q.category;
  }
  $("play").classList.toggle("show", s.play);
  $("play").classList.toggle("away", s.away);
  // Timer dial: number, ring and urgency exactly as main.js's frame loop sets them.
  const tm = $("timer");
  tm.classList.toggle("show", s.timer != null);
  if (s.timer != null) {
    const limit = 15000, frac = s.timer / limit;
    tm.style.setProperty("--f", frac.toFixed(3));
    const shown = String(Math.ceil(s.timer / 1000));
    if ($("timer-num").textContent !== shown) $("timer-num").textContent = shown;
    tm.classList.toggle("urgent", s.timer <= 3000);
  } else tm.classList.remove("urgent");
  // Countdown.
  const cd = $("countdown");
  if (cd.textContent !== s.countdown) cd.textContent = s.countdown;
  if (s.popAt != null && last.popAt !== s.popAt) retrigger(cd, "pop");
  // The answer tray.
  if (input.placeholder !== s.placeholder) input.placeholder = s.placeholder;
  if (input.value !== s.value) input.value = s.value;
  for (const c of ["pending", "right", "wrong", "nope", "locked"]) {
    const want = s.cls.includes(c) || (c === "locked" && s.locked);
    if (c === "nope") { if (!want) form.classList.remove("nope"); else if (last.nopeAt !== s.nopeAt) { form.classList.remove("nope"); void form.offsetWidth; form.classList.add("nope"); } }
    else form.classList.toggle(c, want);
  }
  if (note.textContent !== s.note) note.textContent = s.note;
  if (document.activeElement !== input) input.focus({ preventScroll: true });
  syncAnimations(t, s.cut);
  last = s;
  return s;
}

/** Pause every CSS animation and transition and set it to where it would be at time t. */
export function syncAnimations(t, cut = false) {
  for (const a of document.getAnimations()) {
    if (!animStart.has(a)) animStart.set(a, t);
    a.pause();
    const ms = Math.max(0, (t - animStart.get(a)) * 1000);
    // On a hard cut a fade in progress has already finished: the shot starts settled.
    if (cut && a instanceof CSSTransition) { try { a.finish(); } catch { a.currentTime = ms; } continue; }
    a.currentTime = ms;
  }
}
export { ZONES };
