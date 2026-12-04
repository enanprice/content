// Has this question been asked a thousand times before?
//
// The owner wants general knowledge, but not the questions everyone has already heard (the
// Eiffel Tower's city, the largest planet). This checks each question against big archives of
// existing trivia: every Jeopardy! clue from 42 seasons (about 540,000) and every question in
// Open Trivia DB. A clue counts as the same question when it has the same answer AND shares
// either a distinctive word with ours (rarer than everyday vocabulary, like "Ferrari" or
// "marzipan") or at least half of its content words, and at least two (clichés are often all
// everyday words: "largest planet", "bones in the body"). It's a rough test: a rewording with different words slips past,
// and two different facts about the same thing count as one. But a question that turns up
// dozens of times is worn out, whatever the wording.

import { normalize } from "./match.js";

const STOP = new Set("which what who whom whose where when how many much does did do the a an of in on at to for and or is was are were by with from as that this its it be been into than called name named known first made make only most more your their they there these those".split(" "));
const stem = w => (w.length > 3 && w.endsWith("s") && !w.endsWith("ss") ? w.slice(0, -1) : w);

/** Every way a clue's answer might be written: "(Albert) Einstein" -> ["albert einstein", "einstein"]. */
export function answerForms(text) {
  const raw = String(text ?? "").replace(/\\/g, "");
  const forms = new Set();
  const add = s => { const n = normalize(s).split(" ").map(stem).join(" "); if (n) forms.add(n); };
  add(raw.replace(/[()[\]]/g, " "));
  add(raw.replace(/\([^)]*\)|\[[^\]]*\]/g, " "));
  for (const part of raw.split(/\s+(?:or|\/)\s+|\s*\/\s*/)) if (part !== raw) add(part.replace(/[()[\]]/g, " "));
  return [...forms];
}

/**
 * Index clues by answer. `clues` is a list of { clue, answer } (question text and its answer).
 * Returns a Map from normalized answer to a list of word sets.
 */
export function buildIndex(clues) {
  const index = new Map();
  for (const c of clues) {
    const words = new Set(normalize(c.clue).split(" ").map(stem));
    for (const f of answerForms(c.answer)) {
      if (!index.has(f)) index.set(f, []);
      index.get(f).push(words);
    }
  }
  return index;
}

/**
 * The distinctive words in a question: not stop words, not part of the answer, and rarer than
 * everyday vocabulary (Zipf below `maxZipf`, or not in the frequency list at all).
 */
export function topicWords(q, zipfOfWord, maxZipf = 4) {
  const answerWords = new Set([q.answer, ...(q.accept || [])].flatMap(a => normalize(a).split(" ").map(stem)));
  const words = normalize(q.question).split(" ").filter(w => !STOP.has(w) && !/^\d+$/.test(w) && w.length > 2);
  return [...new Set(words.filter(w => (zipfOfWord(w) ?? 0) < maxZipf).map(stem))].filter(w => !answerWords.has(w));
}

// Words that turn up in quiz questions about anything, so sharing them says nothing.
const GENERIC = new Set("word words language country countries city state name come comes came famous known number year years used use people type kind part called".split(" "));

/** Every content word in a question (not stop words, generic quiz words or the answer), stemmed. */
export function contentWords(q) {
  const answerWords = new Set([q.answer, ...(q.accept || [])].flatMap(a => normalize(a).split(" ").map(stem)));
  return [...new Set(normalize(q.question).split(" ").filter(w => !STOP.has(w) && !GENERIC.has(w) && w.length > 2 && !/^\d+$/.test(w)).map(stem))].filter(w => !answerWords.has(w));
}

/**
 * How many archived clues share this question's answer and either one of its distinctive words
 * or at least half (and at least two) of its content words.
 */
export function timesSeen(q, index, zipfOfWord) {
  const keys = topicWords(q, zipfOfWord), words = contentWords(q);
  const need = Math.max(2, Math.ceil(words.length / 2));   // at least half the question's words
  const lists = new Set();
  for (const a of [q.answer, ...(q.accept || [])]) for (const f of answerForms(a)) if (index.has(f)) lists.add(index.get(f));
  const hits = new Set();   // a clue indexed under two forms of its answer counts once
  for (const list of lists) for (const clue of list) {
    if (keys.some(k => clue.has(k)) || words.filter(w => clue.has(w)).length >= need) hits.add(clue);
  }
  return hits.size;
}

/** Above this many matches, a question counts as one people have seen too often. */
export const WORN = 5;
