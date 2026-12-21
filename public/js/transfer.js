import { S, curSpace, state } from "./state.js";
import { isFolder, normalize } from "./model.js";
import { $ } from "./dom.js";
import { recompute } from "./links.js";
import { dbClear, dbPut } from "./storage.js";
import { reload } from "./cards.js";
import { toast, twice } from "./ui.js";
import { saveSpaces } from "./tabs.js";
import { okFile, uploadFile } from "./media.js";
import { renderAll, setView } from "./views.js";
import { clean } from "./sanitize.js";
import { saveDocs } from "./documents.js";
import { toDataUrl } from "./util.js";
import { listAssets, renderAssets } from "./assets.js";
import { worldId } from "./world.js";
import { normalizeBoards } from "./boards-model.js";
import { saveBoards } from "./boards.js";

export const IMGRE = /[a-f0-9]{16}\.(?:png|jpg|webp|gif)/g;
const EXPORT_VERSION = 2;
const URL_LIFETIME_MS = 4000;

async function collectPictures() {
  const { list } = await listAssets();
  const files = new Set(list.map((i) => i.file));
  (JSON.stringify([state.cards, state.boards]).match(IMGRE) || []).forEach((f) => files.add(f));
  const images = {};
  for (const file of files) {
    try {
      const response = await fetch(`/images/${worldId}/${file}`);
      if (response.ok) images[file] = await toDataUrl(await response.blob());
    } catch {
      // A picture that cannot be read is left out; the export reports how many made it.
    }
  }
  return images;
}

const exportData = (images) => ({
  app: "worldbuilder",
  version: EXPORT_VERSION,
  exportedAt: new Date().toISOString(),
  name: $("wname").textContent,
  cards: state.cards,
  docs: state.docs,
  boards: state.boards,
  images,
});

const exportName = () =>
  ($("wname").textContent || "world")
    .replace(/[^\p{L}\p{N} _-]/gu, "")
    .trim()
    .replace(/\s+/g, "-") || "world";

function download(data, fileName) {
  const link = document.createElement("a");
  link.href = URL.createObjectURL(new Blob([JSON.stringify(data)], { type: "application/json" }));
  link.download = fileName;
  document.body.appendChild(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(link.href), URL_LIFETIME_MS);
}

async function exportWorld() {
  toast("Preparing export…");
  try {
    const images = await collectPictures();
    download(exportData(images), `${exportName()}-export.json`);
    toast(
      `Exported ${state.cards.length} cards, ${state.docs.length} documents and ${Object.keys(images).length} pictures.`,
    );
  } catch (err) {
    toast("Export failed: " + err.message);
  }
}
const mergeById = (kept, incoming) => [...new Map([...kept, ...incoming].map((item) => [item.id, item])).values()];

async function importBoards(raw, replace) {
  const incoming = normalizeBoards(raw);
  state.boards = {
    maps: mergeById(replace ? [] : state.boards.maps, incoming.maps),
    canvases: mergeById(replace ? [] : state.boards.canvases, incoming.canvases),
    trash: state.boards.trash,
  };
  await saveBoards();
}

let pendingImport = null;

// Returns the file name the picture now has here, uploading it only if it is missing.
async function importPicture(name, uri) {
  if ((await fetch(`/images/${worldId}/${name}`)).ok) return name;
  const blob = await (await fetch(uri)).blob();
  return uploadFile(new File([blob], "i", { type: blob.type }));
}

async function importPictures(images) {
  const remap = {};
  for (const [old, uri] of Object.entries(images)) {
    if (!okFile(old) || typeof uri !== "string" || !uri.startsWith("data:image/")) continue;
    try {
      const stored = await importPicture(old, uri);
      if (stored) remap[old] = stored;
    } catch {
      // One unreadable picture must not stop the rest of the import.
    }
  }
  return remap;
}

const renamePictures = (value, remap) =>
  JSON.parse(JSON.stringify(value).replace(IMGRE, (m) => remap[m] ?? m));

function assertUsableCards(cards) {
  const usable = (c) => c.id && c.title && typeof c.type === "string" && c.type;
  if (!cards.every(usable)) throw new Error("A card in the file is missing an id, title or type.");
}

async function importCards(cards, replace) {
  if (replace) await dbClear();
  const all = mergeById(replace ? [] : state.cards, cards);
  recompute(all);
  await dbPut(all);
}

const importedDoc = (d) => ({
  id: d.id,
  title: String(d.title || "Untitled document").slice(0, 120),
  html: clean(typeof d.html === "string" ? d.html : ""),
  updatedAt: d.updatedAt || new Date().toISOString(),
});

async function importDocs(docs, replace) {
  const incoming = docs.filter((d) => d && typeof d.id === "string").map(importedDoc);
  state.docs = mergeById(replace ? [] : state.docs, incoming);
  const exists = (id) => state.docs.some((d) => d.id === id);
  state.spaces.docTabs = (state.spaces.docTabs || []).filter(exists);
  if (state.curDoc && !exists(state.curDoc.id)) state.curDoc = null;
  await saveDocs();
}

function showImportedWorld() {
  const first = state.cards.find((c) => !isFolder(c));
  S.open = first ? [first.id] : [];
  curSpace().layout = {};
  state.focusId = S.open[0] ?? null;
  saveSpaces();
  if (state.view === "doc" && !state.curDoc) setView("work");
  renderAll();
  if (state.view === "assets") renderAssets();
}

async function importWorld(data, replace) {
  const remap = await importPictures(data.images || {});
  const cards = data.cards.map((c) => normalize(renamePictures(c, remap)));
  assertUsableCards(cards);
  await importCards(cards, replace);
  if (Array.isArray(data.docs)) await importDocs(data.docs, replace);
  if (data.boards) await importBoards(renamePictures(data.boards, remap), replace);
  await reload();
  showImportedWorld();
  return cards.length;
}

async function runImport(replace) {
  const data = pendingImport;
  if (!data) return;
  $("impDlg").close();
  toast("Importing…");
  try {
    toast(`Imported ${await importWorld(data, replace)} cards.`);
  } catch (err) {
    toast("Import failed: " + err.message);
  }
  pendingImport = null;
}

export function bindTransfer() {
  $("exportBtn").onclick = exportWorld;
  $("importBtn").onclick = () => {
    $("importFile").value = "";
    $("importFile").click();
  };
  $("importFile").onchange = async (e) => {
    const f = e.target.files[0];
    if (!f) return;
    try {
      if (f.size > 200 * 1024 * 1024) throw new Error("That file is too big.");
      const data = JSON.parse(await f.text());
      if (!data || !Array.isArray(data.cards))
        throw new Error("That doesn’t look like a world export or backup.");
      pendingImport = data;
      const nc = data.cards.length,
        nd = Array.isArray(data.docs) ? data.docs.length : 0,
        ni = data.images && typeof data.images === "object" ? Object.keys(data.images).length : 0;
      $("impInfo").textContent =
        `${data.name ? data.name + ": " : ""}${nc} cards, ${nd} documents and ${ni} pictures. “Add to this world” keeps what you have and adds or updates these. “Replace everything” removes your current cards and documents first.`;
      $("impDlg").showModal();
    } catch (err) {
      toast(err.message);
    }
  };
  $("impCancel").onclick = () => {
    pendingImport = null;
    $("impDlg").close();
  };
  $("impMerge").onclick = () => runImport(false);
  twice($("impRep"), "Click again to replace everything", () => runImport(true));
}
