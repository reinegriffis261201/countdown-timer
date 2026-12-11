const $ = (id) => document.getElementById(id);

const HISTORY_KEY = "countdown-history-v1";
const COUNT_KEY = "countdown-started-total";
const SAVED_KEY = "countdown-current-v1";

let current = null; // { event, target (ISO string), startedAt (ISO string) }
let lastText = null;

const PRESETS = [
  { label: "🎄 Christmas — 25 Dec 2026", event: "Christmas", target: new Date(2026, 11, 25, 0, 0, 0) },
  { label: "🎆 New Year 2027 — 1 Jan 2027", event: "New Year 2027", target: new Date(2027, 0, 1, 0, 0, 0) },
  { label: "🚀 Vyce deploy — 31 Dec 2026, 14:00", event: "Vyce deploy day", target: new Date(2026, 11, 31, 14, 0, 0) },
  { label: "⏰ In 1 hour", event: "In 1 hour", target: null }, // computed on tap
  { label: "📅 In 7 days", event: "In 7 days", target: null }, // computed on tap
];

function loadHistory() {
  try { return JSON.parse(localStorage.getItem(HISTORY_KEY)) || []; } catch { return []; }
}
function saveHistory(list) {
  try { localStorage.setItem(HISTORY_KEY, JSON.stringify(list.slice(0, 5))); } catch { /* private mode */ }
}
function totalStarted() {
  return parseInt(localStorage.getItem(COUNT_KEY) || "0", 10) || 0;
}
function pad(n) {
  return String(n).padStart(2, "0");
}
function toLocalInput(d) {
  return d.getFullYear() + "-" + pad(d.getMonth() + 1) + "-" + pad(d.getDate()) + "T" + pad(d.getHours()) + ":" + pad(d.getMinutes());
}
function fmtTarget(d) {
  return d.toLocaleString("en-GB", { day: "2-digit", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit" });
}
function diffParts(ms) {
  const totalSeconds = Math.max(0, Math.floor(ms / 1000));
  return {
    days: Math.floor(totalSeconds / 86400),
    hours: Math.floor(totalSeconds / 3600) % 24,
    mins: Math.floor(totalSeconds / 60) % 60,
    secs: totalSeconds % 60,
  };
}

function renderHistory() {
  const list = $("historyList");
  const history = loadHistory();
  if (!history.length) {
    list.innerHTML = "<li class=\"muted\">Nothing started yet — your last 5 countdowns will show up here.</li>";
    return;
  }
  list.innerHTML = "";
  history.forEach((entry) => {
    const li = document.createElement("li");
    li.textContent = entry.event + " — " + entry.targetLabel + " (" + entry.when + ")";
    li.addEventListener("click", () => {
      $("eventInput").value = entry.event;
      $("targetInput").value = entry.targetInput;
      startCountdown(true);
    });
    list.appendChild(li);
  });
}

function renderPresets() {
  const list = $("presetList");
  PRESETS.forEach((p) => {
    const btn = document.createElement("button");
    btn.type = "button";
    btn.className = "preset";
    btn.textContent = p.label;
    btn.addEventListener("click", () => {
      let target = p.target;
      if (!target) {
        const now = new Date();
        target = p.label.indexOf("1 hour") !== -1
          ? new Date(now.getTime() + 60 * 60 * 1000)
          : new Date(now.getTime() + 7 * 24 * 60 * 60 * 1000);
      }
      $("eventInput").value = p.event;
      $("targetInput").value = toLocalInput(target);
      startCountdown(true);
    });
    list.appendChild(btn);
  });
}

function tick() {
  if (!current) return;
  const target = new Date(current.target);
  const now = new Date();
  const ms = target.getTime() - now.getTime();
  const parts = diffParts(ms);
  $("daysValue").textContent = String(parts.days);
  $("hoursValue").textContent = pad(parts.hours);
  $("minsValue").textContent = pad(parts.mins);
  $("secsValue").textContent = pad(parts.secs);
  $("statRemaining").textContent = ms <= 0 ? "0d 0h" : parts.days + "d " + parts.hours + "h";

  const started = new Date(current.startedAt);
  const total = target.getTime() - started.getTime();
  const elapsed = now.getTime() - started.getTime();
  const pct = total > 0 ? Math.min(100, Math.max(0, (elapsed / total) * 100)) : 100;
  $("progressFill").style.flex = String(Math.max(0.01, pct));
  $("progressPct").textContent = pct.toFixed(1) + "% elapsed";
  $("progressNote").textContent = "Progress since " + fmtTarget(started);

  if (ms <= 0) {
    $("countdownLabel").textContent = "🎉 Time's up — " + current.event + "!";
    $("targetNote").textContent = "Reached " + fmtTarget(target) + ". Pick a new date to start another countdown.";
    lastText = current.event + ": time's up! Target was " + fmtTarget(target) + ".";
  } else {
    $("countdownLabel").textContent = "Counting down to " + current.event;
    $("targetNote").textContent = "Target: " + fmtTarget(target) + " — " + parts.days + " days, " + parts.hours + " hours, " + parts.mins + " minutes, " + parts.secs + " seconds left.";
    lastText = current.event + ": " + parts.days + "d " + parts.hours + "h " + parts.mins + "m " + parts.secs + "s left (target " + fmtTarget(target) + ").";
  }
  $("copyNote").textContent = lastText;
  $("copyBtn").disabled = false;
}

function startCountdown(record) {
  const event = ($("eventInput").value || "My event").trim();
  const targetValue = $("targetInput").value;
  if (!targetValue) {
    $("countdownLabel").textContent = "Pick a target date and time first.";
    return;
  }
  const target = new Date(targetValue);
  if (isNaN(target.getTime())) {
    $("countdownLabel").textContent = "That date is not valid — pick another one.";
    return;
  }
  current = { event: event, target: target.toISOString(), startedAt: new Date().toISOString() };
  try { localStorage.setItem(SAVED_KEY, JSON.stringify(current)); } catch { /* private mode */ }
  $("statLast").textContent = event;
  $("statTarget").textContent = fmtTarget(target);
  if (record) {
    try { localStorage.setItem(COUNT_KEY, String(totalStarted() + 1)); } catch { /* private mode */ }
    $("statCreated").textContent = String(totalStarted());
    const history = loadHistory();
    history.unshift({ event: event, targetLabel: fmtTarget(target), targetInput: targetValue, when: new Date().toLocaleString() });
    saveHistory(history);
    renderHistory();
  }
  tick();
}

function clearCountdown() {
  current = null;
  lastText = null;
  try { localStorage.removeItem(SAVED_KEY); } catch { /* private mode */ }
  ["daysValue", "hoursValue", "minsValue", "secsValue"].forEach((id) => { $(id).textContent = "—"; });
  $("countdownLabel").textContent = "no countdown running yet";
  $("targetNote").textContent = "";
  $("progressFill").style.flex = "0";
  $("progressNote").textContent = "Progress —";
  $("progressPct").textContent = "—";
  $("statRemaining").textContent = "—";
  $("copyNote").textContent = "Start a countdown, then copy it to share.";
  $("copyBtn").disabled = true;
}

$("quickChips").addEventListener("click", (e) => {
  const btn = e.target.closest("[data-quick]");
  if (!btn) return;
  const now = new Date();
  let d;
  if (btn.dataset.quick === "hour") d = new Date(now.getTime() + 60 * 60 * 1000);
  else if (btn.dataset.quick === "week") d = new Date(now.getTime() + 7 * 24 * 60 * 60 * 1000);
  else { d = new Date(now.getTime() + 24 * 60 * 60 * 1000); d.setHours(9, 0, 0, 0); }
  $("targetInput").value = toLocalInput(d);
});

$("startBtn").addEventListener("click", () => startCountdown(true));
$("clearBtn").addEventListener("click", clearCountdown);
$("copyBtn").addEventListener("click", async () => {
  if (!lastText) return;
  try {
    await navigator.clipboard.writeText(lastText);
    $("copyBtn").textContent = "✓ Copied";
  } catch {
    $("copyBtn").textContent = "Copy failed";
  }
  setTimeout(() => { $("copyBtn").textContent = "📋 Copy"; }, 1800);
});
$("clearHistoryBtn").addEventListener("click", () => {
  saveHistory([]);
  renderHistory();
});

// Restore a saved countdown, if it is still in the future (or just reached).
try {
  const saved = JSON.parse(localStorage.getItem(SAVED_KEY) || "null");
  if (saved && saved.event && saved.target) {
    current = saved;
    $("eventInput").value = saved.event;
    $("targetInput").value = toLocalInput(new Date(saved.target));
    $("statLast").textContent = saved.event;
    $("statTarget").textContent = fmtTarget(new Date(saved.target));
  }
} catch { /* ignore */ }

$("statCreated").textContent = String(totalStarted());
renderPresets();
renderHistory();
if (current) tick();
setInterval(tick, 1000);
