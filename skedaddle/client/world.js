// Live props with real physics, on the explorer's own plane of the scene:
//  - stones on the floor: kicked back by each foot as it pushes off, flung ahead by the boulder,
//    then falling, bouncing and rolling to rest (gravity at true scale for a 1.8 m explorer);
//  - grass on damped springs: bent by feet, wheels and the boulder, swaying in the breeze;
//  - hanging vines, roots and lanterns: verlet ropes swung by the boulder's wind and pushed aside
//    as the explorer runs through them;
//  - splashes where the swimmer's hands hit the water, and splinters off the rope bridge.
// Everything lives in world x (screen x + st.x), so it travels with the ground.

const TAU = Math.PI * 2;
const clamp = (x, a, b) => Math.max(a, Math.min(b, x));
const G = 544;                  // gravity in u/s^2 (1 u = 1/100 of the explorer's height)

const PROPS = {
  temple:   { stones: [0.9, ["#7d6a52", "#8b7a60", "#6b5a45"]], rope: "root", ropeEvery: [520, 900] },
  cavern:   { stones: [1.0, ["#5f6068", "#70717a", "#54545c"]], rope: "root", ropeEvery: [600, 1000] },
  jungle:   { stones: [0.3, ["#5e4a34", "#6e5a40"]], grass: [1.0, "lush"], rope: "vine", ropeEvery: [380, 700] },
  river:    { splash: true },
  jeep:     { stones: [0.35, ["#8a7350", "#9a8360"]], grass: [0.75, "dry"] },
  gorge:    { splinters: true },
  mine:     { stones: [0.7, ["#5a5048", "#4c443d", "#6a6056"]], rope: "lantern", ropeEvery: [700, 1100] },
  airstrip: { grass: [0.85, "dry"] }
};
const GRASS = {
  lush: [["#2f5a22", "#5d8f35"], ["#2a4f1e", "#4f7f2c"], ["#36622a", "#7aa845"]],
  dry: [["#8a7440", "#c9ac62"], ["#7d6838", "#b89a55"], ["#93804a", "#d6bd78"]]
};

