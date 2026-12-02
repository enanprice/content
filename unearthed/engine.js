/* Unearthed answer engine: normalising, autocorrect and rarity lookup.
 *
 * An answer is split into words, each word is folded to a canonical form
 * (plurals, tenses, synonyms, numerals), then compared against every accepted
 * phrasing for the year. Each word in a phrasing must be matched by some word
 * in the answer; spelling slips are forgiven by edit distance, so the year's
 * own vocabulary is what the answer gets corrected towards.
 */
(function (root) {
  "use strict";

  const STOP = new Set(("the a an of in on at to for by and or was were is are be been being from with that this " +
    "these those his her its their he she it they them did does do had has have as into onto when where which who " +
    "whom what year happened happen happens event also then there about after before during while i me we our you " +
    "your just very really").split(" "));

  const GROUPS = [
    ["america", "american", "americans", "usa", "us", "united states"],
    ["britain", "british", "uk", "brits", "great britain"],
    ["england", "english"], ["france", "french"], ["russia", "russian", "russians"],
    ["soviet", "soviets", "ussr"], ["china", "chinese"], ["japan", "japanese"], ["spain", "spanish"],
    ["poland", "polish", "poles"], ["germany", "german", "germans"], ["dutch", "netherlands", "holland"],
    ["italy", "italian"], ["ottoman", "ottomans", "turkey", "turkish", "turks"], ["mexico", "mexican"],
    ["scotland", "scottish", "scots"], ["ireland", "irish"], ["sweden", "swedish"],
    ["moon", "lunar"], ["born", "birth", "birthday"],
    ["die", "died", "dies", "death", "dead", "deaths", "dying", "passes", "passed", "perished", "perishes"],
    ["assassinate", "assassinated", "assassination", "assassin", "murder", "murdered", "murders", "kill",
      "killed", "killing", "stabbed", "slain"],
    ["shot", "shoot", "shooting", "shoots"],
    ["found", "founded", "founding", "foundation", "establish", "established", "establishment", "create",
      "created", "creation", "formed", "formation"],
    ["invent", "invented", "invention", "inventor", "invents"],
    ["publish", "published", "publication", "publishes", "wrote", "written", "writes", "released", "release",
      "releases", "write"],
    ["battle", "battles", "fight", "fought"], ["war", "wars"], ["independence", "independent"],
    ["sink", "sank", "sinking", "sunk", "sinks"],
    ["erupt", "eruption", "erupted", "erupts", "eruptions", "explode", "exploded", "explosion", "explodes"],
    ["volcano", "volcanic", "volcanoes"], ["land", "landing", "landed", "lands"],
    ["earthquake", "quake", "earthquakes"],
    ["fire", "fires", "burn", "burned", "burnt", "burning", "burns", "blaze", "inferno", "caught fire"],
    ["first", "1st"], ["2", "ii", "second", "2nd", "two"], ["3", "iii", "third", "3rd", "three"],
    ["4", "iv", "fourth", "4th", "four"], ["5", "v", "fifth", "5th", "five"], ["6", "vi", "sixth", "six"],
    ["7", "vii", "seventh", "seven"], ["8", "viii", "eighth", "eight"], ["9", "ix", "ninth", "nine"],
    ["10", "ten", "tenth"], ["11", "xi", "eleven", "eleventh"], ["12", "xii", "twelve", "twelfth"],
    ["13", "xiii", "thirteenth", "thirteen"], ["14", "xiv", "fourteenth"], ["16", "xvi", "sixteenth"],
    ["18", "xviii", "eighteenth"], ["30", "thirty"], ["47", "fortyseventh"], ["48", "fortyeighth"],
    ["100", "hundred"], ["1000", "thousand", "thousandth"],
    ["execute", "executed", "execution", "executes", "hanged", "hang", "hung", "beheaded", "guillotined"],
    ["crown", "crowned", "coronation", "enthroned"],
    ["marry", "married", "marries", "marriage", "wedding", "wed", "weds"],
    ["end", "ends", "ended", "ending"], ["open", "opens", "opened", "opening"],
    ["abdicate", "abdicates", "abdicated", "abdication"],
    ["exile", "exiled", "exiles", "banish", "banished", "banishment"],
    ["escape", "escapes", "escaped", "fled", "flee", "flees"],
    ["elect", "elected", "election", "elections"],
    ["premiere", "premieres", "premiered", "debut", "debuts", "debuted", "aired", "airs", "broadcast"],
    ["flight", "flights", "flies", "flew", "fly", "flying"], ["ship", "boat", "vessel"],
    ["riot", "riots", "rioting", "uprising", "rising", "revolt", "rebellion", "rebel", "rebels"],
    ["tornado", "twister", "cyclone"], ["tv", "television"], ["movie", "film", "films", "movies"],
    ["book", "novel"], ["president", "presidency", "presidential"],
    ["inaugurate", "inaugurated", "inauguration", "sworn"],
    ["gay", "lgbt", "lgbtq", "queer", "homosexual"], ["woman", "women", "female", "females"],
    ["vote", "votes", "voting", "suffrage", "voted", "ballot"], ["football", "soccer"],
    ["mister", "mr"], ["saint", "st"], ["telescope", "telescopes", "spyglass"],
    ["colour", "color", "colours", "colors"], ["theatre", "theater"]
  ];

  const PHRASES = [
    [/\bunited states( of america)?\b/g, "america"], [/\bu s a\b/g, "america"], [/\bu s\b/g, "america"],
    [/\bu k\b/g, "britain"], [/\bgreat britain\b/g, "britain"], [/\bworld war (one|1|i)\b/g, "ww1"],
    [/\bwwi\b/g, "ww1"], [/\bwwii\b/g, "ww2"], [/\bworld war (two|2|ii)\b/g, "ww2"], [/\bsecond world war\b/g, "ww2"], [/\bfirst world war\b/g, "ww1"], [/\bnew york city\b/g, "new york"], [/\bnyc\b/g, "new york"],
    [/\bsoviet union\b/g, "soviet"], [/\bcaught fire\b/g, "fire"], [/\bforty (seventh|seven)\b/g, "47"],
    [/\bforty (eighth|eight)\b/g, "48"]
  ];

  const CANON = Object.create(null);
  for (const g of GROUPS) for (const w of g) if (!w.includes(" ")) CANON[w] = g[0];

  function stem(t) {
    if (/^\d+$/.test(t)) return t;
    if (t.length > 4 && t.endsWith("ies")) return t.slice(0, -3) + "y";
    if (t.length > 3 && t.endsWith("s") && !/(ss|us|is|os)$/.test(t)) return t.slice(0, -1);
    return t;
  }

  function canon(t) {
    if (CANON[t]) return CANON[t];
    const s = stem(t);
    return CANON[s] || s;
  }

  function words(s) {
    s = String(s).toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "");
    s = s.replace(/&/g, " and ").replace(/['’`]/g, "");
    s = s.replace(/(\d+)(st|nd|rd|th)\b/g, "$1");
    s = s.replace(/[^a-z0-9]+/g, " ");
    for (const [re, rep] of PHRASES) s = s.replace(re, rep);
    return s.trim().split(/\s+/).filter(Boolean);
  }

  function tokenize(s) {
    return words(s).map(canon).filter(t => !STOP.has(t));
  }

  // Optimal string alignment distance, giving up once it exceeds `max`.
  function osa(a, b, max) {
    const la = a.length, lb = b.length;
    if (Math.abs(la - lb) > max) return max + 1;
    let prev2 = null, prev = new Array(lb + 1), cur;
    for (let j = 0; j <= lb; j++) prev[j] = j;
    for (let i = 1; i <= la; i++) {
      cur = new Array(lb + 1);
      cur[0] = i;
      let rowMin = cur[0];
      for (let j = 1; j <= lb; j++) {
        const cost = a[i - 1] === b[j - 1] ? 0 : 1;
        let v = Math.min(prev[j] + 1, cur[j - 1] + 1, prev[j - 1] + cost);
        if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) v = Math.min(v, prev2[j - 2] + 1);
        cur[j] = v;
        if (v < rowMin) rowMin = v;
      }
      if (rowMin > max) return max + 1;
      prev2 = prev;
      prev = cur;
    }
    return prev[lb];
  }

  // Words that carry the grammar of an answer ("born", "war") are never typo-corrected
  // into something else, or "Kim Philby born" would match the Corn Laws.
  const EXACT = new Set(["born", "die", "war", "sink", "land", "open", "end", "elect", "crown", "shot", "fire",
    "flight", "ship", "book", "movie", "tv", "vote", "gay", "first", "saint", "mister", "found", "invent",
    "publish", "battle", "execute", "marry", "escape", "exile", "riot", "erupt", "assassinate"]);

  // How well one typed word stands in for one expected word (0 = not at all).
  function similarity(inp, pat) {
    if (inp === pat) return 1;
    if (EXACT.has(inp) || EXACT.has(pat)) return 0;
    const num = /^\d+$/;
    if (num.test(inp) || num.test(pat)) return 0;
    const la = inp.length, lb = pat.length, mn = Math.min(la, lb), mx = Math.max(la, lb);
    if (la >= 4 && la < lb && pat.startsWith(inp) && la / lb >= 0.75) return 0.9;  // a cut-off name ("tolki"), not extra letters ("random" isn't "rand")
    if (lb <= 3 || la <= 2) return 0;
    const allowed = lb >= 10 ? 2 : 1;  // names: one slip, two in long ones ("einstein" must not become "milstein")
    const d = osa(inp, pat, allowed);
    if (d <= allowed) return 1 - 0.12 * d;
    if (la >= 5 && la < lb && la / lb >= 0.6 && osa(inp, pat.slice(0, la), 1) <= 1) return 0.7;
    return 0;
  }

  function compilePatterns(str) {
    const out = [];
    for (const raw of String(str).split(";")) {
      const p = raw.trim();
      if (!p) continue;
      const slots = p.split(/\s+/).map(w => [...new Set(w.split("|").flatMap(a => tokenize(a)))]).filter(a => a.length);
      if (!slots.length) continue;
      out.push({ slots, weight: slots.length });
      if (slots.length >= 2 && slots.every(s => s.length === 1)) {
        const joined = slots.map(s => s[0]).join("");
        if (joined.length >= 6) out.push({ slots: [[joined]], weight: slots.length, joined: true });
      }
    }
    return out;
  }

  function scorePatterns(inToks, pats, bonus) {
    let best = 0, bestQ = 0;
    for (const pat of pats) {
      const used = new Set();
      let total = 0, ok = true;
      for (const alts of pat.slots) {
        let b = 0, bi = -1;
        for (let i = 0; i < inToks.length; i++) {
          if (used.has(i)) continue;
          for (const a of alts) {
            // A run-together phrase ("newyork") must be typed whole, give or take one slip.
            let s = pat.joined ? (inToks[i] === a ? 1 : osa(inToks[i], a, 1) <= 1 ? 0.88 : 0) : similarity(inToks[i], a);
            if (pat.slots.length === 1 && a.length <= 5 && s < 1) s = 0;  // a short name on its own must be exact: "some" isn't "Home"
            if (pat.slots.length === 1 && s < 0.85) s = 0;  // and a lone longer name needs the whole word: "random" isn't "Randolph"
            if (s > b) { b = s; bi = i; }
          }
        }
        if (b === 0) { ok = false; break; }
        used.add(bi);
        total += b;
      }
      if (!ok) continue;
      const q = total / pat.slots.length;
      if (q < 0.6) continue;
      const s = pat.weight + q * 0.6 + bonus;
      if (s > best) { best = s; bestQ = q; }
    }
    return { score: best, q: bestQ };
  }

  function inputTokens(text) {
    const toks = tokenize(text);
    const extra = [];
    for (let i = 0; i + 1 < toks.length; i++) extra.push(toks[i] + toks[i + 1]);
    return { toks, all: toks.concat(extra) };
  }

  function compileYears(years) {
    for (const y of years) {
      y.events.forEach((e, i) => { e.i = i; e.pats = compilePatterns(e.p); });
      for (const d of y.decoys) d.pats = compilePatterns(d.p);
    }
    return years;
  }

  function bestEvent(year, all) {
    let best = null;
    for (const e of year.events) {
      // On a tie the better-known person wins: "Winston Churchill" means the prime minister, not the novelist.
      const r = scorePatterns(all, e.pats, (e.a ? 0 : 0.05) + (5 - e.t) * 0.002);
      if (r.score > 0 && (!best || r.score > best.score)) best = { ev: e, score: r.score, q: r.q };
    }
    return best;
  }

  // Judge an answer for one year. `years` is the whole compiled list, used to spot
  // answers that belong to a different year in today's dig.
  function judge(years, yearIndex, text) {
    const year = years[yearIndex];
    const { toks, all } = inputTokens(text);
    if (!toks.length) return { kind: "empty" };

    const hit = bestEvent(year, all);
    let decoy = null;
    for (const d of year.decoys) {
      const r = scorePatterns(all, d.pats, 0);
      if (r.score > 0 && (!decoy || r.score > decoy.score)) decoy = { d, score: r.score };
    }
    if (decoy && (!hit || decoy.score >= hit.score)) return { kind: "decoy", year: decoy.d.y, message: decoy.d.m };

    if (hit) {
      const saysBorn = toks.includes("born"), saysDied = toks.includes("die");
      if (hit.ev.k === "d" && saysBorn && !saysDied) return { kind: "lifespan", event: hit.ev, was: "died" };
      if (hit.ev.k === "b" && saysDied && !saysBorn) return { kind: "lifespan", event: hit.ev, was: "born" };
      return { kind: "hit", event: hit.ev, quality: hit.q, tokens: toks };
    }

    let other = null;
    years.forEach((y, i) => {
      if (i === yearIndex) return;
      const r = bestEvent(y, all);
      if (r && r.score >= 1.5 && (!other || r.score > other.score)) other = { yi: i, score: r.score };
    });
    if (other) return { kind: "otheryear", yearIndex: other.yi, label: years[other.yi].label };
    return { kind: "miss" };
  }

  // Ways people type a person's name: "Vincent van Gogh" -> full name and "vincent gogh";
  // "Charles XI of Sweden" -> also "charles xi"; "Diana, Princess of Wales" -> also "diana princess".
  const TITLE = new Set(["sir", "saint", "st", "king", "queen", "prince", "princess", "pope", "lord", "lady", "duke",
    "duchess", "count", "countess", "baron", "emperor", "empress", "tsar", "sultan", "cardinal", "general", "admiral",
    "captain", "dr", "jr", "sr"]);
  function personPatterns(name) {
    const clean = name.replace(/\s*\(.*?\)/g, "").trim();
    const out = new Set();
    // Titles come off the front ("Pope Innocent XIII") and Jr/Sr off the end, never from the middle ("Martin Luther King").
    const strip = s => {
      // "A. M. Homes" -> "am homes", so initials stay part of the name instead of vanishing as "a".
      const w = words(s).reduce((acc, x) => {
        if (x.length === 1 && acc.length && /^[a-z]+$/.test(acc[acc.length - 1]) && acc.single) { acc[acc.length - 1] += x; }
        else { acc.push(x); }
        acc.single = x.length === 1;
        return acc;
      }, []);
      let a = 0, b = w.length;
      while (a < b - 1 && TITLE.has(w[a])) a++;
      while (b - 1 > a && (w[b - 1] === "jr" || w[b - 1] === "sr")) b--;
      return w.slice(a, b);
    };
    const full = strip(clean);
    out.add(full.join(" "));
    const head = clean.split(",")[0];
    const headT = strip(head);
    if (headT.length >= 2) out.add(headT.join(" "));
    const before = strip(head.split(/ of /i)[0]);
    if (before.length >= 2) out.add(before.join(" "));
    if (headT.length >= 3) out.add(headT[0] + " " + headT[headT.length - 1]);
    if (clean.includes(",")) {  // "Diana, Princess of Wales" -> "princess diana"
      const role = words(clean.split(",")[1] || "").find(x => TITLE.has(x));
      if (role && headT.length) out.add(role + " " + headT.join(" "));
    }
    // A pattern that boils down to one ordinary word ("homes") would match far too much; keep it only for one-word names.
    return [...out].filter(p => tokenize(p).length >= 2 || full.length === 1);
  }

  const api = { tokenize, similarity, compileYears, judge, osa, personPatterns };
  root.UnearthedEngine = api;
  if (typeof module !== "undefined" && module.exports) module.exports = api;
})(typeof window !== "undefined" ? window : globalThis);
