"use strict";

const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");
const http = require("node:http");
const { loadConfig } = require("../../src/server/config");
const { createApp } = require("../../src/server/app");

/** A real 1x1 PNG, so magic-number checks pass. */
const TINY_PNG = Buffer.from(
  "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==",
  "base64",
);

/**
 * Starts the app on a random port with its own temporary data folder.
 * @returns {Promise<{request: Function, close: Function, dataDir: string}>}
 */
async function startTestServer(overrides = {}) {
  const dataDir = fs.mkdtempSync(path.join(os.tmpdir(), "wb-test-"));
  const base = loadConfig({ WORLDBUILDER_DATA: dataDir, PORT: "0" });
  const config = { ...base, limits: { ...base.limits, ...overrides.limits } };
  const server = createApp(config, { log: () => {} });
  await new Promise((resolve) => server.listen(0, "127.0.0.1", resolve));
  const { port } = server.address();

  function request(method, url, { headers = {}, body } = {}) {
    return new Promise((resolve, reject) => {
      const payload = body === undefined ? null : Buffer.isBuffer(body) ? body : Buffer.from(body);
      const req = http.request(
        { host: "127.0.0.1", port, method, path: url, headers: { host: `localhost:${port}`, ...headers } },
        (res) => {
          const chunks = [];
          res.on("data", (chunk) => chunks.push(chunk));
          res.on("end", () => resolve({ status: res.statusCode, headers: res.headers, buffer: Buffer.concat(chunks), text: Buffer.concat(chunks).toString("utf8") }));
        },
      );
      req.on("error", reject);
      if (payload) req.write(payload);
      req.end();
    });
  }

  const json = (method, url, data, headers = {}) =>
    request(method, url, { headers: { "content-type": "application/json", ...headers }, body: JSON.stringify(data) });

  const close = () => new Promise((resolve) => server.close(() => { fs.rmSync(dataDir, { recursive: true, force: true }); resolve(); }));
  return { request, json, close, dataDir, port };
}

module.exports = { startTestServer, TINY_PNG };
