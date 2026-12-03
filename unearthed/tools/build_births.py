#!/usr/bin/env python3
"""Build the "born in the ___s" game data.

    python3 unearthed/tools/build_births.py

Inputs:  research/births/<year>.json (from tools/harvest_births.py) and data/births.txt
Outputs: gen/bank.js            every question: 41 decades, plus decade x niche ("a painter born in the 1880s")
         gen/niches-<decade>.js the people in each niche, as positions in the decade file
         gen/born-<decade>.js   everyone in that decade, loaded only when the decade is played
         gen/famous.js          the best-known people of every decade, for "close, wrong decade"

Rarity is ranked within each decade by how many Wikipedia languages cover the person:
the top 20 are Bottle Caps, the next 100 Pocket Watches, the next 580 Gold Coins and
everyone else a Treasure Chest. Enchanted Swords are hand-picked in data/births.txt.
"""
import json
import re
import unicodedata
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
BIRTHS = ROOT / "research" / "births"
GEN = ROOT / "gen"
CAP = 15000          # most people kept per decade
DESC_RANK = 4000     # descriptions kept for the best-known this many
RANKS = (20, 120, 700)
PARTICLES = {"van", "von", "de", "da", "di", "du", "del", "der", "le", "la", "ten", "ter", "bin", "al", "el", "dos", "das"}
TITLES = {"sir", "saint", "st", "king", "queen", "prince", "princess", "pope", "lord", "lady", "duke", "duchess", "count",
          "countess", "baron", "emperor", "empress", "tsar", "sultan", "cardinal", "general", "admiral", "captain", "dr", "jr", "sr"}
COMMON = set("""young black brown white green king wood hill rich long small little short bell bird fox wolf lamb hunter
 baker cook smith miller taylor turner walker carter parker cooper ward hall wells lee page rose love may march day night
 star stone field ford price grant hope jordan james john""".split())


def toks(s):
    s = unicodedata.normalize("NFD", s.lower())
    s = "".join(c for c in s if unicodedata.category(c) != "Mn")
    return [t for t in re.split(r"[^a-z0-9]+", re.sub(r"['’]", "", s)) if t]


def surname(name):
    """'Vincent van Gogh' -> ('gogh', 'van gogh'); None for one-word names."""
    t = toks(re.sub(r"\s*\(.*?\)", "", name).split(",")[0])
    while len(t) > 1 and t[0] in TITLES:
        t = t[1:]
    while len(t) > 1 and t[-1] in ("jr", "sr"):
        t = t[:-1]
    if len(t) < 2:
        return None
    i = len(t) - 1
    while i > 1 and t[i - 1] in PARTICLES:
        i -= 1
    return t[-1], " ".join(t[i:])


def era(y):
    c = y // 100 + 1
    part = "Early" if y % 100 < 34 else "Mid" if y % 100 < 67 else "Late"
    return f"{part} {c}{'th' if c not in (21,) else 'st'} century"


