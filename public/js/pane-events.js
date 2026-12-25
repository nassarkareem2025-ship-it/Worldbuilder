import { byId, curSpace, state } from "./state.js";
import { $, ws } from "./dom.js";
import { r4, uid } from "./util.js";
import { uniqueNames } from "./model.js";
import { arm } from "./ui.js";
import { openViewTab, saveSpaces } from "./tabs.js";
import { VIEW_IDS } from "./view-list.js";
import { focusPane, place, wsSize } from "./layout.js";
import { clampRect } from "./geometry.js";
import { createCard, newCard, removeCard, removeImage, save, scheduleSave } from "./cards.js";
import { addRef, parseUrl, removeRef } from "./refs.js";
import { renderList } from "./sidebar.js";
import { autocomplete, rehl, rehlSoon, txVal } from "./editor.js";
import { addMediaFiles, dropFile, okFile, removeCover, setCover, usedAnywhere } from "./media.js";
import { renderWorkspace, secIdx } from "./pane-view.js";
import { closePane, openCard, setView } from "./views.js";
import { moveTo } from "./folders.js";
import { openIconPop } from "./icon-chooser.js";
import { newDoc, openDoc } from "./documents.js";

const CONFIRM = "Sure?";
const DRAG_THRESHOLD_PX = 4;
const NARROW_SCREEN = "(max-width:900px)";

const paneIdOf = (el) => el.closest(".pane").dataset.pane;
const matches = (el, selector) => Boolean(el.matches && el.matches(selector));
const blankSection = () => ({ id: uid(), title: "", text: "" });
const isFilled = (s) => Boolean(s.text || s.title || (s.items && s.items.length));

// ---- Links to cards (anywhere in the page) ------------------------------------------------

async function onCardLinkClick(e) {
  const link = e.target.closest("[data-id],[data-new]");
  if (!link) return;
  if (link.dataset.new === undefined) return openCard(link.dataset.id);
  const card = await createCard(link.dataset.new);
  if (card) openCard(card.id);
}

// ---- Welcome view ---------------------------------------------------------------------------

const WELCOME_SHORTCUTS = {
  card: (e) => {
    e.stopPropagation();
    $("new").click();
  },
  doc: () => newDoc(),
  ...Object.fromEntries(VIEW_IDS.map((id) => [id, () => openViewTab(id)])),
};

function onWelcomeClick(e) {
  const tile = e.target.closest(".stile");
  if (tile) newCard(tile.dataset.kind);
  const item = e.target.closest("[data-wc],[data-wd]");
  if (item) item.dataset.wc ? openCard(item.dataset.wc) : openDoc(item.dataset.wd);
  const shortcut = e.target.closest("[data-wq]");
  if (shortcut) WELCOME_SHORTCUTS[shortcut.dataset.wq]?.(e);
}

// ---- Typing in a card ------------------------------------------------------------------------

const INPUT_HANDLERS = [
  [
    ".tx",
    (el, id, card) => {
      const text = txVal(el);
      card.sections[secIdx(el)].text = text;
      if (!text && el.innerHTML !== "") el.innerHTML = "";
      autocomplete(el);
      scheduleSave(id);
      rehlSoon(el);
    },
  ],
  [
    ".st",
    (el, id, card) => {
      card.sections[secIdx(el)].title = el.value;
      scheduleSave(id);
    },
  ],
  [
    ".mcap",
    (el, id, card) => {
      const item = card.sections[secIdx(el)].items[+el.dataset.k];
      if (!item) return;
      item.caption = el.value;
      scheduleSave(id);
    },
  ],
];

function onInput(e) {
  if (!e.target.closest(".pane")) return;
  const id = paneIdOf(e.target);
  const handler = INPUT_HANDLERS.find(([selector]) => e.target.matches(selector));
  if (handler) handler[1](e.target, id, byId(id));
}

// ---- Header fields and file pickers ------------------------------------------------------------

const parseAliases = (value) => uniqueNames(value.split(","));

const refreshListAndPanes = () => {
  renderList();
  renderWorkspace();
};

const CHANGE_HANDLERS = [
  [
    ".ptitle",
    async (el, id) => {
      if (!(await save(id, { title: el.value.replace(/\s+/g, " ") }))) el.value = byId(id).title;
      refreshListAndPanes();
    },
  ],
  [
    ".ptype",
    async (el, id) => {
      await save(id, { type: el.value });
      refreshListAndPanes();
    },
  ],
  [
    ".paliases",
    async (el, id) => {
      await save(id, { aliases: parseAliases(el.value) });
      refreshListAndPanes();
    },
  ],
  [".pfolder", (el, id) => moveTo(id, el.value || null)],
  [
    ".cvin",
    (el, id) => {
      const file = el.files[0];
      el.value = "";
      if (file) setCover(id, file);
    },
  ],
  [
    ".mediain",
    (el, id) => {
      const files = [...el.files];
      const at = el.dataset.at != null ? +el.dataset.at : undefined;
      el.value = "";
      addMediaFiles(id, files, secIdx(el), at);
    },
  ],
];

