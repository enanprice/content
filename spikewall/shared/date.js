// Dates in the game's own time zone (UK time). The maze changes at 00:00 Europe/London, BST or GMT.
import { CONFIG } from "./config.js";

const fmt = new Intl.DateTimeFormat("en-CA", {
  timeZone: CONFIG.TIME_ZONE, year: "numeric", month: "2-digit", day: "2-digit",
  hour: "2-digit", minute: "2-digit", second: "2-digit", hourCycle: "h23"
});

function parts(ms) {
  const p = {};
  for (const { type, value } of fmt.formatToParts(new Date(ms))) p[type] = value;
  return p;
}

/** "YYYY-MM-DD" for the UK calendar day containing the instant `ms`. */
export function londonDate(ms = Date.now()) {
  const p = parts(ms);
  return `${p.year}-${p.month}-${p.day}`;
}

/** Milliseconds until the next 00:00 in the UK, handling the BST/GMT switch. */
export function msUntilNextLondonMidnight(ms = Date.now()) {
  const today = londonDate(ms);
  // Walk forward in coarse then fine steps until the UK date changes. At most ~25 hours away.
  let lo = ms, hi = ms + 26 * 3600e3;
  while (hi - lo > 1) {
    const mid = Math.floor((lo + hi) / 2);
    if (londonDate(mid) === today) lo = mid; else hi = mid;
  }
  return hi - ms;
}

/** The UK date `days` days after the date string `d` (calendar arithmetic, no time zones involved). */
export function addDays(d, days) {
  const [y, m, day] = d.split("-").map(Number);
  const t = new Date(Date.UTC(y, m - 1, day + days));
  return t.toISOString().slice(0, 10);
}
