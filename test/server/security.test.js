"use strict";

const { test, before, after } = require("node:test");
const assert = require("node:assert/strict");
const path = require("node:path");
const { startTestServer } = require("./helpers");
const { resolveInside } = require("../../src/server/security");

let app;
before(async () => { app = await startTestServer(); });
after(() => app.close());

test("answers requests addressed to localhost", async () => {
  const res = await app.request("GET", "/api/worlds");
  assert.equal(res.status, 200);
});

test("rejects other host names (DNS rebinding)", async () => {
  const res = await app.request("GET", "/api/worlds", { headers: { host: "evil.example.com" } });
  assert.equal(res.status, 403);
});

test("rejects state-changing requests from another origin (CSRF)", async () => {
  const res = await app.json("POST", "/api/worlds", { name: "Hacked" }, { origin: "http://evil.example.com" });
  assert.equal(res.status, 403);
});

test("rejects requests the browser marks cross-site", async () => {
  const res = await app.json("POST", "/api/worlds", { name: "Hacked" }, { "sec-fetch-site": "cross-site" });
  assert.equal(res.status, 403);
});

test("accepts same-origin state-changing requests", async () => {
  const origin = `http://localhost:${app.port}`;
  const res = await app.json("POST", "/api/worlds", { name: "Fine" }, { origin, "sec-fetch-site": "same-origin" });
  assert.equal(res.status, 200);
});

test("sends security headers on every response", async () => {
  for (const url of ["/", "/api/worlds", "/nope"]) {
    const { headers } = await app.request("GET", url);
    assert.match(headers["content-security-policy"], /script-src 'self'/);
    assert.equal(headers["x-content-type-options"], "nosniff");
    assert.equal(headers["x-frame-options"], "DENY");
    assert.equal(headers["referrer-policy"], "no-referrer");
  }
});

test("the content security policy forbids inline scripts and plugins", async () => {
  const { headers } = await app.request("GET", "/");
  const policy = headers["content-security-policy"];
  assert.doesNotMatch(policy, /script-src[^;]*unsafe-inline/);
  assert.match(policy, /object-src 'none'/);
  assert.match(policy, /frame-ancestors 'none'/);
});

test("unknown paths are 404 and wrong methods are 405", async () => {
  assert.equal((await app.request("GET", "/nothing-here")).status, 404);
  assert.equal((await app.request("DELETE", "/api/worlds")).status, 405);
});

test("path traversal attempts never reach other files", async () => {
  const attempts = ["/js/../../server.js", "/js/%2e%2e/%2e%2e/server.js", "/images/..%2f..%2fserver.js", "/icons/..%2f..%2fserver.js"];
  for (const url of attempts) {
    const res = await app.request("GET", url);
    assert.ok([403, 404].includes(res.status), `${url} gave ${res.status}`);
    assert.doesNotMatch(res.text, /createApp/);
  }
});

test("resolveInside refuses to leave its base folder", () => {
  assert.throws(() => resolveInside("/data/images", "..", "secret"), { status: 403 });
  assert.throws(() => resolveInside("/data/images", "/etc/passwd"), { status: 403 });
  // path.resolve gives the separators of whichever system runs the test.
  assert.equal(resolveInside("/data/images", "a", "b.png"), path.resolve("/data/images/a/b.png"));
});
