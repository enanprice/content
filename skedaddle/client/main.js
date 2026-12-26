// SKEDADDLE client: one state machine drives the page, the scene and the sound.
//
//   LOADING -> INTRO -> COUNTDOWN -> QUESTION_ACTIVE -> ANSWER_PENDING
//        -> ANSWER_CORRECT_TRANSITION -> QUESTION_ACTIVE ...      (19 times)
//        -> CRUSHED | ESCAPED -> RESULTS
//
// The server owns the clock. The countdown on screen is only a display of the server's
// remaining time; when it hits zero we ask the server what happened.
import { GAME_NAME, GAME_TAGLINE, CONFIG, TIP_URL } from "../shared/config.js";
import { normalize } from "../shared/match.js";
import { londonDate, addDays } from "../shared/date.js";
import { festive } from "./festive.js";
import { connect, practice as makePractice } from "./api.js";
import { figureFor } from "../shared/figures.js";
import { createScene as createFlat } from "./scene.js";
import { createScene as createReal, supported as has3d } from "./scene3d.js";
import { createAudio } from "./audio.js";
import { createPacer, createGovernor } from "./motion.js";

export const S = Object.freeze({
  LOADING: "LOADING", INTRO: "INTRO", COUNTDOWN: "COUNTDOWN", QUESTION_ACTIVE: "QUESTION_ACTIVE",
  ANSWER_PENDING: "ANSWER_PENDING", ANSWER_CORRECT_TRANSITION: "ANSWER_CORRECT_TRANSITION",
  CRUSHED: "CRUSHED", ESCAPED: "ESCAPED", RESULTS: "RESULTS", TOUR: "TOUR"
});

const $ = id => document.getElementById(id);
const REDUCED = matchMedia("(prefers-reduced-motion: reduce)").matches;
const sleep = ms => new Promise(r => setTimeout(r, ms));
const form = $("answer-form"), input = $("answer"), note = $("answer-note");
const HINT = note.textContent;

const audio = createAudio();
// Christmas dressing: snow on the panels and a hat on the logo (the zones dress themselves).
if (festive()) {
  document.body.classList.add("festive");
  for (const el of document.querySelectorAll(".plaque, .chart, .sheet")) el.insertAdjacentHTML("afterbegin", '<i class="snowcap" aria-hidden="true"></i>');
}
// Real 3D wherever WebGL2 works; the painted 2D chase is the fallback (?flat forces it).
const FLAT_KEY = "skedaddle-drawn-2";   // set on a device that can't keep up with the 3D world, even at its lowest scale
const wasSlow = () => { try { return localStorage.getItem(FLAT_KEY) === "1"; } catch { return false; } };
let flat = !has3d() || /[?&]flat\b/.test(location.search) || wasSlow();
let scene = (!flat ? createReal : createFlat)($("scene"), { reduced: REDUCED });
let state = S.LOADING;
const game = {
  daily: null, api: null, mode: "daily", session: null, run: null, q: null,
  deadline: 0, limit: 10000, warned: {}, nextAt: 0, expiring: false, offline: false
};

// Exposed for tests and debugging (read-only view of the machine).
window.__skedaddle = { get state() { return state; }, get game() { return game; }, get scene() { return scene; } };

function setState(next) {
  state = next;
  document.body.dataset.state = next;
  document.body.classList.toggle("playing", [S.COUNTDOWN, S.QUESTION_ACTIVE, S.ANSWER_PENDING, S.ANSWER_CORRECT_TRANSITION, S.CRUSHED, S.ESCAPED, S.TOUR].includes(next));
}

// ---------- small UI helpers ----------
let toastTimer;
function toast(msg, ms = 2400) {
  const t = $("toast"); t.textContent = msg; t.classList.add("show");
  clearTimeout(toastTimer); toastTimer = setTimeout(() => t.classList.remove("show"), ms);
}
function say(msg, urgent = false) {
  const el = $(urgent ? "alert" : "live");
  el.textContent = ""; requestAnimationFrame(() => { el.textContent = msg; });
}
const secs = ms => (ms / 1000).toFixed(1) + "\u00a0s";
function hms(ms) {
  const s = Math.max(0, Math.ceil(ms / 1000)), h = Math.floor(s / 3600), m = Math.floor(s / 60) % 60;
  return [h, m, s % 60].map(v => String(v).padStart(2, "0")).join(":");
}
/** Whose head is loose today. Fixed when the page loads, so a page left open overnight reloads (see newDay). */
const DAY = londonDate(), FIGURE = figureFor(DAY);
const newDay = () => londonDate() !== DAY;
function niceDate(iso) {
  const [y, m, d] = iso.split("-").map(Number);
  return new Date(Date.UTC(y, m - 1, d)).toLocaleDateString("en-GB", { day: "numeric", month: "long", year: "numeric", timeZone: "UTC" });
}

function applyBranding() {
  // The HTML ships with %GAME_NAME% placeholders the server fills in; this covers any it missed.
  document.title = GAME_NAME;
  for (const el of document.querySelectorAll(".logo-word, .fatal-screen h2")) el.textContent = GAME_NAME;
  document.querySelector(".tagline").textContent = GAME_TAGLINE;
  $("figure").textContent = FIGURE.name;
}

function setMute() {
  const on = audio.on;
  $("mute").setAttribute("aria-pressed", on ? "false" : "true");
  $("mute").setAttribute("aria-label", on ? "Sound is on. Mute (M)" : "Sound is off. Turn sound on (M)");
}

// ---------- the floor tag in the corner ----------
function drawTrail(round, doneCount) {
  // Twenty rooms on a strip of floor plan, with a wall's gap between one hall and the next.
  let x = 0, html = "";
  for (let i = 0; i < CONFIG.ROUNDS; i++) {
    if (i && scene.zoneFor(i + 1).name !== scene.zoneFor(i).name) x += 2.4;
    html += `<rect x="${x.toFixed(1)}" y="1" width="4.2" height="6" rx=".8" class="${i < doneCount ? "done" : i === round - 1 ? "here" : ""}"/>`; x += 5.15;
  }
  $("trail").innerHTML = html;
}
function setChamber(round, done, animate = false) {
  $("chamber").textContent = round;
  const z = scene.zoneFor(round);
  $("map-label").textContent = z.name;
  $("map").setAttribute("aria-label", `Stage ${round} of ${CONFIG.ROUNDS}: ${z.name}`);
  drawTrail(round, done);
  if (animate && !REDUCED) { const m = $("map"); m.classList.remove("advance"); void m.offsetWidth; m.classList.add("advance"); }
  document.body.classList.toggle("late", round >= CONFIG.LATE_ROUND_START);
}

