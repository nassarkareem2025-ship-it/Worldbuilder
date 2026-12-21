import { S, byId, curSpace, state, zmap } from "./state.js";
import { MAX, isFolder } from "./model.js";
import { $, ws } from "./dom.js";
import { saveSpaces } from "./tabs.js";
import { renderTabs } from "./tab-bar.js";
import { relayout } from "./layout.js";
import { renderList } from "./sidebar.js";
import { renderWorkspace } from "./pane-view.js";
import { renderGraph } from "./graph.js";
import { renderTimeline } from "./timeline.js";
import { renderMaps } from "./maps.js";
import { renderCanvas } from "./canvas.js";
import { VIEW_TABS } from "./view-list.js";
import { motion } from "./ui.js";
import { toggleFold } from "./folders.js";
import { renderAssets } from "./assets.js";

const RENDERERS = {
  graph: () => (window.d3 ? renderGraph() : ($("gsvg").innerHTML = "")),
  timeline: () => renderTimeline(),
  maps: () => renderMaps(),
  canvas: () => renderCanvas(),
  assets: () => renderAssets(),
};
function applyPanes() {
  const sp = !!state.spaces.split;
  ws.hidden = !(state.view === "work" || (state.view === "doc" && sp));
  VIEW_TABS.forEach((view) => ($(view.element).hidden = state.view !== view.id));
  $("assets").hidden = state.view !== "assets";
  $("docv").hidden = !(state.curDoc && (state.view === "doc" || (state.view === "work" && sp)));
}
export function setView(v) {
  state.view = v;
  applyPanes();
  renderTabs();
  if (RENDERERS[v]) RENDERERS[v]();
  else if (state.spaces.list.length) relayout();
}
export function renderAll() {
  renderTabs();
  renderList();
  renderWorkspace();
  if (state.view !== "assets") RENDERERS[state.view]?.();
}
export function openCard(id) {
  if (isFolder(byId(id))) {
    toggleFold(id);
    return;
  }
  motion(() => {
    const sp = curSpace();
    if (!S.open.includes(id)) {
      S.open.push(id);
      if (S.open.length > MAX) {
        const gone = S.open.shift();
        delete sp.layout[gone];
      }
    }
    state.zTop++;
    zmap[id] = state.zTop;
    state.focusId = id;
    state.view = "work";
    setView("work");
    renderAll();
    saveSpaces();
  });
  ws.querySelector(`[data-pane="${id}"]`)?.scrollIntoView({ block: "nearest" });
}
export const closePane = (id) =>
  motion(() => {
    const sp = curSpace();
    S.open = S.open.filter((x) => x !== id);
    delete sp.layout[id];
    if (state.focusId === id) state.focusId = S.open.at(-1) ?? null;
    saveSpaces();
    renderAll();
  });

export function bindViews() {
  addEventListener("resize", () => {
    if ((state.view === "work" || state.view === "doc") && state.spaces.list.length && !ws.hidden)
      relayout();
  });
  $("lb").onclick = () => $("lb").close();
}
