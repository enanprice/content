// The rules of a run. The server is the only thing that calls these with real data: it holds the
// answers, stamps when each question was served, and decides whether an answer was right and on time.
// A wrong guess costs nothing but time: you keep guessing until you're right or the walls meet.
// Everything takes `now` as an argument so it can be tested without waiting.
import { CONFIG, timeLimitMs, tierFor } from "./config.js";
import { clueFor } from "./clues.js";
import { judgeAny, normalize, displayAnswer, answerOptions, MAX_ANSWER_LENGTH } from "./match.js";
import { addDays } from "./date.js";

export const STATUS = Object.freeze({ READY: "ready", PLAYING: "playing", CRUSHED: "crushed", ESCAPED: "escaped" });

export function createRun(date, playerId, now) {
  return {
    date, playerId, createdAt: now, status: STATUS.READY,
    round: 1, servedAt: null, answers: [], score: 0, totalMs: 0,
    tries: [], lastGuessAt: null,      // wrong guesses in the current chamber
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
  run.answers.push(missed(run, limit, "timeout"));
  end(run, STATUS.CRUSHED, "timeout", run.servedAt + limit);
  return true;
}

/** The record of a chamber that ended you, with every wrong guess you made in it. */
function missed(run, ms, reason) {
  const tries = run.tries || [];
  const out = { round: run.round, text: tries.length ? tries[tries.length - 1] : null, guesses: tries.slice(), correct: false, ms, reason };
  run.tries = [];
  return out;
}

/** Time left on the current question, as the server sees it. */
export function remainingMs(run, now) {
  if (run.status !== STATUS.PLAYING || run.servedAt == null) return null;
  return Math.max(0, timeLimitMs(run.round) - (now - run.servedAt));
}

/**
 * Judge a typed guess (see shared/match.js for what counts).
 * Returns { ok: false, error } for requests that can't be judged (wrong round, nothing served,
 * run already over, empty text, guessing faster than GUESS_GAP_MS), otherwise
 * { ok: true, outcome: "correct" | "wrong" | "late", ... }:
 *   correct: { answer, fuzzy, misses }   `answer` is the one they got; `fuzzy` if a typo was forgiven
 *   wrong:   { misses, repeat }          the run carries on; the answer is NOT revealed
 *   late:    { answer }                  the walls had already met
 */
export function submitAnswer(run, { round, text }, questions, now) {
  if (isOver(run)) return { ok: false, error: "run-over" };
  if (round !== run.round) return { ok: false, error: "not-current-round" };
  if (run.servedAt == null) return { ok: false, error: "not-served" };
  if (typeof text !== "string" || !text.trim()) return { ok: false, error: "empty-answer" };
  if (!run.tries) run.tries = [];
  // A person can't retype faster than this; a script trying every number can.
  if (run.lastGuessAt != null && now - run.lastGuessAt < CONFIG.GUESS_GAP_MS) return { ok: false, error: "too-fast" };
  const typed = text.trim().slice(0, MAX_ANSWER_LENGTH);
  const q = questions[run.round - 1];
  const elapsed = now - run.servedAt;
  const limit = timeLimitMs(run.round);
  if (elapsed > limit + CONFIG.NETWORK_GRACE_MS) {
    run.tries.push(typed);
    run.answers.push(missed(run, elapsed, "late"));
    end(run, STATUS.CRUSHED, "late", now);
    return { ok: true, outcome: "late", answer: displayAnswer(q) };
  }
  const ms = Math.min(elapsed, limit);
  const verdict = judgeAny(typed, q);
  run.lastGuessAt = now;
  if (!verdict.correct) {
    // Typing the same wrong thing twice doesn't count twice.
    const repeat = run.tries.some(t => normalize(t) === normalize(typed));
    if (!repeat && run.tries.length < CONFIG.MAX_TRIES_KEPT) run.tries.push(typed);
    return { ok: true, outcome: "wrong", misses: run.tries.length, repeat };
  }
  const misses = run.tries.length;
  run.tries = [];
  run.answers.push({ round: run.round, text: typed, correct: true, ms, fuzzy: !verdict.exact, misses });
  run.score += 1;
  run.totalMs += ms;
  run.round += 1;
  run.servedAt = null;
  if (run.round > CONFIG.ROUNDS) {
    run.round = CONFIG.ROUNDS;
    end(run, STATUS.ESCAPED, "escaped", now);
  }
  return { ok: true, outcome: "correct", answer: verdict.matched, fuzzy: !verdict.exact, misses };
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
    results: run.answers.map(a => ({ round: a.round, correct: a.correct, ms: a.ms, reason: a.reason || null, fuzzy: !!a.fuzzy, misses: a.misses || 0 })),
    question: null, remainingMs: null, timeLimitMs: timeLimitMs(run.round), last: null
  };
  if (run.status === STATUS.PLAYING && run.servedAt != null) {
    const q = questions[run.round - 1];
    view.question = { round: run.round, category: q.category, difficulty: tierFor(run.round), text: q.question, many: Array.isArray(q.answers) && q.answers.length > 1 };
    const clue = clueFor(run.date, questions, run.round);
    if (clue) view.question.clue = clue;
    view.remainingMs = remainingMs(run, now);
    view.tries = (run.tries || []).slice();     // your own wrong guesses, so a refresh can show them
  }
  if (isOver(run)) {
    // Once the run is over it is safe to look back at every question it reached, with a few other answers that counted.
    view.results.forEach((r, i) => {
      const q = questions[r.round - 1], a = run.answers[i], opts = answerOptions(q).map(o => o.answer), mine = a.correct ? judgeAny(a.text || "", q).matched || a.text : null;
      Object.assign(r, { text: q.question, yours: mine, others: opts.filter(o => o !== mine).slice(0, 3), more: Math.max(0, opts.length - (mine ? 1 : 0) - 3) });
    });
    // And the question that ended it, in full.
    const lastRound = run.status === STATUS.ESCAPED ? null : run.answers[run.answers.length - 1];
    if (lastRound) {
      const q = questions[lastRound.round - 1];
      const opts = answerOptions(q);
      view.last = { round: lastRound.round, text: q.question, answer: opts[0].answer, accept: opts.length > 1 ? [] : opts[0].accept,
                    answers: opts.length > 1 ? opts.map(o => o.answer) : null,
                    explanation: q.explanation, yourAnswer: lastRound.text ?? null, guesses: lastRound.guesses || [],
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
    escapedOn: done.filter(r => r.status === STATUS.ESCAPED).map(r => r.date).sort(),
    currentStreak: current,
    longestStreak: longest,
    fastestAverageMs: avgs.length ? Math.min(...avgs) : null
  };
}