// ---------- stage measurement: the canvas puts the runner where the layout left room ----------
function measureStage() {
  const r = $("runner-space").getBoundingClientRect(), top = $("scene").getBoundingClientRect().top;
  if ([S.LOADING, S.INTRO].includes(state) && !document.body.classList.contains("keys")) {   // the statue fills whatever the start screen's panels leave
    const beside = innerWidth >= 900 && innerWidth > innerHeight * 1.3, a = $("chart").getBoundingClientRect().bottom, b = $("intro-bottom").getBoundingClientRect().top;
    const show = beside ? innerHeight * .8 : b - a - 22, floor = beside ? innerHeight * .9 : b - top - 10;
    if (show > 50) return scene.setStage({ floor, height: Math.min(r.height * 0.78, 190), show });
  }
  scene.setStage({ floor: r.bottom - top - 6, height: Math.min(r.height * 0.78, 190) });
}
function onResize() { scene.resize(); measureStage(); }

// ---------- views ----------
function showPlay(on) {
  $("play").classList.toggle("show", on);
  $("play").setAttribute("aria-hidden", on ? "false" : "true");
  $("timer").classList.toggle("show", on);
}
// The input is never disabled while you play: on phones that would drop the keyboard between
// stages. Instead the form is marked locked and submissions are ignored outside a live question.
function resetAnswer() {
  form.classList.remove("pending", "right", "wrong", "nope", "locked");
  input.value = ""; note.textContent = !game.q || game.q.round <= 2 ? HINT : "";   // said twice is enough
}
function lockAnswer() { form.classList.add("locked"); }
function verdict(kind, text) {
  form.classList.remove("pending");
  form.classList.add(kind);
  note.textContent = text;
}

function toIntro(kind, round = 1) {
  setState(S.INTRO);
  showPlay(false);
  $("results").hidden = true;
  $("intro").hidden = false;
  scene.jumpTo(round);
  scene.intro({ slam: kind === "new" });
  $("intro").classList.toggle("slam", kind === "new");
  setChamber(round, round - 1);
  $("chart-kicker").textContent = (game.mode === "practice" ? "Practice: " : "Today: ") + FIGURE.name;
  const start = $("start");
  start.disabled = false;
  if (kind === "new") {
    start.textContent = "Start";
    $("intro-note").textContent = game.mode === "practice" ? "Practice run: nothing is saved." : "";
  } else {
    start.textContent = `Continue: stage ${round}`;
    $("intro-note").textContent = "Your run is still going. The clock starts when the next stage begins.";
  }
  nameForm(kind === "new" && game.mode === "daily");
  $("practice-start").hidden = game.mode !== "daily";
  practiceLabels();
  start.focus({ preventScroll: true });
}

// ---------- the run ----------
async function onStart() {
  if (state !== S.INTRO || $("start").disabled) return;
  audio.unlock(); setMute();
  const name = $("name-form").hidden ? undefined : $("name-input").value.trim();
  if (name !== undefined && name.length < 3) return nameHint(name ? "At least 3 characters." : "Put a name in first.");
  $("start").disabled = true;
  // Focus the answer box inside the tap itself: phones only open the keyboard for a user gesture.
  showPlay(true); resetAnswer(); lockAnswer();
  input.placeholder = "Get ready…";
  input.focus({ preventScroll: true });
  if (!isLit) { await Promise.race([lit, sleep(4000)]); if (!isLit) await goDrawn(); }   // never keep him waiting on the 3D
  let r;
  try { r = await game.api.start(name); } catch { return connectionLost(); }
  if (r.error === "bad-name" || r.error === "name-taken") { showPlay(false); $("start").disabled = false; return nameHint(r.message); }
  if (name) try { localStorage.setItem(NAME_KEY, name); } catch { /* private mode */ }
  if (!r.run) return fatal("The run didn't start. Refresh to try again.");
  game.run = r.run;
  if (r.run.status === "crushed" || r.run.status === "escaped") return route(r.run);
  if (r.run.question) { $("intro").hidden = true; return beginQuestion(r.run, {}); }
  $("intro").hidden = true;
  setState(S.COUNTDOWN); measureStage();
  scene.countdown();
  const cd = $("countdown");
  showPlay(true); $("timer").classList.remove("show"); $("play").classList.add("away");
  for (const n of ["3", "2", "1"]) {
    cd.textContent = n; cd.classList.remove("pop"); void cd.offsetWidth; cd.classList.add("pop");
    say(n); audio.play("tick");
    await sleep(1000);
  }
  cd.textContent = ""; audio.play("go");
  while (document.hidden) await sleep(200);   // looked away during 3-2-1: the clock waits to start
  await serveNext();
}

async function serveNext() {
  const t0 = performance.now();
  let r;
  try { r = await game.api.serve(); } catch { return connectionLost(); }
  const rtt = performance.now() - t0;
  if (!r.run) return resync();
  game.run = r.run;
  if (r.run.question) return beginQuestion(r.run, { rtt });
  return route(r.run);
}

function beginQuestion(run, { rtt = 0, resumed = false }) {
  const q = run.question;
  setState(S.QUESTION_ACTIVE);
  game.q = q; game.run = run; game.limit = run.timeLimitMs; game.expiring = false; game.warned = {};
  game.tried = new Set((run.tries || []).map(normalize)); game.wrong = (run.tries || []).slice(); game.lastSent = 0;
  // Half the round trip had already passed on the server's clock when the reply left.
  game.deadline = performance.now() + run.remainingMs - rtt / 2;
  $("intro").hidden = true; $("results").hidden = true; $("flash").classList.remove("go");
  tickClock(performance.now());                   // the right number before anyone sees the dial
  showPlay(true);
  $("q-text").textContent = q.text;
  $("q-tier").textContent = q.difficulty;
  $("q-cat").textContent = q.category;
  resetAnswer();
  input.placeholder = q.many ? "Type any one" : "Type your answer";
  $("play").classList.remove("away");
  setChamber(q.round, q.round - 1);
  scene.setRound(q.round);
  const rem = Math.max(0, game.deadline - performance.now());
  scene.question(rem / game.limit, rem);
  scene.clue(q.clue || null);
  audio.grindStart(); audio.zone(scene.zoneFor(game.q.round).id);
  const seconds = Math.round(rem / 1000);
  say(`Stage ${q.round} of ${CONFIG.ROUNDS}. ${seconds} seconds. ${q.text}`);
  if (resumed) toast(`Back in stage ${q.round}. ${FIGURE.possessive} head kept rolling.`, 3000);
  if (resumed && run.tries && run.tries.length) note.textContent = `Already tried: ${run.tries.join(", ")}`;
  if (document.activeElement !== input) input.focus({ preventScroll: true });
}

async function submit() {
  if (state !== S.QUESTION_ACTIVE || game.expiring) return;
  const text = input.value.trim();
  if (!text) { note.textContent = "Type an answer first."; return; }
  // Repeating a wrong guess can't help, so don't spend a request on it.
  if (game.tried.has(normalize(text))) { nope(`Already tried “${text}”. Something else?`, false); return; }
  setState(S.ANSWER_PENDING);
  audio.unlock(); setMute();
  form.classList.remove("wrong", "nope");
  form.classList.add("pending", "locked");
  const round = game.q.round;
  let res;
  try {
    // The server ignores guesses closer together than GUESS_GAP_MS; wait out the gap instead.
    for (let attempt = 0; ; attempt++) {
      const wait = game.lastSent + CONFIG.GUESS_GAP_MS + 20 - performance.now();
      if (wait > 0) await sleep(wait);
      game.lastSent = performance.now();
      res = await game.api.answer({ round, text });
      if (res.error !== "too-fast" || attempt >= 2) break;
    }
  } catch { return connectionLost(); }
  if (state !== S.ANSWER_PENDING) return;              // the clock ran out while we waited
  if (res.error === "empty-answer" || res.error === "too-fast") { setState(S.QUESTION_ACTIVE); form.classList.remove("pending", "locked"); return; }
  if (res.error) return resync(res.run);
  game.run = res.run;
  if (res.outcome === "correct") return onCorrect(res);
  if (res.outcome === "wrong") return onWrongGuess(res, text);
  return onCrushed(res);
}

