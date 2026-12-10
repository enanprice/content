#!/usr/bin/env node
// Deals the question bank (data/bank.json, from `npm run build-bank`) into daily files.
//
//   npm run schedule-bank -- [first day] [number of days]   (defaults: the day after the last day file, as many as the bank fills)
//
// 1. Tiers. Every day needs five easy, five medium, five hard and five brutal questions. Every
//    question is ranked by its ease rating (data/bank/ease.json: the percentage of players expected to
//    type a right answer within the clock, the average of three independent AI raters each picturing
//    a UK teenager at school who isn't a quiz fan, aged 14, 16 and 17; the raw ratings are in
//    ease-raters.json, and the earlier ratings for 18-35-year-olds in ease-raters-adults.json), with
//    Wikipedia readership only breaking ties, and the tiers are filled in that order. Below
//    MIN_EASE% almost nobody could: those are left out.
// 2. Bands. Each tier is sorted by familiarity and cut into five bands; every day takes one question
//    from each band, in band order. That makes rounds 1 to 20 a steady slope on every day, rather
//    than some days getting all the easy questions in a tier.
// 3. Variety. No day gets more than two questions from the same family (two "A country that
//    borders..."), more than its cap from one category, two about the same subject, or two that share
//    an answer when either has twelve or fewer (one would give the other away). And nothing comes back
//    ever: no subject twice on any two days, no two questions that mostly share answers. A theme
//    ("car maker", "prime minister") stays at least a week away from itself.
// 4. Practice. data/practice.json is a pool, not a day: the questions already in it stay (re-tiered
//    by their current rating), and up to PRACTICE_EXTRA of the questions no day used join it, spread
//    across the ratings. Practice questions never appear on a day.
//
// It writes data/questions/<date>.json and adds each question's evidence to data/research.json.
// Days that already have a file are left alone: a day that has been played is never rewritten.
import { readFileSync, writeFileSync, existsSync, readdirSync } from "node:fs";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import { CONFIG } from "../shared/config.js";
import { addDays } from "../shared/date.js";
import { seededShuffle } from "../shared/rng.js";
import { validateAll, validatePool } from "../shared/questions.js";
import { PROMPT, FAMILIAR_COUNTRIES } from "./bank/fixes.js";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");
const DATA = join(ROOT, "data");
const TIERS = CONFIG.TIERS.map(t => t.name);
const PER_TIER = 5, MAX_PER_FAMILY = 2, MIN_EASE = 8;
// How many unused questions join the practice pool on this run (PRACTICE_EXTRA=0 to only re-tier it).
const PRACTICE_EXTRA = process.env.PRACTICE_EXTRA != null ? Number(process.env.PRACTICE_EXTRA) : 150;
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
// The practice pool is public, so its questions are held back too.
const practiceFile = join(DATA, "practice.json");
const oldPractice = existsSync(practiceFile) ? JSON.parse(readFileSync(practiceFile, "utf8")) : [];
for (const q of oldPractice) used.add(norm(q.question));
// Ease ratings (% expected to answer). They replace the tiers hand-written lists were written with
// and the hand placements in fixes.js: one scale for every question beats three that don't agree.
const EASE = JSON.parse(readFileSync(join(DATA, "bank", "ease.json"), "utf8"));
const all = JSON.parse(readFileSync(join(DATA, "bank.json"), "utf8"))
  .map(({ tier, ...q }) => ({ ...q, ...(PROMPT[q.id] ? { question: PROMPT[q.id] } : {}) }));
const unrated = all.filter(q => !(q.id in EASE)).map(q => q.id);
if (unrated.length) { console.error(`No ease rating for ${unrated.length} questions (add them to data/bank/ease.json): ${unrated.slice(0, 10).join(", ")}`); process.exit(1); }
const bank = all.filter(q => !used.has(norm(q.question)) && EASE[q.id] >= MIN_EASE);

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
  // The rank: the ease rating, with readership worth at most 0.3 points either way to order equal ratings.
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

const eligible = [...chosen];

