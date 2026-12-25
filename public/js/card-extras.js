// The date and relationship fields on an open card.
import { byId, state } from "./state.js";
import { ws } from "./dom.js";
import { esc } from "./util.js";
import { svg } from "./icons.js";
import { toast } from "./ui.js";
import { formatDate, parseDate } from "./card-fields.js";
import { pick } from "./palette.js";
import { save } from "./cards.js";
import { renderWorkspace } from "./pane-view.js";

/** A date box, on event cards and any card that already has a date. */
export const dateFieldHtml = (card) =>
  card.type === "event" || card.date
    ? `<label class="pfl"><span>Date</span><input class="pdate" placeholder="year-month-day" value="${esc(formatDate(card.date))}" aria-label="Date"></label>`
    : "";

const chip = (card) => `<a data-id="${card.id}">${esc(card.title)}</a>`;

function outgoingHtml(card, reading) {
  return (card.relations || [])
    .map((relation, index) => {
      const other = byId(relation.to);
      if (!other) return "";
      const remove = reading ? "" : `<button class="ic" data-rel-del="${index}" aria-label="Remove relationship">${svg("x")}</button>`;
      return `<li><em>${esc(relation.label || "related to")}</em> ${chip(other)}${remove}</li>`;
    })
    .join("");
}

const incomingHtml = (card) =>
  state.cards
    .flatMap((other) => (other.relations || []).filter((r) => r.to === card.id).map((r) => `<li>${chip(other)} <em>${esc(r.label || "related to")}</em> this</li>`))
    .join("");

const addRowHtml = () =>
  `<div class="relnew"><input class="rellabel" placeholder="Relationship, e.g. parent of" maxlength="60" aria-label="Relationship"><button data-rel-add>Choose card…</button></div>`;

/** The list of relationships, with the controls for adding one in edit mode. */
export function relationsHtml(card, reading) {
  const rows = outgoingHtml(card, reading) + incomingHtml(card);
  if (!rows && reading) return "";
  return `<section class="sec rels"><h4>Relationships</h4><ul>${rows}</ul>${reading ? "" : addRowHtml()}</section>`;
}

const cardOf = (element) => byId(element.closest(".pane").dataset.pane);

async function saveAndRedraw(id, patch) {
  await save(id, patch);
  renderWorkspace();
}

async function addRelation(button) {
  const card = cardOf(button);
  const label = button.parentElement.querySelector(".rellabel").value.trim();
  const result = await pick({ cardsOnly: true, placeholder: `${card.title} ${label || "is related to"}…` });
  if (!result || result.id === card.id) return;
  await saveAndRedraw(card.id, { relations: [...(card.relations || []), { to: result.id, label }] });
}

function removeRelation(button) {
  const card = cardOf(button);
  const relations = card.relations.filter((_, i) => i !== Number(button.dataset.relDel));
  saveAndRedraw(card.id, { relations });
}

function onDateChange(event) {
  if (!event.target.matches(".pdate")) return;
  const text = event.target.value;
  const date = parseDate(text);
  if (text.trim() && !date) return toast("Write the date as year, year-month or year-month-day.");
  saveAndRedraw(cardOf(event.target).id, { date });
}

function onClick(event) {
  const add = event.target.closest("[data-rel-add]");
  const remove = event.target.closest("[data-rel-del]");
  if (add) addRelation(add);
  if (remove) removeRelation(remove);
}

/** Wires up the date and relationship fields. */
export function bindCardExtras() {
  ws.addEventListener("click", onClick);
  ws.addEventListener("change", onDateChange);
}
