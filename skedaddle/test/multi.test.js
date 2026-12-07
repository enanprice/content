import { test } from "node:test";
import assert from "node:assert/strict";
import { judgeAny, answerOptions, displayAnswer } from "../shared/match.js";
import { checkAnswer } from "../shared/questions.js";
import { createRun, serveRound, submitAnswer, settleTimeout, publicView } from "../shared/engine.js";

const planets = { question: "Name a planet in our Solar System", answers: ["Mercury", "Venus", ["Earth", "The Earth", "Planet Earth"], "Mars", "Jupiter", "Saturn", "Uranus", "Neptune"], reject: ["Pluto", "The Moon", "Sun"] };

test("any one of the answers counts, with the same typo rules as a single answer", () => {
  assert.deepEqual(judgeAny("mars", planets), { correct: true, exact: true, matched: "Mars" });
  assert.deepEqual(judgeAny("planet earth", planets), { correct: true, exact: true, matched: "Earth" });
  assert.deepEqual(judgeAny("Jupitor", planets), { correct: true, exact: false, matched: "Jupiter" });
  assert.equal(judgeAny("Pluto", planets).correct, false);
  assert.equal(judgeAny("moon", planets).correct, false);
  assert.equal(displayAnswer(planets), "Mercury");
  assert.equal(answerOptions({ answer: "Tokyo", accept: ["Edo"] })[0].accept[0], "Edo");
});

test("an exact answer beats a near miss of a different one", () => {
  const q = { answers: ["Austria", "Australia"] };
  assert.equal(judgeAny("Australia", q).matched, "Australia");
});

test("name-one questions are validated like any other", () => {
  assert.deepEqual(checkAnswer(planets), []);
  assert.ok(checkAnswer({ answers: [] }).length);
  assert.ok(checkAnswer({ answers: ["Mars"], answer: "Mars" }).some(p => p.includes("one or the other")));
  assert.ok(checkAnswer({ answers: ["Mars", "Venus"], reject: ["Mars"] }).some(p => p.includes("listed as wrong")));
});

test("the run reports which answer you got, and reveals them all once it's over", () => {
  const q = { ...planets, category: "science", difficulty: "easy", explanation: "Eight since 2006." };
  const qs = Array.from({ length: 20 }, () => q);
  const run = createRun("2026-12-04", "p", 0);
  serveRound(run, 0);
  const r = submitAnswer(run, { round: 1, text: "Saturn" }, qs, 1000);
  assert.equal(r.answer, "Saturn");
  serveRound(run, 2000);
  settleTimeout(run, 60_000);
  const v = publicView(run, qs, 60_000);
  assert.equal(v.last.answers.length, 8);
  assert.equal(v.last.answer, "Mercury");
});
