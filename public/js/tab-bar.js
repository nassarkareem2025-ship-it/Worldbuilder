// Draws the tab bar and handles clicks and renaming on it.
import { curSpace, state } from "./state.js";
import { svg } from "./icons.js";
import { esc } from "./util.js";
import { $ } from "./dom.js";
import { closeDoc, openDoc, showPlus } from "./documents.js";
import { closeViewTab, delSpace, openViewTab, saveSpaces, switchSpace } from "./tabs.js";
import { TAB_NAME_LENGTH } from "./tab-model.js";
import { viewInfo } from "./view-list.js";

const LAYOUTS = {
  grid: { icon: "layout-grid", title: "Layout: quadrants. Click for columns." },
  columns: { icon: "columns-3", title: "Layout: columns. Click for quadrants." },
};

const showsCards = () => state.view === "work" || (state.view === "doc" && state.spaces.split);
const showsDoc = () => state.view === "doc" || (state.view === "work" && state.spaces.split);

function spaceTabHtml(tab) {
  const on = tab.id === state.spaces.active && showsCards() ? "on" : "";
  const close =
    state.spaces.list.length > 1
      ? `<button class="wx" data-wact="del" aria-label="Delete tab ${esc(tab.name)}">${svg("x")}</button>`
      : "";
  return `<span class="wtab ${on}" data-ws="${tab.id}"><button class="wl" data-wact="pick" title="Double-click to rename">${svg("app-window")}${esc(tab.name)}</button>${close}</span>`;
}

function docTabHtml(doc) {
  const on = state.curDoc && state.curDoc.id === doc.id && showsDoc() ? "on" : "";
  return `<span class="wtab ${on}" data-doc="${doc.id}"><button class="wl" data-wact="pickdoc">${svg("file-text")}${esc(doc.title)}</button><button class="wx" data-wact="closedoc" aria-label="Close document ${esc(doc.title)}">${svg("x")}</button></span>`;
}

function viewTabHtml(id) {
  const { label } = viewInfo(id);
  const on = state.view === id ? "on" : "";
  return `<span class="wtab ${on}" data-view="${id}"><button class="wl" data-wact="pickview">${svg(id)}${label}</button><button class="wx" data-wact="closeview" aria-label="Close ${label} tab">${svg("x")}</button></span>`;
}

const openDocs = () =>
  (state.spaces.docTabs || []).map((id) => state.docs.find((d) => d.id === id)).filter(Boolean);

function renderLayoutButton() {
  const { icon, title } = LAYOUTS[curSpace()?.mode === "grid" ? "grid" : "columns"];
  const button = $("tLayout");
  button.innerHTML = svg(icon);
  button.title = title;
  button.setAttribute("aria-label", title);
}

/** Redraws the tabs and the state of the buttons beside them. */
export function renderTabs() {
  $("wtabs").innerHTML =
    state.spaces.list.map(spaceTabHtml).join("") + openDocs().map(docTabHtml).join("") + (state.spaces.viewTabs || []).map(viewTabHtml).join("");
  $("tSplit").className = state.spaces.split ? "on" : "";
  renderLayoutButton();
}

const showsThisDoc = (id) => state.view === "doc" && state.curDoc && state.curDoc.id === id;

const TAB_ACTIONS = {
  pick: (tab) => switchSpace(tab.dataset.ws),
  del: (tab) => delSpace(tab.dataset.ws),
  pickdoc: (tab) => showsThisDoc(tab.dataset.doc) || openDoc(tab.dataset.doc),
  closedoc: (tab) => closeDoc(tab.dataset.doc),
  pickview: (tab) => openViewTab(tab.dataset.view),
  closeview: (tab) => closeViewTab(tab.dataset.view),
};

function onTabClick(event) {
  const tab = event.target.closest(".wtab");
  const button = event.target.closest("[data-wact]");
  if (tab && button) TAB_ACTIONS[button.dataset.wact](tab);
}

function nameInput(name) {
  const input = document.createElement("input");
  input.className = "wren";
  input.value = name;
  input.maxLength = TAB_NAME_LENGTH;
  input.setAttribute("aria-label", "Tab name");
  return input;
}

function finishRename(tab, name) {
  if (name && name.trim()) {
    tab.name = name.trim();
    saveSpaces();
  }
  renderTabs();
}

function beginRename(label, tab) {
  const input = nameInput(tab.name);
  label.replaceWith(input);
  input.focus();
  input.select();
  let done = false;
  const finish = (keep) => {
    if (done) return;
    done = true;
    finishRename(tab, keep ? input.value : null);
  };
  input.onblur = () => finish(true);
  input.onkeydown = (event) => {
    if (event.key === "Enter") finish(true);
    if (event.key === "Escape") finish(false);
  };
}

function onTabDoubleClick(event) {
  const label = event.target.closest(".wl");
  const id = label?.closest(".wtab").dataset.ws;
  const tab = state.spaces.list.find((x) => x.id === id);
  if (tab) beginRename(label, tab);
}

function onAddClick(event) {
  event.stopPropagation();
  $("expMenu").hidden = true;
  const menu = $("plusMenu");
  if (menu.hidden) showPlus();
  else menu.hidden = true;
}

/** Wires up the tab bar. */
export function bindTabs() {
  $("wtabs").addEventListener("click", onTabClick);
  $("wtabs").addEventListener("dblclick", onTabDoubleClick);
  $("wAdd").onclick = onAddClick;
}
