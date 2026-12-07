// The owner's numbers: who played, how long for, how far they got. Pure functions over the stored
// runs and visits, so they can be tested without a server.
//
// Players are anonymous: an ID in a cookie, nothing else. A "visitor" is an ID that loaded the game
// that UK day; a "player" is one that started the day's run. Time on site is the span between a
// visitor's first and last request that day, so someone who leaves the tab open and comes back
// counts the gap; time playing is the time spent inside runs, from starting to being crushed.
import { londonDate, addDays } from "./date.js";

const median = xs => { const s = [...xs].sort((a, b) => a - b); return s.length ? (s.length % 2 ? s[(s.length - 1) / 2] : (s[s.length / 2 - 1] + s[s.length / 2]) / 2) : null; };
const mean = xs => (xs.length ? xs.reduce((a, b) => a + b, 0) / xs.length : null);
const londonHour = ms => Number(new Intl.DateTimeFormat("en-GB", { timeZone: "Europe/London", hour: "2-digit", hourCycle: "h23" }).format(ms));

/** How long a run lasted, start to finish (or to its last move, if it's still going). */
export function runMs(run) {
  const end = run.endedAt ?? run.updatedAt ?? run.createdAt;
  return Math.max(0, end - run.createdAt);
}

/**
 * Daily numbers for the last `days` UK days up to `today` (newest first), plus totals.
 * `runs` are run records; `visits` are { date, playerId, first, last, hits }.
 * `questionsFor(date)` (optional) returns that day's questions, for the per-question funnel.
 */
export function adminStats({ runs, visits, today = londonDate(), days = 30, questionsFor = null }) {
  const firstSeen = new Map();                      // playerId -> earliest date we know of
  const note = (id, d) => { if (!firstSeen.has(id) || d < firstSeen.get(id)) firstSeen.set(id, d); };
  for (const v of visits) note(v.playerId, v.date);
  for (const r of runs) note(r.playerId, r.date);

  const daily = [];
  for (let i = 0; i < days; i++) {
    const date = addDays(today, -i);
    const dayRuns = runs.filter(r => r.date === date);
    const dayVisits = visits.filter(v => v.date === date);
    const visitors = new Set([...dayVisits.map(v => v.playerId), ...dayRuns.map(r => r.playerId)]);
    const finished = dayRuns.filter(r => r.status === "crushed" || r.status === "escaped");
    const playMs = dayRuns.map(runMs);
    const siteMs = dayVisits.map(v => Math.max(0, v.last - v.first));
    daily.push({
      date,
      visitors: visitors.size,
      newVisitors: [...visitors].filter(id => firstSeen.get(id) === date).length,
      players: dayRuns.length,
      finished: finished.length,
      escaped: finished.filter(r => r.status === "escaped").length,
      averageScore: finished.length ? Math.round(mean(finished.map(r => r.score)) * 10) / 10 : null,
      medianScore: median(finished.map(r => r.score)),
      totalPlayMs: playMs.reduce((a, b) => a + b, 0),
      medianPlayMs: median(playMs),
      medianSiteMs: median(siteMs),
      hourly: Array.from({ length: 24 }, (_, h) => dayRuns.filter(r => londonHour(r.createdAt) === h).length)
    });
  }

  // Where today's players got stuck: how many reached each chamber and how many got through it.
  let funnel = null;
  if (questionsFor) {
    const qs = questionsFor(today) || [];
    const todays = runs.filter(r => r.date === today);
    funnel = qs.map((q, i) => {
      const round = i + 1;
      const answered = todays.flatMap(r => (r.answers || []).filter(a => a.round === round));
      const solved = answered.filter(a => a.correct);
      return { round, tier: q.difficulty, question: q.question, reached: answered.length, solved: solved.length,
               medianMs: median(solved.map(a => a.ms)), medianMisses: median(solved.map(a => a.misses || 0)) };
    });
  }

  const everyone = new Set(firstSeen.keys());
  const daysPlayed = new Map();
  for (const r of runs) daysPlayed.set(r.playerId, (daysPlayed.get(r.playerId) || 0) + 1);
  const players = [...daysPlayed.values()];
  return {
    today,
    daily,
    funnel,
    totals: {
      visitors: everyone.size,
      players: players.length,
      runs: runs.length,
      returningPlayers: players.filter(n => n > 1).length,       // played on more than one day
      totalPlayMs: runs.map(runMs).reduce((a, b) => a + b, 0)
    }
  };
}
