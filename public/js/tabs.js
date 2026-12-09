import { S, byId, curSpace, state } from "./state.js";
import { MAX, isFolder } from "./model.js";
import { svg } from "./icons.js";
import { esc, uid } from "./util.js";
import { $ } from "./dom.js";
import { fade, motion, toast } from "./ui.js";
import { renderWorkspace } from "./pane-view.js";
import { renderAll, setView } from "./views.js";
import { closeDoc, openDoc, showPlus } from "./documents.js";
import { worldId } from "./world.js";

export function initSpaces(raw) {
  const ok = (id) => typeof id === "string" && byId(id) && !isFolder(byId(id));
  let list = [];
  if (raw && Array.isArray(raw.list)) {
    list = raw.list
      .filter((s) => s && typeof s.id === "string")
      .slice(0, 12)
      .map((s) => ({
        id: s.id,
        name: String(s.name || "Tab")
          .replace(/^Workspace\b/, "Tab")
          .slice(0, 30),
        open: (Array.isArray(s.open) ? s.open : [])
          .filter(ok)
          .filter((id, i, a) => a.indexOf(id) === i)
          .slice(-MAX),
        layout:
          s.layout && typeof s.layout === "object" && !Array.isArray(s.layout) ? s.layout : {},
        mode: s.mode === "grid" ? "grid" : "columns",
      }));
  }
  if (!list.length) {
    let first = [];
    try {
      first = JSON.parse(localStorage.getItem("wb-open-" + worldId) || "[]")
        .filter(ok)
        .slice(-MAX);
    } catch (e) {}
    {
      const c0 = state.cards.find((c) => !isFolder(c));
      if (!first.length && c0) first = [c0.id];
    }
    list = [{ id: uid(), name: "Tab 1", open: first, layout: {}, mode: "columns" }];
  }
  state.spaces = {
    active: list.some((s) => s.id === (raw && raw.active)) ? raw.active : list[0].id,
    list,
    docTabs: (raw && Array.isArray(raw.docTabs) ? raw.docTabs : [])
      .filter(
        (id, i, a) =>
          typeof id === "string" && a.indexOf(id) === i && state.docs.some((d) => d.id === id),
      )
      .slice(0, 12),
    split: !!(raw && raw.split),
  };
}
export function pruneSpaces() {
  let ch = false;
  for (const s of state.spaces.list) {
    const o = s.open.filter((id) => byId(id) && !isFolder(byId(id)));
    if (o.length !== s.open.length) {
      s.open = o;
      ch = true;
    }
    for (const id of Object.keys(s.layout))
      if (!s.open.includes(id)) {
        delete s.layout[id];
        ch = true;
      }
  }
  return ch;
}
let spTimer;
export function saveSpaces() {
  clearTimeout(spTimer);
  spTimer = setTimeout(() => {
    fetch(`/api/worlds/${worldId}/workspaces`, {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(state.spaces),
    })
      .then((r) => {
        if (!r.ok) throw new Error("save failed");
      })
      .catch(() => {
        $("note").hidden = false;
      });
  }, 300);
}
export function renderTabs() {
  const many = state.spaces.list.length > 1;
  $("wtabs").innerHTML = state.spaces.list
    .map(
      (s) =>
        `<span class="wtab ${s.id === state.spaces.active && (state.view === "work" || (state.view === "doc" && state.spaces.split)) ? "on" : ""}" data-ws="${s.id}"><button class="wl" data-wact="pick" title="Double-click to rename">${svg("app-window")}${esc(s.name)}</button>${many ? `<button class="wx" data-wact="del" aria-label="Delete tab ${esc(s.name)}">×</button>` : ""}</span>`,
    )
    .join("");
  $("wtabs").insertAdjacentHTML(
    "beforeend",
    (state.spaces.docTabs || [])
      .map((id) => state.docs.find((d) => d.id === id))
      .filter(Boolean)
      .map(
        (d) =>
          `<span class="wtab ${state.curDoc && state.curDoc.id === d.id && (state.view === "doc" || (state.view === "work" && state.spaces.split)) ? "on" : ""}" data-doc="${d.id}"><button class="wl" data-wact="pickdoc">${svg("file-text")}${esc(d.title)}</button><button class="wx" data-wact="closedoc" aria-label="Close document ${esc(d.title)}">×</button></span>`,
      )
      .join(""),
  );
  $("tGraph").className = state.view === "graph" ? "on" : "";
  $("tAssets").className = state.view === "assets" ? "on" : "";
  $("tSplit").className = state.spaces.split ? "on" : "";
  {
    const g = curSpace() && curSpace().mode === "grid";
    $("tLayout").innerHTML = svg(g ? "layout-grid" : "columns-3");
    $("tLayout").title = g
      ? "Layout: quadrants. Click for columns."
      : "Layout: columns. Click for quadrants.";
    $("tLayout").setAttribute("aria-label", $("tLayout").title);
  }
}
function switchSpace(id, force) {
  if (!force && id === state.spaces.active && state.view === "work") return;
  state.spaces.active = id;
  state.view = "work";
  setView("work");
  state.focusId = S.open.at(-1) ?? null;
  renderAll();
  fade();
  saveSpaces();
}
export function addSpace() {
  if (state.spaces.list.length >= 12) {
    toast("That is the most tabs you can have.");
    return;
  }
  let n = state.spaces.list.length + 1;
  while (state.spaces.list.some((s) => s.name === "Tab " + n)) n++;
  const s = { id: uid(), name: "Tab " + n, open: [], layout: {}, mode: "columns" };
  state.spaces.list.push(s);
  switchSpace(s.id, true);
}
function delSpace(id) {
  if (state.spaces.list.length < 2) return;
  const i = state.spaces.list.findIndex((s) => s.id === id);
  if (i < 0) return;
  const wasActive = id === state.spaces.active;
  state.spaces.list.splice(i, 1);
  if (wasActive) {
    state.spaces.active = state.spaces.list[Math.max(0, i - 1)].id;
    state.view = "work";
    setView("work");
    state.focusId = S.open.at(-1) ?? null;
  }
  renderAll();
  if (wasActive) fade();
  saveSpaces();
}
export const setMode = (m) =>
  motion(() => {
    const sp = curSpace();
    if (sp.mode === m) return;
    sp.mode = m;
    sp.layout = {};
    saveSpaces();
    renderTabs();
    renderWorkspace();
  });

