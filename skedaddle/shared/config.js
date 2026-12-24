// SKEDADDLE: every tunable value in one place. Shared by the server, the client and the tests.
export const GAME_NAME = "SKEDADDLE";
export const GAME_TAGLINE = "20 questions. One giant stone head. One go a day.";
// The owner's Ko-fi page, e.g. "https://ko-fi.com/yourname". Empty hides the tip button.
export const TIP_URL = "";

export const CONFIG = Object.freeze({
  ROUNDS: 20,
  TIMER_EARLY: 15,        // seconds per question for rounds 1 .. LATE_ROUND_START - 1
  TIMER_LATE: 10,          // seconds per question from LATE_ROUND_START on
  LATE_ROUND_START: 11,
  NETWORK_GRACE_MS: 300,  // an answer may arrive this late and still count
  GUESS_GAP_MS: 250,      // wrong guesses are free, but no faster than this (stops scripts cycling through numbers); under NETWORK_GRACE_MS so the wait never makes an in-time answer late
  MAX_TRIES_KEPT: 30,     // wrong guesses remembered per chamber (for the results screen)
  TIME_ZONE: "Europe/London",
  // Rounds per difficulty tier, in order.
  TIERS: [
    { name: "easy", from: 1, to: 5 },
    { name: "medium", from: 6, to: 10 },
    { name: "hard", from: 11, to: 15 },
    { name: "brutal", from: 16, to: 20 }
  ],
  ANSWER_RATE: { capacity: 6, perSecond: 4 },   // answer endpoint: a short burst, then 4 a second (GUESS_GAP_MS is the real limit)
  API_RATE: { capacity: 40, perSecond: 10 }      // everything else, per IP
});

export function timeLimitMs(round) {
  return (round >= CONFIG.LATE_ROUND_START ? CONFIG.TIMER_LATE : CONFIG.TIMER_EARLY) * 1000;
}

export function tierFor(round) {
  const t = CONFIG.TIERS.find(t => round >= t.from && round <= t.to);
  return t ? t.name : null;
}
