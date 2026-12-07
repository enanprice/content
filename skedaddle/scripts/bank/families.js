// Question families generated from Wikidata. Each returns drafts:
//   { id, family, category, question, topic, answers, source, via }
// `topic` is the English Wikipedia article whose readership says how well known the subject is;
// `answers` come straight from the query, so a list is as complete as Wikidata is.
import { items, groupsByTitle, answer, dedupe, subjects } from "./wd.js";
import { countries, borders, NOT_A_SUBJECT, LETTER_NAMES } from "./countries.js";
import { sparql } from "./sources.js";
import * as S from "./subjects.js";
import * as FIX from "./fixes.js";

const wiki = t => "https://en.wikipedia.org/wiki/" + encodeURIComponent(t.replace(/ /g, "_")).replace(/%2C/g, ",").replace(/%3A/g, ":").replace(/%26/g, "&").replace(/%27/g, "'").replace(/%2F/g, "/").replace(/%40/g, "@");
const slug = s => s.toLowerCase().normalize("NFKD").replace(/[̀-ͯ]/g, "").replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
const strip = t => t.replace(/\s*\([^)]*\)\s*$/, "");
const chunk = (xs, n) => Array.from({ length: Math.ceil(xs.length / n) }, (_, i) => xs.slice(i * n, i * n + n));

/** Run `pattern` for curated subjects (by Wikipedia title), grouping the answers by subject. */
async function bySubject(titles, pattern, kind, opts = {}) {
  const qids = await subjects(titles);
  const out = new Map(titles.map(t => [t, []]));
  for (const part of chunk(titles, opts.chunk || 15)) {
    const rows = await items(`${groupsByTitle(part)} ${pattern}`, opts);
    for (const r of rows) {
      const t = part.find(x => qids.get(x) === r.group);
      if (t) out.get(t).push(answer(r, kind));
    }
  }
  for (const [t, a] of out) out.set(t, dedupe(a));
  return out;
}

function draft(family, key, category, question, topic, answers, via, source = topic) {
  return { id: `${family}-${slug(key)}`, family, category, question, topic, answers, source: wiki(source), via };
}

// ---------- geography ----------

export async function countryBorders() {
  const cs = await countries(), b = await borders();
  const out = [];
  for (const [iso, ns] of b) {
    const c = cs.get(iso);
    if (!c || NOT_A_SUBJECT.has(iso) || ns.size < 2) continue;
    const answers = [...ns].map(n => cs.get(n)).filter(Boolean);
    out.push(draft("borders", c.display, "geography", `A country that borders ${c.display}`, c.title, answers, "land borders: GeoDataSource (CIA World Factbook)"));
  }
  return out;
}

// Letters whose names start with "The" are filed under the next word.
const initial = name => name.replace(/^the\s+/i, "").normalize("NFKD")[0].toUpperCase();

export async function countryLetters() {
  const cs = await countries(), out = [];
  const real = [...cs.values()].filter(c => !["EH"].includes(c.iso));
  for (const L of "ABCDEFGHIJKLMNOPQRSTUVWYZ") {
    // A country counts under a letter if its usual name, or a common alternative name, starts with it.
    const names = c => [c.display, ...(LETTER_NAMES[c.iso] || [])];
    const answers = real.filter(c => names(c).some(n => initial(n) === L)).map(c => ({ ...c, spellings: c.spellings }));
    if (answers.length) out.push(draft("country-letter", L, "geography", `A country whose name begins with ${L}`, "List of sovereign states", answers, "Wikidata: sovereign states (P31 Q3624078)"));
  }
  return out;
}

export async function capitalLetters() {
  const rows = await items(`?country wdt:P31 wd:Q3624078; wdt:P36 ?item. FILTER NOT EXISTS { ?country wdt:P576 [] } BIND(?country AS ?group)`);
  const caps = dedupe(rows.map(r => {
    const a = answer(r);
    // "Georgetown, Guyana" -> "Georgetown"; "City of Brussels" -> "Brussels".
    const short = a.display.replace(/,.*$/, "").replace(/^City of /, "");
    if (short !== a.display) { a.spellings = [short, ...a.spellings]; a.display = short; }
    return a;
  }));
  const out = [];
  for (const L of "ABCDGHKLMNPRSTVW") {
    const answers = caps.filter(c => initial(c.display) === L);
    if (answers.length >= 2) out.push(draft("capital-letter", L, "geography", `A national capital city beginning with ${L}`, "List of national capitals", answers, "Wikidata: capitals (P36) of sovereign states"));
  }
  return out;
}

