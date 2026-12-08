// One interface, three backends:
//   remote   - the real game: the Node server holds the answers and the clock.
//   demo     - for static hosting with no server (e.g. a shared preview link): the same service
//              code runs in the browser against localStorage. Clearly labelled; not cheat-proof.
//   practice - an unranked run over questions that are already public. Never touches stats.
import { makeService } from "../shared/service.js";
import { pickRun, publicPool, questionsForDate } from "../shared/questions.js";
import { londonDate } from "../shared/date.js";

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
  // The key changes when a day's questions are replaced, so a run saved against the old questions
  // doesn't lock the player out of the new ones. Runs on days that didn't change are carried over.
  const KEY = "skedaddle-demo-runs-2", OLD = "skedaddle-demo-runs", UNCHANGED_UNTIL = "2026-12-05";
  let runs = {};
  try {
    const saved = localStorage.getItem(KEY);
    if (saved) runs = JSON.parse(saved);
    else for (const [k, r] of Object.entries(JSON.parse(localStorage.getItem(OLD) || "{}"))) if (r && r.date <= UNCHANGED_UNTIL) runs[k] = r;
  } catch { runs = {}; }
  const save = () => { try { localStorage.setItem(KEY, JSON.stringify(runs)); } catch { /* private mode */ } };
  // "?reset" forgets today's run in this browser, so the owner can replay the day. The demo isn't
  // cheat-proof anyway (the answers ship with the page), so this gives nothing away.
  try {
    const url = new URL(location.href);
    if (url.searchParams.has("reset")) {
      const today = londonDate(Date.now());
      for (const k of Object.keys(runs)) if (runs[k].date === today) delete runs[k];
      save();
      url.searchParams.delete("reset");
      history.replaceState(null, "", url.pathname + url.search + url.hash);
    }
  } catch { /* no location (tests) */ }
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

/** A throwaway run over public questions. Same rules and timer, nothing saved. */
export function practice(pool) {
  const runs = {};
  const store = {
    get: (d, p) => runs[`${d}|${p}`] || null,
    put: r => (runs[`${r.date}|${r.playerId}`] = r),
    forDate: d => Object.values(runs).filter(r => r.date === d),
    forPlayer: p => Object.values(runs).filter(r => r.playerId === p)
  };
  const seed = Math.random().toString(36).slice(2);
  const service = makeService({ store, questions: { forDate: date => pickRun(pool, seed, date) } });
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