# Niches: (key, shown as, "Name ___ born in the 1880s", occupation words). Occupation labels come from Wikidata.
NICHES = [
    ("painters", "Painters", "a painter", ["painter"]),
    ("sculptors", "Sculptors", "a sculptor", ["sculptor"]),
    ("architects", "Architects", "an architect", ["architect"]),
    ("photographers", "Photographers", "a photographer", ["photographer"]),
    ("composers", "Composers", "a composer", ["composer"]),
    ("singers", "Singers", "a singer", ["singer", "rapper", "vocalist"]),
    ("musicians", "Musicians", "a musician", ["musician", "guitarist", "pianist", "drummer", "violinist", "bassist"]),
    ("writers", "Writers", "a writer", ["writer", "novelist", "playwright", "essayist", "author"]),
    ("poets", "Poets", "a poet", ["poet"]),
    ("philosophers", "Philosophers", "a philosopher", ["philosopher"]),
    ("scientists", "Scientists", "a scientist", ["physicist", "chemist", "mathematician", "astronomer", "biologist", "botanist",
                                                   "zoologist", "geologist", "naturalist", "physiologist", "geneticist", "scientist"]),
    ("inventors", "Inventors & engineers", "an inventor or engineer", ["inventor", "engineer"]),
    ("doctors", "Doctors & nurses", "a doctor or nurse", ["physician", "surgeon", "nurse"]),
    ("explorers", "Explorers", "an explorer", ["explorer", "navigator"]),
    ("royals", "Royalty", "a king, queen or royal", ["monarch", "sovereign", "king", "queen", "emperor", "empress", "prince", "princess"]),
    ("military", "Soldiers & commanders", "a soldier or military commander", ["military officer", "military leader", "military commander",
                                                                              "army officer", "naval officer", "admiral", "soldier", "military personnel"]),
    ("politicians", "Politicians", "a politician", ["politician", "statesperson"]),
    ("business", "Business people", "a businessperson", ["businessperson", "entrepreneur", "industrialist", "banker", "business executive"]),
    ("actors", "Actors", "an actor or actress", ["actor", "actress"]),
    ("directors", "Film directors", "a film director", ["film director"]),
    ("comedians", "Comedians", "a comedian", ["comedian"]),
    ("footballers", "Footballers", "a footballer", ["association football player"]),
    ("nfl", "American football players", "an American football player", ["american football player"]),
    ("basketball", "Basketball players", "a basketball player", ["basketball player"]),
    ("baseball", "Baseball players", "a baseball player", ["baseball player"]),
    ("tennis", "Tennis players", "a tennis player", ["tennis player"]),
    ("cricketers", "Cricketers", "a cricketer", ["cricketer"]),
    ("boxers", "Boxers", "a boxer", ["boxer"]),
    ("racing", "Racing drivers", "a racing driver", ["racing driver", "racing automobile driver", "formula one driver"]),
    ("athletics", "Track and field athletes", "a track and field athlete", ["athletics competitor", "sprinter", "middle-distance runner",
                                                                          "long-distance runner", "marathon runner", "hurdler"]),
    ("chess", "Chess players", "a chess player", ["chess player"]),
    ("astronauts", "Astronauts", "an astronaut", ["astronaut", "cosmonaut"]),
    ("women", "Women", "a woman", None),
]
NICHE_MIN = 40
OCC = ROOT / "research" / "occupations"


def niche_match(occs, words):
    """Whole-word match against Wikidata occupation labels, e.g. "painter" in "landscape painter"."""
    return any(re.search(r"(^|[ -])" + re.escape(w) + r"($|[ ])", o) for o in occs for w in words)


def niche_tiers(n):
    """Tier cut-offs inside a niche, scaled to its size: (bottle caps, + pocket watches, + gold coins)."""
    c1 = min(5, max(2, round(n * .04)))
    c2 = c1 + min(25, max(4, round(n * .12)))
    c3 = c2 + min(125, max(8, round(n * .3)))
    return c1, c2, c3


def parse_curated():
    swords, aliases, cur = {}, {}, None
    for raw in (ROOT / "data" / "births.txt").read_text().splitlines():
        line = raw.strip()
        if not line or line.startswith("#"):
            continue
        if line.startswith("@"):
            cur = line[1:].strip()
            swords[cur] = []
            continue
        parts = [p.strip() for p in line.split(" | ")]
        if parts[0] == "a":
            aliases[parts[1]] = parts[2]
        elif parts[0] == "5":
            swords[cur].append({"name": parts[1], "year": int(parts[2]), "p": parts[3], "s": parts[4]})
    return swords, aliases


