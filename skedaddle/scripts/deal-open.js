#!/usr/bin/env node
// Deals the open question bank (data/bank/open/*.json) into day files.
//
//   node scripts/deal-open.js <first day> [days]      e.g. node scripts/deal-open.js 2026-12-14
//
// The open bank is broad "type any one" prompts ("A brand of headphones", "A kind of monkey")
// researched in 2026-12 (research_notes/Open trivia question bank/). Each question carries:
//   knowable  - how many right answers a typical UK 15-year-old could come up with
//   topShare  - the share of right answers that would be the single most common one
//   ease      - the researcher's estimate of the % who type one right answer in time
// and data/bank/open-raters.json holds three independent ratings of the same thing
// (UK pupils aged 14, 16 and 17, not quiz fans). A question's ease is the mean of all four.
//
// How a day is built, so that every day climbs steadily and 20/20 measures skill:
//   1. Filters. Every question needs at least 3 knowable answers and no single answer taking
//      more than 70% of right answers (no one-fact lotteries). Rounds 1-10 need 6+ knowable answers.
//      Nothing that repeats a question already played (same prompt, or most answers shared).
//   2. Strata. The usable questions are sorted by ease and cut into 20 equal strata, one per round.
//      Each day takes exactly one question from each stratum, so round 1 is always among the easiest
//      and round 20 among the hardest, and every day has the same slope.
//   3. Variety. A day has at most 3 questions from one research area and never two in a row from
//      the same one, and two questions on a day may not share an answer (one would give the other away).
//
// Days on or before today (London) are never touched. Later day files from <first day> are replaced.
import { readFileSync, writeFileSync, readdirSync, existsSync, unlinkSync } from "node:fs";
import { join, dirname, basename } from "node:path";
import { fileURLToPath } from "node:url";
import { checkAnswer } from "../shared/questions.js";
import { normalize } from "../shared/match.js";
import { tierFor, CONFIG } from "../shared/config.js";
import { londonDate, addDays } from "../shared/date.js";
import { seededShuffle } from "../shared/rng.js";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");
const BANK = join(ROOT, "data", "bank", "open");
const RATERS = join(ROOT, "data", "bank", "open-raters.json");
const DAYS_DIR = join(ROOT, "data", "questions");
// Questions whose answers come from a set so small (letters, the numbers to 20, the 7 colours of the
// rainbow, the 12 star signs) that free wrong guesses can brute-force them: they test typing speed, not knowledge.
const GUESSABLE = new Set([
  "A capital letter that looks the same upside down", "A letter that's in no month's name",
  "A number from 1 to 20 with a V in its English name", "A number whose English name has three letters",
  "A planet whose name ends in S", "A colour of the rainbow with six letters",
  "A star sign with a five-letter name", "A Chinese zodiac animal with a three-letter name",
  // Not guessable, but dropped: England is banning energy drink sales to under-16s.
  "A brand of energy drink"
].map(s => s.toLowerCase()));

const first = process.argv[2];
if (!/^\d{4}-\d{2}-\d{2}$/.test(first || "")) { console.error("usage: node scripts/deal-open.js <first day YYYY-MM-DD> [days]"); process.exit(1); }
const today = londonDate(Date.now());
if (first <= today) { console.error(`${first} is today or earlier: played days are never rewritten.`); process.exit(1); }

const slug = s => normalize(s).replace(/ /g, "-").slice(0, 60);
const names = a => (Array.isArray(a) ? a : [a]);
const answerKeys = q => new Set(q.answers.flatMap(names).map(normalize));
function overlap(a, b) {
  let n = 0;
  for (const k of a) if (b.has(k)) n++;
  return n / Math.max(1, Math.min(a.size, b.size));
}

// ---------- load ----------
const raters = existsSync(RATERS) ? JSON.parse(readFileSync(RATERS, "utf8")) : {};
const bank = [];
for (const f of readdirSync(BANK).filter(f => f.endsWith(".json")).sort()) {
  const area = basename(f, ".json");
  for (const raw of JSON.parse(readFileSync(join(BANK, f), "utf8"))) {
    const id = "open-" + slug(raw.prompt);
    const scores = [raw.ease, ...Object.values(raters).map(r => r[id])].filter(v => typeof v === "number");
    bank.push({
      id, area,
      question: raw.prompt.trim(),
      category: raw.category || area,
      answers: raw.answers,
      reject: (raw.reject || []).filter(r => typeof r === "string" && r.trim()),
      explanation: raw.explanation,
      source: (raw.sources || [])[0] || "",
      knowable: raw.knowable | 0,
      topShare: typeof raw.topShare === "number" ? raw.topShare : 0.5,
      ease: scores.reduce((s, v) => s + v, 0) / scores.length,
      auditDrop: typeof raw.drop === "string" ? raw.drop : null,
      ratings: scores.length
    });
  }
}