/** A wrong guess costs nothing but time: the head keeps coming and you go again. */
function onWrongGuess(res, text) {
  game.tried.add(normalize(text));
  setState(S.QUESTION_ACTIVE);
  form.classList.remove("pending", "locked");
  if (input.value.trim() === text) input.value = "";   // keep anything typed while we waited
  game.wrong.push(text);
  nope(game.wrong.length > 1 ? `✗ Not ${game.wrong.slice(-3).reverse().map(t => `“${t}”`).join(", ")}` : `✗ Not “${text}”. Keep guessing.`, true);
  say(`Not ${text}. Keep guessing.`);
  if (performance.now() >= game.deadline) expire();
}
function nope(text, real) {
  form.classList.remove("nope", "pending");
  void form.offsetWidth;                                 // restart the shake animation
  form.classList.add("wrong", "nope");
  note.textContent = text;
  if (real) { audio.play("nope"); scene.jolt(); }
  input.focus({ preventScroll: true });
}

async function onCorrect(res) {
  setState(S.ANSWER_CORRECT_TRANSITION);
  $("timer").classList.remove("show"); $("danger").style.opacity = 0;
  // Say when a typo was forgiven, so nobody wonders whether the game is being generous to others.
  verdict("right", res.fuzzy ? `✓ Counted as ${upper(res.answer)} (typo forgiven)` : `✓ ${upper(res.answer)}`);
  audio.play("chime"); audio.grindStop();
  const run = res.run;
  flash(res, run);
  if (run.status === "escaped") {
    say("Correct. That was the last stage.");
    await sleep(400);
    $("play").classList.add("away");
    setState(S.ESCAPED);
    setChamber(CONFIG.ROUNDS, CONFIG.ROUNDS, true);
    await scene.escape();
    audio.play("fanfare");
    return showResults(run);
  }
  say(`Correct${res.fuzzy ? `, counted as ${res.answer}` : ""}. On to stage ${run.round}.`);
  setTimeout(() => $("play").classList.add("away"), 380);
  await scene.correct(run.round);
  setChamber(run.round, run.round - 1, true);
  if (state !== S.ANSWER_CORRECT_TRANSITION) return;   // something else (a resync) took over
  await serveNext();
}

const upper = s => s && s[0].toUpperCase() + s.slice(1);
/** The right answer, large, over the scene, with a word for how it was done. */
function flash(res, run) {
  const r = run.results[run.results.length - 1] || {}, clean = run.results.length - 1 - run.results.map(x => !x.correct || x.misses > 0).lastIndexOf(true), box = $("flash"), left = game.limit - r.ms;
  box.firstElementChild.textContent = left < 2000 ? "Just in time!" : clean >= 3 ? `${clean} in a row, first guess` : r.ms < 3000 ? "Quick!" : r.misses ? "Got there" : "Got it";
  box.style.top = `${$("plaque").getBoundingClientRect().bottom + 10}px`;
  box.lastElementChild.textContent = upper(res.answer); box.classList.toggle("long", res.answer.length > 14);
  box.classList.remove("go"); void box.offsetWidth; box.classList.add("go");
}

/** "Answer: Tokyo", or for a name-one question, the answers that would have counted. */
function answerLine(last) {
  const all = last.answers;
  if (!all || all.length < 2) return `Answer: ${last.answer}`;
  const shown = all.length <= 7 ? all : all.slice(0, 5);
  const more = all.length - shown.length;
  return `${shown.join(", ")}${more ? `, or ${more} others` : ""} would have done.`;
}

async function onCrushed(res) {
  setState(S.CRUSHED);
  $("timer").classList.remove("show"); $("danger").style.opacity = 0;
  audio.grindStop();
  lockAnswer();
  const last = res.run.last;
  const answer = res.answer || (last && last.answer) || "";
  const many = last && last.answers && last.answers.length > 1;
  const timedOut = res.outcome === "late" || (last && (last.reason === "timeout" || last.reason === "late"));
  const reveal = many ? `${answer} would have done` : `It was ${answer}`;
  note.textContent = "";
  // The verdict lands with the head, not before it: nobody should read "out of time" while it's still rolling.
  await scene.crush(() => {
    verdict("wrong", timedOut ? `✗ Caught. ${reveal}` : `✗ ${reveal}`);
    say(`${FIGURE.possessive} head got you. ${many ? `One answer was ${answer}` : `The answer was ${answer}`}.`, true);
  });
  showResults(res.run);
}

/** The display clock ran out. The server has the final word (it allows a little network grace). */
async function expire() {
  if (game.expiring) return;
  game.expiring = true;
  lockAnswer();
  await sleep(CONFIG.NETWORK_GRACE_MS + 120);
  let s;
  try { s = await game.api.state(); } catch { return connectionLost(); }
  if (state !== S.QUESTION_ACTIVE) return;
  if (s.run && (s.run.status === "crushed" || s.run.status === "escaped")) {
    game.run = s.run;
    return onCrushed({ run: s.run, outcome: "late" });
  }
  if (s.run && s.run.question) {             // our clock ran fast: trust the server's
    game.expiring = false;
    form.classList.remove("locked", "pending");
    game.deadline = performance.now() + s.run.remainingMs;
    if (s.run.remainingMs <= 0) setTimeout(expire, 200);
    return;
  }
  resync();
}

/** Ask the server where we are and go there (after errors, reconnects and tab switches). */
async function resync(run) {
  let r = run;
  if (!r) {
    const was = state, q = game.q, sent = game.lastSent;
    try { r = (await game.api.state()).run; } catch { return connectionLost(); }
    if (was === S.QUESTION_ACTIVE && (state !== was || game.q !== q || game.lastSent !== sent)) return;   // he answered while we asked: that reply settles it
  }
  game.run = r;
  if (!r) return toIntro("new");
  const active = [S.QUESTION_ACTIVE, S.ANSWER_PENDING, S.ANSWER_CORRECT_TRANSITION, S.COUNTDOWN].includes(state);
  if (r.status === "crushed") {
    if (active) return onCrushed({ run: r, outcome: "late" });
    return route(r);
  }
  if (r.status === "escaped") return route(r);
  if (r.question) {
    if (game.q && game.q.round === r.question.round && (state === S.QUESTION_ACTIVE || state === S.ANSWER_PENDING)) {
      game.deadline = performance.now() + r.remainingMs;
      if (state === S.ANSWER_PENDING) { setState(S.QUESTION_ACTIVE); form.classList.remove("locked", "pending"); }
      return;
    }
    scene.jumpTo(r.question.round);
    return beginQuestion(r, {});
  }
  return serveNext();
}

