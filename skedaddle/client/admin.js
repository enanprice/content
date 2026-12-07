// The owner's stats page. The key is sent as a header and kept in this browser only if they log in.
const $ = id => document.getElementById(id);
const STORE = "skedaddle-admin-key";
const remembered = () => { try { return localStorage.getItem(STORE); } catch { return null; } };
const remember = k => { try { k ? localStorage.setItem(STORE, k) : localStorage.removeItem(STORE); } catch { /* private mode: fine */ } };

const mins = ms => ms == null ? "–" : ms < 60_000 ? `${Math.round(ms / 1000)}s` : ms < 3_600_000 ? `${Math.round(ms / 60_000)} min` : `${(ms / 3_600_000).toFixed(1)} h`;
const pct = (a, b) => (b ? `${Math.round((a / b) * 100)}%` : "–");
const day = d => new Date(d + "T12:00:00Z").toLocaleDateString("en-GB", { weekday: "short", day: "numeric", month: "short", timeZone: "UTC" });
const esc = s => String(s ?? "").replace(/[&<>"]/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));

async function load(key) {
  const res = await fetch("api/admin/stats?days=30", { headers: { "x-admin-key": key }, cache: "no-store" });
  if (res.status === 401) throw new Error("That key isn't right.");
  if (res.status === 429) throw new Error("Too many wrong keys. Wait a minute.");
  if (!res.ok) throw new Error(`The server said ${res.status}.`);
  return res.json();
}

function tiles(el, items) {
  el.innerHTML = items.map(([v, label]) => `<div class="tile"><b>${esc(v)}</b><small>${esc(label)}</small></div>`).join("");
}

/** Grouped bars: visitors behind, players in front. Oldest day on the left. */
function daysChart(svg, daily) {
  const rows = daily.slice().reverse(), W = 900, H = 200, pad = 24, n = rows.length;
  const max = Math.max(1, ...rows.map(r => r.visitors));
  const bw = (W - pad) / n;
  let out = "";
  for (let i = 0; i <= 4; i++) {
    const y = H - pad - ((H - pad * 1.5) * i) / 4, v = Math.round((max * i) / 4);
    out += `<line x1="${pad}" x2="${W}" y1="${y}" y2="${y}" stroke="#37322d" stroke-width="1"/><text x="${pad - 6}" y="${y + 4}" fill="#c4b69c" font-size="11" text-anchor="end">${v}</text>`;
  }
  rows.forEach((r, i) => {
    const x = pad + i * bw + 2, h = v => ((H - pad * 1.5) * v) / max;
    out += `<rect x="${x}" y="${H - pad - h(r.visitors)}" width="${bw - 4}" height="${h(r.visitors)}" rx="2" fill="#6b5a45"><title>${day(r.date)}: ${r.visitors} visitors</title></rect>`;
    out += `<rect x="${x + (bw - 4) * 0.2}" y="${H - pad - h(r.players)}" width="${(bw - 4) * 0.6}" height="${h(r.players)}" rx="2" fill="#c9823a"><title>${day(r.date)}: ${r.players} played</title></rect>`;
    if (i % 5 === 0 || i === n - 1) out += `<text x="${x + bw / 2}" y="${H - 6}" fill="#c4b69c" font-size="11" text-anchor="middle">${day(r.date).split(" ").slice(1).join(" ")}</text>`;
  });
  svg.setAttribute("viewBox", `0 0 ${W} ${H}`);
  svg.innerHTML = out;
}

function hoursChart(svg, hourly) {
  const W = 900, H = 140, pad = 20, max = Math.max(1, ...hourly), bw = (W - pad) / 24;
  let out = "";
  hourly.forEach((v, h) => {
    const bh = ((H - pad * 2) * v) / max, x = pad + h * bw + 2;
    out += `<rect x="${x}" y="${H - pad - bh}" width="${bw - 4}" height="${bh}" rx="2" fill="#c9823a"><title>${String(h).padStart(2, "0")}:00: ${v} runs</title></rect>`;
    if (h % 3 === 0) out += `<text x="${x + bw / 2}" y="${H - 4}" fill="#c4b69c" font-size="11" text-anchor="middle">${String(h).padStart(2, "0")}</text>`;
  });
  svg.setAttribute("viewBox", `0 0 ${W} ${H}`);
  svg.innerHTML = out;
}

function render(s) {
  const t = s.daily[0];
  tiles($("tiles"), [
    [t.visitors, `visitors (${t.newVisitors} new)`],
    [t.players, `played (${pct(t.players, t.visitors)} of visitors)`],
    [t.medianScore ?? "–", "median chambers"],
    [t.escaped, `escaped (${pct(t.escaped, t.finished)})`],
    [mins(t.medianPlayMs), "median time in a run"],
    [mins(t.medianSiteMs), "median time on site"],
    [mins(t.totalPlayMs), "total time playing"]
  ]);
  daysChart($("days-chart"), s.daily);
  $("days").innerHTML = `<thead><tr><th>Day</th><th>Visitors</th><th>New</th><th>Played</th><th>Escaped</th><th>Avg chambers</th><th>Median run</th><th>Median on site</th><th>Total playing</th></tr></thead><tbody>` +
    s.daily.map(r => `<tr><td>${day(r.date)}</td><td>${r.visitors}</td><td>${r.newVisitors}</td><td>${r.players}</td><td>${r.escaped}</td><td>${r.averageScore ?? "–"}</td><td>${mins(r.medianPlayMs)}</td><td>${mins(r.medianSiteMs)}</td><td>${mins(r.totalPlayMs)}</td></tr>`).join("") + "</tbody>";
  hoursChart($("hours-chart"), t.hourly);
  const f = s.funnel || [];
  $("funnel").innerHTML = `<thead><tr><th>#</th><th style="text-align:left">Question</th><th>Reached</th><th>Solved</th><th>Time</th><th>Wrong guesses</th></tr></thead><tbody>` +
    (f.length ? f.map(r => `<tr><td>${r.round}</td><td class="q">${esc(r.question)}</td><td>${r.reached}</td><td><span class="bar" style="width:${r.reached ? Math.round((r.solved / r.reached) * 60) : 0}px"></span>${pct(r.solved, r.reached)}</td><td>${r.medianMs == null ? "–" : (r.medianMs / 1000).toFixed(1) + "s"}</td><td>${r.medianMisses ?? "–"}</td></tr>`).join("")
      : `<tr><td colspan="6">No questions today.</td></tr>`) + "</tbody>";
  tiles($("totals"), [
    [s.totals.visitors, "people who've visited"],
    [s.totals.players, "people who've played"],
    [s.totals.returningPlayers, "played on more than one day"],
    [s.totals.runs, "runs"],
    [mins(s.totals.totalPlayMs), "total time playing"]
  ]);
}

async function open(key) {
  $("msg").textContent = "";
  try {
    render(await load(key));
    remember(key);
    $("login-box").hidden = true; $("dash").hidden = false; $("forget").hidden = false;
  } catch (e) {
    $("msg").textContent = e.message;
    $("login-box").hidden = false; $("dash").hidden = true;
  }
}

$("login").addEventListener("submit", e => { e.preventDefault(); open($("key").value.trim()); });
$("forget").addEventListener("click", () => { remember(null); location.reload(); });
const saved = remembered();
if (saved) open(saved);
