#!/usr/bin/env python3
"""Pull extra answers for each Centuries topic from Wikidata.

    python3 unearthed/tools/topic_harvest.py            # only questions not yet harvested
    python3 unearthed/tools/topic_harvest.py --refresh  # all of them again

For every topic question (data/centuries.txt) this asks the Wikidata query service
for things of the right kind in the right century, e.g. every battle and siege of
the 1700s, or every physician born in time to work in the 1800s, each with how many
Wikipedia languages cover it. Results go to research/topics/<question>.json and
tools/build_data.py turns them into answers.
"""
import json
import re
import sys
import time
import urllib.parse
import urllib.request
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
OUT = ROOT / "research" / "topics"
UA = "YearDigGame/0.3 (educational research script)"

# Wikidata classes and occupations, checked against their English labels.
BATTLES = ["Q178561", "Q188055", "Q198", "Q1261499", "Q831663"]          # battle, siege, war, naval battle, campaign
DISASTERS = ["Q7944", "Q7692360", "Q852190", "Q8068", "Q168247", "Q8092", "Q168983", "Q3839081", "Q44512"]
SCIENTISTS = ["Q169470", "Q11063", "Q170790", "Q593644"]                 # physicist, astronomer, mathematician, chemist
DOCTORS = ["Q39631", "Q774306", "Q186360"]                               # physician, surgeon, nurse
INVENTORS = ["Q205375", "Q81096"]                                        # inventor, engineer
ARTISTS = ["Q1028181", "Q1281618"]                                       # painter, sculptor
WRITERS = ["Q6625963", "Q49757"]                                         # novelist, poet
REBELS = ["Q10931", "Q124734", "Q45382"]                                 # revolution, rebellion, coup
TECH = ["Q35127", "Q7397", "Q7889", "Q3220391", "Q620615", "Q9143"]      # website, software, video game, social network, app, language
SPACE = ["Q26529", "Q752783"]                                            # space probe, human spaceflight
WEST = ["Q254508", "Q619851", "Q16144978", "Q178521"]                    # outlaw, gunfighter, bandit, cowboy

EVENT_DATES = "wdt:P585|wdt:P580|wdt:P571|wdt:P577|wdt:P619"


def ev(classes, minlinks, years=None, role=None):
    return {"kind": "event", "classes": classes, "min": minlinks, "years": years, "role": role}


def person(occupations, born, minlinks, role):
    return {"kind": "person", "classes": occupations, "born": born, "min": minlinks, "role": role}


# Which things count as answers for each topic. Years are the century unless given.
PLAN = {
    "War": lambda a, b: [ev(BATTLES, 3 if a < 1900 else 8)],
    "Science": lambda a, b: [person(SCIENTISTS, (a - 40, b - 25), 5, "scientist")],
    "Exploration": lambda a, b: [person(["Q11900058"], (a - 50, b - 30), 3, "explorer"), ev(["Q2401485"], 3)],
    "Art": lambda a, b: [person(ARTISTS + ["Q42973"], (a - 40, b - 25), 8 if a < 1800 else 12, "artist"), ev(["Q3305213"], 8 if a < 1800 else 12, role="painting")],
    "Medicine": lambda a, b: [person(DOCTORS, (a - 40, b - 25), 6 if a < 1800 else 12, "doctor"), ev(["Q44512"], 3)],
    "Inventions": lambda a, b: [person(INVENTORS, (a - 40, b - 30), 4 if a < 1800 else 8, "inventor")],
    "Classical music": lambda a, b: [person(["Q36834"], (a - 40, b - 25), 6, "composer"), ev(["Q105543609"], 6, role="composition")],
    "Pirates": lambda a, b: [person(["Q10729326", "Q201559"], (a - 60, b - 70), 2, "pirate")],
    "Revolutions": lambda a, b: [ev(REBELS, 3), person(["Q3242115"], (a - 10, b - 20), 8, "revolutionary")],
    "Disasters": lambda a, b: [ev(DISASTERS, 3 if a < 1900 else 6)],
    "Literature": lambda a, b: [{"kind": "novels", "min": 6, "role": "novel"}, person(WRITERS, (a - 40, b - 25), 15, "writer")],
    "The Wild West": lambda a, b: [person(WEST, (1820, 1885), 2, "Wild West figure"), ev(["Q2406205"], 2, years=(1840, 1910))],
    "The space race": lambda a, b: [person(["Q11631"], (1900, 1970), 5, "astronaut"), ev(SPACE, 5, years=(1950, 1999))],
    "Space": lambda a, b: [ev(SPACE, 3), person(["Q11631"], (1955, 1995), 5, "astronaut")],
    "Cinema": lambda a, b: [ev(["Q11424"], 25, role="film"), person(["Q33999"], (1880, 1975), 50, "actor"), person(["Q2526255"], (1870, 1960), 30, "director")],
    "Assassinations": lambda a, b: [ev(["Q3882219"], 3), {"kind": "killed", "min": 15, "role": "assassinated"}],
    "Pop music": lambda a, b: [ev(["Q482994"], 20, years=(1950, 1999), role="album"), ev(["Q215380", "Q5741069"], 25, years=(1950, 1999), role="band"),
                               ev(["Q7366"], 20, role="song"), person(["Q177220"], (1900, 1980), 40, "singer")],
    "Tech": lambda a, b: [ev(TECH, 15)],
    "The World Cup": lambda a, b: [{"kind": "players", "comp": "Q19317", "min": 8, "role": "World Cup player"}],
    "The Olympics": lambda a, b: [{"kind": "players", "comp": "olympics", "min": 25, "role": "Olympian"}],
}


