import { test } from "node:test";
import assert from "node:assert/strict";
import { DAYS, PRACTICE } from "./helpers.js";
import { questionsForDate, validateAll, validateDay, publicPool } from "../shared/questions.js";
import { seededShuffle } from "../shared/rng.js";
import { londonDate } from "../shared/date.js";
import { CONFIG } from "../shared/config.js";
import { tierFit } from "../shared/difficulty.js";
import { loadAllDays, loadPractice } from "../server/questions-store.js";
import { readFileSync } from "node:fs";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");

test("the seeded question files are valid", () => {
  assert.deepEqual(validateAll(DAYS), []);
});

test("the real question files are valid, sourced, fact-checked and get harder chamber by chamber", () => {
  const dir = join(ROOT, "data");
  const days = loadAllDays(join(dir, "questions")), practice = loadPractice(join(dir, "practice.json"));
  assert.deepEqual(validateAll(days), []);
  const research = JSON.parse(readFileSync(join(dir, "research.json"), "utf8"));
  const tiers = CONFIG.TIERS.map(t => t.name);
  for (const qs of [...Object.values(days), practice]) {
    // Days dealt from the open bank (scripts/deal-open.js) carry their own evidence: list answers
    // drawn from several sources (research_notes/Open trivia question bank*/) and an ease averaged
    // from the researcher's estimate and three independent raters. They must each have a real
    // source and a rating, and every day must get harder round by round by that rating.
    if (qs.length && qs.every(q => String(q.bankId || "").startsWith("open-"))) {
      for (const q of qs) {
        assert.match(q.source || "", /^https:\/\/\S+$/, `${q.id} needs a source`);
        assert.equal(typeof q.ease, "number", `${q.id} needs an ease rating`);
      }
      for (let i = 1; i < qs.length; i++) assert.ok(qs[i].ease <= qs[i - 1].ease, `${qs[i].id}: easier than the round before`);
      assert.ok(qs[0].ease - qs.at(-1).ease >= 40, `${qs[0].id}: round 1 to 20 should span a real climb`);
      continue;
    }
    for (const q of qs) {
      assert.match(q.source || "", /^https:\/\/en\.wikipedia\.org\/wiki\//, `${q.id} needs a Wikipedia source`);
      assert.ok(research[q.id] && research[q.id].found, `${q.id}: answer not confirmed in its source (run npm run research-questions)`);
      assert.equal(research[q.id].source, q.source, `${q.id}: source changed since the research run`);
    }
    // Questions get less familiar as the tiers go up (see shared/difficulty.js); hand-placed ones
    // aside. Neighbouring tiers may overlap: for "name one" questions the measure sees how common the
    // answers are as words, not whether you know which ones belong (G7 countries are as everyday
    // as planets), so it only separates tiers two apart. Players' results do the fine ordering.
    const fit = tierFit(qs, research, tiers);
    for (let i = 2; i < fit.medians.length; i++) assert.ok(fit.medians[i] < fit.medians[i - 2], `${qs[0].id}: tier medians ${fit.medians}`);
    assert.deepEqual(fit.misfits.map(m => m.q.id), [], `${qs[0].id}: questions outside their tier`);
  }
});

test("today's questions come from today's file, in round order", () => {
  const qs = questionsForDate("2026-12-04", DAYS);
  assert.equal(qs.length, 20);
  assert.deepEqual(qs.map(q => q.round), Array.from({ length: 20 }, (_, i) => i + 1));
  assert.ok(qs.every(q => q.date === "2026-12-04"));
});

test("a date with no file falls back to the same 20 questions for everyone, with the right difficulty curve", () => {
  const a = questionsForDate("2099-01-15", DAYS, PRACTICE), b = questionsForDate("2099-01-15", DAYS, PRACTICE);
  assert.deepEqual(a.map(q => q.id), b.map(q => q.id));
  assert.equal(a.length, 20);
  assert.equal(new Set(a.map(q => q.id)).size, 20);
  assert.deepEqual(a.map(q => q.difficulty), DAYS["2026-12-03"].map(q => q.difficulty));
  assert.notDeepEqual(questionsForDate("2099-01-16", DAYS, PRACTICE).map(q => q.id), a.map(q => q.id));
});

test("a missing day's stand-in never borrows a question from that day or a later one", () => {
  const days = structuredClone(DAYS);
  delete days["2026-12-04"];
  const standIn = questionsForDate("2026-12-04", days, PRACTICE);
  assert.ok(standIn.every(q => q.id.startsWith("2026-12-03") || q.id.startsWith("practice")), standIn.map(q => q.id).join());
});

test("practice only ever exposes finished days and the practice set", () => {
  const pool = publicPool("2026-12-04", DAYS, PRACTICE);
  assert.ok(pool.some(q => q.id.startsWith("2026-12-03")));
  assert.ok(!pool.some(q => q.id.startsWith("2026-12-04") || q.id.startsWith("2026-12-05")));
});

test("once enough days are finished, practice uses only questions that have already been played", () => {
  const after = "2026-12-31";
  const pool = publicPool(after, DAYS, PRACTICE);
  assert.equal(pool.length, Object.values(DAYS).flat().length);
  assert.ok(pool.every(q => q.date < after && q.date !== "practice"));
});

test("which day's file is used rolls over at UK midnight, across the BST switch", () => {
  assert.equal(questionsForDate(londonDate(Date.parse("2026-12-03T23:59:59Z")), DAYS)[0].date, "2026-12-03");
  assert.equal(questionsForDate(londonDate(Date.parse("2026-12-04T00:00:01Z")), DAYS)[0].date, "2026-12-04");
});

test("validation catches broken days", () => {
  const day = structuredClone(DAYS["2026-12-03"]);
  day[0].reject = ["Tokyo"];                      // a "wrong" answer the judge would accept
  delete day[1].answer;                           // no answer
  day[2].difficulty = "brutal";                   // wrong tier
  day[3].options = ["a", "b", "c", "d"];          // old multiple-choice format
  day.pop();                                      // 19 questions, round 20 missing
  const errs = validateDay("2026-12-03", day).join("\n");
  assert.match(errs, /"Tokyo" is listed as wrong but the judge would accept it/);
  assert.match(errs, /needs an answer/);
  assert.match(errs, /old multiple-choice fields/);
  assert.match(errs, /doesn't match the round/);
  assert.match(errs, /needs exactly 20/);
  assert.match(errs, /round 20 is missing/);
});

test("validation catches a question repeated within 60 days", () => {
  const days = structuredClone(DAYS);
  days["2026-12-05"][0].question = days["2026-12-03"][0].question;
  assert.match(validateAll(days).join("\n"), /repeats a question already used on 2026-12-03/);
});

test("seeded shuffle is deterministic and a real permutation", () => {
  assert.deepEqual(seededShuffle([1, 2, 3, 4, 5], "x"), seededShuffle([1, 2, 3, 4, 5], "x"));
  assert.deepEqual(seededShuffle([1, 2, 3, 4, 5], "x").sort(), [1, 2, 3, 4, 5]);
  assert.notDeepEqual(seededShuffle([1, 2, 3, 4, 5, 6, 7, 8], "x"), seededShuffle([1, 2, 3, 4, 5, 6, 7, 8], "y"));
});
