// The rules of a run. The server is the only thing that calls these with real data: it holds the
// answers, stamps when each question was served, and decides whether an answer was right and on time.
// Everything takes `now` as an argument so it can be tested without waiting.
import { CONFIG, timeLimitMs, tierFor } from "./config.js";
import { optionOrder } from "./rng.js";
import { addDays } from "./date.js";

export const STATUS = Object.freeze({ READY: "ready", PLAYING: "playing", CRUSHED: "crushed", ESCAPED: "escaped" });

export function createRun(date, playerId, now) {
  return {
    date, playerId, createdAt: now, status: STATUS.READY,
    round: 1, servedAt: null, answers: [], score: 0, totalMs: 0,
    endReason: null, endedAt: null
  };
}

export const isOver = run => run.status === STATUS.CRUSHED || run.status === STATUS.ESCAPED;

function end(run, status, reason, now) {
  run.status = status;
  run.endReason = reason;
  run.endedAt = now;
  run.servedAt = null;
}

/** A run nobody came back to (between chambers, past midnight) ends where it stood. */
export function abandonRun(run, now) {
  if (!isOver(run)) end(run, STATUS.CRUSHED, "abandoned", now);
  return run;
}

/** Serve the current round's question. Serving again never restarts the clock. */
export function serveRound(run, now) {
  if (isOver(run)) return run;
  if (run.servedAt == null) {
    run.status = STATUS.PLAYING;
    run.servedAt = now;
  }
  return run;
}

/** If the current question's time (plus grace) has passed, the walls have closed. */
export function settleTimeout(run, now) {
  if (run.status !== STATUS.PLAYING || run.servedAt == null) return false;
  const limit = timeLimitMs(run.round);
  if (now - run.servedAt <= limit + CONFIG.NETWORK_GRACE_MS) return false;
  run.answers.push({ round: run.round, slot: null, correct: false, ms: limit, reason: "timeout" });
  end(run, STATUS.CRUSHED, "timeout", run.servedAt + limit);
  return true;
}

/** Time left on the current question, as the server sees it. */
export function remainingMs(run, now) {
  if (run.status !== STATUS.PLAYING || run.servedAt == null) return null;
  return Math.max(0, timeLimitMs(run.round) - (now - run.servedAt));
}

/**
 * Judge an answer. `slot` is the button the player pressed (0-3) in their own shuffled order.
 * Returns { ok: false, error } for requests that can't be judged (wrong round, nothing served,
 * run already over), otherwise { ok: true, outcome: "correct" | "wrong" | "late", correctSlot }.
 */
export function submitAnswer(run, { round, slot }, questions, now) {
  if (isOver(run)) return { ok: false, error: "run-over" };
  if (round !== run.round) return { ok: false, error: "not-current-round" };
  if (run.servedAt == null) return { ok: false, error: "not-served" };
  if (!Number.isInteger(slot) || slot < 0 || slot > 3) return { ok: false, error: "bad-slot" };
  const q = questions[run.round - 1];
  const order = optionOrder(run.date, run.playerId, run.round);
  const correctSlot = order.indexOf(q.answerIndex);
  const elapsed = now - run.servedAt;
  const limit = timeLimitMs(run.round);
  if (elapsed > limit + CONFIG.NETWORK_GRACE_MS) {
    run.answers.push({ round: run.round, slot, correct: false, ms: elapsed, reason: "late" });
    end(run, STATUS.CRUSHED, "late", now);
    return { ok: true, outcome: "late", correctSlot };
  }
  const ms = Math.min(elapsed, limit);
  if (order[slot] !== q.answerIndex) {
    run.answers.push({ round: run.round, slot, correct: false, ms, reason: "wrong" });
    end(run, STATUS.CRUSHED, "wrong", now);
    return { ok: true, outcome: "wrong", correctSlot };
  }
  run.answers.push({ round: run.round, slot, correct: true, ms });
  run.score += 1;
  run.totalMs += ms;
  run.round += 1;
  run.servedAt = null;
  if (run.round > CONFIG.ROUNDS) {
    run.round = CONFIG.ROUNDS;
    end(run, STATUS.ESCAPED, "escaped", now);
  }
  return { ok: true, outcome: "correct", correctSlot };
}

export const averageMs = run => (run.score ? Math.round(run.totalMs / run.score) : null);

/** Leaderboard order: more chambers first, then less total time, then whoever finished first. */
export function compareRuns(a, b) {
  return (b.score - a.score) || (a.totalMs - b.totalMs) || ((a.endedAt || 0) - (b.endedAt || 0));
}

/** What the player is allowed to see. Never includes the answer to a question they haven't answered. */
export function publicView(run, questions, now) {
  const view = {
    date: run.date, status: run.status, round: run.round, score: run.score,
    totalMs: run.totalMs, averageMs: averageMs(run), endReason: run.endReason,
    rounds: CONFIG.ROUNDS,
    results: run.answers.map(a => ({ round: a.round, correct: a.correct, ms: a.ms, reason: a.reason || null })),
    question: null, remainingMs: null, timeLimitMs: timeLimitMs(run.round), last: null
  };
  if (run.status === STATUS.PLAYING && run.servedAt != null) {
    const q = questions[run.round - 1];
    const order = optionOrder(run.date, run.playerId, run.round);
    view.question = {
      round: run.round, category: q.category, difficulty: tierFor(run.round), text: q.question,
      options: order.map(i => q.options[i])
    };
    view.remainingMs = remainingMs(run, now);
  }
  if (isOver(run)) {
    // Once the run is over it is safe to show the question that ended it, and its answer.
    const lastRound = run.status === STATUS.ESCAPED ? null : run.answers[run.answers.length - 1];
    if (lastRound) {
      const q = questions[lastRound.round - 1];
      view.last = { round: lastRound.round, text: q.question, answer: q.options[q.answerIndex], explanation: q.explanation,
                    yourAnswer: lastRound.slot == null ? null : q.options[optionOrder(run.date, run.playerId, lastRound.round)[lastRound.slot]],
                    reason: lastRound.reason };
    }
  }
  return view;
}

/** Player stats from all their runs (any order). `today` is the current UK date. */
export function playerStats(runs, today) {
  const done = runs.filter(isOver);
  const byDate = new Set(runs.map(r => r.date));
  // A streak is consecutive days with a run. Today's counts once started; a missed day breaks it.
  let longest = 0, current = 0, run = 0, prev = null;
  for (const d of [...byDate].sort()) {
    run = prev && addDays(prev, 1) === d ? run + 1 : 1;
    longest = Math.max(longest, run);
    prev = d;
  }
  if (prev && (prev === today || addDays(prev, 1) === today)) current = run;
  const avgs = done.map(averageMs).filter(v => v != null);
  return {
    played: done.length,
    bestScore: done.length ? Math.max(...done.map(r => r.score)) : null,
    averageScore: done.length ? Math.round((done.reduce((a, r) => a + r.score, 0) / done.length) * 10) / 10 : null,
    escapes: done.filter(r => r.status === STATUS.ESCAPED).length,
    currentStreak: current,
    longestStreak: longest,
    fastestAverageMs: avgs.length ? Math.min(...avgs) : null
  };
}