def main():
    GEN.mkdir(exist_ok=True)
    for old in GEN.glob("*.js"):
        old.unlink()
    swords, aliases = parse_curated()
    bank, famous, grand = [], [], 0
    for d in range(1600, 2010, 10):
        label = f"{d}s"
        people = {}
        for y in range(d, d + 10):
            f = BIRTHS / f"{y}.json"
            if not f.exists():
                continue
            for name, links, desc in json.loads(f.read_text()):
                if name not in people or links > people[name][1]:
                    people[name] = (name, links, desc, y)
        mine = swords.get(label, [])
        sword_names = {s["name"] for s in mine}
        ranked = sorted((p for p in people.values() if p[0] not in sword_names), key=lambda p: -p[1])[:CAP]
        # Surnames that point at exactly one well-known person in the decade can be typed alone.
        top = ranked[:RANKS[2]]
        counts = {}
        for p in top:
            sn = surname(p[0])
            if sn:
                counts[sn[0]] = counts.get(sn[0], 0) + 1
        rows, claimed = [], set()
        for i, (name, links, desc, y) in enumerate(ranked):
            tier = 1 if i < RANKS[0] else 2 if i < RANKS[1] else 3 if i < RANKS[2] else 4
            extra = []
            if name in aliases:
                extra.append(aliases[name])
            sn = surname(name)
            # A surname on its own means the best-known person with it: "bieber" is Justin, not Hailey.
            if i < RANKS[2] and sn and sn[0] not in claimed and sn[0] not in COMMON and len(sn[0]) >= 4:
                claimed.add(sn[0])
                extra.append(sn[0])
                if sn[1] != sn[0]:
                    extra.append(sn[1])
            row = [name, tier, y - d, desc if i < DESC_RANK else ""]
            if extra:
                row.append("; ".join(extra))
            rows.append(row)
            if tier <= 2 or links >= 60:
                famous.append([name, y] + (["; ".join(extra)] if extra else []))
        for s in mine:
            rows.append([s["name"], 5, s["year"] - d, s["s"], s["p"], 1])
        # Niche questions for this decade: everyone in the decade with a matching occupation.
        occ_file = OCC / f"{label}.json"
        occ = json.loads(occ_file.read_text()) if occ_file.exists() else {}
        niches = {}
        for key, shown, who, words in NICHES:
            picked = []
            for i, r in enumerate(rows):
                info = occ.get(r[0])
                if not info:
                    continue
                occs = [o.lower() for o in info[0].split("|") if o]
                if (info[1] == 1) if words is None else niche_match(occs, words):
                    picked.append(i)
            plain = [i for i in picked if rows[i][1] != 5]
            if len(plain) < NICHE_MIN:
                continue
            c1, c2, c3 = niche_tiers(len(plain))
            items = [[i, 1 if k < c1 else 2 if k < c2 else 3 if k < c3 else 4] for k, i in enumerate(plain)]
            items += [[i, 5] for i in picked if rows[i][1] == 5]
            niches[key] = items
            bank.append({"id": f"{label}-{key}", "decade": label, "label": label, "from": d, "to": d + 9, "era": era(d),
                         "niche": shown, "who": who, "key": key, "n": len(items)})
        (GEN / f"niches-{label}.js").write_text(f"(window.UNEARTHED_NICHES = window.UNEARTHED_NICHES || {{}})[{json.dumps(label)}] = "
                                               + json.dumps(niches, separators=(",", ":")) + ";\n")
        body = {"from": d, "rows": rows}
        (GEN / f"born-{label}.js").write_text(f"(window.UNEARTHED_CATS = window.UNEARTHED_CATS || {{}})[{json.dumps('born/' + label)}] = "
                                             + json.dumps(body, ensure_ascii=False, separators=(",", ":")) + ";\n")
        bank.append({"id": label, "decade": label, "label": label, "from": d, "to": d + 9, "era": era(d), "n": len(rows)})
        grand += len(rows)
        print(f"{label}: {len(rows):6d} people, {len(niches)} niches: {', '.join(f'{k} {len(v)}' for k, v in niches.items())}")
    (GEN / "bank.js").write_text("// Generated by tools/build_births.py\nwindow.UNEARTHED_BANK = "
                                 + json.dumps({"decades": bank}, ensure_ascii=False, separators=(",", ":")) + ";\n")
    (GEN / "famous.js").write_text("// Generated by tools/build_births.py\nwindow.UNEARTHED_FAMOUS = "
                                   + json.dumps(famous, ensure_ascii=False, separators=(",", ":")) + ";\n")
    size = sum(f.stat().st_size for f in GEN.glob("*.js"))
    print(f"{len(bank)} questions in the bank, {grand} people, famous index {len(famous)}, {size // 1024} KB")


if __name__ == "__main__":
    main()
