// Judging typed answers fairly. The same rules apply on every device: the page turns the phone's
// own autocorrect off, and this decides instead.
//
//   - Case, accents, punctuation and a leading "the/a/an" never matter.
//   - A trailing plural "s" never matters ("Incas" = "Inca").
//   - Numbers can be digits or words, with or without units: "8", "eight", "8 legs",
//     "300,000", "300 thousand", "fourteen ninety-two". Numbers must be exact (no typo slack).
//   - Typos are forgiven word by word, in proportion to each word's length: 1 slip in a word of 4-5
//     letters, 2 in 6-10, 3 beyond; a 3-letter word may only be missing a letter.
//     Swapped neighbours count as one slip, and so does a missing or swapped FIRST letter in a
//     word of 5+ letters ("rgentina", "rAgentina"). Otherwise a word must start with the right letter.
//   - A whole word that isn't recognised is never forgiven: "Bob Dyson" is not "Bob Dylan", even
//     though only two letters differ. Roman numerals and numbers inside names must be exact.
//   - In a name of several words, any single slip is forgiven if everything else is exact.
//   - Spaces in the wrong place are fine ("mc donald"), with at most one slip on top.
//   - Each question can list `accept` (other right answers) and `reject` (near misses that are
//     wrong). If what you typed is at least as close to a rejected answer as to a right one, it's wrong.

export const MAX_ANSWER_LENGTH = 60;

const SMALL = { zero: 0, nought: 0, oh: 0, one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8, nine: 9,
  ten: 10, eleven: 11, twelve: 12, thirteen: 13, fourteen: 14, fifteen: 15, sixteen: 16, seventeen: 17, eighteen: 18, nineteen: 19 };
const TENS = { twenty: 20, thirty: 30, forty: 40, fourty: 40, fifty: 50, sixty: 60, seventy: 70, eighty: 80, ninety: 90 };
const SCALES = { hundred: 100, thousand: 1e3, million: 1e6, billion: 1e9 };
const NUMBER_WORD = w => w in SMALL || w in TENS || w in SCALES || w === "and" || w === "a";

