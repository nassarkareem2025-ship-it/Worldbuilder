"use strict";

const fs = require("node:fs");
const path = require("node:path");

/**
 * One-time migration: the original single-world file (data/world.json) becomes a world
 * called "My World". Does nothing once any world exists.
 * @param {{dirs: {data: string, worlds: string}}} config
 * @param {{create: Function}} worlds
 * @param {(message: string) => void} [log]
 */
function migrateLegacyWorld(config, worlds, log = console.log) {
  const legacy = path.join(config.dirs.data, "world.json");
  const hasWorlds = fs.readdirSync(config.dirs.worlds).some((file) => file.endsWith(".json"));
  if (!fs.existsSync(legacy) || hasWorlds) return;
  try {
    const cards = JSON.parse(fs.readFileSync(legacy, "utf8"));
    if (Array.isArray(cards) && cards.length) {
      worlds.create("My World", cards);
      log(`Moved your ${cards.length} existing cards into a world called "My World".`);
    }
    fs.renameSync(legacy, path.join(config.dirs.data, "world.migrated.json"));
  } catch (error) {
    log(`Could not migrate data/world.json: ${error.message}`);
  }
}

module.exports = { migrateLegacyWorld };
