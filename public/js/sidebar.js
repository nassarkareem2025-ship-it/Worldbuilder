import { state } from "./state.js";
import { KINDS } from "./model.js";
import { iconType, svg } from "./icons.js";
import { esc, norm } from "./util.js";
import { $ } from "./dom.js";
import { newCard } from "./cards.js";
import { beginRename, delFolder, newFolder, toggleFold } from "./folders.js";
import { listHtml } from "./sidebar-list.js";

export function renderList() {
  const fd = state.docs.filter((d) => !state.q || norm(d.title).includes(norm(state.q)));
  const dh = fd.length
    ? `<li class="lhd">Documents</li>` +
      fd
        .map(
          (d) =>
            `<li data-doc="${d.id}" class="${state.view === "doc" && state.curDoc && state.curDoc.id === d.id ? "on" : ""}">${svg("file-text", "var(--mute)")}<span class="lt">${esc(d.title)}</span><small>document</small></li>`,
        )
        .join("")
    : "";
  const body = listHtml() + dh;
  $("list").innerHTML = body
    ? body + `<li class="rootdrop" data-root="1">Drop here to take it out of its folder</li>`
    : `<li class="empty">Nothing here yet</li>`;
}
function showKinds() {
  const m = $("kindMenu");
  const extra = [
    ...new Set(
      state.cards
        .map((x) => x.type)
        .filter((t) => t && t !== "folder" && !KINDS.some((k) => k[0] === t)),
    ),
  ].sort();
  m.innerHTML =
    `<button data-k="__folder"><b>${svg("folder", "#d9a441")}Folder</b><em>A container for organizing cards. Not a card.</em></button><div class="msep"></div><div class="mhd">New card</div>` +
    KINDS.map(
      (k) =>
        `<button data-k="${k[0]}"><b>${iconType(k[0])}${esc(k[1])}</b><em>${esc(k[2])}</em></button>`,
    ).join("") +
    (extra.length
      ? `<div class="msep"></div><div class="mhd">Other types in this world</div>` +
        extra
          .map(
            (t) =>
              `<button data-k="${esc(t)}"><b>${iconType(t)}${esc(t[0].toUpperCase() + t.slice(1))}</b></button>`,
          )
          .join("")
      : "");
  const r = $("new").getBoundingClientRect();
  m.style.left = Math.max(8, Math.min(r.left, innerWidth - 300)) + "px";
  m.style.top = r.bottom + 6 + "px";
  m.hidden = false;
}

export function bindSidebar() {
  $("q").oninput = (e) => {
    state.q = e.target.value;
    renderList();
  };
  $("new").onclick = (e) => {
    e.stopPropagation();
    $("setMenu").hidden = true;
    $("plusMenu").hidden = true;
    $("expMenu").hidden = true;
    const m = $("kindMenu");
    if (m.hidden) showKinds();
    else m.hidden = true;
  };
  $("kindMenu").addEventListener("click", (e) => {
    const b = e.target.closest("[data-k]");
    if (!b) return;
    $("kindMenu").hidden = true;
    if (b.dataset.k === "__folder") newFolder();
    else newCard(b.dataset.k);
  });
  $("list").addEventListener("click", (e) => {
    const fb = e.target.closest("[data-fold]");
    if (fb) {
      e.stopPropagation();
      toggleFold(fb.dataset.fold);
      return;
    }
    const rn = e.target.closest("[data-fren]");
    if (rn) {
      e.stopPropagation();
      beginRename(rn.dataset.fren);
      return;
    }
    const dl = e.target.closest("[data-fdel]");
    if (dl) {
      e.stopPropagation();
      if (dl.dataset.armed) {
        delFolder(dl.dataset.fdel);
        return;
      }
      const o = dl.innerHTML;
      dl.dataset.armed = "1";
      dl.textContent = "Sure?";
      setTimeout(() => {
        if (dl.isConnected) {
          delete dl.dataset.armed;
          dl.innerHTML = o;
        }
      }, 3000);
      return;
    }
    const fr = e.target.closest(".frow");
    if (fr && !e.target.closest("input")) toggleFold(fr.dataset.fid);
  });
}
