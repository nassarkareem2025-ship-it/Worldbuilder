// Maps, canvases and the trash as plain data. Pure: every change returns a new value.
export const TRASH_LIMIT = 100;
const IMAGE_FILE = /^[a-f0-9]{16}\.(png|jpg|webp|gif)$/;

const listOf = (value) => (Array.isArray(value) ? value : []);
const withId = (value) => Boolean(value) && typeof value.id === "string";

const cleanMap = (map) => ({ id: map.id, name: String(map.name || "Map"), image: map.image, pins: listOf(map.pins).filter(withId) });
const cleanCanvas = (canvas) => ({ id: canvas.id, name: String(canvas.name || "Canvas"), nodes: listOf(canvas.nodes).filter(withId), edges: listOf(canvas.edges).filter(Boolean) });

/** A safe copy of whatever was saved. */
export const normalizeBoards = (raw) => ({
  maps: listOf(raw?.maps).filter((m) => withId(m) && IMAGE_FILE.test(m.image)).map(cleanMap),
  canvases: listOf(raw?.canvases).filter(withId).map(cleanCanvas),
  trash: listOf(raw?.trash).filter((entry) => withId(entry?.card)).slice(0, TRASH_LIMIT),
});

/** Adds a card to the front of the trash, returning the entries pushed out as well. */
export function addToTrash(trash, card, deletedAt) {
  const all = [{ card, deletedAt }, ...trash];
  return { trash: all.slice(0, TRASH_LIMIT), expired: all.slice(TRASH_LIMIT) };
}

/** A title no other card uses, so a restored card never clashes. */
export function freeTitle(title, taken) {
  const used = new Set(taken.map((t) => t.toLowerCase()));
  let candidate = title;
  for (let n = 1; used.has(candidate.toLowerCase()); n++) candidate = `${title} (restored${n > 1 ? " " + n : ""})`;
  return candidate;
}

/** Items with the one of this id replaced by the patched copy. */
export const patchById = (items, id, patch) => items.map((item) => (item.id === id ? { ...item, ...patch } : item));

/** Items without the one of this id. */
export const withoutId = (items, id) => items.filter((item) => item.id !== id);

/** The canvas without a node and without the lines that touched it. */
export const removeNode = (canvas, nodeId) => ({
  ...canvas,
  nodes: withoutId(canvas.nodes, nodeId),
  edges: canvas.edges.filter((e) => e.from !== nodeId && e.to !== nodeId),
});

/** The canvas with a line between two different, not yet connected nodes; or with that line removed. */
export function toggleEdge(canvas, from, to) {
  const joins = (e) => (e.from === from && e.to === to) || (e.from === to && e.to === from);
  if (from === to) return canvas;
  const edges = canvas.edges.some(joins) ? canvas.edges.filter((e) => !joins(e)) : [...canvas.edges, { from, to }];
  return { ...canvas, edges };
}

/** The map drawn on this picture, if any. */
export const mapUsing = (maps, file) => maps.find((map) => map.image === file);
