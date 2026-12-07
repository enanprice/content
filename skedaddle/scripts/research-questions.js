#!/usr/bin/env node
// Research pass for question files. Needs the network (Wikipedia); the validator doesn't.
//
//   npm run research-questions                 every day file plus practice.json
//   npm run research-questions -- FILE ...     just these files
//
// For each question it reads `source` (an English Wikipedia article URL) and:
//   1. Fact check: fetches the article's wikitext and looks for the answer (or an accepted form),
//      printing the sentence that best matches the question as evidence. NOT FOUND means a human
//      must check it, or the source is wrong. For a "name one" question every answer on the list
//      must appear in the article, which is the best cheap check that the list is right; missing
//      ones are named. (It can't tell you the list is COMPLETE: read the article for that.)
//   2. Difficulty measures (see shared/difficulty.js): how common the ANSWER is as a word
//      (Zipf frequency, from a subtitle word list) and how widely read the TOPIC is (average
//      monthly pageviews of the article over the last 12 full months). For a "name one" question
//      the answer measure is the mean of its three most familiar answers (listZipf). Once real players have played,
//      `npm run question-stats` measures difficulty properly.
//   3. Quiz history (see shared/archive.js): the same question in every Jeopardy! clue (42 seasons)
//      and every Open Trivia DB question, and how hard those quiz writers rated it (0-1). Single-
//      answer questions only: quiz archives don't ask "name one".
//   4. Ordering: within each file, flags questions that are a whole tier out of place by those
//      measures. A question with a `tierNote` was placed by hand on purpose; the note is shown
//      instead of a warning.
//
// Results go to data/research.json (commit it: it's the evidence for each question), and fetched
// pages are cached in .cache/research/ so reruns are quick and polite. The first run downloads
// the trivia archives (about 80 MB, and Open Trivia DB's API allows one request every 5 seconds,
// so allow ten minutes); later runs use the cache.
import { readFileSync, writeFileSync, existsSync, mkdirSync, readdirSync } from "node:fs";
import { join, dirname, basename } from "node:path";
import { fileURLToPath } from "node:url";
import { normalize, numericAnswer, answerOptions } from "../shared/match.js";
import { CONFIG } from "../shared/config.js";
import { makeZipf, answerZipf, listZipf, familiarity, tierFit } from "../shared/difficulty.js";
import { buildIndex, quizHistory, jeopardyLevel, OPENTDB_LEVEL } from "../shared/archive.js";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");
const DATA = process.env.SKEDADDLE_DATA || join(ROOT, "data");
const CACHE = join(ROOT, ".cache", "research");
const UA = "skedaddle-question-research/1.0 (trivia fact-checking script)";
mkdirSync(CACHE, { recursive: true });

const sleep = ms => new Promise(r => setTimeout(r, ms));

async function get(url, cacheName) {
  const file = join(CACHE, cacheName.replace(/[^\w.-]+/g, "_").slice(0, 180));
  if (existsSync(file)) return readFileSync(file, "utf8");
  for (let attempt = 0; attempt < 4; attempt++) {
    const res = await fetch(url, { headers: { "user-agent": UA } });
    if (res.status === 429) { await sleep(2000 * (attempt + 1)); continue; }
    if (res.status === 404) return null;
    if (!res.ok) throw new Error(`${res.status} for ${url}`);
    const text = await res.text();
    writeFileSync(file, text);
    await sleep(250);
    return text;
  }
  throw new Error(`rate limited: ${url}`);
}

// Word frequencies from OpenSubtitles 2018 (top 50,000 English words), by Hermit Dave.
const FREQ_URL = "https://raw.githubusercontent.com/hermitdave/FrequencyWords/master/content/2018/en/en_50k.txt";
async function wordFrequencies() {
  const text = await get(FREQ_URL, "en_50k.txt");
  if (!text) throw new Error("couldn't fetch the word frequency list");
  return makeZipf(text);
}

