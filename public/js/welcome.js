// What an empty tab shows: starting points for a new world, or an overview of an existing one.
import { state } from "./state.js";
import { KINDS, isFolder, okFile } from "./model.js";
import { iconFor, iconType, svg } from "./icons.js";
import { esc } from "./util.js";
import { $ } from "./dom.js";
import { worldId } from "./world.js";
import { VIEW_TABS } from "./view-list.js";
import { excerptOf, pictureOf, recentItems, worldStats } from "./welcome-stats.js";

const imageUrl = (file) => `/images/${worldId}/${file}`;

const kindTile = ([kind, label, description]) =>
  `<button class="stile" data-kind="${kind}"><b>${iconType(kind)}${label}</b><em>${description}</em></button>`;

const emptyWorldHtml = () =>
  `<div class="suggest island"><h2>Your world is empty</h2><p>Begin with one of these. Each comes with sections you can fill in, rename, or delete.</p><div class="skinds">${KINDS.map(kindTile).join("")}</div></div>`;

const statHtml = (value, label) =>
  `<div class="wstat"><b>${value.toLocaleString()}</b><span>${label}</span></div>`;

const statsHtml = ({ words, cards, connections }) =>
  `<div class="wstats">${statHtml(words, "words")}${statHtml(cards, cards === 1 ? "card" : "cards")}${statHtml(connections, connections === 1 ? "connection" : "connections")}</div>`;

const thumbHtml = (card) =>
  okFile(card.cover)
    ? `<img class="wthumb" src="${imageUrl(card.cover)}" alt="">`
    : `<span class="wico">${iconFor(card)}</span>`;

const cardRowHtml = ({ id, title, source }) =>
  `<button class="wrow" data-wc="${id}">${thumbHtml(source)}<span>${esc(title)}</span><small>${esc(source.type)}</small></button>`;

const docRowHtml = ({ id, title }) =>
  `<button class="wrow" data-wd="${id}"><span class="wico">${svg("file-text")}</span><span>${esc(title)}</span><small>document</small></button>`;

const ROW_HTML = { card: cardRowHtml, doc: docRowHtml };
const OPEN_ATTRIBUTE = { card: "data-wc", doc: "data-wd" };

function featureHtml(item) {
  if (!item) return "";
  const isCard = item.kind === "card";
  const picture = isCard ? pictureOf(item.source) : null;
  const kind = isCard ? item.source.type : "document";
  const background = picture ? ` style="background-image:url(${imageUrl(picture)})"` : "";
  return `<button class="wfeat${picture ? "" : " plain"}" ${OPEN_ATTRIBUTE[item.kind]}="${item.id}"${background}><small>Pick up where you left off · ${esc(kind)}</small><strong>${esc(item.title)}</strong><em>${esc(excerptOf(item))}</em></button>`;
}

function columnsHtml(recent) {
  const featured = recent.find((item) => item.kind === "card") || recent[0];
  const rows = recent.map((item) => ROW_HTML[item.kind](item)).join("");
  return `<div class="wcols"><div>${featureHtml(featured)}</div><div><h3>Recent</h3><div class="wrecent">${rows}</div></div></div>`;
}

const viewButton = ({ id, label }) => `<button data-wq="${id}">${svg(id)} ${label}</button>`;

const quickHtml = () =>
  `<div class="wquick"><button data-wq="card">${svg("file-text")} New card</button><button data-wq="doc">${svg("file-text")} New document</button>${VIEW_TABS.filter((view) => view.id !== "graph").map(viewButton).join("")}</div>`;

const graphWidgetHtml = () =>
  `<div class="wgraph"><h3>Graph</h3><button class="wgraphbtn" data-wq="graph" aria-label="Open the graph in its own tab"><svg class="wgsvg" aria-hidden="true"></svg></button></div>`;

function overviewHtml(cards) {
  const title = esc($("wname").textContent || "Your world");
  const stats = statsHtml(worldStats(cards, state.docs));
  const columns = columnsHtml(recentItems(cards, state.docs));
  return `<div class="suggest island"><div class="welcome"><h2>${title}</h2>${stats}${quickHtml()}${columns}${graphWidgetHtml()}</div></div>`;
}

/** The HTML for a tab with no cards open. */
export function suggestHtml() {
  const cards = state.cards.filter((c) => !isFolder(c));
  return cards.length ? overviewHtml(cards) : emptyWorldHtml();
}
