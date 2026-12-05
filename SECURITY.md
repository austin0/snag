# Security

## Reporting a vulnerability

Please report security problems privately, not in a public issue. Use
[**Report a vulnerability**](https://github.com/austin0/snag/security/advisories/new) on this
repository's Security tab.

Include what you found, how to reproduce it, and what an attacker could do with it. You should get a
reply within a week.

## Scope

Snag is self-hosted, so each deployment is run by whoever deployed it. Report problems in the code
here. Problems with one particular deployment belong with its operator.

Only the latest commit on `main` is supported.

## How Snag is protected

- **The dashboard** sits behind Cloudflare Access, and the Worker verifies Access's signed token
  itself (issuer, audience, expiry, signature). Without Access configured it shows only setup steps.
- **The code feed** (`/ws`, `/latest`, `/deliveries`, `/test`) needs a key. Each browser gets its
  own, minted on the dashboard, stored only as a SHA-256 hash, and revocable there. Unused keys
  expire after 15 minutes.
- **Connecting a browser** hands the key over in a URL fragment, which is never sent to a server,
  and the extension saves nothing until you confirm the server's address.
- **Forwarded copies** are only read when Gmail's envelope shows they came from an address in
  `FORWARDERS`; anything else is logged as ignored.
- **Auto-fill** only types a code into a page whose site matches the email's sender, or a pairing
  you approved, and never overwrites something you typed.
