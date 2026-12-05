import { test } from "node:test";
import assert from "node:assert/strict";
import { forwarderAllowed, gmailConfirmation, isIngest } from "../src/ingest.ts";

test("isIngest is exact and case-insensitive", () => {
  assert.equal(isIngest("Snag-ab12@EXAMPLE.com", ["snag-ab12@example.com"]), true);
  assert.equal(isIngest("snag-ab13@example.com", ["snag-ab12@example.com"]), false);
  assert.equal(isIngest("anything@example.com", []), false);
});

test("Gmail filter forwarding envelope is allowed", () => {
  const allowed = ["me@gmail.com"];
  assert.equal(forwarderAllowed("me+caf_=snag-ab12=example.com@gmail.com", allowed), true);
  assert.equal(forwarderAllowed("me@gmail.com", allowed), true);
  assert.equal(forwarderAllowed("ME+CAF_=x@GMAIL.COM", allowed), true);
});

test("strangers and look-alikes are refused", () => {
  const allowed = ["me@gmail.com"];
  assert.equal(forwarderAllowed("attacker@gmail.com", allowed), false);
  assert.equal(forwarderAllowed("me2+caf_=x@gmail.com", allowed), false);
  assert.equal(forwarderAllowed("mex@gmail.com", allowed), false);
  assert.equal(forwarderAllowed("me@gmail.com.evil.com", allowed), false);
  assert.equal(forwarderAllowed("me+caf_=x@evil.com", allowed), false);
  assert.equal(forwarderAllowed("me@gmail.com", []), false);
  assert.equal(forwarderAllowed("", allowed), false);
});

test("Gmail forwarding confirmation is recognised", () => {
  const c = gmailConfirmation(
    "forwarding-noreply@google.com",
    "(#562812345) Gmail Forwarding Confirmation - Receive Mail from me@gmail.com",
    "me@gmail.com has requested to automatically forward mail to your email address snag-ab12@example.com.\n" +
      "Confirmation code: 562812345\n\nTo allow me@gmail.com to automatically forward mail to your address, please click the link below to confirm the request:\n\n" +
      "https://mail-settings.google.com/mail/vf-%5BANGjdJ9abc%5D-abc123\n",
  );
  assert.equal(c?.code, "562812345");
  assert.equal(c?.link, "https://mail-settings.google.com/mail/vf-%5BANGjdJ9abc%5D-abc123");
  assert.equal(c?.forAccount, "me@gmail.com");
});

test("confirmation code from subject when body lacks it", () => {
  const c = gmailConfirmation("forwarding-noreply@google.com", "(#123456789) Gmail Forwarding Confirmation", "");
  assert.equal(c?.code, "123456789");
  assert.equal(c?.link, null);
});

test("lookalike sender or foreign link is not trusted", () => {
  assert.equal(gmailConfirmation("forwarding-noreply@google.com.evil.com", "(#123456789) x", "Confirmation code: 123456789"), null);
  const c = gmailConfirmation("forwarding-noreply@google.com", "x", "Confirmation code: 123456789 https://evil.com/mail/vf-1");
  assert.equal(c?.link, null);
});

test("2026 Gmail format: no code in subject, code in its own table cell, wrapped link", () => {
  const c = gmailConfirmation(
    "forwarding-noreply@google.com",
    "(Gmail Forwarding confirmation \u2013 Receive mail from me@gmail.com",
    "Confirmation code\n\n 731904256 \n\nTo confirm, open https://www.google.com/url?q=https://mail-settings.google.com/mail/vf-xyz&sa=D",
  );
  assert.equal(c?.code, "731904256");
  assert.equal(c?.link, "https://mail-settings.google.com/mail/vf-xyz");
  assert.equal(c?.forAccount, "me@gmail.com");
});

test("unrecognised Gmail confirmation still surfaces its text", () => {
  const c = gmailConfirmation("forwarding-noreply@google.com", "Something new", "Totally new wording, no number here.");
  assert.ok(c);
  assert.equal(c.code, null);
  assert.match(c.text, /Totally new wording/);
});
