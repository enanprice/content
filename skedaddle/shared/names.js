// Leaderboard names. Most players are at school, so names are short, plain and checked for abuse,
// and checked again on the server whatever the page sends.
//
//   - 3 to 16 characters: letters, digits, spaces, _ . -   (accented letters are folded to plain ones)
//   - no links, @handles, emails or long digit runs (phone numbers)
//   - no swearing or slurs, including l33t spellings and spacing tricks ("f.u c k", "sh1t")
//   - names that pose as the game or its owner are reserved
// An empty name takes you back to the anonymous tag ("Runner 4F2").

export const NAME_MIN = 3, NAME_MAX = 16;

// Matched anywhere inside the squashed name: these almost never occur inside an innocent word.
const ANYWHERE = [
  "fuck", "fuk", "fck", "shit", "cunt", "nigg", "nigga", "fagg", "faggot", "retard", "wank", "bollock",
  "twat", "whore", "slut", "bitch", "dick", "cock", "pussy", "penis", "vagina", "boob", "tits", "porn",
  "sex", "rape", "nazi", "hitler", "kkk", "paki", "chink", "spic", "kike", "tranny", "dyke", "nonce",
  "pedo", "paedo", "jizz", "cum", "anal", "anus", "bastard", "prick", "knob", "bellend", "minge", "shag",
  "horny", "nude", "naked", "kill", "suicide", "isis"
];
// Matched only as a whole word: fine inside other words ("class", "grape", "hello").
const WHOLE = ["ass", "arse", "piss", "tit", "fag", "hoe", "ho", "gay", "die", "hell", "crap", "poo", "wee"];
// Words that contain an ANYWHERE entry but are harmless.
const ALLOW = ["scunthorpe", "cocktail", "cockatoo", "peacock", "hancock", "dickens", "sussex", "essex",
  "middlesex", "sextant", "skill", "killer", "kilt", "cumbria", "cucumber", "document", "analog",
  "canal", "banal", "shitake", "therapist", "grape", "drape", "hitchcock", "penistone", "pakistan",
  "spicy", "spice", "dickson", "trape", "cockerel", "shaggy", "prickly"];
const RESERVED = ["skedaddle", "admin", "owner", "moderator", "official", "anthropic", "claude"];

const LEET = { 0: "o", 1: "i", 2: "z", 3: "e", 4: "a", 5: "s", 6: "g", 7: "t", 8: "b", 9: "g", "@": "a", $: "s", "!": "i", "|": "i", "+": "t" };

/** Plain letters only, with l33t undone and repeated letters collapsed ("fuuuck" -> "fuck"). */
function squash(s) {
  const t = [...s.toLowerCase()].map(c => LEET[c] ?? c).join("").replace(/[^a-z]/g, "");
  return t.replace(/(.)\1+/g, "$1");
}
const words = s => s.toLowerCase().split(/[^a-z0-9]+/).filter(Boolean).map(w => [...w].map(c => LEET[c] ?? c).join(""));

/**
 * Check a name. Returns { name } (tidied: trimmed, single spaces) or { error } with a message a
 * player can act on. `{ name: "" }` means "clear my name".
 */
export function checkName(input) {
  let name = String(input ?? "").normalize("NFKD").replace(/[̀-ͯ]/g, "").replace(/\s+/g, " ").trim();
  if (!name) return { name: "" };
  if (name.length < NAME_MIN || name.length > NAME_MAX) return { error: `Names are ${NAME_MIN} to ${NAME_MAX} characters.` };
  if (!/^[A-Za-z0-9 _.\-]+$/.test(name)) return { error: "Letters, numbers, spaces, _ . and - only." };
  if (!/[A-Za-z]/.test(name)) return { error: "Use at least one letter." };
  if (/\d{5,}/.test(name.replace(/[ _.\-]/g, ""))) return { error: "No phone numbers or long numbers." };
  if (/(www|http|\.com|\.co|\.uk|\.net|\.org)/i.test(name)) return { error: "No links." };
  const flat = squash(name), plain = name.toLowerCase().replace(/[^a-z]/g, "");
  if (RESERVED.some(r => flat.includes(squash(r)))) return { error: "That name is reserved. Pick another." };
  let rest = flat;
  for (const a of ALLOW) rest = rest.split(squash(a)).join("");
  // Check the squashed form and the plain form, so "f u c k" and "shitake" are both handled.
  const bad = ANYWHERE.some(w => rest.includes(squash(w))) || words(name).some(w => WHOLE.includes(w) || WHOLE.includes(w.replace(/(.)\1+/g, "$1")));
  if (bad || (plain !== flat && ANYWHERE.some(w => plain.includes(w) && !ALLOW.some(a => plain.includes(a))))) {
    return { error: "Pick a different name. Keep it clean." };
  }
  return { name };
}
