"""Turn script.json + audio/timings.json into storyboard.json for inkreel.

    python examples/walk/make_storyboard.py

Offline. Every shot starts a hair before the word it's cued on ("at"), so
cuts land on the beat of the voice. Captions default to the words spoken
during the shot; a shot's "text" overrides that ("" = no caption).
"""

import difflib
import json
import re
import sys
from pathlib import Path

HERE = Path(__file__).resolve().parent
FPS = 30


def norm(word):
    return re.sub(r"[^a-z0-9]", "", word.lower())


def snap(t):
    return round(t * FPS) / FPS


def word_times(tokens, spoken):
    """Start time for each script token, matched against the voice's word timings."""
    matcher = difflib.SequenceMatcher(a=[norm(t) for t in tokens],
                                      b=[norm(w["text"]) for w in spoken], autojunk=False)
    starts = [None] * len(tokens)
    for block in matcher.get_matching_blocks():
        for k in range(block.size):
            starts[block.a + k] = spoken[block.b + k]["start"]
    last = spoken[0]["start"]
    for i, t in enumerate(starts):  # unmatched tokens borrow the previous time
        if t is None:
            starts[i] = last
        last = starts[i]
    return starts


def find(tokens, phrase, after):
    want = [norm(w) for w in phrase.split()]
    have = [norm(t) for t in tokens]
    for i in range(after + 1, len(tokens) - len(want) + 1):
        if have[i:i + len(want)] == want:
            return i
    raise SystemExit(f'"at": "{phrase}" not found after word {after} in: {" ".join(tokens)}')


def images(name):
    folder = HERE / "stills" / name
    if folder.is_dir():
        frames = sorted(folder.glob("*.png"))
        if frames:
            return [f"stills/{name}/{f.name}" for f in frames]
    if (HERE / "stills" / f"{name}.png").is_file():
        return f"stills/{name}.png"
    raise SystemExit(f"no art for '{name}': run make_art.py first")


def main():
    script = json.loads((HERE / "script.json").read_text())
    tpath = HERE / "audio" / "timings.json"
    if not tpath.exists():
        sys.exit("no audio/timings.json yet: run make_voiceover.py first")
    timings = json.loads(tpath.read_text())["lines"]
    if [t["say"] for t in timings] != [line["say"] for line in script["lines"]]:
        sys.exit("script.json changed since the voiceover was made: run make_voiceover.py again")
    lead = script.get("lead", 0.06)

    cues = []  # (start time, shot spec, caption)
    for line, timing in zip(script["lines"], timings):
        tokens = line["say"].split()
        starts = word_times(tokens, timing["words"])
        cut_words = [0]
        for shot in line["shots"][1:]:
            cut_words.append(find(tokens, shot["at"], cut_words[-1]))
        for k, shot in enumerate(line["shots"]):
            first = cut_words[k]
            stop = cut_words[k + 1] if k + 1 < len(cut_words) else len(tokens)
            begin = timing["start"] if k == 0 else starts[first]
            caption = shot.get("text", " ".join(tokens[first:stop]))
            cues.append((max(0.0, begin - lead), shot, caption))

    total = snap(timings[-1]["end"] + script.get("tail", 1.0))
    shots = []
    for n, (begin, shot, caption) in enumerate(cues):
        start = 0.0 if n == 0 else snap(begin)
        end = snap(cues[n + 1][0]) if n + 1 < len(cues) else total
        entry = {"id": f"S{n + 1:02d}", "image": images(shot["image"]),
                 "start": round(start, 3), "end": round(end, 3),
                 "camera": shot.get("camera", "none")}
        if caption.strip():
            entry["text"] = caption.strip()
        for key in ("fps", "flip", "text_size"):
            if key in shot:
                entry[key] = shot[key]
        if "sfx" in shot:
            entry["sfx"] = f"sfx/{shot['sfx']}.wav"
        shots.append(entry)

    board = {
        "voiceover": "audio/voiceover.wav",
        "ambient": "sfx/pad.wav",
        "loop": True,
        # Captions here are the voiceover itself: people hear them as they read.
        "settings": {"captions": True, "loop_fade": 0.4, "target_seconds": 55, "sfx_db": -14},
        "shots": shots,
    }
    out = HERE / "storyboard.json"
    out.write_text(json.dumps(board, indent=1))
    lengths = [s["end"] - s["start"] for s in shots]
    print(f"wrote storyboard.json: {len(shots)} shots, {total:.1f} s, "
          f"average shot {sum(lengths) / len(lengths):.1f} s, longest {max(lengths):.1f} s")


if __name__ == "__main__":
    main()
