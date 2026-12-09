"use strict";

const path = require("node:path");

const PROJECT_ROOT = path.resolve(__dirname, "..", "..");
const MEGABYTE = 1024 * 1024;

/**
 * Builds the immutable server configuration. Everything that could differ between
 * running and testing (port, data folder) comes from the environment here, once.
 * @param {NodeJS.ProcessEnv} [env]
 */
function loadConfig(env = process.env) {
  const dataDir = path.resolve(env.WORLDBUILDER_DATA || path.join(PROJECT_ROOT, "data"));
  return Object.freeze({
    host: "127.0.0.1",
    port: Number(env.PORT) || 3000,
    allowedHosts: Object.freeze(["localhost", "127.0.0.1"]),
    publicDir: path.join(PROJECT_ROOT, "public"),
    dirs: Object.freeze({
      data: dataDir,
      worlds: path.join(dataDir, "worlds"),
      backups: path.join(dataDir, "backups"),
      deleted: path.join(dataDir, "deleted"),
      images: path.join(dataDir, "images"),
      backgrounds: path.join(dataDir, "backgrounds"),
    }),
    limits: Object.freeze({
      jsonBodyBytes: 50 * MEGABYTE,
      imageBytes: 25 * MEGABYTE,
      nameLength: 80,
      cardCount: 20000,
      cardTitleLength: 300,
      cardTypeLength: 60,
      idLength: 100,
      workspacesChars: 200000,
      docCount: 500,
      docsChars: 20000000,
    }),
  });
}

module.exports = { loadConfig, PROJECT_ROOT };
