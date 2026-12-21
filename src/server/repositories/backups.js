"use strict";

const fs = require("node:fs");
const { resolveInside } = require("../security");
const { notFound } = require("../errors");

/**
 * Reads and restores the daily copies the world repository keeps.
 * @param {{dirs: {worlds: string, backups: string, deleted: string}}} config
 * @param {{assertExists: (id: string) => void}} worlds
 * @param {() => Date} [now]
 */
function createBackupsRepository({ dirs }, worlds, now = () => new Date()) {
  const dayOf = (id, file) => file.match(new RegExp(`^${id}-(\\d{4}-\\d{2}-\\d{2})\\.json$`))?.[1];

  return {
    /** The days with a backup, newest first. */
    list(id) {
      worlds.assertExists(id);
      return fs.readdirSync(dirs.backups).map((file) => dayOf(id, file)).filter(Boolean).sort().reverse();
    },

    /** Puts a day's copy back, first setting the current file aside so nothing is lost. */
    restore(id, day) {
      worlds.assertExists(id);
      const source = resolveInside(dirs.backups, `${id}-${day}.json`);
      if (!fs.existsSync(source)) throw notFound("No backup for that day");
      const target = resolveInside(dirs.worlds, `${id}.json`);
      fs.copyFileSync(target, resolveInside(dirs.deleted, `${id}-before-restore-${now().getTime()}.json`));
      fs.copyFileSync(source, `${target}.tmp`);
      fs.renameSync(`${target}.tmp`, target);
    },
  };
}

module.exports = { createBackupsRepository };