/** Lower-case, strip accents and punctuation, drop a leading article. */
// Answer lists are normalised over and over (every guess is compared with every answer), so results
// are remembered. The cache is cleared when it gets big, so it can't grow without limit.
const normCache = new Map();
export function normalize(s) {
  const key = String(s ?? "");
  let v = normCache.get(key);
  if (v === undefined) {
    if (normCache.size > 50000) normCache.clear();
    v = normalizeRaw(key);
    normCache.set(key, v);
  }
  return v;
}
function normalizeRaw(s) {
  let t = String(s ?? "").normalize("NFKD").replace(/[̀-ͯ]/g, "").toLowerCase();
  t = t.replace(/&/g, " and ").replace(/\+/g, " plus ").replace(/(\w)\s*-\s*$/, "$1 minus").replace(/ ['’]?n['’]? /g, " and ");
  t = t.replace(/['’`]/g, "").replace(/[^a-z0-9]+/g, " ").trim();
  return t.replace(/^(the|a|an) /, "");
}
// Plurals: berries -> berry, boxes -> box, matches -> match, dogs -> dog (not "glass" or "bus").
const IRREGULAR = { mice: "mouse", geese: "goose", wolves: "wolf", oxen: "ox", men: "man", women: "woman", children: "child",
  feet: "foot", teeth: "tooth", knives: "knife", leaves: "leaf", wives: "wife", lives: "life", loaves: "loaf", halves: "half",
  calves: "calf", shelves: "shelf", thieves: "thief", elves: "elf", dwarves: "dwarf", scarves: "scarf", hooves: "hoof",
  lice: "louse" };   // not the Latin ones (cacti, fungi): a quiz may ask for exactly that plural
const stem = w => IRREGULAR[w] || (w.length <= 3 ? w
  : w.length > 4 && w.endsWith("ies") ? w.slice(0, -3) + "y"
  : /(ch|sh|x|ss|z)es$/.test(w) ? w.slice(0, -2)
  : w.endsWith("s") && !w.endsWith("ss") && !w.endsWith("us") ? w.slice(0, -1) : w);
/** Spelt the way it sounds: "Filipines" and "Philippines", "Cardashian" and "Kardashian" share a key. */
const sound = t => t.replace(/ch/g, "ç").replace(/ph/g, "f").replace(/ck/g, "k").replace(/q/g, "k").replace(/c(?=[eiy])/g, "s").replace(/c/g, "k")
  .replace(/z/g, "s").replace(/y/g, "i").replace(/([wrgk])h/g, "$1").replace(/(.)\1+/g, "$1");
const squash = t => t.split(" ").map(stem).join("");

/** Parse number words and digits. Returns null unless every token is part of one number. */
function parseTokens(tokens) {
  let total = 0, current = 0, last = null, seen = false;
  for (const tok of tokens) {
    if (tok === "and") continue;
    if (/^\d+(\.\d+)?$/.test(tok)) {
      if (last === "num" || last === "small" || last === "tens") return null;
      current += Number(tok); last = "num"; seen = true;
    } else if (tok in SMALL) {
      if (last === "num" || last === "small" || (last === "tens" && SMALL[tok] >= 10)) return null;
      current += SMALL[tok]; last = "small"; seen = true;
    } else if (tok in TENS) {
      if (last === "num" || last === "small" || last === "tens") return null;
      current += TENS[tok]; last = "tens"; seen = true;
    } else if (tok === "a" && last === null) {
      current = 1; last = "small"; seen = true;      // "a hundred"
    } else if (tok === "hundred") {
      current = (current || 1) * 100; last = "scale"; seen = true;
    } else if (tok in SCALES) {
      total += (current || 1) * SCALES[tok]; current = 0; last = "scale"; seen = true;
    } else return null;
  }
  return seen ? total + current : null;
}

/** "1989", "nineteen eighty-nine", "fourteen ninety two", "300,000", "300 thousand", "eight". */
export function parseNumber(s, { strict = false } = {}) {
  let t = String(s ?? "").toLowerCase().replace(/(\d)[,\s](?=\d{3}(\D|$))/g, "$1").replace(/-/g, " ");
  let tokens = t.match(/\d+(?:\.\d+)?|[a-z]+/g) || [];
  if (strict && tokens.some(w => !/^\d/.test(w) && !NUMBER_WORD(w))) return null;
  // Keep only number words; "a" only counts in "a hundred", "a thousand"...
  tokens = tokens.filter((w, i, all) => /^\d/.test(w) || (w === "a" ? all[i + 1] in SCALES : NUMBER_WORD(w)));
  const whole = parseTokens(tokens);
  if (whole != null) return whole;
  // Years said in two halves: "nineteen eighty nine", "fourteen ninety two", "nineteen oh five".
  for (let k = 1; k < tokens.length; k++) {
    const a = parseTokens(tokens.slice(0, k));
    let rest = tokens.slice(k), oh = rest[0] === "oh" || rest[0] === "o";
    if (oh) rest = rest.slice(1);
    const b = parseTokens(rest);
    if (a != null && b != null && a >= 10 && a <= 99 && b >= 0 && b <= (oh ? 9 : 99) && !rest.includes("hundred")) return a * 100 + b;
  }
  return null;
}

/** Optimal string alignment distance (Levenshtein plus adjacent swaps). */
export function distance(a, b) {
  const m = a.length, n = b.length;
  if (!m) return n; if (!n) return m;
  let prev2 = null, prev = Array.from({ length: n + 1 }, (_, j) => j);
  for (let i = 1; i <= m; i++) {
    const cur = [i];
    for (let j = 1; j <= n; j++) {
      const cost = a[i - 1] === b[j - 1] ? 0 : 1;
      let v = Math.min(prev[j] + 1, cur[j - 1] + 1, prev[j - 1] + cost);
      if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) v = Math.min(v, prev2[j - 2] + 1);
      cur.push(v);
    }
    prev2 = prev; prev = cur;
  }
  return prev[n];
}

// How many slips a word of this length forgives. Kept generous: wrong guesses are free, so a typo
// should never cost a player who clearly knew the answer.
export const tolerance = len => (len <= 3 ? 0 : len <= 6 ? 1 : len <= 10 ? 2 : len <= 14 ? 3 : 4);
const wordTolerance = n => (n <= 3 ? 0 : n <= 6 ? 1 : n <= 10 ? 2 : 3);
const wordCache = new Map();
const words = s => {
  let v = wordCache.get(s);
  if (!v) { if (wordCache.size > 50000) wordCache.clear(); v = normalize(s).split(" ").filter(Boolean).map(stem); wordCache.set(s, v); }
  return v;
};

/** The one slip was at the very start: a missing first letter, or the first two swapped. */
const slipAtStart = (t, g) => t === g.slice(1) || (t.length === g.length && t[0] === g[1] && t[1] === g[0] && t.slice(2) === g.slice(2));

/** Slips needed to turn the typed word into the right one, or null if it's a different word. */
function wordSlips(t, g, alone) {
  if (t === g) return 0;
  if (/\d/.test(g) || /^[ivxlc]+$/.test(g) && g.length <= 4 && !alone) return null;   // "Henry VII" is not "Henry VIII"
  const d = distance(t, g);
  if (g.length <= 2) return !alone && d === 1 && t.length === g.length ? 1 : null;       // "de Vinci": a small joining word in a longer name
  if (g.length === 3) return (d === 1 && t.length === 2 && t[0] === g[0]) || (t.length === 3 && t[0] === g[0] && t[1] === g[2] && t[2] === g[1]) ? 1 : null;  // a missing letter or a swap ("dgo"), not a different word ("dink" isn't "DNK")
  if (g.length >= 5 && sound(t) === sound(g)) return Math.min(d, 1);
  if (d > wordTolerance(g.length)) return null;
  if (t[0] === g[0]) return d;
  return g.length >= 5 && d === 1 && slipAtStart(t, g) ? 1 : null;
}

/** How many slips separate what was typed from a right answer, or null if it isn't that answer. */
export function slips(input, answer) {
  const tw = words(input), gw = words(answer);
  if (!tw.length || !gw.length) return null;
  const t = tw.join(""), g = gw.join("");
  if (t === g) return 0;
  const numbered = w => w.some(x => /\d/.test(x) || /^[ivxlc]+$/.test(x) && x.length <= 4);   // "Henry VII" is not "Henry VIII"
  if (g.length >= 5 && !numbered(gw) && !numbered(tw) && sound(t) === sound(g)) return 1;
  if (tw.length === gw.length) {
    let sum = 0, loose = 0, anchored = false;
    for (let i = 0; i < gw.length; i++) {
      const d = wordSlips(tw[i], gw[i], gw.length === 1);
      if (d === 0 && gw[i].length >= 3) anchored = true;
      if (d != null) { sum += d; continue; }
      // In a longer name, one slip the word rules wouldn't allow on their own ("John Xyler",
      // "Com Lxg") still counts, as long as it's the only slip and the rest is typed exactly.
      if (gw.length > 1 && !/\d|^[ivxlc]+$/.test(gw[i]) && distance(tw[i], gw[i]) === 1) { loose++; continue; }
      return null;
    }
    if (loose) return loose === 1 && sum === 0 && anchored ? 1 : null;
    return sum <= Math.max(1, tolerance(g.length)) ? sum : null;
  }
  if (numbered(tw) !== numbered(gw)) return null;   // "Elizabeth I" is not "Elizabeth" with a slip
  // The spaces are somewhere else ("mc donald", "ulaanbatar"): allow one slip on top, no more.
  if (g.length < 4 || t.replace(/\D/g, "") !== g.replace(/\D/g, "")) return null;   // numbers in it must still be exact
  const plain = x => normalize(x).replace(/ /g, "");
  const d = Math.min(distance(t, g), distance(plain(input), plain(answer)));
  return d <= 1 && (t[0] === g[0] || slipAtStart(t, g)) ? d : null;
}

/** Is this question's answer a number? (Its main answer reads as nothing but a number.) */
export const numericAnswer = q => parseNumber(q.answer, { strict: true });

/**
 * Judge a typed answer. Returns { correct, exact, matched } where `matched` is the accepted form
 * it was counted as (useful for "Counted as Tokyo" feedback).
 */
export function judge(input, q) {
  const raw = String(input ?? "").slice(0, MAX_ANSWER_LENGTH);
  const goods = [q.answer, ...(q.accept || [])], bads = q.reject || [];
  const target = numericAnswer(q);
  if (target != null) {
    const got = parseNumber(raw);
    const nums = goods.map(g => parseNumber(g, { strict: true })).filter(v => v != null);
    const hit = got != null && nums.some(v => Math.abs(v - got) < 1e-9);
    if (hit) return { correct: true, exact: true, matched: q.answer };
    // Words listed alongside a number still count as typed ("El" with "Eleven"), and so do number
    // words spelt out ("one-eighty" for 180), but a number is never fuzzy: 17 is not 71.
    const words = goods.filter(g => parseNumber(g, { strict: true }) == null);
    if (!words.length) return { correct: false, exact: false, matched: null };
    const v = judge(raw, { answer: words[0], accept: words.slice(1), reject: bads });
    return v.correct ? { ...v, matched: q.answer } : v;
  }
  const t = squash(normalize(raw));
  if (!t) return { correct: false, exact: false, matched: null };
  const goodForms = goods.map(g => ({ g, s: squash(normalize(g)) })).filter(x => x.s);
  const badForms = bads.map(b => squash(normalize(b))).filter(Boolean);
  const exact = goodForms.find(x => x.s === t);
  if (exact) return { correct: true, exact: true, matched: q.answer };
  if (badForms.includes(t)) return { correct: false, exact: true, matched: null };
  let best = null;
  for (const x of goodForms) {
    const d = slips(raw, x.g);
    if (d != null && (!best || d < best.d)) best = { d, g: x.g };
  }
  if (!best) return { correct: false, exact: false, matched: null };
  // A near miss that is just as close to a known wrong answer doesn't get the benefit of the doubt.
  // Only wrong answers sharing the first letter compete, by the same rule as typos: "panagram" is
  // a misspelt "pangram", not a misspelt "anagram".
  if (bads.some(b => { const d = slips(raw, b); return d != null && d <= best.d; })) return { correct: false, exact: false, matched: null };
  return { correct: true, exact: false, matched: q.answer };
}

/**
 * "Name one" questions list many right answers in `answers`: each is a string, or a list whose
 * first item is shown and the rest are other accepted spellings (["Côte d'Ivoire", "Ivory Coast"]).
 * Returns them as [{ answer, accept }]. A classic question is just one option.
 */
export function answerOptions(q) {
  if (Array.isArray(q.answers)) return q.answers.map(a => Array.isArray(a) ? { answer: a[0], accept: a.slice(1) } : { answer: a, accept: [] });
  return [{ answer: q.answer, accept: q.accept || [] }];
}

/** The answer to show for a question: its main answer, or the first of its answers. */
export const displayAnswer = q => answerOptions(q)[0].answer;

/**
 * Judge a guess against every right answer. An exact match with any of them wins; otherwise the
 * first forgiven typo does (by the same rules as `judge`, including `reject`). `matched` is the
 * answer it counted as, so "name a planet" -> "mrs" reports "Mars".
 */
// Questions whose answers are people: a surname on its own counts ("Gilmour" for a member of Pink
// Floyd), as long as no other answer shares it ("Gallagher" names two members of Oasis, so not).
const PEOPLE = /\b(member|winner|prime minister|president|actor|actress|director|champion|king|queen|monarch|pope|minister|archbishop|presenter|singer|founder|co-founder|player|manager|chancellor|leader|composer|author|writer|poet|painter|scientist|astronaut|footballer|cricketer|golfer|driver|apostle|beatle|judge|wife|husband|captain)s?\b/i;
// Last words that are ordinary words, not surnames ("Invisible Woman", "Human Torch").
const GENERIC = new Set(["woman", "man", "girl", "boy", "king", "queen", "kingdom", "states", "arabia", "republic", "island", "islands", "torch", "thing", "fantastic", "junior", "senior", "state"]);
const looksLikeName = a => /^[A-Z][\p{L}'.-]+( [A-Z][\p{L}'.-]+){1,3}$/u.test(a) && !/\d/.test(a);
export function surnames(q) {
  const opts = answerOptions(q);
  // Only what the question asks for counts, not who it's about: "A book by Stephen King" isn't about kings.
  const head = String(q.question || "").split(/ (?:by|of|in|from|starring|for|on|with|at|since|before|after|who|whose|that) /)[0];
  if (!PEOPLE.test(head) || /member (state|nation|country)|permanent member/i.test(head) || !Array.isArray(q.answers)) return new Map();
  const last = o => looksLikeName(o.answer) ? o.answer.split(" ").at(-1) : null;
  const counts = new Map(), full = new Set();
  for (const o of opts) {
    for (const a of [o.answer, ...o.accept]) full.add(squash(normalize(a)));
    const l = last(o); if (l) { const k = squash(normalize(l)); counts.set(k, (counts.get(k) || 0) + 1); }
  }
  const out = new Map();
  for (const o of opts) {
    const l = last(o); if (!l) continue;
    const k = squash(normalize(l));
    if (k.length >= 4 && counts.get(k) === 1 && !full.has(k) && !GENERIC.has(k) && !/^[ivxlc]+$/.test(k)) out.set(o.answer, l);
  }
  return out;
}

