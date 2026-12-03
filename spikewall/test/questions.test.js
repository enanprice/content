import { test } from "node:test";
import assert from "node:assert/strict";
import { DAYS, PRACTICE } from "./helpers.js";
import { questionsForDate, validateAll, validateDay, publicPool } from "../shared/questions.js";
import { seededShuffle, optionOrder } from "../shared/rng.js";
import { londonDate } from "../shared/date.js";

test("the seeded question files are valid", () => {
  assert.deepEqual(validateAll(DAYS), []);
});

test("today's questions come from today's file, in round order", () => {
  const qs = questionsForDate("2026-12-04", DAYS);
  assert.equal(qs.length, 20);
  assert.deepEqual(qs.map(q => q.round), Array.from({ length: 20 }, (_, i) => i + 1));
  assert.ok(qs.every(q => q.date === "2026-12-04"));
});

test("a date with no file falls back to the same 20 questions for everyone, with the right difficulty curve", () => {
  const a = questionsForDate("2027-01-15", DAYS, PRACTICE), b = questionsForDate("2027-01-15", DAYS, PRACTICE);
  assert.deepEqual(a.map(q => q.id), b.map(q => q.id));
  assert.equal(a.length, 20);
  assert.equal(new Set(a.map(q => q.id)).size, 20);
  assert.deepEqual(a.map(q => q.difficulty), DAYS["2026-12-03"].map(q => q.difficulty));
  assert.notDeepEqual(questionsForDate("2027-01-16", DAYS, PRACTICE).map(q => q.id), a.map(q => q.id));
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

test("which day's file is used rolls over at UK midnight, across the BST switch", () => {
  assert.equal(questionsForDate(londonDate(Date.parse("2026-12-03T23:59:59Z")), DAYS)[0].date, "2026-12-03");
  assert.equal(questionsForDate(londonDate(Date.parse("2026-12-04T00:00:01Z")), DAYS)[0].date, "2026-12-04");
});

test("validation catches broken days", () => {
  const day = structuredClone(DAYS["2026-12-03"]);
  day[0].options[1] = day[0].options[0];          // duplicate option
  day[1].answerIndex = 4;                         // out of range
  day[2].difficulty = "brutal";                   // wrong tier
  day.pop();                                      // 19 questions, round 20 missing
  const errs = validateDay("2026-12-03", day).join("\n");
  assert.match(errs, /duplicate options/);
  assert.match(errs, /answerIndex/);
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
  const orders = new Set();
  for (let r = 1; r <= 20; r++) orders.add(optionOrder("2026-12-03", "player-a", r).join(""));
  assert.ok(orders.size > 5, "options shouldn't land in the same order every round");
  const slots = new Set(Array.from({ length: 20 }, (_, i) => optionOrder("2026-12-03", "p" + i, 1).indexOf(0)));
  assert.ok(slots.size >= 3, "the right answer should move between players");
});
