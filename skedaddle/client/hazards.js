// Things that happen on the way: a temple block crashing down, a stalactite, a jungle tree falling
// across the path, a ramp for the jeep, a rock on the mine rails. The explorer jumps each one;
// the boulder smashes through what's left (or takes off from the ramp). Plus birds and bats.
//
// Hazards live in ground coordinates: the ground layer scrolls 1:1 with the scene's x, so a
// hazard at world x `wx` is on screen at wx - st.x.
import { TAU, clamp } from "./paint.js";

const KIND = { temple: "block", cavern: "stalactite", jungle: "tree", jeep: "ramp", mine: "rock" };
const SKY = { temple: "bats", cavern: "bats", mine: "bats", jungle: "birds", river: "birds", jeep: "birds", gorge: "birds", airstrip: "birds" };
const STONE = { temple: [138, 114, 82], cavern: [112, 108, 104], mine: [96, 88, 80] };
const JUMP_G = 2000;      // gravity for jumps, in u per second squared

export function createHazards(S) {
  const list = [], flock = [];
  let next = 1.6, nextFlock = 3, jumps = 0;
  const st = S.st;
  const sxOf = o => o.wx - st.x;

  function clear() { list.length = 0; flock.length = 0; next = 1.6; st.jy = 0; st.jvy = 0; st.air = false; st.tilt = 0; }

  function spawn(kind) {
    const u = S.u, o = { kind, wx: st.x + S.W + (kind === "tree" ? 20 : 70) * u, state: "wait", t: 0, y: 0, vy: 0, ang: 0, av: 0, jumped: false, smashed: false, seed: Math.random() * 100 };
    if (kind === "block") { o.w = 26 * u; o.h = 22 * u; }
    else if (kind === "stalactite") { o.w = 26 * u; o.h = 13 * u; }
    else if (kind === "tree") { o.w = 20 * u; o.h = 19 * u; }
    else if (kind === "ramp") { o.w = 44 * u; o.h = 13 * u; o.state = "down"; }
    else if (kind === "rock") { o.w = 14 * u; o.h = 10 * u; o.state = "down"; }
    list.push(o);
  }

  function spawnFlock(kind) {
    const u = S.u, n = kind === "bats" ? 5 + Math.floor(Math.random() * 5) : 3 + Math.floor(Math.random() * 5);
    const y0 = S.floorY - S.rh * (kind === "bats" ? 2.1 + Math.random() * 0.7 : 2.3 + Math.random() * 1.1);
    for (let i = 0; i < n; i++) flock.push({ kind, x: S.W + 20 * u + i * (10 + Math.random() * 16) * u, y: y0 + (Math.random() - 0.5) * 26 * u + (kind === "birds" ? Math.abs(i - n / 2) * 4 * u : 0),
      v: (kind === "bats" ? 150 : 70) * u * (0.85 + Math.random() * 0.3), p: Math.random() * TAU, s: 0.8 + Math.random() * 0.4 });
  }

  /** `chasing`: a question is live and there's time left, so something may happen. */
  function update(dt, chasing) {
    const u = S.u, b = st.b, zid = S.zone().id;
    // Schedule the next happening.
    if (chasing && KIND[zid] && !S.reduced) {
      next -= dt;
      const ahead = list.some(o => sxOf(o) > S.hipX() - 10 * u);
      if (next <= 0 && !ahead) { spawn(KIND[zid]); next = 3.4 + Math.random() * 3.2; }
    }
    nextFlock -= dt;
    if (nextFlock <= 0 && SKY[zid] && !S.reduced) { spawnFlock(SKY[zid]); nextFlock = 7 + Math.random() * 9; }

    for (let k = list.length - 1; k >= 0; k--) {
      const o = list[k], x = sxOf(o);
      o.t += dt;
      // Things that fall do so when they come into view ahead.
      // A tree starts to go as soon as it's in view, so it's down well before the explorer gets there.
      if (o.state === "wait" && x < S.W * (o.kind === "tree" ? 1.02 : 0.8)) {
        o.state = "fall";
        if (o.kind === "tree") { o.ang = 0.04; o.av = 0.9; }
        else { o.y = Math.min(S.rh * 3.1, S.floorY - 10 * u); o.vy = 0; }
      }
      if (o.state === "fall") {
        if (o.kind === "tree") {
          o.av += 7 * dt; o.ang += o.av * dt;
          if (o.ang >= Math.PI / 2) { o.ang = Math.PI / 2; land(o, x); }
        } else {
          o.vy += 2400 * u * dt; o.y -= o.vy * dt;
          if (o.y <= 0) { o.y = 0; land(o, x); }
        }
      }
      // The explorer jumps so the top of the arc is over the obstacle.
      const moving = st.v > 20 * u && (S.runner.state === "run" || S.runner.state === "sprint");
      if (!o.jumped && o.state !== "wait" && moving && !st.air && S.runner.visible) {
        const clear = o.h + (o.kind === "ramp" ? 30 : 9) * u, v0 = Math.sqrt(2 * JUMP_G * u * clear), T = 2 * v0 / (JUMP_G * u);
        const dist = x - S.hipX();
        if (dist <= st.v * T * 0.5 + o.w * 0.1 && dist > -o.w) {
          o.jumped = true; jumps++; st.air = true; st.jvy = v0; st.jv0 = v0; st.jumpFrom = S.runner.state;
          S.runner.setAir(1); S.runner.setState("jump");
          if (S.mode() === "foot") S.puff(S.hipX(), S.floorY - 2 * u, 4, S.grit(), 6);
        }
      }
      // The boulder arrives: it smashes the obstacle, or flies off the ramp.
      if (o.state === "down" && !o.smashed && b.mode !== "away" && S.boulderX() + S.R() * 0.75 > x - o.w * 0.5) {
        o.smashed = true;
        if (o.kind === "ramp") { b.hvy = Math.sqrt(2 * 2400 * u * 40 * u); S.puff(x, S.floorY - 4 * u, 10, S.grit(), 9); }
        else {
          b.hvy = Math.max(b.hvy || 0, Math.sqrt(2 * 2400 * u * 7 * u));
          const wood = o.kind === "tree";
          S.spray(x, S.floorY - o.h * 0.6, 16, { angle: -Math.PI * 0.55, spread: 1.6, speed: 260, size: wood ? 2.6 : 2.2, color: wood ? "120,82,46" : (STONE[zid] || [140, 120, 90]).join(","), g: 600, kind: wood ? "dot" : "dot" });
          if (wood) S.spray(x, S.floorY - 20 * u, 10, { angle: -Math.PI / 2, spread: 2.4, speed: 160, size: 3.4, color: "70,110,40", g: 60, kind: "leaf", decay: 0.5, drag: 0.9 });
          S.puff(x, S.floorY - 6 * u, 8, S.grit(), 10);
          st.impulse = Math.max(st.impulse, 6);
        }
      }
      if (x < -140 * u) list.splice(k, 1);
    }

    // The explorer in the air.
    if (st.air) {
      st.jvy -= JUMP_G * u * dt; st.jy += st.jvy * dt;
      S.runner.setAir(clamp(st.jvy / (st.jv0 || 1), -1, 1));
      st.tilt = S.mode() === "seat" ? clamp(-st.jvy / (st.jv0 || 1), -1, 1) * 0.16 : 0;
      if (st.jy <= 0) {
        st.jy = 0; st.air = false; st.tilt = 0;
        S.runner.landed(S.mode() === "foot" ? 5 : 2.5);
        if (S.runner.state === "jump") S.runner.setState(st.jumpFrom === "sprint" ? "sprint" : "run");
        st.impulse = Math.max(st.impulse, S.mode() === "seat" ? 5 : 2.5);
        if (S.zone().id === "mine") S.spray(S.hipX(), S.floorY - 1 * u, 10, { angle: -Math.PI * 0.8, spread: 0.9, speed: 180, size: 1, color: "255,205,110", g: 300, kind: "spark", decay: 2 });
        else S.puff(S.hipX(), S.floorY - 2 * u, S.mode() === "seat" ? 10 : 5, S.grit(), 8);
        S.onEvent("step", 1);
      }
    }
    // The boulder's hops.
    if (b.hy > 0 || b.hvy > 0) {
      b.hvy -= 2400 * u * dt; b.hy += b.hvy * dt;
      if (b.hy <= 0) { if (b.hvy < -240 * u) { st.impulse = Math.max(st.impulse, 8); S.puff(S.boulderX(), S.floorY - 4 * u, 10, S.grit(), 10); S.onEvent("gate"); } b.hy = 0; b.hvy = 0; }
    }

    for (let k = flock.length - 1; k >= 0; k--) {
      const f = flock[k];
      f.x -= (f.v + st.v * 0.25) * dt; f.p += dt * (f.kind === "bats" ? 22 : 9);
      if (f.kind === "bats") f.y += Math.sin(f.p * 0.37) * 40 * u * dt;
      if (f.x < -30 * u) flock.splice(k, 1);
    }
  }

  function land(o, x) {
    const u = S.u;
    o.state = "down";
    st.impulse = Math.max(st.impulse, o.kind === "tree" ? 9 : 7);
    S.puff(x, S.floorY - 4 * u, o.kind === "tree" ? 12 : 9, S.grit(), 11);
    if (o.kind === "stalactite") S.spray(x, S.floorY - 4 * u, 14, { angle: -Math.PI / 2, spread: 2.2, speed: 200, size: 2, color: "150,145,140", g: 600 });
    if (o.kind === "tree") S.spray(x + 20 * u, S.floorY - 10 * u, 16, { angle: -Math.PI / 2, spread: 2.6, speed: 170, size: 3.6, color: ["70,110,40", "96,135,48", "52,88,30"][Math.floor(Math.random() * 3)], g: 50, kind: "leaf", decay: 0.45, drag: 0.9 });
    S.onEvent("gate");
  }

  // ---------- drawing ----------
  function drawGround(g) {
    const u = S.u, fy = S.floorY;
    for (const o of list) {
      const x = sxOf(o);
      if (x < -120 * u || x > S.W + 120 * u) continue;
      if (o.smashed && o.kind !== "ramp") continue;
      if (o.kind === "block") stoneBlock(g, x, fy - o.y, o, u);
      else if (o.kind === "stalactite") o.state === "down" ? rubble(g, x, fy, o, u) : spike(g, x, fy - o.y, o, u);
      else if (o.kind === "tree") fallingTree(g, x, fy, o, u);
      else if (o.kind === "ramp") ramp(g, x, fy, o, u);
      else if (o.kind === "rock") railRock(g, x, fy, o, u);
    }
  }
  function shadow(g, x, fy, w, height, u) {
    const k = clamp(1 - height / (S.rh * 3), 0.15, 1);
    g.fillStyle = `rgba(0,0,0,${0.4 * k})`; g.beginPath(); g.ellipse(x, fy + 1 * u, w * 0.6 * (1.4 - k * 0.4), 3 * u, 0, 0, TAU); g.fill();
  }
  function stoneBlock(g, x, bottom, o, u) {
    const c = STONE.temple, w = o.w, h = o.h, left = x - w / 2, top = bottom - h;
    shadow(g, x, S.floorY, w, o.y, u);
    const gr = g.createLinearGradient(0, top, 0, bottom);
    gr.addColorStop(0, `rgb(${c.map(v => v * 1.15 | 0)})`); gr.addColorStop(1, `rgb(${c.map(v => v * 0.7 | 0)})`);
    g.fillStyle = gr; g.fillRect(left, top, w, h);
    g.fillStyle = "rgba(255,235,190,0.22)"; g.fillRect(left, top, w, 1.6 * u);
    g.fillStyle = "rgba(0,0,0,0.3)"; g.fillRect(left + w - 2.5 * u, top, 2.5 * u, h);
    // A carved spiral on its face.
    g.strokeStyle = "rgba(30,18,8,0.55)"; g.lineWidth = 1.4 * u; g.beginPath();
    for (let a = 0; a < TAU * 1.8; a += 0.25) { const r = a * 1.1 * u, px = x + Math.cos(a) * r, py = top + h / 2 + Math.sin(a) * r; a ? g.lineTo(px, py) : g.moveTo(px, py); }
    g.stroke();
    g.strokeStyle = "rgba(0,0,0,0.35)"; g.lineWidth = 1 * u; g.strokeRect(left, top, w, h);
  }
  function spike(g, x, bottom, o, u) {
    shadow(g, x, S.floorY, 14 * u, o.y, u);
    const h = 40 * u, w = 13 * u;
    const gr = g.createLinearGradient(x - w, 0, x + w, 0);
    gr.addColorStop(0, "#5a5755"); gr.addColorStop(0.4, "#9a958f"); gr.addColorStop(1, "#4a4644");
    g.fillStyle = gr; g.beginPath(); g.moveTo(x - w, bottom - h); g.quadraticCurveTo(x - w * 0.3, bottom - h * 0.4, x, bottom); g.quadraticCurveTo(x + w * 0.4, bottom - h * 0.45, x + w, bottom - h); g.closePath(); g.fill();
    g.fillStyle = "rgba(180,220,255,0.25)"; g.fillRect(x - w * 0.5, bottom - h, 1.2 * u, h * 0.6);
  }
  function rubble(g, x, fy, o, u) {
    const pts = [[-8, 5, 7], [3, 6, 8], [9, 4, 5], [-1, 11, 6]];
    for (const [dx, h, r] of pts) {
      g.fillStyle = "#77726d"; g.beginPath(); g.ellipse(x + dx * u, fy - h * u * 0.55, r * u, h * u * 0.6, dx * 0.03, 0, TAU); g.fill();
      g.fillStyle = "rgba(200,220,240,0.18)"; g.beginPath(); g.ellipse(x + dx * u - r * u * 0.3, fy - h * u * 0.8, r * u * 0.4, h * u * 0.2, 0, 0, TAU); g.fill();
    }
  }
  function fallingTree(g, x, fy, o, u) {
    const base = fy - 3 * u, L = S.rh * 2.3, a = o.ang;
    if (o.state !== "down") {
      // It falls towards us: the trunk shortens on screen, the crown comes down and closer.
      const tx = x + Math.sin(a) * L * 0.2, ty = base - Math.cos(a) * L, wB = 10 * u, wT = 5 * u;
      g.fillStyle = "#4a3320"; g.beginPath(); g.moveTo(x - wB, base); g.lineTo(tx - wT, ty); g.lineTo(tx + wT, ty); g.lineTo(x + wB, base); g.fill();
      g.strokeStyle = "rgba(20,12,6,0.45)"; g.lineWidth = 1 * u;
      for (let k = 1; k < 5; k++) { const f = k / 5; g.beginPath(); g.moveTo(x - wB + (tx - x) * f, base + (ty - base) * f); g.lineTo(x + wB * 0.6 + (tx - x) * f, base + (ty - base) * f + 2 * u); g.stroke(); }
      crown(g, tx, ty, S.rh * 0.36 * (1 + Math.sin(a) * 0.45), o.seed, u);
      return;
    }
    // Down: the trunk lies across the path; we see its cut end, and the crown sprawls in front.
    crown(g, x + 26 * u, fy + 10 * u, S.rh * 0.45, o.seed, u, 0.55);
    g.fillStyle = "#3b2817"; g.beginPath(); g.ellipse(x - 6 * u, fy - 11 * u, 14 * u, 8 * u, -0.25, 0, TAU); g.fill();       // the trunk going away from us
    g.fillStyle = "#5a3e24"; g.beginPath(); g.arc(x, fy - 9.5 * u, 9.5 * u, 0, TAU); g.fill();                             // bark
    g.fillStyle = "#b8894f"; g.beginPath(); g.arc(x + 1 * u, fy - 9.5 * u, 7.5 * u, 0, TAU); g.fill();                    // the broken end
    g.strokeStyle = "rgba(90,58,28,0.7)"; g.lineWidth = 0.8 * u;
    for (const r of [2, 4, 6]) { g.beginPath(); g.arc(x + 1 * u, fy - 9.5 * u, r * u, 0, TAU); g.stroke(); }
  }
  function crown(g, x, y, r, seed, u, flat = 1) {
    const cols = ["#2f4f19", "#3f6622", "#507a2b", "#26401a"];
    for (let k = 0; k < 9; k++) {
      const a = seed + k * 2.39, d = r * (0.25 + (k % 3) * 0.25);
      g.fillStyle = cols[k % cols.length];
      g.beginPath(); g.ellipse(x + Math.cos(a) * d, y + Math.sin(a) * d * 0.6 * flat, r * 0.45, r * 0.36 * flat, a, 0, TAU); g.fill();
    }
  }
  function ramp(g, x, fy, o, u) {
    const foot = x - o.w * 0.6, lip = x + o.w * 0.4, top = fy - o.h;
    g.fillStyle = "#7a5f3c"; g.beginPath(); g.moveTo(foot - 10 * u, fy); g.quadraticCurveTo(foot + 8 * u, fy - 2 * u, lip, top); g.lineTo(lip + 6 * u, fy); g.closePath(); g.fill();
    g.fillStyle = "rgba(0,0,0,0.25)"; g.beginPath(); g.moveTo(lip, top); g.lineTo(lip + 6 * u, fy); g.lineTo(lip, fy); g.fill();
    // Two planks laid up the slope.
    g.strokeStyle = "#5a4024"; g.lineWidth = 3 * u; g.lineCap = "round";
    g.beginPath(); g.moveTo(foot + 2 * u, fy - 1 * u); g.lineTo(lip, top - 1 * u); g.stroke();
    g.strokeStyle = "rgba(255,230,180,0.25)"; g.lineWidth = 1 * u;
    g.beginPath(); g.moveTo(foot + 2 * u, fy - 2.5 * u); g.lineTo(lip, top - 2.5 * u); g.stroke();
  }
  function railRock(g, x, fy, o, u) {
    g.fillStyle = "#5d5650"; g.beginPath(); g.ellipse(x, fy - 5 * u, 8 * u, 6 * u, 0.2, 0, TAU); g.fill();
    g.fillStyle = "rgba(255,220,170,0.2)"; g.beginPath(); g.ellipse(x - 2.5 * u, fy - 8 * u, 3.5 * u, 1.6 * u, 0, 0, TAU); g.fill();
  }

  function drawSky(g) {
    const u = S.u;
    for (const f of flock) {
      const flap = Math.sin(f.p), s = f.s * u;
      if (f.kind === "birds") {
        g.strokeStyle = "rgba(28,24,20,0.8)"; g.lineWidth = 1.5 * s; g.lineCap = "round";
        g.beginPath(); g.moveTo(f.x - 7 * s, f.y - flap * 4 * s); g.quadraticCurveTo(f.x - 3 * s, f.y - 3 * s, f.x, f.y);
        g.quadraticCurveTo(f.x + 3 * s, f.y - 3 * s, f.x + 7 * s, f.y - flap * 4 * s); g.stroke();
      } else {
        g.fillStyle = "rgba(14,10,8,0.92)";
        g.beginPath(); g.moveTo(f.x, f.y);
        g.lineTo(f.x - 8 * s, f.y - flap * 5 * s); g.lineTo(f.x - 4 * s, f.y + 1 * s); g.lineTo(f.x, f.y + 2 * s);
        g.lineTo(f.x + 4 * s, f.y + 1 * s); g.lineTo(f.x + 8 * s, f.y - flap * 5 * s); g.closePath(); g.fill();
      }
    }
  }

  return { update, drawGround, drawSky, clear, get count() { return list.length; }, get jumps() { return jumps; } };
}
