// Adds accepted answers to days already dealt: node scripts/accept.js additions.json
// { "2026-12-26 r5": { "Knuckle": ["Finger"], "+": ["Neck"], "-": ["Neck"], "!": ["Bernini"] } }
// An existing answer: more ways to type it. "+": new answers. "-": take off the wrong list. "!": put on it.
import { readFileSync, writeFileSync } from "node:fs";
import { judgeAny } from "../shared/match.js";
const todo = JSON.parse(readFileSync(process.argv[2], "utf8")), dir = new URL("../data/questions/", import.meta.url);
for (const [where, what] of Object.entries(todo)) {
  const [day, r] = where.split(" r"), file = new URL(`${day}.json`, dir), text = readFileSync(file, "utf8"), all = JSON.parse(text), q = all[r - 1];
  const same = (a, b) => (Array.isArray(a) ? a[0] : a).toLowerCase() === b.toLowerCase();
  q.reject = (q.reject || []).filter(x => !(what["-"] || []).includes(x)); q.reject.push(...(what["!"] || []).filter(x => !q.reject.includes(x)));
  for (const [k, l] of Object.entries(what)) {
    if ("-!".includes(k)) continue;
    if (k === "+") { q.answers.push(...l.filter(x => !judgeAny(x, { ...q }).exact || !judgeAny(x, { ...q }).correct)); continue; }
    const i = q.answers.findIndex(a => same(a, k)); if (i < 0) { console.log(`${where}: no answer "${k}"`); continue; }
    q.answers[i] = [...new Set([q.answers[i], l].flat())];
  }
  for (const x of Object.entries(what).filter(([k]) => !"-!".includes(k)).flatMap(([, l]) => l)) if (!judgeAny(x, { ...q }).correct) console.log(`${where}: "${x}" still refused`);
  for (const x of what["!"] || []) if (judgeAny(x, { ...q }).correct) console.log(`${where}: "${x}" still accepted`);
  writeFileSync(file, JSON.stringify(all, null, text.includes("\n  ") ? (text.match(/\n( +)\S/) || [])[1].length : 0) + (text.endsWith("\n") ? "\n" : ""));
}
