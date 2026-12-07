// Every sovereign state, with the name players know it by and the other names they might type.
import { sparql, landBorders } from "./sources.js";
import { answer, qid } from "./wd.js";

// Names Wikipedia doesn't lead with, and spellings Wikidata's aliases miss.
const DISPLAY = { CN: "China", IE: "Ireland", NL: "Netherlands", GE: "Georgia", CG: "Republic of the Congo", CD: "DR Congo", BS: "Bahamas", GM: "Gambia", FM: "Micronesia" };
const EXTRA = {
  NL: ["Holland", "The Netherlands"], CG: ["Congo", "Congo-Brazzaville"], CD: ["Congo", "Congo-Kinshasa", "Democratic Republic of the Congo", "Zaire"],
  MM: ["Burma"], SZ: ["Swaziland"], TR: ["Türkiye", "Turkiye"], CV: ["Cabo Verde"], CZ: ["Czechia"], TL: ["East Timor"], MK: ["Macedonia"],
  GB: ["UK", "Britain", "Great Britain", "Northern Ireland"], US: ["USA", "US", "America", "United States of America"], AE: ["UAE"],
  CI: ["Côte d'Ivoire", "Cote d'Ivoire"], KR: ["Korea"], KP: ["Korea"], VA: ["Vatican", "Holy See"], DK: ["Denmark"], BA: ["Bosnia"],
  CF: ["CAR"], DO: ["Dominican Rep."], PS: ["State of Palestine"], GQ: ["Eq. Guinea"], ST: ["Sao Tome and Principe", "Sao Tome", "São Tomé"],
  RU: ["Russian Federation"], LA: ["Lao"], VN: ["Viet Nam"], KN: ["St Kitts and Nevis", "Saint Kitts"], LC: ["St Lucia"], VC: ["St Vincent and the Grenadines", "Saint Vincent"]
};
// Other names a country is commonly called, for "a country whose name begins with..." questions.
// Only real names: not nicknames, abbreviations or official long forms.
export const LETTER_NAMES = {
  CZ: ["Czechia"], CI: ["Côte d'Ivoire"], MM: ["Burma"], TL: ["East Timor"], SZ: ["Swaziland"], CV: ["Cabo Verde"], TR: ["Türkiye"],
  GB: ["Great Britain", "Britain"], KR: ["Korea"], KP: ["Korea"], CD: ["Democratic Republic of the Congo", "Congo"], CG: ["Congo"],
  MK: ["Macedonia"], VA: ["Holy See"], NL: ["Holland"], IE: ["Republic of Ireland"], FM: ["Federated States of Micronesia"]
};
// Places on the borders list that aren't sovereign states, credited to the country that holds them.
const HELD_BY = { GF: "FR", MF: "FR", SX: "NL", GI: "GB" };
// Not in the borders list at all.
const EXTRA_BORDERS = [["XK", "RS"], ["XK", "AL"], ["XK", "ME"], ["XK", "MK"]];
// Don't ask about these (disputed, or only bordered through a territory), but accept them as answers.
export const NOT_A_SUBJECT = new Set(["GB", "XK", "PS", "TW", "EH", "VA", "SM", "MC", "LI", "AD"]);

let cache = null;
export async function countries() {
  if (cache) return cache;
  const rows = await sparql(`SELECT ?item ?iso ?label ?title ?links (GROUP_CONCAT(DISTINCT ?alt; separator="|") AS ?alts) WHERE {
    { ?item wdt:P31 wd:Q3624078 } UNION { VALUES ?item { wd:Q35 wd:Q1246 wd:Q219060 wd:Q865 wd:Q6250 } }
    ?item wdt:P297 ?iso. FILTER NOT EXISTS { ?item wdt:P576 [] }
    OPTIONAL { ?item rdfs:label ?en FILTER(lang(?en) = "en") }
    OPTIONAL { ?item rdfs:label ?mul FILTER(lang(?mul) = "mul") }
    BIND(COALESCE(?en, ?mul) AS ?label) FILTER(BOUND(?label))
    OPTIONAL { ?item skos:altLabel ?alt FILTER(lang(?alt) = "en" || lang(?alt) = "mul") }
    ?art schema:about ?item; schema:isPartOf <https://en.wikipedia.org/>; schema:name ?title.
    ?item wikibase:sitelinks ?links } GROUP BY ?item ?iso ?label ?title ?links`);
  const byIso = new Map();
  for (const r of rows) {
    if (r.iso === "DK" && !/Q35$/.test(r.item)) continue;        // Denmark, not the Kingdom with Greenland
    const it = { qid: qid(r.item), label: r.label, title: r.title, links: Number(r.links), alts: r.alts ? r.alts.split("|") : [] };
    const a = answer(it, "thing", EXTRA[r.iso] || []);
    if (DISPLAY[r.iso]) { a.spellings = [DISPLAY[r.iso], ...a.spellings.filter(s => s !== DISPLAY[r.iso])]; a.display = DISPLAY[r.iso]; }
    a.iso = r.iso;
    if (!byIso.has(r.iso) || it.links > byIso.get(r.iso).links) byIso.set(r.iso, a);
  }
  cache = byIso;
  return byIso;
}

/** iso -> Set of iso, land borders only. */
export async function borders() {
  const map = new Map();
  const add = (a, b) => { if (a === b) return; (map.get(a) || map.set(a, new Set()).get(a)).add(b); (map.get(b) || map.set(b, new Set()).get(b)).add(a); };
  for (const r of await landBorders()) add(HELD_BY[r.code] || r.code, HELD_BY[r.bcode] || r.bcode);
  for (const [a, b] of EXTRA_BORDERS) add(a, b);
  map.delete("HK"); map.delete("MO");
  for (const s of map.values()) { s.delete("HK"); s.delete("MO"); }
  return map;
}
