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

export function bindDocuments() {
  paper.addEventListener("input", () => {
    if (!state.curDoc) return;
    state.curDoc.html = paper.innerHTML;
    state.curDoc.updatedAt = new Date().toISOString();
    queueDocSave();
  });
  paper.addEventListener("paste", (e) => {
    e.preventDefault();
    const cd = e.clipboardData || window.clipboardData,
      h = cd.getData("text/html"),
      t = cd.getData("text/plain");
    document.execCommand("insertHTML", false, h ? clean(h) : esc(t).replace(/\n/g, "<br>"));
  });
  paper.addEventListener("drop", (e) => e.preventDefault());
  $("dtitle").addEventListener("input", (e) => {
    if (!state.curDoc) return;
    state.curDoc.title = e.target.value.trim() || "Untitled document";
    state.curDoc.updatedAt = new Date().toISOString();
    renderTabs();
    renderList();
    queueDocSave();
  });
  twice($("dDel"), "Click again to delete", () => {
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
  });
  document.addEventListener("selectionchange", () => {
    const sel = getSelection();
    if (sel.rangeCount && paper.contains(sel.anchorNode))
      savedRange = sel.getRangeAt(0).cloneRange();
  });
  $("dtools").addEventListener("mousedown", (e) => {
    if (e.target.closest("button")) e.preventDefault();
  });
  $("dtools").addEventListener("click", (e) => {
    const b = e.target.closest("[data-cmd]");
    if (!b) return;
    restoreSel();
    document.execCommand(b.dataset.cmd, false, null);
    paper.dispatchEvent(new Event("input"));
  });
  $("dblock").addEventListener("change", (e) => {
    restoreSel();
    document.execCommand("formatBlock", false, e.target.value);
    paper.dispatchEvent(new Event("input"));
  });
  $("dLinkBtn").onclick = () => {
    if (!savedRange || savedRange.collapsed) {
      toast("Select the words to link first.");
      return;
    }
    $("dLinkRow").hidden = false;
    $("dLink").value = "";
    $("dLink").focus();
  };
  $("dLinkOk").onclick = applyLink;
  $("dLink").addEventListener("keydown", (e) => {
    if (e.key === "Enter") {
      e.preventDefault();
      applyLink();
    }
    if (e.key === "Escape") $("dLinkRow").hidden = true;
  });
}
