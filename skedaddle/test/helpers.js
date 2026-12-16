import { loadAllDays, loadPractice } from "../server/questions-store.js";
import { questionsForDate } from "../shared/questions.js";
import { makeService } from "../shared/service.js";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";

// Tests use a fixed set of simple questions (test/fixtures), so editing the real ones in data/
// never breaks them. A separate test checks that the real data files are valid.
export const FIXTURES = join(dirname(fileURLToPath(import.meta.url)), "fixtures");
const DATA = FIXTURES;
export const DAYS = loadAllDays(join(DATA, "questions"));
export const PRACTICE = loadPractice(join(DATA, "practice.json"));

export function memoryStore() {
  const runs = {}, polls = {};
  return {
    pollVote: (poll, p) => polls[poll]?.[p] || null,
    putVote: (poll, p, c) => { (polls[poll] ||= {})[p] ??= c; },
    pollCounts: poll => { const c = {}; for (const v of Object.values(polls[poll] || {})) c[v] = (c[v] || 0) + 1; return c; },
    get: (d, p) => runs[`${d}|${p}`] || null,
    put: r => (runs[`${r.date}|${r.playerId}`] = r),
    forDate: d => Object.values(runs).filter(r => r.date === d),
    forPlayer: p => Object.values(runs).filter(r => r.playerId === p),
    removePlayer: p => { for (const v of Object.values(polls)) delete v[p]; let n = 0; for (const k of Object.keys(runs)) if (runs[k].playerId === p) { delete runs[k]; n++; } return n; }
  };
}

/** A service on a fake clock you can move with `clock.t`. */
export function testService(startIso = "2026-12-03T12:00:00Z") {
  const clock = { t: Date.parse(startIso) };
  const store = memoryStore();
  const service = makeService({ store, questions: { forDate: d => questionsForDate(d, DAYS, PRACTICE) }, clock: () => clock.t });
  return { clock, store, service };
}

/** What to type to answer a round correctly. */
export function rightText(date, round) {
  return questionsForDate(date, DAYS, PRACTICE)[round - 1].answer;
}
export const WRONG = "definitely not this";
