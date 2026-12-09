import { test } from "node:test";
import assert from "node:assert/strict";
import { testService, rightText, WRONG } from "./helpers.js";
import { compareRuns, playerStats } from "../shared/engine.js";
import { CONFIG } from "../shared/config.js";

const EARLY = CONFIG.TIMER_EARLY * 1000, LATE = CONFIG.TIMER_LATE * 1000, GRACE = CONFIG.NETWORK_GRACE_MS;

const P = "player-1";

function play(svc, clock, rounds, msEach = 1000) {
  for (let r = 1; r <= rounds; r++) {
    svc.serve(P);
    clock.t += msEach;
    const out = svc.answer(P, { round: r, text: rightText("2026-12-03", r) });
    assert.equal(out.outcome, "correct", `round ${r}`);
    clock.t += 800;  // the walk to the next chamber isn't timed
  }
}

test("an on-time right answer moves you to the next chamber; the answer is never sent early", () => {
  const { service, clock } = testService();
  service.start(P);
  const served = service.serve(P).run;
  assert.equal(served.question.round, 1);
  // Nothing about the answer reaches the player before they've answered.
  const wire = JSON.stringify(served);
  for (const leak of ["Tokyo", "answer", "accept", "reject"]) assert.equal(wire.includes(leak), false, leak);
  assert.equal(served.last, null);
  clock.t += EARLY - 1000;
  const out = service.answer(P, { round: 1, text: rightText("2026-12-03", 1) });
  assert.equal(out.outcome, "correct");
  assert.equal(out.run.score, 1);
  assert.equal(out.run.round, 2);
});

test("an answer within the 300 ms network grace still counts; one later is crushed", () => {
  const a = testService();
  a.service.start(P); a.service.serve(P); a.clock.t += EARLY + GRACE;
  assert.equal(a.service.answer(P, { round: 1, text: rightText("2026-12-03", 1) }).outcome, "correct");
  const b = testService();
  b.service.start(P); b.service.serve(P); b.clock.t += EARLY + GRACE + 1;
  const late = b.service.answer(P, { round: 1, text: rightText("2026-12-03", 1) });
  assert.equal(late.run.status, "crushed");
  assert.ok(["late", undefined].includes(late.outcome) || late.error);
});

test("from round 11 the limit drops to TIMER_LATE", () => {
  const { service, clock } = testService();
  service.start(P);
  play(service, clock, 10);
  const r11 = service.serve(P).run;
  assert.equal(r11.timeLimitMs, LATE);
  clock.t += LATE + GRACE + 100;
  assert.equal(service.state(P).run.status, "crushed");
});

test("a wrong guess doesn't crush you or reveal anything; you keep guessing until time runs out", () => {
  const { service, clock } = testService();
  service.start(P); service.serve(P); clock.t += 2000;
  const out = service.answer(P, { round: 1, text: WRONG });
  assert.equal(out.outcome, "wrong");
  assert.equal(out.run.status, "playing");
  assert.equal(out.run.question.round, 1);
  assert.equal(out.misses, 1);
  for (const leak of ["Tokyo", "explanation", "accept"]) assert.equal(JSON.stringify(out).includes(leak), false, leak);
  clock.t += 1000;
  assert.equal(service.answer(P, { round: 1, text: "Kyoto" }).misses, 2);
  // Then the clock runs out: crushed, and the results list every guess.
  clock.t += EARLY;
  const s = service.state(P).run;
  assert.equal(s.status, "crushed");
  assert.equal(s.endReason, "timeout");
  assert.deepEqual(s.last.guesses, [WRONG, "Kyoto"]);
  assert.equal(s.last.answer, "Tokyo");
  assert.ok(s.last.explanation.length > 5);
});

test("after wrong guesses a right one still counts, and its time includes the misses", () => {
  const { service, clock } = testService();
  service.start(P); service.serve(P);
  clock.t += 1000; service.answer(P, { round: 1, text: "Kyoto" });
  clock.t += 1000; service.answer(P, { round: 1, text: "kyoto" });   // a repeat isn't counted twice
  clock.t += 1000;
  const out = service.answer(P, { round: 1, text: "Tokyo" });
  assert.equal(out.outcome, "correct");
  assert.equal(out.misses, 1);
  assert.equal(out.run.results[0].misses, 1);
  assert.equal(out.run.totalMs, 3000);
});

