// What maps and canvases share: choosing, naming, creating and deleting one of several boards.
import { state } from "./state.js";
import { $ } from "./dom.js";
import { esc } from "./util.js";
import { arm } from "./ui.js";
import { saveBoards } from "./boards.js";
import { patchById, withoutId } from "./boards-model.js";

const option = (board, selectedId) =>
  `<option value="${board.id}" ${board.id === selectedId ? "selected" : ""}>${esc(board.name)}</option>`;

function headerHtml(spec, boards, board) {
  const chooser = board
    ? `<select class="bpick" aria-label="Choose ${spec.noun}">${boards.map((b) => option(b, board.id)).join("")}</select><input class="bname" value="${esc(board.name)}" maxlength="100" aria-label="Name">`
    : "";
  const tools = board ? `${spec.toolsHtml()}<button class="danger" data-board="delete">Delete ${spec.noun}</button>` : "";
  return `<div class="ahead">${chooser}<span class="sp"></span>${tools}${spec.newHtml}</div>`;
}

/**
 * Builds a view over state.boards[key]. `spec` supplies element, key, noun, newHtml, toolsHtml() and stageHtml(board).
 */
export function createBoardView(spec) {
  let selectedId = null;
  const all = () => state.boards[spec.key];
  const current = () => all().find((b) => b.id === selectedId) || all()[0];

  function render() {
    const board = current();
    const stage = board ? spec.stageHtml(board) : `<p class="asub">No ${spec.noun} yet.</p>`;
    $(spec.element).innerHTML = headerHtml(spec, all(), board) + stage;
  }
  function commit(boards, { redraw = true } = {}) {
    state.boards[spec.key] = boards;
    saveBoards();
    if (redraw) render();
  }
  const update = (patch, options) => commit(patchById(all(), current().id, patch), options);
  const add = (board) => {
    selectedId = board.id;
    commit([...all(), board]);
  };

  function onChange(event) {
    if (event.target.matches(".bname")) update({ name: event.target.value.trim() || current().name });
    if (!event.target.matches(".bpick")) return;
    selectedId = event.target.value;
    render();
  }
  function onClick(event) {
    const button = event.target.closest("[data-board=delete]");
    if (button) arm(button, "Sure?", () => commit(withoutId(all(), current().id)));
  }
  function bind() {
    $(spec.element).addEventListener("change", onChange);
    $(spec.element).addEventListener("click", onClick);
  }
  return { render, bind, current, update, add };
}
