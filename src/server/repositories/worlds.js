"use strict";

const fs = require("node:fs");
const crypto = require("node:crypto");
const { WORLD_ID } = require("../patterns");
const { resolveInside } = require("../security");
const { notFound } = require("../errors");

const WORLD_ID_BYTES = 6;

/** The small public summary of a world. */
const summarize = (world) => ({
  id: world.id,
  name: world.name,
  createdAt: world.createdAt,
  updatedAt: world.updatedAt,
  cardCount: world.cards.length,
});

/**
 * Persists worlds, one JSON file each. Writes are atomic (temp file, then rename), and the
 * first write of each day keeps a copy of the file as it was.
 * @param {{dirs: {worlds: string, backups: string, deleted: string, images: string}}} config
 * @param {() => Date} [now] Injectable clock, for tests
 */
function createWorldsRepository(config, now = () => new Date()) {
  const { dirs } = config;
  Object.values(dirs).forEach((dir) => fs.mkdirSync(dir, { recursive: true }));

  const fileOf = (id) => {
    if (!WORLD_ID.test(id)) throw notFound("No such world");
    return resolveInside(dirs.worlds, `${id}.json`);
  };

  function load(id) {
    try {
      return JSON.parse(fs.readFileSync(fileOf(id), "utf8"));
    } catch (error) {
      if (error.status) throw error;
      throw notFound("No such world");
    }
  }

  function backupOncePerDay(id) {
    const day = now().toISOString().slice(0, 10);
    const backup = resolveInside(dirs.backups, `${id}-${day}.json`);
    if (fs.existsSync(fileOf(id)) && !fs.existsSync(backup)) fs.copyFileSync(fileOf(id), backup);
  }

  function persist(world) {
    backupOncePerDay(world.id);
    const target = fileOf(world.id);
    const temp = `${target}.tmp`;
    fs.writeFileSync(temp, JSON.stringify(world));
    fs.renameSync(temp, target);
  }

  const update = (id, change) => {
    const world = load(id);
    change(world);
    persist(world);
    return world;
  };

  return {
    list() {
      return fs.readdirSync(dirs.worlds)
        .filter((file) => file.endsWith(".json"))
        .map((file) => summarize(JSON.parse(fs.readFileSync(resolveInside(dirs.worlds, file), "utf8"))))
        .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
    },

    summary: (id) => summarize(load(id)),

    create(name, cards = []) {
      const stamp = now().toISOString();
      const world = { id: crypto.randomBytes(WORLD_ID_BYTES).toString("hex"), name, createdAt: stamp, updatedAt: stamp, cards };
      persist(world);
      return summarize(world);
    },

    rename: (id, name) => summarize(update(id, (world) => { world.name = name; })),

    remove(id) {
      load(id);
      const stamp = now().getTime();
      fs.renameSync(fileOf(id), resolveInside(dirs.deleted, `${id}-${stamp}.json`));
      const images = resolveInside(dirs.images, id);
      if (fs.existsSync(images)) fs.renameSync(images, resolveInside(dirs.deleted, `${id}-images-${stamp}`));
    },

    getCards: (id) => load(id).cards,
    setCards(id, cards) {
      update(id, (world) => { world.cards = cards; world.updatedAt = now().toISOString(); });
    },

    getWorkspaces: (id) => load(id).workspaces ?? null,
    setWorkspaces(id, workspaces) {
      update(id, (world) => { world.workspaces = workspaces; });
    },

    getDocs: (id) => load(id).docs ?? [],
    setDocs(id, docs) {
      update(id, (world) => { world.docs = docs; });
    },

    getBoards: (id) => load(id).boards ?? null,
    setBoards(id, boards) {
      update(id, (world) => { world.boards = boards; });
    },

    /** Throws 404 unless the world exists. */
    assertExists(id) {
      load(id);
    },
  };
}

module.exports = { createWorldsRepository };
