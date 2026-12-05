import { test } from "node:test";
import assert from "node:assert/strict";
import { forwardAll } from "../src/deliver.ts";

// A fake email whose forward() fails for the listed destinations.
function message(failing: string[] = []) {
  const forwarded: string[] = [];
  return {
    forwarded,
    async forward(to: string) {
      if (failing.includes(to)) throw new Error(`550 rejected by ${to}`);
      forwarded.push(to);
    },
  };
}

test("no destination throws (temporary failure, sender retries)", async () => {
  await assert.rejects(forwardAll(message(), []), /FORWARD_TO is not set/);
});

test("single destination delivered", async () => {
  const m = message();
  assert.deepEqual(await forwardAll(m, ["gmail"]), { status: "delivered", failures: [] });
  assert.deepEqual(m.forwarded, ["gmail"]);
});

test("single destination failing is failed", async () => {
  const r = await forwardAll(message(["gmail"]), ["gmail"]);
  assert.equal(r.status, "failed");
  assert.deepEqual(r.failures, [{ destination: "gmail", error: "550 rejected by gmail" }]);
});

test("primary fails, backup takes it: partial, still delivered somewhere", async () => {
  const m = message(["gmail"]);
  const r = await forwardAll(m, ["gmail", "backup"]);
  assert.equal(r.status, "partial");
  assert.deepEqual(m.forwarded, ["backup"]);
});

test("both fail: failed", async () => {
  const r = await forwardAll(message(["gmail", "backup"]), ["gmail", "backup"]);
  assert.equal(r.status, "failed");
  assert.equal(r.failures.length, 2);
});

test("a non-Error rejection is still reported", async () => {
  const r = await forwardAll({ forward: () => Promise.reject("boom") }, ["gmail"]);
  assert.deepEqual(r.failures, [{ destination: "gmail", error: "boom" }]);
});
