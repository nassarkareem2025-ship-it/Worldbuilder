"use strict";

const http = require("node:http");
const { createWorldsRepository } = require("./repositories/worlds");
const { createImageStore, createWorldImages } = require("./repositories/images");
const { migrateLegacyWorld } = require("./migrate");
const { createRouter } = require("./router");
const { pageRoutes } = require("./routes/pages");
const { worldRoutes } = require("./routes/worlds");
const { imageRoutes } = require("./routes/images");
const { backupRoutes } = require("./routes/backups");
const { createBackupsRepository } = require("./repositories/backups");
const { assertAllowedHost, assertSameOrigin } = require("./security");
const { sendText } = require("./http");
const { HttpError, badRequest } = require("./errors");

const GENERIC_ERROR = "Internal server error";

/** Sends an error to the client without revealing internals; unexpected errors are logged. */
function respondWithError(req, res, error, log) {
  if (error instanceof HttpError) return sendText(res, error.status, error.message);
  log(`[error] ${req.method} ${req.url}: ${error.stack || error}`);
  return sendText(res, 500, GENERIC_ERROR);
}

function parsePathname(req) {
  try {
    return new URL(req.url, "http://localhost").pathname;
  } catch {
    throw badRequest("Bad URL");
  }
}

/**
 * Wires the repositories, routes and security checks into an HTTP server (not yet listening).
 * @param {ReturnType<typeof import("./config").loadConfig>} config
 * @param {{log?: (message: string) => void}} [options]
 * @returns {import("node:http").Server}
 */
function createApp(config, { log = console.error } = {}) {
  const worlds = createWorldsRepository(config);
  migrateLegacyWorld(config, worlds, log);
  const dispatch = createRouter([
    ...pageRoutes({ config }),
    ...worldRoutes({ config, worlds }),
    ...backupRoutes({ backups: createBackupsRepository(config, worlds) }),
    ...imageRoutes({
      config,
      worlds,
      worldImages: createWorldImages(config.dirs.images),
      backgrounds: createImageStore(config.dirs.backgrounds),
    }),
  ]);

  return http.createServer(async (req, res) => {
    try {
      assertAllowedHost(req, config.allowedHosts);
      assertSameOrigin(req);
      await dispatch({ req, res, pathname: parsePathname(req) });
    } catch (error) {
      respondWithError(req, res, error, log);
    }
  });
}

module.exports = { createApp };
