// The owner's stats panel, opened from "Player stats (owner)" in the game. Behind the answers-page
// password: the browser stretches it (PBKDF2) and the game server checks it, as on the answers page,
// and unlocking either one unlocks both for this browser session.
import { serverBase } from "./api.js";

const SERVER_SALT = "a55568ab7b73ef1755b215fb9b9150cb";   // must match the worker's ANSWERS_SALT
const ITERATIONS = 310000;
const UNLOCKED = "skedaddle-answers-unlocked";
const $ = id => document.getElementById(id);
const esc = s => String(s ?? "").replace(/[&<>"]/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
const hex = buf => [...new Uint8Array(buf)].map(b => b.toString(16).padStart(2, "0")).join("");
const bytes = h => new Uint8Array(h.match(/../g).map(x => parseInt(x, 16)));
const dayName = d => new Date(d + "T12:00:00Z").toLocaleDateString("en-GB", { weekday: "short", day: "numeric", month: "short", timeZone: "UTC" });

async function stretch(password) {
  const key = await crypto.subtle.importKey("raw", new TextEncoder().encode(password), "PBKDF2", false, ["deriveBits"]);
  return hex(await crypto.subtle.deriveBits({ name: "PBKDF2", hash: "SHA-256", salt: bytes(SERVER_SALT), iterations: ITERATIONS }, key, 256));
}
const recall = () => { try { return sessionStorage.getItem(UNLOCKED); } catch { return null; } };
const remember = v => { try { sessionStorage.setItem(UNLOCKED, v); } catch { /* ask again next time */ } };

async function fetchStats(base, key) {
  let res;
  try {
    res = await fetch(base + "api/owner/stats", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ key }) });
  } catch { return { error: "Can't reach the game server. Try again in a moment." }; }
  if (res.status === 401) return { error: "That password isn't right." };
  if (res.status === 429) return { error: "Too many wrong tries. Wait a minute and try again." };
  if (res.status === 404) return { error: "The game server is older than this page. Deploy the latest worker." };
  const j = await res.json().catch(() => null);
  return j && j.days ? { stats: j } : { error: "The server didn't send the stats. Try again." };
}

function render(s) {
  const today = s.days[s.days.length - 1];
  const max = Math.max(1, ...s.days.map(d => d.players));
  const rows = [...s.days].reverse().filter(d => d.players || d.date === s.today);
  const reached1 = Math.max(1, s.rounds[0].reached);
  $("owner-body").innerHTML = `
    <div class="owner-big">
      <div><strong>${today.players}</strong><small>played today</small></div>
      <div><strong>${s.playingNow}</strong><small>playing now</small></div>
      <div><strong>${s.lastSevenDays}</strong><small>last 7 days</small></div>
    </div>
    <h3>Players per day</h3>
    <div class="owner-days" role="img" aria-label="Players per day over the last 14 days. Today ${today.players}.">
      ${s.days.map(d => `<i class="${d.date === s.today ? "today" : ""}" style="height:${d.players ? Math.max(3, (d.players / max) * 100) : 0}%" title="${dayName(d.date)}: ${d.players}">${d.players ? `<b>${d.players}</b>` : ""}</i>`).join("")}
    </div>
    <div class="owner-days-axis"><span>${dayName(s.days[0].date)}</span><span>Today</span></div>
    <h3>By day</h3>
    <div style="overflow-x:auto"><table class="owner-table">
      <thead><tr><th>Day</th><th>Played</th><th>Finished</th><th>Escaped</th><th>Avg score</th></tr></thead>
      <tbody>${rows.map(d => `<tr><td>${d.date === s.today ? "Today" : dayName(d.date)}</td><td>${d.players}</td><td>${d.finished}</td><td>${d.escaped}</td><td>${d.averageScore ?? "–"}</td></tr>`).join("")}</tbody>
    </table></div>
    <h3>Today, round by round</h3>
    ${today.players ? `<ol class="owner-rounds">${s.rounds.map(r => `<li>
      <span>${r.round}</span><span class="bar"><span style="width:${(r.passed / reached1) * 100}%"></span></span><span>${r.passed}/${r.reached}</span>
      <span class="q" title="${esc(r.question)}">${esc(r.question)}</span></li>`).join("")}</ol>
      <p class="owner-note">Green: how many of today's players got through each round. ${s.allTime} runs played in total.</p>`
    : `<p class="owner-note">Nobody has played today yet.</p>`}`;
  $("owner-lock").hidden = true;
  $("owner-body").hidden = false;
}

export function setupOwner(mode) {
  const dialog = $("owner"), base = serverBase();
  if (!dialog || !dialog.showModal) return;
  for (const b of document.querySelectorAll(".owner-link")) {
    b.hidden = false;
    b.addEventListener("click", open);
  }
  $("owner-close").addEventListener("click", () => dialog.close());
  dialog.addEventListener("click", e => { if (e.target === dialog) dialog.close(); });

  async function open() {
    $("owner-err").textContent = "";
    dialog.showModal();
    if (mode === "demo" || !base) {
      $("owner-lock").hidden = true;
      $("owner-body").hidden = false;
      $("owner-body").innerHTML = `<p>Player numbers need the game server. Right now the game runs entirely in each player's browser, so nothing comes back to count.</p>
        <p class="owner-note">Once the Cloudflare server is set up, this panel shows how many people play each day, how many finish, and which rounds catch them out.</p>`;
      return;
    }
    const saved = recall();
    if (saved) {
      $("owner-body").hidden = false; $("owner-lock").hidden = true;
      $("owner-body").innerHTML = `<p class="owner-note">Loading…</p>`;
      const out = await fetchStats(base, saved);
      if (out.stats) return render(out.stats);
    }
    $("owner-body").hidden = true; $("owner-lock").hidden = false;
    $("owner-pw").focus();
  }

  $("owner-lock").addEventListener("submit", async e => {
    e.preventDefault();
    $("owner-err").textContent = "";
    $("owner-go").disabled = true;
    try {
      const key = await stretch($("owner-pw").value);
      const out = await fetchStats(base, key);
      if (out.stats) { remember(key); $("owner-pw").value = ""; render(out.stats); }
      else { $("owner-err").textContent = out.error; $("owner-pw").select(); }
    } catch {
      $("owner-err").textContent = "This browser can't check the password here (it needs https).";
    } finally { $("owner-go").disabled = false; }
  });
}
