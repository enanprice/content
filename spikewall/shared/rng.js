// Deterministic randomness: the same seed gives the same numbers on every device and on the server.
export function hashString(s) {
  let h = 2166136261 >>> 0;
  for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); }
  return h >>> 0;
}

export function mulberry32(seed) {
  let a = seed >>> 0;
  return function () {
    a = (a + 0x6D2B79F5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** A copy of `items` shuffled by a seed string (Fisher-Yates). */
export function seededShuffle(items, seed) {
  const out = items.slice(), rand = mulberry32(hashString(String(seed)));
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(rand() * (i + 1));
    [out[i], out[j]] = [out[j], out[i]];
  }
  return out;
}

/** The order a given player sees the 4 options of a given round in: display slot -> original index. */
export function optionOrder(date, playerId, round) {
  return seededShuffle([0, 1, 2, 3], `${date}|${playerId}|${round}`);
}
