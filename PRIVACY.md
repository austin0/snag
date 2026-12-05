# Privacy policy

Snag is software you run yourself. There is no Snag service: the developer never receives, stores or
sees your data.

## What the Snag server (your Cloudflare Worker) stores

- For each email it receives: when it arrived, sender, recipient, subject, delivery status and the
  code it found. The last 500 are kept, in your own Cloudflare account. Email bodies are read to
  find the code and are not stored, except Gmail's forwarding confirmation email, which is kept so
  the dashboard can show it while you set up.
- A name and a hashed key for each browser you connect.

## What the Chrome extension stores and sends

- Your Snag server's address and this browser's key, in the browser's local extension storage.
- The last 10 codes with their sender, recipient and subject, so the popup can show them.
- Your auto-fill setting and the sites you approved for it, in Chrome sync storage.

The extension only connects to the Snag server you set up. It does not collect browsing history or
analytics. If you turn on auto-fill, it looks at the page in front of you only at the moment a code
arrives, to find the code box, and sends nothing about that page anywhere.

## Third parties

None, apart from the services you choose to run Snag on: Cloudflare (hosting, email and Access) and
your email provider (which forwards the copies).