// ---------- repair and filter ----------
const dropped = [];
const drop = (q, why) => dropped.push(`${q.area}: "${q.question}" - ${why}`);
function repair(q) {
  // A near miss the judge would accept, or one that makes a listed answer fail, comes out of `reject`.
  for (let i = 0; i < 5; i++) {
    const problems = checkAnswer(q);
    if (!problems.length) return true;
    const before = q.reject.length;
    q.reject = q.reject.filter(r => !problems.some(p => p.includes(`"${r}"`)));
    if (q.reject.length === before) {
      // A right answer still fails: it's too close to another right answer's reject. Drop all rejects.
      if (!q.reject.length) return false;
      q.reject = [];
    }
  }
  return !checkAnswer(q).length;
}

const past = [];
for (const f of readdirSync(DAYS_DIR).filter(f => f.endsWith(".json"))) {
  const date = f.slice(0, 10);
  if (date >= first && date > today) continue;   // every day before the first dealt one counts as played
  for (const q of JSON.parse(readFileSync(join(DAYS_DIR, f), "utf8"))) past.push({ key: normalize(q.question), answers: answerKeys(q), date });
}

const seenIds = new Set();
let usable = [];
for (const q of bank) {
  if (seenIds.has(q.id)) { drop(q, "duplicate prompt"); continue; }
  seenIds.add(q.id);
  if (q.auditDrop) { drop(q, "answer audit: " + q.auditDrop); continue; }
  if (GUESSABLE.has(q.question.toLowerCase())) { drop(q, "small enough to brute-force with free guesses"); continue; }
  if (!q.explanation) { drop(q, "no explanation"); continue; }
  if (!Array.isArray(q.answers) || q.answers.length < 3) { drop(q, "fewer than 3 answers"); continue; }
  if (q.knowable < 3) { drop(q, `only ${q.knowable} knowable answers`); continue; }
  if (q.topShare > 0.7) { drop(q, `one answer dominates (${q.topShare})`); continue; }
  if (q.ease < 6) { drop(q, `too hard for anyone (ease ${q.ease.toFixed(0)})`); continue; }
  if (!repair(q)) { drop(q, "answer list fails the judge: " + checkAnswer(q)[0]); continue; }
  q.keys = answerKeys(q);
  const clash = past.find(p => p.key === normalize(q.question) || overlap(p.answers, q.keys) >= 0.5);
  if (clash) { drop(q, `repeats a question played on ${clash.date}`); continue; }
  usable.push(q);
}
// Within the new bank, near-duplicates keep the better one (more answers people know, less lottery).
usable.sort((a, b) => (b.knowable - b.topShare * 10) - (a.knowable - a.topShare * 10));
const kept = [];
for (const q of usable) {
  const twin = kept.find(k => overlap(k.keys, q.keys) >= 0.5);
  if (twin) drop(q, `overlaps "${twin.question}"`); else kept.push(q);
}
usable = kept;

// ---------- strata ----------
// Rounds 1-10 can only use questions with 6+ knowable answers, so those limit the days too.
// Keep a margin (10%) so the variety rules have room to work.
const maxDays = Math.floor(Math.min(usable.length / CONFIG.ROUNDS, usable.filter(q => q.knowable >= 6).length / 10) * 0.9);
const nDays = Math.min(Number(process.argv[3]) || maxDays, maxDays);
usable.sort((a, b) => b.ease - a.ease);
// Rounds 1-10 need several knowable answers; questions that can't sit there move later.
const early = usable.filter(q => q.knowable >= 6);
const strata = Array.from({ length: CONFIG.ROUNDS }, () => []);
const taken = new Set();
// Each round aims at its own point on the whole bank's difficulty curve: round 1 at the easiest 2.5%,
// round 20 at the hardest 2.5%. (Taking the easiest remaining questions instead would leave the hard
// half of the bank unplayed and make round 20 only middling.) Each deal uses the bank evenly across
// the curve, so what's left over keeps the same shape for the next deal.
const targetFor = r => usable[Math.min(usable.length - 1, Math.floor(usable.length * (r + 0.5) / CONFIG.ROUNDS))].ease;
for (let r = 0; r < CONFIG.ROUNDS; r++) {
  const target = targetFor(r);
  const pool = (r < 10 ? early : usable).filter(q => !taken.has(q.id))
    .sort((a, b) => Math.abs(a.ease - target) - Math.abs(b.ease - target));
  for (const q of pool.slice(0, nDays)) { strata[r].push(q); taken.add(q.id); }
}