export async function continents() {
  const titles = ["Africa", "Asia", "Europe", "South America", "North America", "Oceania"];
  const m = await bySubject(titles, `?item wdt:P31 wd:Q3624078; wdt:P30 ?group. FILTER NOT EXISTS { ?item wdt:P576 [] }`);
  const cs = await countries();
  const byQ = new Map([...cs.values()].map(c => [c.qid, c]));
  const out = [];
  for (const [t, as] of m) {
    const answers = as.map(a => byQ.get(a.qid) || a);
    out.push(draft("continent", t, "geography", `A country in ${t}`, t, answers, "Wikidata: continent (P30)"));
  }
  const caps = await bySubject(["Africa", "Europe", "South America", "Asia"], `?c wdt:P31 wd:Q3624078; wdt:P30 ?group; wdt:P36 ?item. FILTER NOT EXISTS { ?c wdt:P576 [] }`);
  for (const [t, as] of caps) out.push(draft("continent-capital", t, "geography", `A capital city in ${t}`, t, as, "Wikidata: capitals (P36) of countries on the continent (P30)"));
  return out;
}

export async function officialLanguages() {
  const cs = await countries(), byQ = new Map([...cs.values()].map(c => [c.qid, c]));
  const m = await bySubject(S.LANGUAGES, `?item wdt:P31 wd:Q3624078; wdt:P37 ?group. FILTER NOT EXISTS { ?item wdt:P576 [] }`);
  const out = [];
  for (const [t, as] of m) if (as.length >= 2) {
    const lang = strip(t).replace(/ language$/, "");
    const byName = new Map([...cs.values()].map(c => [c.display, c]));
    for (const n of FIX.LANGUAGE_ADD[lang] || []) if (!as.some(a => a.display === n)) as.push(byName.get(n));
    out.push(draft("language", lang, "words", `A country where ${lang} is an official language`, t, as.map(a => byQ.get(a.qid) || a), "Wikidata: official language (P37)"));
  }
  return out;
}

export async function organisations() {
  const cs = await countries(), byName = new Map([...cs.values()].map(c => [c.display, c]));
  const out = [];
  for (const [question, names] of Object.entries(FIX.ORGS)) {
    const missing = names.filter(n => !byName.has(n));
    if (missing.length) throw new Error(`${question}: unknown countries ${missing.join(", ")}`);
    out.push(draft("org", question, "geography", question, FIX.ORG_TOPICS[question], names.map(n => byName.get(n)), "hand-checked membership list (scripts/bank/fixes.js)"));
  }
  return out;
}

export async function rivers() {
  const cs = await countries(), byQ = new Map([...cs.values()].map(c => [c.qid, c]));
  const m = await bySubject(S.RIVERS, `?group wdt:P17 ?item. ?item wdt:P31 wd:Q3624078.`);
  const out = [];
  const byName = new Map([...cs.values()].map(c => [c.display, c]));
  for (const [t, names] of Object.entries(FIX.RIVERS)) m.set(t, names.map(n => byName.get(n) || (() => { throw new Error(n); })()));
  for (const [t, as] of m) if (as.length >= 2) out.push(draft("river", t, "geography", `A country the ${strip(t).replace(/ River$/, "")} flows through`, t, as.map(a => byQ.get(a.qid) || a), "Wikidata: country (P17) of the river"));
  return out;
}

