// Prints {prompt: bankId} for every open-bank prompt, using the dealer's own slug rule.
import { readFileSync, readdirSync } from "node:fs";
import { normalize } from "../shared/match.js";
const out = {};
for (const f of readdirSync("data/bank/open").filter(f => f.endsWith(".json")))
  for (const r of JSON.parse(readFileSync("data/bank/open/" + f, "utf8"))) out[r.prompt] = "open-" + normalize(r.prompt).replace(/ /g, "-").slice(0, 60);
console.log(JSON.stringify(out));
