import { test } from "node:test";
import assert from "node:assert/strict";
import { ownerStats } from "../shared/owner-stats.js";
import { CONFIG } from "../shared/config.js";

const run = (date, status, round, score) => ({ date, status, round, score });

test("owner stats count players per day, finishers and today's rounds", () => {
  const today = "2026-12-11";
  const runs = [
    run("2026-12-11", "escaped", CONFIG.ROUNDS, CONFIG.ROUNDS),
    run("2026-12-11", "crushed", 3, 2),
    run("2026-12-11", "playing", 5, 4),
    run("2026-12-10", "crushed", 1, 0),
    run("2026-12-04", "crushed", 6, 5)
  ];
  const s = ownerStats(runs, today, 14, [{ question: "First" }, { question: "Second" }]);
  assert.equal(s.days.length, 14);
  assert.equal(s.days.at(-1).date, today);
  assert.deepEqual(s.days.at(-1), { date: today, players: 3, finished: 2, escaped: 1, averageScore: (CONFIG.ROUNDS + 2) / 2 });
  assert.equal(s.days.at(-2).players, 1);
  assert.equal(s.days.at(-2).averageScore, 0);
  assert.equal(s.days[0].players, 0);
  assert.equal(s.days[0].averageScore, null);
  assert.equal(s.playingNow, 1);
  assert.equal(s.lastSevenDays, 4);          // 4 December is eight days back
  assert.equal(s.rounds.length, CONFIG.ROUNDS);
  assert.deepEqual(s.rounds[0], { round: 1, reached: 3, passed: 3, question: "First" });
  assert.deepEqual(s.rounds[2], { round: 3, reached: 3, passed: 2, question: null });  // one was crushed on round 3
  assert.deepEqual(s.rounds[4], { round: 5, reached: 2, passed: 1, question: null });  // one is on round 5 now
});
