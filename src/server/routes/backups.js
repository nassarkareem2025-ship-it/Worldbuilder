"use strict";

const { sendJson } = require("../http");

const BASE = "^/api/worlds/(?<id>[a-f0-9]{12})/backups";

/** Lists a world's daily backups and restores one. */
function backupRoutes({ backups }) {
  return [
    {
      method: "GET",
      pattern: new RegExp(`${BASE}$`),
      handler: ({ res, params }) => sendJson(res, backups.list(params.id)),
    },
    {
      method: "POST",
      pattern: new RegExp(`${BASE}/(?<day>\\d{4}-\\d{2}-\\d{2})/restore$`),
      handler: ({ res, params }) => {
        backups.restore(params.id, params.day);
        sendJson(res, { ok: true });
      },
    },
  ];
}

module.exports = { backupRoutes };
