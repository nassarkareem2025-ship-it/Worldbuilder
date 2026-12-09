"use strict";

const { badRequest, payloadTooLarge } = require("./errors");

const CONTENT_SECURITY_POLICY = [
  "default-src 'self'",
  "script-src 'self'",
  "style-src 'self' 'unsafe-inline' https://fonts.googleapis.com",
  "font-src https://fonts.gstatic.com",
  "img-src 'self' data: blob:",
  "connect-src 'self' data:",
  "object-src 'none'",
  "base-uri 'none'",
  "form-action 'self'",
  "frame-ancestors 'none'",
].join("; ");

const SECURITY_HEADERS = Object.freeze({
  "Content-Security-Policy": CONTENT_SECURITY_POLICY,
  "X-Content-Type-Options": "nosniff",
  "X-Frame-Options": "DENY",
  "Referrer-Policy": "no-referrer",
  "Cross-Origin-Resource-Policy": "same-origin",
});

const NO_STORE = "no-store";
const CACHE_ONE_DAY = "private, max-age=86400";

/** Sends a buffer or string with the security headers every response must carry. */
function sendBody(res, status, body, contentType, cacheControl = NO_STORE, extraHeaders = {}) {
  res.writeHead(status, { ...SECURITY_HEADERS, "Content-Type": contentType, "Cache-Control": cacheControl, ...extraHeaders });
  res.end(body);
}

/** After an oversized upload the connection is closed so the client stops sending. */
const sendText = (res, status, text) =>
  sendBody(res, status, text, "text/plain; charset=utf-8", NO_STORE, status === 413 ? { Connection: "close" } : {});
const sendJson = (res, data, status = 200) => sendBody(res, status, JSON.stringify(data), "application/json");

/** Reads a request body, rejecting with 413 as soon as it exceeds `maxBytes`. */
function readBuffer(req, maxBytes) {
  return new Promise((resolve, reject) => {
    const chunks = [];
    let received = 0;
    let tooLarge = false;
    req.on("data", (chunk) => {
      if (tooLarge) return;
      received += chunk.length;
      if (received > maxBytes) {
        tooLarge = true;
        chunks.length = 0;
        reject(payloadTooLarge());
        return;
      }
      chunks.push(chunk);
    });
    req.on("end", () => resolve(Buffer.concat(chunks)));
    req.on("error", reject);
  });
}

/** Reads and parses a JSON body. Requires an application/json content type. */
async function readJson(req, maxBytes) {
  const type = String(req.headers["content-type"] || "").split(";")[0].trim().toLowerCase();
  if (type !== "application/json") throw badRequest("Send JSON with Content-Type: application/json");
  const text = (await readBuffer(req, maxBytes)).toString("utf8");
  try {
    return JSON.parse(text);
  } catch {
    throw badRequest("Invalid JSON");
  }
}

module.exports = { sendBody, sendText, sendJson, readBuffer, readJson, SECURITY_HEADERS, CONTENT_SECURITY_POLICY, CACHE_ONE_DAY, NO_STORE };
