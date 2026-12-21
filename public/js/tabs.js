// Tab actions: loading, saving, adding, switching, deleting and layout mode.
import { S, byId, curSpace, state } from "./state.js";
import { MAX, isFolder } from "./model.js";
import { uid } from "./util.js";
import { $ } from "./dom.js";
import { fade, motion, toast } from "./ui.js";
import { renderWorkspace } from "./pane-view.js";
import { renderAll, setView } from "./views.js";
import { MAX_TABS, emptyTab, normalizeSpaces } from "./tab-model.js";
import { renderTabs } from "./tab-bar.js";
import { worldId } from "./world.js";

const SAVE_DELAY_MS = 300;

const isCard = (id) => typeof id === "string" && Boolean(byId(id)) && !isFolder(byId(id));
const isDoc = (id) => state.docs.some((d) => d.id === id);

// Before tabs existed, the open cards were kept in the browser.
function rememberedCards() {
  try {
    const saved = JSON.parse(localStorage.getItem("wb-open-" + worldId) || "[]");
    return saved.filter(isCard).slice(-MAX);
  } catch (error) {
    return [];
  }
}

function firstTab() {
  const remembered = rememberedCards();
  const anyCard = state.cards.find((c) => !isFolder(c));
  const open = remembered.length || !anyCard ? remembered : [anyCard.id];
  return { ...emptyTab(uid(), "Tab 1"), open };
}

/** Sets up the tabs from what the server saved. */
export function initSpaces(raw) {
  state.spaces = normalizeSpaces(raw, { isCard, isDoc, firstTab });
}

function pruneTab(tab) {
  const open = tab.open.filter(isCard);
  const stale = Object.keys(tab.layout).filter((id) => !open.includes(id));
  const changed = open.length !== tab.open.length || stale.length > 0;
  tab.open = open;
  stale.forEach((id) => delete tab.layout[id]);
  return changed;
}

/** Drops cards that no longer exist from every tab. Returns true if anything changed. */
export function pruneSpaces() {
  return state.spaces.list.map(pruneTab).some(Boolean);
}

async function putSpaces() {
  try {
    const response = await fetch(`/api/worlds/${worldId}/workspaces`, {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(state.spaces),
    });
    if (!response.ok) throw new Error("save failed");
  } catch (error) {
    $("note").hidden = false;
  }
}

let saveTimer;
/** Saves the tabs shortly after the last change. */
export function saveSpaces() {
  clearTimeout(saveTimer);
  saveTimer = setTimeout(putSpaces, SAVE_DELAY_MS);
}

function showWorkTab() {
  setView("work");
  state.focusId = S.open.at(-1) ?? null;
}

/** Brings a tab to the front. `force` redraws even if it is already there. */
export function switchSpace(id, { force = false } = {}) {
  if (!force && id === state.spaces.active && state.view === "work") return;
  state.spaces.active = id;
  showWorkTab();
  renderAll();
  fade();
  saveSpaces();
}

function freeTabName() {
  let number = state.spaces.list.length + 1;
  while (state.spaces.list.some((tab) => tab.name === "Tab " + number)) number++;
  return "Tab " + number;
}

/** Opens a new empty tab. */
export function addSpace() {
  if (state.spaces.list.length >= MAX_TABS) return toast("That is the most tabs you can have.");
  const tab = emptyTab(uid(), freeTabName());
  state.spaces.list.push(tab);
  switchSpace(tab.id, { force: true });
}

/** Closes a tab, unless it is the last one. */
export function delSpace(id) {
  const index = state.spaces.list.findIndex((tab) => tab.id === id);
  if (index < 0 || state.spaces.list.length < 2) return;
  const wasActive = id === state.spaces.active;
  state.spaces.list.splice(index, 1);
  if (wasActive) {
    state.spaces.active = state.spaces.list[Math.max(0, index - 1)].id;
    showWorkTab();
  }
  renderAll();
  if (wasActive) fade();
  saveSpaces();
}

/** Shows a view in its own tab, adding the tab if it is closed. */
export function openViewTab(id) {
  if (!state.spaces.viewTabs.includes(id)) state.spaces.viewTabs.push(id);
  setView(id);
  saveSpaces();
}

/** Closes a view's tab, returning to the cards if it was showing. */
export function closeViewTab(id) {
  state.spaces.viewTabs = state.spaces.viewTabs.filter((open) => open !== id);
  if (state.view === id) showWorkTab();
  renderAll();
  saveSpaces();
}

/** Switches the current tab between columns and quadrants. */
export const setMode = (mode) =>
  motion(() => {
    const tab = curSpace();
    if (tab.mode === mode) return;
    tab.mode = mode;
    tab.layout = {};
    saveSpaces();
    renderTabs();
    renderWorkspace();
  });
