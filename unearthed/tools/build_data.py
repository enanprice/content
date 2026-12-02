#!/usr/bin/env python3
"""Build the game's answer files from the hand-rated lists plus Wikipedia.

    python3 unearthed/tools/build_data.py            # uses cached language counts
    python3 unearthed/tools/build_data.py --refresh  # re-download language counts
    python3 unearthed/tools/build_data.py --offline  # no network; skips unrated Wikipedia answers

Inputs
  data/decades.txt, data/centuries.txt  hand-rated answers, phrasings, stories, wrong-year traps
  research/raw/<year>.wikitext.gz    Wikipedia year pages (wikitext from the parse API)
  research/language_counts.json      how many Wikipedia languages cover each article (cached)

Outputs
  gen/bank.js                        the question bank (one entry per question)
  gen/<mode>-<question>.js           the answers for one question, loaded only when it's played

Every event, birth and death on the Wikipedia year pages that isn't already
hand-rated becomes an extra answer. Its tier comes from how many language
editions of Wikipedia have an article on it (from Wikidata): a topic covered in
200 languages is common knowledge, one covered in 3 is a deep cut.
"""
import gzip
import json
import re
import sys
import time
import unicodedata
import urllib.parse
import urllib.request
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
RAW = ROOT / "research" / "raw"
VIEWS = ROOT / "research" / "language_counts.json"
UA = "YearDigGame/0.2 (educational research script)"

STOP = set("the a an of in on at to for by and or was were is are be from with as into de von van da di der la le du y el al".split())
TITLES = STOP | set("""sir saint st king queen prince princess pope lord lady duke duchess count countess baron
 baroness archduke archduchess emperor empress tsar sultan cardinal general admiral captain dr rev jr sr
 elder younger marquis earl viscount""".split())
COMMON = set("""young black brown white green king wood hill rich long small little short bell bird fox wolf lamb
 hunter baker cook smith miller taylor turner walker carter parker cooper ward hall wells lee page rose love
 may march april june august day night star stone field ford price grant hope jordan james john""".split())
EVENT_WORDS = set("""battle war treaty siege massacre disaster eruption act revolution rebellion uprising earthquake fire
 flood election expedition convention conference riot riots affair crisis incident campaign raid coup assassination
 sinking olympics games cup founding festival trial trials plot strike hurricane tornado cyclone typhoon tsunami
 explosion bombing crash shipwreck mutiny invasion occupation landing landings offensive operation peace
 declaration constitution amendment summit""".split())
PLACE_PREFIX = re.compile(r"^(Kingdom|Duchy|Republic|Province|Colony|County|Electorate|Principality|Grand Duchy|"
                          r"Viceroyalty|State|City|Archduchy|Margraviate|Prince-Bishopric|Tsardom|Commonwealth) of ")
PLACE_SUFFIX = re.compile(r" (Empire|dynasty|Republic|Kingdom|Confederacy|Commonwealth|Union|Army|Navy|Party|"
                          r"Parliament|Church|River|Sea|Ocean|Island|Islands|Province|county|County|State|state)$")
MONTH = re.compile(r"^(January|February|March|April|May|June|July|August|September|October|November|December)( \d+)?$")


def toks(s):
    s = unicodedata.normalize("NFD", s.lower())
    s = "".join(c for c in s if unicodedata.category(c) != "Mn")
    s = re.sub(r"['’]", "", s)
    return [t for t in re.split(r"[^a-z0-9]+", s) if t]


def clean(t):
    t = re.sub(r"<ref[^>]*/>", "", t)
    t = re.sub(r"<ref.*?</ref>", "", t, flags=re.S)
    for _ in range(4):
        t = re.sub(r"\{\{[^{}]*\}\}", "", t)
    t = re.sub(r"\[\[(?:File|Image):[^\]]*\]\]", "", t)
    t = re.sub(r"\[\[[^\]|]*\|([^\]]*)\]\]", r"\1", t)
    t = re.sub(r"\[\[([^\]]*)\]\]", r"\1", t)
    t = re.sub(r"\[https?://\S+ ([^\]]*)\]", r"\1", t)
    t = re.sub(r"'''?", "", t)
    t = re.sub(r"<[^>]+>", "", t)
    t = t.replace("&ndash;", "–").replace("&mdash;", "—").replace("&nbsp;", " ").replace("&amp;", "&")
    return re.sub(r"\s+", " ", t).strip()


