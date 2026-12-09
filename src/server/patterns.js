"use strict";

/** Strict allow-list patterns. Every ID or file name that reaches the file system must match one. */
const WORLD_ID = /^[a-f0-9]{12}$/;
const IMAGE_FILE = /^[a-f0-9]{16}\.(?:png|jpg|webp|gif)$/;

const IMAGE_TYPES = Object.freeze({
  png: { extension: "png", contentType: "image/png", magic: [[0, [0x89, 0x50, 0x4e, 0x47]]] },
  jpeg: { extension: "jpg", contentType: "image/jpeg", magic: [[0, [0xff, 0xd8, 0xff]]] },
  webp: { extension: "webp", contentType: "image/webp", magic: [[0, [0x52, 0x49, 0x46, 0x46]], [8, [0x57, 0x45, 0x42, 0x50]]] },
  gif: { extension: "gif", contentType: "image/gif", magic: [[0, [0x47, 0x49, 0x46, 0x38]]] },
});

module.exports = { WORLD_ID, IMAGE_FILE, IMAGE_TYPES };
