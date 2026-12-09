import { S, byId, state } from "./state.js";
import { isFolder } from "./model.js";
import { iconColor, iconFor, svg } from "./icons.js";
import { esc, norm } from "./util.js";
import { $ } from "./dom.js";
import { dbDel, dbPut } from "./storage.js";
import { createCard, reload, save } from "./cards.js";
import { toast } from "./ui.js";
import { renderList } from "./sidebar.js";
import { renderAll } from "./views.js";
import { worldId } from "./world.js";

let collapsed = new Set();
try {
  collapsed = new Set(JSON.parse(localStorage.getItem("wb-fold-" + worldId) || "[]"));
} catch (e) {}
const saveFold = () => {
  try {
    localStorage.setItem("wb-fold-" + worldId, JSON.stringify([...collapsed]));
  } catch (e) {}
};
export function toggleFold(id) {
  collapsed.has(id) ? collapsed.delete(id) : collapsed.add(id);
  saveFold();
  renderList();
}
const folderOf = (c) => (c && c.folder && c.folder !== c.id && byId(c.folder) ? c.folder : null);
function inside(id, anc) {
  let n = 0,
    cur = byId(id);
  while (cur && n++ < 100) {
    const p = folderOf(cur);
    if (!p) return false;
    if (p === anc) return true;
    cur = byId(p);
  }
  return false;
}
export async function moveTo(id, fid) {
  const c = byId(id);
  if (!c) return;
  if (fid && (fid === id || (isFolder(c) && inside(fid, id)))) {
    toast("A folder can’t go inside itself.");
    renderAll();
    return;
  }
  if ((c.folder || null) === (fid || null)) return;
  await save(id, { folder: fid || null });
  if (fid && collapsed.has(fid)) {
    collapsed.delete(fid);
    saveFold();
  }
  renderAll();
}
export async function newFolder() {
  let n = 1,
    t = "New folder";
  while (state.cards.some((c) => norm(c.title) === norm(t))) t = "New folder " + ++n;
  const c = await createCard(t, "folder", []);
  if (!c) return;
  renderAll();
  beginRename(c.id);
}
export function beginRename(id) {
  const el = $("list").querySelector(`[data-fid="${id}"] .fname`);
  if (!el) return;
  const i = document.createElement("input");
  i.className = "fren";
  i.value = byId(id).title;
  i.maxLength = 80;
  i.setAttribute("aria-label", "Folder name");
  el.replaceWith(i);
  i.focus();
  i.select();
  let done = false;
  const fin = async (ok) => {
    if (done) return;
    done = true;
    if (ok && i.value.trim() && i.value.trim() !== byId(id).title)
      await save(id, { title: i.value });
    renderList();
  };
  i.onblur = () => fin(true);
  i.onkeydown = (e) => {
    if (e.key === "Enter") fin(true);
    if (e.key === "Escape") fin(false);
  };
  i.onclick = (e) => e.stopPropagation();
}
export async function delFolder(id) {
  const f = byId(id);
  if (!f) return;
  const up = folderOf(f);
  const kids = state.cards.filter((c) => c.folder === id).map((c) => ({ ...c, folder: up }));
  if (kids.length) await dbPut(kids);
  await dbDel(id);
  await reload();
  collapsed.delete(id);
  renderAll();
  toast("Folder deleted. Its cards moved up a level.");
}
const expander = (id, has, open) =>
  has
    ? `<button class="fold" data-fold="${id}" aria-label="${open ? "Collapse" : "Expand"}">${open ? "▾" : "▸"}</button>`
    : `<span class="fold"></span>`;
