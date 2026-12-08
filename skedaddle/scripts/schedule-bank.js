#!/usr/bin/env node
// Deals the question bank (data/bank.json, from `npm run build-bank`) into daily files.
//
//   npm run schedule-bank -- [first day] [number of days]   (defaults: the day after the last day file, as many as the bank fills)
//
// 1. Tiers. Every day needs five easy, five medium, five hard and five brutal questions. Every
//    question is ranked by its ease rating (data/bank/ease.json: how likely a UK adult is to type a
//    right answer within the clock, 1 to 9, judged one question at a time), with Wikipedia readership
//    only breaking ties, and the tiers are filled in that order. Rated 1 means almost nobody could:
//    those are left out.
// 2. Bands. Each tier is sorted by familiarity and cut into five bands; every day takes one question
//    from each band, in band order. That makes rounds 1 to 20 a steady slope on every day, rather
//    than some days getting all the easy questions in a tier.
// 3. Variety. No day gets more than two questions from the same family (two "A country that
//    borders..."), more than eight from one category, or two about the same subject.
// 4. Practice. Twenty questions, spread across the tiers, go to data/practice.json instead and never
//    appear on a day.
//
// It writes data/questions/<date>.json and adds each question's evidence to data/research.json.
// Days that already have a file are left alone: a day that has been played is never rewritten.
import { readFileSync, writeFileSync, existsSync, readdirSync } from "node:fs";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import { CONFIG } from "../shared/config.js";
import { addDays } from "../shared/date.js";
import { seededShuffle } from "../shared/rng.js";
import { validateAll, validateDay } from "../shared/questions.js";
import { PROMPT, FAMILIAR_COUNTRIES } from "./bank/fixes.js";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");
const DATA = join(ROOT, "data");
const TIERS = CONFIG.TIERS.map(t => t.name);
const PER_TIER = 5, PRACTICE_PER_TIER = 5, MAX_PER_FAMILY = 2;
// At most this many questions a day from one category. Geography and films/music are the easiest
// lists to generate and would otherwise fill half of every day.
const CATEGORY_CAP = { geography: 4, "music & film": 4, books: 1, "art & design": 1 };
const MAX_PER_CATEGORY = c => CATEGORY_CAP[c] ?? 4;
// Films, music, books and art only about names most people would recognise: at least this many
// English Wikipedia readers a month (Hemingway 188,000; Cézanne 24,000, left out).
const ARTS = new Set(["director", "actor", "studio", "album", "band", "opera", "author", "painter", "architect"]);
const FAME_FLOOR = 100000;

// How many of a generated family the bank may use, where one family would otherwise crowd the days
// (there are 136 countries with two or more neighbours). The kept ones are spread across the
// familiarity range so the family still has easy and hard ones.
const CAPS = { borders: 90 };
// Oscar decades: only since 1990, and only the best known (earlier ones are a roll call of names
// few remember).
const TOP = { oscar: 14 };

// By default, start the day after the last day that has a file, so a rerun after adding questions
// carries on where the schedule ends.
const dayFiles = readdirSync(join(DATA, "questions")).filter(f => /^\d{4}-\d\d-\d\d\.json$/.test(f)).sort();
const after = dayFiles.length ? addDays(dayFiles.at(-1).slice(0, 10), 1) : "2026-12-07";
const first = process.argv[2] || (after > "2026-12-07" ? after : "2026-12-07");
// Questions already on a day file are held back: the bank's hand-written lists include ones that ran
// before the bank existed, and nobody should meet the same prompt twice within a few weeks.
const norm = s => String(s).toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();
const used = new Set(dayFiles
  .flatMap(f => JSON.parse(readFileSync(join(DATA, "questions", f), "utf8")).map(q => norm(q.question))));
// The practice set is public, so its questions are held back too, and a practice set that already
// comes from the bank is kept rather than reshuffled.
const practiceFile = join(DATA, "practice.json");
const oldPractice = existsSync(practiceFile) ? JSON.parse(readFileSync(practiceFile, "utf8")) : [];
const keepPractice = oldPractice.length > 0 && oldPractice.every(q => q.bankId);
for (const q of oldPractice) used.add(norm(q.question));
// Ease ratings (1-9). The ratings replace the tiers hand-written lists were written with and the
// hand placements in fixes.js: one scale for every question beats three that don't agree.
const EASE = JSON.parse(readFileSync(join(DATA, "bank", "ease.json"), "utf8"));
const all = JSON.parse(readFileSync(join(DATA, "bank.json"), "utf8"))
  .map(({ tier, ...q }) => ({ ...q, ...(PROMPT[q.id] ? { question: PROMPT[q.id] } : {}) }));
