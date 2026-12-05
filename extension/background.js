// Holds a WebSocket to the relay Worker and copies each new code to the clipboard.
// Chrome 116+ keeps a service worker alive while a WebSocket exchanges messages at least every
// 30s, so a 20s ping keeps it alive; an alarm reconnects if Chrome stops it anyway.

import { activeWebTab, autofillEnabled, rememberPairing, runInTab, senderSite, siteMatches, siteOf } from "./autofill.js";

const FRESH_MS = 5 * 60 * 1000; // ignore codes older than this (e.g. replayed on reconnect)

// These live in memory on purpose: an open socket and its timer can't be put in storage, and
// they die with the service worker anyway. Everything that must survive a restart (settings,
// code history, connection status) is in chrome.storage.
let ws = null;
let pinger = null; // setInterval, not chrome.alarms: the keepalive must fire more often than every 30s
let retry = 0;
const inFlight = new Set(); // stops the hello replay and a live push of the same code racing

// Per-browser, so in local storage: a synced key would be shared by every Chrome you sign into.
async function config() {
  const { url, token } = await chrome.storage.local.get(["url", "token"]);
  return url && token ? { url: url.replace(/\/+$/, ""), token } : null;
}
// Pairing: pair.html (opened by the dashboard, confirmed by the user) writes url and token to
// local storage, and the storage listener below reconnects.

async function setStatus(status) {
  await chrome.storage.session.set({ status });
  const { alerts = [] } = await chrome.storage.local.get("alerts");
  if (alerts.length) return; // the unread-alert count takes priority over connection state
  const colours = { connected: "#16a34a", connecting: "#ca8a04", offline: "#dc2626", unconfigured: "#6b7280" };
  await chrome.action.setBadgeBackgroundColor({ color: colours[status] ?? "#6b7280" });
  await chrome.action.setBadgeText({ text: status === "connected" ? "" : "!" });
}

async function connect() {
  if (ws && (ws.readyState === WebSocket.OPEN || ws.readyState === WebSocket.CONNECTING)) return;
  const cfg = await config();
  if (!cfg) return setStatus("unconfigured");

  await setStatus("connecting");
  const socket = new WebSocket(cfg.url.replace(/^http/, "ws") + "/ws", ["snag", cfg.token]);
  ws = socket;

  socket.onopen = () => {
    retry = 0;
    setStatus("connected");
    clearInterval(pinger);
    pinger = setInterval(() => socket.readyState === WebSocket.OPEN && socket.send("ping"), 20_000);
  };
  socket.onmessage = (e) => {
    if (e.data === "pong") return;
    try {
      const msg = JSON.parse(e.data);
      if (msg.type === "code") onCode(msg);
      else if (msg.type === "alert") onAlert(msg);
      else if (msg.type === "hello" && msg.latest) onCode(msg.latest);
    } catch (err) {
      console.error("bad message", err);
    }
  };
  socket.onclose = () => {
    if (ws !== socket) return;
    clearInterval(pinger);
    ws = null;
    setStatus("offline");
    setTimeout(connect, Math.min(30_000, 1000 * 2 ** retry++));
  };
}

async function onCode(evt) {
  if (!evt?.code || Date.now() - evt.at > FRESH_MS) return;
  const key = `${evt.at}:${evt.code}`;
  if (inFlight.has(key)) return;
  inFlight.add(key);
  try {
    const { history = [] } = await chrome.storage.local.get("history");
    if (history.some((h) => h.at === evt.at && h.code === evt.code)) return; // handled before a restart
    await chrome.storage.local.set({ history: [evt, ...history].slice(0, 10) });

    // Always copy, even when auto-fill works: the clipboard is the fallback for every page.
    const copied = await copy(evt.code);
    const fill = await tryAutofill(evt);
    const id = `code:${evt.at}`;
    const options = {
      type: "basic",
      iconUrl: "icons/128.png",
      title: fill?.filled
        ? `${evt.code} filled on ${fill.site}`
        : copied ? `${evt.code} copied` : `Code: ${evt.code}`,
      message: `${evt.subject || "(no subject)"}\nfrom ${evt.from} → ${evt.to}`,
      priority: 2,
    };
    if (fill?.offer) {
      // The page has a code box but the sender isn't this site: ask once, then remember.
      await chrome.storage.session.set({ [`offer:${evt.at}`]: { ...fill, code: evt.code } });
      options.buttons = [{ title: `Fill on ${fill.site} and remember` }];
      options.requireInteraction = true;
    }
    await chrome.notifications.create(id, options);
  } catch (err) {
    console.error("handling code failed", err);
  } finally {
    inFlight.delete(key);
  }
}

