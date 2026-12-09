"use strict";

const fs = require("node:fs");
const crypto = require("node:crypto");
const path = require("node:path");
const { IMAGE_FILE } = require("../patterns");
const { resolveInside } = require("../security");
const { notFound } = require("../errors");

const RANDOM_NAME_BYTES = 8;

/**
 * Stores image files in one flat folder under random names.
 * Used for each world's pictures and for the theme backgrounds.
 * @param {string} dir Folder that holds the files (created on first save)
 */
function createImageStore(dir) {
  const pathOf = (file) => {
    if (!IMAGE_FILE.test(file)) throw notFound();
    return resolveInside(dir, file);
  };

  return {
    /** Writes the bytes under a fresh random name and returns that name. */
    save(buffer, extension) {
      fs.mkdirSync(dir, { recursive: true });
      const file = `${crypto.randomBytes(RANDOM_NAME_BYTES).toString("hex")}.${extension}`;
      fs.writeFileSync(resolveInside(dir, file), buffer, { flag: "wx" });
      return file;
    },

    /** Lists stored images with their sizes and modified times. */
    list() {
      if (!fs.existsSync(dir)) return [];
      return fs.readdirSync(dir)
        .filter((file) => IMAGE_FILE.test(file))
        .map((file) => {
          const { size, mtimeMs } = fs.statSync(path.join(dir, file));
          return { file, size, mtime: mtimeMs };
        });
    },

    /** Returns the file's bytes, or throws 404. */
    read(file) {
      const target = pathOf(file);
      if (!fs.existsSync(target)) throw notFound();
      return fs.readFileSync(target);
    },

    /** Deletes the file. Deleting a file that does not exist is not an error. */
    remove(file) {
      fs.rmSync(pathOf(file), { force: true });
    },
  };
}

/** Image stores for every world, keyed by world ID. */
function createWorldImages(imagesDir) {
  return { forWorld: (worldId) => createImageStore(resolveInside(imagesDir, worldId)) };
}

module.exports = { createImageStore, createWorldImages };
