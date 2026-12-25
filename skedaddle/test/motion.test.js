import test from "node:test";
import assert from "node:assert/strict";
import { rollHead, spring, createPacer, createGovernor } from "../client/motion.js";

const egg = a => 1.6 + .28 * Math.cos(a) + .12 * Math.cos(2 * a + 1);
const fresh = () => ({ roll: 0, c: egg(0), vy: 0, w: 0, tilt: 0, tv: 0, air: false, rest: egg(0) });
const run = (fps, secs = 8, v = 6.8) => { const b = fresh(); let top = 0, low = 9, hits = 0; for (let i = 0; i < fps * secs; i++) { if (rollHead(b, v / fps, 1 / fps, egg) > 1.6) hits++; top = Math.max(top, b.c); low = Math.min(low, b.c - egg(b.roll)); } return { b, top, low, hits }; };

test("the head rolls the same at 30, 60 and 120 frames a second", () => {
  const [a, b, c] = [30, 60, 120].map(f => run(f));
  for (const o of [a, c]) assert.ok(Math.abs(o.b.roll - b.b.roll) < .05, `${o.b.roll} against ${b.b.roll}`);
});
test("it never sinks into the floor, lumps up and down, and settles when it stops", () => {
  const { b, top, low } = run(60);
  assert.ok(low > -1e-6); assert.ok(top > 1.8);
  for (let i = 0; i < 180; i++) rollHead(b, 0, 1 / 60, egg);
  assert.ok(!b.air); assert.ok(Math.abs(b.tilt) < .002); assert.equal(rollHead(b, 0, 1 / 60, egg), 0);
});
test("a knock to the camera dies away", () => { const s = { y: 0, v: 1 }; for (let i = 0; i < 40; i++) spring(s, 1 / 60); assert.ok(Math.abs(s.y) < .001); });
test("the pacer evens out frames without losing time", () => {
  const pace = createPacer(), raws = Array.from({ length: 600 }, (_, i) => 1 / 60 + (i % 3 - 1) * .004), out = raws.map(pace), sum = a => a.reduce((x, y) => x + y);
  assert.ok(Math.abs(sum(raws) - sum(out)) < .02);
  const tail = out.slice(100); assert.ok(Math.max(...tail) - Math.min(...tail) < .002);
  assert.ok(Math.abs(pace(.4) - .4) < .02, "a long freeze is caught up at once");
});
test("the governor drops pixels, then settles for 30 where that doesn't help", () => {
  const g = createGovernor(), many = (r, n = 45) => { let o; for (let i = 0; i < n; i++) o = g.frame(r) || o; return o; };
  assert.equal(many(1 / 60), undefined); assert.equal(many(.033), "less"); assert.equal(many(.033), "undo"); assert.ok(g.steady);
  assert.equal(many(.033), undefined, "30 is fine from now on"); assert.equal(many(.06), "less");
});
