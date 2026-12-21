"use strict";

const { test, before, after } = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const { startTestServer } = require("./helpers");

let app;
before(async () => { app = await startTestServer(); });
after(() => app.close());

const createWorld = async () => JSON.parse((await app.json("POST", "/api/worlds", { name: "W" })).text);
const empty = () => ({ maps: [], canvases: [], trash: [] });
const card = (extra) => ({ id: "c1", title: "T", type: "note", ...extra });

test("saves and returns boards", async () => {
  const url = `/api/worlds/${(await createWorld()).id}/boards`;
  const boards = { ...empty(), canvases: [{ id: "k", name: "Plan", nodes: [{ id: "n", x: 1, y: 2, text: "hi" }], edges: [] }] };
  assert.equal((await app.json("PUT", url, boards)).status, 200);
  assert.deepEqual(JSON.parse((await app.request("GET", url)).text), boards);
});

test("rejects bad boards, foreign origins and oversized lists", async () => {
  const url = `/api/worlds/${(await createWorld()).id}/boards`;
  const badMap = { id: "m", name: "M", image: "../x.png", pins: [] };
  const tooMany = { ...empty(), trash: Array.from({ length: 101 }, () => ({ card: { id: "a" }, deletedAt: "x" })) };
  for (const body of [[], {}, { ...empty(), maps: [badMap] }, tooMany]) {
    assert.equal((await app.json("PUT", url, body)).status, 400);
  }
  const foreign = await app.request("PUT", url, { headers: { "content-type": "application/json", origin: "http://evil.example" }, body: "{}" });
  assert.equal(foreign.status, 403);
});

test("accepts card dates and relations and rejects bad ones", async () => {
  const url = `/api/worlds/${(await createWorld()).id}/cards`;
  const good = card({ date: { year: -300, month: 2, day: 5 }, relations: [{ to: "c2", label: "rules" }] });
  assert.equal((await app.json("PUT", url, [good])).status, 200);
  for (const extra of [{ date: { year: "1" } }, { date: { year: 1, month: 0 } }, { relations: [{ to: "" }] }, { relations: "x" }]) {
    assert.equal((await app.json("PUT", url, [card(extra)])).status, 400, JSON.stringify(extra));
  }
});

test("lists and restores a daily backup, keeping the replaced file", async () => {
  const world = await createWorld();
  const url = `/api/worlds/${world.id}`;
  await app.json("PUT", `${url}/cards`, [card({ title: "Before" })]);
  const [day] = JSON.parse((await app.request("GET", `${url}/backups`)).text);
  const backup = path.join(app.dataDir, "backups", `${world.id}-${day}.json`);
  fs.copyFileSync(path.join(app.dataDir, "worlds", `${world.id}.json`), backup);
  await app.json("PUT", `${url}/cards`, [card({ title: "After" })]);
  assert.equal((await app.request("POST", `${url}/backups/${day}/restore`)).status, 200);
  assert.equal(JSON.parse((await app.request("GET", `${url}/cards`)).text)[0].title, "Before");
  assert.equal(fs.readdirSync(path.join(app.dataDir, "deleted")).some((f) => f.includes("before-restore")), true);
  assert.equal((await app.request("POST", `${url}/backups/1999-01-01/restore`)).status, 404);
});
