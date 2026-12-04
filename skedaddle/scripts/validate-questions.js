// npm run validate-questions: checks every file in data/questions before it goes live.
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import { readFileSync } from "node:fs";
import { loadAllDays } from "../server/questions-store.js";
import { validateAll, validateDay } from "../shared/questions.js";

const dir = join(dirname(fileURLToPath(import.meta.url)), "..", "data", "questions");
let days;
try { days = loadAllDays(dir); } catch (e) { console.error(`Couldn't read the question files: ${e.message}`); process.exit(1); }
const errors = validateAll(days);
// The practice set follows the same rules, and mustn't reuse a daily question.
const practiceFile = join(dir, "..", "practice.json");
try {
  const used = new Map(Object.entries(days).flatMap(([d, qs]) => qs.map(q => [String(q.question).toLowerCase().replace(/[^a-z0-9]+/g, " ").trim(), d])));
  errors.push(...validateDay("practice", JSON.parse(readFileSync(practiceFile, "utf8")), used));
} catch (e) { errors.push(`practice.json: ${e.message}`); }
const count = Object.keys(days).length;
if (errors.length) {
  console.error(`${errors.length} problem(s) in ${count} day(s):`);
  for (const e of errors) console.error("  - " + e);
  process.exit(1);
}
const checks = Object.values(days).flat().filter(q => q._check);
console.log(`All ${count} days are valid (${count * 20} questions), and so is the practice set.`);
if (checks.length) {
  console.log(`${checks.length} question(s) are marked for a human fact-check:`);
  for (const q of checks) console.log(`  - ${q.id}: ${q._check}`);
}
