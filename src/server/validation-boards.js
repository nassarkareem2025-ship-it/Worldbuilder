"use strict";

const { badRequest } = require("./errors");
const { IMAGE_FILE } = require("./patterns");

const BOARD_LIMITS = Object.freeze({ boards: 100, items: 2000, trash: 100, text: 2000, size: 20000, jsonChars: 10000000 });

const isObject = (value) => value !== null && typeof value === "object" && !Array.isArray(value);
const isText = (value, max) => typeof value === "string" && value.length <= max;
const isId = (value) => isText(value, 100) && value.length > 0;
const isWithin = (value, max) => Number.isFinite(value) && value >= 0 && value <= max;
const isListOf = (value, max, check) => Array.isArray(value) && value.length <= max && value.every(check);

const isPin = (pin) => isObject(pin) && isId(pin.id) && isId(pin.cardId) && isWithin(pin.x, 1) && isWithin(pin.y, 1);

const isMap = (map) =>
  isObject(map) && isId(map.id) && isText(map.name, 100) &&
  typeof map.image === "string" && IMAGE_FILE.test(map.image) &&
  isListOf(map.pins, BOARD_LIMITS.items, isPin);

const isNode = (node) =>
  isObject(node) && isId(node.id) &&
  isWithin(node.x, BOARD_LIMITS.size) && isWithin(node.y, BOARD_LIMITS.size) &&
  (node.cardId === undefined || isId(node.cardId)) &&
  (node.text === undefined || isText(node.text, BOARD_LIMITS.text));

const isEdge = (edge) => isObject(edge) && isId(edge.from) && isId(edge.to);

const isCanvas = (canvas) =>
  isObject(canvas) && isId(canvas.id) && isText(canvas.name, 100) &&
  isListOf(canvas.nodes, BOARD_LIMITS.items, isNode) && isListOf(canvas.edges, BOARD_LIMITS.items, isEdge);

const isTrashed = (entry) => isObject(entry) && isObject(entry.card) && isId(entry.card.id) && isText(entry.deletedAt, 40);

/** Validates a world's maps, canvases and trash. */
function assertBoards(value) {
  const valid =
    isObject(value) &&
    isListOf(value.maps, BOARD_LIMITS.boards, isMap) &&
    isListOf(value.canvases, BOARD_LIMITS.boards, isCanvas) &&
    isListOf(value.trash, BOARD_LIMITS.trash, isTrashed) &&
    JSON.stringify(value).length <= BOARD_LIMITS.jsonChars;
  if (!valid) throw badRequest("Bad maps, canvases or trash");
}

module.exports = { assertBoards, BOARD_LIMITS };
