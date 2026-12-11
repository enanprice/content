// Judging typed answers fairly. The same rules apply on every device: the page turns the phone's
// own autocorrect off, and this decides instead.
//
//   - Case, accents, punctuation and a leading "the/a/an" never matter.
//   - A trailing plural "s" never matters ("Incas" = "Inca").
//   - Numbers can be digits or words, with or without units: "8", "eight", "8 legs",
//     "300,000", "300 thousand", "fourteen ninety-two". Numbers must be exact (no typo slack).
//   - Typos are forgiven word by word, in proportion to each word's length: 1 slip in a word of 4-5
//     letters, 2 in 6-10, 3 beyond; a 3-letter word may only be missing (or have an extra) letter.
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
export function normalize(s) {
  let t = String(s ?? "").normalize("NFKD").replace(/[̀-ͯ]/g, "").toLowerCase();
  t = t.replace(/&/g, " and ").replace(/\+/g, " plus ").replace(/(\w)\s*-\s*$/, "$1 minus");
  t = t.replace(/['’`]/g, "").replace(/[^a-z0-9]+/g, " ").trim();
  return t.replace(/^(the|a|an) /, "");
}
const stem = w => (w.length > 3 && w.endsWith("s") && !w.endsWith("ss") ? w.slice(0, -1) : w);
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

export const tolerance = len => (len <= 3 ? 0 : len <= 6 ? 1 : len <= 11 ? 2 : 3);
const wordTolerance = n => (n <= 2 ? 0 : n <= 5 ? 1 : n <= 10 ? 2 : 3);
const words = s => normalize(s).split(" ").filter(Boolean).map(stem);

/** The one slip was at the very start: a missing first letter, or the first two swapped. */
const slipAtStart = (t, g) => t === g.slice(1) || (t.length === g.length && t[0] === g[1] && t[1] === g[0] && t.slice(2) === g.slice(2));

/** Slips needed to turn the typed word into the right one, or null if it's a different word. */
function wordSlips(t, g, alone) {
  if (t === g) return 0;
  if (/\d/.test(g) || /^[ivxlc]+$/.test(g) && g.length <= 4 && !alone) return null;   // "Henry VII" is not "Henry VIII"
  const d = distance(t, g);
  if (g.length <= 2) return !alone && d === 1 && t.length === g.length ? 1 : null;       // "de Vinci": a small joining word in a longer name
  if (g.length === 3) return d === 1 && t.length !== 3 && t[0] === g[0] ? 1 : null;      // a missing or extra letter only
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
    return { correct: hit, exact: hit, matched: hit ? q.answer : null };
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

export function judgeAny(input, q) {
  const short = surnames(q);
  const opts = answerOptions(q).map(o => ({ ...o, accept: short.has(o.answer) ? [...o.accept, short.get(o.answer)] : o.accept, reject: q.reject }));
  let fuzzy = null;
  for (const o of opts) {
    const v = judge(input, o);
    if (v.correct && v.exact) return { correct: true, exact: true, matched: o.answer };
    if (v.correct && !fuzzy) fuzzy = { correct: true, exact: false, matched: o.answer };
  }
  return fuzzy || { correct: false, exact: false, matched: null };
}
