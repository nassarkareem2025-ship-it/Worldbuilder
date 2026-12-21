// Unit tests for the server calls, with a stand-in for fetch.
const test = require("node:test");
const assert = require("node:assert/strict");
const path = require("node:path");
const { pathToFileURL } = require("node:url");

const load = () => import(pathToFileURL(path.join(__dirname, "../../public/js/api.js")).href);

function fakeFetch(status = 200, body = { file: "f.png" }) {
  const calls = [];
  const fetcher = async (url, options) => {
    calls.push([options?.method || "GET", url, options?.body]);
    return { ok: status < 400, status, json: async () => body, text: async () => "Nope" };
  };
  return { calls, fetcher };
}

test("api: each call uses the right method, address and body", async () => {
  const { createApi } = await load();
  const { calls, fetcher } = fakeFetch();
  const api = createApi(fetcher);
  await api.getTabs("w1");
  await api.putCards("w1", [1]);
  await api.renameWorld("w1", "New");
  await api.restoreBackup("w1", "2026-01-02");
  assert.equal(await api.uploadImage("w1", { type: "image/png" }), "f.png");
  assert.deepEqual(calls.map(([method, url]) => `${method} ${url}`), [
    "GET /api/worlds/w1/workspaces",
    "PUT /api/worlds/w1/cards",
    "PATCH /api/worlds/w1",
    "POST /api/worlds/w1/backups/2026-01-02/restore",
    "POST /api/worlds/w1/images",
  ]);
  assert.equal(calls[1][2], "[1]");
});

test("api: a refusal carries the status and the server's message", async () => {
  const { createApi, ApiError } = await load();
  const api = createApi(fakeFetch(404).fetcher);
  await assert.rejects(api.getWorld("w1"), (error) => error instanceof ApiError && error.status === 404 && error.message === "Nope");
  assert.equal(await api.hasImage("w1", "f.png"), false);
});

test("api: removing a picture ignores a refusal but not an unreachable server", async () => {
  const { createApi } = await load();
  await createApi(fakeFetch(500).fetcher).removeImage("w1", "f.png");
  const offline = createApi(async () => { throw new TypeError("offline"); });
  await assert.rejects(offline.removeImage("w1", "f.png"), /offline/);
});
