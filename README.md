<h1 align="center">snag</h1>

<p align="center">
  <b>Sign-in codes from your email, straight to your clipboard.</b><br>
  Self-hosted on Cloudflare, with a Chrome extension. No more switching Gmail accounts to find a code.
</p>

<p align="center">
  <a href="docs/self-hosting.md">Self-hosting guide</a> ·
  <a href="#how-it-works">How it works</a> ·
  <a href="#auto-paste">Auto-paste</a> ·
  <a href="PRIVACY.md">Privacy</a>
</p>

<p align="center">
  <a href="https://deploy.workers.cloudflare.com/?url=https://github.com/austin0/snag/tree/main/worker"><img src="https://deploy.workers.cloudflare.com/button" alt="Deploy to Cloudflare"></a>
</p>

<p align="center">
  <img src="docs/images/dashboard.png" alt="The Snag dashboard: a setup checklist with every step done, two connected browsers, and recent code emails from GitHub, Microsoft and Amazon" width="760">
</p>

Sign in somewhere, and the code it emails you is on your clipboard a few seconds later, with a
notification saying which account it was for. If the sign-in page is open in front of you, Snag can
type it in for you.

It runs as one Cloudflare Worker in your own account, on Cloudflare's free plan. Nothing goes
anywhere else.

## How it works

```
Gmail ──filter forwards a copy──▶ snag-k3x9q2@yourdomain.com ──▶ Snag Worker
                                                                     │ WebSocket
                                         Chrome extension ◀──────────┘
                                         clipboard · notification · auto-paste
```

- Your inbox keeps receiving everything as normal. A filter forwards a **copy** of code emails to a
  private address that Snag reads. Snag is never in the path of your real email, so it can't lose
  any.
- Snag finds the code and pushes it to every browser you've connected, over a WebSocket kept open
  by the extension.
- Copies are only accepted when your own inbox forwarded them; anything else sent to the address
  is ignored.

To run your own, press **Deploy to Cloudflare** above. The
**[self-hosting guide](docs/self-hosting.md)** covers the rest: routing the address, turning on
Cloudflare Access for the dashboard, and installing the extension. The dashboard then walks you
through connecting your browser and setting up Gmail, ticking each step off as it happens.

## Features

| | |
|---|---|
| **Clipboard** | Each code is copied the moment it arrives, with a notification. The popup keeps the last 10; click one to copy it again. |
| **Auto-paste** | Optional. Types the code into the sign-in page when the code came from that site. |
| **Every account** | Works for any account whose email reaches an inbox you can filter, including addresses on your own domains. |
| **Several browsers** | Each browser gets its own key, listed on the dashboard and revocable there. |
| **No copying keys** | Connect a browser from the dashboard in two clicks; Snag sends a test code to prove it works. |
| **Private** | Your Cloudflare account, your data. The dashboard is behind Cloudflare Access. |

## Auto-paste

Turn it on from the dashboard's last setup step or the extension's settings. Chrome asks for
permission to read sites; turning it off removes that permission again. When a code arrives:

- If the tab in front of you belongs to the sender (a GitHub code on github.com, an Amazon code on
  amazon.co.uk), the code goes into its code box. Single fields and split one-digit boxes both
  work, and a box you've already typed in is never overwritten.
- If the sender uses a different domain (Microsoft emails from `microsoft.com` while you sign in on
  `live.com`), the notification offers **Fill on live.com and remember**. Approved pairings are
  listed, and removable, in settings.
- The code is always copied too.

## Catch-all mode

For a domain you control, Snag can instead sit in front of its catch-all: every email to the domain
goes to Snag, which forwards it to your inbox first (and a backup inbox, if set) and then reads it.
Codes arrive before your inbox has them, but Snag is then in the delivery path, so it's built not
to lose mail:

- It forwards first. Reading, logging and alerts happen afterwards and can't fail the email.
- If no inbox accepts a message, Cloudflare tells the sender to retry later (a temporary `4xx`),
  which senders do for days. It never bounces mail.
- Anything that didn't reach every inbox raises a Chrome alert that stays until dismissed.

Set `FORWARD_TO` (and optionally `BACKUP_TO`) and point the domain's catch-all at the `snag`
Worker. Roll back by pointing it at your inbox again. Copy mode, above, is simpler and safer for
most people.

## API

The code feed takes a browser's key, or the optional `AUTH_TOKEN` secret, as
`Authorization: Bearer <key>` (the WebSocket takes it as a subprotocol).

| Route | What |
|---|---|
| `GET /ws` | WebSocket feed of `hello`, `code` and `alert` messages |
| `GET /latest` | The most recent code |
| `GET /deliveries?limit=50` | Every email Snag saw, newest first (the last 500 are kept) |
| `POST /test` | Send a test code to every connected browser |
| `/dashboard` | The web dashboard, behind Cloudflare Access |

## Development

```sh
npm test                          # Worker tests, then auto-paste tests in headless Chrome
cd worker
cp .dev.vars.example .dev.vars
npx wrangler dev                  # POST raw mail to /cdn-cgi/handler/email?from=…&to=…
```

Load `extension/` unpacked in Chrome to work on the extension. Code extraction is heuristic
(`worker/src/extract.ts`): if a sender's code is missed or wrong, add the email as a case in
`worker/test/extract.test.ts`.

Releases: bump `version` in `extension/manifest.json`, then push a matching tag (`v0.2.0`). The
release workflow attaches the extension as a zip.

## License

[MIT](LICENSE). Security reports: see [SECURITY.md](SECURITY.md).
