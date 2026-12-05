// Opened by a Snag dashboard's Connect button (same tab) with the server, a fresh key and the
// device id in the fragment. Any website could link here, so nothing is saved until the user
// confirms the server's address. After saving, it waits for a live connection, sends a test code
// through it, and returns to the dashboard with the result.
const $ = (id) => document.getElementById(id);
const say = (t) => ($("msg").textContent = t);

const params = new URLSearchParams(location.hash.slice(1));
// Drop the key from the address bar and history straight away.
history.replaceState(null, "", location.pathname);

function parse() {
  let origin;
  try {
    const u = new URL(params.get("relay") ?? "");
    if (u.protocol !== "https:" || u.origin !== params.get("relay")) return null;
    origin = u.origin;
  } catch {
    return null;
  }
  const key = params.get("key") ?? "";
  const device = params.get("device") ?? "";
  if (!/^[0-9a-f]{64}$/.test(key)) return null;
  return { origin, key, device: /^[0-9a-f-]{36}$/.test(device) ? device : "" };
}

/** Resolves true when the background reports a fresh "connected", false after the timeout. */
function waitForConnection(ms) {
  return new Promise((resolve) => {
    const done = (ok) => {
      clearTimeout(timer);
      chrome.storage.onChanged.removeListener(listen);
      resolve(ok);
    };
    const listen = (changes, area) => {
      if (area === "session" && changes.status?.newValue === "connected") done(true);
    };
    const timer = setTimeout(() => done(false), ms);
    chrome.storage.onChanged.addListener(listen);
  });
}

function backToDashboard(origin, result) {
  const hash = new URLSearchParams(result).toString();
  location.replace(`${origin}/dashboard#${hash}`);
}

function showBackLink(origin) {
  const a = Object.assign(document.createElement("a"), { href: `${origin}/dashboard`, textContent: "Back to the dashboard" });
  $("msg").append(" ", a);
}

const request = parse();
if (!request) {
  say("This link isn't a valid Snag connection. Start again from your dashboard.");
} else {
  $("origin").textContent = request.origin;
  $("ask").hidden = false;
  $("connect").focus();

  $("connect").addEventListener("click", async () => {
    $("ask").hidden = true;
    try {
      say("Connecting…");
      const connected = waitForConnection(10_000); // listen before saving, so the change isn't missed
      await chrome.storage.local.set({ url: request.origin, token: request.key }); // background reconnects
      if (!(await connected)) {
        say(`Saved, but this browser couldn't reach ${request.origin}. Check your connection and try Reconnect in the Snag popup.`);
        return showBackLink(request.origin);
      }

      say("Connected. Sending a test code…");
      const res = await fetch(`${request.origin}/test`, { method: "POST", headers: { Authorization: `Bearer ${request.key}` } });
      if (!res.ok) throw new Error(`the server answered ${res.status}`);
      const { code } = await res.json();
      say(`Connected. Test code ${code} sent. Taking you back…`);
      // Give the background a moment to copy it and show the notification before leaving.
      setTimeout(() => backToDashboard(request.origin, { paired: request.device, code }), 1200);
    } catch (err) {
      say(`Connected, but the test code failed: ${err.message}.`);
      showBackLink(request.origin);
    }
  });

  $("cancel").addEventListener("click", () => {
    $("ask").hidden = true;
    say("Cancelled. Nothing was changed.");
    showBackLink(request.origin);
  });
}
