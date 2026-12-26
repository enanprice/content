import test from "node:test";
import assert from "node:assert/strict";
import { hullOf, newHead, stepHead, spring, createPacer, createGovernor } from "../client/motion.js";

// A rough head: taller than it's wide, a jutting nose and a flat neck.
const shape = []; for (let i = 0; i < 3000; i++) { const y = 1 - 2 * (i + .5) / 3000, r = Math.sqrt(1 - y * y), a = i * 2.4; shape.push(1.1 * r * Math.cos(a), Math.max(-1.35, 1.65 * y), 1.35 * r * Math.sin(a) + (Math.abs(y) < .12 && Math.abs(Math.cos(a)) < .2 && Math.sin(a) > 0 ? .25 : 0)); }
const hull = hullOf(shape), low = b => Math.min(...hull.pts.map(a => b.p[1] + b.m[3] * a[0] + b.m[4] * a[1] + b.m[5] * a[2]));
const roll = (fps, v, secs = 12) => { const b = newHead(hull); let turns = 0, sunk = 0, hits = 0, off = 0; for (let i = 0; i < fps * secs; i++) { if (stepHead(b, hull, v / fps, 1 / fps, { g: 13 }) > 1.6) hits++; turns += b.w[0] / fps / 6.283; if (i > fps * 2) { sunk = Math.min(sunk, low(b)); off = Math.max(off, Math.abs(b.p[2]), Math.abs(b.p[0])); } } return { b, turns, sunk, hits, off }; };

test("the head rolls because it grips: about one turn for every length of its outline, at any speed and frame rate", () => {
  for (const v of [2.7, 6.8, 15]) for (const fps of [30, 60, 120]) { const o = roll(fps, v), fair = v * 12 / (6.283 * hull.size); assert.ok(o.turns > fair * .8 && o.turns < fair * 1.15, `${v} m/s at ${fps}: ${o.turns} turns, not ${fair}`); }
});
test("it stays on the floor and on course, and thumps as it goes over", () => { const o = roll(60, 6.8); assert.ok(o.sunk > -.02, `${o.sunk}`); assert.ok(o.off < .6, `${o.off}`); assert.ok(o.hits > 5); });
test("left alone it rocks to a stop", () => { const { b } = roll(60, 6.8); for (let i = 0; i < 600; i++) stepHead(b, hull, 0, 1 / 60, { g: 13 }); assert.ok(Math.hypot(...b.w) < .15, `${b.w}`); assert.ok(Math.abs(low(b)) < .02); });
test("pulled off its plinth it falls to the floor", () => {
  const b = newHead(hull, 1.4); let edge = .8, hardest = 0; for (let i = 0; i < 180; i++) { const d = Math.min(6, i * .08) / 60; hardest = Math.max(hardest, stepHead(b, hull, d, 1 / 60, { g: 13, push: i < 36 ? 9 : 0, stand: 1.4, edge })); edge -= d; }
  assert.ok(hardest > 3, `${hardest}`); assert.ok(b.p[1] < 2.3 && b.p.every(Number.isFinite));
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
