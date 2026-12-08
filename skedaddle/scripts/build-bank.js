#!/usr/bin/env node
// Builds the question bank: data/bank.json, about a thousand "name any one" questions.
//
//   npm run build-bank        (needs the network the first time; everything is cached in .cache/bank/)
//
// Two sources:
//   1. Families generated from Wikidata (scripts/bank/families.js): countries bordering X, films by a
//      director, members of a band, Oscar winners by decade, leaders, moons... The answers are the
//      query results, so a list is as complete as Wikidata, with hand corrections in fixes.js.
//   2. Hand-written lists (data/bank/hand.js), each checked against a Wikipedia article that must
//      contain every answer.
//
// For every question it then:
//   - scores familiarity: log10(monthly pageviews of the topic's article) plus twice the mean
//     log10(1 + sitelinks) of its three best-known answers (how many languages cover them). A question is easy
//     when its subject is widely read AND its best answers are; obscure subjects whose answers are
//     obscure too are the brutal ones.
//   - adds near misses to `reject`: any country, state, film... from the same family that isn't a
//     right answer but that typo forgiveness would accept (Austria vs Australia, Iran vs Iraq).
//   - runs the game's own validator, and drops anything that fails.
//
// Then `npm run schedule-bank` deals the bank into day files.
import { writeFileSync, readFileSync, existsSync, mkdirSync } from "node:fs";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import { ALL } from "./bank/families.js";
import { monthlyViews, entitiesByTitle } from "./bank/sources.js";
import { DROP, REMOVE } from "./bank/fixes.js";
import { judgeAny, normalize } from "../shared/match.js";
import { checkAnswer } from "../shared/questions.js";
import hand from "../data/bank/hand.js";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");
const CACHE = join(ROOT, ".cache", "bank");
mkdirSync(CACHE, { recursive: true });
const log = v => Math.log10(Math.max(1, v || 1));
const wiki = t => "https://en.wikipedia.org/wiki/" + encodeURIComponent(t.replace(/ /g, "_")).replace(/%2C/g, ",").replace(/%3A/g, ":").replace(/%26/g, "&").replace(/%27/g, "'").replace(/%2F/g, "/");
const titleOf = url => decodeURIComponent(url.replace(/^https:\/\/en\.wikipedia\.org\/wiki\//, "")).replace(/_/g, " ");
const sleep = ms => new Promise(r => setTimeout(r, ms));

// ---------- the article check for hand-written lists ----------
async function rawArticle(title) {
  const file = join(CACHE, "raw-" + title.replace(/[^\w.-]+/g, "_").slice(0, 150));
  if (existsSync(file)) return readFileSync(file, "utf8");
  for (let hops = 0; hops < 3; hops++) {
    let text = null;
    for (let i = 0; i < 5 && text == null; i++) {
      const res = await fetch(`https://en.wikipedia.org/wiki/${encodeURIComponent(title.replace(/ /g, "_"))}?action=raw`, { headers: { "user-agent": "skedaddle-question-research/1.0 (trivia fact-checking script)" } });
      if (res.status === 404) { writeFileSync(file, ""); return ""; }
      if (res.ok) text = await res.text(); else await sleep(2000 * (i + 1));
    }
    if (text == null) return null;                     // rate-limited: the question is left out this time
    await sleep(150);
    const redirect = /^#REDIRECT\s*\[\[([^\]|#]+)/i.exec(text);
    if (!redirect) { writeFileSync(file, text); return text; }
    title = redirect[1].trim();
  }
  return "";
}
function plain(wikitext) {
  let t = wikitext.replace(/<!--[\s\S]*?-->/g, " ").replace(/<ref[^>]*\/>/g, " ").replace(/<ref[\s\S]*?<\/ref>/g, " ");
  t = t.replace(/\{\{(?:flag[a-z ]*|coord)\|[^{}]*?\bname=([^{}|]*)[^{}]*\}\}/gi, " $1 ");
  t = t.replace(/\{\{(?:flag|flagu|flagcountry|flag country|flagdeco|flagicon|nowrap|nobr|small|big|sortname|lang\|[\w-]+|lang-[\w-]+)\|([^{}|]*)(?:\|([^{}|=]*))?[^{}]*\}\}/gi, " $1 $2 ");
  for (let i = 0; i < 6; i++) t = t.replace(/\{\{[^{}]*\}\}/g, m => " " + m.slice(2, -2).split("|").filter(p => !p.includes("=")).slice(1).join(" ") + " ");
  t = t.replace(/\[\[(?:[^\]|]*\|)?([^\]]*)\]\]/g, "$1").replace(/'{2,}/g, "");
  return " " + normalize(t) + " ";
}
function missingFrom(text, answers) {
  const has = f => { const n = normalize(f); return n.length > 0 && (text.includes(` ${n} `) || text.includes(` ${n}s `)); };
  return answers.filter(a => !a.spellings.some(has)).map(a => a.display);
}

// ---------- building ----------
const self = (q, subject) => {
  // Drop answers that just repeat the subject ("Queen" by Queen, "Queen II"), so the prompt isn't the answer.
  if (!subject) return q;
  const s = normalize(subject.replace(/\s*\([^)]*\)\s*$/, "").replace(/^the\s+/i, ""));
  if (s.length < 3) return q;
  const re = new RegExp(`(^| )${s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}( |$)`);
  q.answers = q.answers.filter(a => !re.test(normalize(a.display)));
  for (const a of q.answers) a.spellings = a.spellings.filter((sp, i) => i === 0 || !re.test(normalize(sp)));
  return q;
};

