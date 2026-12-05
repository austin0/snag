// The /dashboard pages. Every request here has already passed the Access check in index.ts.

export const DASHBOARD_CSP =
  "default-src 'none'; script-src 'self'; style-src 'self' 'unsafe-inline'; connect-src 'self'; img-src 'self' data:; frame-ancestors 'none'; base-uri 'none'; form-action 'self'";

/** Gmail "Has the words" for the forwarding filter. Snag still checks each email before using it. */
export const GMAIL_QUERY =
  '"verification code" OR "security code" OR "one-time" OR "one time code" OR "login code" OR "sign-in code" OR "sign in code" OR "authentication code" OR "confirmation code" OR passcode OR OTP OR 2FA OR "your code" OR "code is"';

const STYLE = `  /* Same design tokens as mailroom (web/src/index.css, dark theme). */
  :root {
    color-scheme: dark;
    --bg: #0e0f0e; --bg-subtle: #121312; --surface: #161716; --surface-2: #1c1d1c; --surface-3: #242524;
    --border: #262826; --border-strong: #353735;
    --fg: #ecedea; --fg-muted: #a3a59f; --fg-subtle: #8a8c86;
    --accent: #b8f05a; --accent-fg: #142004; --accent-soft: rgb(184 240 90 / 0.12);
    --primary: #ecedea; --primary-fg: #121312;
    --danger: #f07171; --danger-soft: rgb(240 113 113 / 0.12);
    --warning: #e7b14a; --warning-soft: rgb(231 177 74 / 0.12);
    --success: #5bd49a; --success-soft: rgb(91 212 154 / 0.12);
    --info: #6aa8f0; --ring: rgb(184 240 90 / 0.55);
    --font-sans: "Inter", ui-sans-serif, system-ui, -apple-system, "Segoe UI", Roboto, "Helvetica Neue", Arial, sans-serif;
    --font-mono: ui-monospace, "SF Mono", "JetBrains Mono", Menlo, Consolas, monospace;
  }
  [hidden] { display: none !important; }
  * { box-sizing: border-box; scrollbar-width: thin; scrollbar-color: var(--border-strong) transparent; }
  body {
    margin: 0; background: var(--bg); color: var(--fg); font-family: var(--font-sans); font-size: 14px; line-height: 1.45;
    -webkit-font-smoothing: antialiased; text-rendering: optimizeLegibility; font-feature-settings: "cv11", "ss01";
  }
  ::selection { background: var(--accent-soft); }
  :focus-visible { outline: 2px solid var(--ring); outline-offset: 2px; }
  a { color: var(--fg); text-decoration: underline; text-decoration-color: var(--border-strong); text-underline-offset: 3px; }
  a:hover { text-decoration-color: var(--fg-muted); }
  code, pre { font-family: var(--font-mono); }
  strong { font-weight: 600; }
  @media (prefers-reduced-motion: reduce) { * { transition-duration: 0.01ms !important; } }

  /* Top bar */
  .topbar { position: sticky; top: 0; z-index: 10; display: flex; align-items: center; gap: 0.5rem; block-size: 48px; padding-inline: 1rem; border-block-end: 1px solid var(--border); background: rgb(14 15 14 / 0.8); backdrop-filter: blur(8px); }
  .wordmark { display: flex; align-items: center; gap: 0.5rem; font-size: 15px; font-weight: 600; letter-spacing: -0.01em; }
  .logo { inline-size: 28px; block-size: 28px; flex: none; }
  .who { margin-inline-start: auto; font-size: 12px; color: var(--fg-subtle); }

  main { max-inline-size: 56rem; margin-inline: auto; padding: 2rem 1rem 4rem; display: grid; gap: 1.5rem; }
  .page-head h1 { margin: 0; font-size: 22px; font-weight: 600; letter-spacing: -0.02em; }
  .page-head p { margin: 0.25rem 0 0; font-size: 13px; color: var(--fg-muted); max-inline-size: 42rem; }

  /* Panels */
  .panel { border: 1px solid var(--border); border-radius: 14px; background: var(--surface); overflow: hidden; }
  .panel > header { display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: 0.5rem; min-block-size: 48px; padding: 0.5rem 1rem; border-block-end: 1px solid var(--border); }
  .panel > header h2 { margin: 0; font-size: 14px; font-weight: 500; }
  .panel > header .actions { display: flex; align-items: center; gap: 0.5rem; }

  /* Buttons: mailroom's md size and variants */
  button { font: inherit; }
  .btn { display: inline-flex; align-items: center; gap: 0.5rem; flex: none; white-space: nowrap; block-size: 32px; padding-inline: 0.75rem; border-radius: 6px; border: 1px solid transparent; font-size: 13px; font-weight: 500; cursor: pointer; transition: background 0.12s, opacity 0.12s, color 0.12s; }
  .btn:disabled { opacity: 0.5; cursor: default; }
  .btn.primary { background: var(--primary); color: var(--primary-fg); }
  .btn.primary:hover:not(:disabled) { opacity: 0.9; }
  .btn.outline { background: transparent; color: var(--fg); border-color: var(--border); }
  .btn.outline:hover { background: var(--surface-2); }
  .btn.ghost { background: transparent; color: var(--fg-muted); }
  .btn.ghost:hover { background: var(--surface-2); color: var(--fg); }
  .btn.sm { block-size: 28px; padding-inline: 0.625rem; gap: 0.375rem; }
  .btn.danger-text:hover { color: var(--danger); }
  .btn svg { inline-size: 14px; block-size: 14px; }

  /* Inputs */
  .field { display: flex; flex-direction: column; gap: 0.375rem; flex: 1 1 16rem; max-inline-size: 22rem; }
  .field label { font-size: 12px; font-weight: 500; color: var(--fg-muted); }
  input { inline-size: 100%; block-size: 32px; padding-inline: 0.625rem; border-radius: 6px; border: 1px solid var(--border); background: var(--bg-subtle); color: var(--fg); font: inherit; font-size: 13px; transition: border-color 0.12s; }
  input::placeholder { color: var(--fg-subtle); }
  input:hover { border-color: var(--border-strong); }
  input:focus-visible { outline: none; border-color: var(--accent); box-shadow: 0 0 0 2px var(--ring); }

  /* Badges */
  .badge { display: inline-flex; align-items: center; gap: 0.25rem; block-size: 20px; padding-inline: 0.5rem; border-radius: 999px; border: 1px solid var(--border); background: var(--surface-2); color: var(--fg-muted); font-size: 11px; font-weight: 500; white-space: nowrap; }
  .badge:empty { display: none; }
  .badge.success { background: var(--success-soft); color: var(--success); border-color: transparent; }
  .badge.warning { background: var(--warning-soft); color: var(--warning); border-color: transparent; }
  .badge.danger { background: var(--danger-soft); color: var(--danger); border-color: transparent; }
  .badge.accent { background: var(--accent-soft); color: var(--accent); border-color: transparent; }

  .row { display: flex; flex-wrap: wrap; align-items: flex-end; gap: 0.5rem; }
  .row.center { align-items: center; }
  .hint { margin: 0.5rem 0 0; font-size: 12px; color: var(--fg-subtle); }
  .muted { color: var(--fg-muted); }
  .msg { margin: 0.5rem 0 0; font-size: 13px; color: var(--fg-muted); }
  .msg:empty { display: none; }

  /* Banner */
  .banner { display: flex; align-items: center; gap: 0.5rem; padding: 0.625rem 0.875rem; border-radius: 10px; background: var(--success-soft); color: var(--success); font-size: 13px; }

  /* Setup steps */
  .steps { list-style: none; margin: 0; padding: 0; }
  .step { display: grid; grid-template-columns: 20px 1fr; column-gap: 0.875rem; padding: 1rem; border-block-end: 1px solid var(--border); }
  .step:last-child { border-block-end: 0; }
  .mark { grid-row: span 2; inline-size: 20px; block-size: 20px; margin-block-start: 1px; border-radius: 50%; border: 1.5px solid var(--border-strong); display: grid; place-items: center; }
  .mark svg { display: none; inline-size: 12px; block-size: 12px; }
  .step.done .mark { background: var(--accent); border-color: var(--accent); color: var(--accent-fg); }
  .step.done .mark svg { display: block; }
  .step h3 { margin: 0; display: flex; flex-wrap: wrap; align-items: center; gap: 0.5rem; font-size: 14px; font-weight: 500; }
  .step.done .state { background: var(--success-soft); color: var(--success); border-color: transparent; }
  .step-body { font-size: 13px; color: var(--fg-muted); }
  .step-body > p { margin: 0.25rem 0 0.75rem; }
  .step-body strong { color: var(--fg); font-weight: 500; }
  .sub { margin: 0; padding: 0; list-style: none; counter-reset: sub; display: grid; gap: 1rem; }
  .sub > li { counter-increment: sub; display: grid; grid-template-columns: 20px 1fr; column-gap: 0.5rem; }
  .sub > li::before { content: counter(sub); inline-size: 20px; block-size: 20px; border-radius: 6px; background: var(--surface-3); color: var(--fg-muted); font-size: 11px; font-weight: 600; display: grid; place-items: center; }
  .copyrow { display: flex; align-items: center; gap: 0.5rem; margin-block: 0.5rem; padding: 0.375rem 0.375rem 0.375rem 0.625rem; border: 1px solid var(--border); border-radius: 6px; background: var(--bg-subtle); }
  .copyrow code { flex: 1; min-inline-size: 0; font-size: 12.5px; color: var(--fg); overflow-wrap: anywhere; }
  .tip { font-size: 11px; color: var(--success); }
  .tip:empty { display: none; }
  .confirm { margin-block: 0.5rem 0; padding: 0.625rem 0.75rem; border-radius: 6px; border: 1px dashed var(--border-strong); color: var(--fg-subtle); }
  .confirm.ok { border: 1px solid transparent; background: var(--success-soft); color: var(--success); }
  .confirm.ok strong { color: var(--success); font-family: var(--font-mono); font-weight: 600; font-size: 13.5px; letter-spacing: 0.04em; }
  .confirm.ok a { color: var(--success); text-decoration-color: currentColor; }
  .confirm pre { margin: 0.5rem 0 0; padding: 0.75rem; max-block-size: 20rem; overflow: auto; white-space: pre-wrap; border-radius: 6px; background: var(--bg-subtle); color: var(--fg-muted); font-size: 12px; }

  /* Tables */
  .scroll { overflow-x: auto; }
  table { inline-size: 100%; border-collapse: collapse; font-size: 13px; }
  th { padding: 0.5rem 1rem; text-align: start; font-size: 12px; font-weight: 500; color: var(--fg-subtle); border-block-end: 1px solid var(--border); white-space: nowrap; }
  td { padding: 0.625rem 1rem; border-block-end: 1px solid var(--border); vertical-align: middle; }
  tbody tr:last-child td { border-block-end: 0; }
  tbody tr:hover td { background: var(--bg-subtle); }
  td.time { white-space: nowrap; color: var(--fg-muted); font-variant-numeric: tabular-nums; }
  td.code { font-family: var(--font-mono); font-variant-numeric: tabular-nums; color: var(--fg); }
  td.wrap { overflow-wrap: anywhere; min-inline-size: 12rem; }
  td.dim { color: var(--fg-muted); white-space: nowrap; overflow-wrap: normal; min-inline-size: 0; }
  td.email { inline-size: 100%; min-inline-size: 16rem; }
  td.email .subject { overflow-wrap: anywhere; }
  td.email .route { margin-block-start: 0.125rem; font-size: 12px; color: var(--fg-subtle); overflow-wrap: anywhere; }
  td.empty { padding: 2.5rem 1rem; text-align: center; color: var(--fg-subtle); }
  td.actions { text-align: end; padding-block: 0.25rem; }
  .visually-hidden { position: absolute; clip-path: inset(50%); inline-size: 1px; block-size: 1px; overflow: hidden; white-space: nowrap; }
`;

