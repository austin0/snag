# Self-hosting Snag

This guide takes you from a Cloudflare account to sign-in codes landing on your clipboard. Allow
about 10 minutes.

Everything runs in your own Cloudflare account. There's no Snag service to sign up for.

## What you need

| | |
|---|---|
| **A Cloudflare account** | The free plan is enough: Snag uses Workers, Durable Objects, Email Routing and Access, which all have free tiers that cover one person many times over. |
| **A domain on that account with Email Routing turned on** | Snag only needs one address on it. If the domain already uses Email Routing (a catch-all, other addresses), nothing about that changes. |
| **Gmail, Outlook or iCloud** | Anywhere that can forward matching emails with a filter or rule. |
| **Chrome** (or another Chromium browser) | For the extension. |

## 1. Deploy

Pick a private, hard-to-guess address for Snag on your domain, for example
`snag-k3x9q2@yourdomain.com`. Anyone who knows it could send Snag email, so treat it like a
password (Snag ignores anything not forwarded by you, but there's no reason to make it easy).

### Option A: the button

[![Deploy to Cloudflare](https://deploy.workers.cloudflare.com/button)](https://deploy.workers.cloudflare.com/?url=https://github.com/austin0/snag/tree/main/worker)

Cloudflare copies the repository into your GitHub account and deploys the Worker. The form asks for
two secrets:

| Secret | Value |
|---|---|
| `INGEST_ADDRESSES` | The private address you picked. |
| `FORWARDERS` | The inbox that will forward to it, e.g. `you@gmail.com`. |

### Option B: the command line

```sh
git clone https://github.com/austin0/snag.git
cd snag/worker
npm install
npx wrangler login
npx wrangler deploy

npx wrangler secret put INGEST_ADDRESSES   # snag-k3x9q2@yourdomain.com
npx wrangler secret put FORWARDERS         # you@gmail.com
```

Either way you end up with a Worker called `snag` at `https://snag.<your-subdomain>.workers.dev`.

## 2. Route the private address to Snag

Cloudflare dashboard → your domain → **Email → Email Routing → Routing rules → Create address**.
Enter your private address and choose **Send to a Worker → snag**.

A rule for one address takes priority over the domain's catch-all, so the rest of the domain's mail
is unaffected.

## 3. Lock the dashboard with Cloudflare Access

Open `https://snag.<your-subdomain>.workers.dev/dashboard`. Until Access is on, it shows a
**Finish setup** page instead of the dashboard, with these steps:

1. **Workers & Pages → snag → Settings → Domains & Routes**, then **Enable Cloudflare Access** next
   to `workers.dev`.
2. **Manage Cloudflare Access** and check the policy only allows your own email address.
3. Copy the application's **Audience (AUD) tag** and your team domain
   (`yourteam.cloudflareaccess.com`, under **Zero Trust → Settings**).
4. Add them as secrets `ACCESS_AUD` and `ACCESS_TEAM` under **snag → Settings → Variables and
   Secrets** (or `npx wrangler secret put …`).

Reload `/dashboard` and sign in. Snag verifies Access's signed token itself too, so the dashboard
can't be opened by going around Access.

### Optional: your own domain

Add to `worker/wrangler.jsonc` in your copy of the repository, and deploy again:

```jsonc
"routes": [{ "pattern": "snag.yourdomain.com", "custom_domain": true }]
```

Then protect it with a self-hosted Access application for `snag.yourdomain.com`, path `dashboard`,
and use that application's AUD tag.

## 4. Install the extension and connect

1. Download `snag-extension-*.zip` from the
   [latest release](https://github.com/austin0/snag/releases/latest) and unzip it.
2. `chrome://extensions` → turn on **Developer mode** → **Load unpacked** → choose the unzipped
   folder.
3. Open the extension's settings, enter your Snag address and click **Open the dashboard**.

From there the dashboard's checklist takes over.

## 5. Follow the dashboard's checklist

1. **Connect this browser.** Name it and click **Connect**. Snag asks you to approve your server,
   sends a test code to your clipboard, and brings you back. Do the same in each browser you use.
2. **Forward code emails.** Add your private address as a forwarding address in Gmail. Gmail emails
   Snag a confirmation code, which lands on your clipboard: paste it into Gmail's **Verify** box.
   Gmail then switches on forwarding of **all** your mail to Snag by itself (a pink "You are
   forwarding your emails" banner appears): set it back to **Disable forwarding** and **Save
   Changes**. Then create the filter with the words the dashboard gives you, so only code emails
   are forwarded. The step turns green when the
   first code email arrives through the filter.
3. **Auto-paste** (optional). Lets Snag type codes into the sign-in page when the code came from
   that site.

Gmail only lets a filter forward to an address that has confirmed it, which is why the address is
added before the filter.

## Updating

If you used the button, your copy of the repository deploys on every push: sync it with this
repository on GitHub (**Sync fork**, or pull and push). From the command line, `git pull` and
`npx wrangler deploy`.

For the extension, download the new release, replace the folder's contents and click **Reload** on
`chrome://extensions`.

## Troubleshooting

| Symptom | Check |
|---|---|
| Gmail's confirmation never shows on the dashboard | The routing rule in step 2 points at the `snag` Worker, and the address matches `INGEST_ADDRESSES` exactly. Cloudflare's **Email → Activity log** shows whether it arrived. |
| Emails show as **ignored** | They weren't forwarded by an address in `FORWARDERS`. |
| A code email arrives but no code is found | Add the email as a case in `worker/test/extract.test.ts` and open an issue or pull request. |
| `/dashboard` says it isn't behind Access | You're on an address Access doesn't protect, or `ACCESS_AUD` is from a different Access application. |
| The extension says offline | Open its popup and click **Reconnect**; check the browser is still listed on the dashboard. |
