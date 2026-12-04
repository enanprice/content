// How hard a question should play, before anyone has played it.
//
// Every topic is meant to be niche. What should get harder chamber by chamber is the ANSWER:
// early on an everyday word you can reason your way to ("freeze", "windows"), later a specialist
// term ("tittle", "zugzwang"). So the main measure is how common the answer is as a word:
//
//   answerZipf   word frequency on the Zipf scale (log10 of uses per billion words), from film and
//                TV subtitles. Everyday words score 4-6; rare ones 2-3. A multi-word answer is
//                only as familiar as its rarest word. Numbers count as everyday (5). Answers too
//                rare for the frequency list get null.
//   monthlyViews readership of the topic's Wikipedia article: the tie-breaker, mainly for the
//                many specialist answers that are all too rare for the frequency list.
//
// Subtitle frequencies are used because they predict how familiar people find a word better than
// book corpora do (the SUBTLEX studies). Names made of common words ("New College") fool it, so
// those are placed by hand with a `tierNote`.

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

/** The answer's familiarity as a word (null if too rare to be in the list). */
export function answerZipf(answer, zipfOfWord, isNumber = false) {
  if (isNumber) return NUMBER_ZIPF;
  const words = String(answer).toLowerCase().normalize("NFKD").replace(/[̀-ͯ]/g, "")
    .replace(/[^a-z0-9 ]+/g, " ").split(" ").filter(w => w && !STOP.has(w));
  if (!words.length) return null;
  let min = Infinity;
  for (const w of words) {
    const z = zipfOfWord(w);
    if (z == null) return null;
    min = Math.min(min, z);
  }
  return Math.round(min * 100) / 100;
}

/** Sort order, easiest first: more familiar answer, then more widely read topic. */
export function easierFirst(a, b) {
  const za = a.answerZipf ?? -1, zb = b.answerZipf ?? -1;
  if (za !== zb) return zb - za;
  return (b.monthlyViews || 0) - (a.monthlyViews || 0);
}

const median = xs => { const s = [...xs].sort((a, b) => a - b); return s.length ? (s.length % 2 ? s[(s.length - 1) / 2] : (s[s.length / 2 - 1] + s[s.length / 2]) / 2) : null; };

/**
 * How well one set of questions fits its tiers. Each question gets its rank within the set
 * (0 = easiest by the measures above); each tier's median rank should rise. Returns the medians
 * and the questions that sit outside their tier (ignoring hand-placed ones, which are listed
 * separately as `noted`).
 */
export function tierFit(questions, research, tiers) {
  const ranked = [...questions].sort((a, b) => easierFirst(research[a.id] || {}, research[b.id] || {}));
  const rank = new Map(ranked.map((q, i) => [q.id, i]));
  const medians = tiers.map(t => median(questions.filter(q => q.difficulty === t && !q.tierNote).map(q => rank.get(q.id))));
  const misfits = [], noted = [];
  for (const q of questions) {
    const i = tiers.indexOf(q.difficulty), r = rank.get(q.id);
    const easier = i > 0 && medians[i - 1] != null && r < medians[i - 1];
    const harder = i < tiers.length - 1 && medians[i + 1] != null && r > medians[i + 1];
    if (!easier && !harder) continue;
    (q.tierNote ? noted : misfits).push({ q, way: easier ? "easier" : "harder", rank: r });
  }
  return { medians, misfits, noted };
}
