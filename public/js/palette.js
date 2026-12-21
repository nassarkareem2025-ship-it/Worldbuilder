// Quick open (Ctrl+K), also used wherever the user has to choose a card.
import { state } from "./state.js";
import { $ } from "./dom.js";
import { esc } from "./util.js";
import { searchAll } from "./search.js";

const RESULT_LIMIT = 12;
let choose = null;
let results = [];
let highlighted = 0;

const rowHtml = (result, index) =>
  `<li role="option" data-i="${index}" aria-selected="${index === highlighted}"><span>${esc(result.title)}</span><small>${esc(result.detail)}</small></li>`;

function draw() {
  $("palList").innerHTML = results.map(rowHtml).join("") || `<li class="none">Nothing found</li>`;
}

function refresh() {
  const docs = choose.cardsOnly ? [] : state.docs;
  results = searchAll(state.cards, docs, $("palInput").value).slice(0, RESULT_LIMIT);
  highlighted = 0;
  draw();
}

function finish(result) {
  const { resolve } = choose;
  choose = null;
  $("pal").close();
  resolve(result);
}

const MOVES = { ArrowDown: 1, ArrowUp: -1 };

function onKey(event) {
  if (event.key === "Enter" && results[highlighted]) return finish(results[highlighted]);
  if (!(event.key in MOVES) || !results.length) return;
  event.preventDefault();
  highlighted = (highlighted + MOVES[event.key] + results.length) % results.length;
  draw();
}

/** Shows the search box. Resolves with the chosen result, or null if dismissed. */
export function pick({ cardsOnly = false, placeholder = "Jump to a card or document" } = {}) {
  if (choose) finish(null);
  return new Promise((resolve) => {
    choose = { resolve, cardsOnly };
    $("palInput").value = "";
    $("palInput").placeholder = placeholder;
    $("pal").showModal();
    refresh();
  });
}

/** Wires up the search box. */
export function bindPalette() {
  $("palInput").addEventListener("input", refresh);
  $("palInput").addEventListener("keydown", onKey);
  $("palList").addEventListener("click", (event) => {
    const row = event.target.closest("[data-i]");
    if (row) finish(results[Number(row.dataset.i)]);
  });
  // The close event can arrive late, after the box has been reopened for another question.
  $("pal").addEventListener("close", () => !$("pal").open && choose && finish(null));
}
