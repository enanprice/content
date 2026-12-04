import { test } from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync, cpSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import { createApp } from "../server/server.js";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");

test("HTTP: cookie identity, no answers in responses, data folder not served, answer rate limit", async () => {
  const dataDir = mkdtempSync(join(tmpdir(), "skedaddle-"));
  cpSync(join(ROOT, "test", "fixtures", "questions"), join(dataDir, "questions"), { recursive: true });
  cpSync(join(ROOT, "test", "fixtures", "practice.json"), join(dataDir, "practice.json"));
  const clock = { t: Date.parse("2026-12-03T12:00:00Z") };
  const { server, store } = createApp({ dataDir, clock: () => clock.t, secret: "test" });
  await new Promise(r => server.listen(0, r));
  const base = `http://127.0.0.1:${server.address().port}`;
  try {
    const s = await fetch(base + "/api/session");
    const cookie = s.headers.get("set-cookie").split(";")[0];
    assert.match(cookie, /^sk_pid=/);
    const call = (path, body) => fetch(base + path, { method: body ? "POST" : "GET", headers: { cookie, "content-type": "application/json" }, body: body && JSON.stringify(body) }).then(async r => ({ status: r.status, json: await r.json() }));
    await call("/api/run/start", {});
    const served = await call("/api/run/serve", {});
    assert.equal(served.json.run.question.round, 1);
    assert.equal(JSON.stringify(served.json).includes("Tokyo"), false);
    // Practice hands out only public questions: nothing from today or later.
    const practice = await call("/api/practice");
    assert.ok(practice.json.questions.length >= 20);
    assert.ok(!practice.json.questions.some(q => q.date >= "2026-12-03" && q.date !== "practice"));
    // The question files are never served.
    assert.equal((await fetch(base + "/data/questions/2026-12-03.json")).status, 404);
    assert.equal((await fetch(base + "/server/server.js")).status, 404);
    // A forged cookie is ignored and a new player is issued instead.
    const forged = await fetch(base + "/api/session", { headers: { cookie: "sk_pid=someoneelse.bad" } });
    assert.ok(forged.headers.get("set-cookie"));
    // Hammering the answer endpoint gets rate limited.
    const statuses = [];
    for (let i = 0; i < 8; i++) statuses.push((await call("/api/run/answer", { round: 7, text: "x" })).status);
    assert.ok(statuses.includes(429), `expected a 429 in ${statuses}`);
    assert.ok(statuses.slice(0, 4).every(s => s === 409), "out-of-turn answers are rejected");
  } finally {
    store.flush();
    server.close();
    rmSync(dataDir, { recursive: true, force: true });
  }
});
