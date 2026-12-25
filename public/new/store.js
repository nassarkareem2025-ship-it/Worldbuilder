// Loads and saves the new screens' worlds through the same server routes as the old app.
import { api } from "/js/api.js";
import { recompute } from "/js/links.js";
import { compareSiblings } from "/js/order.js";
import { normalize } from "/js/model.js";
import { clean } from "/js/sanitize.js";
import { normalizeBoards } from "/js/boards-model.js";
import { toDataUrl } from "/js/util.js";

const PARTS = [["cards", api.putCards], ["docs", api.putDocs], ["boards", api.putBoards]];
const PICTURE = /[a-f0-9]{16}\.(?:png|jpg|webp|gif)/g;
const BUILTIN_PICTURES = ["space", "forest", "city"];
const LOOK_KEY = "wb-new-look";
const tabsKey = (id) => `wb-new-tabs-${id}`;

const bases = new Map();
const sent = new Map();
const owners = new Map();
let queue = Promise.resolve();
let unsaved = 0;

function stored(key, fallback) {
  try {
    return JSON.parse(localStorage.getItem(key)) ?? fallback;
  } catch {
    return fallback;
  }
}

/** The first visit starts from the tabs the old app saved, without ever writing to them. */
function firstTabs(workspaces) {
  return (workspaces?.list || []).map((tab) => ({ id: tab.id, name: tab.name, cards: tab.open, view: null, doc: null }));
}

async function load(summary) {
  const { id } = summary;
  const [cards, docs, boards, workspaces, pictures] = await Promise.all(
    [api.getCards(id), api.getDocs(id), api.getBoards(id), api.getTabs(id), api.listImages(id)]);
  const assets = pictures.images.map((picture) => picture.file);
  assets.forEach((file) => owners.set(file, id));
  const tabs = stored(tabsKey(id), firstTabs(workspaces));
  const { view, base } = Convert.open({ ...summary, cards: [...cards].sort(compareSiblings), docs, boards, tabs, assets });
  bases.set(id, base);
  const parts = Convert.close(view, base);
  sent.set(id, Object.fromEntries(PARTS.map(([part]) => [part, JSON.stringify(parts[part])])));
  return view;
}

/** The linked and unlinked card ids the old app stores on every card. */
function withLinks(cards) {
  const copies = cards.map((card) => ({ ...card }));
  const searchable = copies.map((card) => ({ ...card, sections: card.sections || [] }));
  recompute(searchable);
  searchable.forEach((card, i) => Object.assign(copies[i], { links: card.links, unresolved: card.unresolved }));
  return copies;
}

function send(id, { part, put, json }) {
  unsaved += 1;
  queue = queue
    .then(async () => {
      const value = JSON.parse(json);
      await put(id, part === "cards" ? withLinks(value) : value);
    })
    .catch((error) => {
      delete sent.get(id)?.[part];
      App.toast(`Couldn’t save: ${error.message}. Is the server still running?`);
    })
    .finally(() => { unsaved -= 1; });
}

/** Saves whichever parts of a world changed. */
function sync(world) {
  if (!world || !bases.has(world.id)) return;
  localStorage.setItem(tabsKey(world.id), JSON.stringify(world.tabs));
  const parts = Convert.close(world, bases.get(world.id));
  for (const [part, put] of PARTS) {
    const json = JSON.stringify(parts[part]);
    if (sent.get(world.id)[part] === json) continue;
    sent.get(world.id)[part] = json;
    send(world.id, { part, put, json });
  }
  bases.set(world.id, Convert.rebase(world, parts, bases.get(world.id)));
}

/** Reads a world again, after anything still being saved has landed. */
async function refresh(id) {
  await queue;
  return load(await api.getWorld(id));
}

async function loadAll() {
  const summaries = await api.listWorlds();
  return { worlds: await Promise.all(summaries.map(load)), look: stored(LOOK_KEY, {}) };
}

const saveLook = (look) => localStorage.setItem(LOOK_KEY, JSON.stringify(look));

/** The address of a world picture. */
const src = (file) => (file.startsWith("data:") ? file : `/images/${owners.get(file)}/${file}`);

function backgroundUrl(name) {
  if (BUILTIN_PICTURES.includes(name)) return `/backgrounds/${name}.jpg`;
  return Core.pic(name) ? `/custom-backgrounds/${name}` : "";
}

async function upload(worldId, file) {
  const name = await api.uploadImage(worldId, file);
  owners.set(name, worldId);
  return name;
}

async function collectPictures(id, parts) {
  const listed = (await api.listImages(id)).images.map((picture) => picture.file);
  const images = {};
  for (const file of new Set([...listed, ...(JSON.stringify(parts).match(PICTURE) || [])])) {
    try {
      images[file] = await toDataUrl(await api.imageBlob(id, file));
    } catch {
      // A picture that cannot be read is left out rather than losing the whole export.
    }
  }
  return images;
}

/** The same export file the old app writes. */
async function exportWorld(world) {
  const parts = Convert.close(world, bases.get(world.id));
  const images = await collectPictures(world.id, parts);
  const header = { app: "worldbuilder", version: 2, exportedAt: new Date().toISOString(), name: world.name };
  return JSON.stringify({ ...header, ...parts, cards: withLinks(parts.cards), images });
}

const backupText = (world) =>
  JSON.stringify({ version: 1, exportedAt: new Date().toISOString(), cards: Convert.close(world, bases.get(world.id)).cards });

async function importPictures(id, images) {
  const renamed = new Map();
  for (const [old, uri] of Object.entries(images)) {
    if (!Core.pic(old) || typeof uri !== "string" || !uri.startsWith("data:image/")) continue;
    const blob = await (await fetch(uri)).blob();
    renamed.set(old, await upload(id, blob));
  }
  return renamed;
}

const importedDoc = (doc) => ({
  id: String(doc.id),
  title: String(doc.title || "Untitled document").slice(0, 120),
  html: clean(typeof doc.html === "string" ? doc.html : ""),
  updatedAt: doc.updatedAt || new Date().toISOString(),
});

async function fill(id, data) {
  const names = await importPictures(id, data.images || {});
  const rename = (value) => JSON.parse(JSON.stringify(value).replace(PICTURE, (file) => names.get(file) ?? file));
  await api.putCards(id, withLinks(rename(data.cards).map(normalize)));
  if (Array.isArray(data.docs)) await api.putDocs(id, data.docs.filter(Boolean).map(importedDoc));
  if (data.boards) await api.putBoards(id, normalizeBoards(rename(data.boards)));
}

/** Imports an export or backup file as a new world. A file that fails leaves nothing behind. */
async function importWorld(data) {
  const { id } = await api.createWorld(String(data.name || "Imported world").slice(0, 80));
  try {
    await fill(id, data);
  } catch (error) {
    await api.deleteWorld(id);
    throw error;
  }
  return refresh(id);
}

const createWorld = async (name) => load(await api.createWorld(name.slice(0, 80)));

window.Store = {
  sync, refresh, saveLook, src, backgroundUrl, upload, exportWorld, backupText, importWorld, createWorld,
  renameWorld: api.renameWorld, deleteWorld: api.deleteWorld, listBackups: api.listBackups, restoreBackup: api.restoreBackup,
  removeImage: api.removeImage, uploadBackground: api.uploadBackground,
};

// Leaving saves the field still being typed in, and holds the page while anything is in flight.
addEventListener("beforeunload", (event) => {
  document.activeElement?.blur();
  if (unsaved) event.preventDefault();
});

loadAll().then(
  (db) => App.init(db),
  () => { document.getElementById("main").textContent = "Couldn’t load your worlds. Is the server running?"; },
);