async function onChange(e) {
  if (!e.target.closest(".pane")) return;
  const handler = CHANGE_HANDLERS.find(([selector]) => e.target.matches(selector));
  if (handler) await handler[1](e.target, paneIdOf(e.target));
}

// ---- Focus, IME composition and highlighting -----------------------------------------------------

function onFocusIn(e) {
  const pane = e.target.closest(".pane");
  if (pane) focusPane(pane);
}

function onCompositionStart(e) {
  if (matches(e.target, ".tx")) e.target._comp = true;
}

function onCompositionEnd(e) {
  if (!matches(e.target, ".tx")) return;
  e.target._comp = false;
  rehlSoon(e.target);
}

function onFocusOut(e) {
  if (matches(e.target, ".tx")) rehl(e.target);
}

// ---- References (links under a card) --------------------------------------------------------------

function submitRef(paneId, value) {
  addRef(paneId, value).then((ok) => {
    if (ok) ws.querySelector(`[data-pane="${paneId}"] .refin`)?.focus();
  });
}

function onKeyDown(e) {
  // The title wraps visually but stays one line of text, so Enter just commits it.
  if (e.key === "Enter" && matches(e.target, ".ptitle")) {
    e.preventDefault();
    e.target.blur();
  }
  if (e.key === "Tab" && matches(e.target, ".tx")) acceptSuggestion(e);
  if (e.key === "Enter" && matches(e.target, ".refin")) {
    e.preventDefault();
    if (e.target.value.trim()) submitRef(paneIdOf(e.target), e.target.value);
  }
}

function acceptSuggestion(e) {
  const box = e.target.nextElementSibling;
  if (box.hidden) return;
  e.preventDefault();
  box._pick(box.firstChild.dataset.t);
}

function onPaste(e) {
  if (!e.target.matches(".refin")) return;
  const text = (e.clipboardData || window.clipboardData).getData("text");
  if (!parseUrl(text)) return;
  e.preventDefault();
  submitRef(paneIdOf(e.target), text);
}

function onKeyUp(e) {
  if (matches(e.target, ".tx") && !["Tab", "Enter"].includes(e.key)) autocomplete(e.target);
}

function onSuggestionMouseDown(e) {
  const item = e.target.closest(".ac li");
  if (!item) return;
  e.preventDefault();
  item.parentNode._pick(item.dataset.t);
}

function onReadDoubleClick(e) {
  const read = e.target.closest(".read");
  if (!read || e.target.closest("a")) return;
  const pane = read.closest(".pane");
  if (!pane) return;
  const id = pane.dataset.pane;
  state.modes[id] = "edit";
  renderWorkspace();
  const index = +read.closest(".sec").dataset.i;
  ws.querySelectorAll(`[data-pane="${id}"] .sec[data-i="${index}"] .tx`)[0]?.focus();
}

// ---- Buttons inside a card (data-act) ----------------------------------------------------------------

function swapSections(card, a, b) {
  [card.sections[a], card.sections[b]] = [card.sections[b], card.sections[a]];
}

function deleteItem(ctx) {
  const { id, card, index, button } = ctx;
  const k = +button.dataset.k;
  arm(button, CONFIRM, async () => {
    const item = card.sections[index].items[k];
    card.sections[index].items.splice(k, 1);
    await save(id, { sections: card.sections });
    if (item && okFile(item.file) && !usedAnywhere(item.file)) dropFile(item.file);
    renderWorkspace();
  });
}

function deleteSection(ctx) {
  const { card, index, button, touch } = ctx;
  const remove = () => {
    card.sections.splice(index, 1);
    if (!card.sections.length) card.sections.push(blankSection());
    touch();
  };
  if (isFilled(card.sections[index])) arm(button, CONFIRM, remove);
  else remove();
}

const PANE_ACTIONS = {
  close: ({ id }) => closePane(id),
  mode: ({ id }) => {
    state.modes[id] = state.modes[id] === "read" ? "edit" : "read";
    renderWorkspace();
  },
  addsec: ({ id, card, touch }) => {
    card.sections.push(blankSection());
    touch();
    [...ws.querySelectorAll(`[data-pane="${id}"] .tx`)].at(-1)?.focus();
  },
  up: ({ card, index, touch }) => {
    if (index <= 0) return;
    swapSections(card, index - 1, index);
    touch();
  },
  down: ({ card, index, touch }) => {
    if (index >= card.sections.length - 1) return;
    swapSections(card, index + 1, index);
    touch();
  },
  delsec: deleteSection,
  addmedia: ({ card, touch }) => {
    card.sections.push({ ...blankSection(), kind: "media", items: [] });
    touch();
  },
  icon: ({ id, button }) => openIconPop(id, button),
  delcover: ({ id, button }) => arm(button, CONFIRM, () => removeCover(id)),
  delitem: deleteItem,
  delimg: ({ id, button }) => arm(button, CONFIRM, () => removeImage(id, button.dataset.f)),
  delref: ({ id, button }) => removeRef(id, button.dataset.r),
  delcard: ({ id, button }) => arm(button, "Click again to delete", () => removeCard(id)),
};

