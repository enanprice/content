// SKEDADDLE on Cloudflare. The Worker only routes: every /api/ request goes to a single Durable Object,
// which runs the same game code as the Node server (shared/service.js) against its own SQLite store.
// One object means one copy of every run, so the clock, the answers and the leaderboard can't disagree.
//
// Players are anonymous. The first reply hands out a signed token (an x-skedaddle-token header) that the
// page keeps in localStorage and sends back; a header, not a cookie, because the page lives on another
// site and browsers block third-party cookies.
import { DurableObject } from "cloudflare:workers";
import { CONFIG, GAME_NAME } from "../../shared/config.js";
import { londonDate, addDays } from "../../shared/date.js";
import { ownerStats } from "../../shared/owner-stats.js";
import { makeService } from "../../shared/service.js";
import { questionsForDate, publicPool } from "../../shared/questions.js";
import { isOver } from "../../shared/engine.js";
import { makeLimiter } from "../../server/ratelimit.js";
import { DAYS, PRACTICE } from "./data.js";

const TOKEN = "x-skedaddle-token";
// The answers page: the browser stretches the password with PBKDF2 (salt below, 310,000 rounds) and sends
// the result; only its SHA-256 is kept here. The password itself is in no file.
const ANSWERS_SALT = "a55568ab7b73ef1755b215fb9b9150cb";
const ANSWERS_CHECK = "29a719acb85d279a01a6bafc317088f25be67796dea361461181928408871b0b";

