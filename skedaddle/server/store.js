// Runs are kept in memory and saved to a JSON file. One record per player per UK day.
import { readFileSync, writeFileSync, renameSync, existsSync } from "node:fs";

export function makeStore(file) {
  let data = { runs: {} };
  if (file && existsSync(file)) {
    try { data = JSON.parse(readFileSync(file, "utf8")); } catch { data = { runs: {} }; }
  }
  let timer = null;
  const save = () => {
    if (!file) return;
    clearTimeout(timer);
    timer = setTimeout(() => {
      writeFileSync(file + ".tmp", JSON.stringify(data));
      renameSync(file + ".tmp", file);  // atomic swap, so a crash never leaves half a file
    }, 200);
  };
  return {
    key: (date, playerId) => `${date}|${playerId}`,
    get(date, playerId) { return data.runs[this.key(date, playerId)] || null; },
    put(run) { data.runs[this.key(run.date, run.playerId)] = run; save(); return run; },
    forDate(date) { return Object.values(data.runs).filter(r => r.date === date); },
    forPlayer(playerId) { return Object.values(data.runs).filter(r => r.playerId === playerId); },
    flush() { if (timer) { clearTimeout(timer); timer = null; if (file) { writeFileSync(file + ".tmp", JSON.stringify(data)); renameSync(file + ".tmp", file); } } }
  };
}