async function generated() {
  const out = [];
  for (const [name, fn] of Object.entries(ALL)) {
    const qs = await fn();
    console.log(`  ${name}: ${qs.length}`);
    for (const q of qs) {
      if (DROP[q.id]) continue;
      if (REMOVE[q.id]) q.answers = q.answers.filter(a => !REMOVE[q.id].includes(a.display));
      // Albums are left alone: a self-titled album ("Led Zeppelin IV", "Taylor Swift") is a right answer, and marking it
      // wrong is worse than the prompt hinting at it.
      const subject = ["director", "actor", "author", "painter", "architect", "opera", "band"].includes(q.family) ? q.topic : null;
      out.push(self(q, subject));
    }
  }
  return out;
}

async function handWritten() {
  const out = [], dropped = [];
  for (const [tier, category, question, answers, reject, source, explanation] of hand) {
    const as = answers.map(a => { const list = [a].flat(); return { display: list[0], spellings: list, title: null }; });
    const raw = await rawArticle(source);
    if (raw == null) { dropped.push(`${question}: couldn't fetch "${source}" (try again later)`); continue; }
    const text = plain(raw);
    const missing = missingFrom(text, as);
    if (missing.length) { dropped.push(`${question}: not in "${source}": ${missing.join(", ")}`); continue; }
    out.push({ id: "hand-" + normalize(question).replace(/ /g, "-").slice(0, 60), family: "hand", tier, category, question, topic: source, answers: as,
      reject, explanation, source: wiki(source), via: `hand-written; every answer found in the Wikipedia article "${source}"` });
  }
  return { out, dropped };
}

/** Wikipedia titles and sitelinks for hand-written answers, so their fame can be counted. */
async function resolveTitles(qs) {
  const want = [...new Set(qs.flatMap(q => q.answers.filter(a => !a.title).map(a => a.display)))];
  const ents = await entitiesByTitle(want);
  for (const q of qs) for (const a of q.answers) if (!a.title) {
    const e = ents.get(a.display);
    if (e && !e.disambiguation) { a.title = e.title; a.links = e.sitelinks; }
  }
}

