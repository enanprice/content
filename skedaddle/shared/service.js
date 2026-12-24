// The game's API, independent of HTTP. The Node server wraps it; the offline demo runs it in the browser.
// `store` keeps runs, `questions.forDate(date)` returns the day's 20 questions, `clock()` returns ms.
import { CONFIG } from "./config.js";
import { checkName } from "./names.js";
import { londonDate, msUntilNextLondonMidnight, addDays } from "./date.js";
import { createRun, serveRound, settleTimeout, submitAnswer, publicView, compareRuns, playerStats, isOver, averageMs, abandonRun } from "./engine.js";

// A run belongs to the UK date it started on. One started at 23:59 keeps its own questions after
// midnight, as long as the player is still at it; a run left untouched this long is over.
const CARRY_OVER_MS = 10 * 60 * 1000;

export const POLL = {
  id: "niche-reward-1",
  question: "Should niche answers be rewarded?",
  options: [{ id: "keep", label: "Keep the same" }, { id: "reward", label: "Reward niche answers" }]
};

export function makeService({ store, questions, clock = Date.now }) {
  const today = () => londonDate(clock());
  const tag = id => "Runner " + String(id).slice(0, 4).toUpperCase();

  function load(playerId) {
    const now = clock(), date = today();
    let run = store.get(date, playerId);
    if (!run) {
      const prev = store.get(addDays(date, -1), playerId);
      if (prev && !isOver(prev)) {
        if (settleTimeout(prev, now)) store.put(prev);
        if (!isOver(prev) && now - (prev.updatedAt || prev.createdAt) > CARRY_OVER_MS) { abandonRun(prev, now); store.put(prev); }
        if (!isOver(prev)) run = prev;
      }
    }
    if (run && settleTimeout(run, now)) store.put(run);  // the walls closed while they were away
    return { date, run, qs: questions.forDate(run ? run.date : date) };
  }
  /** The name tidied up, or why this player can't have it today. */
  function nameFor(playerId, name) {
    const v = checkName(name);
    if (v.error) return { error: "bad-name", message: v.error, status: 400 };
    const key = n => n.toLowerCase().replace(/[^a-z0-9]/g, "");
    if (v.name && store.forDate(today()).some(r => r.playerId !== playerId && r.name && key(r.name) === key(v.name))) {
      return { error: "name-taken", message: "Someone's already using that name today. Try another.", status: 409 };
    }
    return v;
  }
  const view = (run, qs) => publicView(run, qs, clock());
  const tally = () => {
    const counts = store.pollCounts ? store.pollCounts(POLL.id) : {};
    const total = POLL.options.reduce((n, o) => n + (counts[o.id] || 0), 0);
    return { total, counts: Object.fromEntries(POLL.options.map(o => [o.id, counts[o.id] || 0])) };
  };

  return {
    /** Everything the page needs on load: today's date, time to the next maze, and any run in progress. */
    session(playerId) {
      const { date, run, qs } = load(playerId);
      return { date, msToNext: msUntilNextLondonMidnight(clock()), you: tag(playerId), config: CONFIG, run: run ? view(run, qs) : null };
    },
    /** Begin today's run under a name. Starting counts as the attempt: calling it again returns the same run. A refused name starts nothing. */
    start(playerId, name = "") {
      const { date, run, qs } = load(playerId);
      if (run) return { run: view(run, qs) };
      const v = nameFor(playerId, name);
      if (v.error) return v;
      const fresh = createRun(date, playerId, clock());
      if (v.name) fresh.name = v.name;
      return { run: view(store.put(fresh), qs) };
    },
    /** Show the current question and start its clock (only once; asking again never resets it). */
    serve(playerId) {
      const { run, qs } = load(playerId);
      if (!run) return { error: "no-run", status: 409 };
      if (!isOver(run)) { serveRound(run, clock()); run.updatedAt = clock(); store.put(run); }
      return { run: view(run, qs) };
    },
    answer(playerId, body) {
      const { run, qs } = load(playerId);
      if (!run) return { error: "no-run", status: 409 };
      const round = Number(body && body.round), text = body && typeof body.text === "string" ? body.text : "";
      const result = submitAnswer(run, { round, text }, qs, clock());
      if (!result.ok) {
        const status = result.error === "empty-answer" ? 400 : result.error === "too-fast" ? 429 : 409;
        return { error: result.error, status, run: view(run, qs) };
      }
      run.updatedAt = clock();
      store.put(run);
      // A wrong guess must not leak the answer: the run is still going.
      if (result.outcome === "wrong") return { outcome: "wrong", misses: result.misses, repeat: result.repeat, run: view(run, qs) };
      const q = qs[round - 1];
      return { outcome: result.outcome, answer: result.answer, fuzzy: !!result.fuzzy, misses: result.misses || 0, explanation: q.explanation, run: view(run, qs) };
    },
    state(playerId) {
      const { run, qs } = load(playerId);
      return { run: run ? view(run, qs) : null, msToNext: msUntilNextLondonMidnight(clock()) };
    },
    /**
     * The day's finished runs, best first. `top` is the first `limit`; `you` is the caller's row wherever
     * it falls; `histogram[n]` counts runs that ended on n stages; `beat` is the share of the other runners
     * the caller finished ahead of (null until there are two). A past date is final; today's moves.
     */
    leaderboard(date, playerId, limit = 10) {
      const now = today();
      const d = /^\d{4}-\d{2}-\d{2}$/.test(date || "") && date <= now ? date : now;
      const runs = store.forDate(d).filter(isOver).sort(compareRuns);
      const rows = runs.map((r, i) => ({ rank: i + 1, name: r.name || tag(r.playerId), named: Boolean(r.name), score: r.score, totalMs: r.totalMs,
                                         averageMs: averageMs(r), escaped: r.status === "escaped", you: r.playerId === playerId }));
      const you = rows.find(r => r.you) || null;
      const histogram = new Array(CONFIG.ROUNDS + 1).fill(0);
      for (const r of runs) histogram[Math.max(0, Math.min(CONFIG.ROUNDS, r.score))] += 1;
      const beat = you && rows.length > 1 ? Math.round((100 * (rows.length - you.rank)) / (rows.length - 1)) : null;
      return { date: d, final: d < now, total: rows.length, top: rows.slice(0, limit), you, histogram, beat };
    },
    /**
     * Put a name on today's finished run (an empty name clears it). Names are checked here, on the
     * server, whatever the page sends. Only today's run can be named, and only once it's over.
     */
    setName(playerId, name) {
      const run = store.get(today(), playerId);
      if (!run || !isOver(run)) return { error: "no-finished-run", message: "Finish today's run first.", status: 409 };
      const v = nameFor(playerId, name);
      if (v.error) return v;
      if (v.name) run.name = v.name; else delete run.name;
      store.put(run);
      return { ok: true, name: v.name };
    },
    /** The end-of-run poll. Results come back only once this player has voted. */
    poll(playerId) {
      const choice = store.pollVote ? store.pollVote(POLL.id, playerId) : null;
      return { id: POLL.id, question: POLL.question, options: POLL.options, voted: choice || null, ...(choice ? { results: tally() } : {}) };
    },
    /** One vote per player; the first one stands. Only players who have finished today's run can vote. */
    vote(playerId, choice) {
      if (!POLL.options.some(o => o.id === choice)) return { error: "bad-choice", message: "Pick one of the two answers.", status: 400 };
      const run = store.get(today(), playerId);
      if (!run || !isOver(run)) return { error: "no-finished-run", message: "Finish today's run first.", status: 409 };
      if (!store.pollVote(POLL.id, playerId)) store.putVote(POLL.id, playerId, choice);
      return this.poll(playerId);
    },
    /** Delete every run this player has made. Their browser drops its ID afterwards, so nothing links back. */
    forget(playerId) {
      return { ok: true, removed: store.removePlayer ? store.removePlayer(playerId) : 0 };
    },
    stats(playerId) {
      return playerStats(store.forPlayer(playerId), today());
    }
  };
}
