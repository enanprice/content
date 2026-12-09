// One interface, three backends:
//   remote   - the real game: the Node server holds the answers and the clock.
//   demo     - for static hosting with no server (e.g. a shared preview link): the same service
//              code runs in the browser against localStorage. Clearly labelled; not cheat-proof.
//   practice - an unranked run over questions that are already public. Never touches stats.
import { makeService } from "../shared/service.js";
import { pickRun, publicPool, questionsForDate } from "../shared/questions.js";
import { londonDate } from "../shared/date.js";
import { CONFIG } from "../shared/config.js";

const sleep = ms => new Promise(r => setTimeout(r, ms));
const clone = v => JSON.parse(JSON.stringify(v));

function remote() {
  async function call(method, path, body) {
    for (let attempt = 0; ; attempt++) {
      let res;
      try {
        res = await fetch(path, {
          method, cache: "no-store", credentials: "same-origin",
          headers: body ? { "content-type": "application/json" } : {},
          body: body ? JSON.stringify(body) : undefined
        });
      } catch {
        if (attempt < 2) { await sleep(350 * (attempt + 1)); continue; }
        throw new Error("offline");
      }
      if (res.status === 429 && attempt < 3) { await sleep(450); continue; }
      return res.json().catch(() => ({ error: "bad-response" }));
    }
  }
  return {
    mode: "remote",
    session: () => call("GET", "api/session"),
    start: () => call("POST", "api/run/start", {}),
    serve: () => call("POST", "api/run/serve", {}),
    answer: body => call("POST", "api/run/answer", body),
    state: () => call("GET", "api/run/state"),
    leaderboard: () => call("GET", "api/leaderboard"),
    stats: () => call("GET", "api/stats"),
    practicePool: async () => (await call("GET", "api/practice")).questions || []
  };
}

/** Wrap a service so it looks like the server: async, and returns copies, never live objects. */
function local(service, playerId, extra) {
  const wrap = fn => async (...a) => clone(fn(...a));
  return {
    session: wrap(() => service.session(playerId)),
    start: wrap(() => service.start(playerId)),
    serve: wrap(() => service.serve(playerId)),
    answer: wrap(body => service.answer(playerId, body)),
    state: wrap(() => service.state(playerId)),
    leaderboard: wrap(() => service.leaderboard(null, playerId)),
    stats: wrap(() => service.stats(playerId)),
    ...extra
  };
}

function demo({ DAYS, PRACTICE }) {
  // Each reset wipes every saved run from its date on, once per browser, whichever build saved it. Add
  // one whenever a day that may already have been played gets new questions; never remove one.
  const KEY = "skedaddle-demo-runs", RESETS = [
    ["2026-12-08 new bank", "2026-12-06"],
    ["2026-12-08 uk bands", "2026-12-08"],  // Metallica and Kiss swapped for Coldplay and Take That
    ["2026-12-09 ai rated", "2026-12-09"]   // every day from 9 December re-dealt on the averaged AI ratings
  ];
  let runs = {};
  try { runs = JSON.parse(localStorage.getItem(KEY) || "{}"); } catch { runs = {}; }
  const save = () => { try { localStorage.setItem(KEY, JSON.stringify(runs)); } catch { /* private mode */ } };
  try {
    const done = localStorage.getItem("skedaddle-demo-reset");
    const pending = RESETS.slice(RESETS.findIndex(([name]) => name === done) + 1);
    if (pending.length) {
      const from = pending.map(([, date]) => date).sort()[0];
      for (const k of Object.keys(runs)) if (!runs[k] || !(runs[k].date < from)) delete runs[k];
      save();
      localStorage.removeItem("skedaddle-demo-runs-2");
      localStorage.setItem("skedaddle-demo-reset", RESETS[RESETS.length - 1][0]);
    }
  } catch { /* private mode */ }
  const store = {
    get: (d, p) => runs[`${d}|${p}`] || null,
    put: r => { runs[`${r.date}|${r.playerId}`] = r; save(); return r; },
    forDate: d => Object.values(runs).filter(r => r.date === d),
    forPlayer: p => Object.values(runs).filter(r => r.playerId === p)
  };
  let id = null;
  try { id = localStorage.getItem("skedaddle-demo-player"); } catch { /* ignore */ }
  if (!id) { id = Math.random().toString(36).slice(2, 10); try { localStorage.setItem("skedaddle-demo-player", id); } catch { /* ignore */ } }
  const service = makeService({ store, questions: { forDate: d => questionsForDate(d, DAYS, PRACTICE) } });
  return local(service, id, {
    mode: "demo",
    practicePool: async () => publicPool(londonDate(Date.now()), DAYS, PRACTICE)
  });
}

/**
 * Practice questions this browser has already been shown, so runs don't repeat until a tier's
 * unseen questions run out (then that tier starts over).
 */
const SEEN_KEY = "skedaddle-practice-seen";
function freshPool(pool) {
  let seen = new Set();
  try { seen = new Set(JSON.parse(localStorage.getItem(SEEN_KEY) || "[]")); } catch { /* private mode */ }
  const out = [];
  for (const t of CONFIG.TIERS) {
    const all = pool.filter(q => q.difficulty === t.name), unseen = all.filter(q => !seen.has(q.id));
    if (unseen.length < t.to - t.from + 1) { for (const q of all) seen.delete(q.id); out.push(...all); }
    else out.push(...unseen);
  }
  return { pool: out, seen };
}
function markSeen(seen, questions) {
  for (const q of questions) seen.add(q.id);
  try { localStorage.setItem(SEEN_KEY, JSON.stringify([...seen])); } catch { /* private mode */ }
}

/** A throwaway run over public questions. Same rules and timer, nothing saved. */
export function practice(all) {
  const { pool, seen } = freshPool(all);
  const runs = {};
  const store = {
    get: (d, p) => runs[`${d}|${p}`] || null,
    put: r => (runs[`${r.date}|${r.playerId}`] = r),
    forDate: d => Object.values(runs).filter(r => r.date === d),
    forPlayer: p => Object.values(runs).filter(r => r.playerId === p)
  };
  const seed = Math.random().toString(36).slice(2);
  let picked = null;
  const service = makeService({ store, questions: { forDate: date => {
    if (!picked) { picked = pickRun(pool, seed, date); markSeen(seen, picked); }
    return picked.map(q => ({ ...q, date }));
  } } });
  const api = local(service, "practice-" + seed, { mode: "practice" });
  api.leaderboard = async () => null;
  api.stats = async () => null;
  return api;
}

/** Use the server if there is one; otherwise fall back to the in-browser demo if it was bundled. */
export async function connect() {
  try {
    const r = await fetch("api/health", { cache: "no-store" });
    if (r.ok) { const j = await r.json(); if (j && j.ok) return remote(); }
  } catch { /* no server here */ }
  try {
    const data = await import("./demo-data.js");
    return demo(data);
  } catch {
    return null;
  }
}
