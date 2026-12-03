// Token buckets: `capacity` requests at once, refilling at `perSecond`.
export function makeLimiter({ capacity, perSecond }) {
  const buckets = new Map();
  return function allow(key, now = Date.now()) {
    let b = buckets.get(key);
    if (!b) { b = { tokens: capacity, at: now }; buckets.set(key, b); }
    b.tokens = Math.min(capacity, b.tokens + ((now - b.at) / 1000) * perSecond);
    b.at = now;
    if (buckets.size > 50_000) buckets.clear();  // keep memory bounded under abuse
    if (b.tokens < 1) return false;
    b.tokens -= 1;
    return true;
  };
}
