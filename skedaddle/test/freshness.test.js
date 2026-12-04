import { test } from "node:test";
import assert from "node:assert/strict";
import { answerForms, buildIndex, timesSeen, topicWords } from "../shared/freshness.js";
import { answerZipf, familiarity, tierFit } from "../shared/difficulty.js";

// A toy word list: everyday words score high, rare ones low or not at all.
const Z = { city: 5.5, tower: 4.6, built: 4.8, paris: 4.4, which: 6.5, eiffel: 2.5, cross: 4.6, bones: 4.3, clown: 3.8, fish: 4.7, there: 6.4, min: 3.4, sea: 4.6, horse: 4.9 };
const zipf = w => Z[w] ?? null;

test("archive answers are read in all their forms", () => {
  assert.deepEqual(answerForms("(Albert) Einstein").sort(), ["albert einstein", "einstein"]);
  assert.deepEqual(answerForms("the Moon"), ["moon"]);
  assert.ok(answerForms("Clue / Cluedo").includes("cluedo"));
});

test("a question counts as seen when an archived clue shares its answer and a rare word", () => {
  const index = buildIndex([
    { clue: "Gustave's iron tower, the Eiffel, is in this city", answer: "Paris" },
    { clue: "Eiffel designed it for the 1889 fair in this capital", answer: "Paris" },
    { clue: "City of light", answer: "Paris" },                       // same answer, no shared rare word
    { clue: "The Eiffel Tower's designer", answer: "Gustave Eiffel" } // shared word, different answer
  ]);
  const q = { question: "In which city was the Eiffel Tower built?", answer: "Paris" };
  assert.deepEqual(topicWords(q, zipf), ["eiffel"]);
  assert.equal(timesSeen(q, index, zipf), 2);
  assert.equal(timesSeen({ question: "Which city?", answer: "Paris" }, index, zipf), 0, "no rare word, nothing to match on");
});

test("answer familiarity uses the easiest accepted form and reads compounds by their parts", () => {
  assert.equal(answerZipf(["Crossbones"], zipf), 4.3);
  assert.equal(answerZipf(["Clownfish"], zipf), 3.8);
  assert.equal(answerZipf(["Theremin"], zipf), null, "'there' + 'min' is not a compound");
  assert.equal(answerZipf(["Seahorse", "Sea horse"], zipf), 4.6);
  assert.equal(answerZipf("13", zipf, true), 5);
});

test("familiarity adds answer and topic, and only whole-tier misplacements are flagged", () => {
  assert.equal(familiarity({ answerZipf: 5, monthlyViews: 10000 }), 9);
  assert.equal(familiarity({ answerZipf: null, monthlyViews: 1000 }), 4.5);
  const tiers = ["easy", "medium", "hard", "brutal"];
  const qs = [], research = {};
  tiers.forEach((t, i) => { for (let k = 0; k < 3; k++) { const id = `${t}${k}`; qs.push({ id, difficulty: t }); research[id] = { answerZipf: 5 - i, monthlyViews: 10000 }; } });
  assert.deepEqual(tierFit(qs, research, tiers).misfits, []);
  research.brutal0 = { answerZipf: 5, monthlyViews: 100000 };      // looks easier than a typical medium question
  research.medium0 = { answerZipf: 4.5, monthlyViews: 10000 };     // a bit easier than its tier: fine
  const fit = tierFit(qs, research, tiers);
  assert.deepEqual(fit.misfits.map(m => [m.q.id, m.way]), [["brutal0", "easier"]]);
  qs.find(q => q.id === "brutal0").tierNote = "placed by hand";
  assert.deepEqual(tierFit(qs, research, tiers).noted.map(m => m.q.id), ["brutal0"]);
});