def links(t):
    out = []
    for m in re.finditer(r"\[\[([^\]|#]+)(?:#[^\]|]*)?(?:\|([^\]]*))?\]\]", t):
        title = m.group(1).strip()
        if ":" in title or MONTH.match(title) or re.fullmatch(r"\d{1,4}( BC| AD)?", title):
            continue
        out.append((title.replace("_", " "), (m.group(2) or title).strip()))
    return out


def split_date(raw):
    """'[[May 14]] &ndash; King ...' -> ('May 14', 'King ...'). Returns (None, raw) when there's no date."""
    m = re.match(r"^((?:\[\[)?[A-Z][a-z]+ \d+(?:\]\])?(?:\s*[–-]\s*(?:\[\[)?[A-Z]?[a-z]* ?\d+(?:\]\])?)?(?: \([^)]*\))?)\s*(?:&ndash;|–|—|-|:)\s*(.*)$", raw)
    if m:
        return m.group(1), m.group(2)
    return None, raw


def sections(wikitext):
    cur, out = None, {"events": [], "births": [], "deaths": []}
    for line in wikitext.splitlines():
        h = re.match(r"^==\s*([^=].*?)\s*==\s*$", line)
        if h:
            name = h.group(1).lower()
            cur = "events" if name.startswith("event") else "births" if name.startswith("birth") else "deaths" if name.startswith("death") else None
            continue
        if cur and line.startswith("*"):
            out[cur].append(line)
    return out


def is_place(title):
    if "," in title or PLACE_PREFIX.match(title) or PLACE_SUFFIX.search(title):
        return True
    return False


def name_tokens(title):
    title = re.sub(r"\s*\(.*?\)", "", title)
    return [t for t in toks(title) if t not in TITLES and not t.isdigit()]


def parse_year(year):
    path = RAW / f"{year}.wikitext.gz"
    if not path.exists():
        return [], []
    wt = gzip.decompress(path.read_bytes()).decode("utf-8")
    sec = sections(wt)
    events, people = [], []
    for line in sec["events"]:
        raw = line.lstrip("*").strip()
        _, body = split_date(raw)
        if not body or not re.search(r"[a-z]", body):
            continue
        text = re.sub(r"^(?:\d+\s*[–-]\s*|\([^)]*\)\s*[;,–-]?\s*)+", "", clean(body))
        if len(text) < 12:
            continue
        # "Cold War: Korean Air Lines Flight 007 is shot down" -> the subject is after the label.
        m = re.match(r"^(.{0,80}?):\s", body)
        if m and "[[" in m.group(1) and len(links(body[m.end():])) > 0:
            body = body[m.end():]
        cands = []
        for i, (title, _) in enumerate(links(body)):
            nt = name_tokens(title)
            if not nt or is_place(title):
                continue
            if len(nt) == 1 and (len(nt[0]) < 6 or title.lower() in COMMON):
                continue
            score = (3 if set(toks(title)) & EVENT_WORDS else 0) + (1 if len(nt) >= 2 else 0) - i * 0.1
            cands.append((score, title, i))
        if not cands:
            continue
        cands.sort(key=lambda c: -c[0])
        events.append({"text": text, "title": cands[0][1], "pos": cands[0][2]})
    for kind, lines in (("b", sec["births"]), ("d", sec["deaths"])):
        for line in lines:
            raw = line.lstrip("*").strip()
            _, body = split_date(raw)
            ls = links(body)
            if not ls:
                continue
            title, shown = ls[0]
            if MONTH.match(title):
                continue
            rest = clean(body)
            desc = rest.split(",", 1)[1].strip() if "," in rest else ""
            desc = re.sub(r"\((?:d|b)\.[^)]*\)", "", desc).strip(" .")
            people.append({"title": title, "name": clean(shown), "desc": desc, "kind": kind})
    return events, people


