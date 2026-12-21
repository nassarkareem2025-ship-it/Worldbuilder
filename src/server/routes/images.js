"use strict";

const { sendJson, readBuffer } = require("../http");
const { imageTypeFromContentType, assertImageBytes } = require("../validation");

const OK = { ok: true };
const WORLD = "(?<id>[a-f0-9]{12})";
const FILE = "(?<file>[a-f0-9]{16}\\.(?:png|jpg|webp|gif))";

/** Validates an uploaded picture and stores it. Returns the stored file name. */
async function storeUpload(req, store, maxBytes) {
  const type = imageTypeFromContentType(req.headers["content-type"]);
  const bytes = await readBuffer(req, maxBytes);
  assertImageBytes(bytes, type);
  return store.save(bytes, type.extension);
}

/** Pictures uploaded to one world. */
function worldImageRoutes({ config, worlds, worldImages }) {
  const collection = new RegExp(`^/api/worlds/${WORLD}/images$`);
  const storeFor = (id) => {
    worlds.assertExists(id);
    return worldImages.forWorld(id);
  };
  const list = ({ res, params }) => sendJson(res, { images: storeFor(params.id).list() });
  const upload = async ({ req, res, params }) =>
    sendJson(res, { file: await storeUpload(req, storeFor(params.id), config.limits.imageBytes) });
  const remove = ({ res, params }) => {
    storeFor(params.id).remove(params.file);
    sendJson(res, OK);
  };
  return [
    { method: "GET", pattern: collection, handler: list },
    { method: "POST", pattern: collection, handler: upload },
    { method: "DELETE", pattern: new RegExp(`^/api/worlds/${WORLD}/images/${FILE}$`), handler: remove },
  ];
}

/** Pictures used by custom themes. */
function backgroundRoutes({ config, backgrounds }) {
  const upload = async ({ req, res }) =>
    sendJson(res, { file: await storeUpload(req, backgrounds, config.limits.imageBytes) });
  const remove = ({ res, params }) => {
    backgrounds.remove(params.file);
    sendJson(res, OK);
  };
  return [
    { method: "POST", pattern: /^\/api\/backgrounds$/, handler: upload },
    { method: "DELETE", pattern: new RegExp(`^/api/backgrounds/${FILE}$`), handler: remove },
  ];
}

/** Routes for pictures uploaded to a world, and for theme backgrounds. */
const imageRoutes = (dependencies) => [...worldImageRoutes(dependencies), ...backgroundRoutes(dependencies)];

module.exports = { imageRoutes };
