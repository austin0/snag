import { test } from "node:test";
import assert from "node:assert/strict";
import { extractCode, htmlToText } from "../src/extract.ts";

const cases: [string, string, string, string | null][] = [
  ["google", "G-482913 is your Google verification code", "", "482913"],
  ["subject only digits", "Your Amazon OTP", "123456 is your Amazon OTP. Do not share it.", "123456"],
  [
    "github device",
    "[GitHub] Please verify your device",
    "Hey!\n\nA sign in attempt requires further verification.\n\nVerification code: 849302\n\nIf you did not attempt to sign in, change your password.\n\nThanks,\nThe GitHub Team\nGitHub, Inc. 88 Colin P Kelly Jr Street San Francisco, CA 94107",
    "849302",
  ],
  [
    "code on own line among numbers",
    "Your sign-in code",
    "Order #554433 from 2025\n\nUse this code to sign in:\n\n731 904\n\nThis code expires in 10 minutes. Call +44 20 7946 0958 for help.",
    "731904",
  ],
  [
    "alphanumeric",
    "Confirm your email",
    "Enter the confirmation code below:\n\nK7Q2MX\n\nhttps://example.com/verify?token=99887766",
    "K7Q2MX",
  ],
  ["4 digit pin", "Your login PIN", "Your PIN is 4821. It expires in 5 minutes.", "4821"],
  ["8 digit", "Microsoft account security code", "Security code: 12345678", "12345678"],
  [
    "newsletter ignored",
    "Black Friday: 40% off everything",
    "Save $120 on 2025 models. Offer ends 30 November. Unsubscribe at https://x.com/u/123456",
    null,
  ],
  ["receipt ignored", "Your receipt from Acme", "Total £45.99. Order 99887766. Thanks for shopping.", null],
];

for (const [name, subject, body, want] of cases) {
  test(name, () => assert.equal(extractCode(subject, body), want));
}

test("html bodies", () => {
  const html =
    '<html><head><style>.x{width:600px}</style></head><body><p>Your verification code is</p><div style="font-size:32px"><b>402 117</b></div><p>Valid for 600 seconds.</p></body></html>';
  assert.equal(extractCode("Verify your account", htmlToText(html)), "402117");
});
