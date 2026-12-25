// Draws the rows of the sidebar list: search results, or the tree of folders and cards.
import { S, state } from "./state.js";
import { isFolder } from "./model.js";
import { iconColor, iconFor, svg } from "./icons.js";
import { esc } from "./util.js";
import { compareSiblings } from "./order.js";
import { cardMatches } from "./search.js";
import { folderOf, isOpen } from "./folders.js";

const expander = (id, has, open) =>
  has
    ? `<button class="fold" data-fold="${id}" aria-label="${open ? "Collapse" : "Expand"}">${svg(open ? "chevron-down" : "chevron-right")}</button>`
    : `<span class="fold"></span>`;

function cardRow(card, { depth = 0, children = 0, open = false } = {}) {
  const classes = `${S.open.includes(card.id) ? "open" : ""} ${card.id === state.focusId ? "on" : ""}`;
  return `<li data-id="${card.id}" draggable="true" style="--d:${depth}" class="${classes}">${expander(card.id, children > 0, open)}${iconFor(card)}<span class="lt">${esc(card.title)}</span><small>${esc(card.type)}</small></li>`;
}

const folderButtons = (id) =>
  `<span class="fact"><button data-fren="${id}" aria-label="Rename folder" title="Rename">${svg("pencil")}</button><button data-fdel="${id}" aria-label="Delete folder" title="Delete folder (cards inside are kept)">${svg("x")}</button></span>`;

function folderRow(folder, { depth = 0, children = 0, open = false } = {}) {
  const icon = svg(open && children > 0 ? "folder-open" : "folder", iconColor(folder));
  return `<li class="frow" data-fid="${folder.id}" draggable="true" style="--d:${depth}">${expander(folder.id, children > 0, open)}${icon}<span class="fname">${esc(folder.title)}</span><small>${children || ""}</small>${folderButtons(folder.id)}</li>`;
}

const row = (card, options) => (isFolder(card) ? folderRow(card, options) : cardRow(card, options));

function searchHtml() {
  return state.cards
    .filter((card) => !isFolder(card) && cardMatches(card, state.q))
    .map((card) => cardRow(card))
    .join("");
}

function groupByParent(cards) {
  const byParent = new Map();
  for (const card of cards) {
    const parent = folderOf(card);
    if (!byParent.has(parent)) byParent.set(parent, []);
    byParent.get(parent).push(card);
  }
  return byParent;
}

/** Marks everything under a closed row as dealt with, so it isn't listed again as an orphan. */
function markHidden(tree, parentId) {
  for (const child of tree.byParent.get(parentId) || []) {
    if (tree.seen.has(child.id)) continue;
    tree.seen.add(child.id);
    markHidden(tree, child.id);
  }
}

// A folder's contents sit in their own box, so their indent starts again from zero.
function childrenHtml(tree, parent, depth) {
  if (!isFolder(parent)) return branchHtml(tree, parent.id, depth + 1);
  return `<li class="fgroup" style="--d:${depth}" role="none"><ul>${branchHtml(tree, parent.id, 0)}</ul></li>`;
}

function nodeHtml(tree, card, depth) {
  const children = (tree.byParent.get(card.id) || []).length;
  const open = isOpen(card.id);
  const html = row(card, { depth, children, open });
  if (!children) return html;
  if (open) return html + childrenHtml(tree, card, depth);
  markHidden(tree, card.id);
  return html;
}

function branchHtml(tree, parentId, depth) {
  let html = "";
  for (const card of [...(tree.byParent.get(parentId) || [])].sort(compareSiblings)) {
    if (tree.seen.has(card.id)) continue;
    tree.seen.add(card.id);
    html += nodeHtml(tree, card, depth);
  }
  return html;
}

// Cards whose parents form a loop are unreachable from the top, so list them there anyway.
const orphansHtml = (tree) =>
  state.cards
    .filter((card) => !tree.seen.has(card.id))
    .map((card) => row(card, { open: isFolder(card) }))
    .join("");

/** The sidebar rows for the current search, or for the whole tree. */
export function listHtml() {
  if (state.q) return searchHtml();
  const tree = { byParent: groupByParent(state.cards), seen: new Set() };
  const reachable = branchHtml(tree, null, 0);
  return reachable + orphansHtml(tree);
}
