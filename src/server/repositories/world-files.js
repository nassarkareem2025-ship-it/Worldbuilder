"use strict";

const fs = require("node:fs");
const { WORLD_ID } = require("../patterns");
const { resolveInside } = require("../security");
const { notFound } = require("../errors");

/** Keeps a copy of a world file as it was before the first change of the day. */
function backupOncePerDay(source, { backups, id, day }) {
  const backup = resolveInside(backups, `${id}-${day}.json`);
  if (fs.existsSync(source) && !fs.existsSync(backup)) fs.copyFileSync(source, backup);
}

/**
 * Reads and writes one JSON file per world. Writes are atomic (temp file, then rename), and the
 * first write of each day keeps a backup.
 */
function createWorldFiles(dirs, now) {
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

  function persist(world) {
    const target = fileOf(world.id);
    backupOncePerDay(target, { backups: dirs.backups, id: world.id, day: now().toISOString().slice(0, 10) });
    const temp = `${target}.tmp`;
    fs.writeFileSync(temp, JSON.stringify(world));
    fs.renameSync(temp, target);
  }

  function update(id, change) {
    const world = load(id);
    change(world);
    persist(world);
    return world;
  }

  const readAll = () =>
    fs.readdirSync(dirs.worlds)
      .filter((file) => file.endsWith(".json"))
      .map((file) => JSON.parse(fs.readFileSync(resolveInside(dirs.worlds, file), "utf8")));

  return { fileOf, load, persist, update, readAll };
}

module.exports = { createWorldFiles };
