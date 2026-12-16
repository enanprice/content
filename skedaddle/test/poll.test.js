import { test } from "node:test";
import assert from "node:assert/strict";
import { testService } from "./helpers.js";
import { CONFIG } from "../shared/config.js";

const finish = (service, clock, p) => { service.start(p); service.serve(p); clock.t += CONFIG.TIMER_EARLY * 1000 + 5000; service.serve(p); };

test("poll results stay hidden until you vote; one vote each, first one stands", () => {
  const { service, clock, store } = testService();
  const before = service.poll("a");
  assert.equal(before.voted, null);
  assert.equal(before.results, undefined, "no peeking before voting");
  assert.equal(before.options.length, 2);
  assert.equal(service.vote("a", "reward").error, "no-finished-run", "finish today's run first");
  finish(service, clock, "a");
  assert.equal(service.vote("a", "nonsense").error, "bad-choice");
  const after = service.vote("a", "reward");
  assert.equal(after.voted, "reward");
  assert.deepEqual(after.results, { total: 1, counts: { keep: 0, reward: 1 } });
  assert.equal(service.vote("a", "keep").voted, "reward", "can't vote twice");
  finish(service, clock, "b");
  assert.deepEqual(service.vote("b", "keep").results, { total: 2, counts: { keep: 1, reward: 1 } });
  assert.equal(service.poll("c").results, undefined);
  service.forget("b");
  assert.equal(store.pollVote("niche-reward-1", "b"), null, "deleting your data removes your vote");
  assert.deepEqual(service.poll("a").results, { total: 1, counts: { keep: 0, reward: 1 } });
});