def fetch_views(titles, cache):
    """How many Wikipedia language editions cover each article, from the Wikidata query
    service (a few hundred titles per query), cached on disk."""
    todo = [t for t in titles if t not in cache]
    print(f"fame lookup: {len(titles)} articles, {len(todo)} to fetch", flush=True)
    for i in range(0, len(todo), 300):
        batch = todo[i:i + 300]
        vals = " ".join(json.dumps(t) + "@en" for t in batch)
        q = ("SELECT ?name ?links WHERE { VALUES ?name { " + vals + " } ?art schema:name ?name; "
             "schema:isPartOf <https://en.wikipedia.org/>; schema:about ?item. ?item wikibase:sitelinks ?links. }")
        rows = None
        for attempt in range(6):
            try:
                req = urllib.request.Request("https://query.wikidata.org/sparql",
                                             data=urllib.parse.urlencode({"query": q}).encode(),
                                             headers={"User-Agent": UA, "Accept": "application/sparql-results+json"})
                rows = json.loads(urllib.request.urlopen(req, timeout=120).read())["results"]["bindings"]
                break
            except Exception:  # busy or rate limited: back off and retry
                time.sleep(5 * (attempt + 1))
        if rows is None:
            print("  gave up on a batch", flush=True)
            continue
        for r in rows:
            cache[r["name"]["value"]] = int(r["links"]["value"])
        for t in batch:
            cache.setdefault(t, 0)
        if (i // 300) % 10 == 0:
            print(f"  {i + len(batch)}/{len(todo)}", flush=True)
            VIEWS.write_text(json.dumps(cache))
        time.sleep(0.3)
    VIEWS.write_text(json.dumps(cache))
    return cache


def tier_for(langs, kind):
    """Topics covered by many language editions are widely known, so they're shallow finds."""
    if kind == "event":
        return 2 if langs >= 60 else 3 if langs >= 20 else 4
    return 2 if langs >= 90 else 3 if langs >= 35 else 4


def parse_curated(path):
    cats, cur = [], None
    for raw in path.read_text().splitlines():
        line = raw.strip()
        if not line or line.startswith("#"):
            continue
        parts = [p.strip() for p in line.split(" | ")]
        if line.startswith("@"):
            a, b = parts[1].split("-")
            cur = {"label": parts[0][1:].strip(), "from": int(a), "to": int(b), "era": parts[2], "events": [], "decoys": []}
            if len(parts) > 3:
                cur["q"] = parts[3]
            cats.append(cur)
        elif parts[0] == "x":
            cur["decoys"].append({"y": parts[1], "m": parts[2], "p": parts[3]})
        else:
            ev = {"t": int(parts[0]), "n": parts[1], "p": parts[2]}
            if len(parts) > 3 and parts[3]:
                ev["s"] = parts[3]
            if len(parts) > 4 and parts[4]:
                ev["k"] = parts[4]
            cur["events"].append(ev)
    return cats


def build(mode, refresh):
    cats = parse_curated(ROOT / "data" / f"{mode}.txt")
    parsed = {}
    titles = set()
    for c in cats:
        for y in range(c["from"], c["to"] + 1):
            ev, pe = parse_year(y) if mode == "decades" else ([], [])  # topic questions are hand-rated only
            parsed[y] = (ev, pe)
            titles.update(e["title"] for e in ev)
            titles.update(p["title"] for p in pe)
    cache = {} if refresh or not VIEWS.exists() else json.loads(VIEWS.read_text())
    if "--offline" not in sys.argv:
        cache = fetch_views(sorted(titles), cache)

    for c in cats:
        curated = set()
        for e in c["events"]:
            curated.update(toks(e["p"].replace("|", " ")))
        seen, people_last = set(), {}
        extra = []
        span = range(c["from"], c["to"] + 1)
        for y in span:
            for p in parsed[y][1]:
                nt = name_tokens(p["title"])
                if nt:
                    people_last[nt[-1]] = people_last.get(nt[-1], 0) + 1
        for y in span:
            events, people = parsed[y]
            for e in events:
                nt = name_tokens(e["title"])
                key = " ".join(nt)
                distinctive = {t for t in nt if len(t) >= 5 and t not in EVENT_WORDS}
                if key in seen or set(nt) <= curated or distinctive & curated:
                    continue  # already hand-rated under its own name
                v = cache.get(e["title"], 0)
                if v < 3:
                    continue
                # Only an article about the event itself says how famous the event is. If the
                # line only links a person, place or broad topic, a famous link says nothing
                # about the event, and typing that topic shouldn't score, so drop it.
                eventish = bool(set(toks(e["title"])) & EVENT_WORDS)
                if not eventish and v >= 40:
                    continue
                if v >= 40 and e["pos"] > 0:
                    continue  # a famous event mentioned in passing, not what the line is about
                tier = tier_for(v, "event") if eventish else (3 if v >= 15 else 4)
                seen.add(key)
                pats = [key]
                m = re.match(r"^(\w+) of (.+)$", re.sub(r"\s*\(.*?\)", "", e["title"]))
                if m and m.group(1).lower() in EVENT_WORDS:
                    rest = name_tokens(m.group(2))
                    if rest and max(len(t) for t in rest) >= 5:
                        pats.append(" ".join(rest))
                text = e["text"]
                if len(text) > 110:
                    text = text[:107].rsplit(" ", 1)[0] + "…"
                when = f" ({y})" if c["from"] != c["to"] else ""
                extra.append({"t": tier, "n": text[0].upper() + text[1:] + when, "p": "; ".join(pats), "a": 1, "v": v})
            for p in people:
                nt = name_tokens(p["title"])
                if not nt or (len(nt) == 1 and len(nt[0]) < 6):
                    continue
                key = " ".join(nt)
                last = nt[-1]
                if key in seen or last in curated:
                    continue
                v = cache.get(p["title"], 0)
                if v < 3:
                    continue
                seen.add(key)
                pats = [key]
                if len(nt) >= 3:
                    pats.append(f"{nt[0]} {last}")
                verb = "is born" if p["kind"] == "b" else "dies"
                when = f" ({y})" if c["from"] != c["to"] else ""
                ev = {"t": tier_for(v, "person"), "n": f'{p["name"]} {verb}{when}', "p": "; ".join(pats), "k": p["kind"], "a": 1, "v": v}
                extra.append(ev)
        if mode == "centuries":
            cid = re.sub(r"[^a-z0-9]+", "-", f'{c["label"]}-{c["era"]}'.lower()).strip("-")
            f = ROOT / "research" / "topics" / f"{cid}.json"
            for r in json.loads(f.read_text()) if f.exists() else []:
                shown = re.sub(r"\s*\(.*?\)", "", r["name"]).strip()
                nt = name_tokens(shown)
                if not nt or (len(nt) == 1 and len(nt[0]) < 5):
                    continue
                key = " ".join(nt)
                if key in seen:
                    continue
                if r["kind"] == "person":
                    if nt[-1] in curated:
                        continue
                    pats = [key] + ([f"{nt[0]} {nt[-1]}"] if len(nt) >= 3 else [])
                    name = f'{shown} ({r["role"]})' if r.get("role") else shown
                else:
                    distinctive = {t for t in nt if len(t) >= 5 and t not in EVENT_WORDS}
                    if set(nt) <= curated or distinctive & curated:
                        continue
                    pats = [key]
                    m = re.match(r"^(\w+) of (.+)$", shown)
                    if m and m.group(1).lower() in EVENT_WORDS:
                        rest = name_tokens(m.group(2))
                        if rest and max(len(t) for t in rest) >= 5:
                            pats.append(" ".join(rest))
                    name = f'{shown} ({r["role"]})' if r.get("role") else shown
                seen.add(key)
                extra.append({"t": tier_for(r["links"], r["kind"]), "n": name, "p": "; ".join(pats), "a": 1, "v": r["links"]})
        extra.sort(key=lambda e: -e["v"])
        for e in extra:
            del e["v"]
        c["events"].extend(extra)

    gen = ROOT / "gen"
    gen.mkdir(exist_ok=True)
    for old in gen.glob(f"{mode}-*.js"):
        old.unlink()
    index, total, size = [], 0, 0
    for c in cats:
        cid = re.sub(r"[^a-z0-9]+", "-", (c["label"] + "-" + c["era"] if mode == "centuries" else c["label"]).lower()).strip("-")
        meta = {"id": cid, "label": c["label"], "from": c["from"], "to": c["to"], "era": c["era"], "n": len(c["events"])}
        if c.get("q"):
            meta["q"] = c["q"]
        index.append(meta)
        body = {"events": c["events"], "decoys": c["decoys"]}
        f = gen / f"{mode}-{cid}.js"
        f.write_text(f"(window.UNEARTHED_CATS = window.UNEARTHED_CATS || {{}})[{json.dumps(mode + '/' + cid)}] = "
                     + json.dumps(body, ensure_ascii=False, separators=(",", ":")) + ";\n")
        size += f.stat().st_size
        hand = sum(1 for e in c["events"] if not e.get("a"))
        tiers = [sum(1 for e in c["events"] if e["t"] == t) for t in range(1, 6)]
        total += len(c["events"])
        print(f'  {c["label"]} {c["era"] if mode == "centuries" else ""}: {hand} hand-rated + {len(c["events"]) - hand} from Wikipedia, tiers {tiers}')
    print(f"{mode}: {len(cats)} questions, {total} answers, {size // 1024} KB")
    return index


if __name__ == "__main__":
    refresh = "--refresh" in sys.argv
    bank = {mode: build(mode, refresh) for mode in ("decades", "centuries")}
    (ROOT / "gen" / "bank.js").write_text("// Generated by tools/build_data.py\nwindow.UNEARTHED_BANK = "
                                         + json.dumps(bank, ensure_ascii=False, separators=(",", ":")) + ";\n")
