import { test } from "node:test";
import assert from "node:assert/strict";
import { testService, rightSlot } from "./helpers.js";
import { compareRuns, playerStats } from "../shared/engine.js";

const P = "player-1";
const wrongSlot = (round) => (rightSlot("2026-12-03", P, round) + 1) % 4;

function play(svc, clock, rounds, msEach = 1000) {
  for (let r = 1; r <= rounds; r++) {
    svc.serve(P);
    clock.t += msEach;
    const out = svc.answer(P, { round: r, slot: rightSlot("2026-12-03", P, r) });
    assert.equal(out.outcome, "correct", `round ${r}`);
    clock.t += 800;  // the walk to the next chamber isn't timed
  }
}

test("an on-time right answer moves you to the next chamber; the answer is never sent early", () => {
  const { service, clock } = testService();
  service.start(P);
  const served = service.serve(P).run;
  assert.equal(served.question.round, 1);
  assert.equal(served.question.options.length, 4);
  assert.equal(JSON.stringify(served).includes("answerIndex"), false);
  assert.equal(served.last, null);
  clock.t += 9000;
  const out = service.answer(P, { round: 1, slot: rightSlot("2026-12-03", P, 1) });
  assert.equal(out.outcome, "correct");
  assert.equal(out.run.score, 1);
  assert.equal(out.run.round, 2);
});

test("an answer within the 300 ms network grace still counts; one later is crushed", () => {
  const a = testService();
  a.service.start(P); a.service.serve(P); a.clock.t += 10_300;
  assert.equal(a.service.answer(P, { round: 1, slot: rightSlot("2026-12-03", P, 1) }).outcome, "correct");
  const b = testService();
  b.service.start(P); b.service.serve(P); b.clock.t += 10_301;
  const late = b.service.answer(P, { round: 1, slot: rightSlot("2026-12-03", P, 1) });
  assert.equal(late.run.status, "crushed");
  assert.ok(["late", undefined].includes(late.outcome) || late.error);
});

test("from round 11 the limit is 5 seconds", () => {
  const { service, clock } = testService();
  service.start(P);
  play(service, clock, 10);
  const r11 = service.serve(P).run;
  assert.equal(r11.timeLimitMs, 5000);
  clock.t += 5400;
  assert.equal(service.state(P).run.status, "crushed");
});

test("a wrong answer crushes you and reveals the right answer and explanation", () => {
  const { service, clock } = testService();
  service.start(P); service.serve(P); clock.t += 2000;
  const out = service.answer(P, { round: 1, slot: wrongSlot(1) });
  assert.equal(out.outcome, "wrong");
  assert.equal(out.run.status, "crushed");
  assert.equal(out.run.last.answer, "Tokyo");
  assert.ok(out.run.last.explanation.length > 5);
});

test("replayed and out-of-turn answers are rejected", () => {
  const { service, clock } = testService();
  service.start(P); service.serve(P); clock.t += 1000;
  assert.equal(service.answer(P, { round: 1, slot: rightSlot("2026-12-03", P, 1) }).outcome, "correct");
  // Replaying round 1 (double tap, or a resend) doesn't count again.
  const replay = service.answer(P, { round: 1, slot: rightSlot("2026-12-03", P, 1) });
  assert.equal(replay.error, "not-current-round");
  assert.equal(replay.run.score, 1);
  // Answering round 2 before it's been served isn't allowed either.
  assert.equal(service.answer(P, { round: 2, slot: 0 }).error, "not-served");
  // Nor is jumping ahead.
  service.serve(P);
  assert.equal(service.answer(P, { round: 5, slot: 0 }).error, "not-current-round");
});

test("timing out crushes you even if no answer ever arrives", () => {
  const { service, clock } = testService();
  service.start(P); service.serve(P);
  clock.t += 10_400;
  const s = service.state(P).run;
  assert.equal(s.status, "crushed");
  assert.equal(s.endReason, "timeout");
  assert.equal(s.last.answer, "Tokyo");
});

test("answering all 20 escapes with a score of 20", () => {
  const { service, clock } = testService();
  service.start(P);
  play(service, clock, 20, 1200);
  const s = service.state(P).run;
  assert.equal(s.status, "escaped");
  assert.equal(s.score, 20);
  assert.equal(s.totalMs, 24_000);
  assert.equal(s.averageMs, 1200);
});