// Words people add or leave off a name: "Everest" for Mount Everest, "Tottenham" for Tottenham
// Hotspur, "Thames" for River Thames. The short form counts when it points to only one answer.
const LEAD = new Set(["mount", "mt", "river", "lake", "loch", "saint", "st", "sir", "dame", "lord", "lady", "cape", "isle", "battle", "siege", "of"]);
const TRAIL = new Set(["river", "island", "islands", "mountain", "mountains", "city", "united", "utd", "town", "county", "fc", "afc", "rovers", "athletic", "wanderers", "albion", "hotspur", "rangers", "castle", "abbey", "cathedral"]);
function trimWords(w, lead, trail) {
  let a = 0, b = w.length;
  while (a < b - 1 && lead.has(w[a])) a++;
  while (b > a + 1 && trail.has(w[b - 1])) b--;
  return w.slice(a, b);
}
export function shortForms(q) {
  const opts = answerOptions(q), out = new Map();
  if (opts.length < 2) return out;
  const full = new Set(), owner = new Map();
  for (const o of opts) for (const a of [o.answer, ...o.accept]) full.add(squash(normalize(a)));
  for (const o of opts) for (const a of [o.answer]) {   // from the main name only: "Lion City" is a nickname for Singapore, not "Lion"
    const w = normalize(a).split(" ").filter(Boolean);
    const short = trimWords(w, LEAD, TRAIL).join(" ");
    if (short.length < 4 || short === w.join(" ")) continue;
    const k = squash(short);
    owner.set(k, owner.has(k) && owner.get(k).o !== o ? { o: null } : { o, short });
  }
  for (const [k, v] of owner) if (v.o && !full.has(k)) out.set(v.o.answer, [...(out.get(v.o.answer) || []), v.short]);
  return out;
}
// Kings, popes and sequels: "George the Sixth", "George 6" and "King George VI" are all "George VI".
const ROMAN = ["", "i", "ii", "iii", "iv", "v", "vi", "vii", "viii", "ix", "x", "xi", "xii", "xiii", "xiv", "xv", "xvi", "xvii", "xviii", "xix", "xx", "xxi", "xxii", "xxiii"];
const NTH = ["", "first", "second", "third", "fourth", "fifth", "sixth", "seventh", "eighth", "ninth", "tenth", "eleventh", "twelfth", "thirteenth", "fourteenth", "fifteenth", "sixteenth"];
const TITLES = new Set(["king", "queen", "pope", "emperor", "empress", "tsar"]);
const regnal = a => /^\S.* [IVX]+$/.test(a);
function toRoman(w) {
  const last = w.at(-1), n = /^\d{1,2}(st|nd|rd|th)?$/.test(last) ? parseInt(last, 10) : NTH.indexOf(last);
  if (w.length < 2 || !(n > 0 && ROMAN[n])) return w;
  const name = w.slice(0, -1); if (name.length > 1 && name.at(-1) === "the") name.pop();
  return [...name, ROMAN[n]];
}
// Words players tack on that aren't part of the name: "pug dog", "thames river", "nike brand".
const FILLER = new Set(["dog", "dogs", "breed", "cat", "bird", "fish", "tree", "flower", "plant", "river", "mountain", "lake",
  "city", "town", "country", "island", "brand", "company", "film", "movie", "game", "band", "group", "team", "club", "car", "sport", "fc"]);

