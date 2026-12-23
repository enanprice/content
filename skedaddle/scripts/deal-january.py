# Deals 3-16 January 2027 from data/bank/open/january.json, the unused leftovers and a few never-dealt bank questions.
# Rounds climb by ease; no category twice in a row or more than 3 times a day; no answers given away within a day;
# at most one UK-only question a day, never in rounds 1-5. Never overwrites a day unless --force (nothing here is live yet).
import itertools, json, glob, random, re, subprocess, sys, unicodedata, datetime, os
DAYS = [str(datetime.date(2027, 1, 3) + datetime.timedelta(d)) for d in range(14)]
LATE = [40, 35, 30, 24, 19, 14, 10]
TIER = lambda r: "easy" if r <= 5 else "medium" if r <= 10 else "hard" if r <= 15 else "brutal"
SKIP = set(json.load(open("scripts/january-skip.json")))
norm = lambda s: re.sub(r"[^a-z0-9]", "", unicodedata.normalize("NFKD", s).encode("ascii", "ignore").decode().lower())
IDS = json.loads(subprocess.run(["node", "scripts/bank-ids.mjs"], capture_output=True, text=True, check=True).stdout)
bank = {r["prompt"]: r for f in glob.glob("data/bank/open/*.json") if not f.endswith(("january.json",)) for r in json.load(open(f))}
unused = json.load(open("data/bank/open-unused.json"))
byid = {IDS[p]: r for p, r in bank.items()}
EXTRA = {"A genre of music": 88, "A programming language": 55, "A Windows version": 62, "A web address ending": 72}
RERATE = {"A US national park": 42, "A James Bond film villain": 42, "A fielding position in cricket": 22, "A car brand owned by a Chinese company (2026)": 30, "A food named after a real person (not a brand)": 23, "One of the Nine Worlds of Norse myth": 24, "A three-digit cube number": 26, "A game on GamePigeon": 32, "An Angry Birds character": 36}
UK = re.compile(r"\bUK\b|Brit|London|Prem|PL |English|Thames|Tube|Parliament|Victoria|Edward|EFL|FA Cup|peerage|Doctor Who|BBC|Monopoly|supermarket|pre-decimal|Bank of England|GCSE|Civil War", re.I)
used = {norm(q["question"]) for f in glob.glob("data/questions/*.json") if f[-15:-5] < DAYS[0] for q in json.load(open(f))} | {norm(q["question"]) for q in json.load(open("data/practice.json"))}
pool = [dict(r) for r in json.load(open("data/bank/open/january.json"))]
pool += [dict(byid[u["id"]], ease=u["ease"]) for u in unused if u["id"] in byid]
pool += [dict(bank[p], ease=e) for p, e in EXTRA.items() if p in bank]
seen, P = set(), []
for r in pool:
    k = norm(r["prompt"])
    if k in used or k in seen or r["prompt"] in SKIP: continue
    seen.add(k); r["ease"] = RERATE.get(r["prompt"], r["ease"]); r["uk"] = bool(UK.search(r["prompt"])) and "Latin" not in r["prompt"] and "breakfast" not in r["prompt"] and "chocolate bar" not in r["prompt"] and "sweet" not in r["prompt"]
    r["groups"] = [{norm(x) for x in (a if isinstance(a, list) else [a])} for a in r["answers"]]
    r["keys"] = set().union(*r["groups"]); r["words"] = {w for w in re.findall(r"[a-z]{4,}", r["prompt"].lower())} - set("that with from name called kind type country city character member used part game brand film song before after whose have made since other than like than winner battle".split())
    P.append(r)
BANDS = [(1, 5, 75, 101), (6, 10, 53, 82), (11, 13, 40, 54), (14, 16, 28, 42), (17, 17, 23, 29), (18, 18, 20, 26), (19, 19, 17, 23), (20, 20, 0, 19)]
if "--count" in sys.argv:
    for a, b, lo, hi in BANDS: print(a, b, sum(lo <= r["ease"] < hi for r in P), "of", (b - a + 1) * 14, "| UK", sum(lo <= r["ease"] < hi and r["uk"] for r in P))
    sys.exit()