// An email that did not reach every inbox. Stays on screen until dismissed.
async function onAlert(d) {
  try {
    // "seen" outlives "alerts", so dismissing the list doesn't make replayed alerts fire again.
    const key = `${d.at}:${d.to}`;
    if (inFlight.has(key)) return;
    inFlight.add(key);
    const { alerts = [], seenAlerts = [] } = await chrome.storage.local.get(["alerts", "seenAlerts"]);
    if (seenAlerts.includes(key)) return;
    await chrome.storage.local.set({
      alerts: [d, ...alerts].slice(0, 20),
      seenAlerts: [key, ...seenAlerts].slice(0, 500),
    });
    await chrome.action.setBadgeBackgroundColor({ color: "#dc2626" });
    await chrome.action.setBadgeText({ text: String(Math.min(alerts.length + 1, 99)) });
    const failed = d.failures.map((f) => f.destination).join(", ");
    await chrome.notifications.create(`alert:${d.at}`, {
      type: "basic",
      iconUrl: "icons/128.png",
      title: d.status === "failed" ? "Email NOT delivered (sender will retry)" : "Email missed one inbox",
      message: `${d.subject || "(no subject)"}\nfrom ${d.from} → ${d.to}\nfailed: ${failed}`,
      priority: 2,
      requireInteraction: true,
    });
  } catch (err) {
    console.error("alert failed", err);
  } finally {
    inFlight.delete(`${d.at}:${d.to}`);
  }
}

// Fills the code into the active tab when the code came from that site (or an approved pairing).
// Returns null when auto-fill is off or there's nothing to do.
async function tryAutofill(evt) {
  try {
    if (!(await autofillEnabled())) return null;
    const tab = await activeWebTab();
    if (!tab) return null;
    const site = siteOf(new URL(tab.url).hostname);
    const sender = senderSite(evt.from);
    if (await siteMatches(sender, site)) {
      const r = await runInTab(tab.id, evt.code, "fill");
      return { filled: r.filled, site };
    }
    const r = await runInTab(tab.id, evt.code, "find");
    return r.found && sender ? { offer: true, site, sender, tabId: tab.id } : null;
  } catch (err) {
    // Pages Chrome won't let extensions touch (the Web Store, other extensions) land here.
    console.warn("auto-fill skipped", err.message);
    return null;
  }
}

chrome.notifications.onButtonClicked.addListener(async (id) => {
  try {
    const key = `offer:${id.split(":")[1]}`;
    const { [key]: offer } = await chrome.storage.session.get(key);
    if (!offer) return;
    await rememberPairing(offer.sender, offer.site);
    await runInTab(offer.tabId, offer.code, "fill");
    await chrome.storage.session.remove(key);
    await chrome.notifications.clear(id);
  } catch (err) {
    console.error("fill from notification failed", err);
  }
});

let creating = null;
async function copy(text) {
  try {
    if (!(await chrome.offscreen.hasDocument())) {
      creating ??= chrome.offscreen.createDocument({
        url: "offscreen.html",
        reasons: ["CLIPBOARD"],
        justification: "Copy the MFA code to the clipboard",
      });
      await creating;
      creating = null;
    }
    return await chrome.runtime.sendMessage({ target: "offscreen", type: "copy", text });
  } catch (err) {
    console.error("copy failed", err);
    creating = null;
    return false;
  }
}

// Click a notification to copy that code again.
chrome.notifications.onClicked.addListener(async (id) => {
  try {
    if (id.startsWith("alert:")) {
      await chrome.notifications.clear(id);
      return;
    }
    const at = Number(id.split(":")[1]);
    const { history = [] } = await chrome.storage.local.get("history");
    const evt = history.find((h) => h.at === at);
    if (evt) await copy(evt.code);
    await chrome.notifications.clear(id);
  } catch (err) {
    console.error("re-copy failed", err);
  }
});

chrome.runtime.onMessage.addListener((msg, _sender, reply) => {
  if (msg.type === "clear-alerts") {
    (async () => {
      await chrome.storage.local.set({ alerts: [] });
      const { status = "unconfigured" } = await chrome.storage.session.get("status");
      await setStatus(status);
      reply(true);
    })();
    return true;
  }
  if (msg.type !== "reconnect") return;
  (async () => {
    ws?.close();
    ws = null;
    retry = 0;
    await connect();
    reply(true);
  })();
  return true; // reply comes asynchronously
});

chrome.storage.onChanged.addListener((changes, area) => {
  if (area === "local" && (changes.url || changes.token)) {
    ws?.close();
    ws = null;
    connect();
  }
});

chrome.alarms.create("watchdog", { periodInMinutes: 0.5 });
chrome.alarms.onAlarm.addListener((a) => a.name === "watchdog" && connect());
chrome.runtime.onStartup.addListener(connect);
chrome.runtime.onInstalled.addListener(async ({ reason }) => {
  if (reason === "install") chrome.runtime.openOptionsPage();
  connect();
});
connect();
