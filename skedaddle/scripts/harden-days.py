# One-off (16 Dec 2026): make rounds 14-20 harder for adults from 17 Dec, and take UK-only
# Note: after it ran, 27 Dec round 20 was swapped by hand (its sauce question repeated 12 Dec) for the heraldry one,
# and the Old English letter answers lost their symbol forms. Re-running it would reshuffle 17 Dec onward.
# questions out of rounds 1-5. Rounds 14-16 keep three of the day's existing late questions;
# rounds 17-20 get new ones from data/bank/open/hard.json. Displaced questions go back to
# data/bank/open-unused.json.
import json, glob, random, re, unicodedata
FIRST = "2026-12-17"
KEEP = {  # date: existing late questions kept for rounds 14-16, easiest first
 "2026-12-17": ["A boxing weight class below heavyweight", "An official Disney Princess with a five-letter name", "A pH indicator"],
 "2026-12-18": ["A battle of the First World War", "A vector quantity", "A game series made by Valve"],
 "2026-12-19": ["A US state with a double letter in its name", "A kind of seal", "A region in the Pokémon games"],
 "2026-12-20": ["An Impressionist or Post-Impressionist painter", "A James Bond film with a one-word title", "A flatfish"],
 "2026-12-21": ["An equestrian sport", "A layer of the atmosphere", "A monarch of Scotland before 1707"],
 "2026-12-22": ["A Hindu god or goddess", "A stage in a star's life cycle", "A two-digit prime that's still prime reversed"],
 "2026-12-23": ["A fairy tale by Hans Christian Andersen", "A unit named after a scientist", "A logic gate"],
 "2026-12-24": ["A Jewish festival or holy day", "A brand of guitar", "A simple machine"],
 "2026-12-25": ["A kind of cloud", "A type of malware, other than a virus", "A war named after how long it lasted"],
 "2026-12-26": ["A bird in the crow family, other than a crow", "A US state that starts and ends with the same letter", "An Android version named after a sweet treat"],
 "2026-12-27": ["A civilisation of the Americas before 1492", "A part of the brain", "A member of BTS"],
 "2026-12-28": ["A position in rugby union", "A ballet move or position", "An element whose symbol and name start differently"],
 "2026-12-29": ["A country with a double letter in its name", "A type of bridge", "A strong acid"],
 "2026-12-30": ["A sun god or goddess from any mythology", "A stitch in sewing or knitting", "A chemical element whose name ends in '-ine'"],
 "2026-12-31": ["A Viking leader, real or from the sagas", "A kind of plastic", "A national capital with a one-syllable name"],
 "2027-01-01": ["A real pirate or privateer from history", "A breed of rabbit", "A three-digit square that's a palindrome"],
 "2027-01-02": ["A battle of the Napoleonic Wars", "A singing voice type, like in a choir", "A subatomic particle (not proton, neutron, electron)"],
}
FRONT = {  # (date, question to replace) -> unused bank id
 ("2026-12-17", "A BBC TV channel, past or present"): "open-percussion-instrument",
 ("2026-12-20", "A UK supermarket chain (trading in 2026)"): "open-board-game",
 ("2026-12-21", "A kind of house or home in the UK"): "open-bird-that-cant-fly",
 ("2026-12-22", "A UK theme park, past or present"): "open-country-with-land-in-its-name",
 ("2026-12-18", "A UK charity with shops on the high street"): "open-font-typeface",
}
LATE_EASE = [40, 35, 30, 24, 19, 14, 10]  # rounds 14-20, adult-calibrated
TIER = lambda r: "easy" if r <= 5 else "medium" if r <= 10 else "hard" if r <= 15 else "brutal"

def norm(s): return re.sub(r"[^a-z0-9]", "", unicodedata.normalize("NFKD", s).encode("ascii", "ignore").decode().lower())
def keys(q): return {norm(x) for a in q["answers"] for x in (a if isinstance(a, list) else [a])}
import subprocess
IDS = json.loads(subprocess.run(["node", "scripts/bank-ids.mjs"], capture_output=True, text=True, check=True).stdout)
_slug = lambda s: re.sub(r"-+", "-", re.sub(r"[^a-z0-9]+", "-", unicodedata.normalize("NFKD", s).encode("ascii", "ignore").decode().lower())).strip("-")

