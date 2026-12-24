"""Make a model's pictures smaller in place: python3 scripts/shrink-glb.py <max size of surface pictures> <quality> file.glb...
Relief pictures (normal maps) are capped at 1024 whatever the first number says."""
import io, json, struct, sys
from PIL import Image

cap, quality = int(sys.argv[1]), int(sys.argv[2])
for path in sys.argv[3:]:
    d = open(path, "rb").read(); n = struct.unpack("<I", d[12:16])[0]; j = json.loads(d[20:20 + n]); old = d[28 + n:]
    new, pics = {}, {i["bufferView"]: i for i in j.get("images", [])}
    out = bytearray()
    for k, v in enumerate(j["bufferViews"]):
        where = v.get("extensions", {}).get("EXT_meshopt_compression", v)   # packed shapes keep their real place in the extension
        if where.get("buffer", 0) != 0: continue
        o = where.get("byteOffset", 0); part = old[o:o + where["byteLength"]]
        if k in pics:
            im = Image.open(io.BytesIO(part)); most = min(cap, 1024) if "nrm" in pics[k].get("name", "") or "normal" in pics[k].get("name", "") else cap
            if max(im.size) > most: im = im.resize((most, most * im.height // im.width), Image.LANCZOS)
            b = io.BytesIO(); im.save(b, "WEBP", quality=quality, method=6, exact=True)
            if b.tell() < len(part): part = b.getvalue()
        out += b"\0" * (-len(out) % 16); where["byteOffset"] = len(out); where["byteLength"] = len(part); out += part
    out += b"\0" * (-len(out) % 4); j["buffers"][0]["byteLength"] = len(out)
    t = json.dumps(j, separators=(",", ":")).encode(); t += b" " * (-len(t) % 4)
    open(path, "wb").write(struct.pack("<III", 0x46546C67, 2, 28 + len(t) + len(out)) + struct.pack("<II", len(t), 0x4E4F534A) + t + struct.pack("<II", len(out), 0x004E4942) + out)
    print(path, len(d) >> 10, "->", (28 + len(t) + len(out)) >> 10, "KB")
