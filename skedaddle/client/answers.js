// The host's answers page: every question for a day with every accepted answer, behind a password.
// With a game server (the page names one in a skedaddle-api meta tag), the browser stretches the
// password and the server checks it, so the answers never reach a browser without it. In the demo
// build it's only a curtain: the demo ships the answers to every browser so it can judge them.
// Either way only slow hashes of the password are stored, never the password itself.
import { londonDate } from "../shared/date.js";

const PASSWORD = {   // PBKDF2-SHA256
  salt: "3935144529d8ef7988ec0afc0f628bd4",
  iterations: 310000,
  hash: "407f2fedf88e53a55842662341130b853279b636323f8c2de4644e9b676a29f1"
};
// The server's check uses its own salt, so the demo hash above can't be replayed to it.
const SERVER_SALT = "a55568ab7b73ef1755b215fb9b9150cb";
const UNLOCKED = "skedaddle-answers-unlocked";
const meta = document.querySelector('meta[name="skedaddle-api"]');
const BASE = meta && meta.content ? meta.content.replace(/\/?$/, "/") : "";

const $ = id => document.getElementById(id);
const esc = s => String(s ?? "").replace(/[&<>"]/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
const hex = buf => [...new Uint8Array(buf)].map(b => b.toString(16).padStart(2, "0")).join("");
const bytes = h => new Uint8Array(h.match(/../g).map(x => parseInt(x, 16)));
const niceDate = d => new Date(d + "T12:00:00Z").toLocaleDateString("en-GB", { weekday: "long", day: "numeric", month: "long", year: "numeric", timeZone: "UTC" });

async function stretch(password, salt) {
  const key = await crypto.subtle.importKey("raw", new TextEncoder().encode(password), "PBKDF2", false, ["deriveBits"]);
  return hex(await crypto.subtle.deriveBits({ name: "PBKDF2", hash: "SHA-256", salt: bytes(salt), iterations: PASSWORD.iterations }, key, 256));
}
/** Ask the server for the answers with a stretched password: the days, or why not. */
async function fetchDays(key) {
  let res;
  try {
    res = await fetch(BASE + "api/answers", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ key }) });
  } catch { return { error: "Can't reach the game server. Try again in a moment." }; }
  if (res.status === 401) return { error: "That password isn't right." };
  if (res.status === 429) return { error: "Too many wrong tries. Wait a minute and try again." };
  const j = await res.json().catch(() => null);
  return j && j.days ? { days: j.days } : { error: "The server didn't send the answers. Try again." };
}
const recall = () => { try { return sessionStorage.getItem(UNLOCKED); } catch { return null; } };
const remember = v => { try { sessionStorage.setItem(UNLOCKED, v); } catch { /* private mode: ask again next time */ } };

let DAYS = {}, dates = [], date = londonDate(Date.now());

function render() {
  const qs = DAYS[date] || [];
  $("day-title").textContent = niceDate(date) + (date === londonDate(Date.now()) ? " (today)" : "");
  const i = dates.indexOf(date);
  $("prev").disabled = i <= 0 && !(i === -1 && dates.length && dates[0] < date);
  $("next").disabled = i === -1 ? !(dates.length && dates[dates.length - 1] > date) : i >= dates.length - 1;
  $("qs").innerHTML = qs.length ? qs.map(q => {
    const answers = q.answers.map(a => [a].flat());
    return `<li class="q">
      <p class="meta">Stage ${q.round} · ${esc(q.difficulty)} · ${esc(q.category)}</p>
      <p class="prompt">${esc(q.question)} <span class="count">· ${answers.length} answer${answers.length === 1 ? "" : "s"}</span></p>
      <ul class="list">${answers.map(([main, ...alt]) => `<li>${esc(main)}${alt.length ? ` <small>(${alt.map(esc).join(", ")})</small>` : ""}</li>`).join("")}</ul>
      ${q.explanation ? `<p class="why">${esc(q.explanation)}</p>` : ""}
    </li>`;
  }).join("") : `<li class="note">No questions are written for this day. The game will build a stand-in from earlier days.</li>`;
}

function step(dir) {
  const i = dates.indexOf(date);
  if (i !== -1) date = dates[i + dir];
  else date = dir > 0 ? dates.find(d => d > date) : [...dates].reverse().find(d => d < date);
  render();
  window.scrollTo(0, 0);
}

async function open(days) {
  if (days) DAYS = days;
  else {
    try { ({ DAYS } = await import("./demo-data.js")); }
    catch { $("err").textContent = "The answers are only in the demo build of the game."; return; }
  }
  dates = Object.keys(DAYS).sort();
  $("lock").hidden = true;
  $("day").hidden = false;
  render();
}

$("alt").addEventListener("change", e => document.body.classList.toggle("show-alt", e.target.checked));
$("prev").addEventListener("click", () => step(-1));
$("next").addEventListener("click", () => step(1));
$("today").addEventListener("click", () => { date = londonDate(Date.now()); render(); });
$("lock").addEventListener("submit", async e => {
  e.preventDefault();
  $("err").textContent = "";
  $("unlock").disabled = true;
  try {
    if (BASE) {
      const key = await stretch($("pw").value, SERVER_SALT);
      const out = await fetchDays(key);
      if (out.days) { remember(key); await open(out.days); }
      else { $("err").textContent = out.error; $("pw").select(); }
    } else if (await stretch($("pw").value, PASSWORD.salt) === PASSWORD.hash) { remember(PASSWORD.hash); await open(); }
    else { $("err").textContent = "That password isn't right."; $("pw").select(); }
  } catch {
    $("err").textContent = "This browser can't check the password here (it needs https).";
  } finally { $("unlock").disabled = false; }
});
(async () => {
  const saved = recall();
  if (saved && BASE) { const out = await fetchDays(saved); if (out.days) return open(out.days); }
  else if (saved && saved === PASSWORD.hash) return open();
  $("pw").focus();
})();
