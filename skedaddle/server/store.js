// Runs are kept in memory and saved to a JSON file. One record per player per UK day.
// Visits (an anonymous ID loading the game on a UK day, with first and last request times) are
// kept alongside, for the owner's stats page.
import { readFileSync, writeFileSync, renameSync, existsSync } from "node:fs";

export function makeStore(file) {
  let data = { runs: {}, visits: {} };
  if (file && existsSync(file)) {
    try { data = JSON.parse(readFileSync(file, "utf8")); } catch { data = { runs: {}, visits: {} }; }
  }
  if (!data.visits) data.visits = {};
  if (!data.polls) data.polls = {};
  let timer = null;
  // Save at most 200 ms after the first unsaved change. (Pushing the save back on every change
  // would mean a steady stream of players never got written to disk.)
  const write = () => {
    timer = null;
    writeFileSync(file + ".tmp", JSON.stringify(data));
    renameSync(file + ".tmp", file);  // atomic swap, so a crash never leaves half a file
  };
  const save = () => {
    if (!file || timer) return;
    timer = setTimeout(write, 200);
  };
  return {
    key: (date, playerId) => `${date}|${playerId}`,
    get(date, playerId) { return data.runs[this.key(date, playerId)] || null; },
    put(run) { data.runs[this.key(run.date, run.playerId)] = run; save(); return run; },
    forDate(date) { return Object.values(data.runs).filter(r => r.date === date); },
    forPlayer(playerId) { return Object.values(data.runs).filter(r => r.playerId === playerId); },
    allRuns() { return Object.values(data.runs); },
    removePlayer(playerId) {
      let n = 0;
      for (const votes of Object.values(data.polls)) delete votes[playerId];
      for (const table of [data.runs, data.visits]) for (const [k, v] of Object.entries(table)) if (v.playerId === playerId) { delete table[k]; n++; }
      save();
      return n;
    },
    pollVote(poll, playerId) { return data.polls[poll]?.[playerId] || null; },
    putVote(poll, playerId, choice) { (data.polls[poll] ||= {})[playerId] ??= choice; save(); },
    pollCounts(poll) { const c = {}; for (const v of Object.values(data.polls[poll] || {})) c[v] = (c[v] || 0) + 1; return c; },
    /** Note that this player made a request today. */
    touch(date, playerId, now) {
      const k = this.key(date, playerId), v = data.visits[k];
      if (v) { v.last = Math.max(v.last, now); v.hits += 1; } else data.visits[k] = { date, playerId, first: now, last: now, hits: 1 };
      save();
    },
    allVisits() { return Object.values(data.visits); },
    flush() { if (timer) { clearTimeout(timer); write(); } }
  };
}
