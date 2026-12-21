"use strict";

const fs = require("node:fs");
const crypto = require("node:crypto");
const { resolveInside } = require("../security");
const { createWorldFiles } = require("./world-files");

const WORLD_ID_BYTES = 6;

/** The small public summary of a world. */
const summarize = (world) => ({
  id: world.id,
  name: world.name,
  createdAt: world.createdAt,
  updatedAt: world.updatedAt,
  cardCount: world.cards.length,
});

/** Creating, listing, renaming and removing whole worlds. */
function worldLifecycle({ dirs, files, now }) {
  return {
    list: () => files.readAll().map(summarize).sort((a, b) => b.updatedAt.localeCompare(a.updatedAt)),
    summary: (id) => summarize(files.load(id)),
    create(name, cards = []) {
      const stamp = now().toISOString();
      const id = crypto.randomBytes(WORLD_ID_BYTES).toString("hex");
      const world = { id, name, createdAt: stamp, updatedAt: stamp, cards };
      files.persist(world);
      return summarize(world);
    },
    rename: (id, name) => summarize(files.update(id, (world) => { world.name = name; })),
    remove(id) {
      files.load(id);
      const stamp = now().getTime();
      fs.renameSync(files.fileOf(id), resolveInside(dirs.deleted, `${id}-${stamp}.json`));
      const images = resolveInside(dirs.images, id);
      if (fs.existsSync(images)) fs.renameSync(images, resolveInside(dirs.deleted, `${id}-images-${stamp}`));
    },
    /** Throws 404 unless the world exists. */
    assertExists(id) {
      files.load(id);
    },
  };
}

/** Reading and replacing the parts stored inside a world. */
function worldSections({ files, now }) {
  const replace = (key) => (id, value) => {
    files.update(id, (world) => { world[key] = value; });
  };
  return {
    getCards: (id) => files.load(id).cards,
    setCards(id, cards) {
      files.update(id, (world) => { world.cards = cards; world.updatedAt = now().toISOString(); });
    },
    getWorkspaces: (id) => files.load(id).workspaces ?? null,
    setWorkspaces: replace("workspaces"),
    getDocs: (id) => files.load(id).docs ?? [],
    setDocs: replace("docs"),
    getBoards: (id) => files.load(id).boards ?? null,
    setBoards: replace("boards"),
  };
}

/**
 * Persists worlds.
 * @param {{dirs: {worlds: string, backups: string, deleted: string, images: string}}} config
 * @param {() => Date} [now] Injectable clock, for tests
 */
function createWorldsRepository(config, now = () => new Date()) {
  const { dirs } = config;
  Object.values(dirs).forEach((dir) => fs.mkdirSync(dir, { recursive: true }));
  const context = { dirs, now, files: createWorldFiles(dirs, now) };
  return { ...worldLifecycle(context), ...worldSections(context) };
}

module.exports = { createWorldsRepository };