// Existing trivia, to check questions against (never shipped, only cached).
// Jeopardy! clues, seasons 1-42, compiled by jwolle1 from the J! Archive.
const JEOPARDY_URL = "https://raw.githubusercontent.com/jwolle1/jeopardy_clue_dataset/main/combined_season1-42.tsv";
async function openTriviaDb() {
  const file = join(CACHE, "opentdb.json");
  if (existsSync(file)) return JSON.parse(readFileSync(file, "utf8"));
  console.log("Downloading Open Trivia DB (one request every 5 seconds, about ten minutes)...");
  const token = (await (await fetch("https://opentdb.com/api_token.php?command=request")).json()).token;
  const all = [];
  for (;;) {
    const r = await (await fetch(`https://opentdb.com/api.php?amount=50&token=${token}&encode=url3986`, { headers: { "user-agent": UA } })).json();
    if (r.response_code === 0) all.push(...r.results.map(q => ({ d: q.difficulty, q: decodeURIComponent(q.question), a: decodeURIComponent(q.correct_answer) })));
    else if (r.response_code === 4) break;            // token exhausted: we have every question
    else if (r.response_code !== 5) throw new Error(`Open Trivia DB error ${r.response_code}`);
    await sleep(5200);
  }
  writeFileSync(file, JSON.stringify(all));
  return all;
}
async function triviaArchive() {
  const clues = [];
  const tsv = await get(JEOPARDY_URL, "jeopardy-s1-42.tsv");
  if (!tsv) throw new Error("couldn't fetch the Jeopardy! archive");
  for (const line of tsv.split("\n").slice(1)) {
    const c = line.split("\t");            // round, value, dd, category, comments, clue, response, air date, notes
    if (c.length > 7) clues.push({ clue: c[3] + " " + c[5], answer: c[6], level: jeopardyLevel(c[0], c[1], c[7]) });
  }
  const jeopardy = clues.length;
  for (const q of await openTriviaDb()) clues.push({ clue: q.q, answer: q.a, level: OPENTDB_LEVEL[q.d] ?? null });
  return { index: buildIndex(clues), jeopardy, opentdb: clues.length - jeopardy };
}

const titleOf = url => { const m = /^https:\/\/en\.wikipedia\.org\/wiki\/([^#?]+)/.exec(url || ""); return m ? decodeURIComponent(m[1]) : null; };

/** The article's wikitext, following redirects. Returns { title, text } or null. */
async function article(title) {
  for (let hops = 0; hops < 3; hops++) {
    const raw = await get(`https://en.wikipedia.org/wiki/${encodeURIComponent(title.replace(/ /g, "_"))}?action=raw`, "raw-" + title);
    if (raw == null) return null;
    const redirect = /^#REDIRECT\s*\[\[([^\]|#]+)/i.exec(raw);
    if (!redirect) return { title, text: raw };
    title = redirect[1].trim();
  }
  return null;
}

/** Average monthly human pageviews over the last 12 full months. */
async function views(title, now = new Date()) {
  const end = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), 0));          // last day of last month
  const start = new Date(Date.UTC(end.getUTCFullYear() - 1, end.getUTCMonth() + 1, 1));
  const ymd = d => d.toISOString().slice(0, 10).replace(/-/g, "");
  const t = encodeURIComponent(title.replace(/ /g, "_"));
  const body = await get(`https://wikimedia.org/api/rest_v1/metrics/pageviews/per-article/en.wikipedia/all-access/user/${t}/monthly/${ymd(start)}00/${ymd(end)}00`,
    `views-${title}-${ymd(end)}`);
  if (!body) return null;
  const items = JSON.parse(body).items || [];
  return items.length ? Math.round(items.reduce((a, i) => a + i.views, 0) / items.length) : null;
}

