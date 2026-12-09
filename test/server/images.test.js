"use strict";

const { test, before, after } = require("node:test");
const assert = require("node:assert/strict");
const { startTestServer, TINY_PNG } = require("./helpers");

let app;
let worldId;
before(async () => {
  app = await startTestServer();
  worldId = JSON.parse((await app.json("POST", "/api/worlds", { name: "Pictures" })).text).id;
});
after(() => app.close());

const upload = (type, body, url = `/api/worlds/${worldId}/images`) =>
  app.request("POST", url, { headers: { "content-type": type }, body });

test("stores a real image and serves it back with safe headers", async () => {
  const res = await upload("image/png", TINY_PNG);
  assert.equal(res.status, 200);
  const { file } = JSON.parse(res.text);
  assert.match(file, /^[a-f0-9]{16}\.png$/);

  const served = await app.request("GET", `/images/${worldId}/${file}`);
  assert.equal(served.status, 200);
  assert.equal(served.headers["content-type"], "image/png");
  assert.equal(served.headers["x-content-type-options"], "nosniff");
  assert.deepEqual(served.buffer, TINY_PNG);
});

test("lists and deletes images", async () => {
  const { file } = JSON.parse((await upload("image/png", TINY_PNG)).text);
  const list = JSON.parse((await app.request("GET", `/api/worlds/${worldId}/images`)).text).images;
  assert.ok(list.some((image) => image.file === file && image.size === TINY_PNG.length));

  assert.equal((await app.request("DELETE", `/api/worlds/${worldId}/images/${file}`)).status, 200);
  assert.equal((await app.request("GET", `/images/${worldId}/${file}`)).status, 404);
});

test("rejects types that are not pictures", async () => {
  assert.equal((await upload("text/html", "<script>alert(1)</script>")).status, 415);
  assert.equal((await upload("image/svg+xml", "<svg onload=alert(1)/>")).status, 415);
});

test("rejects files that only claim to be images", async () => {
  assert.equal((await upload("image/png", "<script>alert(1)</script> not a png at all")).status, 415);
  assert.equal((await upload("image/jpeg", TINY_PNG)).status, 415);
});

test("rejects uploads over the size limit", async () => {
  const small = await startTestServer({ limits: { imageBytes: 20 } });
  try {
    const id = JSON.parse((await small.json("POST", "/api/worlds", { name: "W" })).text).id;
    const res = await small.request("POST", `/api/worlds/${id}/images`, { headers: { "content-type": "image/png" }, body: TINY_PNG });
    assert.equal(res.status, 413);
  } finally { await small.close(); }
});

test("uploads to unknown worlds fail", async () => {
  assert.equal((await upload("image/png", TINY_PNG, "/api/worlds/aaaaaaaaaaaa/images")).status, 404);
});

test("refuses delete requests with odd file names", async () => {
  assert.equal((await app.request("DELETE", `/api/worlds/${worldId}/images/..%2f..%2fworld.json`)).status, 404);
  assert.equal((await app.request("DELETE", `/api/worlds/${worldId}/images/notahexname.png`)).status, 404);
});

test("theme backgrounds can be uploaded and removed", async () => {
  const res = await upload("image/png", TINY_PNG, "/api/backgrounds");
  const { file } = JSON.parse(res.text);
  const served = await app.request("GET", `/custom-backgrounds/${file}`);
  assert.equal(served.status, 200);
  assert.equal((await app.request("DELETE", `/api/backgrounds/${file}`)).status, 200);
  assert.equal((await app.request("GET", `/custom-backgrounds/${file}`)).status, 404);
});
