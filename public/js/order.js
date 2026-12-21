// The order of cards in the sidebar. Pure, so it can be unit tested.
import { isFolder } from "./model.js";

/** How far into a folder row (from either edge) still means "beside it" rather than "inside it". */
const FOLDER_EDGE = 0.25;
const MIDDLE = 0.5;

const isPlaced = (card) => Number.isInteger(card.position);

/** Arranged cards come first, in their order; the rest are folders first, then by title. */
export function compareSiblings(a, b) {
  if (isPlaced(a) && isPlaced(b)) return a.position - b.position;
  if (isPlaced(a) !== isPlaced(b)) return isPlaced(a) ? -1 : 1;
  return isFolder(b) - isFolder(a) || a.title.localeCompare(b.title);
}

/** Says what a drop means, from how far down the row (0 to 1) the pointer is. */
export function dropZone(ratio, onFolder) {
  if (!onFolder) return ratio < MIDDLE ? "before" : "after";
  if (ratio < FOLDER_EDGE) return "before";
  return ratio > 1 - FOLDER_EDGE ? "after" : "into";
}

/** Returns the siblings with `moved` put before or after the target, numbered in their new order. */
export function placeBeside(siblings, moved, { targetId, zone }) {
  const rest = siblings.filter((card) => card.id !== moved.id);
  const target = rest.findIndex((card) => card.id === targetId);
  if (target < 0) return [];
  rest.splice(zone === "after" ? target + 1 : target, 0, moved);
  return rest.map((card, position) => ({ ...card, position }));
}
