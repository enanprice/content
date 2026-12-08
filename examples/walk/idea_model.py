"""A toy model of searching for ideas: focused vs wandering.

    python examples/walk/idea_model.py      # runs 1,000 searches of each kind, prints the result

This is an ILLUSTRATION, not brain data, and the video labels it that way.

The set-up:
  * "Idea space" is a square with 600 possible ideas scattered at random.
  * You start on your first idea, in the middle.
  * Each moment you move. An idea counts as found when you pass close to it.
  * FOCUSED search takes small steps and keeps getting pulled back to the
    first idea (that's fixation, the "circling" in the video).
  * WANDERING search takes mostly small steps but occasionally a big leap,
    with no pull back (a "Levy flight", a pattern often used to model
    exploration).

Both searches get the same number of moments. We count distinct ideas found,
average over 1,000 runs, and keep the 10th-90th percentile band to show the spread.
"""

import math
import random

N_IDEAS = 600
STEPS = 200
RADIUS = 0.03
START = (0.5, 0.5)


def ideas(seed=1):
    rng = random.Random(seed)
    return [(rng.random(), rng.random()) for _ in range(N_IDEAS)]


def _reflect(v):
    while v < 0 or v > 1:
        v = -v if v < 0 else 2 - v
    return v


def path(kind, rng, steps=STEPS):
    x, y = START
    out = [(x, y)]
    for _ in range(steps):
        if kind == "focused":
            x += 0.15 * (START[0] - x) + rng.gauss(0, 0.035)
            y += 0.15 * (START[1] - y) + rng.gauss(0, 0.035)
        else:
            length = min(0.35, 0.012 * rng.random() ** (-1 / 1.5))
            a = rng.uniform(0, 2 * math.pi)
            x += length * math.cos(a)
            y += length * math.sin(a)
        x, y = _reflect(x), _reflect(y)
        out.append((x, y))
    return out


def found_over_time(points, pts):
    """Distinct ideas found after each step."""
    # bucket ideas into a grid so each step only checks nearby ideas
    cell = RADIUS
    grid = {}
    for i, (ix, iy) in enumerate(pts):
        grid.setdefault((int(ix / cell), int(iy / cell)), []).append(i)
    seen, counts = set(), []
    for x, y in points:
        cx, cy = int(x / cell), int(y / cell)
        for gx in (cx - 1, cx, cx + 1):
            for gy in (cy - 1, cy, cy + 1):
                for i in grid.get((gx, gy), ()):
                    ix, iy = pts[i]
                    if (ix - x) ** 2 + (iy - y) ** 2 <= RADIUS ** 2:
                        seen.add(i)
        counts.append(len(seen))
    return counts


def run(runs=1000, seed=7):
    pts = ideas()
    rng = random.Random(seed)
    results = {}
    for kind in ("focused", "wandering"):
        curves = [found_over_time(path(kind, rng), pts) for _ in range(runs)]
        mean, lo, hi = [], [], []
        for t in range(STEPS + 1):
            col = sorted(c[t] for c in curves)
            mean.append(sum(col) / runs)
            lo.append(col[int(0.10 * runs)])
            hi.append(col[int(0.90 * runs)])
        results[kind] = {"mean": mean, "lo": lo, "hi": hi}
    ratio = results["wandering"]["mean"][-1] / results["focused"]["mean"][-1]
    return pts, results, ratio


def example_paths(seed=3):
    rng = random.Random(seed)
    return path("focused", rng), path("wandering", rng)


if __name__ == "__main__":
    _, res, ratio = run()
    f, w = res["focused"]["mean"][-1], res["wandering"]["mean"][-1]
    print(f"focused search found {f:.1f} ideas on average, wandering {w:.1f}: {ratio:.1f}x")