/** Wikitext to rough plain text. */
function plainText(wikitext) {
  let t = wikitext.replace(/<!--[\s\S]*?-->/g, " ").replace(/<ref[^>]*\/>/g, " ").replace(/<ref[\s\S]*?<\/ref>/g, " ");
  // Keep the text of language tags ({{lang|la|ad hominem}}, {{lang-fr|...}}); drop other templates.
  t = t.replace(/\{\{(?:lang\|[\w-]+|lang-[\w-]+|wikt-lang\|[\w-]+)\|([^{}|]*)[^{}]*\}\}/gi, "$1");
  // Keep the name in flag and formatting templates ({{flag|Chad}}, {{nowrap|New Hampshire}}): lists
  // of countries are mostly written that way.
  t = t.replace(/\{\{(?:flag[a-z ]*|coord)\|[^{}]*?\bname=([^{}|]*)[^{}]*\}\}/gi, " $1 ");   // {{Flag|COD|name=DR Congo}}
  t = t.replace(/\{\{(?:flag|flagu|flagcountry|flag country|flagdeco|flagicon|nowrap|nobr|small|big|sortname)\|([^{}|]*)[^{}]*\}\}/gi, " $1 ");
  // Some articles wrap whole sections in a template ({{#invoke:transcludable section|...|text=...}}):
  // keep that text. Then drop templates from the inside out.
  for (let i = 0; i < 6; i++) t = t.replace(/\{\{[^{}]*?\|\s*text\s*=([^{}]*)\}\}/g, "$1").replace(/\{\{[^{}]*\}\}/g, " ");
  t = t.replace(/\[\[(?:[^\]|]*\|)?([^\]]*)\]\]/g, "$1").replace(/\[https?:\S+ ([^\]]*)\]/g, "$1").replace(/'{2,}/g, "").replace(/<\/?[a-z][^<>\n]{0,200}>/gi, " ");
  return t;
}