// ---------- which questions repeat each other ----------
// Two questions on one day mustn't share an answer when either has only a handful: "A book in The
// Chronicles of Narnia" in round 7 hands you round 12's "A book by C. S. Lewis".
const forms = new Map();
const formsOf = q => {
  if (!forms.has(q.id)) forms.set(q.id, new Set(q.answers.flatMap(a => [a].flat()).map(norm)));
  return forms.get(q.id);
};
const givesAway = (a, b) => {
  if (Math.min(a.answers.length, b.answers.length) > 12) return false;
  const fb = formsOf(b);
  for (const f of formsOf(a)) if (fb.has(f)) return true;
  return false;
};
// Nor does a subject ever come back, on any day: an Oasis album one day and an Oasis member another,
// the Bennet sisters then a Jane Austen book, Labour prime ministers after UK prime ministers.
const canons = new Map();
const canon = q => { if (!canons.has(q.id)) canons.set(q.id, q.answers.map(a => [a].flat().map(norm))); return canons.get(q.id); };
const answerIn = (a, b) => {
  const qa = " " + norm(a.question) + " ";
  for (const f of formsOf(b)) if (f.length >= 10 && f.includes(" ") && qa.includes(" " + f + " ")) return true;
  return false;
};
// Country names, to tell list questions apart: two lists of countries share members all the time
// without being the same question.
const COUNTRIES = new Set();
const isTopic = q => /^an? (country|nation)\b/i.test(q.question);
const loadCountries = qs => { for (const q of qs) if (isTopic(q)) for (const fs of canon(q)) COUNTRIES.add(fs[0]); };
const mostlyCountries = q => canon(q).filter(fs => COUNTRIES.has(fs[0])).length >= q.answers.length / 2;
const repeats = (a, b) => {
  const sa = subject(a);
  if ((sa === subject(b) && !/^(\d{4}s?|\d+(st|nd|rd|th) century)$/.test(sa)) || norm(a.question) === norm(b.question)) return true;
  // One question's answers (nearly) all answer the other: Labour PMs inside UK PMs, Charles's children
  // inside the Queen's grandchildren.
  const [small, big] = a.answers.length <= b.answers.length ? [a, b] : [b, a];
  if (small.answers.length >= 2 && !mostlyCountries(small)) {
    const forms = formsOf(big);
    const hits = canon(small).filter(fs => fs.some(f => forms.has(f))).length;
    if (hits / small.answers.length >= 0.8) return true;
  }
  return answerIn(a, b) || answerIn(b, a);
};
const subject = q => norm((q.question.match(/(?:by|of|borders|starring|in|through|where) (.+)$/) || [])[1] || q.id).replace(/^the /, "");
// Every day already on file (all before `first`, since later ones are left alone and so held back).
const before = dayFiles.filter(f => f.slice(0, 10) < first).flatMap(f => JSON.parse(readFileSync(join(DATA, "questions", f), "utf8")));
loadCountries([...before, ...bank]);

// Themes, as opposed to formats: two-word phrases that a few questions share ("car maker", "prime
// minister", "chemical element"). Phrases in more than THEME_MAX questions are formats ("country
// borders", "film starring") and can come back. The pool keeps at most THEME_POOL questions of a theme,
// and on the days a theme stays at least THEME_GAP days away from itself.
const THEME_MAX = 12, THEME_GAP = 7, THEME_POOL = 1;
const STOP = new Set("a an the of in on for to by with that which who whose as its and or from since before after between is was has have one any s".split(" "));
const pairsOf = q => {
  const w = norm(q.question).split(" ").filter(x => !STOP.has(x) && !/^\d+s?$/.test(x));
  return new Set(w.slice(1).map((x, i) => `${w[i]} ${x}`));
};
const themeCount = new Map();
for (const q of [...before, ...bank]) for (const p of pairsOf(q)) themeCount.set(p, (themeCount.get(p) || 0) + 1);
const themesOf = q => [...pairsOf(q)].filter(p => themeCount.get(p) <= THEME_MAX);
const sameTheme = (a, b) => { const ta = themesOf(a); return themesOf(b).some(p => ta.includes(p)); };
const beforeByDay = dayFiles.filter(f => f.slice(0, 10) < first).map(f => [f.slice(0, 10), JSON.parse(readFileSync(join(DATA, "questions", f), "utf8"))]);
const themeNear = (d, q) => plan.some((p, e) => Math.abs(e - d) <= THEME_GAP && p.some(x => sameTheme(x, q))) ||
  beforeByDay.some(([date, qs]) => d + 1 + Math.round((Date.parse(first) - Date.parse(date)) / 864e5) - 1 <= THEME_GAP && qs.some(x => sameTheme(x, q)));
