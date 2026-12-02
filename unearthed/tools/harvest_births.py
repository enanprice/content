#!/usr/bin/env python3
"""Pull everyone well known who was born in each year from Wikidata.

    python3 unearthed/tools/harvest_births.py            # only years not yet saved
    python3 unearthed/tools/harvest_births.py --refresh  # every year again

"Well known" means an English Wikipedia article plus articles in several other
languages. The bar rises over time, because modern people pick up articles far
more easily: 4 languages before 1700, then 6, 8, 10, and 14 from 1950.
Saves research/births/<year>.json as [name, languages, description].
"""
import json
import sys
import time
import urllib.parse
import urllib.request
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
OUT = ROOT / "research" / "births"
UA = "YearDigGame/0.4 (educational research script)"
FIRST, LAST = 1600, 2009


def bar(year):
    return 4 if year < 1700 else 6 if year < 1800 else 8 if year < 1900 else 10 if year < 1950 else 14


def query(y0, y1, minlinks):
    return f"""SELECT ?name ?links ?desc WHERE {{
 ?item wdt:P569 ?b . hint:Prior hint:rangeSafe true .
 FILTER("{y0}T00:00:00Z"^^xsd:dateTime <= ?b && ?b < "{y1}T00:00:00Z"^^xsd:dateTime)
 ?item wdt:P31 wd:Q5 ; wikibase:sitelinks ?links . FILTER(?links >= {minlinks})
 ?art schema:about ?item ; schema:isPartOf <https://en.wikipedia.org/> ; schema:name ?name .
 OPTIONAL {{ ?item schema:description ?desc FILTER(LANG(?desc) = "en") }} }}"""


def run(q):
    for attempt in range(6):
        try:
            req = urllib.request.Request("https://query.wikidata.org/sparql", data=urllib.parse.urlencode({"query": q}).encode(),
                                         headers={"User-Agent": UA, "Accept": "application/sparql-results+json"})
            return json.loads(urllib.request.urlopen(req, timeout=120).read())["results"]["bindings"]
        except Exception:
            time.sleep(6 * (attempt + 1))
    return None


def harvest(year):
    f = OUT / f"{year}.json"
    rows = run(query(f"{year}-01-01", f"{year + 1}-01-01", bar(year)))
    if rows is None:  # too big for one query: go half a year at a time
        rows = []
        for a, b in ((f"{year}-01-01", f"{year}-07-01"), (f"{year}-07-01", f"{year + 1}-01-01")):
            part = run(query(a, b, bar(year)))
            if part is None:
                return f"{year}: FAILED"
            rows += part
    people = {}
    for r in rows:
        name = r["name"]["value"]
        if name not in people:
            people[name] = [name, int(r["links"]["value"]), r.get("desc", {}).get("value", "")[:80]]
    out = sorted(people.values(), key=lambda p: -p[1])
    f.write_text(json.dumps(out, ensure_ascii=False))
    return f"{year}: {len(out)} people"


def main():
    OUT.mkdir(parents=True, exist_ok=True)
    years = [y for y in range(FIRST, LAST + 1) if "--refresh" in sys.argv or not (OUT / f"{y}.json").exists()]
    with ThreadPoolExecutor(4) as pool:
        for msg in pool.map(harvest, years):
            print(msg, flush=True)


if __name__ == "__main__":
    main()
