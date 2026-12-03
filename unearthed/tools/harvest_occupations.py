#!/usr/bin/env python3
"""Look up the occupations and gender of everyone in research/births/ (from Wikidata).

    python3 unearthed/tools/harvest_occupations.py

Saves research/occupations/<decade>.json as {name: ["painter|poet", is_woman]}, which
tools/build_births.py uses to make niche questions ("Name a painter born in the 1880s").
"""
import json
import time
import urllib.parse
import urllib.request
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
BIRTHS, OUT = ROOT / "research" / "births", ROOT / "research" / "occupations"
UA = "YearDigGame/0.5 (educational research script)"
FEMALE = "Q6581072"


def lookup(names):
    vals = " ".join(json.dumps(n) + "@en" for n in names)
    q = (f'SELECT ?name (GROUP_CONCAT(DISTINCT ?ol; separator="|") AS ?occ) (SAMPLE(?g) AS ?sex) WHERE {{ VALUES ?name {{ {vals} }} '
         '?art schema:name ?name ; schema:isPartOf <https://en.wikipedia.org/> ; schema:about ?item . '
         'OPTIONAL { ?item wdt:P106 ?o . ?o rdfs:label ?ol FILTER(LANG(?ol)="en") } OPTIONAL { ?item wdt:P21 ?g } } GROUP BY ?name')
    for attempt in range(6):
        try:
            req = urllib.request.Request("https://query.wikidata.org/sparql", data=urllib.parse.urlencode({"query": q}).encode(),
                                         headers={"User-Agent": UA, "Accept": "application/sparql-results+json"})
            rows = json.loads(urllib.request.urlopen(req, timeout=120).read())["results"]["bindings"]
            return {r["name"]["value"]: [r.get("occ", {}).get("value", ""), int(r.get("sex", {}).get("value", "").endswith(FEMALE))] for r in rows}
        except Exception:
            time.sleep(6 * (attempt + 1))
    return {}


def decade(d):
    f = OUT / f"{d}s.json"
    if f.exists():
        return f"{d}s: already done"
    names = []
    for y in range(d, d + 10):
        p = BIRTHS / f"{y}.json"
        if p.exists():
            names += [r[0] for r in json.loads(p.read_text())]
    names = list(dict.fromkeys(names))
    out = {}
    for i in range(0, len(names), 300):
        out.update(lookup(names[i:i + 300]))
    f.write_text(json.dumps(out, ensure_ascii=False))
    return f"{d}s: {len(out)} of {len(names)} people"


def main():
    OUT.mkdir(parents=True, exist_ok=True)
    with ThreadPoolExecutor(4) as pool:
        for msg in pool.map(decade, range(1600, 2010, 10)):
            print(msg, flush=True)


if __name__ == "__main__":
    main()
