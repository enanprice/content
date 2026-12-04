// Measuring how hard each question really is, from how people did on it.
//
// Raw "% solved" is misleading here: only strong players reach chamber 18, so late questions look
// easier than they are. A Rasch model (the simplest item response theory model) fixes that by
// estimating each player's ability and each question's difficulty together:
//
//     P(player p solves question q) = 1 / (1 + e^-(ability_p - difficulty_q))
//
// Difficulty is in logits: 0 means a typical player has an even chance; +1 is noticeably harder.
// A run stops at the first miss, but that depends only on answers we've already seen, so the
// estimates stay unbiased (in the jargon, the missing data is "missing at random").

const sigmoid = x => 1 / (1 + Math.exp(-x));

/**
 * Fit a Rasch model. `responses` is a list of { player, item, y } with y = 1 for solved.
 * A weak normal prior (sd `priorSd`) keeps estimates finite for players or questions with
 * all-right or all-wrong records. Returns { ability: Map, difficulty: Map }.
 */
export function fitRasch(responses, { iterations = 60, priorSd = 2 } = {}) {
  const ability = new Map(), difficulty = new Map();
  const byPlayer = new Map(), byItem = new Map();
  for (const r of responses) {
    if (!byPlayer.has(r.player)) { byPlayer.set(r.player, []); ability.set(r.player, 0); }
    if (!byItem.has(r.item)) { byItem.set(r.item, []); difficulty.set(r.item, 0); }
    byPlayer.get(r.player).push(r); byItem.get(r.item).push(r);
  }
  const prior = 1 / (priorSd * priorSd);
  // Alternate one Newton step per parameter; the log-likelihood is concave, so this converges.
  for (let it = 0; it < iterations; it++) {
    for (const [p, rs] of byPlayer) {
      let g = -prior * ability.get(p), h = -prior;
      for (const r of rs) { const pr = sigmoid(ability.get(p) - difficulty.get(r.item)); g += r.y - pr; h -= pr * (1 - pr); }
      ability.set(p, ability.get(p) - g / h);
    }
    for (const [q, rs] of byItem) {
      let g = -prior * difficulty.get(q), h = -prior;
      for (const r of rs) { const pr = sigmoid(ability.get(r.player) - difficulty.get(q)); g += -(r.y - pr); h -= pr * (1 - pr); }
      difficulty.set(q, difficulty.get(q) - g / h);
    }
  }
  return { ability, difficulty };
}

const median = xs => { const s = [...xs].sort((a, b) => a - b); return s.length ? (s.length % 2 ? s[(s.length - 1) / 2] : (s[s.length / 2 - 1] + s[s.length / 2]) / 2) : null; };

/**
 * Per-question report from finished runs. `questionsFor(date)` returns that day's 20 questions.
 * Rows: { id, date, round, tier, question, reached, solved, firstGuess, medianMs, difficulty, flag }.
 * A question is flagged when it has at least `minReached` players and its fitted difficulty is
 * below the median of the tier before it ("too easy") or above the tier after's ("too hard").
 */
export function questionReport(runs, questionsFor, { minReached = 30, tiers = ["easy", "medium", "hard", "brutal"] } = {}) {
  const responses = [], meta = new Map();
  for (const run of runs) {
    if (run.status !== "crushed" && run.status !== "escaped") continue;
    const qs = questionsFor(run.date);
    for (const a of run.answers || []) {
      const q = qs[a.round - 1];
      if (!q) continue;
      if (!meta.has(q.id)) meta.set(q.id, { id: q.id, date: run.date, round: a.round, tier: q.difficulty, question: q.question, reached: 0, solved: 0, firstGuess: 0, times: [] });
      const m = meta.get(q.id);
      m.reached++;
      if (a.correct) { m.solved++; m.times.push(a.ms); if (!a.misses) m.firstGuess++; }
      responses.push({ player: run.playerId, item: q.id, y: a.correct ? 1 : 0 });
    }
  }
  const { difficulty } = fitRasch(responses);
  const rows = [...meta.values()].map(m => ({
    id: m.id, date: m.date, round: m.round, tier: m.tier, question: m.question, reached: m.reached,
    solved: m.solved / m.reached, firstGuess: m.firstGuess / m.reached, medianMs: median(m.times),
    difficulty: Math.round(difficulty.get(m.id) * 100) / 100, flag: null
  }));
  const enough = rows.filter(r => r.reached >= minReached);
  const tierMed = tiers.map(t => median(enough.filter(r => r.tier === t).map(r => r.difficulty)));
  for (const r of enough) {
    const i = tiers.indexOf(r.tier);
    if (i > 0 && tierMed[i - 1] != null && r.difficulty < tierMed[i - 1]) r.flag = `too easy for ${r.tier}: easier than the typical ${tiers[i - 1]} question`;
    else if (i < tiers.length - 1 && tierMed[i + 1] != null && r.difficulty > tierMed[i + 1]) r.flag = `too hard for ${r.tier}: harder than the typical ${tiers[i + 1]} question`;
  }
  return { rows: rows.sort((a, b) => a.date.localeCompare(b.date) || a.round - b.round), tierMedians: Object.fromEntries(tiers.map((t, i) => [t, tierMed[i]])), responses: responses.length };
}