test("one run per player per UK day; a new day brings a new run", () => {
  const { service, clock } = testService("2026-12-03T23:59:50Z");
  service.start(P); service.serve(P); clock.t += 1000;
  service.answer(P, { round: 1, slot: wrongSlot(1) });
  // Starting again the same day returns the finished run, not a fresh one.
  const again = service.start(P).run;
  assert.equal(again.status, "crushed");
  assert.equal(service.serve(P).run.question, null);
  // After UK midnight there's a new maze.
  clock.t = Date.parse("2026-12-04T00:00:05Z");
  const tomorrow = service.start(P).run;
  assert.equal(tomorrow.date, "2026-12-04");
  assert.equal(tomorrow.status, "ready");
});

test("refreshing mid-question resumes with the server's remaining time, not a fresh timer", () => {
  const { service, clock } = testService();
  service.start(P); service.serve(P);
  clock.t += 6500;
  // The page reloads: it asks for the session and for the question again.
  const resumed = service.session(P).run;
  assert.equal(resumed.question.round, 1);
  assert.equal(resumed.remainingMs, 3500);
  const reserved = service.serve(P).run;  // serving again must not restart the clock
  assert.equal(reserved.remainingMs, 3500);
  // Reloading after the deadline is a crush.
  clock.t += 4000;
  assert.equal(service.session(P).run.status, "crushed");
});

test("leaderboard ranks by chambers, then by total time", () => {
  const { service, clock } = testService();
  const mk = (id, rounds, ms) => {
    service.start(id);
    for (let r = 1; r <= rounds + 1; r++) {
      service.serve(id); clock.t += ms;
      const slot = rightSlot("2026-12-03", id, r);
      service.answer(id, { round: r, slot: r <= rounds ? slot : (slot + 1) % 4 });
    }
  };
  mk("fast", 5, 900); mk("slow", 5, 3000); mk("far", 8, 4000);
  const board = service.leaderboard(null, "slow");
  assert.deepEqual(board.top.map(r => r.score), [8, 5, 5]);
  assert.ok(board.top[1].totalMs < board.top[2].totalMs);
  assert.equal(board.you.rank, 3);
  assert.ok(compareRuns({ score: 3, totalMs: 10 }, { score: 2, totalMs: 1 }) < 0);
});

test("stats: best, average, escapes, streaks and fastest average", () => {
  const mk = (date, score, status = "crushed", totalMs = score * 2000) => ({ date, score, status, totalMs, playerId: "p" });
  const runs = [mk("2026-11-28", 4), mk("2026-11-30", 7), mk("2026-12-01", 20, "escaped", 20 * 1500), mk("2026-12-02", 2, "crushed", 2 * 900)];
  const s = playerStats(runs, "2026-12-03");
  assert.equal(s.bestScore, 20);
  assert.equal(s.averageScore, 8.3);
  assert.equal(s.escapes, 1);
  assert.equal(s.currentStreak, 3);
  assert.equal(s.longestStreak, 3);
  assert.equal(s.fastestAverageMs, 900);
  assert.equal(playerStats(runs, "2026-12-05").currentStreak, 0);
});

test("a run started at 23:59:57 keeps its own day's questions after UK midnight", () => {
  const { service, clock } = testService("2026-12-03T23:59:57Z");
  service.start(P);
  const q1 = service.serve(P).run.question;
  clock.t += 4000;                                  // now 00:00:01 on the 4th
  const out = service.answer(P, { round: 1, slot: rightSlot("2026-12-03", P, 1) });
  assert.equal(out.outcome, "correct");
  const q2 = service.serve(P).run;
  assert.equal(q2.date, "2026-12-03");
  assert.equal(q2.question.round, 2);
  assert.ok(q1.text.length > 0);
});

test("yesterday's run left alone between chambers is ended, and today's maze opens", () => {
  const { service, clock } = testService("2026-12-03T23:58:00Z");
  service.start(P); service.serve(P); clock.t += 1000;
  service.answer(P, { round: 1, slot: rightSlot("2026-12-03", P, 1) });
  clock.t = Date.parse("2026-12-04T00:30:00Z");
  const s = service.session(P);
  assert.equal(s.date, "2026-12-04");
  assert.equal(s.run, null);
  const board = service.leaderboard("2026-12-03", P);
  assert.equal(board.you.score, 1);
});