function openLightbox(img) {
  $("lb").querySelector("img").src = img.src;
  $("lb").showModal();
}

function onPaneClick(e) {
  const pane = e.target.closest(".pane");
  if (!pane) return;
  if (e.target.dataset.lb) return openLightbox(e.target);
  const button = e.target.closest("[data-act]");
  const action = button && PANE_ACTIONS[button.dataset.act];
  if (!action) return;
  const id = pane.dataset.pane;
  const section = button.closest(".sec");
  const touch = () => {
    scheduleSave(id);
    renderWorkspace();
  };
  action({ id, card: byId(id), button, index: section ? +section.dataset.i : -1, touch });
}

// ---- Dropping images onto a card ----------------------------------------------------------------------

function onDragOver(e) {
  if ([...e.dataTransfer.types].includes("Files")) e.preventDefault();
}

async function attachDroppedImages(paneId, files) {
  const images = files.filter((f) => f.type.startsWith("image/"));
  if (!byId(paneId).cover && images.length) await setCover(paneId, images.shift());
  if (images.length) await addMediaFiles(paneId, images);
}

function onDrop(e) {
  const pane = e.target.closest(".pane");
  if (!pane || !e.dataTransfer.files.length) return;
  e.preventDefault();
  attachDroppedImages(pane.dataset.pane, [...e.dataTransfer.files]);
}

// ---- Moving and resizing a card -------------------------------------------------------------------------

function paneRect(pane) {
  return { x: pane.offsetLeft, y: pane.offsetTop, w: pane.offsetWidth, h: pane.offsetHeight };
}

function rememberLayout(pane, id) {
  const size = wsSize();
  curSpace().layout[id] = {
    x: r4(pane.offsetLeft / size.W),
    y: r4(pane.offsetTop / size.H),
    w: r4(pane.offsetWidth / size.W),
    h: r4(pane.offsetHeight / size.H),
  };
  saveSpaces();
}

function startDrag(e, pane, handle, resizing) {
  const id = pane.dataset.pane;
  const { W, H } = wsSize();
  const start = paneRect(pane);
  const origin = { x: e.clientX, y: e.clientY };
  let moved = false;
  handle.setPointerCapture(e.pointerId);
  pane.classList.add("dragging");

  const onMove = (ev) => {
    const dx = ev.clientX - origin.x;
    const dy = ev.clientY - origin.y;
    if (!moved && Math.hypot(dx, dy) < DRAG_THRESHOLD_PX) return;
    moved = true;
    const next = resizing
      ? { ...start, w: start.w + dx, h: start.h + dy }
      : { ...start, x: start.x + dx, y: start.y + dy };
    place(pane, clampRect(next, W, H));
  };
  const onEnd = () => {
    ["pointermove", "pointerup", "pointercancel"].forEach((type) =>
      handle.removeEventListener(type, type === "pointermove" ? onMove : onEnd),
    );
    pane.classList.remove("dragging");
    if (moved) rememberLayout(pane, id);
  };
  handle.addEventListener("pointermove", onMove);
  handle.addEventListener("pointerup", onEnd);
  handle.addEventListener("pointercancel", onEnd);
}

function onDragStart(e) {
  if (e.button !== 0 || matchMedia(NARROW_SCREEN).matches) return;
  const grip = e.target.closest(".grip");
  const head = e.target.closest(".pane>header");
  if (!grip && !head) return;
  if (!grip && e.target.closest("input,select,button,textarea")) return;
  startDrag(e, e.target.closest(".pane"), grip || head, Boolean(grip));
}

// ---- Wiring ---------------------------------------------------------------------------------------------------

export function bindPaneEvents() {
  document.addEventListener("click", onCardLinkClick);
  ws.addEventListener("click", onWelcomeClick);
  ws.addEventListener("click", onPaneClick);
  ws.addEventListener("input", onInput);
  ws.addEventListener("change", onChange);
  ws.addEventListener("pointerdown", (e) => onFocusIn(e), true);
  ws.addEventListener("focusin", onFocusIn);
  ws.addEventListener("focusout", onFocusOut);
  ws.addEventListener("compositionstart", onCompositionStart);
  ws.addEventListener("compositionend", onCompositionEnd);
  ws.addEventListener("keydown", onKeyDown);
  ws.addEventListener("keyup", onKeyUp);
  ws.addEventListener("paste", onPaste);
  ws.addEventListener("mousedown", onSuggestionMouseDown);
  ws.addEventListener("dblclick", onReadDoubleClick);
  ws.addEventListener("dragover", onDragOver);
  ws.addEventListener("drop", onDrop);
  ws.addEventListener("pointerdown", onDragStart);
}
