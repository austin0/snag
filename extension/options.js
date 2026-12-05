const $ = (id) => document.getElementById(id);
const say = (text) => ($("msg").textContent = text);
const form = $("form");
const fields = [$("url"), $("token")];

const messages = {
  url: (el) => (el.validity.valueMissing ? "Enter the Worker URL." : "Use the full https:// address of the Worker."),
  token: () => "Enter the auth token.",
};

function showError(el) {
  const ok = el.checkValidity();
  el.setAttribute("aria-invalid", String(!ok));
  $(`${el.id}-error`).textContent = ok ? "" : messages[el.id](el);
  return ok;
}

for (const el of fields) {
  // Validate when the user leaves a field they've edited; clear the error as soon as it's fixed.
  el.addEventListener("blur", () => el.value && showError(el));
  el.addEventListener("input", () => el.getAttribute("aria-invalid") === "true" && showError(el));
}

async function load() {
  const { url = "", token = "" } = await chrome.storage.local.get(["url", "token"]);
  $("url").value = url;
  $("token").value = token;
}

async function waitForStatus() {
  for (let i = 0; i < 10; i++) {
    await new Promise((r) => setTimeout(r, 500));
    const { status } = await chrome.storage.session.get("status");
    if (status === "connected") return say("Saved. Connected.");
    if (status === "offline") return say("Saved, but couldn't connect. Check the URL and token.");
  }
  say("Saved. Still connecting…");
}

form.addEventListener("submit", async (e) => {
  e.preventDefault();
  const invalid = fields.filter((el) => !showError(el));
  if (invalid.length) {
    invalid[0].focus();
    return;
  }
  try {
    await chrome.storage.local.set({
      url: $("url").value.trim().replace(/\/+$/, ""),
      token: $("token").value.trim(),
    });
    say("Saved. Connecting…");
    await waitForStatus();
  } catch (err) {
    say(`Couldn't save: ${err.message}`);
  }
});

// Asks the Worker to broadcast a random code; a notification should appear and it lands on the clipboard.
$("test").addEventListener("click", async () => {
  const { url, token } = await chrome.storage.local.get(["url", "token"]);
  if (!url || !token) return say("Save the URL and token first.");
  try {
    const res = await fetch(`${url}/test`, { method: "POST", headers: { Authorization: `Bearer ${token}` } });
    if (res.status === 401) return say("The Worker rejected the token.");
    if (!res.ok) return say(`The Worker answered ${res.status}.`);
    const { code, delivered } = await res.json();
    say(
      delivered
        ? `Sent ${code}. It should now be on your clipboard.`
        : `Sent ${code}, but no extension was connected to receive it.`,
    );
  } catch (err) {
    say(`Couldn't reach the Worker: ${err.message}`);
  }
});

// ---------- Auto-fill ----------

const ALL_SITES = { origins: ["<all_urls>"] };
const sayFill = (text) => ($("autofill-msg").textContent = text);

async function loadAutofill() {
  const { autofill = false } = await chrome.storage.sync.get("autofill");
  $("autofill").checked = autofill && (await chrome.permissions.contains(ALL_SITES));
  await renderPairings();
}

async function renderPairings() {
  const { pairings = {} } = await chrome.storage.sync.get("pairings");
  const rows = Object.entries(pairings).flatMap(([sender, sites]) => sites.map((site) => ({ sender, site })));
  if (!rows.length) {
    $("pairings").replaceChildren(Object.assign(document.createElement("li"), { className: "hint", textContent: "None yet." }));
    return;
  }
  $("pairings").replaceChildren(
    ...rows.map(({ sender, site }) => {
      const li = document.createElement("li");
      li.append(Object.assign(document.createElement("span"), { textContent: `Codes from ${sender} → ${site}` }));
      const remove = Object.assign(document.createElement("button"), { type: "button", className: "link", textContent: "Remove" });
      remove.setAttribute("aria-label", `Remove pairing ${sender} to ${site}`);
      remove.addEventListener("click", async () => {
        const { pairings: all = {} } = await chrome.storage.sync.get("pairings");
        all[sender] = (all[sender] || []).filter((s) => s !== site);
        if (!all[sender].length) delete all[sender];
        await chrome.storage.sync.set({ pairings: all });
        await renderPairings();
        sayFill(`Removed ${sender} → ${site}.`);
      });
      li.append(remove);
      return li;
    }),
  );
}

$("autofill").addEventListener("change", async (e) => {
  const box = e.target;
  try {
    if (box.checked) {
      // Must be the first call in the click handler: Chrome only shows the prompt during a user gesture.
      const granted = await chrome.permissions.request(ALL_SITES);
      box.checked = granted;
      await chrome.storage.sync.set({ autofill: granted });
      sayFill(granted ? "Auto-fill is on." : "Chrome permission was declined, so auto-fill stays off.");
    } else {
      await chrome.storage.sync.set({ autofill: false });
      await chrome.permissions.remove(ALL_SITES);
      sayFill("Auto-fill is off.");
    }
  } catch (err) {
    box.checked = false;
    sayFill(`Couldn't change auto-fill: ${err.message}`);
  }
});

load();
loadAutofill();

// ---------- Dashboard pairing ----------

const labels = { connected: "Connected", connecting: "Connecting…", offline: "Offline", unconfigured: "Not connected yet" };

async function loadRelay() {
  const { url, relayHint } = await chrome.storage.local.get(["url", "relayHint"]);
  if (!$("relay").value) $("relay").value = url || relayHint || "";
}

$("open-form").addEventListener("submit", async (e) => {
  e.preventDefault();
  const input = $("relay");
  let origin = null;
  try {
    const u = new URL(input.value.trim());
    if (u.protocol === "https:") origin = u.origin;
  } catch {}
  input.setAttribute("aria-invalid", String(!origin));
  $("relay-error").textContent = origin ? "" : "Enter your Snag address, starting with https://";
  if (!origin) return input.focus();
  input.value = origin;
  await chrome.storage.local.set({ relayHint: origin });
  await chrome.tabs.create({ url: `${origin}/dashboard` });
});
loadRelay();

async function renderStatusLine() {
  const [{ status = "unconfigured" }, { url }] = await Promise.all([
    chrome.storage.session.get("status"),
    chrome.storage.local.get("url"),
  ]);
  $("status-line").textContent = url ? `${labels[status] ?? status} to ${url}` : labels.unconfigured;
}

chrome.storage.onChanged.addListener((changes, area) => {
  if (area === "session" && changes.status) renderStatusLine();
  if (area === "local" && (changes.url || changes.token)) {
    renderStatusLine();
    load(); // reflect a key the dashboard just delivered
    loadRelay();
  }
});
renderStatusLine();
