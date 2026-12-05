// Opened from the dashboard's "Turn on auto-paste" (Chrome only lets an extension request site
// access from its own page). Any site could link here, so it only returns to the given address when
// that's the Snag server this browser is connected to; otherwise it just stays here.
const $ = (id) => document.getElementById(id);
const say = (t) => ($("msg").textContent = t);
const ALL_SITES = { origins: ["<all_urls>"] };

const relay = new URLSearchParams(location.hash.slice(1)).get("relay");
history.replaceState(null, "", location.pathname);

async function finish(on) {
  $("actions").hidden = true;
  const { url } = await chrome.storage.local.get("url");
  if (relay && url && relay === url) {
    say(on ? "Auto-paste is on. Taking you back…" : "Auto-paste stays off. Taking you back…");
    setTimeout(() => location.replace(`${url}/dashboard#autofill=${on ? "on" : "off"}`), 900);
  } else {
    say(on ? "Auto-paste is on. You can close this tab." : "Auto-paste stays off. You can close this tab.");
  }
}

$("on").addEventListener("click", async () => {
  try {
    // First call in the click handler: Chrome only shows the prompt during a user gesture.
    const granted = await chrome.permissions.request(ALL_SITES);
    await chrome.storage.sync.set({ autofill: granted });
    if (!granted) {
      say("Chrome permission was declined, so auto-paste stays off. You can try again, or choose Not now.");
      return;
    }
    await finish(true);
  } catch (err) {
    say(`Couldn't turn it on: ${err.message}`);
  }
});

$("off").addEventListener("click", async () => {
  await chrome.storage.sync.set({ autofill: false });
  await finish(false);
});
