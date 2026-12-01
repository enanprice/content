/* Unearthed background: a left-to-right panorama from the ancient world to the modern city. */
(function () {
"use strict";
const $ = id => document.getElementById(id);
function rng(seed) { return () => { seed |= 0; seed = seed + 0x6D2B79F5 | 0; let t = Math.imul(seed ^ seed >>> 15, 1 | seed); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
function svgWrap(body) { return `<svg viewBox="0 0 1200 600" preserveAspectRatio="xMidYMax slice" xmlns="http://www.w3.org/2000/svg">${body}</svg>`; }
function hills(color, base, amp, seed, step) {
  const r = rng(seed); let d = `M0 600 L0 ${base}`;
  for (let x = 0; x <= 1200; x += step) d += ` Q${x + step / 2} ${base - amp * (0.4 + r())} ${x + step} ${base - amp * 0.2 * r()}`;
  return `<path d="${d} L1200 600Z" fill="${color}"/>`;
}
function palm(x, h, c) {
  return `<g fill="${c}"><path d="M${x} 600 Q${x + 14} ${600 - h / 2} ${x + 6} ${600 - h} l8 0 Q${x + 24} ${600 - h / 2} ${x + 10} 600Z"/>` +
    [-60, -25, 15, 50].map(a => `<ellipse cx="${x + 10}" cy="${600 - h}" rx="44" ry="10" transform="rotate(${a} ${x + 10} ${600 - h}) translate(30 0)"/>`).join("") + `</g>`;
}
function eraAncient() {
  let s = `<circle cx="880" cy="330" r="120" fill="#ffe2a6" opacity=".55"/><circle cx="880" cy="330" r="80" fill="#fff1c9" opacity=".9"/>`;
  s += hills("#eab074", 520, 60, 3, 300) + hills("#dfa060", 560, 40, 8, 240);
  s += `<polygon points="200,600 400,330 600,600" fill="#d38b4c"/><polygon points="400,330 600,600 400,600" fill="#b46f37"/>`;
  s += `<polygon points="560,600 690,420 820,600" fill="#cd8545"/><polygon points="690,420 820,600 690,600" fill="#ad6833"/>`;
  s += `<polygon points="90,600 160,505 230,600" fill="#c98243"/>`;
  s += `<g fill="#9a5a2f"><rect x="905" y="400" width="26" height="200"/><polygon points="905,400 918,370 931,400"/></g>`;
  s += `<g fill="#c99566"><rect x="990" y="560" width="200" height="12"/><rect x="980" y="572" width="220" height="12"/><rect x="996" y="470" width="188" height="14"/><polygon points="990,470 1090,428 1190,470"/>` +
    [1004, 1040, 1076, 1112, 1148].map(x => `<rect x="${x}" y="484" width="18" height="76"/>`).join("") + `</g>`;
  s += palm(30, 150, "#6b5a2a") + palm(1140, 120, "#6b5a2a");
  return s;
}
function eraMedieval() {
  let s = `<g class="w-drift"><ellipse cx="200" cy="120" rx="70" ry="18" fill="#fff" opacity=".8"/><ellipse cx="880" cy="90" rx="90" ry="20" fill="#fff" opacity=".7"/></g>`;
  s += hills("#9ccc87", 470, 90, 11, 260) + hills("#7fb46a", 530, 60, 14, 200);
  const st = "#a39a90", sh = "#857d74", roof = "#8c3b3b";
  let cren = ""; for (let x = 420; x < 800; x += 24) cren += `<rect x="${x}" y="418" width="14" height="14" fill="${st}"/>`;
  s += `<rect x="420" y="430" width="380" height="170" fill="${st}"/>${cren}`;
  s += `<rect x="560" y="360" width="100" height="240" fill="${sh}"/><polygon points="550,360 610,290 670,360" fill="${roof}"/>`;
  [[380, 380], [790, 380]].forEach(([x, y]) => { s += `<rect x="${x}" y="${y}" width="70" height="${600 - y}" fill="${sh}"/><polygon points="${x - 8},${y} ${x + 35},${y - 70} ${x + 78},${y}" fill="${roof}"/>`; });
  s += `<path d="M585 600 L585 545 Q610 515 635 545 L635 600Z" fill="#3a2c22"/>`;
  [[610, 290], [415, 310], [825, 310]].forEach(([x, y]) => { s += `<rect x="${x - 1}" y="${y - 40}" width="3" height="40" fill="#3a2c22"/><polygon class="w-wave" points="${x + 2},${y - 40} ${x + 34},${y - 32} ${x + 2},${y - 24}" fill="#e6b43c"/>`; });
  [[120, 520], [200, 540], [980, 515], [1080, 535], [1150, 525]].forEach(([x, y]) => { s += `<rect x="${x - 4}" y="${y}" width="8" height="${600 - y}" fill="#5a3d26"/><circle cx="${x}" cy="${y - 10}" r="30" fill="#4f8a3c"/>`; });
  return s;
}
function eraSail() {
  let s = `<g class="w-drift"><ellipse cx="300" cy="140" rx="80" ry="18" fill="#fff" opacity=".75"/></g>`;
  s += `<rect x="0" y="500" width="720" height="100" fill="#3f7ea6"/>`;
  for (let i = 0; i < 9; i++) s += `<rect x="${30 + i * 80}" y="${520 + (i % 3) * 22}" width="34" height="3" fill="#9fd3ee" opacity=".7"/>`;
  s += `<g class="w-bob"><path d="M150 500 L470 500 L440 548 L190 548Z" fill="#6b3f22"/><rect x="150" y="492" width="320" height="10" fill="#8a5730"/>` +
    `<rect x="230" y="330" width="7" height="170" fill="#4a2d18"/><rect x="320" y="300" width="8" height="200" fill="#4a2d18"/><rect x="400" y="350" width="6" height="150" fill="#4a2d18"/>` +
    `<path d="M196 350 Q236 380 276 350 L272 420 Q236 440 200 420Z" fill="#f4ead2"/><path d="M276 318 Q324 352 372 318 L368 404 Q324 428 280 404Z" fill="#fbf3df"/><path d="M370 370 Q404 395 438 370 L434 440 Q404 456 374 440Z" fill="#f4ead2"/>` +
    `<polygon class="w-wave" points="328,300 360,308 328,316" fill="#c8402f"/></g>`;
  const hs = [["#c06a4a", 740, 430, 60], ["#d79d5c", 805, 400, 54], ["#9c5b3c", 864, 440, 58], ["#c9844e", 926, 415, 52]];
  hs.forEach(([c, x, y, w]) => { s += `<rect x="${x}" y="${y}" width="${w}" height="${600 - y}" fill="${c}"/><polygon points="${x},${y} ${x + w / 2},${y - 40} ${x + w},${y}" fill="#5b3a2a"/><rect x="${x + w / 2 - 8}" y="${y + 20}" width="16" height="20" fill="#f6dc8a"/>`; });
  s += `<rect x="990" y="420" width="90" height="180" fill="#b9a68f"/><ellipse cx="1035" cy="420" rx="46" ry="46" fill="#8aa59a"/><rect x="1031" y="350" width="8" height="30" fill="#5b4a3a"/>`;
  s += `<polygon points="1112,600 1128,440 1160,440 1176,600" fill="#e2d3b8"/><g transform="translate(1144 440)"><g class="w-spin">` +
    [0, 90, 180, 270].map(a => `<rect x="-4" y="-80" width="8" height="80" fill="#6b4a2b" transform="rotate(${a})"/><rect x="2" y="-76" width="18" height="60" fill="#f4ead2" transform="rotate(${a})"/>`).join("") + `</g></g>`;
  return s;
}
function eraIndustry() {
  let s = hills("#8f8378", 500, 30, 21, 150);
  const r = rng(5);
  for (let x = 20; x < 1200; x += 90) { const h = 60 + r() * 80; s += `<rect x="${x}" y="${520 - h}" width="70" height="${h + 80}" fill="#7d7068"/>`; }
  const fac = (x, w, h) => {
    let t = `<rect x="${x}" y="${600 - h}" width="${w}" height="${h}" fill="#6b4434"/>`;
    for (let i = 0; i < w; i += 40) t += `<polygon points="${x + i},${600 - h} ${x + i + 40},${600 - h - 26} ${x + i + 40},${600 - h}" fill="#55362a"/>`;
    for (let i = 14; i < w - 14; i += 34) t += `<rect x="${x + i}" y="${600 - h + 26}" width="16" height="22" fill="#f4c96a" opacity=".85"/>`;
    return t;
  };
  s += fac(60, 240, 120) + fac(520, 200, 100);
  [[110, 300], [250, 270], [580, 320], [680, 290]].forEach(([x, y], i) => {
    s += `<rect x="${x}" y="${y}" width="22" height="${600 - y}" fill="#4f3329"/><rect x="${x - 3}" y="${y}" width="28" height="8" fill="#3b261e"/>`;
    for (let k = 0; k < 3; k++) s += `<circle class="w-puff" style="animation-delay:${-(k * 1.5 + i * .7)}s" cx="${x + 11}" cy="${y - 10}" r="16" fill="#d8d0c8" opacity=".7"/>`;
  });
  s += `<g fill="none" stroke="#3f3f48" stroke-width="7"><path d="M940 600 L1000 330 L1040 330 L1100 600"/><path d="M960 520 L1080 520 M975 440 L1065 440 M988 380 L1052 380"/><path d="M952 560 Q1020 470 1088 560"/></g><rect x="1012" y="250" width="16" height="80" fill="#3f3f48"/>`;
  s += `<rect x="0" y="588" width="1200" height="4" fill="#2e2a28"/>`;
  s += `<g class="w-train"><rect x="0" y="548" width="90" height="40" fill="#2f2f36"/><rect x="60" y="520" width="34" height="68" fill="#2f2f36"/><rect x="14" y="526" width="16" height="22" fill="#2f2f36"/><circle cx="22" cy="514" r="12" fill="#ddd" opacity=".7"/>` +
    `<rect x="-130" y="552" width="120" height="34" fill="#7b2e2e"/><rect x="-260" y="552" width="120" height="34" fill="#7b2e2e"/>` +
    [15, 45, 75, -115, -40, -245, -170].map(x => `<circle cx="${x}" cy="590" r="9" fill="#151518"/>`).join("") + `</g>`;
  return s;
}
function eraModern() {
  const r = rng(42);
  let s = "";
  for (let i = 0; i < 70; i++) s += `<rect class="${i % 4 === 0 ? "w-twinkle" : ""}" style="animation-delay:${-r() * 3}s" x="${r() * 1200}" y="${r() * 330}" width="3" height="3" fill="#fff" opacity=".8"/>`;
  s += `<circle cx="1040" cy="120" r="46" fill="#f3efd6"/><circle cx="1058" cy="108" r="46" fill="#232647" opacity=".25"/>`;
  s += `<g class="w-plane"><rect x="0" y="180" width="46" height="6" fill="#9aa0c0"/><rect x="18" y="172" width="8" height="22" fill="#9aa0c0"/><circle class="w-blink" cx="2" cy="183" r="3" fill="#ff5a5a"/></g>`;
  let x = 240;
  while (x < 1200) {
    const w = 50 + r() * 70, h = 160 + r() * 300, top = 600 - h, c = r() > .5 ? "#2b3058" : "#232848";
    s += `<rect x="${x}" y="${top}" width="${w}" height="${h}" fill="${c}"/>`;
    for (let wy = top + 12; wy < 590; wy += 18) for (let wx = x + 8; wx < x + w - 10; wx += 14) if (r() > .55) s += `<rect x="${wx}" y="${wy}" width="7" height="9" fill="#ffd97a" opacity="${.5 + r() * .5}"/>`;
    if (r() > .6) s += `<rect x="${x + w / 2 - 2}" y="${top - 40}" width="4" height="40" fill="${c}"/><circle class="w-blink" style="animation-delay:${-r()}s" cx="${x + w / 2}" cy="${top - 42}" r="4" fill="#ff5a5a"/>`;
    x += w + 6 + r() * 20;
  }
  s += `<g><rect x="60" y="360" width="16" height="240" fill="#55597a"/>` + [400, 450, 500, 550].map(y => `<rect x="60" y="${y}" width="70" height="5" fill="#55597a"/>`).join("") +
    `<path d="M140 600 L140 380 Q155 330 170 380 L170 600Z" fill="#eef0f6"/><rect x="140" y="430" width="30" height="10" fill="#c8402f"/><polygon points="140,560 122,600 140,600" fill="#c8402f"/><polygon points="170,560 188,600 170,600" fill="#c8402f"/></g>`;
  return s;
}
function buildWorld() {
  const strip = $("strip");
  [eraAncient, eraMedieval, eraSail, eraIndustry, eraModern].forEach(f => {
    const d = document.createElement("div");
    d.className = "era";
    d.innerHTML = svgWrap(f());
    strip.appendChild(d);
  });
}
function panTo(p, instant) {
  const strip = $("strip");
  if (instant) { strip.style.transition = "none"; requestAnimationFrame(() => { strip.style.transition = ""; }); }
  strip.style.transform = `translateX(${-p * 100}vw)`;
}
const yearPan = y => 2 + Math.max(0, Math.min(1, (y - 1600) / 370)) * 2;
window.UnearthedWorld = { build: buildWorld, panTo, yearPan, rng };
})();
