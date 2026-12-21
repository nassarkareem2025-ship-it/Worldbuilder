// Dragging rows in the sidebar: into a folder, or before and after another row.
import { state } from "./state.js";
import { $ } from "./dom.js";
import { dropZone } from "./order.js";
import { moveTo, placeCard } from "./folders.js";

const ROWS = "li[data-id],li[data-fid]";
const ZONE_CLASS = { into: "dropt", before: "drop-before", after: "drop-after" };
const DROP_CLASSES = Object.values(ZONE_CLASS);

let dragId = null;

const clearDrop = () =>
  $("list")
    .querySelectorAll(DROP_CLASSES.map((name) => "." + name).join(","))
    .forEach((x) => x.classList.remove(...DROP_CLASSES));

/** The row under the pointer and what dropping there would do, or null. */
function dropTarget(event) {
  const row = event.target.closest(ROWS + ",.rootdrop");
  if (!dragId || !row) return null;
  if (row.classList.contains("rootdrop")) return { row, zone: "into", id: null };
  const id = row.dataset.id || row.dataset.fid;
  if (id === dragId || state.q) return null;
  const { top, height } = row.getBoundingClientRect();
  const zone = dropZone((event.clientY - top) / height, row.classList.contains("frow"));
  return { row, zone, id };
}

function endDrag() {
  dragId = null;
  $("list").classList.remove("dragging");
  clearDrop();
}

function startDrag(event) {
  const row = event.target.closest(ROWS);
  if (!row) return;
  dragId = row.dataset.id || row.dataset.fid;
  event.dataTransfer.setData("text/plain", "wb:" + dragId);
  event.dataTransfer.effectAllowed = "move";
  $("list").classList.add("dragging");
}

function dragOver(event) {
  const target = dropTarget(event);
  if (!target) return clearDrop();
  event.preventDefault();
  event.dataTransfer.dropEffect = "move";
  if (target.row.classList.contains(ZONE_CLASS[target.zone])) return;
  clearDrop();
  target.row.classList.add(ZONE_CLASS[target.zone]);
}

function drop(event) {
  const target = dropTarget(event);
  if (!target) return;
  event.preventDefault();
  const id = dragId;
  endDrag();
  if (target.zone === "into") moveTo(id, target.id);
  else placeCard(id, { targetId: target.id, zone: target.zone });
}

/** Wires up drag and drop on the sidebar list. */
export function bindSidebarDrag() {
  const list = $("list");
  list.addEventListener("dragstart", startDrag);
  list.addEventListener("dragend", endDrag);
  list.addEventListener("dragover", dragOver);
  list.addEventListener("drop", drop);
}
