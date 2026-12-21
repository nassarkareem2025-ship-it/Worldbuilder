// Turns the saved tab layout, which may be old or damaged, into a safe one. Pure.
import { MAX } from "./model.js";
import { VIEW_IDS } from "./view-list.js";

export const MAX_TABS = 12;
export const TAB_NAME_LENGTH = 30;

const isPlainObject = (value) => Boolean(value) && typeof value === "object" && !Array.isArray(value);
const listOf = (value) => (Array.isArray(value) ? value : []);
const unique = (ids) => [...new Set(ids)];

/** A tab with nothing open in it. */
export const emptyTab = (id, name) => ({ id, name, open: [], layout: {}, mode: "columns" });

const tabName = (name) =>
  String(name || "Tab")
    .replace(/^Workspace\b/, "Tab")
    .slice(0, TAB_NAME_LENGTH);

const normalizeTab = (tab, isCard) => ({
  id: tab.id,
  name: tabName(tab.name),
  open: unique(listOf(tab.open).filter(isCard)).slice(-MAX),
  layout: isPlainObject(tab.layout) ? tab.layout : {},
  mode: tab.mode === "grid" ? "grid" : "columns",
});

const savedTabs = (saved, isCard) =>
  listOf(saved.list)
    .filter((tab) => tab && typeof tab.id === "string")
    .slice(0, MAX_TABS)
    .map((tab) => normalizeTab(tab, isCard));

/**
 * Builds the tab state. `world` supplies isCard(id), isDoc(id) and firstTab(), used when none are saved.
 */
export function normalizeSpaces(raw, world) {
  const saved = isPlainObject(raw) ? raw : {};
  const tabs = savedTabs(saved, world.isCard);
  const list = tabs.length ? tabs : [world.firstTab()];
  const docTabs = unique(listOf(saved.docTabs)).filter((id) => typeof id === "string" && world.isDoc(id));
  return {
    active: list.some((tab) => tab.id === saved.active) ? saved.active : list[0].id,
    list,
    docTabs: docTabs.slice(0, MAX_TABS),
    split: Boolean(saved.split),
    viewTabs: unique(listOf(saved.viewTabs)).filter((id) => VIEW_IDS.includes(id)),
  };
}
