#!/usr/bin/env node
// Deals the question bank (data/bank.json, from `npm run build-bank`) into daily files.
//
//   npm run schedule-bank -- [first day] [number of days]      (defaults: 2026-12-07, as many as the bank fills)
//
// 1. Tiers. Every day needs five easy, five medium, five hard and five brutal questions. Hand-written
//    lists keep the tier they were written for; the generated ones fill the rest of each tier in
//    order of familiarity, best known first. So the cut between tiers is wherever the bank's own
//    spread puts it, and the hardest days are no harder than the easiest days.
// 2. Bands. Each tier is sorted by familiarity and cut into five bands; every day takes one question
//    from each band, in band order. That makes rounds 1 to 20 a steady slope on every day, rather
//    than some days getting all the easy questions in a tier.
// 3. Variety. No day gets two questions from the same family (two "A country that borders..."),
//    more than six from one category, or two about the same subject.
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

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");
const DATA = join(ROOT, "data");
const TIERS = CONFIG.TIERS.map(t => t.name);
const PER_TIER = 5, PRACTICE_PER_TIER = 5, MAX_PER_CATEGORY = 6;

// How many of each generated family the bank may use. Without caps the bank would be a third
// "countries bordering X"; with them it stays varied. The best-known questions of each family are
// kept, spread across the familiarity range so the family still has hard ones.
const CAPS = {
  borders: 60, "country-letter": 22, "capital-letter": 14, continent: 6, "continent-capital": 6, language: 14, org: 14, river: 12,
  "us-border": 25, "us-letter": 12, director: 70, actor: 45, studio: 10, album: 60, band: 60, opera: 8, author: 50,
  painter: 25, architect: 12, moon: 4, office: 27, oscar: 45, nobel: 10
};

const first = process.argv[2] || "2026-12-07";
// Questions already on a day file are held back: the bank's hand-written lists include ones that ran
// before the bank existed, and nobody should meet the same prompt twice within a few weeks.
const norm = s => String(s).toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();
const used = new Set(readdirSync(join(DATA, "questions")).filter(f => /^\d{4}-\d\d-\d\d\.json$/.test(f))
  .flatMap(f => JSON.parse(readFileSync(join(DATA, "questions", f), "utf8")).map(q => norm(q.question))));
const all = JSON.parse(readFileSync(join(DATA, "bank.json"), "utf8"));
const bank = all.filter(q => !used.has(norm(q.question)));

// ---------- choose the questions ----------
function spread(xs, n) {
  // n items evenly spaced through xs (sorted best known first), so a cap keeps hard ones too.
  if (xs.length <= n) return xs;
  return Array.from({ length: n }, (_, i) => xs[Math.round(i * (xs.length - 1) / (n - 1 || 1))]);
}
const byFamily = new Map();
for (const q of bank) { if (!byFamily.has(q.family)) byFamily.set(q.family, []); byFamily.get(q.family).push(q); }
let chosen = [];
for (const [fam, qs] of byFamily) {
  qs.sort((a, b) => b.familiarity - a.familiarity);
  chosen.push(...(fam === "hand" ? qs : spread(qs, CAPS[fam] ?? 10)));
}

// ---------- tiers ----------
const hand = chosen.filter(q => q.tier), gen = chosen.filter(q => !q.tier).sort((a, b) => b.familiarity - a.familiarity);
const handCount = Object.fromEntries(TIERS.map(t => [t, hand.filter(q => q.tier === t).length]));
const days = Math.min(Number(process.argv[3]) || Infinity, Math.floor((chosen.length - TIERS.length * PRACTICE_PER_TIER) / (TIERS.length * PER_TIER)));
const need = days * PER_TIER + PRACTICE_PER_TIER;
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
for (const t of TIERS) {
  const picks = spread(tiers[t], PRACTICE_PER_TIER + 2).slice(1, -1);   // not the very easiest or hardest
  while (picks.length < PRACTICE_PER_TIER) picks.push(tiers[t].find(q => !picks.includes(q)));
  for (const p of picks.slice(0, PRACTICE_PER_TIER)) { practice.push(p); tiers[t].splice(tiers[t].indexOf(p), 1); }
}