def run(q):
    for attempt in range(5):
        try:
            req = urllib.request.Request("https://query.wikidata.org/sparql", data=urllib.parse.urlencode({"query": q}).encode(),
                                         headers={"User-Agent": UA, "Accept": "application/sparql-results+json"})
            return json.loads(urllib.request.urlopen(req, timeout=120).read())["results"]["bindings"]
        except Exception as e:
            print(f"    retry ({e.__class__.__name__})", flush=True)
            time.sleep(8 * (attempt + 1))
    return []


def dt(y):
    return f'"{max(y, 1):04d}-01-01T00:00:00Z"^^xsd:dateTime'


TAIL = "?item wikibase:sitelinks ?links . FILTER(?links >= {m}) ?art schema:about ?item; schema:isPartOf <https://en.wikipedia.org/>; schema:name ?name . }}"


def query_for(spec, a, b):
    m = spec["min"]
    if spec["kind"] == "event":
        y0, y1 = spec["years"] or (a, b)
        return ("SELECT DISTINCT ?name ?links WHERE { VALUES ?c { " + " ".join("wd:" + c for c in spec["classes"]) + " } "
                f"?item wdt:P31 ?c ; {EVENT_DATES} ?d . FILTER(?d >= {dt(y0)} && ?d < {dt(y1 + 1)}) " + TAIL.format(m=m))
    if spec["kind"] == "person":
        y0, y1 = spec["born"]
        return ("SELECT DISTINCT ?name ?links WHERE { VALUES ?c { " + " ".join("wd:" + c for c in spec["classes"]) + " } "
                f"?item wdt:P106 ?c ; wdt:P569 ?d . FILTER(?d >= {dt(y0)} && ?d < {dt(y1 + 1)}) " + TAIL.format(m=m))
    if spec["kind"] == "novels":  # literary works whose genre is "novel"
        return ("SELECT DISTINCT ?name ?links WHERE { ?item wdt:P31 wd:Q7725634 ; wdt:P136 wd:Q8261 ; wdt:P577 ?d . "
                f"FILTER(?d >= {dt(a)} && ?d < {dt(b + 1)}) " + TAIL.format(m=m))
    if spec["kind"] == "killed":  # people whose manner of death was homicide, dying in the century
        return ("SELECT DISTINCT ?name ?links WHERE { ?item wdt:P1196 wd:Q149086 ; wdt:P31 wd:Q5 ; wdt:P570 ?d . "
                f"FILTER(?d >= {dt(a)} && ?d < {dt(b + 1)}) " + TAIL.format(m=m))
    if spec["kind"] == "players":  # people who took part in an edition of the competition held in the century
        comp = ("?g wdt:P3450 wd:Q19317 ." if spec["comp"] == "Q19317"
                else "VALUES ?oc { wd:Q159821 wd:Q82414 } ?g wdt:P3450 ?oc .")
        return ("SELECT DISTINCT ?name ?links WHERE { " + comp + f" ?g wdt:P585|wdt:P580 ?d . FILTER(?d >= {dt(a)} && ?d < {dt(b + 1)}) "
                "?item wdt:P1344 ?g ; wdt:P31 wd:Q5 . " + TAIL.format(m=m))
    raise ValueError(spec)


def questions():
    out = []
    for line in (ROOT / "data" / "centuries.txt").read_text().splitlines():
        if line.startswith("@"):
            parts = [p.strip() for p in line.split(" | ")]
            a, b = map(int, parts[1].split("-"))
            label, topic = parts[0][1:].strip(), parts[2]
            cid = re.sub(r"[^a-z0-9]+", "-", f"{label}-{topic}".lower()).strip("-")
            out.append((cid, topic, a, b))
    return out


def main():
    OUT.mkdir(parents=True, exist_ok=True)
    refresh = "--refresh" in sys.argv
    for cid, topic, a, b in questions():
        f = OUT / f"{cid}.json"
        if f.exists() and not refresh:
            continue
        rows = []
        for spec in PLAN[topic](a, b):
            t = time.time()
            got = run(query_for(spec, a, b))
            kind = "person" if spec["kind"] in ("person", "killed", "players") else "event"
            for r in got:
                rows.append({"name": r["name"]["value"], "links": int(r["links"]["value"]), "kind": kind, "role": spec.get("role")})
            print(f"  {cid}: {spec.get('role') or spec['kind']} -> {len(got)} ({time.time() - t:.1f}s)", flush=True)
            time.sleep(1)
        best = {}
        for r in rows:
            if r["name"] not in best or r["links"] > best[r["name"]]["links"]:
                best[r["name"]] = r
        f.write_text(json.dumps(sorted(best.values(), key=lambda r: -r["links"]), ensure_ascii=False, indent=0))
        print(f"{cid}: {len(best)} things", flush=True)


if __name__ == "__main__":
    main()