const enc = new TextEncoder();
const hex = buf => [...new Uint8Array(buf)].map(b => b.toString(16).padStart(2, "0")).join("");
const b64url = bytes => btoa(String.fromCharCode(...bytes)).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
const sha256 = async s => hex(await crypto.subtle.digest("SHA-256", enc.encode(s)));
/** Compare two strings without stopping at the first difference. */
function same(a, b) {
  if (typeof a !== "string" || typeof b !== "string" || a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return diff === 0;
}

function corsHeaders(request, env) {
  const origin = request.headers.get("origin");
  const allowed = String(env.ORIGINS || "").split(",").map(s => s.trim()).filter(Boolean);
  const local = /^http:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/.test(origin || "");
  if (!origin || !(allowed.includes(origin) || local)) return {};
  return {
    "Access-Control-Allow-Origin": origin,
    "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
    "Access-Control-Allow-Headers": `content-type, ${TOKEN}`,
    "Access-Control-Expose-Headers": TOKEN,
    "Access-Control-Max-Age": "86400",
    "Vary": "Origin"
  };
}

export default {
  async fetch(request, env) {
    const cors = corsHeaders(request, env);
    if (request.method === "OPTIONS") return new Response(null, { status: 204, headers: cors });
    const url = new URL(request.url);
    let res;
    if (!url.pathname.startsWith("/api/")) res = new Response(`${GAME_NAME} server. The game is at https://enanprice.github.io/skedaddle/`, { status: 404 });
    else res = await env.GAME.get(env.GAME.idFromName("main")).fetch(request);
    const out = new Response(res.body, res);
    for (const [k, v] of Object.entries(cors)) out.headers.set(k, v);
    return out;
  }
};

export class Game extends DurableObject {
  constructor(ctx, env) {
    super(ctx, env);
    this.sql = ctx.storage.sql;
    this.sql.exec(`CREATE TABLE IF NOT EXISTS runs (date TEXT NOT NULL, player TEXT NOT NULL, data TEXT NOT NULL, PRIMARY KEY (date, player)) WITHOUT ROWID`);
    this.sql.exec(`CREATE INDEX IF NOT EXISTS runs_player ON runs (player)`);
    this.sql.exec(`CREATE TABLE IF NOT EXISTS polls (poll TEXT NOT NULL, player TEXT NOT NULL, choice TEXT NOT NULL, at INTEGER NOT NULL, PRIMARY KEY (poll, player)) WITHOUT ROWID`);
    this.sql.exec(`CREATE TABLE IF NOT EXISTS meta (k TEXT PRIMARY KEY, v TEXT NOT NULL)`);
    let secret = this.sql.exec(`SELECT v FROM meta WHERE k = 'secret'`).toArray()[0]?.v;
    if (!secret) {
      secret = hex(crypto.getRandomValues(new Uint8Array(32)));
      this.sql.exec(`INSERT INTO meta (k, v) VALUES ('secret', ?)`, secret);
    }
    this.key = crypto.subtle.importKey("raw", enc.encode(secret), { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
    this.store = this.makeStore();
    this.service = makeService({ store: this.store, questions: { forDate: d => questionsForDate(d, DAYS, PRACTICE) } });
    // Per player, the same limits as the Node server. Per address they're looser: a school or office
    // puts a whole room behind one IP.
    this.apiLimit = makeLimiter(CONFIG.API_RATE);
    this.ipLimit = makeLimiter({ capacity: 300, perSecond: 60 });
    this.answerLimit = makeLimiter(CONFIG.ANSWER_RATE);
    this.answersLimit = makeLimiter({ capacity: 5, perSecond: 1 / 60 });   // wrong passwords: 5, then one a minute
  }

  /** The same interface as server/store.js. Runs in play stay in memory, so the engine can change them in place. */
  makeStore() {
    const sql = this.sql, live = new Map(), days = new Map();
    const parse = rows => rows.map(r => live.get(`${r.date}|${r.player}`) || JSON.parse(r.data));
    return {
      get(date, player) {
        const k = `${date}|${player}`;
        if (live.has(k)) return live.get(k);
        const row = sql.exec(`SELECT data FROM runs WHERE date = ? AND player = ?`, date, player).toArray()[0];
        if (!row) return null;
        const run = JSON.parse(row.data);
        if (live.size > 20000) live.clear();
        live.set(k, run);
        return run;
      },
      put(run) {
        const k = `${run.date}|${run.playerId}`;
        sql.exec(`INSERT INTO runs (date, player, data) VALUES (?, ?, ?) ON CONFLICT (date, player) DO UPDATE SET data = excluded.data`,
          run.date, run.playerId, JSON.stringify(run));
        if (isOver(run)) live.delete(k); else live.set(k, run);
        days.get(run.date)?.set(run.playerId, run);
        return run;
      },
      // A day's runs for the leaderboard: read from disk once, then kept up to date by put(). This object
      // is the only writer, so the copy can't go stale. Only the three most recent days are kept.
      forDate(date) {
        let day = days.get(date);
        if (!day) {
          const runs = parse(sql.exec(`SELECT date, player, data FROM runs WHERE date = ?`, date).toArray());
          day = new Map(runs.map(r => [r.playerId, r]));
          days.set(date, day);
          for (const d of [...days.keys()].sort().slice(0, -3)) days.delete(d);
        }
        return [...day.values()];
      },
      forPlayer(player) { return parse(sql.exec(`SELECT date, player, data FROM runs WHERE player = ?`, player).toArray()); },
      pollVote(poll, player) { return sql.exec(`SELECT choice FROM polls WHERE poll = ? AND player = ?`, poll, player).toArray()[0]?.choice || null; },
      putVote(poll, player, choice) { sql.exec(`INSERT OR IGNORE INTO polls (poll, player, choice, at) VALUES (?, ?, ?, ?)`, poll, player, choice, Date.now()); },
      pollCounts(poll) { return Object.fromEntries(sql.exec(`SELECT choice, COUNT(*) AS n FROM polls WHERE poll = ? GROUP BY choice`, poll).toArray().map(r => [r.choice, r.n])); },
      removePlayer(player) {
        sql.exec(`DELETE FROM polls WHERE player = ?`, player);
        const n = sql.exec(`DELETE FROM runs WHERE player = ?`, player).rowsWritten;
        for (const k of [...live.keys()]) if (k.endsWith("|" + player)) live.delete(k);
        for (const day of days.values()) day.delete(player);
        return n;
      }
    };
  }

  async sign(id) { return b64url(new Uint8Array(await crypto.subtle.sign("HMAC", await this.key, enc.encode(id)))).slice(0, 22); }
  async verify(token) {
    const [id, sig] = String(token || "").split(".");
    return id && sig && /^[\w-]{8,32}$/.test(id) && same(sig, await this.sign(id)) ? id : null;
  }

  async fetch(request) {
    const url = new URL(request.url), path = url.pathname, method = request.method;
    const ip = request.headers.get("cf-connecting-ip") || "?";
    const send = (status, body, headers = {}) => new Response(JSON.stringify(body), {
      status, headers: { "content-type": "application/json", "cache-control": "no-store", ...headers }
    });
    // Always read the whole body first: replying before it's read breaks the connection.
    const raw = method === "POST" ? await request.text() : "";
    const readBody = () => {
      if (raw.length > 2000) return {};
      try { return JSON.parse(raw || "{}"); } catch { return {}; }
    };
    if (!this.ipLimit(ip)) return send(429, { error: "slow-down" });
    const today = londonDate(Date.now());

    if (path === "/api/health") return send(200, { ok: true, name: GAME_NAME });
    // Practice questions are already public (finished days and the practice set), answers included.
    if (path === "/api/practice") return send(200, { questions: publicPool(today, DAYS, PRACTICE) });
    // The host's answers page: every day, every accepted answer, for the right password only.
    if (path === "/api/answers" && method === "POST") {
      const { key } = readBody();
      if (!same(await sha256(String(key || "")), ANSWERS_CHECK)) {
        if (!this.answersLimit(ip)) return send(429, { error: "slow-down" });
        return send(401, { error: "wrong-password" });
      }
      return send(200, { salt: ANSWERS_SALT, days: DAYS });
    }
    if (path === "/api/answers") return send(200, { salt: ANSWERS_SALT });
    // The owner's player numbers, for the stats panel in the game. Same password as the answers page.
    if (path === "/api/owner/stats" && method === "POST") {
      const { key } = readBody();
      if (!same(await sha256(String(key || "")), ANSWERS_CHECK)) {
        if (!this.answersLimit(ip)) return send(429, { error: "slow-down" });
        return send(401, { error: "wrong-password" });
      }
      const from = addDays(today, -13);
      const runs = this.sql.exec(`SELECT data FROM runs WHERE date >= ?`, from).toArray().map(r => JSON.parse(r.data));
      const allTime = this.sql.exec(`SELECT COUNT(*) AS n FROM runs`).toArray()[0].n;
      return send(200, { ...ownerStats(runs, today, 14, questionsForDate(today, DAYS, PRACTICE)), allTime });
    }

    let player = await this.verify(request.headers.get(TOKEN));
    const headers = {};
    if (!player) {
      player = b64url(crypto.getRandomValues(new Uint8Array(12)));
      headers[TOKEN] = `${player}.${await this.sign(player)}`;
    }
    if (!this.apiLimit(player)) return send(429, { error: "slow-down" }, headers);
    const reply = out => send(out.status || (out.error ? 400 : 200), out, headers);
    const s = this.service;
    if (method === "GET" && path === "/api/session") return reply(s.session(player));
    if (method === "GET" && path === "/api/run/state") return reply(s.state(player));
    if (method === "GET" && path === "/api/leaderboard") return reply(s.leaderboard(url.searchParams.get("date"), player));
    if (method === "GET" && path === "/api/stats") return reply(s.stats(player));
    if (method === "POST" && path === "/api/forget") return reply(s.forget(player));
    if (method === "GET" && path === "/api/poll") return reply(s.poll(player));
    if (method === "POST" && path === "/api/poll") return reply(s.vote(player, (readBody() || {}).choice));
    if (method === "POST" && path === "/api/name") return reply(s.setName(player, (readBody() || {}).name));
    if (method === "POST" && path === "/api/run/start") return reply(s.start(player, (readBody() || {}).name));
    if (method === "POST" && path === "/api/run/serve") return reply(s.serve(player));
    if (method === "POST" && path === "/api/run/answer") {
      if (!this.answerLimit(player)) return send(429, { error: "slow-down" }, headers);
      return reply(s.answer(player, readBody()));
    }
    return send(404, { error: "not-found" }, headers);
  }
}
