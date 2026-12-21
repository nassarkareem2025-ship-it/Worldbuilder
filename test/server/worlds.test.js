"use strict";

const { test, before, after } = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const { startTestServer } = require("./helpers");

let app;
before(async () => { app = await startTestServer(); });
after(() => app.close());

const createWorld = async (name = "Test World") => JSON.parse((await app.json("POST", "/api/worlds", { name })).text);
const card = (overrides = {}) => ({ id: "c1", type: "note", title: "A card", sections: [], ...overrides });

test("creates, lists, renames and deletes a world", async () => {
  const world = await createWorld("Alpha");
  assert.match(world.id, /^[a-f0-9]{12}$/);
  assert.equal(world.cardCount, 0);

  const list = JSON.parse((await app.request("GET", "/api/worlds")).text);
  assert.ok(list.some((w) => w.id === world.id));

  const renamed = JSON.parse((await app.json("PATCH", `/api/worlds/${world.id}`, { name: "Beta" })).text);
  assert.equal(renamed.name, "Beta");

  assert.equal((await app.request("DELETE", `/api/worlds/${world.id}`)).status, 200);
  assert.equal((await app.request("GET", `/api/worlds/${world.id}`)).status, 404);
});

test("rejects bad world names", async () => {
  for (const name of ["", "   ", "x".repeat(81), 42, null]) {
    assert.equal((await app.json("POST", "/api/worlds", { name })).status, 400, JSON.stringify(name));
  }
});

test("rejects invalid JSON and wrong content types", async () => {
  const badJson = await app.request("POST", "/api/worlds", { headers: { "content-type": "application/json" }, body: "{nope" });
  assert.equal(badJson.status, 400);
  const wrongType = await app.request("POST", "/api/worlds", { headers: { "content-type": "text/plain" }, body: '{"name":"x"}' });
  assert.equal(wrongType.status, 400);
});

test("unknown or malformed world ids are 404", async () => {
  assert.equal((await app.request("GET", "/api/worlds/aaaaaaaaaaaa")).status, 404);
  assert.equal((await app.request("GET", "/api/worlds/..%2f..%2fetc")).status, 404);
});

test("saves and returns cards", async () => {
  const world = await createWorld();
  const cards = [card(), card({ id: "c2", title: "Second" })];
  assert.equal((await app.json("PUT", `/api/worlds/${world.id}/cards`, cards)).status, 200);
  assert.deepEqual(JSON.parse((await app.request("GET", `/api/worlds/${world.id}/cards`)).text), cards);
  assert.equal(JSON.parse((await app.request("GET", `/api/worlds/${world.id}`)).text).cardCount, 2);
});

test("rejects malformed cards", async () => {
  const world = await createWorld();
  const url = `/api/worlds/${world.id}/cards`;
  const bad = [{}, [null], [{ id: "", type: "x", title: "t" }], [{ id: "a", type: "", title: "t" }], [{ id: "a", type: "x", title: 5 }], "text"];
  for (const body of bad) assert.equal((await app.json("PUT", url, body)).status, 400, JSON.stringify(body));
});

test("rejects too many cards", async () => {
  const small = await startTestServer({ limits: { cardCount: 2 } });
  try {
    const world = JSON.parse((await small.json("POST", "/api/worlds", { name: "W" })).text);
    const res = await small.json("PUT", `/api/worlds/${world.id}/cards`, [card({ id: "1" }), card({ id: "2" }), card({ id: "3" })]);
    assert.equal(res.status, 400);
  } finally { await small.close(); }
});

test("saves tabs and documents, and validates them", async () => {
  const world = await createWorld();
  const tabs = `/api/worlds/${world.id}/workspaces`;
  assert.equal((await app.request("GET", tabs)).text, "null");
  assert.equal((await app.json("PUT", tabs, { active: "a", list: [] })).status, 200);
  assert.equal((await app.json("PUT", tabs, [1, 2])).status, 400);

  const docs = `/api/worlds/${world.id}/docs`;
  assert.equal((await app.json("PUT", docs, [{ id: "d1", title: "Doc", html: "<p>Hi</p>" }])).status, 200);
  assert.equal(JSON.parse((await app.request("GET", docs)).text)[0].title, "Doc");
  assert.equal((await app.json("PUT", docs, [{ title: "no id" }])).status, 400);
  assert.equal((await app.json("PUT", docs, { not: "an array" })).status, 400);
});

test("rejects bodies over the size limit", async () => {
  const small = await startTestServer({ limits: { jsonBodyBytes: 200 } });
  try {
    const res = await small.json("POST", "/api/worlds", { name: "x".repeat(500) });
    assert.equal(res.status, 413);
  } finally { await small.close(); }
});

test("keeps one backup per day of the world as it was before the first save", async () => {
  const world = await createWorld("Backed up");
  await app.json("PUT", `/api/worlds/${world.id}/cards`, [card()]);
  await app.json("PUT", `/api/worlds/${world.id}/cards`, [card(), card({ id: "c2" })]);
  const backups = fs.readdirSync(path.join(app.dataDir, "backups")).filter((f) => f.startsWith(world.id));
  assert.equal(backups.length, 1);
});

test("error responses never leak internals", async () => {
  const res = await app.request("GET", "/api/worlds/aaaaaaaaaaaa");
  assert.doesNotMatch(res.text, /ENOENT|\/tmp|at .*\.js/);
});

test("accepts a card position and rejects a bad one", async () => {
  const world = await createWorld();
  const url = `/api/worlds/${world.id}/cards`;
  assert.equal((await app.json("PUT", url, [card({ position: 3 })])).status, 200);
  for (const position of [-1, 1.5, "1", null]) {
    assert.equal((await app.json("PUT", url, [card({ position })])).status, 400, JSON.stringify(position));
  }
});