// ---------- no repeats, ever ----------
// One question per subject across every day: drop anything that repeats a day already on file, then keep
// one of each group of questions that repeat each other (picked by a seeded shuffle, so no tier is favoured).
{
  const kept = [];
  const themes = new Map();
  for (const q of before) for (const t of themesOf(q)) themes.set(t, (themes.get(t) || 0) + 1);
  for (const q of seededShuffle(chosen, `${first}|unique`)) {
    if (before.some(x => repeats(x, q)) || kept.some(x => repeats(x, q))) continue;
    const ts = themesOf(q);
    if (ts.some(t => (themes.get(t) || 0) >= THEME_POOL)) continue;
    for (const t of ts) themes.set(t, (themes.get(t) || 0) + 1);
    kept.push(q);
  }
  console.log(`No repeats: ${chosen.length - kept.length} questions dropped for repeating a subject or crowding a theme, ${kept.length} left.`);
  chosen = kept;
}

// ---------- how many days the bank can fill ----------
// A family can't put more than MAX_PER_FAMILY questions on a day, nor a category more than its cap,
// so trim each to what the days can take (keeping a spread from best to least known), then recount.
let days = Infinity;
for (let i = 0; i < 20; i++) {
  days = Math.min(Number(process.argv[3]) || Infinity, Math.floor(chosen.length / (TIERS.length * PER_TIER)));
  const d = Math.max(days, 1);
  let trimmed = [];
  for (const fam of byFamily.keys()) {
    const mine = chosen.filter(q => q.family === fam);
    trimmed.push(...(fam === "hand" ? mine : spread(mine, MAX_PER_FAMILY * d + 5)));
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
const need = days * PER_TIER;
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

// ---------- deal the days ----------
const plan = Array.from({ length: days }, () => []);
const near = d => [...before, ...plan.flatMap((p, e) => e === d ? [] : p)];
let relaxed = 0;
const repeated = [];
for (const t of TIERS) {
  const qs = tiers[t].slice(0, days * PER_TIER);
  for (let b = 0; b < PER_TIER; b++) {
    const band = seededShuffle(qs.slice(b * days, (b + 1) * days), `${first}|${t}|${b}`);
    for (const d of seededShuffle([...Array(days).keys()], `${first}|${t}|${b}|days`)) {
      const day = plan[d];
      const ok = q => (q.family === "hand" || day.filter(x => x.family === q.family).length < MAX_PER_FAMILY) &&
        day.filter(x => x.category === q.category).length < MAX_PER_CATEGORY(q.category) && !day.some(x => subject(x) === subject(q) || givesAway(x, q)) &&
        !near(d).some(x => repeats(x, q)) && !themeNear(d, q);
      let i = band.findIndex(ok);
      if (i < 0) {
        // Swap with an earlier day's pick from this band that fits here, if that day can take one we have left.
        for (let e = 0; e < plan.length && i < 0; e++) {
          const other = plan[e], k = other.length - 1;
          if (e === d || !other[k] || other[k].band !== `${t}${b}` || !ok(other[k])) continue;
          const rest = other.slice(0, -1);
          const j = band.findIndex(q => (q.family === "hand" || rest.filter(x => x.family === q.family).length < MAX_PER_FAMILY) &&
            rest.filter(x => x.category === q.category).length < MAX_PER_CATEGORY(q.category) && !rest.some(x => subject(x) === subject(q) || givesAway(x, q)) &&
            !near(e).some(x => repeats(x, q)) && !themeNear(e, q));
          if (j >= 0) { const mine = other[k]; other[k] = { ...band[j], band: `${t}${b}` }; band.splice(j, 1); band.push(mine); i = band.length - 1; }
        }
      }
      if (i < 0) {
        // Nothing fits every rule: break the mildest one. A crowded category is better than a
        // third question of one family, which is better than the same subject twice.
        const cost = q => (q.family !== "hand" && day.filter(x => x.family === q.family).length >= MAX_PER_FAMILY ? 10 : 0) +
          Math.max(0, day.filter(x => x.category === q.category).length + 1 - MAX_PER_CATEGORY(q.category)) + (day.some(x => subject(x) === subject(q)) ? 100 : 0) + (day.some(x => givesAway(x, q)) ? 30 : 0) + (near(d).some(x => repeats(x, q)) ? 1000 : 0) + (themeNear(d, q) ? 500 : 0);
        i = band.reduce((best, q, k) => cost(q) < cost(band[best]) ? k : best, 0);
        relaxed++;
        if (cost(band[i]) >= 1000) repeated.push(`${addDays(first, d)}: ${band[i].question}`);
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
  return { id, date, round, difficulty, category, question, answers, ...(reject && reject.length ? { reject } : {}), explanation, source, bankId: q.bankId,
    ...(q.ease != null ? { ease: q.ease } : {}) };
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
// ---------- practice pool ----------
// A question's tier is the hardest one whose easiest dealt question it still beats.
const floor = Object.fromEntries(TIERS.map(t => [t, Math.min(...tiers[t].slice(0, days * PER_TIER).map(q => q.familiarity))]));
const tierOf = f => TIERS.find(t => f >= floor[t]) || TIERS.at(-1);
const dealt = new Set(plan.flat().map(q => q.id));
const spare = spread(eligible.filter(q => !dealt.has(q.id)).sort((a, b) => b.familiarity - a.familiarity), PRACTICE_EXTRA);
const familiarityOf = id => { const q = all.find(x => x.id === id); return q && q.id in EASE ? EASE[q.id] : null; };
const practiceOut = [
  ...oldPractice.map(q => { const f = familiarityOf(q.bankId); return f == null ? q : { ...q, difficulty: tierOf(f), ease: f }; }),
  ...spare.map(q => {
    const full = { ...q, date: "practice", round: 0, difficulty: tierOf(q.familiarity), bankId: q.id };
    return { ...out(full), ease: q.ease };
  })
].map((q, i) => {
  const id = `practice-${String(i + 1).padStart(3, "0")}`;
  return { ...q, id, round: 0, _was: q.id };
});
// Research is keyed by question id: carry a renumbered question's record over, then drop stale ones.
const carried = Object.fromEntries(practiceOut.filter(q => research[q._was]).map(q => [q.id, research[q._was]]));
for (const k of Object.keys(research)) if (k.startsWith("practice-")) delete research[k];
for (const q of practiceOut) {
  if (carried[q.id]) research[q.id] = { ...carried[q.id], familiarity: q.ease ?? carried[q.id].familiarity };
  else note(q.id, { ...q, familiarity: q.ease });
  delete q._was;
}

// Validate before writing anything.
const existing = {};
for (const f of Object.keys(files)) existing[f.slice(-15, -5)] = files[f];
const errors = validateAll(existing);
errors.push(...validatePool(practiceOut));
if (errors.length) { console.error(errors.slice(0, 30).join("\n")); process.exit(1); }
for (const [f, qs] of Object.entries(files)) writeFileSync(f, JSON.stringify(qs, null, 2) + "\n");
writeFileSync(join(DATA, "practice.json"), JSON.stringify(practiceOut, null, 2) + "\n");
writeFileSync(researchFile, JSON.stringify(Object.fromEntries(Object.entries(research).sort()), null, 2) + "\n");

console.log(`${written} days written from ${first} (${kept} already existed and were left alone); practice pool ${practiceOut.length} (${TIERS.map(t => `${t} ${practiceOut.filter(q => q.difficulty === t).length}`).join(", ")}).`);
console.log(`Bank: ${all.length} questions, ${all.length - bank.length} held back as already used, ${chosen.length} after family caps, ${unused} left over for later.`);
for (const t of TIERS) {
  const fs = tiers[t].map(q => q.familiarity);
  console.log(`  ${t.padEnd(6)} familiarity ${Math.min(...fs).toFixed(2)}-${Math.max(...fs).toFixed(2)}, ${Math.min(handCount[t], need)} placed by hand`);
}
if (relaxed) console.log(`  ${relaxed} picks had to break a variety rule.`);
if (repeated.length) console.log(`  ${repeated.length} picks repeat an earlier subject (deal fewer days to avoid):\n    ${repeated.join("\n    ")}`);
