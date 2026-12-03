// Daily questions: validation and the "which 20 questions today" rule. Pure functions, no file access.
import { CONFIG, tierFor } from "./config.js";
import { seededShuffle } from "./rng.js";
import { addDays } from "./date.js";

const DIFFICULTIES = CONFIG.TIERS.map(t => t.name);
const norm = s => String(s).toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();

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
    if (!Array.isArray(q.options) || q.options.length !== 4) say(q, "needs exactly 4 options");
    else {
      if (q.options.some(o => !String(o || "").trim())) say(q, "has an empty option");
      if (new Set(q.options.map(norm)).size !== 4) say(q, "has duplicate options");
    }
    if (!Number.isInteger(q.answerIndex) || q.answerIndex < 0 || q.answerIndex > 3) say(q, "answerIndex must be 0, 1, 2 or 3");
    if (!q.explanation) say(q, "is missing a one-line explanation");
    const key = norm(q.question || "");
    if (key && recent.has(key) && recent.get(key) !== date) say(q, `repeats a question already used on ${recent.get(key)}`);
  }
  for (let r = 1; r <= CONFIG.ROUNDS; r++) if (!seenRounds.has(r)) say(null, `round ${r} is missing`);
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
    const picked = seededShuffle(candidates, `${seed}|${tier.name}`).slice(0, tier.to - tier.from + 1);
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

/** Questions anyone may see with their answers: the practice set plus every day before `today`. */
export function publicPool(today, days, practice = []) {
  return practice.concat(Object.keys(days).filter(d => d < today).flatMap(d => days[d]));
}