/** Topics and source links: follow redirects to the real article; a source page that doesn't exist falls back to the topic. */
async function resolveArticles(qs) {
  const ents = await entitiesByTitle([...new Set(qs.flatMap(q => [q.topic, titleOf(q.source)]))]);
  for (const q of qs) {
    const t = ents.get(q.topic); if (t && t.title) q.topic = t.title;
    const s = ents.get(titleOf(q.source)); q.source = wiki(s && s.title ? s.title : q.topic);
  }
}

async function pool(items, n, fn) {
  let next = 0, done = 0;
  await Promise.all(Array.from({ length: n }, async () => {
    while (next < items.length) { const i = next++; await fn(items[i]); if (++done % 200 === 0) console.log(`  ${done}/${items.length}`); }
  }));
}

// Familiarity: how widely read the subject is, plus how widely covered its best-known answers are.
// Answers are scored by sitelinks (how many language editions of Wikipedia have an article), which
// Wikidata gives us for free; the pageview API allows about a request a second, too slow for 30,000
// answers. log10(1 + sitelinks) runs 0 to 2.5, so it's doubled to weigh about the same as the
// subject's log10 pageviews (2 to 6).
const fame = a => a.links ? Math.log10(1 + a.links) : 0;
// For questions about a person's (or group's) works, knowing the subject isn't enough: plenty of
// people know Hemingway who couldn't name a book. So the best-known answers' own readership is
// measured too: the two with the most language editions, keeping the better read. Countries and
// states are skipped; every one of them is widely read, so their answers say nothing.
const WORKS = new Set(["director", "actor", "studio", "album", "band", "opera", "author", "painter", "architect", "office", "oscar", "nobel", "moon"]);
async function score(all) {
  const views = new Map();
  const answerTitles = all.filter(q => WORKS.has(q.family)).flatMap(q => q.answers.filter(a => a.title).sort((a, b) => (b.links || 0) - (a.links || 0)).slice(0, 2).map(a => a.title));
  await pool([...new Set([...all.map(q => q.topic), ...answerTitles])], 1, async t => views.set(t, await monthlyViews(t)));
  for (const q of all) {
    if (WORKS.has(q.family)) q.bestAnswerViews = Math.max(0, ...q.answers.filter(a => a.title).sort((a, b) => (b.links || 0) - (a.links || 0)).slice(0, 2).map(a => views.get(a.title) || 0));
    const best = q.answers.map(fame).sort((a, b) => b - a).slice(0, 3);
    while (best.length < 3) best.push(0);
    q.topicViews = views.get(q.topic);
    q.answerFame = Math.round((best[0] + best[1] + best[2]) / 3 * 100) / 100;
    q.familiarity = Math.round((log(q.topicViews) + 2 * q.answerFame) * 100) / 100;
  }
}

const andList = xs => xs.length <= 1 ? xs.join("") : `${xs.slice(0, -1).join(", ")} and ${xs.at(-1)}`;
function explain(q) {
  if (q.explanation) return q.explanation;
  const names = q.answers.map(a => a.display), n = names.length;
  const shown = n <= 8 ? andList(names) : `${names.slice(0, 6).join(", ")} and ${n - 6} more`;
  if (q.family === "borders") return `${n} neighbours: ${shown}.`;
  if (n <= 8) return `${shown}.`;
  return `${n} answers, including ${shown.replace(/ and \d+ more$/, "")}.`;
}

/** Near misses from the same family that typo forgiveness would wrongly accept. */
function addRejects(q, universe) {
  const right = new Set(q.answers.flatMap(a => a.spellings.map(normalize)));
  const firsts = new Set(q.answers.flatMap(a => a.spellings.map(s => normalize(s)[0])));
  const reject = new Set(q.reject || []);
  const game = toGame(q, []);
  for (const cand of universe) {
    const n = normalize(cand);
    if (!n || right.has(n) || reject.has(cand) || !firsts.has(n[0])) continue;   // the matcher needs the first letter right anyway
    if (judgeAny(cand, game).correct) reject.add(cand);
  }
  return [...reject];
}