test("guesses closer together than GUESS_GAP_MS are refused, not judged", () => {
  const { service, clock } = testService();
  service.start(P); service.serve(P); clock.t += 1000;
  service.answer(P, { round: 1, text: "1" });
  clock.t += CONFIG.GUESS_GAP_MS - 1;
  const fast = service.answer(P, { round: 1, text: "Tokyo" });
  assert.equal(fast.error, "too-fast");
  assert.equal(fast.status, 429);
  clock.t += 1;
  assert.equal(service.answer(P, { round: 1, text: "Tokyo" }).outcome, "correct");
});

test("replayed and out-of-turn answers are rejected", () => {
  const { service, clock } = testService();
  service.start(P); service.serve(P); clock.t += 1000;
  assert.equal(service.answer(P, { round: 1, text: rightText("2026-12-03", 1) }).outcome, "correct");
  // Replaying round 1 (double tap, or a resend) doesn't count again.
  const replay = service.answer(P, { round: 1, text: rightText("2026-12-03", 1) });
  assert.equal(replay.error, "not-current-round");
  assert.equal(replay.run.score, 1);
  // Answering round 2 before it's been served isn't allowed either.
  assert.equal(service.answer(P, { round: 2, text: "x" }).error, "not-served");
  // Nor is jumping ahead.
  service.serve(P);
  assert.equal(service.answer(P, { round: 5, text: "x" }).error, "not-current-round");
});

test("timing out crushes you even if no answer ever arrives", () => {
  const { service, clock } = testService();
  service.start(P); service.serve(P);
  clock.t += EARLY + GRACE + 100;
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
  const { service, clock } = testService("2026-12-03T23:59:30Z");
  service.start(P); service.serve(P); clock.t += EARLY + GRACE + 1;   // time runs out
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
  clock.t += EARLY - 3500;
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
      service.serve(id);
      if (r > rounds) { clock.t += EARLY + GRACE + 1; service.state(id); break; }   // crushed by the clock
      clock.t += ms;
      service.answer(id, { round: r, text: rightText("2026-12-03", r) });
    }
  };
  mk("fast", 5, 900); mk("slow", 5, 3000); mk("far", 8, 4000);
  const board = service.leaderboard(null, "slow");
  assert.deepEqual(board.top.map(r => r.score), [8, 5, 5]);
  assert.ok(board.top[1].totalMs < board.top[2].totalMs);
  assert.equal(board.you.rank, 3);
  assert.equal(board.beat, 0);                       // last of three: ahead of nobody
  assert.equal(service.leaderboard(null, "far").beat, 100);
  assert.equal(service.leaderboard(null, "fast").beat, 50);
  assert.equal(board.histogram.length, 21);
  assert.equal(board.histogram[5], 2);
  assert.equal(board.histogram[8], 1);
  assert.equal(board.final, false);
  assert.equal(service.leaderboard("2099-01-01", "far").date, board.date);   // the future isn't a day yet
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
  const out = service.answer(P, { round: 1, text: rightText("2026-12-03", 1) });
  assert.equal(out.outcome, "correct");
  const q2 = service.serve(P).run;
  assert.equal(q2.date, "2026-12-03");
  assert.equal(q2.question.round, 2);
  assert.ok(q1.text.length > 0);
});

test("yesterday's run left alone between chambers is ended, and today's maze opens", () => {
  const { service, clock } = testService("2026-12-03T23:58:00Z");
  service.start(P); service.serve(P); clock.t += 1000;
  service.answer(P, { round: 1, text: rightText("2026-12-03", 1) });
  clock.t = Date.parse("2026-12-04T00:30:00Z");
  const s = service.session(P);
  assert.equal(s.date, "2026-12-04");
  assert.equal(s.run, null);
  const board = service.leaderboard("2026-12-03", P);
  assert.equal(board.you.score, 1);
});

test("typed answers: typos are forgiven and flagged, empty answers aren't judged, near misses are wrong", () => {
  const { service, clock } = testService();
  service.start(P); service.serve(P); clock.t += 1000;
  assert.equal(service.answer(P, { round: 1, text: "   " }).error, "empty-answer");
  const typo = service.answer(P, { round: 1, text: "tokio" });
  assert.equal(typo.outcome, "correct");
  assert.equal(typo.fuzzy, true);
  assert.equal(typo.answer, "Tokyo");
  service.serve(P); clock.t += 1000;
  const words = service.answer(P, { round: 2, text: "eight legs" });
  assert.equal(words.outcome, "correct");
  assert.equal(words.fuzzy, false);
  service.serve(P); clock.t += 1000;
  const miss = service.answer(P, { round: 3, text: "lime" });
  assert.equal(miss.outcome, "wrong");
  assert.equal(miss.run.status, "playing");
});