export function bindTabs() {
  $("wtabs").addEventListener("click", (e) => {
    const t = e.target.closest(".wtab"),
      b = e.target.closest("[data-wact]");
    if (!t || !b) return;
    if (b.dataset.wact === "closedoc") closeDoc(t.dataset.doc);
    else if (b.dataset.wact === "pickdoc") {
      if (!(state.view === "doc" && state.curDoc && state.curDoc.id === t.dataset.doc))
        openDoc(t.dataset.doc);
    } else if (b.dataset.wact === "del") delSpace(t.dataset.ws);
    else switchSpace(t.dataset.ws);
  });
  $("wtabs").addEventListener("dblclick", (e) => {
    const b = e.target.closest(".wl");
    if (!b) return;
    const t = b.closest(".wtab"),
      s = state.spaces.list.find((x) => x.id === t.dataset.ws);
    if (!s) return;
    const i = document.createElement("input");
    i.className = "wren";
    i.value = s.name;
    i.maxLength = 30;
    i.setAttribute("aria-label", "Tab name");
    b.replaceWith(i);
    i.focus();
    i.select();
    let done = false;
    const fin = (ok) => {
      if (done) return;
      done = true;
      if (ok && i.value.trim()) {
        s.name = i.value.trim();
        saveSpaces();
      }
      renderTabs();
    };
    i.onblur = () => fin(true);
    i.onkeydown = (ev) => {
      if (ev.key === "Enter") fin(true);
      if (ev.key === "Escape") fin(false);
    };
  });
  $("wAdd").onclick = (e) => {
    e.stopPropagation();
    $("expMenu").hidden = true;
    const m = $("plusMenu");
    if (m.hidden) showPlus();
    else m.hidden = true;
  };
}
