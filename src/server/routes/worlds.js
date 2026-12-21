"use strict";

const { sendJson, readJson } = require("../http");
const { parseWorldName, assertCards, assertWorkspaces, assertDocs } = require("../validation");
const { assertBoards } = require("../validation-boards");

const ID = "(?<id>[a-f0-9]{12})";
const OK = { ok: true };

/**
 * GET and PUT rows for one sub-resource of a world (cards, tabs, documents).
 * @param {string} name URL segment
 * @param {{read: Function, write: Function, assertValid: Function}} behaviour
 */
function subResource(name, { read, write, assertValid }, limits) {
  const pattern = new RegExp(`^/api/worlds/${ID}/${name}$`);
  return [
    { method: "GET", pattern, handler: ({ res, params }) => sendJson(res, read(params.id)) },
    {
      method: "PUT",
      pattern,
      handler: async ({ req, res, params }) => {
        const body = await readJson(req, limits.jsonBodyBytes);
        assertValid(body, limits);
        write(params.id, body);
        sendJson(res, OK);
      },
    },
  ];
}

/** Routes for worlds and everything stored inside one. */
function worldRoutes({ config, worlds }) {
  const { limits } = config;
  return [
    { method: "GET", pattern: /^\/api\/worlds$/, handler: ({ res }) => sendJson(res, worlds.list()) },
    {
      method: "POST",
      pattern: /^\/api\/worlds$/,
      handler: async ({ req, res }) => {
        const body = await readJson(req, limits.jsonBodyBytes);
        sendJson(res, worlds.create(parseWorldName(body?.name, limits)));
      },
    },
    { method: "GET", pattern: new RegExp(`^/api/worlds/${ID}$`), handler: ({ res, params }) => sendJson(res, worlds.summary(params.id)) },
    {
      method: "PATCH",
      pattern: new RegExp(`^/api/worlds/${ID}$`),
      handler: async ({ req, res, params }) => {
        const body = await readJson(req, limits.jsonBodyBytes);
        sendJson(res, worlds.rename(params.id, parseWorldName(body?.name, limits)));
      },
    },
    {
      method: "DELETE",
      pattern: new RegExp(`^/api/worlds/${ID}$`),
      handler: ({ res, params }) => {
        worlds.remove(params.id);
        sendJson(res, OK);
      },
    },
    ...subResource("cards", { read: worlds.getCards, write: worlds.setCards, assertValid: assertCards }, limits),
    ...subResource("workspaces", { read: worlds.getWorkspaces, write: worlds.setWorkspaces, assertValid: assertWorkspaces }, limits),
    ...subResource("docs", { read: worlds.getDocs, write: worlds.setDocs, assertValid: assertDocs }, limits),
    ...subResource("boards", { read: worlds.getBoards, write: worlds.setBoards, assertValid: assertBoards }, limits),
  ];
}

module.exports = { worldRoutes };
