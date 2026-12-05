const $ = (id) => document.getElementById(id);
const labels = { connected: "Connected", connecting: "Connecting…", offline: "Offline", unconfigured: "Not set up" };

function ago(ms) {
  const s = Math.max(0, Math.round((Date.now() - ms) / 1000));
  return s < 60 ? `${s}s ago` : s < 3600 ? `${Math.round(s / 60)}m ago` : `${Math.round(s / 3600)}h ago`;
}

// One live region for every row, so "Copied" is both seen and announced.
let lastMessage = "";
let toastTimer;
function report(ok, code) {
  const toast = $("toast");
  clearTimeout(toastTimer);
  toast.toggleAttribute("data-failed", !ok);
  let message = ok ? `Copied ${code}` : "Copy failed";
  if (message === lastMessage) message += " "; // screen readers skip an identical repeat
  lastMessage = message;
  toast.textContent = message;
  toastTimer = setTimeout(() => (toast.textContent = ""), 2000);
}

async function renderStatus() {
  const { status = "unconfigured" } = await chrome.storage.session.get("status");
  $("status").textContent = labels[status] ?? status;
  $("dot").dataset.status = status;
}

async function renderList() {
  const { history = [] } = await chrome.storage.local.get("history");
  const list = $("list");
  if (!history.length) {
    const empty = Object.assign(document.createElement("p"), { className: "empty", textContent: "No codes yet." });
    list.replaceChildren(empty);
    return;
  }
  list.replaceChildren(
    ...history.map((h) => {
      const button = Object.assign(document.createElement("button"), { type: "button", className: "code-button" });
      button.setAttribute("aria-label", `Copy ${h.code}, ${h.subject || "no subject"}, sent to ${h.to}`);
      const code = Object.assign(document.createElement("div"), { className: "code", textContent: h.code });
      const meta = Object.assign(document.createElement("div"), {
        className: "meta",
        textContent: `${ago(h.at)} · ${h.to} · ${h.subject}`,
      });
      button.append(code, meta);
      button.addEventListener("click", async () => {
        try {
          await navigator.clipboard.writeText(h.code);
          report(true, h.code);
        } catch {
          report(false);
        }
      });
      const li = document.createElement("li");
      li.append(button);
      return li;
    }),
  );
}

async function renderAlerts() {
  const { alerts = [] } = await chrome.storage.local.get("alerts");
  $("alerts").hidden = !alerts.length;
  $("alert-list").replaceChildren(
    ...alerts.map((a) => {
      const li = document.createElement("li");
      const what = a.status === "failed" ? "Not delivered, sender will retry" : "Missed one inbox";
      li.textContent = `${what} · ${ago(a.at)} · ${a.from} → ${a.to} · ${a.subject || "(no subject)"}`;
      return li;
    }),
  );
}

$("clear-alerts").addEventListener("click", async () => {
  await chrome.runtime.sendMessage({ type: "clear-alerts" });
  await renderAlerts();
});
$("settings").addEventListener("click", () => chrome.runtime.openOptionsPage());
$("reconnect").addEventListener("click", async () => {
  await chrome.runtime.sendMessage({ type: "reconnect" });
  await renderStatus();
});
chrome.storage.onChanged.addListener((changes, area) => {
  if (area === "session" && changes.status) renderStatus();
  if (area === "local" && changes.history) renderList();
  if (area === "local" && changes.alerts) renderAlerts();
});

renderAlerts();
renderStatus();
renderList();
