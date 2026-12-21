// Deleted cards wait here until restored or removed for good.
import { state } from "./state.js";
import { $ } from "./dom.js";
import { toast } from "./ui.js";
import { addToTrash, freeTitle } from "./boards-model.js";
import { saveBoards } from "./boards.js";
import { dbPut } from "./storage.js";
import { reload, refreshLinks } from "./cards.js";
import { dropFile, filesOfCard, usedAnywhere } from "./media.js";
import { showList } from "./list-dialog.js";
import { renderAll } from "./views.js";

const dropUnusedFiles = (entries) =>
  entries.flatMap((entry) => filesOfCard(entry.card)).filter((file) => !usedAnywhere(file)).forEach(dropFile);

/** Keeps a copy of a card about to be deleted. Resolves false, changing nothing, if it cannot be saved. */
export async function trashCard(card) {
  const before = state.boards.trash;
  const { trash, expired } = addToTrash(before, card, new Date().toISOString());
  state.boards.trash = trash;
  if (await saveBoards()) {
    dropUnusedFiles(expired);
    return true;
  }
  state.boards.trash = before;
  return false;
}

const takeFromTrash = (id) => {
  const entry = state.boards.trash.find((e) => e.card.id === id);
  state.boards.trash = state.boards.trash.filter((e) => e !== entry);
  return entry;
};

async function restore(id) {
  const entry = takeFromTrash(id);
  if (!entry) return;
  const title = freeTitle(entry.card.title, state.cards.map((c) => c.title));
  await dbPut([{ ...entry.card, title }]);
  await reload();
  await refreshLinks();
  await saveBoards();
  renderAll();
  openTrash();
  toast(`Restored “${title}”.`);
}

async function purge(id) {
  const entry = takeFromTrash(id);
  if (!entry) return;
  dropUnusedFiles([entry]);
  await saveBoards();
  openTrash();
}

const toRow = ({ card, deletedAt }) => ({
  key: card.id,
  title: card.title,
  detail: `${card.type}, deleted ${new Date(deletedAt).toLocaleString()}`,
});

/** Shows the deleted cards. */
export function openTrash() {
  showList({
    title: "Trash",
    rows: state.boards.trash.map(toRow),
    empty: "Nothing in the trash.",
    actions: { restore: { label: "Restore", run: restore }, purge: { label: "Delete forever", confirm: "Sure?", run: purge } },
  });
}

/** Wires up the settings entry. */
export function bindTrash() {
  $("trashBtn").onclick = openTrash;
}