// ---------- assign to days ----------
// At most this many from one research area per day: 3 normally, more only if there are too few areas to fill 20.
const MAX_PER_AREA = Math.max(3, Math.ceil(CONFIG.ROUNDS / new Set(usable.map(q => q.area)).size) + 1);
const days = Array.from({ length: nDays }, (_, i) => ({ date: addDays(first, i), qs: [] }));
const spare = [];
let capSlack = 0;   // raised only if a day can't be filled otherwise
const fits = (day, q, r) => {
  if (day.qs.filter(x => x.area === q.area).length >= MAX_PER_AREA + capSlack) return false;
  const prev = day.qs[r - 1];
  if (prev && prev.area === q.area) return false;
  // A shared answer only gives the game away when one of the two lists is short.
  for (const x of day.qs) {
    if (!x || (q.keys.size > 12 && x.keys.size > 12)) continue;
    for (const k of q.keys) if (x.keys.has(k)) return false;
  }
  return true;
};
for (let r = 0; r < CONFIG.ROUNDS; r++) {
  const order = seededShuffle(strata[r].slice(), "open-" + first + "-" + r);
  const open = days.filter(d => d.qs.length === r);
  for (const q of order) {
    // The day where this question fits and its area is least used.
    const candidates = open.filter(d => d.qs.length === r && fits(d, q, r));
    if (!candidates.length) { spare.push(q); continue; }
    candidates.sort((a, b) => a.qs.filter(x => x.area === q.area).length - b.qs.filter(x => x.area === q.area).length);
    candidates[0].qs.push(q);
  }
  // Any day still missing this round borrows the closest-ease spare that fits.
  for (const d of days.filter(d => d.qs.length === r)) {
    // Nearest in ease to this round's stratum; the final sort by ease keeps the day climbing.
    const target = targetFor(r);
    const below = Math.min(...d.qs.map(x => x.ease), 101);
    let pool = [];
    for (capSlack = 0; capSlack <= 2 && !pool.length; capSlack++) {
      pool = spare.concat(usable.filter(q => !taken.has(q.id)))
        .filter(q => q.ease < below && (r >= 10 || q.knowable >= 6) && fits(d, q, r))
        .sort((a, b) => Math.abs(a.ease - target) - Math.abs(b.ease - target));
    }
    capSlack = 0;
    if (!pool.length) throw new Error(`${d.date} round ${r + 1}: nothing fits (${spare.length} spare). Deal fewer days.`);
    const q = pool[0];
    d.qs.push(q); taken.add(q.id);
    const i = spare.indexOf(q); if (i >= 0) spare.splice(i, 1);
  }
}

// ---------- write ----------
for (const f of readdirSync(DAYS_DIR).filter(f => f.endsWith(".json"))) {
  const date = f.slice(0, 10);
  if (date >= first && date > today) unlinkSync(join(DAYS_DIR, f));
}
for (const d of days) {
  // Strata keep the slope; within a day, order strictly by ease as a final guarantee.
  const qs = d.qs.slice().sort((a, b) => b.ease - a.ease);
  const out = qs.map((q, i) => ({
    id: `${d.date}-r${String(i + 1).padStart(2, "0")}`,
    date: d.date, round: i + 1, difficulty: tierFor(i + 1), category: q.category,
    question: q.question, answers: q.answers, ...(q.reject.length ? { reject: q.reject } : {}),
    explanation: q.explanation, source: q.source, bankId: q.id, ease: Math.round(q.ease * 10) / 10
  }));
  writeFileSync(join(DAYS_DIR, d.date + ".json"), JSON.stringify(out, null, 2) + "\n");
}
const unused = usable.filter(q => !days.some(d => d.qs.includes(q)));
writeFileSync(join(ROOT, "data", "bank", "open-unused.json"), JSON.stringify(unused.map(q => ({ id: q.id, question: q.question, area: q.area, ease: Math.round(q.ease) })), null, 2) + "\n");
console.log(`Bank ${bank.length}, usable ${usable.length}, dropped ${dropped.length}. Dealt ${days.length} days: ${days[0].date} to ${days.at(-1).date}. ${unused.length} left over.`);
const curve = Array.from({ length: CONFIG.ROUNDS }, (_, r) => days.map(d => d.qs.slice().sort((a, b) => b.ease - a.ease)[r].ease));
console.log("Ease by round (min-max across days): " + curve.map((c, r) => `${r + 1}:${Math.round(Math.min(...c))}-${Math.round(Math.max(...c))}`).join(" "));
if (dropped.length) console.log("Dropped:\n  " + dropped.join("\n  "));
