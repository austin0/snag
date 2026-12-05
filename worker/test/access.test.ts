import { test, beforeEach } from "node:test";
import assert from "node:assert/strict";
import { resetAccessCache, verifyAccess } from "../src/access.ts";

const team = "yourteam.cloudflareaccess.com";
const aud = "aud-123";
const enc = (o: unknown) => Buffer.from(JSON.stringify(o)).toString("base64url");

const { publicKey, privateKey } = await crypto.subtle.generateKey(
  { name: "RSASSA-PKCS1-v1_5", modulusLength: 2048, publicExponent: new Uint8Array([1, 0, 1]), hash: "SHA-256" },
  true,
  ["sign", "verify"],
);
const jwk = { ...(await crypto.subtle.exportKey("jwk", publicKey)), kid: "k1" };
const fetcher = (async () => Response.json({ keys: [jwk] })) as typeof fetch;

async function sign(claims: Record<string, unknown>, header: Record<string, unknown> = { alg: "RS256", kid: "k1" }) {
  const body = `${enc(header)}.${enc(claims)}`;
  const sig = await crypto.subtle.sign("RSASSA-PKCS1-v1_5", privateKey, new TextEncoder().encode(body));
  return `${body}.${Buffer.from(sig).toString("base64url")}`;
}

const now = Date.now();
const good = { aud: [aud], email: "me@example.com", iss: `https://${team}`, exp: Math.floor(now / 1000) + 600 };
const opts = { team, aud, now, fetcher };

beforeEach(() => resetAccessCache());

test("valid token returns the email", async () => {
  assert.equal(await verifyAccess(await sign(good), opts), "me@example.com");
});
test("missing token", async () => {
  assert.equal(await verifyAccess(null, opts), null);
});
test("wrong audience (another Access app)", async () => {
  assert.equal(await verifyAccess(await sign({ ...good, aud: ["other"] }), opts), null);
});
test("expired", async () => {
  assert.equal(await verifyAccess(await sign({ ...good, exp: Math.floor(now / 1000) - 1 }), opts), null);
});
test("wrong issuer", async () => {
  assert.equal(await verifyAccess(await sign({ ...good, iss: "https://evil.cloudflareaccess.com" }), opts), null);
});
test("tampered claims", async () => {
  const [h, , s] = (await sign(good)).split(".");
  assert.equal(await verifyAccess(`${h}.${enc({ ...good, email: "attacker@x.com" })}.${s}`, opts), null);
});
test("alg none rejected", async () => {
  assert.equal(await verifyAccess(`${enc({ alg: "none", kid: "k1" })}.${enc(good)}.`, opts), null);
});
test("unknown key id", async () => {
  assert.equal(await verifyAccess(await sign(good, { alg: "RS256", kid: "nope" }), opts), null);
});
test("not configured fails closed", async () => {
  assert.equal(await verifyAccess(await sign(good), { ...opts, aud: "" }), null);
});