/** Wikitext to rough plain sentences (table rows and headings left out). */
function sentences(wikitext) {
  return plainText(wikitext).split(/(?<=[.!?])\s+|\n+/).map(s => s.trim()).filter(s => s.length > 20 && !/^[|!{}=*#]/.test(s));
}

const STOP = new Set("the a an of in on at to for and or is was are were what which who whom whose how many much does did do by with from as that this its it be been into than called name named known term word".split(" "));
const keywords = q => normalize(q).split(" ").filter(w => w.length > 2 && !STOP.has(w));

function evidence(q, text) {
  const forms = [q.answer, ...(q.accept || [])];
  const num = numericAnswer(q);
  const needles = num != null
    ? [String(num), num.toLocaleString("en-US")].map(s => s.replace(/,/g, "[, ]?"))
    : forms.map(f => normalize(f)).filter(f => f.length > 1).map(f => f.replace(/s$/, "").split(" ").map(w => w.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")).join(" "));
  const keys = keywords(q.question);
  let best = null;
  for (const s of sentences(text)) {
    const n = num != null ? s.toLowerCase() : normalize(s);
    if (!needles.some(nd => new RegExp(`(^|\\W)${nd}`, "i").test(n))) continue;
    const words = new Set(normalize(s).split(" "));
    const score = keys.filter(k => words.has(k) || words.has(k.replace(/s$/, ""))).length;
    if (!best || score > best.score) best = { score, sentence: s.length > 260 ? s.slice(0, 257) + "…" : s };
  }
  return best;
}

/** For a "name one" question: which answers appear in the article, and which don't. */
function listEvidence(q, text) {
  const plain = " " + normalize(plainText(text)) + " ";   // tables included: lists live there
  const has = f => { const n = normalize(f); return n.length > 0 && (plain.includes(` ${n} `) || plain.includes(` ${n}s `)); };
  const missing = answerOptions(q).filter(o => ![o.answer, ...o.accept].some(has)).map(o => o.answer);
  return { missing, total: answerOptions(q).length };
}

async function main() {
  const args = process.argv.slice(2);
  const files = args.length ? args : [
    ...readdirSync(join(DATA, "questions")).filter(f => /^\d{4}-\d{2}-\d{2}\.json$/.test(f)).sort().map(f => join(DATA, "questions", f)),
    join(DATA, "practice.json")
  ];
  const outFile = join(DATA, "research.json");
  const out = existsSync(outFile) ? JSON.parse(readFileSync(outFile, "utf8")) : {};
  let missing = 0, unsourced = 0, misplaced = 0;
  const zipfOf = await wordFrequencies();
  const archive = await triviaArchive();
  console.log(`Checking against ${archive.jeopardy} Jeopardy! clues and ${archive.opentdb} Open Trivia DB questions.`);
  for (const file of files) {
    const qs = JSON.parse(readFileSync(file, "utf8"));
    console.log(`\n== ${basename(file)}`);
    for (const q of qs.sort((a, b) => a.round - b.round)) {
      const title = titleOf(q.source);
      if (!title) { unsourced++; console.log(`  r${String(q.round).padStart(2, "0")} NO WIKIPEDIA SOURCE  ${q.question}`); continue; }
      const page = await article(title);
      const v = page ? await views(page.title) : null;
      const r = `r${String(q.round).padStart(2, "0")} ${q.difficulty.padEnd(6)}`;
      if (Array.isArray(q.answers)) {
        const le = page ? listEvidence(q, page.text) : { missing: answerOptions(q).map(o => o.answer), total: q.answers.length };
        if (le.missing.length) missing++;
        const z = listZipf(answerOptions(q).map(o => [o.answer, ...o.accept]), zipfOf);
        out[q.id] = { source: q.source, article: page ? page.title : null, answers: le.total, answerZipf: z, monthlyViews: v,
          timesSeen: null, quizDifficulty: null, found: !le.missing.length, missing: le.missing.length ? le.missing : undefined };
        const fam = familiarity(out[q.id]).toFixed(1);
        console.log(`  ${r} ${String(le.total).padStart(2)} answers  familiarity ${fam.padStart(4)}  ${le.missing.length ? "NOT FOUND: " + le.missing.join(", ") : "all found"}  ${q.question}`);
        continue;
      }
      const ev = page ? evidence(q, page.text) : null;
      if (!ev) missing++;
      const z = answerZipf([q.answer, ...(q.accept || [])], zipfOf, numericAnswer(q) != null);
      const hist = quizHistory(q, archive.index, zipfOf);
      out[q.id] = { source: q.source, article: page ? page.title : null, answerZipf: z, monthlyViews: v, ...hist, found: !!ev, evidence: ev ? ev.sentence : null };
      const fam = familiarity(out[q.id]).toFixed(1);
      const qd = hist.quizDifficulty == null ? "  –  " : hist.quizDifficulty.toFixed(2);
      console.log(`  ${r} quiz ${qd} (${hist.timesSeen} clues)  familiarity ${fam.padStart(4)}  ${ev ? "found    " : "NOT FOUND"}  ${q.question}  → ${q.answer}`);
      if (ev) console.log(`        “${ev.sentence}”`);
    }
    // Tier fit: questions should get less familiar tier by tier.
    const fit = tierFit(qs, out, CONFIG.TIERS.map(t => t.name));
    console.log(`  median quiz difficulty by tier (higher = harder): ${CONFIG.TIERS.map((t, i) => `${t.name} ${fit.quizMedians[i] ?? "?"}`).join(", ")}`);
    console.log(`  median familiarity by tier (higher = easier): ${CONFIG.TIERS.map((t, i) => `${t.name} ${fit.medians[i]}`).join(", ")}`);
    for (const n of fit.noted) console.log(`  · r${n.q.round} placed by hand: ${n.q.tierNote}`);
    for (const m of fit.misfits) { misplaced++; console.log(`  ! r${m.q.round} measures a whole tier ${m.way} than ${m.q.difficulty} (familiarity ${m.familiarity})`); }
  }
  writeFileSync(outFile, JSON.stringify(out, null, 2) + "\n");
  console.log(`\n${missing} answer(s) not found in their source, ${unsourced} without a Wikipedia source, ${misplaced} tier warning(s). Wrote ${outFile}.`);
  process.exitCode = missing || unsourced ? 1 : 0;
}

main().catch(e => { console.error(e.message); process.exit(2); });
