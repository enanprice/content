#!/usr/bin/env node
// Research pass for question files. Needs the network (Wikipedia); the validator doesn't.
//
//   npm run research-questions                 every day file plus practice.json
//   npm run research-questions -- FILE ...     just these files
//
// For each question it reads `source` (an English Wikipedia article URL) and:
//   1. Fact check: fetches the article's wikitext and looks for the answer (or an accepted form),
//      printing the sentence that best matches the question as evidence. NOT FOUND means a human
//      must check it, or the source is wrong.
//   2. Obscurity: average monthly pageviews of that article over the last 12 full months. Fewer
//      readers = fewer people likely to know the fact. It's a proxy, not the truth: a question
//      with a strong clue in it is easier than its topic's pageviews suggest. Once real players
//      have played, `npm run question-stats` measures difficulty properly.
//   3. Ordering: within each file, flags questions whose pageviews don't fit their tier (more
//      readers than the tier before's median, or fewer than the tier after's). A question with a
//      `tierNote` was placed by hand on purpose; the note is shown instead of a warning.
//
// Results go to data/research.json (commit it: it's the evidence for each question), and fetched
// pages are cached in .cache/research/ so reruns are quick and polite.
import { readFileSync, writeFileSync, existsSync, mkdirSync, readdirSync } from "node:fs";
import { join, dirname, basename } from "node:path";
import { fileURLToPath } from "node:url";
import { normalize, numericAnswer } from "../shared/match.js";
import { CONFIG } from "../shared/config.js";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");
const DATA = process.env.SKEDADDLE_DATA || join(ROOT, "data");
const CACHE = join(ROOT, ".cache", "research");
const UA = "skedaddle-question-research/1.0 (trivia fact-checking script)";
mkdirSync(CACHE, { recursive: true });

const sleep = ms => new Promise(r => setTimeout(r, ms));
const median = xs => { const s = [...xs].sort((a, b) => a - b); return s.length ? (s.length % 2 ? s[(s.length - 1) / 2] : (s[s.length / 2 - 1] + s[s.length / 2]) / 2) : null; };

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

/** Wikitext to rough plain sentences. */
function sentences(wikitext) {
  let t = wikitext.replace(/<!--[\s\S]*?-->/g, " ").replace(/<ref[^>]*\/>/g, " ").replace(/<ref[\s\S]*?<\/ref>/g, " ");
  // Keep the text of language tags ({{lang|la|ad hominem}}, {{lang-fr|...}}); drop other templates.
  t = t.replace(/\{\{(?:lang\|[\w-]+|lang-[\w-]+|wikt-lang\|[\w-]+)\|([^{}|]*)[^{}]*\}\}/gi, "$1");
  for (let i = 0; i < 6; i++) t = t.replace(/\{\{[^{}]*\}\}/g, " ");
  t = t.replace(/\[\[(?:[^\]|]*\|)?([^\]]*)\]\]/g, "$1").replace(/\[https?:\S+ ([^\]]*)\]/g, "$1").replace(/'{2,}/g, "").replace(/<[^>]+>/g, " ");
  return t.split(/(?<=[.!?])\s+|\n+/).map(s => s.trim()).filter(s => s.length > 20 && !/^[|!{}=*#]/.test(s));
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

async function main() {
  const args = process.argv.slice(2);
  const files = args.length ? args : [
    ...readdirSync(join(DATA, "questions")).filter(f => /^\d{4}-\d{2}-\d{2}\.json$/.test(f)).sort().map(f => join(DATA, "questions", f)),
    join(DATA, "practice.json")
  ];
  const outFile = join(DATA, "research.json");
  const out = existsSync(outFile) ? JSON.parse(readFileSync(outFile, "utf8")) : {};
  let missing = 0, unsourced = 0, misplaced = 0;
  for (const file of files) {
    const qs = JSON.parse(readFileSync(file, "utf8"));
    console.log(`\n== ${basename(file)}`);
    for (const q of qs.sort((a, b) => a.round - b.round)) {
      const title = titleOf(q.source);
      if (!title) { unsourced++; console.log(`  r${String(q.round).padStart(2, "0")} NO WIKIPEDIA SOURCE  ${q.question}`); continue; }
      const page = await article(title);
      const v = page ? await views(page.title) : null;
      const ev = page ? evidence(q, page.text) : null;
      if (!ev) missing++;
      out[q.id] = { source: q.source, article: page ? page.title : null, monthlyViews: v, found: !!ev, evidence: ev ? ev.sentence : null };
      console.log(`  r${String(q.round).padStart(2, "0")} ${q.difficulty.padEnd(6)} ${String(v ?? "?").padStart(7)}/mo  ${ev ? "found    " : "NOT FOUND"}  ${q.question}  → ${q.answer}`);
      if (ev) console.log(`        “${ev.sentence}”`);
    }
    // Tier fit: each tier's topics should be less read than the tier before.
    const byTier = CONFIG.TIERS.map(t => qs.filter(q => q.difficulty === t.name && !q.tierNote).map(q => out[q.id] && out[q.id].monthlyViews).filter(v => v != null));
    const meds = byTier.map(median);
    console.log(`  tier medians (views/mo): ${CONFIG.TIERS.map((t, i) => `${t.name} ${meds[i] ?? "?"}`).join(", ")}`);
    for (const q of qs) {
      const i = CONFIG.TIERS.findIndex(t => t.name === q.difficulty), v = out[q.id] && out[q.id].monthlyViews;
      if (v == null) continue;
      const off = (i > 0 && meds[i - 1] != null && v > meds[i - 1]) || (i < meds.length - 1 && meds[i + 1] != null && v < meds[i + 1]);
      if (off && q.tierNote) { console.log(`  · r${q.round} placed by hand: ${q.tierNote}`); continue; }
      if (i > 0 && meds[i - 1] != null && v > meds[i - 1]) { misplaced++; console.log(`  ! r${q.round} reads as easier than its tier (${v}/mo > ${CONFIG.TIERS[i - 1].name} median ${meds[i - 1]})`); }
      if (i < meds.length - 1 && meds[i + 1] != null && v < meds[i + 1]) { misplaced++; console.log(`  ! r${q.round} reads as harder than its tier (${v}/mo < ${CONFIG.TIERS[i + 1].name} median ${meds[i + 1]})`); }
    }
  }
  writeFileSync(outFile, JSON.stringify(out, null, 2) + "\n");
  console.log(`\n${missing} answer(s) not found in their source, ${unsourced} without a Wikipedia source, ${misplaced} tier warning(s). Wrote ${outFile}.`);
  process.exitCode = missing || unsourced ? 1 : 0;
}

main().catch(e => { console.error(e.message); process.exit(2); });
