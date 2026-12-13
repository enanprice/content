// Daily questions: validation and the "which 20 questions today" rule. Pure functions, no file access.
import { CONFIG, tierFor } from "./config.js";
import { seededShuffle } from "./rng.js";
import { addDays } from "./date.js";
import { judgeAny, answerOptions } from "./match.js";

const DIFFICULTIES = CONFIG.TIERS.map(t => t.name);
const norm = s => String(s).toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();

const isStringList = v => Array.isArray(v) && v.every(x => typeof x === "string" && x.trim());

/**
 * Answers are typed. A classic question has one `answer`, optionally more `accept`able forms and
 * `reject`ed near misses. A "name one" question lists every right answer in `answers` instead
 * (each a string, or a list of spellings with the shown one first); any of them counts.
 * Every form is run through the real judge, so a bad list can't go live.
 */
export function checkAnswer(q) {
  const out = [];
  if ("options" in q || "answerIndex" in q) out.push("uses the old multiple-choice fields (options, answerIndex); use answer, accept and reject");
  const isMulti = q.answers !== undefined;
  if (isMulti) {
    if ("answer" in q || "accept" in q) out.push("has both answers and answer/accept; a question uses one or the other");
    if (!Array.isArray(q.answers) || !q.answers.length || !q.answers.every(a => (typeof a === "string" && a.trim()) || (isStringList(a) && a.length)))
      out.push("answers must be a list of answers, each a string or a list of spellings");
  } else if (typeof q.answer !== "string" || !q.answer.trim()) { out.push("needs an answer (or a list of answers)"); return out; }
  if (q.accept !== undefined && !isStringList(q.accept)) out.push("accept must be a list of non-empty strings");
  if (q.reject !== undefined && !isStringList(q.reject)) out.push("reject must be a list of non-empty strings");
  if (out.length) return out;
  for (const o of answerOptions(q)) for (const good of [o.answer, ...o.accept]) {
    if (!judgeAny(good, q).correct) out.push(`"${good}" is listed as right but the judge marks it wrong`);
  }
  for (const bad of q.reject || []) if (judgeAny(bad, q).correct) out.push(`"${bad}" is listed as wrong but the judge would accept it`);
  return out;
}

/**
 * Check one day's questions. Returns a list of human-readable problems (empty means valid).
 * `recent` is a Map of normalised question text -> date, for the no-repeats-in-60-days rule.
 */
export function validateDay(date, questions, recent = new Map()) {
  const errors = [];
  const say = (q, msg) => errors.push(`${date}${q ? ` round ${q.round}` : ""}: ${msg}`);
  if (!Array.isArray(questions)) return [`${date}: file must contain an array of questions`];
  if (questions.length !== CONFIG.ROUNDS) say(null, `has ${questions.length} questions, needs exactly ${CONFIG.ROUNDS}`);
  const seenRounds = new Set(), seenIds = new Set();
  for (const q of questions) {
    if (!q || typeof q !== "object") { say(null, "contains something that isn't a question"); continue; }
    if (!q.id) say(q, "is missing an id");
    else if (seenIds.has(q.id)) say(q, `duplicate id ${q.id}`);
    seenIds.add(q.id);
    if (q.date !== date) say(q, `date is "${q.date}", expected "${date}"`);
    if (!Number.isInteger(q.round) || q.round < 1 || q.round > CONFIG.ROUNDS) say(q, "round must be a whole number from 1 to 20");
    else if (seenRounds.has(q.round)) say(q, "round appears more than once");
    seenRounds.add(q.round);
    if (!DIFFICULTIES.includes(q.difficulty)) say(q, `difficulty "${q.difficulty}" must be one of ${DIFFICULTIES.join(", ")}`);
    else if (Number.isInteger(q.round) && tierFor(q.round) !== q.difficulty) say(q, `difficulty "${q.difficulty}" doesn't match the round (should be "${tierFor(q.round)}")`);
    if (!q.category) say(q, "is missing a category");
    if (!q.question || String(q.question).trim().length < 8) say(q, "question text is missing or too short");
    for (const problem of checkAnswer(q)) say(q, problem);
    if (!q.explanation) say(q, "is missing a one-line explanation");
    const key = norm(q.question || "");
    if (key && recent.has(key) && recent.get(key) !== date) say(q, `repeats a question already used on ${recent.get(key)}`);
  }
  for (let r = 1; r <= CONFIG.ROUNDS; r++) if (!seenRounds.has(r)) say(null, `round ${r} is missing`);
  return errors;
}

