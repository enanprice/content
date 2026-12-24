import { test } from "node:test";
import assert from "node:assert/strict";
import { checkName } from "../shared/names.js";
import { testService } from "./helpers.js";
import { CONFIG } from "../shared/config.js";

test("ordinary names are kept, tidied and length-checked", () => {
  for (const ok of ["Enan", "Shaggy", "Hitchcock", "Scunthorpe Utd", "Essex Boy", "Killer Bee", "titanic", "Cumbria"]) {
    assert.equal(checkName(ok).name, ok, ok);
  }
  assert.equal(checkName("  Zoë  ").name, "Zoe");
  assert.ok(checkName("ab").error);
  assert.ok(checkName("x".repeat(17)).error);
  assert.ok(checkName("12345").error, "needs a letter");
  assert.equal(checkName("").name, "", "empty clears the name");
});

test("slurs, swears, dodges, phone numbers, links and the game's own name are refused", () => {
  for (const bad of ["N1gga", "f.u.c.k", "fuuuck", "sh i t", "bollocks", "Skedaddle", "Sked4ddle", "07123456789", "www.x.com"]) {
    assert.ok(checkName(bad).error, bad);
  }
});

test("a name can only go on a finished run, and then shows on the leaderboard", () => {
  const { service, clock } = testService();
  const P = "namer";
  assert.equal(service.setName(P, "Enan").error, "no-finished-run");
  service.start(P);
  assert.equal(service.setName(P, "Enan").error, "no-finished-run", "not mid-run");
  service.serve(P);
  clock.t += CONFIG.TIMER_EARLY * 1000 + 5000;  // crushed on round 1
  service.serve(P);
  assert.ok(service.state(P).run.status !== "running");
  assert.equal(service.setName(P, "fuck").error, "bad-name");
  assert.deepEqual(service.setName(P, "Enan"), { ok: true, name: "Enan" });
  let you = service.leaderboard(null, P).you;
  assert.equal(you.name, "Enan");
  assert.equal(you.named, true);
  service.start("other"); service.serve("other"); clock.t += CONFIG.TIMER_EARLY * 1000 + 5000; service.serve("other");
  assert.equal(service.setName("other", "enan").error, "name-taken", "names are unique per day");
  service.setName(P, "");
  you = service.leaderboard(null, P).you;
  assert.equal(you.named, false);
  assert.notEqual(you.name, "Enan");
});

test("a run starts under its name, and a refused name doesn't use up the day's run", () => {
  const { service, clock } = testService();
  assert.equal(service.start("a", "fuck").error, "bad-name");
  assert.equal(service.state("a").run, null, "no run was used up");
  assert.ok(service.start("a", "Enan").run);
  assert.equal(service.start("b", "enan").error, "name-taken", "even while the first runner is still going");
  assert.equal(service.state("b").run, null);
  service.serve("a"); clock.t += CONFIG.TIMER_EARLY * 1000 + 5000; service.serve("a");
  assert.equal(service.leaderboard(null, "a").you.name, "Enan");
});

test("forgetting a player deletes every one of their runs and only theirs", () => {
  const { service, clock } = testService();
  for (const P of ["a", "b"]) { service.start(P); service.serve(P); }
  clock.t += CONFIG.TIMER_EARLY * 1000 + 5000;
  for (const P of ["a", "b"]) service.serve(P);
  assert.deepEqual(service.forget("a"), { ok: true, removed: 1 });
  assert.equal(service.state("a").run, null);
  assert.equal(service.leaderboard(null, "b").total, 1);
});
