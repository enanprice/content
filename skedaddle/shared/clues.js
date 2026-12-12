// The easter egg: on one or two questions a day, an answer turns up somewhere in the scenery
// (towed on a banner behind a biplane, carved into a stone or a tree, chalked on a mine prop).
// Which rounds, and which answer, are fixed by the date, so every player gets the same ones.
import { hashString, mulberry32 } from "./rng.js";
import { answerOptions } from "./match.js";

const FIRST = 3;          // never on the opening questions, which are easy anyway
const MAX_LEN = 16;       // it has to fit on a banner or a stone

/** Map of round -> the answer shown in the scenery that round, for a day's questions. */
export function cluesFor(date, questions) {
  const rand = mulberry32(hashString("clue|" + date));
  const want = rand() < 0.5 ? 1 : 2;
  const fits = questions
    .map((q, i) => ({ round: i + 1, opts: answerOptions(q).map(o => o.answer).filter(a => typeof a === "string" && a.length <= MAX_LEN) }))
    .filter(c => c.round >= FIRST && c.opts.length);
  const out = new Map();
  while (out.size < want && fits.length) {
    const c = fits.splice(Math.floor(rand() * fits.length), 1)[0];
    out.set(c.round, c.opts[Math.floor(rand() * c.opts.length)]);
  }
  return out;
}

/** The clue for one round, or null. */
export const clueFor = (date, questions, round) => cluesFor(date, questions).get(round) || null;
