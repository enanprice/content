// Turning Wikidata rows into answers: a display name and every spelling a player might type.
import { sparql } from "./sources.js";

/** Items matching `pattern` (which binds ?group and ?item), with names, aliases, Wikipedia title and reach. */
export async function items(pattern, { extra = "", requireArticle = true } = {}) {
  const rows = await sparql(`SELECT ?group ?item ?label ?title ?links ${extra ? "?x" : ""} (GROUP_CONCAT(DISTINCT ?alt; separator="|") AS ?alts) WHERE {
    ${pattern}
    # Many items now keep their name only in the language-neutral "mul" label, so take either.
    OPTIONAL { ?item rdfs:label ?en FILTER(lang(?en) = "en") }
    OPTIONAL { ?item rdfs:label ?mul FILTER(lang(?mul) = "mul") }
    BIND(COALESCE(?en, ?mul) AS ?label) FILTER(BOUND(?label))
    OPTIONAL { ?item skos:altLabel ?alt FILTER(lang(?alt) = "en" || lang(?alt) = "mul") }
    ${requireArticle ? "" : "OPTIONAL {"} ?art schema:about ?item; schema:isPartOf <https://en.wikipedia.org/>; schema:name ?title. ${requireArticle ? "" : "}"}
    ?item wikibase:sitelinks ?links
    ${extra}
  } GROUP BY ?group ?item ?label ?title ?links ${extra ? "?x" : ""}`);
  return rows.map(r => ({ group: r.group && qid(r.group), qid: qid(r.item), label: r.label, title: r.title || null,
    links: Number(r.links), alts: r.alts ? r.alts.split("|") : [], x: r.x }));
}

export const qid = uri => uri.replace(/^.*\//, "");

/** A VALUES block binding ?group to the items behind these English Wikipedia titles. */
export const groupsByTitle = titles => `VALUES ?gtitle { ${titles.map(t => JSON.stringify(t) + "@en").join(" ")} }
    ?gart schema:about ?group; schema:isPartOf <https://en.wikipedia.org/>; schema:name ?gtitle.`;

/** Resolve titles to QIDs (for subjects), keeping the title as given. */
export async function subjects(titles) {
  const out = new Map();
  for (let i = 0; i < titles.length; i += 60) {
    const rows = await sparql(`SELECT ?group ?gtitle WHERE { ${groupsByTitle(titles.slice(i, i + 60))} }`);
    for (const r of rows) out.set(r.gtitle, qid(r.group));
  }
  return out;
}

const SUFFIX = /^(jr\.?|sr\.?|ii|iii|iv)$/i;
const strip = t => t.replace(/\s*\([^)]*\)\s*$/, "").trim();

/**
 * One answer from a Wikidata item. `kind` tunes the extra spellings:
 *   person: the surname alone counts ("Lennon").
 *   work:   for "Title: Subtitle", both halves count when they're two words or more.
 */
export function answer(it, kind = "thing", extraSpellings = []) {
  const display = strip(it.title || it.label);
  const forms = new Set([display, it.label, ...extraSpellings]);
  for (const a of it.alts) {
    if (a.length < 2 || a.length > 45) continue;
    if (/^[a-z]{1,3}$/.test(a)) continue;                 // codes like "zaf"
    if (/[(),;]|http/.test(a)) continue;
    forms.add(a);
  }
  if (kind === "person") {
    // "Arthur Wellesley, 1st Duke of Wellington": "Duke of Wellington", "Lord Wellington" and "Wellington" count.
    const peer = /,\s*(?:\d+\w*\s+)?(Duke|Earl|Marquess|Viscount|Baron|Lord)\s+(?:of\s+)?(.+)$/.exec(display);
    if (peer) { forms.add(`${peer[1]} ${/^(Duke|Earl|Marquess)$/.test(peer[1]) ? "of " : ""}${peer[2]}`); forms.add(`Lord ${peer[2]}`); forms.add(peer[2]); }
    const words = display.replace(/,.*$/, "").split(/\s+/).filter(w => !SUFFIX.test(w));
    const last = words.at(-1);
    if (words.length >= 2 && last.length >= 3) forms.add(last);
    if (words.length >= 3 && /^(van|von|de|da|del|di|le|la|du|der|den|ter)$/i.test(words.at(-2))) forms.add(words.slice(-2).join(" "));
  }
  if (kind === "work") {
    const m = /^(.*?):\s+(.*)$/.exec(display);
    if (m) for (const half of [m[1], m[2]]) if (half.split(/\s+/).length >= 2) forms.add(half);
  }
  forms.delete(display);
  return { qid: it.qid, title: it.title, links: it.links, display, spellings: [display, ...[...forms].filter(f => f && f.trim())] };
}

/** Merge answers that are the same item (several rows), keeping every spelling. */
export function dedupe(answers) {
  const by = new Map();
  for (const a of answers) {
    const k = a.qid || a.display.toLowerCase();
    if (!by.has(k)) by.set(k, { ...a, spellings: [...a.spellings] });
    else for (const s of a.spellings) if (!by.get(k).spellings.includes(s)) by.get(k).spellings.push(s);
  }
  return [...by.values()];
}
