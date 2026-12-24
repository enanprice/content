import { test } from "node:test";
import assert from "node:assert/strict";
import { existsSync } from "node:fs";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import { FIGURES, FIRST_DAY, figureFor } from "../shared/figures.js";
import { loadAllDays } from "../server/questions-store.js";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");

test("every figure has a head, and no figure comes back until all have had a day", () => {
  for (const id of Object.keys(FIGURES)) for (const f of [`${id}.glb`, `${id}_arm.webp`]) assert.ok(existsSync(join(ROOT, "assets3d/heads", f)), f);
  const days = Array.from({ length: Object.keys(FIGURES).length }, (_, i) => new Date(Date.parse(FIRST_DAY) + i * 86400000).toISOString().slice(0, 10));
  assert.equal(new Set(days.map(d => figureFor(d).id)).size, days.length);
  assert.equal(figureFor("2026-12-25").id, "lincoln");
  assert.equal(figureFor("2027-03-28").name.length > 0, true);
  assert.ok(FIGURES[figureFor("2026-12-03").id]);   // days before the first still get one
});

test("each scheduled day asks one question about that day's figure", () => {
  for (const [date, qs] of Object.entries(loadAllDays(join(ROOT, "data/questions")))) {
    if (date < FIRST_DAY) continue;
    assert.deepEqual(qs.filter(q => q.figure).map(q => q.figure), [figureFor(date).id], date);
  }
});