/** Validate the practice pool: every question must be playable, with enough in each tier for a run. */
export function validatePool(questions) {
  const errors = [];
  if (!Array.isArray(questions)) return ["practice: file must contain an array of questions"];
  const ids = new Set();
  for (const q of questions) {
    const say = msg => errors.push(`practice ${q && q.id}: ${msg}`);
    if (!q || !q.id) { errors.push("practice: a question is missing its id"); continue; }
    if (ids.has(q.id)) say("duplicate id"); ids.add(q.id);
    if (!DIFFICULTIES.includes(q.difficulty)) say(`difficulty "${q.difficulty}" must be one of ${DIFFICULTIES.join(", ")}`);
    if (!q.category) say("is missing a category");
    if (!q.question || String(q.question).trim().length < 8) say("question text is missing or too short");
    if (!q.explanation) say("is missing a one-line explanation");
    for (const problem of checkAnswer(q)) say(problem);
  }
  for (const t of CONFIG.TIERS) {
    const n = questions.filter(q => q && q.difficulty === t.name).length;
    if (n < t.to - t.from + 1) errors.push(`practice: only ${n} ${t.name} questions, a run needs ${t.to - t.from + 1}`);
  }
  return errors;
}

/** Validate every day, including the rule that no question repeats within 60 days. */
export function validateAll(days) {
  const dates = Object.keys(days).sort();
  const errors = [];
  for (const date of dates) {
    const recent = new Map();
    for (const other of dates) {
      if (other >= date || other < addDays(date, -60)) continue;
      for (const q of days[other] || []) recent.set(norm(q.question || ""), other);
    }
    errors.push(...validateDay(date, days[date], recent));
  }
  return errors;
}

/**
 * Pick a full 20-question run from a pool: five per difficulty tier, seeded, renumbered in round order.
 * Same seed and pool, same run.
 */
export function pickRun(pool, seed, date) {
  const out = [];
  for (const tier of CONFIG.TIERS) {
    const candidates = pool.filter(q => q.difficulty === tier.name).sort((a, b) => String(a.id).localeCompare(String(b.id)));
    // Within a tier, easiest first when the questions carry a rating, so a run still climbs.
    const picked = seededShuffle(candidates, `${seed}|${tier.name}`).slice(0, tier.to - tier.from + 1)
      .sort((a, b) => (b.ease ?? 0) - (a.ease ?? 0));
    picked.forEach((q, i) => out.push(Object.assign({}, q, { round: tier.from + i, date })));
  }
  if (out.length !== CONFIG.ROUNDS) throw new Error(`Question pool too small to build a run for ${date}`);
  return out;
}

/**
 * Today's 20 questions in round order. If the date has its own file, use it. Otherwise build a
 * stand-in from questions that are already public (earlier days and the practice set), seeded by
 * the date, so the game never breaks on a missing day, every player still gets the same questions,
 * and a future day's questions can't leak early.
 */
export function questionsForDate(date, days, practice = []) {
  if (days[date] && days[date].length === CONFIG.ROUNDS) {
    return days[date].slice().sort((a, b) => a.round - b.round);
  }
  const pool = Object.keys(days).filter(d => d < date).flatMap(d => days[d]).concat(practice);
  return pickRun(pool, date, date).map(q => Object.assign(q, { fallback: true }));
}

/**
 * Questions practice runs may use: only ones from days that have already been played (every day
 * before `today`). The separate practice set is only a fallback, for the first days after launch
 * when there aren't yet enough finished days to fill a run in every tier.
 */
export function publicPool(today, days, practice = []) {
  const past = Object.keys(days).filter(d => d < today).flatMap(d => days[d]);
  const enough = CONFIG.TIERS.every(t => past.filter(q => q.difficulty === t.name).length >= t.to - t.from + 1);
  return enough ? past : practice.concat(past);
}