const unrated = all.filter(q => !(q.id in EASE)).map(q => q.id);
if (unrated.length) { console.error(`No ease rating for ${unrated.length} questions (add them to data/bank/ease.json): ${unrated.slice(0, 10).join(", ")}`); process.exit(1); }
const bank = all.filter(q => !used.has(norm(q.question)) && EASE[q.id] > 1);

// ---------- rank: how well known is each question? ----------
// The bank's raw score adds the answers' reach (Wikipedia language editions), but every country is
// in every language, so country answers max it out and "A country that borders Mauritania" would
// outrank "An album by Pink Floyd". Ranking uses the subject's readership instead, plus where the
// answers sit within their own family (0 to 1: Pink Floyd's albums are better known than Sade's),
// minus an allowance for subjects people read as reference rather than because they know them.
const REFERENCE = { borders: 0.5, language: 0.5, river: 0.3, "us-border": 0.4, "us-letter": 0.3, continent: 0.2, "continent-capital": 0.2 };
const families = new Map();
for (const q of bank) { if (!families.has(q.family)) families.set(q.family, []); families.get(q.family).push(q.answerFame); }
for (const xs of families.values()) xs.sort((a, b) => a - b);
const within = q => { const xs = families.get(q.family); return xs.length < 2 ? 0.5 : xs.indexOf(q.answerFame) / (xs.length - 1); };
// Letter questions ("A country whose name begins with Z") have no subject of their own (their topic
// is a list article), so they rank by how many answers there are to think of.
const LETTERS = ["country-letter", "capital-letter", "us-letter"];
// For a person's or group's works, you need to know the subject AND be able to name something they
// made: plenty of people know Hemingway who couldn't name a book. So the subject's readership is
// averaged with that of its best-known answer (both log10), and the weaker of the two counts double.
const lg = v => Math.log10(Math.max(1, v || 1));
const subjectScore = q => {
  if (q.bestAnswerViews == null) return lg(q.topicViews);
  const a = lg(q.topicViews), b = lg(q.bestAnswerViews);
  return (a + b + Math.min(a, b)) / 3;
};
// Some prompt shapes are harder than the fame of their subjects suggests: plenty of people know a
// famous author or director without being able to name a book or film, and an Oscar decade asks you
// to place winners in time. Actors' films are the easiest answers to reach. Judgement, not measurement.
const RECALL = { actor: -0.2, album: 0.15, director: 0.4, author: 0.35, oscar: 1.0, nobel: 0.7, painter: 0.4, architect: 0.5, opera: 0.5 };
for (const q of bank) {
  q.readership = Math.round((LETTERS.includes(q.family) ? 5.4 + 0.3 * Math.log2(q.answers.length)
    : subjectScore(q) + within(q) - (REFERENCE[q.family] || 0) - (RECALL[q.family] || 0)) * 100) / 100;
  // The rank: the ease rating, with readership worth at most 0.3 either way to order equal ratings.
  q.ease = EASE[q.id];
  q.familiarity = Math.round((q.ease + Math.max(-0.3, Math.min(0.3, (q.readership - 5.3) / 5))) * 100) / 100;
}

// ---------- choose the questions ----------
function spread(xs, n) {
  // n items evenly spaced through xs (sorted best known first), so a cap keeps hard ones too.
  if (xs.length <= n) return xs;
  return Array.from({ length: n }, (_, i) => xs[Math.round(i * (xs.length - 1) / (n - 1 || 1))]);
}
const byFamily = new Map();
for (const q of bank) { if (!byFamily.has(q.family)) byFamily.set(q.family, []); byFamily.get(q.family).push(q); }
let chosen = [];
for (let [fam, qs] of byFamily) {
  qs.sort((a, b) => b.familiarity - a.familiarity);
  if (ARTS.has(fam)) qs = qs.filter(q => (q.topicViews || 0) >= FAME_FLOOR);
  if (fam === "borders") qs = qs.filter(q => FAMILIAR_COUNTRIES.has(q.question.replace(/^A country that borders /, "")));
  if (fam === "oscar") qs = qs.filter(q => Number((q.id.match(/-(\d{4})$/) || [])[1]) >= 1990);
  chosen.push(...(fam === "hand" ? qs : TOP[fam] ? qs.slice(0, TOP[fam]) : spread(qs, CAPS[fam] ?? qs.length)));
}

