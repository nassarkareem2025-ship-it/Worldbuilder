import { state } from "./state.js";
import { svg } from "./icons.js";
import { esc, uid } from "./util.js";
import { $ } from "./dom.js";
import { toast, twice } from "./ui.js";
import { saveSpaces } from "./tabs.js";
import { renderTabs } from "./tab-bar.js";
import { parseUrl } from "./refs.js";
import { renderList } from "./sidebar.js";
import { renderAll, setView } from "./views.js";
import { clean } from "./sanitize.js";
import { VIEW_TABS } from "./view-list.js";
import { worldId } from "./world.js";

const DOCAPI = "/api/worlds/" + worldId + "/docs";
let dTimer;
let dchain = Promise.resolve();
let savedRange = null;
export async function loadDocs() {
  try {
    const r = await fetch(DOCAPI);
    if (r.ok) {
      const a = await r.json();
      state.docs = Array.isArray(a)
        ? a
            .filter((d) => d && typeof d.id === "string")
            .map((d) => ({
              id: d.id,
              title: String(d.title || "Untitled document").slice(0, 120),
              html: typeof d.html === "string" ? d.html : "",
              updatedAt: d.updatedAt || "",
            }))
        : [];
    }
  } catch (e) {}
}
export function saveDocs() {
  dchain = dchain
    .then(async () => {
      const r = await fetch(DOCAPI, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(state.docs),
      });
      if (!r.ok) throw new Error("save failed");
    })
    .catch(() => {
      $("note").hidden = false;
      toast("Couldn’t save the document. Is the server up to date and running?");
      $("dstat").textContent = "Not saved";
    });
  return dchain;
}
function queueDocSave() {
  clearTimeout(dTimer);
  $("dstat").textContent = "Saving…";
  dTimer = setTimeout(() => {
    saveDocs().then(() => {
      if ($("dstat").textContent === "Saving…") $("dstat").textContent = "Saved";
    });
  }, 600);
}
export function openDoc(id, keep) {
  const d = state.docs.find((x) => x.id === id);
  if (!d) return;
  state.curDoc = d;
  $("dtitle").value = d.title === "Untitled document" ? "" : d.title;
  $("paper").innerHTML = clean(d.html) || "<p><br></p>";
  $("dstat").textContent = "";
  $("dLinkRow").hidden = true;
  if (!state.spaces.docTabs.includes(id)) {
    state.spaces.docTabs.push(id);
    saveSpaces();
  }
  setView(keep ? state.view : "doc");
  renderList();
  $("plusMenu").hidden = true;
  if (!keep) {
    if (!d.html || d.title === "Untitled document") $("dtitle").focus();
    else $("paper").focus();
  }
}
export function newDoc(keep) {
  const d = {
    id: uid(),
    title: "Untitled document",
    html: "<p><br></p>",
    updatedAt: new Date().toISOString(),
  };
  state.docs.unshift(d);
  saveDocs();
  openDoc(d.id, keep);
}
export function closeDoc(id) {
  id = id || (state.curDoc && state.curDoc.id);
  if (!id) return;
  clearTimeout(dTimer);
  saveDocs();
  state.spaces.docTabs = state.spaces.docTabs.filter((x) => x !== id);
  saveSpaces();
  if (state.curDoc && state.curDoc.id === id) {
    state.curDoc = null;
    setView("work");
  }
  renderAll();
}
export function showPlus() {
  const m = $("plusMenu");
  m.innerHTML = `<button data-pm="space">${svg("app-window")} New tab</button><button data-pm="doc">${svg("file-text")} New document</button>${VIEW_TABS.map((v) => `<button data-pm="view" data-v="${v.id}">${svg(v.id)} ${v.label}</button>`).join("")}<div class="msep"></div><div class="mhd">Documents</div>${state.docs.length ? state.docs.map((d) => `<button data-pm="open" data-d="${d.id}">${esc(d.title)}</button>`).join("") : `<div class="mnone">No documents yet</div>`}`;
  const r = $("wAdd").getBoundingClientRect();
  m.style.left = Math.max(8, Math.min(r.left, innerWidth - 260)) + "px";
  m.style.top = r.bottom + 6 + "px";
  m.hidden = false;
}
export const paper = $("paper");
function restoreSel() {
  paper.focus();
  if (savedRange) {
    const sel = getSelection();
    sel.removeAllRanges();
    sel.addRange(savedRange);
  }
}
function applyLink() {
  const u = parseUrl($("dLink").value);
  if (!u) {
    toast("Paste a full web link, such as https://example.com");
    return;
  }
  restoreSel();
  document.execCommand("createLink", false, u);
  $("dLinkRow").hidden = true;
  paper.dispatchEvent(new Event("input"));
}

function touchDoc() {
  state.curDoc.updatedAt = new Date().toISOString();
  queueDocSave();
}

// Editing commands act on the saved selection, then count as typing.
function runCommand(command, value = null) {
  restoreSel();
  document.execCommand(command, false, value);
  paper.dispatchEvent(new Event("input"));
}

function onPaste(e) {
  e.preventDefault();
  const data = e.clipboardData || window.clipboardData;
  const html = data.getData("text/html");
  const text = data.getData("text/plain");
  document.execCommand("insertHTML", false, html ? clean(html) : esc(text).replace(/\n/g, "<br>"));
}

function bindPaper() {
  paper.addEventListener("input", () => {
    if (!state.curDoc) return;
    state.curDoc.html = paper.innerHTML;
    touchDoc();
  });
  paper.addEventListener("paste", onPaste);
  paper.addEventListener("drop", (e) => e.preventDefault());
  document.addEventListener("selectionchange", () => {
    const sel = getSelection();
    if (sel.rangeCount && paper.contains(sel.anchorNode)) savedRange = sel.getRangeAt(0).cloneRange();
  });
}

function onTitleInput(e) {
  if (!state.curDoc) return;
  state.curDoc.title = e.target.value.trim() || "Untitled document";
  renderTabs();
  renderList();
  touchDoc();
}

function deleteCurrentDoc() {
  if (!state.curDoc) return;
  clearTimeout(dTimer);
  const gone = state.curDoc.id;
  state.docs = state.docs.filter((d) => d !== state.curDoc);
  saveDocs();
  state.spaces.docTabs = state.spaces.docTabs.filter((x) => x !== gone);
  saveSpaces();
  state.curDoc = null;
  setView("work");
  renderAll();
  toast("Document deleted.");
}

function bindFormatting() {
  $("dtools").addEventListener("mousedown", (e) => {
    if (e.target.closest("button")) e.preventDefault();
  });
  $("dtools").addEventListener("click", (e) => {
    const button = e.target.closest("[data-cmd]");
    if (button) runCommand(button.dataset.cmd);
  });
  $("dblock").addEventListener("change", (e) => runCommand("formatBlock", e.target.value));
}

function openLinkRow() {
  if (!savedRange || savedRange.collapsed) return toast("Select the words to link first.");
  $("dLinkRow").hidden = false;
  $("dLink").value = "";
  $("dLink").focus();
}

function onLinkKey(e) {
  if (e.key === "Enter") {
    e.preventDefault();
    applyLink();
  }
  if (e.key === "Escape") $("dLinkRow").hidden = true;
}

/** Wires up the document editor. */
export function bindDocuments() {
  bindPaper();
  bindFormatting();
  $("dtitle").addEventListener("input", onTitleInput);
  twice($("dDel"), "Click again to delete", deleteCurrentDoc);
  $("dLinkBtn").onclick = openLinkRow;
  $("dLinkOk").onclick = applyLink;
  $("dLink").addEventListener("keydown", onLinkKey);
}
