#!/usr/bin/env python3
"""Store Wikipedia parse-API responses as gzipped wikitext: python3 tools/import_raw.py <dir with YEAR.json files>"""
import gzip, json, sys
from pathlib import Path
out = Path(__file__).resolve().parent.parent / "research" / "raw"
out.mkdir(parents=True, exist_ok=True)
for f in sorted(Path(sys.argv[1]).glob("*.json")):
    try:
        wt = json.loads(f.read_text())["parse"]["wikitext"]
    except Exception:
        print("skip", f.name); continue
    (out / f"{f.stem}.wikitext.gz").write_bytes(gzip.compress(wt.encode("utf-8")))
print(len(list(out.glob("*.gz"))), "pages stored")