export function createWorld(env) {
  // env: st, zone(), mode(), get u, get W, get H, get floorY, get rh, boulderX(), boulderY(), R(),
  // hipX(), au(), veh(), waterLine(), runner, puff(), spray(), ripple(x), light(), reduced
  const stones = [], blades = [], ropes = [];
  let cursor = { stone: 0, blade: 0, rope: 0 }, zoneId = null;
  let prevBX = null, bVel = 0, prevFeet = null, prevHands = null, t = 0;
  const rnd = Math.random;

  const wx = sx => sx + env.st.x;              // screen -> world
  const sx = x => x - env.st.x;                // world -> screen

  function reset() {
    stones.length = blades.length = ropes.length = 0;
    const x0 = env.st.x - 80;
    cursor = { stone: x0, blade: x0, rope: x0 + 120 + rnd() * 300 };
    zoneId = env.zone().id;
    fill();
  }

  function fill() {
    const P = PROPS[zoneId] || {}, u = env.u, far = env.st.x + env.W + 120;
    const scale = env.reduced ? 0.5 : 1;
    if (P.stones) {
      while (cursor.stone < far) {
        cursor.stone += (24 + rnd() * 60) * u / (P.stones[0] * scale);
        const r = (1.4 + rnd() * rnd() * 3.4) * u, n = 7;
        stones.push({ x: cursor.stone, y: env.floorY - r * 0.55, vx: 0, vy: 0, r, rot: rnd() * TAU, w: 0, rest: true,
                      shape: Array.from({ length: n }, () => 0.75 + rnd() * 0.35), tone: P.stones[1][Math.floor(rnd() * P.stones[1].length)] });
      }
    }
    if (P.grass) {
      while (cursor.blade < far) {
        cursor.blade += (2.2 + rnd() * 3.5) * u / (P.grass[0] * scale);
        const front = rnd() < 0.22, tones = GRASS[P.grass[1]];
        blades.push({ x: cursor.blade, h: (front ? 9 : 6) + rnd() * (front ? 9 : 8), a: 0, w: 0, lean: (rnd() - 0.5) * 0.35,
                      tone: tones[Math.floor(rnd() * tones.length)], front, wid: 0.5 + rnd() * 0.5 });
      }
    }
    if (P.rope && !env.reduced) {
      while (cursor.rope < far) {
        cursor.rope += P.ropeEvery[0] + rnd() * (P.ropeEvery[1] - P.ropeEvery[0]);
        makeRope(cursor.rope, P.rope);
      }
    }
  }

  function makeRope(x, kind) {
    const u = env.u, top = kind === "vine" ? -10 : env.floorY - env.rh * 3.4;
    const bottom = env.floorY - env.rh * (kind === "lantern" ? 1.55 : kind === "vine" ? 1.05 + rnd() * 0.5 : 1.3 + rnd() * 0.6);
    const n = 12, seg = (bottom - top) / (n - 1);
    const nodes = Array.from({ length: n }, (_, i) => ({ x, y: top + i * seg, px: x, py: top + i * seg }));
    ropes.push({ kind, nodes, seg, front: rnd() < 0.5, seed: rnd() * 100 });
  }

  // ---- interactions ----
  function kickStones(x0, x1, vx, vy, spin = 1) {
    for (const s of stones) {
      if (s.x + s.r < x0 || s.x - s.r > x1 || !s.rest) continue;
      s.rest = false;
      s.vx = vx * (0.6 + rnd() * 0.8); s.vy = -vy * (0.6 + rnd() * 0.8); s.w = (rnd() - 0.5) * 30 * spin;
    }
  }

  /** A foot has just been planted: scuff dust, nudge stones, part the grass. */
  function step(strength = 1) {
    const feet = env.runner.feet; if (!feet || env.mode() !== "foot") return;
    const f = feet[0].y > feet[1].y ? feet[0] : feet[1], u = env.u, id = zoneId;
    if (f.y < env.floorY - 3 * u) return;
    const gx = wx(f.x);
    // The pushing foot drives back against the ground: whatever it catches goes backwards and up.
    kickStones(gx - 3 * u, gx + 6 * u, -(70 + 60 * strength) * u, (90 + 90 * strength) * u);
    for (const b of blades) if (Math.abs(b.x - gx) < 5 * u) b.w += (rnd() < 0.5 ? -1 : 1) * 6 + (b.x < gx ? -4 : 4);
    if (env.reduced) return;
    const grit = { temple: "170,145,110", cavern: "150,150,160", jungle: "110,85,55", gorge: "150,120,80", jeep: "190,160,115" }[id];
    if (grit) {
      env.puff(f.x - 1 * u, env.floorY - 1 * u, 2, grit, 4 + strength * 3);
      env.spray(f.x, env.floorY - 1 * u, 3, { angle: -Math.PI * 0.8, spread: 0.7, speed: 60 + 50 * strength, size: 0.9, color: grit, g: G, drag: 0.4 });
    }
    // Splinters and grit off the rope bridge, falling away into the gorge.
    if (id === "gorge" && rnd() < 0.35) {
      stones.push({ x: gx, y: env.floorY - 0.5 * u, vx: -(20 + rnd() * 40) * u, vy: -(30 + rnd() * 60) * u, r: (0.5 + rnd() * 0.6) * u, rot: 0, w: (rnd() - 0.5) * 20,
                    rest: false, fall: true, splinter: true, shape: [1, 0.3, 1, 0.3], tone: "#8a6a45" });
    }
  }

  // ---- update ----
  function update(dt) {
    if (!dt) return;
    dt = Math.min(dt, 1 / 30); t += dt;
    if (env.zone().id !== zoneId) reset();
    fill();
    const u = env.u, st = env.st, floor = env.floorY, g = G * u;

    // The boulder's own speed over the ground.
    const bx = env.boulderX(), R = env.R();
    if (prevBX != null) bVel = (bx - prevBX) / dt + st.v;
    prevBX = bx;
    const bWorld = wx(bx), rolling = st.b.mode !== "away" && st.b.mode !== "drop" && Math.abs(bVel) > 20 * u;
    const onGround = env.mode() !== "swim" && st.b.y < 2 * u;

    // Boulder ploughing through: stones at its leading edge are thrown ahead, small ones crushed.
    if (rolling && onGround) {
      for (let k = stones.length - 1; k >= 0; k--) {
        const s = stones[k];
        if (!s.rest || s.x < bWorld - R * 0.1 || s.x > bWorld + R * 0.55) continue;
        if (s.r < 1.8 * u && rnd() < 0.5) { env.spray(sx(s.x), floor - s.r, 4, { angle: -Math.PI * 0.4, spread: 1.2, speed: 140, size: 0.9, color: "160,140,115", g: G }); stones.splice(k, 1); continue; }
        s.rest = false; s.vx = Math.max(bVel, 0) * (1.05 + rnd() * 0.5) + 40 * u; s.vy = -(120 + rnd() * 220) * u; s.w = 20 + rnd() * 30;
        if (rnd() < 0.5 && !env.reduced) env.puff(sx(s.x), floor - 2 * u, 1, "160,140,115", 6);
      }
    }
    // Wheels and hulls push through too.
    let pushers = [];
    if (rolling && onGround) pushers.push([bWorld - R * 0.7, bWorld + R * 0.75, 1.25, 18]);
    if (env.mode() === "seat" && st.v > 10 && (env.zone().vehicle !== "plane" || st.lift < 4 * u)) {
      const v = env.veh(), hx = wx(env.hipX()), a = env.au();
      pushers.push([hx - v.rear * a, hx + v.front * a, 0.9, 14]);
      kickStones(hx + v.front * a * 0.6, hx + v.front * a, (st.v / u * 0.6) * u, 120 * u, 0.6);
    }

    // Stones: ballistic flight, bounce, roll, rest.
    for (let k = stones.length - 1; k >= 0; k--) {
      const s = stones[k];
      if (!s.rest) {
        s.vy += g * dt; s.x += s.vx * dt; s.y += s.vy * dt; s.rot += s.w * dt;
        const ground = floor - s.r * 0.6;
        if (!s.fall && s.y > ground && s.vy > 0) {
          s.y = ground;
          if (s.vy > 70 * u) { s.vy *= -0.34; s.vx *= 0.72; s.w = s.vx / s.r; }
          else { s.vy = 0; s.vx *= 1 - Math.min(1, dt * 5); s.w = s.vx / s.r; if (Math.abs(s.vx) < 8 * u) { s.rest = true; s.vx = 0; s.w = 0; } }
        }
      }
      if (sx(s.x) < -60 || s.y > env.H + 40) stones.splice(k, 1);
    }

    // Grass: a damped spring towards its own lean plus the breeze; pushers flatten it the way they go.
    const breeze = 0.1 * Math.sin(t * 1.3) + 0.05 * Math.sin(t * 3.7);
    const feet = env.runner.feet, footV = [];
    if (feet && prevFeet && env.mode() === "foot") for (let i = 0; i < 2; i++) footV.push({ x: wx(feet[i].x), y: feet[i].y, v: (wx(feet[i].x) - wx(prevFeet[i].x)) / dt });
    prevFeet = feet ? feet.map(f => ({ ...f })) : null;
    for (let k = blades.length - 1; k >= 0; k--) {
      const b = blades[k];
      let target = b.lean + breeze * (0.6 + 0.8 * Math.sin(b.x * 0.013 + t * 0.7)), stiff = 70;
      for (const [x0, x1, bend, k2] of pushers) if (b.x > x0 && b.x < x1) { target = bend; stiff = 70 * k2 / 10; }
      for (const f of footV) if (Math.abs(f.x - b.x) < 2.5 * u && f.y > floor - b.h * u) b.w += clamp(f.v / u, -400, 400) * 0.004;
      b.w += (-stiff * (b.a - target) - 7 * b.w) * dt; b.a += b.w * dt;
      b.a = clamp(b.a, -1.4, 1.4);
      if (sx(b.x) < -40) blades.splice(k, 1);
    }

    // Ropes: verlet with gravity, the boulder's bow wave of air, and the explorer's body shoving through.
    const H = env.runner.head, hip = { x: env.hipX(), y: floor - 50 * u };
    for (let k = ropes.length - 1; k >= 0; k--) {
      const r = ropes[k], N = r.nodes, sub = 2, h = dt / sub;
      if (sx(N[0].x) < -env.W * 0.5) { ropes.splice(k, 1); continue; }
      for (let s = 0; s < sub; s++) {
        for (let i = 1; i < N.length; i++) {
          const n = N[i], vx = (n.x - n.px) * 0.985, vy = (n.y - n.py) * 0.985;
          n.px = n.x; n.py = n.y;
          let ax = Math.sin(t * 0.9 + r.seed + i * 0.3) * 8 * u, ay = g * (r.kind === "lantern" && i === N.length - 1 ? 1.6 : 1);
          if (rolling) {
            const dx = n.x - bWorld, dy = n.y - env.boulderY(), d = Math.hypot(dx, dy);
            if (d < R * 2.2) { const f = (1 - d / (R * 2.2)) * Math.abs(bVel) * 9; ax += f * (dx >= 0 ? 1 : 0.3); ay += f * dy / (d || 1) * 0.3; }
          }
          n.x += vx + ax * h * h; n.y += vy + ay * h * h;
        }
        for (let it = 0; it < 6; it++) {
          N[0].x = N[0].px = cursorRopeAnchor(r); N[0].y = N[0].py = N[0].y;
          for (let i = 1; i < N.length; i++) {
            const a = N[i - 1], b = N[i], dx = b.x - a.x, dy = b.y - a.y, d = Math.hypot(dx, dy) || 0.001, diff = (d - r.seg) / d;
            if (i === 1) { b.x -= dx * diff; b.y -= dy * diff; }
            else { a.x += dx * diff * 0.5; a.y += dy * diff * 0.5; b.x -= dx * diff * 0.5; b.y -= dy * diff * 0.5; }
          }
          // The explorer's body: a capsule from the hips to the head, radius 7 u.
          if (env.mode() === "foot" && env.runner.visible && H) {
            const ax = wx(hip.x), ay = hip.y, bx2 = wx(H.x), by2 = H.y, rad = 7 * u;
            for (let i = 1; i < N.length; i++) {
              const n = N[i], ex = bx2 - ax, ey = by2 - ay, L2 = ex * ex + ey * ey || 1;
              const q = clamp(((n.x - ax) * ex + (n.y - ay) * ey) / L2, 0, 1), cx = ax + ex * q, cy = ay + ey * q;
              const dx = n.x - cx, dy = n.y - cy, d = Math.hypot(dx, dy);
              if (d < rad) { const p = (rad - d) / (d || 1); n.x += dx * p; n.y += dy * p; }
            }
          }
        }
      }
    }

    // Swimming: a splash where each hand goes in, drips as it comes out.
    if (PROPS[zoneId]?.splash && env.runner.hands) {
      const wl = env.waterLine(), hands = env.runner.hands;
      if (prevHands) hands.forEach((hd, i) => {
        const was = prevHands[i];
        if (was.y < wl && hd.y >= wl) { env.spray(hd.x, wl, env.reduced ? 3 : 9, { angle: -Math.PI / 2, spread: 1.3, speed: 110, size: 1.3, color: "235,246,252", g: G * 0.9 }); env.ripple?.(hd.x); }
        else if (was.y > wl && hd.y <= wl && !env.reduced) env.spray(hd.x, wl - 2 * u, 3, { angle: -Math.PI / 2, spread: 0.6, speed: 30, size: 1, color: "235,246,252", g: G });
      });
      prevHands = hands.map(h => ({ ...h }));
    }
  }
  const cursorRopeAnchor = r => r.nodes[0].x;

  // ---- drawing ----
  function drawStone(g, s, L) {
    const x = sx(s.x); if (x < -30 || x > env.W + 30) return;
    const u = env.u;
    if (s.rest || s.y > env.floorY - s.r * 2) { g.fillStyle = "rgba(0,0,0,0.3)"; g.beginPath(); g.ellipse(x + 0.3 * s.r, env.floorY, s.r * 1.1, s.r * 0.3, 0, 0, TAU); g.fill(); }
    g.save(); g.translate(x, s.y); g.rotate(s.rot);
    g.beginPath();
    const n = s.shape.length;
    for (let i = 0; i <= n; i++) {
      const a = (i % n) / n * TAU, rr = s.r * s.shape[i % n] * (s.splinter ? 1 : 1), px = Math.cos(a) * rr * (s.splinter ? 2.2 : 1.15), py = Math.sin(a) * rr * (s.splinter ? 0.4 : 0.9);
      i ? g.lineTo(px, py) : g.moveTo(px, py);
    }
    g.closePath();
    const lx = L.dx * s.r * 0.6, ly = L.dy * s.r * 0.6;
    g.rotate(-s.rot);
    const gr = g.createRadialGradient(lx, ly, s.r * 0.1, 0, 0, s.r * 1.4);
    gr.addColorStop(0, shadeHex(s.tone, 1.35)); gr.addColorStop(0.6, s.tone); gr.addColorStop(1, shadeHex(s.tone, 0.55));
    g.fillStyle = gr; g.fill();
    g.restore();
  }

  function drawBlade(g, b) {
    const x = sx(b.x); if (x < -20 || x > env.W + 20) return;
    const u = env.u, h = b.h * u * (b.front ? 1.1 : 1), base = env.floorY + (b.front ? 1.8 : 0.6) * u;
    const tx = x + Math.sin(b.a) * h, ty = base - Math.cos(b.a) * h;
    const cx = x + Math.sin(b.a * 0.45) * h * 0.55, cy = base - Math.cos(b.a * 0.45) * h * 0.6;
    const w = b.wid * u * (b.front ? 1.4 : 1);
    const gr = g.createLinearGradient(x, base, tx, ty);
    gr.addColorStop(0, b.front ? shadeHex(b.tone[0], 0.6) : b.tone[0]); gr.addColorStop(1, b.front ? shadeHex(b.tone[1], 0.75) : b.tone[1]);
    g.fillStyle = gr;
    g.beginPath(); g.moveTo(x - w, base); g.quadraticCurveTo(cx - w * 0.5, cy, tx, ty); g.quadraticCurveTo(cx + w * 0.5, cy, x + w, base); g.closePath(); g.fill();
  }

  function drawRope(g, r) {
    const N = r.nodes, u = env.u, pts = N.map(n => [sx(n.x), n.y]);
    if (pts[0][0] < -env.W * 0.4 || pts[0][0] > env.W + env.W * 0.4) return;
    const curve = (w, col) => {
      g.strokeStyle = col; g.lineWidth = w; g.lineCap = "round"; g.lineJoin = "round";
      g.beginPath(); g.moveTo(pts[0][0], pts[0][1]);
      for (let i = 1; i < pts.length - 1; i++) g.quadraticCurveTo(pts[i][0], pts[i][1], (pts[i][0] + pts[i + 1][0]) / 2, (pts[i][1] + pts[i + 1][1]) / 2);
      g.lineTo(...pts[pts.length - 1]); g.stroke();
    };
    if (r.kind === "vine") {
      curve(1.8 * u, "#3a4a22"); curve(0.7 * u, "rgba(140,170,80,0.55)");
      for (let i = 2; i < pts.length; i += 1) {
        const [x, y] = pts[i], [px, py] = pts[i - 1], a = Math.atan2(y - py, x - px), side = i % 2 ? 1 : -1;
        g.save(); g.translate(x, y); g.rotate(a + side * 0.9);
        g.fillStyle = i % 3 ? "#3f6b2a" : "#558a35"; g.beginPath(); g.ellipse(2.6 * u, 0, 2.8 * u, 1.1 * u, 0, 0, TAU); g.fill();
        g.restore();
      }
    } else if (r.kind === "root") {
      curve(1.5 * u, zoneId === "cavern" ? "#2e2a2a" : "#3d2c1d"); curve(0.5 * u, "rgba(160,130,95,0.35)");
      g.strokeStyle = zoneId === "cavern" ? "#2e2a2a" : "#3d2c1d"; g.lineWidth = 0.5 * u;
      for (let i = 3; i < pts.length; i += 2) { const [x, y] = pts[i]; g.beginPath(); g.moveTo(x, y); g.lineTo(x + (i % 4 ? 3 : -3) * u, y + 2.5 * u); g.stroke(); }
    } else {
      // Chain with a lantern on the end, glowing.
      g.setLineDash([1.4 * u, 0.8 * u]); curve(1.1 * u, "#2a2622"); g.setLineDash([]);
      const [x, y] = pts[pts.length - 1], [px, py] = pts[pts.length - 2], a = Math.atan2(x - px, y - py);
      g.save(); g.translate(x, y); g.rotate(-a);
      g.fillStyle = "#2a2420"; g.fillRect(-3 * u, 0, 6 * u, 1.2 * u); g.fillRect(-3 * u, 8 * u, 6 * u, 1.2 * u);
      const fl = 0.85 + 0.15 * Math.sin(t * 13 + r.seed);
      g.fillStyle = `rgba(255,${190 + 30 * fl | 0},110,${0.9 * fl})`; g.fillRect(-2.4 * u, 1.2 * u, 4.8 * u, 6.8 * u);
      g.strokeStyle = "#2a2420"; g.lineWidth = 0.6 * u; g.strokeRect(-2.4 * u, 1.2 * u, 4.8 * u, 6.8 * u);
      g.restore();
      g.save(); g.globalCompositeOperation = "lighter";
      const gl = g.createRadialGradient(x, y + 5 * u, 0, x, y + 5 * u, env.rh * 1.1);
      gl.addColorStop(0, `rgba(255,170,80,${0.28 * fl})`); gl.addColorStop(1, "rgba(255,170,80,0)");
      g.fillStyle = gl; g.fillRect(x - env.rh * 1.1, y + 5 * u - env.rh * 1.1, env.rh * 2.2, env.rh * 2.2);
      g.restore();
    }
  }

  return {
    update, step, reset,
    clear() { zoneId = null; },
    /** Behind the explorer: ropes at the back, stones, the back rows of grass. */
    drawBack(g) {
      const L = env.light();
      for (const r of ropes) if (!r.front) drawRope(g, r);
      for (const b of blades) if (!b.front) drawBlade(g, b);
      for (const s of stones) drawStone(g, s, L);
    },
    /** In front of him: the near grass and the near ropes. */
    drawFront(g) {
      for (const b of blades) if (b.front) drawBlade(g, b);
      for (const r of ropes) if (r.front) drawRope(g, r);
    }
  };
}

function shadeHex(hex, f) {
  const n = parseInt(hex.slice(1), 16);
  return `rgb(${[(n >> 16) & 255, (n >> 8) & 255, n & 255].map(v => Math.min(255, Math.round(v * f))).join(",")})`;
}