bank = {}
for f in glob.glob("data/bank/open/*.json"):
    for raw in json.load(open(f)):
        bank[IDS[raw["prompt"]]] = dict(raw, area=f.split("/")[-1][:-5])
hard = [dict(r, id=IDS[r["prompt"]]) for r in json.load(open("data/bank/open/hard.json")) if "drop" not in r]
assert len(hard) >= 68, len(hard)
hard.sort(key=lambda r: -r["tier"])          # hardest first
by_round = {20: hard[0:17], 19: hard[17:34], 18: hard[34:51], 17: hard[51:68]}
unused = json.load(open("data/bank/open-unused.json"))
days = {f[-15:-5]: json.load(open(f)) for f in sorted(glob.glob("data/questions/*.json")) if f[-15:-5] >= FIRST}

def record(raw, date, rnd, ease):
    r = {"id": f"{date}-r{rnd:02d}", "date": date, "round": rnd, "difficulty": TIER(rnd), "category": raw["category"],
         "question": raw["prompt"].strip(), "answers": raw["answers"]}
    rej = [x for x in raw.get("reject", []) if isinstance(x, str) and x.strip()]
    if rej: r["reject"] = rej
    r.update(explanation=raw["explanation"], source=raw["sources"][0], bankId=IDS[raw["prompt"]], ease=ease)
    return r

displaced = []
# front swaps
for (date, qtext), bid in FRONT.items():
    d = days[date]; i = next(i for i, q in enumerate(d) if q["question"] == qtext)
    lo = d[i + 1]["ease"]; hi = d[i - 1]["ease"] if i else 100
    raw = bank[bid]; e = next(u["ease"] for u in unused if u["id"] == bid)
    displaced.append(d[i]); d[i] = record(raw, date, i + 1, max(lo, min(hi, e)))
    unused = [u for u in unused if u["id"] != bid]

# late rounds
random.seed(1217)
def fits(r, cats, seen):
    return cats.count(r["category"]) < 2 and (not cats or cats[-1] != r["category"]) and not (keys(r) & seen)
for attempt in range(2000):
    pools = {r: random.sample(v, 17) for r, v in by_round.items()}
    plan = {}
    for date in sorted(days):
        d = days[date]
        kept = [next(q for q in d if q["question"] == t and q["round"] >= 14) for t in KEEP[date]]
        cats = [q["category"] for q in kept]
        seen = set().union(*(keys(q) for q in d[:13] + kept))
        new = []
        for rnd in (17, 18, 19, 20):
            pick = next((r for r in pools[rnd] if fits(r, cats, seen)), None)
            if pick is None: break
            pools[rnd].remove(pick); new.append(pick); cats.append(pick["category"]); seen |= keys(pick)
        if len(new) < 4: break
        plan[date] = (kept, new)
    if len(plan) == len(days): break
else:
    raise SystemExit("no valid arrangement")
print("arranged after", attempt + 1, "tries")

for date, (kept, new) in plan.items():
    d = days[date]
    out = d[:13]
    for j, q in enumerate(kept):
        q = dict(q, id=f"{date}-r{14 + j:02d}", round=14 + j, difficulty=TIER(14 + j), ease=min(LATE_EASE[j], out[-1]["ease"] - 1))
        out.append(q)
    for j, raw in enumerate(new):
        out.append(record(raw, date, 17 + j, LATE_EASE[3 + j]))
    displaced += [q for q in d[13:] if q["question"] not in KEEP[date]]
    json.dump(out, open(f"data/questions/{date}.json", "w"), ensure_ascii=False, indent=2); open(f"data/questions/{date}.json", "a").write("\n")
    print(date, " | ".join(q["question"] for q in out[13:]))
for f in FRONT: pass
# displaced questions go back to the unused list (they were never played)
for q in displaced:
    if q.get("bankId") and not any(u["id"] == q["bankId"] for u in unused):
        unused.append({"id": q["bankId"], "question": q["question"], "area": bank.get(q["bankId"], {}).get("area", "?"), "ease": round(q["ease"])})
json.dump(unused, open("data/bank/open-unused.json", "w"), ensure_ascii=False, indent=2); open("data/bank/open-unused.json", "a").write("\n")
print(len(displaced), "displaced;", len(unused), "unused now")
