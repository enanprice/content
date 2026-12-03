// Reads data/questions/*.json. The answers never leave the server.
import { readdirSync, readFileSync, existsSync } from "node:fs";
import { join } from "node:path";
import { questionsForDate, publicPool } from "../shared/questions.js";

export function loadAllDays(dir) {
  const days = {};
  for (const f of readdirSync(dir)) {
    const m = f.match(/^(\d{4}-\d{2}-\d{2})\.json$/);
    if (m) days[m[1]] = JSON.parse(readFileSync(join(dir, f), "utf8"));
  }
  return days;
}

export function loadPractice(file) {
  return existsSync(file) ? JSON.parse(readFileSync(file, "utf8")) : [];
}

/** `dir` is data/questions; the practice set sits next to it as data/practice.json. */
export function makeQuestionSource(dir) {
  const practiceFile = join(dir, "..", "practice.json");
  let days, practice, loadedAt = 0;
  const fresh = () => {
    // Pick up new days added while the server runs (checked at most once a minute).
    if (Date.now() - loadedAt > 60_000) { days = loadAllDays(dir); practice = loadPractice(practiceFile); loadedAt = Date.now(); }
  };
  return {
    forDate(date) { fresh(); return questionsForDate(date, days, practice); },
    /** Practice questions are public: the practice set and every finished day. */
    practice(today) { fresh(); return publicPool(today, days, practice); }
  };
}
