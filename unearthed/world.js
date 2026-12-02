/* Unearthed background: the museum's great hall, one gallery per century, 1600s to today, left to right. */
(function () {
"use strict";
const $ = id => document.getElementById(id);

function rng(seed) { return () => { seed |= 0; seed = seed + 0x6D2B79F5 | 0; let t = Math.imul(seed ^ seed >>> 15, 1 | seed); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
const svg = body => `<svg viewBox="0 0 1200 600" preserveAspectRatio="xMidYMax slice" xmlns="http://www.w3.org/2000/svg">${body}</svg>`;

// Shared furniture: lamps, picture frames, plinths, cases, ropes, the gallery sign.
const lamp = x => `<rect x="${x - 1}" y="0" width="2" height="60" fill="#1b1410"/><path d="M${x - 26} 78 L${x - 14} 58 L${x + 14} 58 L${x + 26} 78Z" fill="#2a211a"/>` +
  `<path d="M${x - 24} 78 L${x - 120} 600 L${x + 120} 600 L${x + 24} 78Z" fill="#fff6d8" opacity=".07"/>`;
function frame(x, y, w, h, inner) {
  return `<rect x="${x - 10}" y="${y - 10}" width="${w + 20}" height="${h + 20}" fill="#b8892c"/><rect x="${x - 5}" y="${y - 5}" width="${w + 10}" height="${h + 10}" fill="#e0b84f"/>` +
    `<rect x="${x}" y="${y}" width="${w}" height="${h}" fill="#2b2420"/>` + inner + `<rect x="${x + w / 2 - 22}" y="${y + h + 16}" width="44" height="10" fill="#e8dcc0"/>`;
}
// A painted face, simple enough to read at a glance from across the hall.
function portrait(x, y, w, h, c) {
  const cx = x + w / 2;
  return frame(x, y, w, h, `<rect x="${x}" y="${y}" width="${w}" height="${h}" fill="${c.bg}"/>` +
    `<ellipse cx="${cx}" cy="${y + h * .95}" rx="${w * .42}" ry="${h * .3}" fill="${c.coat}"/>` +
    `<ellipse cx="${cx}" cy="${y + h * .42}" rx="${w * .2}" ry="${h * .19}" fill="${c.skin}"/>` +
    (c.hair ? `<path d="M${cx - w * .24} ${y + h * .42} Q${cx} ${y + h * .05} ${cx + w * .24} ${y + h * .42} L${cx + w * .27} ${y + h * .62} L${cx + w * .2} ${y + h * .4} Q${cx} ${y + h * .22} ${cx - w * .2} ${y + h * .4} L${cx - w * .27} ${y + h * .62}Z" fill="${c.hair}"/>` : "") +
    (c.collar ? `<ellipse cx="${cx}" cy="${y + h * .66}" rx="${w * .2}" ry="${h * .06}" fill="${c.collar}"/>` : ""));
}
function landscape(x, y, w, h, sky, land, extra) {
  return frame(x, y, w, h, `<rect x="${x}" y="${y}" width="${w}" height="${h}" fill="${sky}"/><path d="M${x} ${y + h * .65} Q${x + w * .3} ${y + h * .45} ${x + w * .55} ${y + h * .62} T${x + w} ${y + h * .58} L${x + w} ${y + h} L${x} ${y + h}Z" fill="${land}"/>` + (extra || ""));
}
const plinth = (x, w, h, top) => `<rect x="${x}" y="${600 - h}" width="${w}" height="${h}" fill="#ece6d8"/><rect x="${x - 6}" y="${600 - h - 8}" width="${w + 12}" height="10" fill="#f6f2e8"/><rect x="${x}" y="${600 - h + 10}" width="${w}" height="4" fill="#d6cfbf"/>` + (top || "");
function caseBox(x, w, h, inner) {
  const top = 600 - 120 - h;
  return `<rect x="${x}" y="${600 - 120}" width="${w}" height="120" fill="#3b2b20"/><rect x="${x}" y="${top}" width="${w}" height="${h}" fill="#bfe3ee" opacity=".25"/>` +
    `<rect x="${x}" y="${top}" width="${w}" height="${h}" fill="none" stroke="#d9e8ee" stroke-width="3" opacity=".7"/>` + inner + `<path d="M${x + 10} ${top + 10} L${x + 30} ${top + 10} L${x + 10} ${top + 40}Z" fill="#fff" opacity=".35"/>`;
}
const rope = (x1, x2) => `<rect x="${x1}" y="540" width="6" height="60" fill="#c9a23a"/><rect x="${x2}" y="540" width="6" height="60" fill="#c9a23a"/><circle cx="${x1 + 3}" cy="538" r="6" fill="#e0b84f"/><circle cx="${x2 + 3}" cy="538" r="6" fill="#e0b84f"/>` +
  `<path d="M${x1 + 3} 546 Q${(x1 + x2) / 2 + 3} 580 ${x2 + 3} 546" stroke="#8e1f2a" stroke-width="7" fill="none"/>`;
function sign(text, sub) {
  return `<rect x="430" y="96" width="340" height="86" rx="6" fill="#1d1712"/><rect x="438" y="104" width="324" height="70" rx="4" fill="none" stroke="#c9a23a" stroke-width="2"/>` +
    `<text x="600" y="146" text-anchor="middle" font-family="Alfa Slab One, Georgia, serif" font-size="34" fill="#e8cf86" letter-spacing="2">${text}</text>` +
    `<text x="600" y="166" text-anchor="middle" font-family="Archivo, Arial, sans-serif" font-size="13" fill="#bfae86" letter-spacing="3">${sub}</text>`;
}
function wall(color, dark) {
  return `<rect x="0" y="0" width="1200" height="600" fill="${color}"/><rect x="0" y="470" width="1200" height="130" fill="${dark}"/><rect x="0" y="466" width="1200" height="8" fill="#c9a23a" opacity=".7"/>` +
    `<rect x="0" y="20" width="1200" height="10" fill="${dark}"/>`;
}

function g1600() {
  let s = wall("#6e2b2b", "#4c1d1d") + lamp(220) + lamp(980) + sign("THE 1600s", "GALLERY OF THE GOLDEN AGE");
  s += portrait(140, 230, 150, 190, { bg: "#2c2420", coat: "#1a1512", skin: "#e0b48c", hair: "#5a3a22", collar: "#f3efe6" });
  s += landscape(850, 250, 230, 150, "#c9b98a", "#55603a", `<path d="M950 340 l12 -40 l12 40z" fill="#6b4a2a"/>`);
  // a suit of armour
  s += `<g transform="translate(560 380)"><rect x="-22" y="0" width="44" height="70" fill="#9aa3ad"/><rect x="-14" y="-40" width="28" height="36" rx="10" fill="#b8c0c8"/><rect x="-10" y="-26" width="20" height="4" fill="#3a3f45"/>` +
    `<rect x="-34" y="4" width="12" height="58" fill="#8c949e"/><rect x="22" y="4" width="12" height="58" fill="#8c949e"/><rect x="-18" y="70" width="14" height="80" fill="#8c949e"/><rect x="4" y="70" width="14" height="80" fill="#8c949e"/><rect x="40" y="-60" width="4" height="210" fill="#5a4030"/><path d="M36 -60 l6 -26 l6 26z" fill="#b8c0c8"/></g>`;
  s += plinth(360, 80, 110, `<circle cx="400" cy="440" r="34" fill="#c9b07a"/><path d="M370 440 Q400 410 430 440 Q400 470 370 440" fill="none" stroke="#7a5a2a" stroke-width="3"/><rect x="396" y="472" width="8" height="14" fill="#7a5a2a"/>`);
  s += rope(700, 820);
  return s;
}
function g1700() {
  let s = wall("#2f5a52", "#1f3f39") + lamp(260) + lamp(940) + sign("THE 1700s", "GALLERY OF ENLIGHTENMENT");
  s += portrait(110, 230, 140, 180, { bg: "#3a3a2e", coat: "#2a3a6a", skin: "#ecc29e", hair: "#efeae0", collar: "#f6f2ea" });
  s += portrait(300, 260, 110, 140, { bg: "#4a3428", coat: "#7a2a2a", skin: "#e8bc96", hair: "#d9d4c8" });
  s += caseBox(800, 220, 150, `<path d="M830 440 L990 440 L970 470 L850 470Z" fill="#6b4226"/><rect x="905" y="360" width="5" height="80" fill="#4a2d18"/><path d="M870 380 Q908 400 946 380 L944 430 Q908 444 872 430Z" fill="#f4ead2"/>`);
  s += plinth(560, 80, 120, `<path d="M570 470 L600 420 L630 470Z" fill="#2a2420"/><ellipse cx="600" cy="420" rx="34" ry="10" fill="#2a2420"/><rect x="590" y="396" width="20" height="24" fill="#ecc29e"/>`);
  s += rope(640, 760);
  return s;
}
function g1800() {
  let s = wall("#2b3a5a", "#1b2640") + lamp(240) + lamp(960) + sign("THE 1800s", "GALLERY OF INDUSTRY");
  s += landscape(110, 230, 240, 160, "#d6c19a", "#5d6b4a", `<rect x="200" y="320" width="12" height="40" fill="#4a3a30"/><circle cx="206" cy="306" r="14" fill="#9a9a9a" opacity=".6"/>`);
  s += portrait(860, 220, 140, 180, { bg: "#2a2622", coat: "#1c1c22", skin: "#e2b894", hair: "#3a2a22", collar: "#f3efe6" });
  // a model steam locomotive on a long plinth
  s += plinth(420, 300, 90, `<g transform="translate(440 455)"><rect x="0" y="-10" width="150" height="40" fill="#2a2a30"/><rect x="110" y="-44" width="44" height="74" fill="#2a2a30"/><rect x="20" y="-36" width="18" height="26" fill="#2a2a30"/><rect x="-6" y="24" width="170" height="6" fill="#8e1f2a"/>` +
    `<circle cx="30" cy="38" r="12" fill="#151518"/><circle cx="70" cy="38" r="12" fill="#151518"/><circle cx="130" cy="38" r="16" fill="#151518"/><circle cx="196" cy="34" r="10" fill="#151518"/><rect x="160" y="0" width="70" height="30" fill="#7b2e2e"/></g>`);
  s += plinth(1060, 70, 100, `<rect x="1072" y="446" width="46" height="40" fill="#151515"/><rect x="1064" y="482" width="62" height="8" fill="#151515"/>`);
  return s;
}
function g1900() {
  let s = wall("#5a5048", "#3c352f") + lamp(250) + lamp(950) + sign("THE 1900s", "GALLERY OF THE MODERN AGE");
  s += frame(120, 230, 160, 200, `<rect x="120" y="230" width="160" height="200" fill="#e9e2cf"/><rect x="140" y="250" width="60" height="90" fill="#c83a2a"/><rect x="210" y="300" width="50" height="110" fill="#2a4fa0"/><rect x="140" y="360" width="60" height="50" fill="#e8c22a"/>`);
  s += caseBox(380, 160, 130, `<rect x="410" y="400" width="100" height="70" rx="10" fill="#7a4a2a"/><circle cx="440" cy="432" r="16" fill="#3a2a20"/><rect x="465" y="415" width="34" height="6" fill="#d9c08a"/><rect x="465" y="430" width="34" height="6" fill="#d9c08a"/>`);
  // a model rocket
  s += plinth(800, 90, 80, `<path d="M845 300 Q870 340 868 420 L822 420 Q820 340 845 300Z" fill="#f2f2f2"/><rect x="822" y="380" width="46" height="10" fill="#c8402f"/><path d="M822 420 L804 470 L822 460Z" fill="#c8402f"/><path d="M868 420 L886 470 L868 460Z" fill="#c8402f"/><rect x="826" y="420" width="38" height="50" fill="#dcdcdc"/>`);
  s += portrait(980, 230, 130, 170, { bg: "#d0c7b4", coat: "#2a2a2a", skin: "#e0b894", hair: "#1e1a18" });
  s += rope(600, 720);
  return s;
}
function g2000() {
  let s = wall("#d9d5cc", "#b7b1a4") + lamp(260) + lamp(940) + sign("THE 2000s", "GALLERY OF NOW");
  s += frame(130, 240, 220, 150, `<rect x="130" y="240" width="220" height="150" fill="#f4f1ea"/><circle cx="200" cy="315" r="40" fill="#2a6fd6"/><rect x="250" y="270" width="70" height="90" fill="#f2c230"/><rect x="160" y="350" width="160" height="10" fill="#1e1e1e"/>`);
  s += caseBox(440, 120, 120, `<rect x="482" y="390" width="36" height="66" rx="6" fill="#151515"/><rect x="486" y="396" width="28" height="52" rx="3" fill="#4fa6e8"/>`);
  s += plinth(640, 110, 70, `<rect x="650" y="430" width="90" height="56" fill="#222"/><rect x="656" y="436" width="78" height="42" fill="#6fd0a0"/><rect x="684" y="486" width="22" height="10" fill="#222"/>`);
  s += portrait(900, 230, 150, 190, { bg: "#ffcf4a", coat: "#1f1f1f", skin: "#c98f62", hair: "#1a1a1a" });
  return s;
}

function buildWorld() {
  const strip = $("strip");
  [g1600, g1700, g1800, g1900, g2000].forEach(f => {
    const d = document.createElement("div");
    d.className = "era";
    d.innerHTML = svg(f());
    strip.appendChild(d);
  });
}
function panTo(p, instant) {
  const strip = $("strip");
  if (instant) { strip.style.transition = "none"; requestAnimationFrame(() => { strip.style.transition = ""; }); }
  strip.style.transform = `translateX(${-p * 100}vw)`;
}
// Each century has its own gallery: the 1600s on the far left, the 2000s on the far right.
const yearPan = y => Math.max(0, Math.min(4, Math.floor((y - 1600) / 100) + ((y % 100) / 100) * .2));
window.UnearthedWorld = { build: buildWorld, panTo, yearPan, rng };
})();