function route(run) {
  if (!run) return toIntro("new");
  if (run.status === "crushed" || run.status === "escaped") {
    scene.aftermath(run.status, Math.max(1, run.round));
    setChamber(run.status === "escaped" ? CONFIG.ROUNDS : run.round, run.score);
    return showResults(run);
  }
  if (run.question) { scene.jumpTo(run.round); return beginQuestion(run, { resumed: true }); }
  return toIntro(run.round > 1 ? "continue" : "new", run.round);
}

async function connectionLost() {
  if (game.offline) return;
  game.offline = true;
  toast(`Lost the connection. ${FIGURE.possessive} head doesn't wait, so reconnect quickly.`, 4000);
  for (let i = 0; i < 60; i++) {
    await Promise.race([sleep(2000), new Promise(r => addEventListener("online", r, { once: true }))]);
    try {
      const s = await game.api.state();
      game.offline = false;
      toast("Reconnected.");
      return resync(s.run);
    } catch { /* still offline */ }
  }
  fatal("Still can't reach the game. Refresh when you're back online.");
}

function fatal(msg) {
  $("fatal-msg").textContent = msg;
  $("fatal-screen").hidden = false;
}

// ---------- results ----------
/** The result to paste: the day, how it ended and where, two rows of ten squares, and the link. */
function shareText(run) {
  const squares = Array.from({ length: CONFIG.ROUNDS }, (_, i) => {
    const r = run.results[i];
    // Green: first guess. Yellow: got there after wrong guesses. Red: the head won.
    return !r ? "⬛" : !r.correct ? "🟥" : r.misses ? "🟨" : "🟩";
  });
  const out = run.status === "escaped", room = scene.zoneFor(run.last ? run.last.round : run.round).name;
  const lines = [`${GAME_NAME} ${niceDate(run.date).replace(/(\d+ \w{3}).*/, "$1")}`, `${run.score}/${CONFIG.ROUNDS} · ${out ? `Escaped ${FIGURE.name}` : `${FIGURE.name} got me in the ${room.replace(/^the /i, "")}`}`,
    squares.slice(0, 10).join(""), squares.slice(10).join("")];
  if (game.rank && game.rank.date === run.date && game.rank.beat != null) lines.push(`Ahead of ${game.rank.beat}% of today's runners`);
  lines.push(playLink());
  return lines.join("\n");
}
/** Every question the run reached: what you said, and what else would have done. */
function renderReview(run) {
  const list = $("review-list"), rows = run.results.filter(r => r.text); $("review").hidden = !rows.length; list.innerHTML = "";
  for (const r of rows) {
    const li = document.createElement("li"), q = document.createElement("p"), a = document.createElement("p"), o = document.createElement("p"); li.className = r.correct ? "ok" : "no"; li.value = r.round;
    q.textContent = r.text; a.className = "rv-a"; a.textContent = r.correct ? `✓ ${upper(r.yours)}` : "✗ Caught"; if (r.correct) { const t = document.createElement("small"); t.textContent = secs(r.ms) + (r.misses ? ` · ${r.misses} wrong first` : ""); a.append(t); }
    o.className = "rv-o"; o.textContent = r.others.length ? `Also: ${r.others.map(upper).join(", ")}${r.more ? ` and ${r.more} more` : ""}` : ""; li.append(q, a, o); list.append(li);
  }
}

/** All twenty: paper falls, once. */
function confetti() {
  if (REDUCED) return;
  const box = document.createElement("div"); box.className = "confetti"; box.setAttribute("aria-hidden", "true");
  box.innerHTML = Array.from({ length: 70 }, () => { const r = Math.random; return `<i style="left:${r() * 100}%;--d:${(r() * 1.6).toFixed(2)}s;--t:${(2.6 + r() * 2).toFixed(2)}s;--x:${(r() * 160 - 80) | 0}px;--r:${(r() * 1400 - 700) | 0}deg;background:${["#c3281a", "#e9b949", "#fffdf7", "#24305a", "#1c7040"][(r() * 5) | 0]}"></i>`; }).join("");
  document.body.append(box); setTimeout(() => box.remove(), 6500);
}

async function showResults(run) {
  setState(S.RESULTS);
  input.blur();                                   // let the phone keyboard go
  audio.grindStop(); audio.leave(); audio.music("menu");
  showPlay(false);
  if (frames > 900 && dropped < frames * .01 && scene.easy) scene.easy();   // not one slow patch: it can take a sharper picture
  frames = dropped = 0;
  $("intro").hidden = true;
  const box = $("results");
  box.hidden = false;
  box.classList.toggle("escaped", run.status === "escaped");
  const practice = game.mode === "practice";
  $("r-kicker").textContent = practice ? "Practice run" : `Run of ${niceDate(run.date)}`;
  const reason = run.last && run.last.reason;
  $("r-title").textContent = run.status === "escaped" ? `You escaped ${FIGURE.name}!`
    : reason === "timeout" || reason === "late" ? `${FIGURE.name} got you in stage\u00a0${run.last.round}`
    : reason === "abandoned" ? `You stopped running in stage ${run.round}`
    : `Caught in stage ${run.last ? run.last.round : run.round}`;
  $("r-stamp").hidden = run.status !== "escaped";
  if (run.status === "escaped") confetti();
  $("r-score").textContent = run.score;
  game.rank = null; $("r-rank").hidden = true;
  $("r-avg").innerHTML = run.averageMs ? `${(run.averageMs / 1000).toFixed(1)}<i>s</i>` : "–";
  const fatalBox = $("fatal");
  if (run.last) {
    fatalBox.hidden = false;
    $("fatal-q").textContent = `Stage ${run.last.round}: ${run.last.text}`;
    $("fatal-a").textContent = answerLine(run.last);
    const guesses = run.last.guesses && run.last.guesses.length ? run.last.guesses : run.last.yourAnswer ? [run.last.yourAnswer] : [];
    $("fatal-you").textContent = reason === "abandoned" ? ""
      : guesses.length ? `✗ Out of time. Your guess${guesses.length > 1 ? "es" : ""}: ${guesses.join(", ")}`
      : "✗ You ran out of time without a guess.";
    const fair = $("fatal-fair"); fair.hidden = practice || !guesses.length;
    fair.firstElementChild.href = `mailto:skedaddle.game@outlook.com?subject=${encodeURIComponent(`Should this count? ${run.date} stage ${run.last.round}`)}&body=${encodeURIComponent(`${run.last.text}\nI said: ${guesses.join(", ")}`)}`;
    const also = (run.last.accept || []).filter(a => /[a-z]/i.test(a));
    $("fatal-also").textContent = also.length ? `Also accepted: ${also.join(", ")}` : "";
    $("fatal-why").textContent = run.last.explanation;
  } else fatalBox.hidden = true;

  $("grid").textContent = shareText(run).split("\n").slice(0, 4).join("\n");
  renderReview(run); $("review").open = false;
  $("share-block").hidden = practice;
  $("sharebox").hidden = true;
  $("stats-block").hidden = practice;
  // Tip jar: daily results only, and only once the owner has set a real Ko-fi link.
  const tip = /^https:\/\/ko-fi\.com\/[\w-]+\/?$/.test(TIP_URL) && !practice && game.daily.mode !== "demo";
  $("tip").hidden = !tip;
  if (tip) $("tip-link").href = TIP_URL;
  // A leaderboard needs the game server: the demo only knows this device's runs, so it shows none.
  $("board-block").hidden = practice || game.daily.mode === "demo";
  $("poll").hidden = true;
  if (!practice) loadPoll();
  $("practice").hidden = practice;
  practiceLabels();
  $("back-daily").hidden = !practice;
  $("next").hidden = practice;
  $("new-day").hidden = true;
  $("r-streak").parentElement.hidden = practice;
  box.scrollTop = 0;
  box.focus({ preventScroll: true });

  const summary = run.status === "escaped" ? `You escaped! ${run.score} of ${CONFIG.ROUNDS}.` : `${$("r-title").textContent}. ${run.score} of ${CONFIG.ROUNDS} stages survived.`;
  say(summary + (run.last ? ` ${answerLine(run.last)}.` : ""));
  if (practice) return;

  const [stats] = await Promise.all([game.api.stats().catch(() => null), game.daily.mode === "demo" ? null : loadBoard("today")]);
  if (stats) {
    $("r-streak").textContent = stats.currentStreak;
    const rows = [
      ["Played", stats.played], ["Best", stats.bestScore != null ? `${stats.bestScore}/20` : "–"],
      ["Average", stats.averageScore != null ? stats.averageScore : "–"], ["Escapes", stats.escapes],
      ["Longest streak", stats.longestStreak],
      ["Fastest avg", stats.fastestAverageMs ? secs(stats.fastestAverageMs) : "–"]
    ];
    $("stats").innerHTML = rows.map(([k, v]) => `<div><dt>${k}</dt><dd>${v}</dd></div>`).join("");
    const away = [...new Set((stats.escapedOn || []).map(d => figureFor(d).name))];
    if (away.length) { const p = document.createElement("div"); p.className = "stats-away"; p.textContent = `You've escaped: ${away.join(", ")}`; $("stats").append(p); }
  }
}

