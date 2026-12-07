// What other quiz writers made of a question.
//
// Classic general knowledge has been asked many times before, and that history is evidence of
// how hard it is. Each question is matched against two archives:
//
//   Jeopardy! clues, seasons 1-42 (about 540,000). The board value is the writers' own call on
//   difficulty: row 1 of the first round is the easiest, row 5 of Double Jeopardy the hardest,
//   and Final Jeopardy harder still.
//   Open Trivia DB (about 5,000). Every question is labelled easy, medium or hard.
//
// A clue counts as the same question when it has the same answer and shares either a distinctive
// word with ours (rarer than everyday vocabulary, like "Kilimanjaro") or at least half of its
// ordinary words (classics are often all everyday words: "largest planet"). Each match gets a
// level from 0 (easiest) to 1 (hardest), and `quizDifficulty` is their average. It's a rough
// measure: Jeopardy! contestants are strong, American and answer from cues we don't copy, and a
// rewording can miss its matches. But "red planet" is a $200 clue and "Lake Baikal" a $1,600
// one, and that's the kind of difference it's for.

import { normalize } from "./match.js";

const STOP = new Set("which what who whom whose where when how many much does did do the a an of in on at to for and or is was are were by with from as that this its it be been into than called name named known first made make only most more your their they there these those".split(" "));
const stem = w => (w.length > 3 && w.endsWith("s") && !w.endsWith("ss") ? w.slice(0, -1) : w);
// Words that turn up in quiz questions about anything, so sharing them says nothing.
const GENERIC = new Set("word words language country countries city state name come comes came famous known number year years used use people type kind part called".split(" "));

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
 * The difficulty level (0-1) of a Jeopardy! clue from its round, board value and air date.
 * Values doubled on 26 November 2001. Rows run 1-5 in each round; Double Jeopardy's rows are
 * placed three steps up, so its top row sits with the first round's row 4; Final Jeopardy is top.
 */
export function jeopardyLevel(round, value, airDate) {
  if (Number(round) === 3) return 1;
  const base = (Number(round) === 2 ? 2 : 1) * (String(airDate) >= "2001-11-26" ? 200 : 100);
  const row = Math.min(5, Math.max(1, Math.round(Number(value) / base))) || 3;
  return ((Number(round) === 2 ? row + 3 : row) - 1) / 8;
}
export const OPENTDB_LEVEL = { easy: 0.15, medium: 0.5, hard: 0.85 };

/**
 * Index clues by answer. `clues` is a list of { clue, answer, level }.
 * Returns a Map from normalized answer to a list of { words, level }.
 */
export function buildIndex(clues) {
  const index = new Map();
  for (const c of clues) {
    const entry = { words: new Set(normalize(c.clue).split(" ").map(stem)), level: c.level ?? null };
    for (const f of answerForms(c.answer)) {
      if (!index.has(f)) index.set(f, []);
      index.get(f).push(entry);
    }
  }
  return index;
}

/** The distinctive words in a question: not stop words or the answer, and rarer than everyday words. */
export function topicWords(q, zipfOfWord, maxZipf = 4) {
  const answerWords = new Set([q.answer, ...(q.accept || [])].flatMap(a => normalize(a).split(" ").map(stem)));
  const words = normalize(q.question).split(" ").filter(w => !STOP.has(w) && !/^\d+$/.test(w) && w.length > 2);
  return [...new Set(words.filter(w => (zipfOfWord(w) ?? 0) < maxZipf).map(stem))].filter(w => !answerWords.has(w));
}

/** Every content word in a question (not stop words, generic quiz words or the answer), stemmed. */
export function contentWords(q) {
  const answerWords = new Set([q.answer, ...(q.accept || [])].flatMap(a => normalize(a).split(" ").map(stem)));
  return [...new Set(normalize(q.question).split(" ").filter(w => !STOP.has(w) && !GENERIC.has(w) && w.length > 2 && !/^\d+$/.test(w)).map(stem))].filter(w => !answerWords.has(w));
}

/** The archived clues that ask the same thing: same answer, plus a shared rare word or half the words. */
export function matchingClues(q, index, zipfOfWord) {
  const keys = topicWords(q, zipfOfWord), words = contentWords(q);
  const need = Math.max(2, Math.ceil(words.length / 2));
  const lists = new Set();
  for (const a of [q.answer, ...(q.accept || [])]) for (const f of answerForms(a)) if (index.has(f)) lists.add(index.get(f));
  const hits = new Set();   // a clue indexed under two forms of its answer counts once
  for (const list of lists) for (const clue of list) {
    if (keys.some(k => clue.words.has(k)) || words.filter(w => clue.words.has(w)).length >= need) hits.add(clue);
  }
  return [...hits];
}

/** Fewer matches than this and there's no difficulty estimate. */
export const MIN_MATCHES = 3;

/** { timesSeen, quizDifficulty }: how often it's been asked, and how hard the writers rated it (0-1). */
export function quizHistory(q, index, zipfOfWord) {
  const levels = matchingClues(q, index, zipfOfWord).map(c => c.level).filter(l => l != null);
  const d = levels.length >= MIN_MATCHES ? levels.reduce((a, b) => a + b, 0) / levels.length : null;
  return { timesSeen: levels.length, quizDifficulty: d == null ? null : Math.round(d * 100) / 100 };
}
