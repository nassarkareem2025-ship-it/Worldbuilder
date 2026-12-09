"use strict";

const fs = require("node:fs");
const path = require("node:path");
const { sendBody, CACHE_ONE_DAY, NO_STORE } = require("./http");
const { notFound } = require("./errors");

const CONTENT_TYPES = Object.freeze({
  html: "text/html; charset=utf-8",
  js: "text/javascript; charset=utf-8",
  css: "text/css; charset=utf-8",
  json: "application/json",
  txt: "text/plain; charset=utf-8",
  png: "image/png",
  jpg: "image/jpeg",
  webp: "image/webp",
  gif: "image/gif",
});

/** Sends a file from disk. `cacheable` files (pictures) may be cached for a day. */
function sendFile(res, filePath, { cacheable = false } = {}) {
  if (!fs.existsSync(filePath) || !fs.statSync(filePath).isFile()) throw notFound();
  const extension = path.extname(filePath).slice(1).toLowerCase();
  const contentType = CONTENT_TYPES[extension];
  if (!contentType) throw notFound();
  sendBody(res, 200, fs.readFileSync(filePath), contentType, cacheable ? CACHE_ONE_DAY : NO_STORE);
}

const extensionOf = (file) => path.extname(file).slice(1).toLowerCase();

module.exports = { sendFile, extensionOf, CONTENT_TYPES };