const FAVICON = "data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 32 32'%3E%3Crect width='32' height='32' rx='8' fill='%231c1d1c'/%3E%3Cg fill='none' stroke='%23a3a59f' stroke-width='1.6' stroke-linejoin='round'%3E%3Crect x='6.5' y='9' width='19' height='14' rx='2'/%3E%3Cpath d='m6.5 10.5 9.5 6.5 9.5-6.5'/%3E%3C/g%3E%3Crect x='17' y='18.5' width='10' height='6' rx='1.5' fill='%23b8f05a'/%3E%3C/svg%3E";
const LOGO = `<svg class="logo" viewBox="0 0 32 32" aria-hidden="true"><rect width="32" height="32" rx="8" fill="var(--surface-3)"/><g fill="none" stroke="var(--fg-muted)" stroke-width="1.6" stroke-linejoin="round"><rect x="6.5" y="9" width="19" height="14" rx="2"/><path d="m6.5 10.5 9.5 6.5 9.5-6.5"/></g><rect x="17" y="18.5" width="10" height="6" rx="1.5" fill="var(--accent)"/></svg>`;

export const dashboardHtml = (email: string) => `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="color-scheme" content="dark">
<title>snag</title>
<link rel="icon" href="${FAVICON}">
<style>
${STYLE}</style>
</head>
<body>
<header class="topbar">
  <span class="wordmark">${LOGO}snag</span>
  <span class="who">${escapeHtml(email)}</span>
</header>
<main>
  <div class="page-head">
    <h1>Dashboard</h1>
    <p>Sign-in codes from your inbox, straight to your clipboard.</p>
  </div>

  <div id="banner" class="banner" role="status" tabindex="-1" hidden></div>

  <section class="panel" aria-labelledby="setup-title">
    <header><h2 id="setup-title">Set up</h2></header>
    <ol class="steps">
      <li id="step1" class="step">
        <span class="mark" aria-hidden="true"><svg viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><path d="m3.5 8.5 3 3 6-7"/></svg></span>
        <h3 id="connect-title">Connect this browser <span class="badge state"></span></h3>
        <div class="step-body">
          <p>Needs the Snag extension in this browser. You'll approve the connection, get a test code on your clipboard, and come straight back here.</p>
          <form id="pair" class="row" aria-labelledby="connect-title">
            <div class="field">
              <label for="name">Name for this browser</label>
              <input id="name" name="name" required maxlength="60" autocomplete="off" placeholder="Work laptop Chrome">
            </div>
            <button type="submit" class="btn primary">Connect</button>
          </form>
          <p id="pair-msg" class="msg" role="status"></p>
        </div>
      </li>

      <li id="step2" class="step">
        <span class="mark" aria-hidden="true"><svg viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><path d="m3.5 8.5 3 3 6-7"/></svg></span>
        <h3>Forward code emails from Gmail <span class="badge state"></span></h3>
        <div class="step-body">
          <p>Gmail forwards a <em>copy</em> of code emails to Snag. The original stays in your inbox.</p>
          <ol class="sub">
            <li><div>
              Copy your Snag address:
              <div class="copyrow"><code id="intake">…</code><span class="tip" role="status"></span><button type="button" class="btn ghost sm" data-copy="intake" aria-label="Copy your Snag address"><svg viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linejoin="round" aria-hidden="true"><rect x="5.5" y="5.5" width="8" height="8" rx="1.5"/><path d="M10.5 5.5v-2a1 1 0 0 0-1-1h-6a1 1 0 0 0-1 1v6a1 1 0 0 0 1 1h2"/></svg> Copy</button></div>
              In Gmail, open <a id="gmail-settings" href="https://mail.google.com/mail/#settings/fwdandpop" target="_blank" rel="noopener noreferrer">Settings → Forwarding and POP/IMAP</a>
              → <strong>Add a forwarding address</strong> (or the box after <strong>Forward a copy of incoming mail to</strong>) → paste → <strong>Next</strong> → <strong>Proceed</strong>.
            </div></li>
            <li><div>
              Gmail sends Snag a confirmation code, and Snag puts it on your clipboard.
              <div id="confirm" class="confirm" role="status" aria-live="polite">Waiting for Gmail's code…</div>
            </div></li>
            <li><div>
              <strong>Gmail turns on forwarding of all your mail once the address is confirmed.</strong> Switch it back to <strong>Disable forwarding</strong> and click <strong>Save Changes</strong>, so only the filter forwards. Then copy the filter words:
              <div class="copyrow"><code id="query">${GMAIL_QUERY}</code><span class="tip" role="status"></span><button type="button" class="btn ghost sm" data-copy="query" aria-label="Copy filter words"><svg viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linejoin="round" aria-hidden="true"><rect x="5.5" y="5.5" width="8" height="8" rx="1.5"/><path d="M10.5 5.5v-2a1 1 0 0 0-1-1h-6a1 1 0 0 0-1 1v6a1 1 0 0 0 1 1h2"/></svg> Copy</button></div>
              In Gmail's search bar, open <strong>Show search options</strong> → paste into <strong>Has the words</strong> →
              <strong>Create filter</strong> → tick <strong>Forward it to</strong> your Snag address → <strong>Create filter</strong>.
              <div id="first-copy" class="confirm" role="status" aria-live="polite">Turns green when the first code email arrives through the filter.</div>
            </div></li>
          </ol>
        </div>
      </li>

      <li id="step3" class="step">
        <span class="mark" aria-hidden="true"><svg viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><path d="m3.5 8.5 3 3 6-7"/></svg></span>
        <h3>Auto-paste on matching sites <span class="badge state"></span></h3>
        <div class="step-body">
          <p>Snag can type the code straight into the sign-in page when the code came from that site: a GitHub code on github.com, never anywhere else. Codes are copied either way.</p>
          <div class="row center">
            <button type="button" id="autofill-on" class="btn primary">Turn on auto-paste</button>
            <button type="button" id="autofill-skip" class="btn outline">Not now</button>
          </div>
          <p class="hint">Chrome will ask to let Snag read the page you're on when a code arrives. You can turn it off any time in the extension's settings.</p>
        </div>
      </li>
    </ol>
  </section>

  <section class="panel" aria-labelledby="devices-title">
    <header>
      <h2 id="devices-title">Connected browsers</h2>
      <div class="actions"><span id="test-msg" class="hint" role="status" style="margin:0"></span><button type="button" id="send-test" class="btn outline sm">Send test code</button></div>
    </header>
    <div class="scroll"><table>
      <thead><tr><th scope="col">Name</th><th scope="col">Connected</th><th scope="col">Last seen</th><th scope="col"><span class="visually-hidden">Actions</span></th></tr></thead>
      <tbody id="devices"></tbody>
    </table></div>
  </section>

  <section class="panel" aria-labelledby="emails-title">
    <header><h2 id="emails-title">Recent emails</h2></header>
    <div class="scroll"><table>
      <thead><tr><th scope="col">Email</th><th scope="col">Status</th><th scope="col">Code</th><th scope="col">When</th></tr></thead>
      <tbody id="deliveries"></tbody>
    </table></div>
  </section>
  <p class="hint">"copy" is a forwarded copy Snag read for a code; "ignored" came from a sender that isn't yours. Only "partial" or "failed" (catch-all mode) raise alerts.</p>
</main>
<script src="/dashboard/app.js"></script>
</body>
</html>`;