// ---------- how many days the bank can fill ----------
// A family can't put more than MAX_PER_FAMILY questions on a day, nor a category more than its cap,
// so trim each to what the days can take (keeping a spread from best to least known), then recount.
const practiceNeed = keepPractice ? 0 : TIERS.length * PRACTICE_PER_TIER;
let days = Infinity;
for (let i = 0; i < 20; i++) {
  days = Math.min(Number(process.argv[3]) || Infinity, Math.floor((chosen.length - practiceNeed) / (TIERS.length * PER_TIER)));
  const d = Math.max(days, 1);
  let trimmed = [];
  for (const fam of byFamily.keys()) {
    const mine = chosen.filter(q => q.family === fam);
    trimmed.push(...(fam === "hand" ? mine : spread(mine, MAX_PER_FAMILY * d + PRACTICE_PER_TIER)));
  }
  const byCat = new Map();
  for (const q of trimmed) { if (!byCat.has(q.category)) byCat.set(q.category, []); byCat.get(q.category).push(q); }
  trimmed = [];
  for (const [c, qs] of byCat) trimmed.push(...spread(qs.sort((a, b) => b.familiarity - a.familiarity), MAX_PER_CATEGORY(c) * d + 2));
  if (trimmed.length === chosen.length) break;
  chosen = trimmed;
}

// ---------- tiers ----------
const hand = chosen.filter(q => q.tier), gen = chosen.filter(q => !q.tier).sort((a, b) => b.familiarity - a.familiarity);
const handCount = Object.fromEntries(TIERS.map(t => [t, hand.filter(q => q.tier === t).length]));
if (days < 1) { console.log(`Not enough unused questions in the bank for another day (${chosen.length}). Add some and run npm run build-bank.`); process.exit(0); }
const need = days * PER_TIER + (keepPractice ? 0 : PRACTICE_PER_TIER);
const tiers = Object.fromEntries(TIERS.map(t => [t, []]));
let at = 0;
for (const t of TIERS) {
  const quota = Math.max(0, need - Math.min(handCount[t], need));
  tiers[t].push(...gen.slice(at, at + quota).map(q => ({ ...q, difficulty: t })));
  at += quota;
}
// Hand-placed questions sit inside their tier's range: their own familiarity orders them, clamped
// to the range of the generated questions in that tier.
for (const t of TIERS) {
  const fs = tiers[t].map(q => q.familiarity), lo = Math.min(...fs), hi = Math.max(...fs);
  for (const q of hand.filter(h => h.tier === t).slice(0, need))
    tiers[t].push({ ...q, difficulty: t, measured: q.familiarity, familiarity: Math.min(hi, Math.max(lo, q.familiarity)) });
  tiers[t].sort((a, b) => b.familiarity - a.familiarity);
}
const unused = gen.length - at + hand.length - TIERS.reduce((n, t) => n + Math.min(handCount[t], need), 0);

// ---------- practice: an even spread through each tier ----------
const practice = [];
for (const t of keepPractice ? [] : TIERS) {
  const picks = spread(tiers[t], PRACTICE_PER_TIER + 2).slice(1, -1);   // not the very easiest or hardest
  while (picks.length < PRACTICE_PER_TIER) picks.push(tiers[t].find(q => !picks.includes(q)));
  for (const p of picks.slice(0, PRACTICE_PER_TIER)) { practice.push(p); tiers[t].splice(tiers[t].indexOf(p), 1); }
}

// ---------- deal the days ----------
const subject = q => norm((q.question.match(/(?:by|of|borders|starring|in|through|where) (.+)$/) || [])[1] || q.id).replace(/^the /, "");
const plan = Array.from({ length: days }, () => []);
let relaxed = 0;
for (const t of TIERS) {
  const qs = tiers[t].slice(0, days * PER_TIER);
  for (let b = 0; b < PER_TIER; b++) {
    const band = seededShuffle(qs.slice(b * days, (b + 1) * days), `${first}|${t}|${b}`);
    for (const d of seededShuffle([...Array(days).keys()], `${first}|${t}|${b}|days`)) {
      const day = plan[d];
      const ok = q => (q.family === "hand" || day.filter(x => x.family === q.family).length < MAX_PER_FAMILY) &&
        day.filter(x => x.category === q.category).length < MAX_PER_CATEGORY(q.category) && !day.some(x => subject(x) === subject(q));
      let i = band.findIndex(ok);
      if (i < 0) {
        // Swap with an earlier day's pick from this band that fits here, if that day can take one we have left.
        for (let e = 0; e < plan.length && i < 0; e++) {
          const other = plan[e], k = other.length - 1;
          if (e === d || !other[k] || other[k].band !== `${t}${b}` || !ok(other[k])) continue;
          const rest = other.slice(0, -1);
          const j = band.findIndex(q => (q.family === "hand" || rest.filter(x => x.family === q.family).length < MAX_PER_FAMILY) &&
            rest.filter(x => x.category === q.category).length < MAX_PER_CATEGORY(q.category) && !rest.some(x => subject(x) === subject(q)));
          if (j >= 0) { const mine = other[k]; other[k] = { ...band[j], band: `${t}${b}` }; band.splice(j, 1); band.push(mine); i = band.length - 1; }
        }
      }
      if (i < 0) {
        // Nothing fits every rule: break the mildest one. A crowded category is better than a
        // third question of one family, which is better than the same subject twice.
        const cost = q => (q.family !== "hand" && day.filter(x => x.family === q.family).length >= MAX_PER_FAMILY ? 10 : 0) +
          Math.max(0, day.filter(x => x.category === q.category).length + 1 - MAX_PER_CATEGORY(q.category)) + (day.some(x => subject(x) === subject(q)) ? 100 : 0);
        i = band.reduce((best, q, k) => cost(q) < cost(band[best]) ? k : best, 0);
        relaxed++;
      }
      day.push({ ...band[i], band: `${t}${b}` });
      band.splice(i, 1);
    }
  }
}

