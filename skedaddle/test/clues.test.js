import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";
import { cluesFor } from "../shared/clues.js";
import { judgeAny } from "../shared/match.js";
import { testService, rightText, DAYS, PRACTICE } from "./helpers.js";
import { questionsForDate } from "../shared/questions.js";

const dir = new URL("../data/questions/", import.meta.url);
const days = readdirSync(dir).filter(f => /^\d{4}-\d{2}-\d{2}\.json$/.test(f))
  .map(f => ({ date: f.slice(0, 10), qs: JSON.parse(readFileSync(new URL(f, dir), "utf8")) }))
  .map(d => ({ ...d, qs: Array.isArray(d.qs) ? d.qs : d.qs.questions })).filter(d => Array.isArray(d.qs) && d.qs.length);

test("one or two clues a day, never in the first two rounds, always a right answer", () => {
  assert.ok(days.length > 5);
  const counts = new Set();
  for (const { date, qs } of days) {
    const c = cluesFor(date, qs);
    counts.add(c.size);
    assert.ok(c.size >= 1 && c.size <= 2, date);
    for (const [round, text] of c) {
      assert.ok(round >= 3 && round <= qs.length, `${date} round ${round}`);
      assert.ok(text.length <= 16);
      assert.ok(judgeAny(text, qs[round - 1]).correct, `${date} round ${round}: "${text}" must count`);
    }
  }
  assert.deepEqual([...counts].sort(), [1, 2], "some days get one, some get two");
});

test("the same date always gives the same clues", () => {
  const { date, qs } = days[0];
  assert.deepEqual([...cluesFor(date, qs)], [...cluesFor(date, qs)]);
});

test("the served question carries the clue only on clue rounds, and typing it counts", () => {
  const { service, clock } = testService();
  const date = service.session("p").date;
  service.start("p");
  const all = questionsForDate(date, DAYS, PRACTICE), want = cluesFor(date, all);
  for (let r = 1; r <= 20; r++) {
    clock.t += 300;
    const q = service.serve("p").run.question;
    assert.equal(q.round, r);
    assert.equal(q.clue ?? null, want.get(r) ?? null, `round ${r}`);
    clock.t += 1000;
    const res = service.answer("p", { round: r, text: q.clue || rightText(date, r) });
    assert.notEqual(res.outcome, "wrong", `round ${r}`);
  }
});
