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

/** Routes for pictures uploaded to a world, and for theme backgrounds. */
function imageRoutes({ config, worlds, worldImages, backgrounds }) {
  const { imageBytes } = config.limits;
  const worldCollection = new RegExp(`^/api/worlds/${WORLD}/images$`);
  const backgroundCollection = /^\/api\/backgrounds$/;

  return [
    {
      method: "GET",
      pattern: worldCollection,
      handler: ({ res, params }) => {
        worlds.assertExists(params.id);
        sendJson(res, { images: worldImages.forWorld(params.id).list() });
      },
    },
    {
      method: "POST",
      pattern: worldCollection,
      handler: async ({ req, res, params }) => {
        worlds.assertExists(params.id);
        sendJson(res, { file: await storeUpload(req, worldImages.forWorld(params.id), imageBytes) });
      },
    },
    {
      method: "DELETE",
      pattern: new RegExp(`^/api/worlds/${WORLD}/images/${FILE}$`),
      handler: ({ res, params }) => {
        worlds.assertExists(params.id);
        worldImages.forWorld(params.id).remove(params.file);
        sendJson(res, OK);
      },
    },
    {
      method: "POST",
      pattern: backgroundCollection,
      handler: async ({ req, res }) => sendJson(res, { file: await storeUpload(req, backgrounds, imageBytes) }),
    },
    {
      method: "DELETE",
      pattern: new RegExp(`^/api/backgrounds/${FILE}$`),
      handler: ({ res, params }) => {
        backgrounds.remove(params.file);
        sendJson(res, OK);
      },
    },
  ];
}

module.exports = { imageRoutes };