/** Shown at /dashboard until Cloudflare Access is configured. Reveals nothing about the deployment. */
export const setupHtml = (host: string) => `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="color-scheme" content="dark">
<title>snag: finish setup</title>
<link rel="icon" href="${FAVICON}">
<style>${STYLE}
  ol.howto { margin: 0; padding: 1rem 1rem 1rem 2.25rem; display: grid; gap: 0.875rem; font-size: 13px; color: var(--fg-muted); }
  ol.howto strong { color: var(--fg); font-weight: 500; }
  ol.howto code { color: var(--fg); font-size: 12.5px; }
</style>
</head>
<body>
<header class="topbar"><span class="wordmark">${LOGO}snag</span></header>
<main>
  <div class="page-head">
    <h1>Finish setup</h1>
    <p>Snag is running. The dashboard stays locked until Cloudflare Access protects it, so only you can sign in.</p>
  </div>
  <section class="panel" aria-labelledby="access-title">
    <header><h2 id="access-title">Turn on Cloudflare Access</h2><span class="badge warning">Required</span></header>
    <ol class="howto">
      <li>In the <a href="https://dash.cloudflare.com/?to=/:account/workers-and-pages" target="_blank" rel="noopener noreferrer">Cloudflare dashboard</a>, open <strong>Workers &amp; Pages → snag → Settings → Domains &amp; Routes</strong>.</li>
      <li>Next to the address you're using (<code>${escapeHtml(host)}</code>), click <strong>Enable Cloudflare Access</strong>. For a custom domain, add a self-hosted Access application for it instead, with path <code>dashboard</code>.</li>
      <li>Click <strong>Manage Cloudflare Access</strong> and check that the policy only allows your own email address.</li>
      <li>Copy two values from the Access application: the <strong>Application Audience (AUD) tag</strong>, and your team domain (<code>yourteam.cloudflareaccess.com</code>, under <strong>Zero Trust → Settings</strong>).</li>
      <li>Back in <strong>snag → Settings → Variables and Secrets</strong>, add them as secrets <code>ACCESS_AUD</code> and <code>ACCESS_TEAM</code>, then reload this page.</li>
    </ol>
  </section>
  <p class="hint">Snag checks Access's signature itself as well, so the dashboard can't be opened by skipping Access.</p>
</main>
</body>
</html>`;