export async function usStates() {
  const rows = await items(`?item wdt:P31 wd:Q35657. BIND(wd:Q30 AS ?group)`);
  const states = dedupe(rows.map(r => answer(r)));
  const byQ = new Map(states.map(s => [s.qid, s]));
  const b = await sparql(`SELECT ?a ?b WHERE { ?a wdt:P31 wd:Q35657; wdt:P47 ?b. ?b wdt:P31 wd:Q35657. }`);
  const nb = new Map();
  const add = (x, y) => { (nb.get(x) || nb.set(x, new Set()).get(x)).add(y); (nb.get(y) || nb.set(y, new Set()).get(y)).add(x); };
  for (const r of b) add(r.a.replace(/^.*\//, ""), r.b.replace(/^.*\//, ""));
  // The Four Corners: Arizona-Colorado and Utah-New Mexico meet at a point. Accept them.
  const q = name => states.find(s => s.display === name)?.qid;
  add(q("Arizona"), q("Colorado")); add(q("Utah"), q("New Mexico"));
  const out = [];
  for (const [s, set] of nb) {
    const st = byQ.get(s);
    if (!st || set.size < 2) continue;
    out.push(draft("us-border", st.display, "geography", `A US state that borders ${st.display}`, st.title, [...set].map(x => byQ.get(x)).filter(Boolean), "Wikidata: shares border with (P47), US states only"));
  }
  for (const L of "ACDFGHIKLMNOPRSTUVW") {
    const answers = states.filter(s => s.display[0] === L);
    out.push(draft("us-letter", L, "geography", `A US state beginning with ${L}`, "U.S. state", answers, "Wikidata: US states (P31 Q35657)", "List of states and territories of the United States"));
  }
  return out;
}

// ---------- film, music, books, art ----------

export async function films() {
  const out = [];
  const film = "?item wdt:P31/wdt:P279* wd:Q11424.";
  for (const [t, as] of await bySubject(S.DIRECTORS, `?item wdt:P57 ?group. ${film}`, "work", { chunk: 8 }))
    if (as.length >= 3) out.push(draft("director", t, "music & film", `A film directed by ${strip(t)}`, t, as, "Wikidata: director (P57)", t + " filmography"));
  for (const [t, as] of await bySubject(S.ACTORS, `?item wdt:P161 ?group. ${film}`, "work", { chunk: 6 }))
    if (as.length >= 5) out.push(draft("actor", t, "music & film", `A film starring ${strip(t)}`, t, as, "Wikidata: cast member (P161)", t + " filmography"));
  for (const [t, as] of await bySubject(Object.keys(S.STUDIOS), `?item wdt:P272 ?group. ${film}`, "work", { chunk: 5 }))
    if (as.length >= 3) out.push(draft("studio", t, "music & film", S.STUDIOS[t], t, as, "Wikidata: production company (P272)"));
  return out;
}

export async function music() {
  const out = [];
  for (const [t, as] of await bySubject(S.ARTISTS, `?item wdt:P31 wd:Q482994.
    # Credited to the artist, or to their named backing group ("Prince and the Revolution", "Bob Marley and the Wailers").
    { ?item wdt:P175 ?group } UNION { ?item wdt:P175 ?perf. { ?perf wdt:P527 ?group } UNION { ?group wdt:P463 ?perf }
      ?perf rdfs:label ?pl FILTER(lang(?pl) = "en"). ?group rdfs:label ?gl FILTER(lang(?gl) = "en" || lang(?gl) = "mul")
      FILTER(STRSTARTS(?pl, ?gl)) }`, "work", { chunk: 12 }))
    if (as.length >= 2) out.push(draft("album", t, "music & film", `An album by ${strip(t)}`, t, as, "Wikidata: performer (P175) of an album, the artist or their named group", t + " discography"));
  for (const [t, as] of await bySubject(S.BANDS, `{ ?item wdt:P463 ?group } UNION { ?group wdt:P527 ?item } ?item wdt:P31 wd:Q5.`, "person", { chunk: 12 }))
    if (as.length >= 2) {
      // In a small band, first names count too ("Agnetha", "Ringo") when they're unique within it.
      if (as.length <= 6) {
        const firsts = as.map(a => a.display.split(/\s+/)[0]);
        as.forEach((a, i) => { if (a.display.includes(" ") && firsts.filter(f => f === firsts[i]).length === 1 && firsts[i].length >= 3) a.spellings.push(firsts[i]); });
      }
      out.push(draft("band", t, "music & film", `A member of ${strip(t).replace(/^The /, "the ")}`, t, as, "Wikidata: member of (P463) / has part (P527)"));
    }
  for (const [t, as] of await bySubject(S.COMPOSERS, `?item wdt:P86 ?group. { ?item wdt:P31 wd:Q58483083 } UNION { ?item wdt:P31/wdt:P279* wd:Q1344 }`, "work", { chunk: 8 }))
    if (as.length >= 3) out.push(draft("opera", t, "music & film", `An opera by ${strip(t)}`, t, as, "Wikidata: composer (P86) of an opera", "List of operas by " + strip(t).split(" ").at(-1)));
  return out;
}

export async function books() {
  const out = [];
  for (const [t, as] of await bySubject(S.AUTHORS, `?item wdt:P50 ?group; wdt:P31/wdt:P279* wd:Q7725634. FILTER NOT EXISTS { ?item wdt:P629 [] }`, "work", { chunk: 6 }))
    if (as.length >= 3) out.push(draft("author", t, "words", `A book by ${strip(t)}`, t, as, "Wikidata: author (P50) of a literary work", t + " bibliography"));
  return out;
}

export async function art() {
  const out = [];
  for (const [t, as] of await bySubject(S.PAINTERS, `?item wdt:P170 ?group; wdt:P31 wd:Q3305213.`, "work", { chunk: 6 }))
    if (as.length >= 3) out.push(draft("painter", t, "art & design", `A painting by ${strip(t)}`, t, as, "Wikidata: creator (P170) of a painting", "List of works by " + strip(t)));
  for (const [t, as] of await bySubject(S.ARCHITECTS, `?item wdt:P84 ?group.`, "work", { chunk: 6 }))
    if (as.length >= 3) out.push(draft("architect", t, "art & design", `A building designed by ${strip(t)}`, t, as, "Wikidata: architect (P84)"));
  return out;
}

// ---------- science ----------

export async function moons() {
  const m = await bySubject(["Jupiter", "Saturn", "Uranus", "Neptune"], `?item wdt:P397 ?group; wdt:P31/wdt:P279* wd:Q2537.`);
  return [...m].map(([t, as]) => draft("moon", t, "science", `A moon of ${t}`, t, as, "Wikidata: parent astronomical body (P397)", "Moons of " + t));
}

// ---------- people ----------

export async function offices() {
  const out = [];
  const offices = await subjects([...new Set(Object.values(S.OFFICES).map(o => o.office))]);
  for (const [question, { office, from, to, category, source }] of Object.entries(S.OFFICES)) {
    const q = offices.get(office);
    if (!q) { console.warn(`  no Wikidata item for the office "${office}"`); continue; }
    const rows = await items(`?item p:P39 ?st. ?st ps:P39 ?group. VALUES ?group { wd:${q} } OPTIONAL { ?st pq:P580 ?s } OPTIONAL { ?st pq:P582 ?e }`,
      { extra: "BIND(CONCAT(STR(YEAR(?s)), '-', STR(YEAR(?e))) AS ?x)" });
    let rs = rows;
    // Someone counts if any dated term overlaps the years asked about (a term still running has no end).
    if (from || to) rs = rows.filter(r => { const [s, e] = (r.x || "-").split("-").map(n => n ? Number(n) : null); return s && (!to || s <= to) && (!from || !e || e >= from); });
    const as = dedupe(rs.map(r => answer(r, "person")));
    if (as.length >= 2) out.push(draft("office", question, category || "history", question, office, as, `Wikidata: position held (P39) ${office}${from || to ? `, in office between ${from || "the start"} and ${to || "now"}` : ""}`, source || office));
  }
  return out;
}

export async function oscars() {
  const out = [];
  for (const [award, { q, noun, person }] of Object.entries(S.OSCARS)) {
    const type = person ? "?item wdt:P31 wd:Q5." : "?item wdt:P31/wdt:P279* wd:Q11424.";
    const rows = await items(`?item p:P166 ?st. ?st ps:P166 wd:${q}; pq:P585 ?t. ${type} BIND(wd:${q} AS ?group)`, { extra: "BIND(YEAR(?t) AS ?x)" });
    for (let d = 1930; d <= 2020; d += 10) {
      // Wikidata dates some wins by the ceremony and some by the film's year, so a year either side counts.
      const hit = rows.filter(r => [-1, 0, 1].some(k => Number(r.x) + k >= d && Number(r.x) + k <= d + 9));
      const as = dedupe(hit.map(r => answer(r, person ? "person" : "work")));
      if (as.length >= 5) out.push(draft("oscar", `${award}-${d}`, "music & film", `${noun} in the ${d}s`, award, as, `Wikidata: award received (P166) ${award}, dated ${d - 1}-${d + 10}`, award));
    }
  }
  return out;
}

export async function nobels() {
  const out = [];
  for (const [question, { prize, countries: cs, topic }] of Object.entries(S.NOBELS)) {
    const rows = await items(`?item wdt:P166 wd:${prize}; wdt:P27 ?c. VALUES ?c { ${cs.map(c => "wd:" + c).join(" ")} } BIND(wd:${prize} AS ?group)`);
    const as = dedupe(rows.map(r => answer(r, "person")));
    if (as.length >= 2) out.push(draft("nobel", question, "history", question, topic, as, "Wikidata: award received (P166) and country of citizenship (P27)", "List of Nobel laureates"));
  }
  return out;
}

export const ALL = { countryBorders, countryLetters, capitalLetters, continents, officialLanguages, organisations, rivers, usStates, films, music, books, art, moons, offices, oscars, nobels };