// ---------- leaderboard ----------
// After a run: today's top 10 (plus your row), and a chart of how far everyone got with your bar lit.
// Today's board refreshes while it's on screen; yesterday's is final.
const boardView = { day: "today" };
const ordinal = n => n + ((n % 100 >= 11 && n % 100 <= 13) ? "th" : ({ 1: "st", 2: "nd", 3: "rd" }[n % 10] || "th"));
const plural = (n, word) => `${n.toLocaleString("en-GB")} ${word}${n === 1 ? "" : "s"}`;
const todayDate = () => (game.session && game.session.date) || londonDate(Date.now());

async function loadBoard(day = boardView.day) {
  boardView.day = day;
  $("board-today").setAttribute("aria-pressed", String(day === "today"));
  $("board-yday").setAttribute("aria-pressed", String(day === "yday"));
  const api = game.daily;
  const b = await api.leaderboard(day === "yday" ? addDays(todayDate(), -1) : null).catch(() => null);
  if (b && boardView.day === day) renderBoard(b);
}

function renderBoard(b) {
  const yday = b.final, when = yday ? "yesterday" : "today";
  const list = $("board");
  list.innerHTML = "";
  const rows = b.top.slice(0, 10);
  if (b.you && !rows.some(r => r.you)) rows.push(b.you);
  if (!rows.length) list.innerHTML = `<li class="board-empty">${yday ? "Nobody finished a run yesterday." : "No finished runs yet today."}</li>`;
  for (const r of rows) {
    const li = document.createElement("li");
    if (r.you) li.className = "you";
    li.innerHTML = `<span class="rank">${r.rank}</span><span class="who"></span><span class="sc">${r.escaped ? "Escaped" : r.score + "/20"}</span><span class="tm">${secs(r.totalMs)}</span>`;
    li.querySelector(".who").textContent = r.name;
    if (r.you) li.querySelector(".who").insertAdjacentHTML("beforeend", "<b>You</b>");
    list.append(li);
  }


  const spread = $("spread");
  spread.hidden = !b.total;
  if (b.total) {
    const hist = b.histogram || [], max = Math.max(1, ...hist), mine = b.you ? b.you.score : -1;
    $("bars").innerHTML = hist.map((n, i) =>
      `<i class="${n ? "" : "zero"}${i === mine ? " you" : ""}" style="height:${n ? Math.max(4, (n / max) * 100) : 0}%" title="${i} stage${i === 1 ? "" : "s"}: ${plural(n, "runner")}"></i>`).join("");
    const peak = hist.indexOf(Math.max(...hist));
    $("bars").setAttribute("role", "img");
    $("bars").setAttribute("aria-label", `How far ${when}'s runners got. Most reached ${peak} stage${peak === 1 ? "" : "s"}.` + (b.you ? ` You reached ${b.you.score}.` : ""));
    const beat = $("beat");
    if (b.you && b.beat != null) beat.innerHTML = `<strong>${b.beat}%</strong>You beat ${b.beat}% of ${yday ? "yesterday's" : "today's"} ${plural(b.total, "runner")}${b.you.rank === 1 ? ". Nobody did better." : `, ${ordinal(b.you.rank)} overall.`}`;
    else if (b.you) beat.innerHTML = yday ? "<strong>1st</strong>You were the only runner yesterday." : "<strong>1st</strong>You're the first runner home today. Check back later to see where you land.";
    else beat.textContent = yday ? "You didn't run yesterday." : "";
    beat.hidden = !beat.textContent;
    // Today's standing also goes right under the headline, where every player sees it.
    if (!yday && b.you && game.mode === "daily" && game.run && game.run.date === b.date) {
      game.rank = { date: b.date, beat: b.beat };
      const r = $("r-rank");
      r.innerHTML = b.beat == null ? "First runner home today"
        : `Ahead of <b>${b.beat}%</b> of today's runners <span>· ${ordinal(b.you.rank)} of ${b.total}</span>`;
      r.hidden = false;
    }
    $("spread-cap").textContent = "Stages survived by every runner, 0 to 20.";
  }
  $("board-note").textContent = game.daily.mode === "demo"
    ? "Demo build: only runs from this device are listed."
    : !b.total ? ""
    : yday ? `Final standings: ${plural(b.total, "runner")}. Ties go to the faster total time.`
    : `${plural(b.total, "runner")} so far today, updating as people finish. Ties go to the faster total time.`;
}
// End-of-run poll. Two buttons until you vote; after that, the split. The server only sends the
// results to someone who has voted, so there's nothing to peek at before.
async function loadPoll() {
  const p = await game.daily.poll().catch(() => null);
  if (p && !p.error && state === S.RESULTS && game.mode === "daily") renderPoll(p);
}
function renderPoll(p) {
  const box = $("poll"), opts = $("poll-opts"), note = $("poll-note");
  $("poll-q").textContent = p.question;
  opts.innerHTML = "";
  box.classList.toggle("voted", Boolean(p.voted));
  for (const o of p.options) {
    if (!p.voted) {
      const b = document.createElement("button");
      b.type = "button";
      b.className = "btn poll-btn";
      b.textContent = o.label;
      b.addEventListener("click", () => vote(o.id));
      opts.append(b);
      continue;
    }
    const n = p.results.counts[o.id] || 0, pct = p.results.total ? Math.round((100 * n) / p.results.total) : 0;
    const row = document.createElement("div");
    row.className = "poll-row" + (o.id === p.voted ? " mine" : "");
    row.innerHTML = `<span class="poll-label"></span><span class="poll-pct">${pct}%</span><i style="width:${pct}%"></i>`;
    row.querySelector(".poll-label").textContent = o.label + (o.id === p.voted ? " (your vote)" : "");
    opts.append(row);
  }
  note.textContent = p.voted ? `${plural(p.results.total, "vote")} so far. Thanks for weighing in.` : "Vote to see what everyone else said.";
  box.hidden = false;
}
async function vote(choice) {
  for (const b of $("poll-opts").querySelectorAll("button")) b.disabled = true;
  const p = await game.daily.vote(choice).catch(() => null);
  if (!p || p.error) {
    for (const b of $("poll-opts").querySelectorAll("button")) b.disabled = false;
    $("poll-note").textContent = (p && p.message) || "Couldn't save your vote. Try again.";
    return;
  }
  renderPoll(p);
}