// Everything about a question that doesn't depend on the guess, worked out once per question:
// lists can run to 1,000+ answers, and the game server judges every guess against them.
const prepared = new WeakMap();
function prep(q) {
  let p = prepared.get(q);
  if (p) return p;
  const short = surnames(q), trimmed = shortForms(q);
  const opts = answerOptions(q).map(o => {
    // Trimmed short forms ("Everest") count only when typed exactly; typos are judged against the full names.
    const accept = [...o.accept, ...(short.has(o.answer) ? [short.get(o.answer)] : []), ...(trimmed.get(o.answer) || [])];
    const raw = [o.answer, ...o.accept, ...(short.has(o.answer) ? [short.get(o.answer)] : [])];
    return { answer: o.answer, accept, reject: q.reject, numeric: numericAnswer(o) != null,
      forms: raw.map(f => ({ f, len: squash(normalize(f)).length })) };
  });
  const exact = new Map();
  opts.forEach(o => { if (!o.numeric) for (const f of [o.answer, ...o.accept]) { const k = squash(normalize(f)); if (k && !exact.has(k)) exact.set(k, o); } });
  const bad = new Set((q.reject || []).map(b => squash(normalize(b))).filter(Boolean));
  const asked = normalize(q.question || "").split(" ").filter(x => x.length >= 3), named = new Set([...asked, ...asked.map(stem)]);
  // The question already said "knot", so "reef" is as good as "reef knot"; and a king's name does without his number.
  const less = a => { const w = normalize(a).split(" ").filter(Boolean); let n = w.length; while (n > 1 && (named.has(w[n - 1]) || named.has(stem(w[n - 1])))) n--; return n < w.length ? w.slice(0, n).join(" ") : null; };
  for (const b of q.reject || []) { const s = less(b), k = s && squash(s); if (k && k.length >= 3 && !exact.has(k)) bad.add(k); }
  const crown = PEOPLE.test(q.question || "");
  for (const o of opts) if (!o.numeric) for (const f of [o.answer, ...o.accept]) for (const s of [less(f), crown && regnal(f) ? f.replace(/ [IVX]+$/, "") : null]) {
    const k = s && squash(normalize(s)); if (!k || k.length < 3 || exact.has(k) || bad.has(k)) continue;
    exact.set(k, o); if (k.length >= 5) o.forms.push({ f: s, len: k.length });
  }
  p = { opts, exact, bad, named, regnal: opts.some(o => [o.answer, ...o.accept].some(regnal)) };
  prepared.set(q, p);
  return p;
}