def clash(a, b):
    small = min(len(a["groups"]), len(b["groups"]))
    n = max(sum(bool(g & b["keys"]) for g in a["groups"]), 0)
    return n / small >= .25 or bool(a["words"] & b["words"]) or norm(a["prompt"])[:14] == norm(b["prompt"])[:14] and a["prompt"].startswith("A country that borders")
random.seed(int(os.environ.get("SEED", 7)))
CL = {}
def cl(a, b):
    k = (id(a), id(b)) if id(a) < id(b) else (id(b), id(a))
    if k not in CL: CL[k] = clash(a, b)
    return CL[k]
best = None
for attempt in range(400):
    days = {d: [] for d in DAYS}; left = P[:]; random.shuffle(left); ok = True
    for lo_r, hi_r, lo, hi in BANDS[:2:-1] + [BANDS[2], BANDS[0], BANDS[1]]:
        n = hi_r - lo_r + 1
        for _ in range(n):
            for d in random.sample(DAYS, 14):
                have = days[d]
                c = [r for r in left if lo <= r["ease"] < hi and not (r["uk"] and (lo_r == 1 or any(h["uk"] for h in have)))
                     and sum(h["category"] == r["category"] for h in have) < 3 and sum(h["category"] == r["category"] and h["band"] == lo_r for h in have) < (1 if n <= 3 else 2)
                     and not any(cl(r, h) for h in have)]
                if not c: ok = False; break
                # prefer non-UK and the freshly written
                r = min(c, key=lambda r: (r["uk"], sum(h["category"] == r["category"] for h in have), random.random()))
                left.remove(r); r = dict(r, band=lo_r); have.append(r)
            if not ok: break
        if not ok: break
    if not ok: continue
    out = {}
    for d, qs in days.items():
        # within each band, the easiest-first order that never puts one category twice in a row
        line = []
        for b in BANDS:
            g = sorted((r for r in qs if r["band"] == b[0]), key=lambda r: -r["ease"])
            fine = [p for p in itertools.permutations(g) if all(x["category"] != y["category"] for x, y in zip((*line[-1:], *p), (*line[-1:], *p)[1:]))]
            if not fine: break
            line += min(fine, key=lambda p: sum(max(0, y["ease"] - x["ease"]) for x, y in itertools.combinations(p, 2)))
        qs = line
        if len(qs) < 20: break
        out[d] = qs
    if len(out) == 14: best = out; break
if not best: raise SystemExit("no valid arrangement")
print("arranged after", attempt + 1, "tries", file=sys.stderr)
for d, qs in best.items():
    path, rec, cap = f"data/questions/{d}.json", [], 101
    if os.path.exists(path) and "--force" not in sys.argv: raise SystemExit(path + " exists")
    for i, r in enumerate(qs, 1):
        cap = min(cap - .5, r["ease"]) if i < 14 else LATE[i - 14]
        q = {"id": f"{d}-r{i:02d}", "date": d, "round": i, "difficulty": TIER(i), "category": r["category"], "question": r["prompt"].strip(), "answers": r["answers"]}
        rej = [x for x in r.get("reject", []) if isinstance(x, str) and x.strip()]
        if rej: q["reject"] = rej
        q.update(explanation=r["explanation"], source=r["sources"][0], bankId=IDS[r["prompt"]], ease=round(cap, 1)); rec.append(q)
    json.dump(rec, open(path, "w"), ensure_ascii=False, indent=2); open(path, "a").write("\n")
    print("\n" + d + "\n" + "\n".join(f"{i:2} {r['ease']:>4} {'UK ' if r['uk'] else ''}{r['prompt']}" for i, r in enumerate(qs, 1)))

# the leftovers list: take out what was dealt, add the new ones that weren't
dealt = {IDS[r["prompt"]] for qs in best.values() for r in qs}
new = [{"id": IDS[r["prompt"]], "question": r["prompt"], "area": "january", "ease": r["ease"]} for r in json.load(open("data/bank/open/january.json"))]
have = {u["id"] for u in unused}
unused = [u for u in unused + [n for n in new if n["id"] not in have] if u["id"] not in dealt]
json.dump(unused, open("data/bank/open-unused.json", "w"), ensure_ascii=False, indent=2); open("data/bank/open-unused.json", "a").write("\n")
print("\n", len(unused), "left over")