// Your name goes in before the run, so everyone on the board has one. The server has the last word, and refuses before the run counts.
const NAME_KEY = "skedaddle-name", NAME_HINT = "Nickname only";
function nameForm(show) {
  $("name-form").hidden = !show;
  if (!show) return;
  nameHint();
  try { $("name-input").value ||= localStorage.getItem(NAME_KEY) || ""; } catch { /* private mode */ }
}
function nameHint(problem) {
  $("name-hint").textContent = problem || NAME_HINT;
  $("name-hint").classList.toggle("bad", Boolean(problem));
  if (problem) $("name-input").focus();
}
$("name-form").addEventListener("submit", e => { e.preventDefault(); onStart(); });

setInterval(() => {
  if (state === S.RESULTS && game.mode === "daily" && boardView.day === "today" && game.daily.mode === "remote" && document.visibilityState === "visible") loadBoard("today");
}, 30_000);

/** On the start screen: where you finished yesterday, if you ran. */
async function showYesterday() {
  const el = $("intro-yday");
  el.hidden = true;
  if (game.mode !== "daily" || game.daily.mode !== "remote") return;
  const b = await game.daily.leaderboard(addDays(todayDate(), -1)).catch(() => null);
  if (!b || !b.you || game.mode !== "daily") return;
  el.innerHTML = b.beat == null ? "Yesterday you were the only runner."
    : `Yesterday you came <b>${ordinal(b.you.rank)}</b> of ${plural(b.total, "runner")}, ahead of <b>${b.beat}%</b>.`;
  el.hidden = false;
}

// Every shared result carries the link: a result without one is a dead end for whoever sees it.
function playLink() {
  const canon = document.querySelector('link[rel="canonical"]');
  return canon ? canon.href : location.origin + location.pathname;
}
// Phones get the share sheet (WhatsApp, Snapchat, Messages...); computers copy the text.
const SHEET = typeof navigator.share === "function" && matchMedia("(pointer: coarse)").matches;
if (SHEET) $("share").textContent = "Share result";

async function shareResult() {
  if (SHEET) {
    try { await navigator.share({ text: shareText(game.run) }); return; }
    catch (e) { if (e && e.name === "AbortError") return; }   // they closed the sheet; anything else falls back to copying
  }
  copyShare();
}

function copyShare() {
  const text = shareText(game.run);
  const box = $("sharebox");
  const fallback = () => { box.hidden = false; box.value = text; box.focus(); box.select(); toast("Copy the text below"); };
  if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(text).then(() => toast("Copied. Go and show off."), fallback);
  else fallback();
}