export function judgeAny(input, q) {
  const P = prep(q);
  const whole = squash(normalize(String(input ?? "").slice(0, MAX_ANSWER_LENGTH)));
  if (P.exact.has(whole)) return { correct: true, exact: true, matched: P.exact.get(whole).answer };
  if (P.bad.has(whole)) return { correct: false, exact: true, matched: null };   // a listed wrong answer stays wrong, however it's trimmed
  const tries = [input];
  const w = normalize(input).split(" ").filter(Boolean), cut = trimWords(w, FILLER, FILLER);
  if (cut.length < w.length && cut.join("").length >= 3) tries.push(cut.join(" "));
  const ABBR = { utd: "united", mt: "mount", st: "saint", ft: "fort", pt: "port", intl: "international", univ: "university", ms: "microsoft" };
  if (w.some(x => x in ABBR)) tries.push(w.map(x => ABBR[x] || x).join(" "));
  const said = new Set([...P.named, "of"]);
  for (const x of [trimWords(w, said, new Set()), trimWords(w, said, said)])   // "Ford Fiesta" when the question already says Ford, "cheese sauce" when it says sauce
    if (x.length < w.length && x.join("").length >= 3) tries.push(x.join(" "));
  const crowned = P.regnal ? toRoman(w) : w, plain = trimWords(crowned, TITLES, new Set()).join(" ");
  if (plain !== w.join(" ")) tries.push(crowned.join(" "), plain);
  const bare = trimWords(w, LEAD, TRAIL);   // "Mt Everest" -> "Everest", which the trimmed answers accept
  if (bare.length < w.length && bare.join("").length >= 4) tries.push(bare.join(" "));
  const seen = new Set();
  for (let i = tries.length - 1; i >= 0; i--) { const k = squash(normalize(tries[i])); if (seen.has(k)) tries.splice(i, 1); else seen.add(k); }
  for (const t of tries.slice(1)) {
    const k = squash(normalize(t));
    if (P.bad.has(k)) return { correct: false, exact: true, matched: null };
    if (P.exact.has(k)) return { correct: true, exact: true, matched: P.exact.get(k).answer };
  }
  // Typos are forgiven on what was typed (and with filler words like "dog" removed), not on the
  // abbreviated or trimmed rewrites, which must match exactly: stacking both lets "Jane" become St James's.
  const fuzzyTries = [input, ...(cut.length < w.length && cut.join("").length >= 3 ? [cut.join(" ")] : []), ...(plain !== w.join(" ") ? [plain] : [])];
  for (const t of fuzzyTries) {
    const len = squash(normalize(t)).length;
    let best = null;
    for (const o of P.opts) {
      if (o.numeric) {   // numbers have their own rules (never fuzzy); there are only ever a few
        const v = judge(t, o);
        if (v.correct) return { correct: true, exact: v.exact, matched: o.answer };
        continue;
      }
      for (const { f, len: l } of o.forms) {
        // Only answers of about the right length can be a typo of this guess: no more letters added or
        // lost than that answer's typo allowance (plus one for a plural or a space).
        if (Math.abs(l - len) > Math.max(1, tolerance(l)) + 1) continue;
        const d = slips(t, f);
        if (d != null && (!best || d < best.d)) best = { d, o };
      }
    }
    // A near miss that is just as close to a known wrong answer doesn't get the benefit of the doubt.
    if (best && !(q.reject || []).some(b => { const d = slips(t, b); return d != null && d <= best.d; })) {
      return { correct: true, exact: false, matched: best.o.answer };
    }
    if (best) return { correct: false, exact: false, matched: null };
  }
  return { correct: false, exact: false, matched: null };
}