function cardRow(c, d, has, open) {
  return `<li data-id="${c.id}" draggable="true" style="--d:${d}" class="${S.open.includes(c.id) ? "open" : ""} ${c.id === state.focusId ? "on" : ""}">${expander(c.id, has, open)}${iconFor(c)}<span class="lt">${esc(c.title)}</span><small>${esc(c.type)}</small></li>`;
}
function folderRow(c, d, n, open) {
  return `<li class="frow" data-fid="${c.id}" draggable="true" style="--d:${d}">${expander(c.id, n > 0, open)}${svg(open && n > 0 ? "folder-open" : "folder", iconColor(c))}<span class="fname">${esc(c.title)}</span><small>${n || ""}</small><span class="fact"><button data-fren="${c.id}" aria-label="Rename folder" title="Rename">${svg("pencil")}</button><button data-fdel="${c.id}" aria-label="Delete folder" title="Delete folder (cards inside are kept)">${svg("x")}</button></span></li>`;
}
export function listHtml() {
  if (state.q) {
    return state.cards
      .filter(
        (c) =>
          !isFolder(c) &&
          (norm(c.title).includes(norm(state.q)) ||
            c.tags.some((t) => norm(t).includes(norm(state.q)))),
      )
      .map((c) => cardRow(c, 0, false, false))
      .join("");
  }
  const kids = new Map();
  for (const c of state.cards) {
    const p = folderOf(c);
    if (!kids.has(p)) kids.set(p, []);
    kids.get(p).push(c);
  }
  const seen = new Set();
  let out = "";
  const hide = (p) => {
    for (const k of kids.get(p) || []) {
      if (seen.has(k.id)) continue;
      seen.add(k.id);
      hide(k.id);
    }
  };
  const walk = (p, d) => {
    const arr = (kids.get(p) || [])
      .slice()
      .sort((a, b) => isFolder(b) - isFolder(a) || a.title.localeCompare(b.title));
    for (const c of arr) {
      if (seen.has(c.id)) continue;
      seen.add(c.id);
      const ch = kids.get(c.id) || [],
        open = !collapsed.has(c.id);
      out += isFolder(c) ? folderRow(c, d, ch.length, open) : cardRow(c, d, ch.length > 0, open);
      if (ch.length) {
        if (open) walk(c.id, d + 1);
        else hide(c.id);
      }
    }
  };
  walk(null, 0);
  for (const c of state.cards)
    if (!seen.has(c.id)) {
      seen.add(c.id);
      out += isFolder(c) ? folderRow(c, 0, 0, true) : cardRow(c, 0, false, false);
    }
  return out;
}
export function folderSelectHtml(c) {
  const cur = c.folder && byId(c.folder) ? c.folder : "";
  const opts = [];
  const walk = (p, d) =>
    state.cards
      .filter((x) => isFolder(x) && folderOf(x) === p)
      .sort((a, b) => a.title.localeCompare(b.title))
      .forEach((f) => {
        opts.push([f.id, "  ".repeat(d) + f.title]);
        walk(f.id, d + 1);
      });
  walk(null, 0);
  const parentIsCard = cur && !isFolder(byId(cur));
  return `<label class="pfl">Folder <select class="pfolder" aria-label="Folder"><option value="">No folder</option>${opts.map(([id, t]) => `<option value="${id}" ${id === cur ? "selected" : ""}>${esc(t)}</option>`).join("")}${parentIsCard ? `<option value="${cur}" selected>Inside card: ${esc(byId(cur).title)}</option>` : ""}</select></label>`;
}
let dragId = null;
const clearDrop = () =>
  $("list")
    .querySelectorAll(".dropt")
    .forEach((x) => x.classList.remove("dropt"));

export function bindFolders() {
  $("list").addEventListener("dragstart", (e) => {
    const li = e.target.closest("li[data-id],li[data-fid]");
    if (!li) return;
    dragId = li.dataset.id || li.dataset.fid;
    e.dataTransfer.setData("text/plain", "wb:" + dragId);
    e.dataTransfer.effectAllowed = "move";
    $("list").classList.add("dragging");
  });
  $("list").addEventListener("dragend", () => {
    dragId = null;
    $("list").classList.remove("dragging");
    clearDrop();
  });
  $("list").addEventListener("dragover", (e) => {
    if (!dragId) return;
    const t = e.target.closest(".frow,.rootdrop");
    if (!t) return;
    e.preventDefault();
    e.dataTransfer.dropEffect = "move";
    if (!t.classList.contains("dropt")) {
      clearDrop();
      t.classList.add("dropt");
    }
  });
  $("list").addEventListener("drop", (e) => {
    if (!dragId) return;
    const t = e.target.closest(".frow,.rootdrop");
    if (!t) return;
    e.preventDefault();
    const id = dragId;
    dragId = null;
    $("list").classList.remove("dragging");
    clearDrop();
    moveTo(id, t.dataset.fid || null);
  });
}