// ---------- write ----------
const researchFile = join(DATA, "research.json");
const research = existsSync(researchFile) ? JSON.parse(readFileSync(researchFile, "utf8")) : {};
// Two items with the same name (a painting and its second version) are one answer to a player.
const merge = answers => {
  const by = new Map();
  for (const a of answers) { const list = [a].flat(), k = list[0].toLowerCase();
    if (!by.has(k)) by.set(k, [...list]); else for (const x of list) if (!by.get(k).includes(x)) by.get(k).push(x); }
  return [...by.values()].map(l => l.length === 1 ? l[0] : l);
};
const out = q => {
  const { id, date, round, difficulty, category, question, reject, explanation, source } = q;
  const answers = merge(q.answers);
  return { id, date, round, difficulty, category, question, answers, ...(reject && reject.length ? { reject } : {}), explanation, source, bankId: q.bankId };
};
const note = (id, q) => research[id] = {
  source: q.source, found: true, answers: merge(q.answers).length, familiarity: q.familiarity,
  ...(q.measured != null ? { measuredFamiliarity: q.measured, placedBy: "hand" } : {}),
  monthlyViews: q.topicViews, bestAnswers: q.bestAnswers, via: q.via, bankId: q.bankId
};
let written = 0, kept = 0;
const files = {};
plan.forEach((qs, d) => {
  const date = addDays(first, d);
  const file = join(DATA, "questions", `${date}.json`);
  if (existsSync(file)) { kept++; return; }
  // Strictly easiest first: by tier, then by rank within it.
  qs.sort((a, b) => TIERS.indexOf(a.difficulty) - TIERS.indexOf(b.difficulty) || b.familiarity - a.familiarity);
  files[file] = qs.map((q, i) => {
    const id = `${date}-r${String(i + 1).padStart(2, "0")}`;
    const full = { ...q, id, date, round: i + 1, bankId: q.id };
    note(id, full);
    return out(full);
  });
  written++;
});
const practiceOut = keepPractice ? oldPractice : practice.map((q, i) => {
  const id = `practice-${String(i + 1).padStart(2, "0")}`;
  const full = { ...q, id, date: "practice", round: i + 1, bankId: q.id };
  note(id, full);
  return out(full);
});

// Validate before writing anything.
const existing = {};
for (const f of Object.keys(files)) existing[f.slice(-15, -5)] = files[f];
const errors = validateAll(existing);
if (!keepPractice) errors.push(...validateDay("practice", practiceOut));
if (errors.length) { console.error(errors.slice(0, 30).join("\n")); process.exit(1); }
for (const [f, qs] of Object.entries(files)) writeFileSync(f, JSON.stringify(qs, null, 2) + "\n");
writeFileSync(join(DATA, "practice.json"), JSON.stringify(practiceOut, null, 2) + "\n");
writeFileSync(researchFile, JSON.stringify(Object.fromEntries(Object.entries(research).sort()), null, 2) + "\n");

console.log(`${written} days written from ${first} (${kept} already existed and were left alone); practice set ${keepPractice ? "kept" : "written"}.`);
console.log(`Bank: ${all.length} questions, ${all.length - bank.length} held back as already used, ${chosen.length} after family caps, ${unused} left over for later.`);
for (const t of TIERS) {
  const fs = tiers[t].map(q => q.familiarity);
  console.log(`  ${t.padEnd(6)} familiarity ${Math.min(...fs).toFixed(2)}-${Math.max(...fs).toFixed(2)}, ${Math.min(handCount[t], need)} placed by hand`);
}
if (relaxed) console.log(`  ${relaxed} picks had to break a variety rule.`);