/** Keep only spellings the judge accepts and rejects that block no right spelling. */
function clean(q) {
  for (const a of q.answers) a.spellings = a.spellings.filter((s, i) => i === 0 || checkAnswer({ answers: [[a.display, s]] }).length === 0);
  q.answers = q.answers.filter(a => checkAnswer({ answers: [a.display] }).length === 0);
  if (!checkAnswer(toGame(q)).length) return;
  const keep = [];
  for (const r of q.reject) if (!checkAnswer(toGame(q, [...keep, r])).length) keep.push(r);
  q.reject = keep;
}

const toGame = (q, reject = q.reject) => ({
  question: q.question,
  answers: q.answers.map(a => a.spellings.length > 1 ? [...new Set(a.spellings)] : a.display),
  ...(reject && reject.length ? { reject } : {})
});

async function main() {
  console.log("Generating from Wikidata...");
  const gen = await generated();
  console.log("Checking hand-written lists against Wikipedia...");
  const { out: hw, dropped } = await handWritten();
  for (const d of dropped) console.log("  dropped (fix the list or the source): " + d);
  let all = [...gen, ...hw].filter(q => q.answers.length >= 2);

  // One question per id and per wording.
  const seen = new Set();
  all = all.filter(q => { const k = normalize(q.question); if (seen.has(q.id) || seen.has(k)) return false; seen.add(q.id); seen.add(k); return true; });

  console.log(`Scoring ${all.length} questions (pageviews; slow the first time)...`);
  await resolveArticles(all);
  await resolveTitles(all);
  await score(all);

  // Best-known answers first: that's the order players see them in after a crush.
  for (const q of all) q.answers.sort((a, b) => (b.links || 0) - (a.links || 0));

  // Near misses: the universe of plausible wrong answers is every answer in the same family; every
  // country, capital and state for the geography families (and hand-written geography).
  const PLACES = ["borders", "country-letter", "capital-letter", "continent", "continent-capital", "language", "org", "river", "us-border", "us-letter"];
  const group = q => PLACES.includes(q.family) || (q.family === "hand" && q.category === "geography") ? "places" : q.family;
  const universe = new Map();
  for (const q of all) { const g = group(q); if (g === "hand") continue;
    if (!universe.has(g)) universe.set(g, new Set()); for (const a of q.answers) universe.get(g).add(a.display); }
  const bank = [], invalid = [];
  for (const q of all) {
    q.reject = addRejects(q, universe.get(group(q)) || []);
    clean(q);
    const game = toGame(q), problems = checkAnswer(game);
    if (problems.length || q.answers.length < 2) { invalid.push(`${q.question}: ${problems.slice(0, 2).join("; ") || "fewer than two answers"}`); continue; }
    bank.push({
      id: q.id, family: q.family, ...(q.tier ? { tier: q.tier } : {}), category: q.category, question: q.question,
      ...game, explanation: explain(q), source: q.source, via: q.via,
      familiarity: q.familiarity, topicViews: q.topicViews, answerFame: q.answerFame, ...(q.bestAnswerViews != null ? { bestAnswerViews: q.bestAnswerViews } : {}), bestAnswers: q.answers.slice(0, 3).map(a => [a.display, a.links ?? null])
    });
  }
  for (const i of invalid) console.log("  invalid, left out: " + i);
  bank.sort((a, b) => b.familiarity - a.familiarity);
  writeFileSync(join(ROOT, "data", "bank.json"), JSON.stringify(bank, null, 1) + "\n");
  const fam = {}; for (const q of bank) fam[q.family] = (fam[q.family] || 0) + 1;
  console.log(`\n${bank.length} questions in data/bank.json (${dropped.length} hand lists dropped, ${invalid.length} invalid).`);
  console.log(Object.entries(fam).map(([k, v]) => `${k} ${v}`).join(", "));
}

main().catch(e => { console.error(e); process.exit(1); });
