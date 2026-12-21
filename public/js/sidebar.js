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

const DELETE_CONFIRM_MS = 3000;

function toggleKindMenu(e) {
  e.stopPropagation();
  for (const id of ["setMenu", "plusMenu", "expMenu"]) $(id).hidden = true;
  if ($("kindMenu").hidden) showKinds();
  else $("kindMenu").hidden = true;
}

function onKindChosen(e) {
  const button = e.target.closest("[data-k]");
  if (!button) return;
  $("kindMenu").hidden = true;
  if (button.dataset.k === "__folder") newFolder();
  else newCard(button.dataset.k);
}

function confirmFolderDelete(button) {
  if (button.dataset.armed) return delFolder(button.dataset.fdel);
  const icon = button.innerHTML;
  button.dataset.armed = "1";
  button.textContent = "Sure?";
  setTimeout(() => {
    if (!button.isConnected) return;
    delete button.dataset.armed;
    button.innerHTML = icon;
  }, DELETE_CONFIRM_MS);
}

// Buttons inside a folder row; each wins over clicking the row itself.
const FOLDER_BUTTONS = [
  ["[data-fold]", (button) => toggleFold(button.dataset.fold)],
  ["[data-fren]", (button) => beginRename(button.dataset.fren)],
  ["[data-fdel]", confirmFolderDelete],
];

function onListClick(e) {
  for (const [selector, run] of FOLDER_BUTTONS) {
    const button = e.target.closest(selector);
    if (!button) continue;
    e.stopPropagation();
    return run(button);
  }
  const row = e.target.closest(".frow");
  if (row && !e.target.closest("input")) toggleFold(row.dataset.fid);
}

/** Wires up the search box, the new menu and the folder rows. */
export function bindSidebar() {
  $("q").oninput = (e) => {
    state.q = e.target.value;
    renderList();
  };
  $("new").onclick = toggleKindMenu;
  $("kindMenu").addEventListener("click", onKindChosen);
  $("list").addEventListener("click", onListClick);
}