// ---------- deal the days ----------
const subject = q => (q.question.match(/(?:by|of|borders|starring|in|through|where) (.+)$/) || [])[1] || q.id;
const plan = Array.from({ length: days }, () => []);
let relaxed = 0;
for (const t of TIERS) {
  const qs = tiers[t].slice(0, days * PER_TIER);
  for (let b = 0; b < PER_TIER; b++) {
    const band = seededShuffle(qs.slice(b * days, (b + 1) * days), `${first}|${t}|${b}`);
    for (const d of seededShuffle([...Array(days).keys()], `${first}|${t}|${b}|days`)) {
      const day = plan[d];
      const ok = q => (q.family === "hand" || !day.some(x => x.family === q.family)) &&
        day.filter(x => x.category === q.category).length < MAX_PER_CATEGORY && !day.some(x => subject(x) === subject(q));
      let i = band.findIndex(ok);
      if (i < 0) {
        // Swap with an earlier day's pick from this band that fits here, if that day can take one we have left.
        for (let e = 0; e < plan.length && i < 0; e++) {
          const other = plan[e], k = other.length - 1;
          if (e === d || !other[k] || other[k].band !== `${t}${b}` || !ok(other[k])) continue;
          const rest = other.slice(0, -1);
          const j = band.findIndex(q => (q.family === "hand" || !rest.some(x => x.family === q.family)) &&
            rest.filter(x => x.category === q.category).length < MAX_PER_CATEGORY && !rest.some(x => subject(x) === subject(q)));
          if (j >= 0) { const mine = other[k]; other[k] = { ...band[j], band: `${t}${b}` }; band.splice(j, 1); band.push(mine); i = band.length - 1; }
        }
      }
      if (i < 0) { i = 0; relaxed++; }
      day.push({ ...band[i], band: `${t}${b}` });
      band.splice(i, 1);
    }
  }
}

// ---------- write ----------
const researchFile = join(DATA, "research.json");
const research = existsSync(researchFile) ? JSON.parse(readFileSync(researchFile, "utf8")) : {};
const out = q => {
  const { id, date, round, difficulty, category, question, answers, reject, explanation, source } = q;
  return { id, date, round, difficulty, category, question, answers, ...(reject && reject.length ? { reject } : {}), explanation, source, bankId: q.bankId };
};
const note = (id, q) => research[id] = {
  source: q.source, found: true, answers: q.answers.length, familiarity: q.familiarity,
  ...(q.measured != null ? { measuredFamiliarity: q.measured, placedBy: "hand" } : {}),
  monthlyViews: q.topicViews, bestAnswers: q.bestAnswers, via: q.via, bankId: q.bankId
};
let written = 0, kept = 0;
const files = {};
plan.forEach((qs, d) => {
  const date = addDays(first, d);
  const file = join(DATA, "questions", `${date}.json`);
  if (existsSync(file)) { kept++; return; }
  qs.sort((a, b) => TIERS.indexOf(a.difficulty) - TIERS.indexOf(b.difficulty) || a.band.localeCompare(b.band));
  files[file] = qs.map((q, i) => {
    const id = `${date}-r${String(i + 1).padStart(2, "0")}`;
    const full = { ...q, id, date, round: i + 1, bankId: q.id };
    note(id, full);
    return out(full);
  });
  written++;
});
const practiceOut = practice.map((q, i) => {
  const id = `practice-${String(i + 1).padStart(2, "0")}`;
  const full = { ...q, id, date: "practice", round: i + 1, bankId: q.id };
  note(id, full);
  return out(full);
});

// Validate before writing anything.
const existing = {};
for (const f of Object.keys(files)) existing[f.slice(-15, -5)] = files[f];
const errors = validateAll(existing);
errors.push(...validateDay("practice", practiceOut));
if (errors.length) { console.error(errors.slice(0, 30).join("\n")); process.exit(1); }
for (const [f, qs] of Object.entries(files)) writeFileSync(f, JSON.stringify(qs, null, 2) + "\n");
writeFileSync(join(DATA, "practice.json"), JSON.stringify(practiceOut, null, 2) + "\n");
writeFileSync(researchFile, JSON.stringify(Object.fromEntries(Object.entries(research).sort()), null, 2) + "\n");

console.log(`${written} days written from ${first} (${kept} already existed and were left alone), 20 practice questions.`);
console.log(`Bank: ${all.length} questions, ${all.length - bank.length} held back as already used, ${chosen.length} after family caps, ${unused} left over for later.`);
for (const t of TIERS) {
  const fs = tiers[t].map(q => q.familiarity);
  console.log(`  ${t.padEnd(6)} familiarity ${Math.min(...fs).toFixed(2)}-${Math.max(...fs).toFixed(2)}, ${Math.min(handCount[t], need)} hand-written`);
}
if (relaxed) console.log(`  ${relaxed} picks had to break a variety rule.`);
