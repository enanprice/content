#!/usr/bin/env node
// How hard each question turned out to be, from real runs (data/state/runs.json).
//
//   npm run question-stats              all days
//   npm run question-stats -- 2026-12-04 one day
//
// Columns: players who reached it, % who solved it, % who solved it first guess, median time to
// the right answer, and the fitted Rasch difficulty in logits (see shared/calibration.js).
// Flags mark questions that played easier or harder than their tier. Use them to reorder
// future days and to learn which kinds of question are harder than they look.
import { readFileSync, existsSync } from "node:fs";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import { loadAllDays, loadPractice } from "../server/questions-store.js";
import { questionsForDate } from "../shared/questions.js";
import { questionReport } from "../shared/calibration.js";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");
const DATA = process.env.SKEDADDLE_DATA || join(ROOT, "data");
const file = join(DATA, "state", "runs.json");
if (!existsSync(file)) { console.log(`No runs yet (${file} doesn't exist).`); process.exit(0); }

const days = loadAllDays(join(DATA, "questions")), practice = loadPractice(join(DATA, "practice.json"));
const only = process.argv[2];
const runs = Object.values(JSON.parse(readFileSync(file, "utf8")).runs || {}).filter(r => !only || r.date === only);
const { rows, tierMedians, responses } = questionReport(runs, d => questionsForDate(d, days, practice));
const pct = x => `${Math.round(x * 100)}%`.padStart(4);
console.log(`${runs.length} runs, ${responses} answers. Median difficulty by tier: ${Object.entries(tierMedians).map(([t, v]) => `${t} ${v ?? "?"}`).join(", ")}\n`);
let date = null;
for (const r of rows) {
  if (r.date !== date) { date = r.date; console.log(`== ${date}    reached  solved  1st-guess  median  difficulty`); }
  console.log(`  r${String(r.round).padStart(2, "0")} ${r.tier.padEnd(6)} ${String(r.reached).padStart(6)}   ${pct(r.solved)}    ${pct(r.firstGuess)}   ${r.medianMs == null ? "   –  " : (r.medianMs / 1000).toFixed(1).padStart(5) + "s"}  ${r.difficulty.toFixed(2).padStart(6)}  ${r.question.slice(0, 60)}`);
  if (r.flag) console.log(`        ! ${r.flag}`);
}
console.log("\nQuestions reached by fewer than 30 players aren't flagged; the estimates are too noisy.");
