// How hard a question should play, before anyone has played it.
//
// The game runs from general knowledge to hard general knowledge. A question is easy when most
// people both know the THING it's about and can come up with the ANSWER, so two measures are
// added together:
//
//   answerZipf   how common the answer is as a word, on the Zipf scale (log10 of uses per
//                billion words) in film and TV subtitles. Everyday words score 4-6, rare ones 2-3.
//                A multi-word answer is only as familiar as its rarest word; a compound missing
//                from the list ("crossbones") is scored by its parts; the easiest accepted form
//                counts ("Clue" for "Cluedo"). Numbers count as everyday (5). Answers too rare for
//                the list get null, scored as 1.5.
//   monthlyViews how many people read the topic's English Wikipedia article each month, on a
//                log10 scale (1,000 a month = 3, 100,000 = 5).
//
//   familiarity = answerZipf + log10(monthlyViews)     (roughly 5 to 11; higher is easier)
//
// Subtitle frequencies are used because they predict how familiar people find a word better than
// book corpora do (the SUBTLEX studies); pageviews because PopQA showed they track how well known
// a subject is. Both get fooled (numbers are only easy when the question bounds them; jargon can
// be built from everyday words), so those questions are placed by hand with a `tierNote`.

export const NUMBER_ZIPF = 5;
const STOP = new Set(["the", "a", "an", "of", "and", "in", "on", "his", "her"]);

/** Build a word -> Zipf lookup from a "word count" per line frequency list. */
export function makeZipf(listText) {
  const freq = new Map();
  let total = 0;
  for (const line of listText.split("\n")) {
    const [w, c] = line.trim().split(/\s+/);
    if (!w || !c) continue;
    freq.set(w, Number(c)); total += Number(c);
  }
  const word = w => {
    const c = freq.get(w) ?? (w.endsWith("s") ? freq.get(w.slice(0, -1)) : undefined);
    return c ? Math.log10((c / total) * 1e9) : null;
  };
  return word;
}

/** A word's Zipf score; an unlisted compound ("crossbones", "clownfish") scores as its rarer half. */
function wordZipf(w, zipfOfWord) {
  const z = zipfOfWord(w);
  if (z != null) return z;
  let best = null;
  // Both halves must be ordinary words (Zipf 3+, the second at least 4 letters), so a rare word
  // that happens to split ("there" + "min") isn't mistaken for a compound.
  for (let i = 3; i <= w.length - 4; i++) {
    const a = zipfOfWord(w.slice(0, i)), b = zipfOfWord(w.slice(i));
    if (a >= 3 && b >= 3) best = Math.max(best ?? -Infinity, Math.min(a, b));
  }
  return best;
}

function formZipf(form, zipfOfWord) {
  const words = String(form).toLowerCase().normalize("NFKD").replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9 ]+/g, " ").split(" ").filter(w => w && !STOP.has(w));
  if (!words.length) return null;
  let min = Infinity;
  for (const w of words) {
    const z = wordZipf(w, zipfOfWord);
    if (z == null) return null;
    min = Math.min(min, z);
  }
  return min;
}

/**
 * How familiar the answer is as a word (null if too rare to be in the list). `answer` is the main
 * answer or a list of every accepted form; the most familiar form counts.
 */
export function answerZipf(answer, zipfOfWord, isNumber = false) {
  if (isNumber) return NUMBER_ZIPF;
  let best = null;
  for (const f of [answer].flat()) {
    const z = formZipf(f, zipfOfWord);
    if (z != null && (best == null || z > best)) best = z;
  }
  return best == null ? null : Math.round(best * 100) / 100;
}

export const RARE_ZIPF = 1.5;

/**
 * For a "name one" question (several right answers, any one will do): the mean of its three most
 * familiar answers, with missing places scored as rare. One famous answer among obscure ones
 * still leaves the question fairly hard to think of; three famous answers make it easy. `answers`
 * is a list of answers, each a list of its accepted forms.
 */
export function listZipf(answers, zipfOfWord) {
  const each = answers.map(forms => answerZipf(forms, zipfOfWord) ?? RARE_ZIPF).sort((a, b) => b - a);
  while (each.length < 3) each.push(RARE_ZIPF);
  return Math.round(((each[0] + each[1] + each[2]) / 3) * 100) / 100;
}

/**
 * Answer familiarity plus topic familiarity (see the top of this file). Higher is easier.
 * Questions from the bank (scripts/build-bank.js) carry their own `familiarity`, measured on
 * pageviews of the topic and of its best-known answers, and use that instead.
 */
export function familiarity(r) {
  if (r.familiarity != null) return r.familiarity;
  return (r.answerZipf ?? RARE_ZIPF) + Math.log10(Math.max(1, r.monthlyViews || 1));
}

/** Sort order, easiest first. */
export function easierFirst(a, b) {
  return familiarity(b) - familiarity(a);
}

const median = xs => { const s = [...xs].sort((a, b) => a - b); return s.length ? (s.length % 2 ? s[(s.length - 1) / 2] : (s[s.length / 2 - 1] + s[s.length / 2]) / 2) : null; };

/**
 * How well one set of questions fits its tiers, by familiarity. Returns each tier's median
 * familiarity (hand-placed questions left out) and the questions that are a whole tier out of
 * place: easier-looking than the typical question two tiers easier, or harder-looking than the
 * typical question two tiers harder. An easy question with an answer too rare for the word list is
 * always out of place. Hand-placed questions (with a `tierNote`) are listed as `noted` instead.
 *
 * This is deliberately loose. The measures can tell "freeze" from "zugzwang", but not a famous
 * fact from an obscure one about the same everyday word ("coins"), so neighbouring tiers overlap
 * and only gross misplacements are flagged. Real difficulty comes from `npm run question-stats`.
 */
export function tierFit(questions, research, tiers) {
  const fam = q => familiarity(research[q.id] || {});
  const medians = tiers.map(t => median(questions.filter(q => q.difficulty === t && !q.tierNote).map(fam)));
  const misfits = [], noted = [];
  for (const q of questions) {
    const i = tiers.indexOf(q.difficulty), f = fam(q);
    const easier = i >= 2 && medians[i - 2] != null && f > medians[i - 2];
    const harder = (i + 2 < tiers.length && medians[i + 2] != null && f < medians[i + 2]) ||
      (i === 0 && (research[q.id] || {}).familiarity == null && (research[q.id] || {}).answerZipf == null);
    if (!easier && !harder) continue;
    (q.tierNote ? noted : misfits).push({ q, way: easier ? "easier" : "harder", familiarity: Math.round(f * 100) / 100 });
  }
  const quizMedians = tiers.map(t => median(questions.filter(q => q.difficulty === t && !q.tierNote)
    .map(q => (research[q.id] || {}).quizDifficulty).filter(d => d != null)));
  const round = m => m == null ? null : Math.round(m * 100) / 100;
  return { medians: medians.map(round), quizMedians: quizMedians.map(round), misfits, noted };
}
