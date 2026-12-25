// Folder actions: opening and closing, moving, ordering, creating, renaming and deleting.
import { byId, state } from "./state.js";
import { isFolder } from "./model.js";
import { esc, norm } from "./util.js";
import { $ } from "./dom.js";
import { dbDel, dbPut } from "./storage.js";
import { compareSiblings, placeBeside } from "./order.js";
import { createCard, reload, save } from "./cards.js";
import { toast } from "./ui.js";
import { renderList } from "./sidebar.js";
import { renderAll } from "./views.js";
import { worldId } from "./world.js";

const FOLD_KEY = "wb-fold-" + worldId;
const MAX_NESTING = 100;
const CYCLE_MESSAGE = "A folder can’t go inside itself.";

function loadCollapsed() {
  try {
    return new Set(JSON.parse(localStorage.getItem(FOLD_KEY) || "[]"));
  } catch (error) {
    return new Set();
  }
}
const collapsed = loadCollapsed();

const saveFold = () => {
  try {
    localStorage.setItem(FOLD_KEY, JSON.stringify([...collapsed]));
  } catch (error) {
    // Storage can be unavailable; folders then simply start open next time.
  }
};

/** True unless the user has closed this row. */
export const isOpen = (id) => !collapsed.has(id);

/** Opens a closed row, or closes an open one. */
export function toggleFold(id) {
  collapsed.has(id) ? collapsed.delete(id) : collapsed.add(id);
  saveFold();
  renderList();
}

/** The id of the card's parent, or null at the top level. */
export const folderOf = (card) =>
  card && card.folder && card.folder !== card.id && byId(card.folder) ? card.folder : null;

function inside(id, ancestorId) {
  let current = byId(id);
  for (let steps = 0; current && steps < MAX_NESTING; steps++) {
    const parent = folderOf(current);
    if (!parent) return false;
    if (parent === ancestorId) return true;
    current = byId(parent);
  }
  return false;
}

/** Moves a card into a folder, or to the top level when the folder is null. */
export async function moveTo(id, folderId) {
  const card = byId(id);
  if (!card) return;
  if (folderId && (folderId === id || (isFolder(card) && inside(folderId, id)))) {
    toast(CYCLE_MESSAGE);
    return renderAll();
  }
  if ((card.folder || null) === (folderId || null)) return;
  await save(id, { folder: folderId || null, position: undefined });
  if (folderId && collapsed.delete(folderId)) saveFold();
  renderAll();
}

/** Puts a card just before or after another one, moving it into that card's folder. */
export async function placeCard(id, spot) {
  const card = byId(id),
    target = byId(spot.targetId);
  if (!card || !target) return;
  const parent = folderOf(target);
  if (parent === id || (parent && inside(parent, id))) return toast(CYCLE_MESSAGE);
  const siblings = state.cards.filter((c) => folderOf(c) === parent).sort(compareSiblings);
  await dbPut(placeBeside(siblings, { ...card, folder: parent }, spot));
  await reload();
  renderAll();
}

/** Creates a folder with a free name and starts renaming it. */
export async function newFolder() {
  let number = 1,
    title = "New folder";
  while (state.cards.some((c) => norm(c.title) === norm(title))) title = "New folder " + ++number;
  const folder = await createCard(title, "folder", []);
  if (!folder) return;
  renderAll();
  beginRename(folder.id);
}

function renameInput(title) {
  const input = document.createElement("input");
  input.className = "fren";
  input.value = title;
  input.maxLength = 80;
  input.setAttribute("aria-label", "Folder name");
  input.onclick = (event) => event.stopPropagation();
  return input;
}

async function finishRename(id, name) {
  if (name && name.trim() && name.trim() !== byId(id).title) await save(id, { title: name });
  renderList();
}

/** Swaps a folder's name for a text box until Enter, Escape or a click elsewhere. */
export function beginRename(id) {
  const label = $("list").querySelector(`[data-fid="${id}"] .fname`);
  if (!label) return;
  const input = renameInput(byId(id).title);
  label.replaceWith(input);
  input.focus();
  input.select();
  let done = false;
  const finish = (keep) => {
    if (done) return;
    done = true;
    finishRename(id, keep ? input.value : null);
  };
  input.onblur = () => finish(true);
  input.onkeydown = (event) => {
    if (event.key === "Enter") finish(true);
    if (event.key === "Escape") finish(false);
  };
}

/** Deletes a folder, moving what was in it up one level. */
export async function delFolder(id) {
  const folder = byId(id);
  if (!folder) return;
  const parent = folderOf(folder);
  const children = state.cards.filter((c) => c.folder === id).map((c) => ({ ...c, folder: parent }));
  if (children.length) await dbPut(children);
  await dbDel(id);
  await reload();
  collapsed.delete(id);
  renderAll();
  toast("Folder deleted. Its cards moved up a level.");
}

function folderChoices(parentId = null, depth = 0) {
  return state.cards
    .filter((x) => isFolder(x) && folderOf(x) === parentId)
    .sort((a, b) => a.title.localeCompare(b.title))
    .flatMap((f) => [[f.id, "  ".repeat(depth) + f.title], ...folderChoices(f.id, depth + 1)]);
}

/** The "Folder" drop-down shown on a card. */
export function folderSelectHtml(card) {
  const current = card.folder && byId(card.folder) ? card.folder : "";
  const options = folderChoices()
    .map(([id, title]) => `<option value="${id}" ${id === current ? "selected" : ""}>${esc(title)}</option>`)
    .join("");
  const inCard =
    current && !isFolder(byId(current))
      ? `<option value="${current}" selected>Inside card: ${esc(byId(current).title)}</option>`
      : "";
  return `<label class="pfl"><span>Folder</span><select class="pfolder" aria-label="Folder"><option value="">No folder</option>${options}${inCard}</select></label>`;
}
