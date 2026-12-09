"use strict";

/** An error that maps directly to an HTTP response. Messages are safe to show to clients. */
class HttpError extends Error {
  /**
   * @param {number} status HTTP status code
   * @param {string} message Client-safe description
   */
  constructor(status, message) {
    super(message);
    this.name = "HttpError";
    this.status = status;
  }
}

const badRequest = (message) => new HttpError(400, message);
const forbidden = (message = "Forbidden") => new HttpError(403, message);
const notFound = (message = "Not found") => new HttpError(404, message);
const methodNotAllowed = () => new HttpError(405, "Method not allowed");
const payloadTooLarge = () => new HttpError(413, "Too large");
const unsupportedMedia = (message) => new HttpError(415, message);

module.exports = { HttpError, badRequest, forbidden, notFound, methodNotAllowed, payloadTooLarge, unsupportedMedia };
