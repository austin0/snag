// Runs findOrFill() against real pages in headless Chrome, and the site-matching helpers in Node.
// Usage: node extension-tests/autofill.test.mjs
import { test } from "node:test";
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { findOrFill, senderSite, siteOf } from "../extension/autofill.js";

const CHROME = process.env.CHROME || "google-chrome";
const dir = mkdtempSync(join(tmpdir(), "autofill-"));

// Each fixture: page body, expected result, and the field values expected afterwards.
const fixtures = {
  "one-time-code hint": ['<input id="a" autocomplete="one-time-code">', { found: true, filled: true, kind: "single" }, { a: "482913" }],
  "named otp": ['<input id="a" name="otp" type="tel">', { found: true, filled: true, kind: "single" }, { a: "482913" }],
  "label text": ['<label for="a">Enter the 6-digit verification code</label><input id="a">', { found: true, filled: true, kind: "single" }, { a: "482913" }],
  "split boxes": [
    [0, 1, 2, 3, 4, 5].map((i) => `<div><input id="b${i}" maxlength="1"></div>`).join(""),
    { found: true, filled: true, kind: "split" },
    { b0: "4", b1: "8", b2: "2", b3: "9", b4: "1", b5: "3" },
  ],
  "zip and promo only": ['<input id="a" name="zip"><input id="b" placeholder="Promo code">', { found: false, filled: false, kind: null }, { a: "", b: "" }],
  "plain login form": ['<input id="a" type="email" name="email"><input id="b" type="password" name="password">', { found: false, filled: false, kind: null }, { a: "", b: "" }],
  "already typed": ['<input id="a" autocomplete="one-time-code" value="12">', { found: true, filled: false, kind: "not-empty" }, { a: "12" }],
  "hidden decoy": ['<input id="h" name="otp" style="display:none"><input id="a" name="verification_code">', { found: true, filled: true, kind: "single" }, { h: "", a: "482913" }],
  "phone area code": ['<input id="a" name="area_code"><input id="b" name="mobile">', { found: false, filled: false, kind: null }, { a: "", b: "" }],
};

function runPage(body) {
  const file = join(dir, `p${Math.random().toString(36).slice(2)}.html`);
  // Records whether an "input" event fired, as React/Vue rely on it.
  writeFileSync(file, `<!doctype html><body>${body}<pre id="out"></pre><script>
    let inputEvents = 0; document.addEventListener("input", () => inputEvents++, true);
    const findOrFill = ${findOrFill.toString()};
    const result = findOrFill("482913", "fill");
    const values = Object.fromEntries([...document.querySelectorAll("input")].map((i) => [i.id, i.value]));
    document.getElementById("out").textContent = JSON.stringify({ result, values, inputEvents });
  </script></body>`);
  const html = execFileSync(CHROME, ["--headless=new", "--disable-gpu", "--no-sandbox", "--dump-dom", `file://${file}`], { encoding: "utf8", stdio: ["ignore", "pipe", "ignore"] });
  const json = html.match(/<pre id="out">([^<]*)<\/pre>/)[1].replace(/&quot;/g, '"').replace(/&amp;/g, "&");
  return JSON.parse(json);
}

for (const [name, [body, want, values]] of Object.entries(fixtures)) {
  test(`page: ${name}`, () => {
    const got = runPage(body);
    assert.deepEqual(got.result, want);
    for (const [id, v] of Object.entries(values)) assert.equal(got.values[id], v, `#${id}`);
    if (want.filled) assert.ok(got.inputEvents > 0, "input event fired");
  });
}

test("find mode never fills", () => {
  const html = '<input id="a" autocomplete="one-time-code">';
  const file = join(dir, "find.html");
  writeFileSync(file, `<!doctype html><body>${html}<pre id="out"></pre><script>
    const findOrFill = ${findOrFill.toString()};
    const r = findOrFill("482913", "find");
    document.getElementById("out").textContent = JSON.stringify({ r, v: document.getElementById("a").value });
  </script></body>`);
  const out = execFileSync(CHROME, ["--headless=new", "--disable-gpu", "--no-sandbox", "--dump-dom", `file://${file}`], { encoding: "utf8", stdio: ["ignore", "pipe", "ignore"] });
  const got = JSON.parse(out.match(/<pre id="out">([^<]*)<\/pre>/)[1].replace(/&quot;/g, '"'));
  assert.deepEqual(got, { r: { found: true, filled: false, kind: "single" }, v: "" });
});

test("siteOf", () => {
  assert.equal(siteOf("github.com"), "github.com");
  assert.equal(siteOf("accounts.google.com"), "google.com");
  assert.equal(siteOf("www.amazon.co.uk"), "amazon.co.uk");
  assert.equal(siteOf("login.live.com"), "live.com");
  assert.equal(siteOf("a.b.example.org."), "example.org");
});

test("senderSite", () => {
  assert.equal(senderSite("noreply@github.com"), "github.com");
  assert.equal(senderSite("account-security-noreply@accountprotection.microsoft.com"), "microsoft.com");
  assert.equal(senderSite("snag"), "");
});