export const dashboardJs = (extensionId: string) => `"use strict";
const EXTENSION_ID = ${JSON.stringify(extensionId)};
const $ = (id) => document.getElementById(id);
const say = (t) => ($("pair-msg").textContent = t);
const when = (ms) => (ms ? new Date(ms).toLocaleString() : "never");

function cell(text, className) {
  const td = document.createElement("td");
  td.textContent = text ?? "";
  if (className) td.className = className;
  return td;
}

async function api(path, init = {}) {
  const res = await fetch("/dashboard/api" + path, { ...init, headers: { "content-type": "application/json", ...(init.headers || {}) } });
  if (!res.ok) throw new Error((await res.text()) || res.status);
  return res.status === 204 ? null : res.json();
}

const timers = new WeakMap();
document.addEventListener("click", async (e) => {
  const b = e.target.closest("button[data-copy]");
  if (!b) return;
  const tip = b.previousElementSibling;
  clearTimeout(timers.get(b));
  try {
    await navigator.clipboard.writeText($(b.dataset.copy).textContent.trim());
    tip.textContent = "Copied";
  } catch {
    tip.textContent = "Copy failed";
  }
  timers.set(b, setTimeout(() => (tip.textContent = ""), 2000));
});

function setStep(id, done, state) {
  const el = $(id);
  el.classList.toggle("done", done);
  el.querySelector(".state").textContent = state;
}

let waitingOnGmail = true;
function renderSteps(s) {
  // 1. A browser has used its key.
  const live = s.devices.filter((d) => d.lastSeen);
  setStep("step1", live.length > 0, live.length ? "Done: " + live.map((d) => d.name).join(", ") : "");

  // 2. Gmail's confirmation code, then the first real forwarded code email.
  // Open Gmail as the account that forwards, not whichever account is signed in first.
  if (s.forwarders[0]) $("gmail-settings").href = "https://mail.google.com/mail/?authuser=" + encodeURIComponent(s.forwarders[0]) + "#settings/fwdandpop";
  $("intake").textContent = s.intake[0] || "Not configured: set the INGEST_ADDRESSES secret";
  const c = s.confirmation;
  if (c) {
    const box = $("confirm");
    box.classList.add("ok");
    box.replaceChildren(c.code ? "\u2713 Gmail's code " : "\u2713 Gmail's confirmation ");
    if (c.code) box.append(Object.assign(document.createElement("strong"), { textContent: c.code }));
    box.append(" arrived " + when(c.at) + (c.forAccount ? " for " + c.forAccount : "") + ". ");
    if (c.code) box.append(live.length
      ? "It's on your clipboard: press Ctrl+V in Gmail's Verify box, then click Verify. "
      : "Type it into Gmail's Verify box. ");
    if (c.link) box.append(Object.assign(document.createElement("a"), {
      href: c.link, target: "_blank", rel: "noopener noreferrer", textContent: c.code ? "Or confirm with Gmail's link" : "Confirm with Gmail's link",
    }));
    if (!c.code && !c.link) box.replaceChildren("\u2713 Gmail's confirmation email arrived " + when(c.at) + ", but Snag couldn't find the code in it. Here it is:");
    if (!c.code && c.text) {
      const pre = document.createElement("pre");
      pre.className = "wrap";
      pre.textContent = c.text;
      box.append(pre);
    }
  }
  const first = s.deliveries.find((d) => d.status === "copy" && !/@google\.com$/i.test(d.from));
  if (first) {
    const box = $("first-copy");
    box.classList.add("ok");
    box.textContent = "\u2713 Working: " + (first.subject || "a code email") + " (from " + first.from + ") arrived through the filter " + when(first.at) + ".";
  }
  waitingOnGmail = !first;
  setStep("step2", !!first, first ? "Done" : c ? "Confirmation received" : "");

  // 3. Auto-paste: only the extension knows; it reports back when you return from its page.
  const pref = localStorage.getItem("snag-autofill");
  setStep("step3", pref === "on" || pref === "off", pref === "on" ? "On" : pref === "off" ? "Skipped" : "");
  $("autofill-on").textContent = pref === "on" ? "Change auto-paste" : "Turn on auto-paste";
  $("autofill-skip").hidden = pref === "on" || pref === "off";
}

// Chrome only lets an extension ask for site access on its own page, so this hops there and back.
$("autofill-on").addEventListener("click", () => {
  location.href = "chrome-extension://" + EXTENSION_ID + "/autofill.html#" + new URLSearchParams({ relay: location.origin }).toString();
});
$("autofill-skip").addEventListener("click", () => {
  localStorage.setItem("snag-autofill", "off");
  render();
});

async function render() {
  const s = await api("/state");
  renderSteps(s);
  $("devices").replaceChildren(...(s.devices.length ? s.devices.map((d) => {
    const tr = document.createElement("tr");
    tr.append(cell(d.name, "wrap"), cell(when(d.created), "time"), cell(d.lastSeen ? when(d.lastSeen) : "waiting for approval", "time"));
    const td = document.createElement("td");
    const b = Object.assign(document.createElement("button"), { type: "button", className: "btn ghost sm danger-text", textContent: "Disconnect" });
    b.setAttribute("aria-label", "Disconnect " + d.name);
    b.addEventListener("click", async () => {
      if (!confirm("Disconnect " + d.name + "? It stops receiving codes immediately.")) return;
      await api("/devices/" + encodeURIComponent(d.id), { method: "DELETE" });
      say("Disconnected " + d.name + ".");
      render();
    });
    td.className = "actions";
    td.append(b); tr.append(td);
    return tr;
  }) : [Object.assign(document.createElement("tr"), { innerHTML: '<td colspan="4" class="empty">No browsers connected yet.</td>' })]));

  $("deliveries").replaceChildren(...(s.deliveries.length ? s.deliveries.map((d) => {
    const tr = document.createElement("tr");
    const status = cell("");
    const tone = { delivered: "success", copy: "accent", partial: "warning", failed: "danger" }[d.status] || "";
    status.append(Object.assign(document.createElement("span"), { className: "badge " + tone, textContent: d.status }));
    const email = cell("", "email");
    email.append(
      Object.assign(document.createElement("div"), { className: "subject", textContent: d.subject || "(no subject)" }),
      Object.assign(document.createElement("div"), { className: "route", textContent: d.from + " \u2192 " + d.to }),
    );
    tr.append(email, status, cell(d.code || "\u2014", d.code ? "code" : "time"), cell(when(d.at), "time"));
    return tr;
  }) : [Object.assign(document.createElement("tr"), { innerHTML: '<td colspan="4" class="empty">No emails yet.</td>' })]));
}

$("pair").addEventListener("submit", async (e) => {
  e.preventDefault();
  const name = $("name").value.trim();
  if (!name) return $("name").focus();
  const button = e.submitter;
  button.disabled = true;
  try {
    const device = await api("/pair", { method: "POST", body: JSON.stringify({ name }) });
    // Same tab: the extension's page asks you to approve this server, sends a test code, and comes
    // back here. The key travels in the fragment, which browsers never send to a server.
    const url = "chrome-extension://" + EXTENSION_ID + "/pair.html#" +
      new URLSearchParams({ relay: location.origin, key: device.token, device: device.id }).toString();
    say("Opening Snag… If nothing happens, the Snag extension isn't installed in this browser (or needs reloading).");
    location.href = url;
    $("name").value = "";
  } catch (err) {
    say(err.message);
  } finally {
    button.disabled = false;
    render();
  }
});

// Back from the extension's approval page: show what happened.
(() => {
  const back = new URLSearchParams(location.hash.slice(1));
  if (back.has("autofill")) {
    const on = back.get("autofill") === "on";
    localStorage.setItem("snag-autofill", on ? "on" : "off");
    history.replaceState(null, "", location.pathname);
    $("banner").textContent = on
      ? "\u2713 Auto-paste is on. Codes go straight into the sign-in page when they came from that site."
      : "Auto-paste stays off. Codes are still copied to your clipboard.";
    $("banner").hidden = false;
    return;
  }
  if (!back.has("paired")) return;
  history.replaceState(null, "", location.pathname);
  const code = back.get("code");
  const banner = $("banner");
  banner.textContent = code
    ? "✓ This browser is connected. Test code " + code + " should be on your clipboard, with a notification."
    : "✓ This browser is connected.";
  banner.hidden = false;
  banner.focus?.();
})();

$("send-test").addEventListener("click", async () => {
  const msg = $("test-msg");
  try {
    const r = await api("/test", { method: "POST" });
    msg.textContent = r.delivered
      ? "Sent " + r.code + " to " + r.delivered + " connected browser" + (r.delivered === 1 ? "" : "s") + "."
      : "Sent " + r.code + ", but no browser is connected right now.";
  } catch (err) {
    msg.textContent = "Couldn't send: " + err.message;
  }
});

render().catch((err) => say("Couldn't load: " + err.message));
// Keep things current while the page is open; check often while waiting on Gmail.
let lastPoll = 0;
setInterval(() => {
  if (document.visibilityState !== "visible") return;
  if (Date.now() - lastPoll < (waitingOnGmail ? 3000 : 10000)) return;
  lastPoll = Date.now();
  render().catch(() => {});
}, 1000);
`;

function escapeHtml(s: string) {
  return s.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]!);
}
