// A dialog holding a list of rows, each with action buttons. Used by the trash and the backups.
import { $ } from "./dom.js";
import { esc } from "./util.js";
import { arm } from "./ui.js";

let actions = {};

const buttonHtml = (name, row) => {
  const action = actions[name];
  return `<button data-act="${name}" data-key="${esc(row.key)}" class="${action.confirm ? "danger" : ""}">${action.label}</button>`;
};

const rowHtml = (row) =>
  `<li><span>${esc(row.title)}<small>${esc(row.detail)}</small></span>${Object.keys(actions).map((name) => buttonHtml(name, row)).join("")}</li>`;

/** Shows the rows. `options.actions` maps a name to {label, confirm?, run(key)}. */
export function showList({ title, rows, empty, actions: given }) {
  actions = given;
  $("listTitle").textContent = title;
  $("listRows").innerHTML = rows.map(rowHtml).join("") || `<li class="none">${esc(empty)}</li>`;
  if (!$("listDlg").open) $("listDlg").showModal();
}

function onClick(event) {
  const button = event.target.closest("[data-act]");
  if (!button) return;
  const { run, confirm } = actions[button.dataset.act];
  const act = () => run(button.dataset.key);
  if (confirm) arm(button, confirm, act);
  else act();
}

/** Wires up the dialog. */
export function bindListDialog() {
  $("listRows").addEventListener("click", onClick);
  $("listClose").onclick = () => $("listDlg").close();
}
