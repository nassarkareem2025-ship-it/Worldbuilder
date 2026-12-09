"use strict";

const path = require("node:path");
const { forbidden } = require("./errors");

const SAFE_METHODS = new Set(["GET", "HEAD", "OPTIONS"]);

/** Splits "host:port" into the host part. */
const hostnameOf = (hostHeader = "") => hostHeader.split(":")[0].toLowerCase();

/**
 * Refuses requests addressed to anything but localhost. This blocks DNS-rebinding attacks,
 * where a hostile site points its own domain at 127.0.0.1.
 */
function assertAllowedHost(req, allowedHosts) {
  if (!allowedHosts.includes(hostnameOf(req.headers.host))) throw forbidden();
}

/**
 * Refuses state-changing requests that a browser reports as coming from another site (CSRF).
 * Requests with no Origin header (curl, scripts) cannot be forged by a web page, so they pass.
 */
function assertSameOrigin(req) {
  if (SAFE_METHODS.has(req.method)) return;
  const site = req.headers["sec-fetch-site"];
  if (site && site !== "same-origin" && site !== "none") throw forbidden();
  const origin = req.headers.origin;
  if (origin && origin !== `http://${req.headers.host}`) throw forbidden();
}

/**
 * Joins path parts under a base folder and proves the result is still inside it.
 * @throws {HttpError} 403 when the result would escape the base folder
 */
function resolveInside(baseDir, ...parts) {
  const base = path.resolve(baseDir);
  const target = path.resolve(base, ...parts);
  if (target !== base && !target.startsWith(base + path.sep)) throw forbidden();
  return target;
}

module.exports = { assertAllowedHost, assertSameOrigin, resolveInside, hostnameOf };