// ---------- preview tour: every zone, the take-off and a crash, with no questions ----------
// Only in builds that ask for it (?preview in the address, or data-preview on <html>).
const PREVIEW = /[?&#]preview\b/.test(location.href) || document.documentElement.dataset.preview === "1";
const TOUR_STOPS = [
  [1, "Stages 1–3: Dinosaur Hall"], [4, "Stages 4–5: Egyptian Gallery"], [6, "Stages 6–7: Sculpture Court"],
  [8, "Stages 8–9: through the Aquarium"], [10, "Stages 10–12: Space Hall, by moon buggy"], [13, "Stages 13–14: the Armoury"],
  [15, "Stages 15–17: the stores, by runaway trolley"], [18, "Stages 18–20: the rooftop"], [20, "Get stage 20 right and you take off"]
];
async function tour() {
  if (state !== S.INTRO) return;
  audio.unlock(); setMute();
  setState(S.TOUR);
  $("intro").hidden = true; $("results").hidden = true;
  showPlay(true); resetAnswer(); lockAnswer();
  input.placeholder = "Preview: nothing to type";
  const show = (r, text) => {
    setChamber(r, r - 1, r > 1);
    $("q-tier").textContent = "preview"; $("q-cat").textContent = scene.zoneFor(r).name;
    $("q-text").textContent = text; $("play").classList.remove("away");
    say(text);
  };
  // The head closes in from the start of the clock to `to` (1 = far, 0 = caught) over `ms`.
  const chase = async (r, ms, to) => {
    scene.setRound(r); scene.question(1, ms);
    $("timer").classList.add("show");
    const t0 = performance.now();
    for (let k = 0; k < 1; k = (performance.now() - t0) / ms) {
      const frac = 1 - (1 - to) * k;
      scene.setTimer(frac, to > 0 ? 15000 : ms * (1 - k));
      $("timer-num").textContent = Math.max(0, Math.ceil(15 * frac));
      await sleep(40);
    }
    $("timer").classList.remove("show"); $("danger").style.opacity = 0;
  };
  scene.jumpTo(1); scene.countdown(); await sleep(800);
  for (let i = 0; i < TOUR_STOPS.length; i++) {
    const [r, text] = TOUR_STOPS[i];
    show(r, text);
    // Two stops show what a daily clue looks like: on a museum sign, and towed through the Aquarium.
    const egg = i === 0 || i === 3;
    if (egg) scene.clue("Easter egg");
    await chase(r, egg ? 6000 : 2800, 0.4);
    if (state !== S.TOUR) return;
    audio.play("chime");
    $("play").classList.add("away");
    if (i < TOUR_STOPS.length - 1) await scene.correct(TOUR_STOPS[i + 1][0]);
  }
  await scene.escape(); audio.play("fanfare");
  await sleep(2200);
  // And what running out of time looks like.
  scene.clearFade(); scene.jumpTo(11);
  show(11, "And if the clock runs out…");
  await chase(11, 2400, 0);
  audio.grindStop();
  await scene.crush();
  await sleep(900);
  scene.clearFade(); showPlay(false); audio.leave(); audio.music("menu");
  await loadSession();
}

// Practice is capped at PRACTICE_PER_DAY runs per browser per UK day. It's a nudge, not security:
// practice never touches the leaderboard, so clearing site data to get more is harmless.
const PRACTICE_PER_DAY = 5, PRACTICE_KEY = "skedaddle-practice-runs";
function practiceUsed() {
  try {
    const v = JSON.parse(localStorage.getItem(PRACTICE_KEY) || "{}");
    return v.date === londonDate(Date.now()) ? v.n | 0 : 0;
  } catch { return 0; }
}
function practiceLabels() {
  const left = Math.max(0, PRACTICE_PER_DAY - practiceUsed());
  const text = left ? `Practice · ${left}\u00a0left` : "No practice runs left today";
  for (const id of ["practice-start", "practice"]) { $(id).textContent = text; $(id).disabled = !left; }
}

async function startPractice() {
  audio.unlock(); setMute();
  const used = practiceUsed();
  if (used >= PRACTICE_PER_DAY) { practiceLabels(); return toast("That's your 5 practice runs for today. More tomorrow."); }
  let pool;
  try { pool = await game.daily.practicePool(); } catch { return toast("Couldn't load practice questions."); }
  game.api = makePractice(pool);
  try { localStorage.setItem(PRACTICE_KEY, JSON.stringify({ date: londonDate(Date.now()), n: used + 1 })); } catch { /* private mode */ }
  practiceLabels();
  game.mode = "practice";
  $("intro-yday").hidden = true;
  $("mode-badge").hidden = false; $("mode-badge").textContent = "Practice";
  scene.clearFade();
  toIntro("new");
}

async function backToDaily() {
  game.api = game.daily; game.mode = "daily";
  $("mode-badge").hidden = game.daily.mode !== "demo";
  $("mode-badge").textContent = "Demo";
  scene.clearFade();
  await loadSession();
}

async function loadSession() {
  let s;
  try { s = await game.api.session(); } catch { return fatal("Can't reach the game. Check your connection and try again."); }
  game.session = s;
  game.nextAt = performance.now() + s.msToNext;
  route(s.run);
  showYesterday();
}

// ---------- frame loop ----------
let last = performance.now(), nextTick = 0, crawl = 0, crawled = 0, frames = 0, dropped = 0; const pace = createPacer(), governor = createGovernor();
const watchSpeed = !/[?&]trace\b/.test(location.search);   // the render tools run without a graphics card
// ?fps shows how fast this device is drawing, for tracking down lag on phones we can't test.
const meter = /[?&]fps\b/.test(location.search) && Object.assign(document.body.appendChild(document.createElement("pre")), { style: "position:fixed;left:8px;top:45%;z-index:99;margin:0;padding:6px;background:#000c;color:#7f7;font:12px monospace;pointer-events:none", n: 0, t: 0, worst: 0, js: 0 });
function measure(raw, js) {
  const m = meter; m.n++; m.t += raw; m.js += js; m.worst = Math.max(m.worst, raw); if (m.t < 1) return;
  m.textContent = `${Math.round(m.n / m.t)} fps\nworst ${Math.round(m.worst * 1000)} ms\ncode ${(m.js / m.n).toFixed(1)} ms\n${$("scene").width}x${$("scene").height} ${flat ? "drawn" : "3D"}\n${scene.zoneFor(game.q ? game.q.round : 1).id}`;
  m.n = m.t = m.worst = m.js = 0;
}
/** The dial. Gives the number of seconds back if it has just changed. */
function tickClock(now) {
  const rem = Math.max(0, game.deadline - now), shown = Math.ceil(rem / 1000), num = $("timer-num"), t = $("timer");
  t.style.setProperty("--f", (rem / game.limit).toFixed(2));
  t.classList.toggle("warm", rem <= 5000 && game.limit > 5000); t.classList.toggle("urgent", rem <= 3000);
  if (num.textContent === String(shown)) return null;
  // The edges of the screen close in over the last five seconds.
  $("danger").style.opacity = rem > 0 && shown <= 5 ? (6 - shown) / 5 : 0;
  num.textContent = shown; return shown;
}
function frame(now) {
  requestAnimationFrame(frame);
  if (governor.steady && now - last < 29) return;   // holding a steady 30
  const raw = (now - last) / 1000;
  last = now;
  // If the device can't keep up (a third of frames dropped), render the scene at a lower scale.
  if (document.visibilityState === "visible" && raw < 3 && isLit) {
    const say = watchSpeed && governor.frame(raw); frames++; if (raw > (governor.steady ? .045 : .024)) dropped++; if (raw > 0.05) { crawl++; crawled += raw; }
    if (say === "undo") scene.undo && scene.undo(); else if (say === "less") { scene.degrade(governor.mean) || governor.floor(); } if (say) measureStage();
  }
  const crawling = crawl >= 12 && crawled > 2;   // two whole seconds under 20 frames a second
  if (crawling || frames % 45 === 0) {
    if (crawling) {
      if (scene.degrade(crawled / crawl)) measureStage();
      else if (!flat && watchSpeed) {   // at the lowest scale and still crawling: the drawn version from now on
        try { localStorage.setItem(FLAT_KEY, "1"); if (state === S.INTRO) goDrawn(); } catch { /* private mode: stay in 3D */ }
      }
    }
    crawl = crawled = 0;
  }
  if (state === S.QUESTION_ACTIVE || state === S.ANSWER_PENDING) {
    const rem = Math.max(0, game.deadline - now), frac = rem / game.limit, shown = tickClock(now);
    scene.setTimer(frac, rem);
    if (shown <= 3 && shown > 0 && state === S.QUESTION_ACTIVE) audio.play("tick");
    audio.grindSet(1 - frac, game.q && game.q.round >= CONFIG.LATE_ROUND_START);
    if (state === S.QUESTION_ACTIVE) {
      if (rem <= 5000 && game.limit > 5000 && !game.warned[5]) { game.warned[5] = true; say("5 seconds", true); }
      if (rem <= 3000 && !game.warned[3]) { game.warned[3] = true; say("3 seconds", true); }
      // Time's up: whatever's in the box goes in as the last guess, as if they'd pressed Go.
      if (rem <= 0) { const text = input.value.trim(); if (text && !game.expiring && !game.tried.has(normalize(text))) submit(); else expire(); }
    }
  } else if ($("timer").classList.contains("warm")) $("timer").classList.remove("warm", "urgent");

  if (state === S.RESULTS && game.mode === "daily" && now > nextTick) {
    nextTick = now + 250;
    const left = game.nextAt - now;
    if (left > 0) $("next").innerHTML = `Tomorrow: <strong>${figureFor(addDays(DAY, 1)).name}</strong> is after you<br><b>${hms(left)}</b>`;
    else { $("next").textContent = "The next run is open."; $("new-day").hidden = false; }
  }
  fitViewport();
  // Keep to the real clock however slow the drawing is, or every change of scene stretches with the lag.
  for (let left = Math.min(0.5, pace(raw)); left > 0.001; left -= 0.05) { scene.update(Math.min(0.05, left)); former && former.update(Math.min(0.05, left)); }   // the former scene may still owe someone the end of a move
  scene.draw();
  if (meter) measure(raw, performance.now() - now);
}

// ---------- events ----------
const onEvent = scene.onEvent = (name, arg) => {
  if (name === "lost") return goDrawn();
  if (name === "step") audio.play("step", arg);
  else if (name === "slam") audio.play("crush");
  else if (name === "gate") audio.play("gate");
  else if (name === "retreat") audio.play("retreat");
  else if (name === "thud") audio.play("thud", arg);
  else if (["daylight", "smash", "jump", "breath", "splash"].includes(name)) audio.play(name);
};
$("start").addEventListener("click", onStart);
$("tour").addEventListener("click", tour);
$("practice-start").addEventListener("click", startPractice);
$("practice").addEventListener("click", startPractice);
$("back-daily").addEventListener("click", backToDaily);
$("share").addEventListener("click", shareResult);
$("board-today").addEventListener("click", () => loadBoard("today"));
$("board-yday").addEventListener("click", () => loadBoard("yday"));
$("new-day").addEventListener("click", () => location.reload());   // a new head to load as well as new questions
$("mute").addEventListener("click", () => { audio.toggle(); setMute(); });
const setBand = () => { $("band").setAttribute("aria-pressed", String(!audio.band)); $("band").setAttribute("aria-label", audio.band ? "Music is on. Turn music off" : "Music is off. Turn music on"); };
$("band").addEventListener("click", () => { audio.toggleBand(); setBand(); }); setBand();
form.addEventListener("submit", e => { e.preventDefault(); submit(); });
input.addEventListener("input", () => form.classList.remove("wrong", "nope"));   // the note stays, the red goes
document.addEventListener("keydown", e => {
  if (e.ctrlKey || e.metaKey || e.altKey || e.repeat) return;
  const k = e.key.toLowerCase();
  const typing = e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement;
  if (k === "m" && !typing) { audio.toggle(); setMute(); }
});
// First tap or key anywhere turns the sound on (unless muted before).
// Kept up for good: a phone call or an alarm can stop the sound, and the next tap should bring it back.
// The sound button and M are left out: they switch it themselves, and doing both would switch it straight back off.
for (const ev of ["pointerup", "click", "keydown"]) window.addEventListener(ev, e => { if (e.target.closest?.("#mute") || (e.key || "").toLowerCase() === "m") return; audio.unlock(); setMute(); }, { capture: true, passive: true });
// A hidden tab still loses time: when it comes back, ask the server what happened.
document.addEventListener("visibilitychange", () => {
  if (document.visibilityState !== "visible") return;
  last = performance.now();
  if (newDay() && [S.INTRO, S.RESULTS].includes(state)) return location.reload();
  if (state === S.QUESTION_ACTIVE) resync();   // with an answer on its way, the reply settles it
});
addEventListener("resize", onResize);
// Keep the answer box above the on-screen keyboard: size the page to the visible area.
// iOS slides that area over a full-height page and doesn't always say so, hence the check every frame (see frame()).
const seen = { h: 0, top: 0, keys: false };
function fitViewport() {
  const vv = window.visualViewport; if (!vv || vv.scale > 1.05 || (vv.height === seen.h && vv.offsetTop === seen.top)) return;
  const root = document.documentElement.style;
  root.setProperty("--app-h", vv.height + "px");
  root.setProperty("--app-top", vv.offsetTop + "px");
  document.body.classList.toggle("tight", vv.height < 600);
  // With the keyboard up the picture fills only what's left, so the chase is framed in it, not behind the keys.
  const keys = document.documentElement.clientHeight - vv.height > 120, sized = keys !== seen.keys || (keys && vv.height !== seen.h);
  Object.assign(seen, { h: vv.height, top: vv.offsetTop, keys });
  document.body.classList.toggle("keys", keys);
  if (sized) scene.resize();
  measureStage();
}
if (window.visualViewport) { visualViewport.addEventListener("resize", fitViewport); visualViewport.addEventListener("scroll", fitViewport); fitViewport(); }
if (window.ResizeObserver) new ResizeObserver(measureStage).observe($("runner-space"));

// ---------- boot: a still of the scene shows at once, Start works as soon as the game server answers, and the 3D comes up behind ----------
let isLit = false, lit = null, drawn = null, former = null;
const show = () => { isLit = true; measureStage(); document.body.classList.add("lit"); audio.preload(); };   // sounds after the scene; the synth covers any cue that hasn't arrived yet
async function light() {
  const mine = scene;
  try { await Promise.race([mine.prepare(), sleep(watchSpeed ? 25000 : 1e6).then(() => { throw new Error("slow"); })]); if (scene === mine) show(); }
  catch (e) { if (scene === mine) { console.warn("3D scene:", e.message); await goDrawn(); } }
}
/** The 3D isn't going to make it on this device or connection: carry on, from wherever he is, in the drawn version. */
function goDrawn() {
  return drawn ||= (async () => {
    former = scene; const old = $("scene"), canvas = old.cloneNode(); if (scene.stop) scene.stop();
    old.replaceWith(canvas); flat = true; scene = createFlat(canvas, { reduced: REDUCED }); scene.onEvent = onEvent;
    scene.resize(); measureStage(); const round = game.q ? game.q.round : game.run ? game.run.round || 1 : 1; scene.jumpTo(round);
    await scene.prepare(); show();
    setTimeout(() => { former && former.dispose && former.dispose(); former = null; }, 5000);   // by then nobody is waiting on it
    if (state === S.QUESTION_ACTIVE || state === S.ANSWER_PENDING) { const rem = Math.max(0, game.deadline - performance.now()); scene.setRound(game.q.round); scene.question(rem / game.limit, rem); }
    else if (state === S.INTRO) scene.intro({ slam: false });
  })();
}
async function boot() {
  applyBranding();
  setMute();
  setState(S.LOADING);
  $("intro").hidden = false;
  scene.resize(); measureStage();
  requestAnimationFrame(frame);
  lit = light();
  const fonts = document.fonts ? Promise.race([document.fonts.ready, sleep(2500)]) : Promise.resolve();
  const [api] = await Promise.all([connect(), fonts]);
  measureStage();
  if (!api) return fatal("Can't reach the game server. Check your connection and refresh.");
  game.daily = game.api = api;
  if (api.mode === "demo") {
    // The demo ribbon is fixed to the bottom; keep the start and results screens clear of it.
    const ribbon = $("demo-ribbon"), fit = () => document.body.style.setProperty("--ribbon-h", `${ribbon.offsetHeight}px`);
    requestAnimationFrame(fit); addEventListener("resize", fit);
  }
  if (PREVIEW) $("tour").hidden = false;
  if (api.mode === "demo") { $("demo-ribbon").hidden = false; $("mode-badge").hidden = false; $("mode-badge").textContent = "Demo"; }
  await loadSession();
}
boot();
