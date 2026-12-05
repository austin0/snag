// "Copy" mode: an inbox rule (e.g. a Gmail filter) forwards copies of code emails to a private
// Snag address. The real email already sits in the user's inbox, so Snag never forwards these on.

/** Is this envelope recipient one of the private intake addresses? */
export function isIngest(to: string, addresses: string[]): boolean {
  const t = to.trim().toLowerCase();
  return addresses.some((a) => a.trim().toLowerCase() === t);
}

/**
 * Only mail forwarded by the user's own inbox counts, so a stranger who learns the intake address
 * can't push codes onto the clipboard. Gmail's filter forwarding uses an envelope sender of the form
 * "you+caf_=…@gmail.com"; other providers send from the address itself.
 */
export function forwarderAllowed(envelopeFrom: string, allowed: string[]): boolean {
  const [local = "", domain = ""] = envelopeFrom.trim().toLowerCase().split("@");
  return allowed.some((a) => {
    const [aLocal = "", aDomain = ""] = a.trim().toLowerCase().split("@");
    return !!aLocal && domain === aDomain && (local === aLocal || local.startsWith(`${aLocal}+caf_`));
  });
}

export type GmailConfirmation = { code: string | null; link: string | null; forAccount: string | null; text: string };

/** Google wraps links as https://www.google.com/url?q=<real link>; unwrap them. */
function unwrap(url: string): string {
  try {
    const u = new URL(url);
    if (/(^|\.)google\.com$/.test(u.hostname) && u.pathname === "/url") return u.searchParams.get("q") ?? u.searchParams.get("url") ?? url;
  } catch {}
  return url;
}

/**
 * Gmail's "confirm this forwarding address" email. Any mail from Gmail's forwarding sender counts,
 * even when the code can't be found, so the dashboard can still show its text: this email only ever
 * reaches Snag, so failing to recognise it would leave the user stuck.
 */
export function gmailConfirmation(headerFrom: string, subject: string, text: string): GmailConfirmation | null {
  if (!/^forwarding-noreply@google\.com$/i.test(headerFrom.trim())) return null;
  const code =
    text.match(/code\W{0,10}(?:is\W{0,5})?(\d{6,12})\b/i)?.[1] ??
    subject.match(/#\s*(\d{6,12})/)?.[1] ??
    text.match(/(?<![\d.])\d{9}(?![\d.])/)?.[0] ?? // Gmail's codes are 9 digits
    null;
  const links = [...text.matchAll(/https:\/\/[^\s<>"')\]]+/g)].map((m) => unwrap(m[0]));
  const link =
    links.find((l) => /^https:\/\/(?:mail-settings|mail|isolated\.mail)\.google\.com\/mail\//.test(l) && /vf-|confirm/i.test(l)) ??
    links.find((l) => /^https:\/\/(?:mail-settings|mail|isolated\.mail)\.google\.com\/mail\//.test(l)) ??
    null;
  const forAccount = (subject + " " + text).match(/receive mail from\s+([^\s<>()]+@[^\s<>()]+)/i)?.[1] ?? null;
  return { code, link, forAccount, text: text.replace(/\s+\n/g, "\n").trim().slice(0, 3000) };
}
