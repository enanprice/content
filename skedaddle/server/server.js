// SKEDADDLE server: serves the game and its API. No dependencies beyond Node itself.
//   node server/server.js   (optional env vars: PORT, SKEDADDLE_SECRET, SKEDADDLE_ADMIN_KEY, SKEDADDLE_DATA, SKEDADDLE_CLOCK_OFFSET_MS)
//
// The owner's stats page is at /admin. It asks for the admin key: SKEDADDLE_ADMIN_KEY if set,
// otherwise a random one made on first run and kept in data/state/.admin-key.
import { createServer } from "node:http";
import { readFileSync, existsSync, writeFileSync, mkdirSync } from "node:fs";
import { join, normalize, extname, dirname } from "node:path";
import { randomBytes, createHash, timingSafeEqual } from "node:crypto";
import { fileURLToPath } from "node:url";
import { CONFIG, GAME_NAME, GAME_TAGLINE } from "../shared/config.js";
import { londonDate } from "../shared/date.js";
import { makeService } from "../shared/service.js";
import { makeStore } from "./store.js";
import { makeQuestionSource } from "./questions-store.js";
import { makeLimiter } from "./ratelimit.js";
import { makeIdentity, readCookie } from "./identity.js";
import { adminStats } from "../shared/admin-stats.js";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");
const COOKIE = "sk_pid";
// Only these folders are public. data/ (with the answers) is never served.
const PUBLIC = ["index.html", "admin.html", "client/", "shared/", "fonts/", "favicon.svg"];
const TYPES = { ".html": "text/html; charset=utf-8", ".js": "text/javascript; charset=utf-8", ".css": "text/css; charset=utf-8", ".svg": "image/svg+xml", ".json": "application/json", ".woff2": "font/woff2", ".txt": "text/plain; charset=utf-8" };

export const brand = html => html.replaceAll("%GAME_NAME%", GAME_NAME).replaceAll("%GAME_TAGLINE%", GAME_TAGLINE);

// SKEDADDLE_CLOCK_OFFSET_MS shifts the server clock, for testing midnight and the BST switch by hand.
const OFFSET = Number(process.env.SKEDADDLE_CLOCK_OFFSET_MS) || 0;

/** The admin key: given, from the environment, or made once and kept in the state folder. */
function loadAdminKey(dataDir, given) {
  if (given) return given;
  if (process.env.SKEDADDLE_ADMIN_KEY) return process.env.SKEDADDLE_ADMIN_KEY;
  const file = join(dataDir, "state", ".admin-key");
  if (existsSync(file)) return readFileSync(file, "utf8").trim();
  const key = randomBytes(18).toString("base64url");
  writeFileSync(file, key + "\n", { mode: 0o600 });
  return key;
}
const digest = s => createHash("sha256").update(String(s)).digest();
/** Compare in constant time, so the key can't be guessed a character at a time. */
const sameKey = (given, want) => Boolean(given) && timingSafeEqual(digest(given), digest(want));

