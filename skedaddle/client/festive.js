// Christmas dressing, 17 December to 1 January (gl-festive.js does the dressing). ?festive / ?nofestive force it on or off.
export function festive(now = new Date()) {
  try {
    const q = new URLSearchParams(location.search);
    if (q.has("festive") || document.documentElement.dataset.festive === "1") return true;
    if (q.has("nofestive")) return false;
  } catch { /* no location (tests) */ }
  const m = now.getMonth() + 1, d = now.getDate();
  return (m === 12 && d >= 17) || (m === 1 && d <= 1);
}
