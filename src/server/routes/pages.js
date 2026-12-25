"use strict";

const { sendFile } = require("../static");
const { resolveInside } = require("../security");
const { WORLD_ID, IMAGE_FILE } = require("../patterns");

const PAGES = Object.freeze({ "/": "new/index.html", "/old": "index.html", "/worlds.html": "worlds.html", "/world.html": "world.html", "/theme.js": "theme.js" });
const SAFE_NAME = "[a-zA-Z0-9_-]+(?:\\.[a-zA-Z0-9_-]+)*";
const ASSET_PATTERN = new RegExp(`^/(?<folder>js|css|vendor)/(?<file>(?:[a-zA-Z0-9_-]+/)*${SAFE_NAME}\\.(?:js|css))$`);
const NEW_DESIGN_PATTERN = new RegExp(`^/new/(?<file>${SAFE_NAME}\\.(?:js|css))$`);
const BACKGROUND_PATTERN = /^\/(?<source>backgrounds|custom-backgrounds)\/(?<file>[a-zA-Z0-9_-]+\.(?:png|jpg|webp|gif))$/;
const ICON_PATTERN = new RegExp(`^/icons/(?<file>${SAFE_NAME}\\.(?:png|json|txt))$`);
const WORLD_IMAGE_PATTERN = new RegExp(`^/images/(?<id>${WORLD_ID.source.slice(1, -1)})/(?<file>${IMAGE_FILE.source.slice(1, -1)})$`);

/** Routes that serve files: the pages, scripts, styles, icons and pictures. */
function pageRoutes({ config }) {
  const publicFile = (...parts) => resolveInside(config.publicDir, ...parts);

  const pages = Object.entries(PAGES).map(([url, file]) => ({
    method: "GET",
    pattern: new RegExp(`^${url.replace(/[./]/g, "\\$&")}$`),
    handler: ({ res }) => sendFile(res, publicFile(file)),
  }));

  return [
    ...pages,
    { method: "GET", pattern: ASSET_PATTERN, handler: ({ res, params }) => sendFile(res, publicFile(params.folder, params.file)) },
    { method: "GET", pattern: NEW_DESIGN_PATTERN, handler: ({ res, params }) => sendFile(res, publicFile("new", params.file)) },
    { method: "GET", pattern: ICON_PATTERN, handler: ({ res, params }) => sendFile(res, publicFile("icons", params.file), { cacheable: true }) },
    {
      method: "GET",
      pattern: BACKGROUND_PATTERN,
      handler: ({ res, params }) => {
        const base = params.source === "backgrounds" ? publicFile("backgrounds") : config.dirs.backgrounds;
        sendFile(res, resolveInside(base, params.file), { cacheable: true });
      },
    },
    {
      method: "GET",
      pattern: WORLD_IMAGE_PATTERN,
      handler: ({ res, params }) => sendFile(res, resolveInside(config.dirs.images, params.id, params.file), { cacheable: true }),
    },
  ];
}

module.exports = { pageRoutes };
