// SPIKEWALL: every tunable value in one place. Shared by the server, the client and the tests.
export const GAME_NAME = "SPIKEWALL";
export const GAME_TAGLINE = "20 chambers. One run a day.";

export const CONFIG = Object.freeze({
  ROUNDS: 20,
  TIMER_EARLY: 15,        // seconds per question for rounds 1 .. LATE_ROUND_START - 1
  TIMER_LATE: 10,          // seconds per question from LATE_ROUND_START on
  LATE_ROUND_START: 11,
  NETWORK_GRACE_MS: 300,  // an answer may arrive this late and still count
  TIME_ZONE: "Europe/London",
  // Rounds per difficulty tier, in order.
  TIERS: [
    { name: "easy", from: 1, to: 5 },
    { name: "medium", from: 6, to: 10 },
    { name: "hard", from: 11, to: 15 },
    { name: "brutal", from: 16, to: 20 }
  ],
  ANSWER_RATE: { capacity: 4, perSecond: 2 },   // answer endpoint: a short burst, then 2 a second
  API_RATE: { capacity: 40, perSecond: 10 }      // everything else, per IP
});

export function timeLimitMs(round) {
  return (round >= CONFIG.LATE_ROUND_START ? CONFIG.TIMER_LATE : CONFIG.TIMER_EARLY) * 1000;
}

export function tierFor(round) {
  const t = CONFIG.TIERS.find(t => round >= t.from && round <= t.to);
  return t ? t.name : null;
}
