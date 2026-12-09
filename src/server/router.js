"use strict";

const { notFound, methodNotAllowed } = require("./errors");

/**
 * @typedef {object} Route
 * @property {string} method HTTP method
 * @property {RegExp} pattern Matched against the URL path; named groups become `params`
 * @property {(context: object) => Promise<void> | void} handler
 */

/**
 * Builds a dispatcher over a table of routes. New endpoints are added by adding a row,
 * never by editing the dispatcher (open/closed).
 * @param {Route[]} routes
 */
function createRouter(routes) {
  return async function dispatch(context) {
    const { req, pathname } = context;
    let pathExists = false;
    for (const route of routes) {
      const match = route.pattern.exec(pathname);
      if (!match) continue;
      pathExists = true;
      if (route.method !== req.method) continue;
      await route.handler({ ...context, params: match.groups || {} });
      return;
    }
    throw pathExists ? methodNotAllowed() : notFound();
  };
}

module.exports = { createRouter };
