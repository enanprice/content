# Deals 3-16 January 2027 from data/bank/open/january.json, the unused leftovers and a few never-dealt bank questions.
# Rounds climb by ease; no category twice in a row or more than 3 times a day; no answers given away within a day;
# at most one UK-only question a day, never in rounds 1-5. Never overwrites a day unless --force (nothing here is live yet).
import itertools, json, glob, random, re, subprocess, sys, unicodedata, datetime, os
START, BATCH = os.environ.get("START", "2027-01-03"), os.environ.get("BATCH", "january")   # 17 January on: START=2027-01-17 BATCH=late-january
DAYS = [str(datetime.date.fromisoformat(START) + datetime.timedelta(d)) for d in range(14)]
LATE = [40, 35, 30, 24, 19, 14, 10]
TIER = lambda r: "easy" if r <= 5 else "medium" if r <= 10 else "hard" if r <= 15 else "brutal"
SKIP = set(json.load(open("scripts/january-skip.json")))
if BATCH != "january": SKIP |= set(json.load(open(f"scripts/{BATCH}-skip.json")))
norm = lambda s: re.sub(r"[^a-z0-9]", "", unicodedata.normalize("NFKD", s).encode("ascii", "ignore").decode().lower())
IDS = json.loads(subprocess.run(["node", "scripts/bank-ids.mjs"], capture_output=True, text=True, check=True).stdout)
bank = {r["prompt"]: r for f in glob.glob("data/bank/open/*.json") if not f.endswith(f"/{BATCH}.json") for r in json.load(open(f))}
unused = json.load(open("data/bank/open-unused.json"))
byid = {IDS[p]: r for p, r in bank.items()}
EXTRA = {"A genre of music": 88, "A programming language": 55, "A Windows version": 62, "A web address ending": 72}
RERATE = {"A US national park": 42, "A James Bond film villain": 42, "A fielding position in cricket": 22, "A car brand owned by a Chinese company (2026)": 30, "A food named after a real person (not a brand)": 23, "One of the Nine Worlds of Norse myth": 24, "A three-digit cube number": 26, "A game on GamePigeon": 32, "An Angry Birds character": 36}
UK = re.compile(r"\bUK\b|Brit|London|Prem|PL |English|Thames|Tube|Parliament|Victoria|Edward|EFL|FA Cup|peerage|Doctor Who|BBC|Monopoly|supermarket|pre-decimal|Bank of England|GCSE|Civil War", re.I)
used = {norm(q["question"]) for f in glob.glob("data/questions/*.json") if f[-15:-5] < DAYS[0] for q in json.load(open(f))} | {norm(q["question"]) for q in json.load(open("data/practice.json"))}
pool = [dict(r) for r in json.load(open(f"data/bank/open/{BATCH}.json"))]
pool += [dict(byid[u["id"]], ease=u["ease"]) for u in unused if u["id"] in byid]
pool += [dict(bank[p], ease=e) for p, e in EXTRA.items() if p in bank]
pool += [dict(r) for r in bank.values() if "ease" in r and BATCH != "january"]   # earlier batches' leftovers
seen, P = set(), []
for r in pool:
    k = norm(r["prompt"])
    if k in used or k in seen or r["prompt"] in SKIP: continue
    seen.add(k); r["ease"] = RERATE.get(r["prompt"], r["ease"]); r["uk"] = bool(UK.search(r["prompt"])) and "Latin" not in r["prompt"] and "breakfast" not in r["prompt"] and "chocolate bar" not in r["prompt"] and "sweet" not in r["prompt"]
    r["groups"] = [{norm(x) for x in (a if isinstance(a, list) else [a])} for a in r["answers"]]
    r["keys"] = set().union(*r["groups"]); r["words"] = {w for w in re.findall(r"[a-z]{4,}", r["prompt"].lower())} - set("that with from name called kind type country city character member used part game brand film song before after whose have made besides famous something number people world three five seven where home played table south european american ancient since other than like than winner battle".split())
    r["category"] = {"science": "science & body", "words & language": "words", "music": "film, tv & music", "food": "food & drink", "brands": "brands & products", "numbers": "maths & logic"}.get(r["category"], r["category"])
    P.append(r)
BANDS = [(1, 5, 74, 101), (6, 10, 50, 82), (11, 13, 40, 54), (14, 16, 26, 44), (17, 17, 22, 30), (18, 18, 20, 26), (19, 19, 17, 23), (20, 20, 0, 19)]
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
    k = tuple(sorted((a["prompt"], b["prompt"])))
    if k not in CL: CL[k] = clash(a, b)
    return CL[k]
def order(qs):   # each band easiest first as far as possible, never one category twice in a row; None if it can't be done
    ways = {None: (0, [])}   # best order so far for each category it could end on
    for b in BANDS:
        nxt = {}
        for p in itertools.permutations([r for r in qs if r["band"] == b[0]]):
            if any(x["category"] == y["category"] for x, y in zip(p, p[1:])): continue
            rough = sum(max(0, y["ease"] - x["ease"]) for x, y in itertools.combinations(p, 2))
            for last, (cost, line) in ways.items():
                if last != p[0]["category"] and cost + rough < nxt.get(p[-1]["category"], (1e9,))[0]: nxt[p[-1]["category"]] = (cost + rough, line + list(p))
        ways = nxt
    return min(ways.values(), key=lambda w: w[0])[1] if ways else None
