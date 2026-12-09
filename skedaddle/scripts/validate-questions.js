// npm run validate-questions: checks every file in data/questions before it goes live.
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import { readFileSync } from "node:fs";
import { loadAllDays } from "../server/questions-store.js";
import { validateAll, validatePool } from "../shared/questions.js";

const dir = join(dirname(fileURLToPath(import.meta.url)), "..", "data", "questions");
let days;
try { days = loadAllDays(dir); } catch (e) { console.error(`Couldn't read the question files: ${e.message}`); process.exit(1); }
const errors = validateAll(days);
// The practice pool: every question playable, and none that a day also uses.
const practiceFile = join(dir, "..", "practice.json");
try {
  const norm = t => String(t).toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();
  const used = new Map(Object.entries(days).flatMap(([d, qs]) => qs.map(q => [norm(q.question), d])));
  const pool = JSON.parse(readFileSync(practiceFile, "utf8"));
  errors.push(...validatePool(pool));
  for (const q of pool) if (used.has(norm(q.question))) errors.push(`practice ${q.id}: also on ${used.get(norm(q.question))}`);
} catch (e) { errors.push(`practice.json: ${e.message}`); }
const count = Object.keys(days).length;
if (errors.length) {
  console.error(`${errors.length} problem(s) in ${count} day(s):`);
  for (const e of errors) console.error("  - " + e);
  process.exit(1);
}
const checks = Object.values(days).flat().filter(q => q._check);
console.log(`All ${count} days are valid (${count * 20} questions), and so is the practice pool.`);
if (checks.length) {
  console.log(`${checks.length} question(s) are marked for a human fact-check:`);
  for (const q of checks) console.log(`  - ${q.id}: ${q._check}`);
}
