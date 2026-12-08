// The host's answers page (demo build only): every question for a day with every accepted answer,
// behind a password. Only a slow hash of the password is stored here, never the password itself.
// This is a curtain, not a lock: the demo already ships the answers to every browser so it can
// judge them, so anyone who reads the page's code can find them without the password.
import { londonDate } from "../shared/date.js";

const PASSWORD = {   // PBKDF2-SHA256
  salt: "3935144529d8ef7988ec0afc0f628bd4",
  iterations: 310000,
  hash: "407f2fedf88e53a55842662341130b853279b636323f8c2de4644e9b676a29f1"
};
const UNLOCKED = "skedaddle-answers-unlocked";

const $ = id => document.getElementById(id);
const esc = s => String(s ?? "").replace(/[&<>"]/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
const hex = buf => [...new Uint8Array(buf)].map(b => b.toString(16).padStart(2, "0")).join("");
const bytes = h => new Uint8Array(h.match(/../g).map(x => parseInt(x, 16)));
const niceDate = d => new Date(d + "T12:00:00Z").toLocaleDateString("en-GB", { weekday: "long", day: "numeric", month: "long", year: "numeric", timeZone: "UTC" });

async function matches(password) {
  const key = await crypto.subtle.importKey("raw", new TextEncoder().encode(password), "PBKDF2", false, ["deriveBits"]);
  const bits = await crypto.subtle.deriveBits({ name: "PBKDF2", hash: "SHA-256", salt: bytes(PASSWORD.salt), iterations: PASSWORD.iterations }, key, 256);
  return hex(bits) === PASSWORD.hash;
}
const remembered = () => { try { return sessionStorage.getItem(UNLOCKED) === PASSWORD.hash; } catch { return false; } };
const remember = () => { try { sessionStorage.setItem(UNLOCKED, PASSWORD.hash); } catch { /* private mode: ask again next time */ } };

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
      <p class="meta">Chamber ${q.round} · ${esc(q.difficulty)} · ${esc(q.category)}</p>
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

async function open() {
  try { ({ DAYS } = await import("./demo-data.js")); }
  catch { $("err").textContent = "The answers are only in the demo build of the game."; return; }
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
    if (await matches($("pw").value)) { remember(); await open(); }
    else { $("err").textContent = "That password isn't right."; $("pw").select(); }
  } catch {
    $("err").textContent = "This browser can't check the password here (it needs https).";
  } finally { $("unlock").disabled = false; }
});
if (remembered()) open(); else $("pw").focus();
