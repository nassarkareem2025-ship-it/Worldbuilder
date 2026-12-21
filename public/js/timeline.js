// Dated cards in order. Any card can be put on the timeline.
import { byId, state } from "./state.js";
import { $ } from "./dom.js";
import { esc } from "./util.js";
import { toast } from "./ui.js";
import { iconFor } from "./icons.js";
import { formatDate, parseDate } from "./card-fields.js";
import { timelineOf } from "./connections.js";
import { pick } from "./palette.js";
import { save } from "./cards.js";
import { openCard } from "./views.js";

const BAD_DATE = "Write the date as year, year-month or year-month-day.";

const rowHtml = (card) =>
  `<li data-card="${card.id}"><input class="tldate" value="${esc(formatDate(card.date))}" aria-label="Date of ${esc(card.title)}"><button class="tlopen">${iconFor(card)}<span>${esc(card.title)}</span><small>${esc(card.type)}</small></button><button class="ic" data-tl="remove" aria-label="Take ${esc(card.title)} off the timeline">×</button></li>`;

/** Redraws the timeline. */
export function renderTimeline() {
  const rows = timelineOf(state.cards).map(rowHtml).join("");
  $("tlList").innerHTML = rows || `<li class="none">No dates yet. Type a date above and choose a card.</li>`;
}

async function saveDate(id, date) {
  await save(id, { date });
  renderTimeline();
}

async function addToTimeline() {
  const date = parseDate($("tlNew").value);
  if (!date) return toast(BAD_DATE);
  const result = await pick({ cardsOnly: true, placeholder: `What happened in ${formatDate(date)}?` });
  if (!result) return;
  $("tlNew").value = "";
  await saveDate(result.id, date);
}

function onChange(event) {
  if (!event.target.matches(".tldate")) return;
  const date = parseDate(event.target.value);
  if (!date) {
    toast(BAD_DATE);
    return renderTimeline();
  }
  saveDate(event.target.closest("li").dataset.card, date);
}

function onClick(event) {
  const id = event.target.closest("li[data-card]")?.dataset.card;
  if (!id || !byId(id)) return;
  if (event.target.closest("[data-tl=remove]")) saveDate(id, undefined);
  else if (event.target.closest(".tlopen")) openCard(id);
}

/** Wires up the timeline. */
export function bindTimeline() {
  $("tlAdd").onclick = addToTimeline;
  $("tlList").addEventListener("change", onChange);
  $("tlList").addEventListener("click", onClick);
}
