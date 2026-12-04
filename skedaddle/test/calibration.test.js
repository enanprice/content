import { test } from "node:test";
import assert from "node:assert/strict";
import { fitRasch, questionReport } from "../shared/calibration.js";
import { mulberry32 } from "../shared/rng.js";

const TIERS = ["easy", "medium", "hard", "brutal"];
const rank = xs => { const idx = xs.map((x, i) => [x, i]).sort((a, b) => a[0] - b[0]); const r = []; idx.forEach(([, i], k) => (r[i] = k)); return r; };
const spearman = (a, b) => { const ra = rank(a), rb = rank(b), n = a.length; return 1 - (6 * ra.reduce((s, x, i) => s + (x - rb[i]) ** 2, 0)) / (n * (n * n - 1)); };

/** Simulate the real game: 20 questions in a row, the run ends at the first miss. */
function simulate(trueDifficulty, players = 1500, seed = 7) {
  const rnd = mulberry32(seed);
  const normal = () => Math.sqrt(-2 * Math.log(rnd() + 1e-12)) * Math.cos(2 * Math.PI * rnd());
  const runs = [];
  for (let p = 0; p < players; p++) {
    const ability = 2.5 + normal();          // players are good: most get past the easy ones
    const answers = [];
    for (let i = 0; i < trueDifficulty.length; i++) {
      const correct = rnd() < 1 / (1 + Math.exp(-(ability - trueDifficulty[i])));
      answers.push({ round: i + 1, correct, misses: 0, ms: 3000 });
      if (!correct) break;
    }
    runs.push({ playerId: "p" + p, date: "2026-12-04", status: answers.every(a => a.correct) ? "escaped" : "crushed", answers });
  }
  return runs;
}
const questions = d => Array.from({ length: 20 }, (_, i) => ({ id: `q${i + 1}`, round: i + 1, difficulty: TIERS[Math.floor(i / 5)], question: `Q${i + 1}` }));

test("Rasch fit recovers question difficulty even though runs stop at the first miss", () => {
  const truth = Array.from({ length: 20 }, (_, i) => -1 + i * 0.25);
  const { rows } = questionReport(simulate(truth), questions);
  const est = rows.map(r => r.difficulty);
  assert.ok(spearman(truth, est) > 0.9, `rank correlation ${spearman(truth, est)}`);
  // Raw % solved is fooled by who gets that far: the late questions look far easier than they are.
  const naive = rows.map(r => -r.solved);
  assert.ok(spearman(truth, naive) < spearman(truth, est));
});

test("a question that plays harder than its tier gets flagged", () => {
  const truth = Array.from({ length: 20 }, (_, i) => -1 + i * 0.25);
  truth[2] = 4.2;                                  // round 3 is "easy" but brutal in practice
  const { rows } = questionReport(simulate(truth, 2500, 11), questions);
  const r3 = rows.find(r => r.round === 3);
  assert.match(r3.flag || "", /too hard for easy/);
  assert.ok(rows.filter(r => r.flag).length <= 3, rows.filter(r => r.flag).map(r => `${r.round}: ${r.flag}`).join("; "));
});

test("fitRasch: more solves means lower difficulty, and nothing blows up on all-right or all-wrong items", () => {
  const rs = [];
  for (let p = 0; p < 50; p++) { rs.push({ player: p, item: "always", y: 1 }, { player: p, item: "never", y: 0 }, { player: p, item: "half", y: p % 2 }); }
  const { difficulty } = fitRasch(rs);
  assert.ok(difficulty.get("always") < difficulty.get("half") && difficulty.get("half") < difficulty.get("never"));
  for (const v of difficulty.values()) assert.ok(Number.isFinite(v));
});
