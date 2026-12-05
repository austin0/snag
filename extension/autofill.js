// Fills a received code into the active tab's code box, but only when the code came from that site
// (or a sender→site pairing the user approved). Everything that touches the page runs in
// findOrFill(), which is injected into the page and must stay self-contained.

const SECOND_LEVEL = new Set(["co", "com", "org", "net", "ac", "gov", "edu", "ltd", "plc", "me", "ne", "or"]);

/** "accounts.google.co.uk" → "google.co.uk". Close enough to the public-suffix rule for matching. */
export function siteOf(hostname) {
  const parts = (hostname || "").toLowerCase().replace(/\.$/, "").split(".").filter(Boolean);
  if (parts.length <= 2) return parts.join(".");
  const tld = parts.at(-1);
  const sld = parts.at(-2);
  const take = tld.length === 2 && SECOND_LEVEL.has(sld) ? 3 : 2;
  return parts.slice(-take).join(".");
}

export function senderSite(fromAddress) {
  return siteOf((fromAddress || "").split("@")[1] || "");
}

async function pairings() {
  const { pairings = {} } = await chrome.storage.sync.get("pairings");
  return pairings; // { "microsoft.com": ["live.com"] }
}

export async function rememberPairing(sender, site) {
  const all = await pairings();
  all[sender] = [...new Set([...(all[sender] || []), site])];
  await chrome.storage.sync.set({ pairings: all });
}

export async function siteMatches(sender, site) {
  if (!sender || !site) return false;
  if (sender === site) return true;
  return (await pairings())[sender]?.includes(site) ?? false;
}

export async function autofillEnabled() {
  const { autofill = false } = await chrome.storage.sync.get("autofill");
  return autofill && (await chrome.permissions.contains({ origins: ["<all_urls>"] }));
}

/** The tab the user is looking at, if it's a normal web page. */
export async function activeWebTab() {
  const [tab] = await chrome.tabs.query({ active: true, lastFocusedWindow: true });
  if (!tab?.id || !/^https?:/.test(tab.url || "")) return null;
  return tab;
}

/**
 * Runs inside the page (every frame). mode "find" only reports; mode "fill" fills.
 * Returns { found, filled, kind } for this frame.
 */
export function findOrFill(code, mode) {
  const WANT = /one.?time|otp|2fa|mfa|totp|passcode|verif|security.?code|auth.?code|login.?code|sign.?in.?code|\bcode\b|\bpin\b|token/i;
  const AVOID = /zip|postal|post.?code|promo|coupon|voucher|discount|gift|country|area.?code|phone|mobile|card|cvc|cvv|captcha|search|referr?al/i;

  const visible = (el) => {
    const r = el.getBoundingClientRect();
    const s = getComputedStyle(el);
    return r.width > 0 && r.height > 0 && s.visibility !== "hidden" && s.display !== "none";
  };
  const usable = (el) =>
    el instanceof HTMLInputElement &&
    ["text", "tel", "number", "password", ""].includes(el.type) &&
    !el.disabled && !el.readOnly && visible(el);
  const describe = (el) =>
    [el.name, el.id, el.placeholder, el.getAttribute("aria-label"), el.autocomplete,
     el.labels?.[0]?.textContent, el.closest("label")?.textContent].filter(Boolean).join(" ");

  const setValue = (el, value) => {
    const setter = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value").set;
    el.focus();
    setter.call(el, value); // bypasses framework-controlled value so React/Vue see the change
    el.dispatchEvent(new Event("input", { bubbles: true }));
    el.dispatchEvent(new Event("change", { bubbles: true }));
  };

  const inputs = [...document.querySelectorAll("input")].filter(usable);

  // 1. Split boxes: a run of one-character inputs sharing a parent, as many as the code has characters.
  const groups = new Map();
  for (const el of inputs) {
    if (el.maxLength !== 1) continue;
    const key = el.parentElement?.parentElement ?? el.parentElement;
    groups.set(key, [...(groups.get(key) || []), el]);
  }
  for (const boxes of groups.values()) {
    if (boxes.length !== code.length || boxes.length < 4) continue;
    if (boxes.some((b) => b.value)) return { found: true, filled: false, kind: "split-not-empty" };
    if (mode === "fill") boxes.forEach((b, i) => setValue(b, code[i]));
    return { found: true, filled: mode === "fill", kind: "split" };
  }

  // 2. A single field: the standard hint first, then anything named like a code field.
  const single =
    inputs.find((el) => el.autocomplete === "one-time-code") ||
    inputs.find((el) => {
      const d = describe(el);
      return WANT.test(d) && !AVOID.test(d) && el.type !== "password";
    });
  if (!single) return { found: false, filled: false, kind: null };
  if (single.value) return { found: true, filled: false, kind: "not-empty" }; // never overwrite typing
  if (mode === "fill") setValue(single, code);
  return { found: true, filled: mode === "fill", kind: "single" };
}

/** Injects findOrFill into every frame of the tab and reports the best result. */
export async function runInTab(tabId, code, mode) {
  const results = await chrome.scripting.executeScript({
    target: { tabId, allFrames: true },
    func: findOrFill,
    args: [code, mode],
  });
  const r = results.map((x) => x.result).filter(Boolean);
  return r.find((x) => x.filled) || r.find((x) => x.found) || { found: false, filled: false, kind: null };
}
