// Network sources for the question bank, each cached in .cache/bank/ so rebuilds are quick and polite.
//
//   sparql(query)        Wikidata Query Service rows
//   entitiesByTitle([])  Wikidata items for English Wikipedia titles (redirects followed)
//   monthlyViews(title)  average monthly English Wikipedia pageviews over the last 12 full months
//   landBorders()        country land borders by ISO code (GeoDataSource, from the CIA World Factbook)
import { readFileSync, writeFileSync, existsSync, mkdirSync } from "node:fs";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import { createHash } from "node:crypto";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..", "..");
const CACHE = join(ROOT, ".cache", "bank");
mkdirSync(CACHE, { recursive: true });
const UA = "skedaddle-question-research/1.0 (trivia fact-checking script)";
const sleep = ms => new Promise(r => setTimeout(r, ms));
const hash = s => createHash("sha1").update(s).digest("hex").slice(0, 16);

async function cached(name, fetcher) {
  const file = join(CACHE, name);
  if (existsSync(file)) return JSON.parse(readFileSync(file, "utf8"));
  const value = await fetcher();
  writeFileSync(file, JSON.stringify(value));
  return value;
}

async function fetchRetry(url, init = {}, tries = 6) {
  for (let i = 0; i < tries; i++) {
    const res = await fetch(url, { ...init, headers: { "user-agent": UA, ...(init.headers || {}) } }).catch(e => ({ ok: false, status: 0, error: e }));
    if (res.ok) return res;
    if (res.status === 404) return null;
    if (res.status === 429 || res.status >= 500 || res.status === 0) { await sleep(3000 * (i + 1)); continue; }
    throw new Error(`${res.status} for ${url.slice(0, 120)}`);
  }
  throw new Error(`gave up on ${url.slice(0, 120)}`);
}

export async function sparql(query) {
  return cached(`sparql-${hash(query)}.json`, async () => {
    const res = await fetchRetry("https://query.wikidata.org/sparql", {
      method: "POST",
      headers: { "content-type": "application/x-www-form-urlencoded", accept: "application/sparql-results+json" },
      body: "query=" + encodeURIComponent(query)
    });
    const json = await res.json();
    await sleep(500);
    return json.results.bindings.map(b => Object.fromEntries(Object.entries(b).map(([k, v]) => [k, v.value])));
  });
}

/** Wikidata items for English Wikipedia titles: { title -> { qid, title, sitelinks, disambiguation } }. */
export async function entitiesByTitle(titles) {
  const out = {};
  for (let i = 0; i < titles.length; i += 50) {
    const batch = titles.slice(i, i + 50);
    const data = await cached(`wbget-${hash(batch.join("|"))}.json`, async () => {
      const url = `https://www.wikidata.org/w/api.php?action=wbgetentities&sites=enwiki&redirects=yes&props=sitelinks|claims&format=json&titles=${encodeURIComponent(batch.join("|"))}`;
      const json = await (await fetchRetry(url)).json();
      await sleep(300);
      // Keep only what we use: the claims are big.
      const slim = {};
      for (const [qid, e] of Object.entries(json.entities || {})) {
        if (qid.startsWith("-")) continue;
        slim[qid] = { qid, title: e.sitelinks?.enwiki?.title, sitelinks: Object.keys(e.sitelinks || {}).length,
          disambiguation: (e.claims?.P31 || []).some(c => c.mainsnak?.datavalue?.value?.id === "Q4167410") };
      }
      return slim;
    });
    for (const e of Object.values(data)) out[e.title] = e;
  }
  // Map every asked-for title (which may have been a redirect) to its item, by normalised title.
  const norm = t => String(t).replace(/_/g, " ").toLowerCase();
  const byNorm = new Map(Object.values(out).map(e => [norm(e.title), e]));
  return { get: t => byNorm.get(norm(t)) || null, all: out };
}

/** Average monthly human pageviews of an English Wikipedia article over the last 12 full months. */
export async function monthlyViews(title, now = new Date("2026-12-01T00:00:00Z")) {
  if (!title) return null;
  const end = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), 0));
  const start = new Date(Date.UTC(end.getUTCFullYear() - 1, end.getUTCMonth() + 1, 1));
  const ymd = d => d.toISOString().slice(0, 10).replace(/-/g, "");
  return cached(`views-${hash(title)}-${ymd(end)}.json`, async () => {
    const t = encodeURIComponent(title.replace(/ /g, "_"));
    const res = await fetchRetry(`https://wikimedia.org/api/rest_v1/metrics/pageviews/per-article/en.wikipedia/all-access/user/${t}/monthly/${ymd(start)}00/${ymd(end)}00`);
    await sleep(400);
    if (!res) return null;
    const items = (await res.json()).items || [];
    return items.length ? Math.round(items.reduce((a, i) => a + i.views, 0) / 12) : null;
  });
}

export async function landBorders() {
  return cached("borders.json", async () => {
    const res = await fetchRetry("https://raw.githubusercontent.com/geodatasource/country-borders/master/GEODATASOURCE-COUNTRY-BORDERS.CSV");
    const rows = (await res.text()).trim().split("\n").slice(1).map(l => l.match(/"([^"]*)"/g).map(s => s.slice(1, -1)));
    return rows.filter(r => r[2]).map(([code, name, bcode, bname]) => ({ code, name, bcode, bname }));
  });
}
