// The owner's numbers for the in-game stats panel, from the stored runs alone. A "player" is anyone
// who started that day's run (one per browser, as players are anonymous).
import { CONFIG } from "./config.js";
import { addDays } from "./date.js";

const isOver = r => r.status === "crushed" || r.status === "escaped";
const mean = xs => (xs.length ? Math.round((xs.reduce((a, b) => a + b, 0) / xs.length) * 10) / 10 : null);

/** `runs`: every run from the last `days` days. `questions`: today's 20, to name the hardest rounds. */
export function ownerStats(runs, today, days = 14, questions = []) {
  const byDay = new Map();
  for (const r of runs) { if (!byDay.has(r.date)) byDay.set(r.date, []); byDay.get(r.date).push(r); }
  const daily = [];
  for (let i = days - 1; i >= 0; i--) {
    const date = addDays(today, -i), rs = byDay.get(date) || [], done = rs.filter(isOver);
    daily.push({ date, players: rs.length, finished: done.length, escaped: rs.filter(r => r.status === "escaped").length,
                 averageScore: mean(done.map(r => r.score)) });
  }
  // Today, round by round: how many reached each round and how many got through it.
  const todays = byDay.get(today) || [];
  const rounds = Array.from({ length: CONFIG.ROUNDS }, (_, i) => {
    const round = i + 1;
    const reached = todays.filter(r => r.round >= round || r.score >= round).length;
    const passed = todays.filter(r => r.score >= round).length;
    const q = questions[i];
    return { round, reached, passed, question: q ? q.question : null };
  });
  const week = daily.slice(-7);
  return {
    today, days: daily, rounds,
    playingNow: todays.filter(r => !isOver(r)).length,
    lastSevenDays: week.reduce((n, d) => n + d.players, 0),
    allTime: runs.length
  };
}
