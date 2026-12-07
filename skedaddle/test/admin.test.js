import { test } from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync, cpSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import { adminStats, runMs } from "../shared/admin-stats.js";
import { createApp } from "../server/server.js";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");
const T = iso => Date.parse(iso);

test("daily numbers: visitors, players, new people, time in runs and on site", () => {
  const runs = [
    { date: "2026-12-04", playerId: "a", status: "crushed", score: 7, createdAt: T("2026-12-04T09:00:00Z"), endedAt: T("2026-12-04T09:03:00Z"), answers: [{ round: 1, correct: true, ms: 2000, misses: 1 }, { round: 2, correct: false, ms: 15000 }] },
    { date: "2026-12-04", playerId: "b", status: "escaped", score: 20, createdAt: T("2026-12-04T20:00:00Z"), endedAt: T("2026-12-04T20:05:00Z"), answers: [{ round: 1, correct: true, ms: 4000, misses: 0 }] },
    { date: "2026-12-03", playerId: "a", status: "crushed", score: 3, createdAt: T("2026-12-03T10:00:00Z"), endedAt: T("2026-12-03T10:01:00Z"), answers: [] }
  ];
  const visits = [
    { date: "2026-12-04", playerId: "a", first: T("2026-12-04T08:59:00Z"), last: T("2026-12-04T09:04:00Z"), hits: 30 },
    { date: "2026-12-04", playerId: "b", first: T("2026-12-04T19:59:00Z"), last: T("2026-12-04T20:06:00Z"), hits: 40 },
    { date: "2026-12-04", playerId: "c", first: T("2026-12-04T12:00:00Z"), last: T("2026-12-04T12:01:00Z"), hits: 2 },   // looked, didn't play
    { date: "2026-12-03", playerId: "a", first: T("2026-12-03T10:00:00Z"), last: T("2026-12-03T10:01:00Z"), hits: 5 }
  ];
  const qs = Array.from({ length: 20 }, (_, i) => ({ question: `Q${i + 1}`, difficulty: "easy" }));
  const s = adminStats({ runs, visits, today: "2026-12-04", days: 3, questionsFor: () => qs });
  const [today, yesterday, before] = s.daily;
  assert.equal(today.date, "2026-12-04");
  assert.equal(today.visitors, 3);
  assert.equal(today.newVisitors, 2, "a played yesterday, so only b and c are new");
  assert.equal(today.players, 2);
  assert.equal(today.escaped, 1);
  assert.equal(today.medianScore, 13.5);
  assert.equal(today.totalPlayMs, 8 * 60_000);
  assert.equal(today.medianSiteMs, 5 * 60_000, "median of 5, 7 and 1 minutes");
  assert.equal(today.hourly[9], 1, "09:00 UTC is 09:00 in London in December");
  assert.equal(today.hourly[20], 1);
  assert.equal(yesterday.players, 1);
  assert.equal(before.visitors, 0);
  assert.deepEqual(s.funnel.slice(0, 2).map(r => [r.reached, r.solved, r.medianMs]), [[2, 2, 3000], [1, 0, null]]);
  assert.equal(s.totals.visitors, 3);
  assert.equal(s.totals.returningPlayers, 1);
  assert.equal(runMs({ createdAt: 10, updatedAt: 50 }), 40, "a run still going counts up to its last move");
});

test("HTTP: the stats page needs the key, and checking stats records no visit", async () => {
  const dataDir = mkdtempSync(join(tmpdir(), "skedaddle-"));
  cpSync(join(ROOT, "test", "fixtures", "questions"), join(dataDir, "questions"), { recursive: true });
  cpSync(join(ROOT, "test", "fixtures", "practice.json"), join(dataDir, "practice.json"));
  const clock = { t: Date.parse("2026-12-03T12:00:00Z") };
  const { server, store, adminKey } = createApp({ dataDir, clock: () => clock.t, secret: "test", adminKey: "let-me-in" });
  await new Promise(r => server.listen(0, r));
  const base = `http://127.0.0.1:${server.address().port}`;
  const stats = key => fetch(base + "/api/admin/stats", { headers: key ? { "x-admin-key": key } : {} });
  try {
    assert.equal(adminKey, "let-me-in");
    assert.equal((await fetch(base + "/admin")).status, 200, "the page itself is public; the numbers aren't");
    assert.equal((await stats()).status, 401);
    assert.equal((await stats("let-me-inn")).status, 401);
    // Two players visit; one plays.
    const one = (await fetch(base + "/api/session")).headers.get("set-cookie").split(";")[0];
    await fetch(base + "/api/session");
    await fetch(base + "/api/run/start", { method: "POST", headers: { cookie: one } });
    const ok = await stats("let-me-in");
    assert.equal(ok.status, 200);
    assert.equal(ok.headers.get("set-cookie"), null, "no cookie for the owner");
    const body = await ok.json();
    assert.equal(body.daily[0].visitors, 2);
    assert.equal(body.daily[0].players, 1);
    assert.equal(body.funnel.length, 20);
    assert.equal(store.allVisits().length, 2, "the stats request itself isn't a visit");
    // Guessing keys gets throttled.
    const codes = [];
    for (let i = 0; i < 6; i++) codes.push((await stats("guess" + i)).status);
    assert.ok(codes.includes(429), `expected a 429 in ${codes}`);
  } finally {
    store.flush();
    server.close();
    rmSync(dataDir, { recursive: true, force: true });
  }
});