export function createApp({ dataDir = process.env.SKEDADDLE_DATA || join(ROOT, "data"), clock = () => Date.now() + OFFSET, secret, adminKey } = {}) {
  mkdirSync(join(dataDir, "state"), { recursive: true });
  const secretFile = join(dataDir, "state", ".secret");
  if (!secret) {
    secret = process.env.SKEDADDLE_SECRET || (existsSync(secretFile) ? readFileSync(secretFile, "utf8") : null);
    if (!secret) { secret = randomBytes(32).toString("hex"); writeFileSync(secretFile, secret); }
  }
  const store = makeStore(join(dataDir, "state", "runs.json"));
  const questions = makeQuestionSource(join(dataDir, "questions"));
  const service = makeService({ store, questions, clock });
  const identity = makeIdentity(secret);
  const answerLimit = makeLimiter(CONFIG.ANSWER_RATE), apiLimit = makeLimiter(CONFIG.API_RATE);
  adminKey = loadAdminKey(dataDir, adminKey);
  const adminLimit = makeLimiter({ capacity: 5, perSecond: 1 / 60 });   // wrong keys: 5, then one a minute

  function send(res, status, body, headers = {}) {
    res.writeHead(status, { "Content-Type": "application/json", "Cache-Control": "no-store", ...headers });
    res.end(JSON.stringify(body));
  }
  function readBody(req) {
    return new Promise(resolve => {
      let raw = "";
      req.on("data", c => { raw += c; if (raw.length > 2000) req.destroy(); });
      req.on("end", () => { try { resolve(JSON.parse(raw || "{}")); } catch { resolve({}); } });
    });
  }
  function serveStatic(req, res) {
    let path = decodeURIComponent(new URL(req.url, "http://x").pathname).replace(/^\/+/, "") || "index.html";
    if (path === "admin" || path === "admin/") path = "admin.html";
    path = normalize(path).replace(/^(\.\.[/\\])+/, "");
    if (!PUBLIC.some(p => p.endsWith("/") ? path.startsWith(p) : path === p)) { res.writeHead(404); return res.end("Not found"); }
    const file = join(ROOT, path);
    if (!existsSync(file)) { res.writeHead(404); return res.end("Not found"); }
    const page = path.endsWith(".html");
    res.writeHead(200, { "Content-Type": TYPES[extname(file)] || "application/octet-stream", "Cache-Control": page ? "no-cache" : "public, max-age=300" });
    // The game's name lives in shared/config.js only; the page is filled in on the way out.
    if (page) return res.end(brand(readFileSync(file, "utf8")));
    res.end(readFileSync(file));
  }

  const server = createServer(async (req, res) => {
    const url = new URL(req.url, "http://x");
    if (!url.pathname.startsWith("/api/")) return serveStatic(req, res);
    const ip = req.socket.remoteAddress || "?";
    if (!apiLimit(ip)) return send(res, 429, { error: "slow-down" });
    if (url.pathname === "/api/health") return send(res, 200, { ok: true, name: GAME_NAME });
    // Practice questions are already public (finished days and the practice set), answers included.
    if (url.pathname === "/api/practice") return send(res, 200, { questions: questions.practice(londonDate(clock())) });

    // The owner's stats. No cookie and no visit is recorded: the key is the only way in.
    if (url.pathname === "/api/admin/stats") {
      const given = req.headers["x-admin-key"];
      if (!sameKey(given, adminKey)) {
        if (!adminLimit(ip)) return send(res, 429, { error: "slow-down" });
        return send(res, 401, { error: "wrong-key" });
      }
      const days = Math.min(90, Math.max(1, Number(url.searchParams.get("days")) || 30));
      return send(res, 200, adminStats({ runs: store.allRuns(), visits: store.allVisits(), today: londonDate(clock()), days, questionsFor: d => questions.forDate(d) }));
    }

    // Who is this? Issue a signed anonymous ID on first contact.
    let playerId = identity.verify(readCookie(req.headers.cookie, COOKIE));
    const headers = {};
    if (!playerId) {
      const fresh = identity.issue();
      playerId = fresh.id;
      headers["Set-Cookie"] = `${COOKIE}=${encodeURIComponent(fresh.cookie)}; Path=/; Max-Age=${60 * 60 * 24 * 400}; HttpOnly; SameSite=Lax`;
    }
    const reply = (out) => send(res, out.status || (out.error ? 400 : 200), out, headers);
    store.touch(londonDate(clock()), playerId, clock());

    if (req.method === "GET" && url.pathname === "/api/session") return reply(service.session(playerId));
    if (req.method === "GET" && url.pathname === "/api/run/state") return reply(service.state(playerId));
    if (req.method === "GET" && url.pathname === "/api/leaderboard") return reply(service.leaderboard(url.searchParams.get("date"), playerId));
    if (req.method === "GET" && url.pathname === "/api/stats") return reply(service.stats(playerId));
    if (req.method === "POST" && url.pathname === "/api/forget") return reply(service.forget(playerId));
    if (req.method === "GET" && url.pathname === "/api/poll") return reply(service.poll(playerId));
    if (req.method === "POST" && url.pathname === "/api/poll") return reply(service.vote(playerId, ((await readBody(req)) || {}).choice));
    if (req.method === "POST" && url.pathname === "/api/name") return reply(service.setName(playerId, ((await readBody(req)) || {}).name));
    if (req.method === "POST" && url.pathname === "/api/run/start") return reply(service.start(playerId, ((await readBody(req)) || {}).name));
    if (req.method === "POST" && url.pathname === "/api/run/serve") return reply(service.serve(playerId));
    if (req.method === "POST" && url.pathname === "/api/run/answer") {
      if (!answerLimit(playerId) || !answerLimit("ip:" + ip)) return send(res, 429, { error: "slow-down" }, headers);
      return reply(service.answer(playerId, await readBody(req)));
    }
    return send(res, 404, { error: "not-found" }, headers);
  });
  return { server, service, store, adminKey };
}

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) {
  const { server } = createApp();
  const port = Number(process.env.PORT) || 8080;
  server.listen(port, () => {
    console.log(`${GAME_NAME} running at http://localhost:${port}`);
    console.log(`Your stats: http://localhost:${port}/admin (key: ${process.env.SKEDADDLE_ADMIN_KEY ? "SKEDADDLE_ADMIN_KEY" : "data/state/.admin-key"})`);
  });
}
