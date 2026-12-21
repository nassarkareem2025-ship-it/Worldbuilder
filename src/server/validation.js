"use strict";

const { badRequest, unsupportedMedia } = require("./errors");
const { IMAGE_TYPES } = require("./patterns");

const isPlainObject = (value) => value !== null && typeof value === "object" && !Array.isArray(value);
const isNonEmptyString = (value, maxLength) => typeof value === "string" && value.length > 0 && value.length <= maxLength;
const jsonLength = (value) => JSON.stringify(value).length;
const isPosition = (value) => value === undefined || (Number.isInteger(value) && value >= 0);

const MAX_RELATIONS = 100;
const MAX_LABEL = 60;
const isIntegerIn = (value, min, max) => Number.isInteger(value) && value >= min && value <= max;
const isOptionalIn = (value, max) => value === undefined || isIntegerIn(value, 1, max);
const isDate = (date) =>
  date === undefined ||
  (isPlainObject(date) && isIntegerIn(date.year, -1e9, 1e9) && isOptionalIn(date.month, 99) && isOptionalIn(date.day, 999));
const isRelation = (relation) =>
  isPlainObject(relation) && isNonEmptyString(relation.to, 100) &&
  typeof relation.label === "string" && relation.label.length <= MAX_LABEL;
const areRelations = (list) =>
  list === undefined || (Array.isArray(list) && list.length <= MAX_RELATIONS && list.every(isRelation));

/** Validates and trims a world name. */
function parseWorldName(name, limits) {
  const trimmed = typeof name === "string" ? name.trim() : "";
  if (!trimmed || trimmed.length > limits.nameLength) {
    throw badRequest(`Name must be 1 to ${limits.nameLength} characters`);
  }
  return trimmed;
}

function assertCard(card, limits) {
  const valid =
    isPlainObject(card) &&
    isNonEmptyString(card.id, limits.idLength) &&
    typeof card.title === "string" && card.title.length <= limits.cardTitleLength &&
    isNonEmptyString(card.type, limits.cardTypeLength) &&
    isPosition(card.position) &&
    isDate(card.date) &&
    areRelations(card.relations);
  if (!valid) throw badRequest("Every card needs an id, a title and a type");
}

/** Validates the card list of a world. */
function assertCards(cards, limits) {
  if (!Array.isArray(cards)) throw badRequest("Expected an array");
  if (cards.length > limits.cardCount) throw badRequest("Too many cards");
  cards.forEach((card) => assertCard(card, limits));
}

/** Validates the saved tab layout. */
function assertWorkspaces(value, limits) {
  if (!isPlainObject(value) || jsonLength(value) > limits.workspacesChars) throw badRequest("Bad tabs");
}

/** Validates the list of documents. */
function assertDocs(docs, limits) {
  const valid =
    Array.isArray(docs) &&
    docs.length <= limits.docCount &&
    docs.every((doc) => isPlainObject(doc) && isNonEmptyString(doc.id, limits.idLength)) &&
    jsonLength(docs) <= limits.docsChars;
  if (!valid) throw badRequest("Bad documents");
}

/** Finds the image type whose declared content type matches, or fails with 415. */
function imageTypeFromContentType(contentTypeHeader) {
  const declared = String(contentTypeHeader || "").split(";")[0].trim().toLowerCase();
  const found = Object.values(IMAGE_TYPES).find((type) => type.contentType === declared);
  if (!found) throw unsupportedMedia("Only PNG, JPEG, WebP, and GIF images are allowed");
  return found;
}

const bytesMatch = (buffer, offset, expected) => expected.every((byte, i) => buffer[offset + i] === byte);

/** Confirms the bytes really are the declared image format (a renamed file is rejected). */
function assertImageBytes(buffer, imageType) {
  const genuine = buffer.length > 12 && imageType.magic.every(([offset, bytes]) => bytesMatch(buffer, offset, bytes));
  if (!genuine) throw unsupportedMedia("That file is not a valid image");
}

module.exports = {
  parseWorldName, assertCards, assertWorkspaces, assertDocs, imageTypeFromContentType, assertImageBytes, isPlainObject,
};