def empty(d): left.extend(byprompt[h["prompt"]] for h in days[d] if "figure" not in h); days[d] = [h for h in days[d] if "figure" in h]
best = None
FIG = {} if BATCH != "late-january" else dict(zip(DAYS, [("trajan", "A famous landmark in Rome"), ("vespasian", "A type of gladiator who fought in arenas like Vespasian's Colosseum"), ("tiberius", "One of the seven hills of Rome"),
    ("euripides", "Someone in the story of the Trojan War"), ("amenhotep", "An animal the ancient Egyptians linked with a god"), ("lincoln", "A US state that joined the Confederacy against Lincoln's Union"), ("darwin", "A famous scientist, besides Charles Darwin"),
    ("victoria", "A child of Queen Victoria"), ("shakespeare", "A Shakespeare play with a one-word title"), ("caesar", "A title for a ruler, like 'tsar' (which comes from Caesar)"), ("homer", "A Greek island, besides Odysseus's home of Ithaca"),
    ("franklin", "A US Founding Father, besides Benjamin Franklin"), ("davinci", "A famous artwork in the Louvre, besides Leonardo's Mona Lisa"), ("napoleon", "An island in the Atlantic Ocean, like St Helena where Napoleon died")]))
byprompt = {r["prompt"]: r for r in P}
band = lambda r: next(b[0] for b in BANDS[::-1] if b[2] <= r["ease"] < b[3])
fixed = {d: dict(byprompt[p], band=band(byprompt[p]), figure=f) for d, (f, p) in FIG.items()}
for attempt in range(40):
    days = {d: [fixed[d]] if d in fixed else [] for d in DAYS}; left = [r for r in P if r["prompt"] not in {p for _, p in FIG.values()}]
    for step in range(4000):
        gaps = [(d, b) for d in DAYS for b in BANDS if sum(h["band"] == b[0] for h in days[d]) < b[1] - b[0] + 1]
        if not gaps:
            stuck = [d for d in DAYS if not order(days[d])]
            if not stuck: break
            empty(stuck[0]); continue
        if step % 300 == 299:   # going round in circles: empty a stuck day and start it again
            empty(random.choice(gaps)[0]); continue
        # put in the question that upsets least, and send whatever it clashes with back to the pool
        d, (lo_r, hi_r, lo, hi) = random.choice(gaps); have = sorted(days[d], key=lambda h: ("figure" not in h, random.random())); n = hi_r - lo_r + 1
        def out_of(r):
            bad = [h for h in have if (r["uk"] and h["uk"]) or cl(r, h) or (h["category"] == r["category"] and min(h["band"], lo_r) > 14 and abs(h["band"] - lo_r) == 1)]
            same = [h for h in have if h["category"] == r["category"] and h not in bad]
            near = [h for h in same if h["band"] == lo_r]
            if len(near) >= (1 if n <= 3 else 2): bad.append(near[-1]); same.remove(near[-1])
            return bad + same[2:]
        c = [(out_of(r), r) for r in random.sample(left, len(left)) if lo <= r["ease"] < hi and not (r["uk"] and lo_r == 1)]
        c = [(o, r) for o, r in c if not any("figure" in h for h in o)]
        if not c:   # the neighbouring band has taken them all: take one back
            back = [(e, h) for e in DAYS for h in days[e] if h["band"] != lo_r and lo <= h["ease"] < hi and "figure" not in h and not (h["uk"] and lo_r == 1)]
            if not back: continue
            e, h = random.choice(back)
            days[e].remove(h); left.append(byprompt[h["prompt"]]); continue
        o, r = min(c, key=lambda x: (len(x[0]) + random.random() * 1.6, x[1]["uk"]))
        days[d] = [h for h in have if h not in o] + [dict(r, band=lo_r)]
        names = {h["prompt"] for h in o} | {r["prompt"]}
        left = [x for x in left if x["prompt"] != r["prompt"]] + [x for x in P if x["prompt"] in names - {r["prompt"]}]
    else: continue
    best = {d: order(qs) for d, qs in days.items()}; break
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
        q.update(explanation=r["explanation"], source=r["sources"][0], bankId=IDS[r["prompt"]], ease=round(cap, 1), **({"figure": r["figure"]} if "figure" in r else {})); rec.append(q)
    json.dump(rec, open(path, "w"), ensure_ascii=False, indent=2); open(path, "a").write("\n")
    print("\n" + d + "\n" + "\n".join(f"{i:2} {r['ease']:>4} {'UK ' if r['uk'] else ''}{r['prompt']}" for i, r in enumerate(qs, 1)))

# the leftovers list: take out what was dealt, add the new ones that weren't
dealt = {IDS[r["prompt"]] for qs in best.values() for r in qs}
new = [{"id": IDS[r["prompt"]], "question": r["prompt"], "area": BATCH, "ease": r["ease"]} for r in json.load(open(f"data/bank/open/{BATCH}.json"))]
have = {u["id"] for u in unused}
unused = [u for u in unused + [n for n in new if n["id"] not in have] if u["id"] not in dealt]
json.dump(unused, open("data/bank/open-unused.json", "w"), ensure_ascii=False, indent=2); open("data/bank/open-unused.json", "a").write("\n")
print("\n", len(unused), "left over")
