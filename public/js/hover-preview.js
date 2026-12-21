// A small preview of a card when the pointer rests on a link to it.
import { byId } from "./state.js";
import { $ } from "./dom.js";
import { esc } from "./util.js";
import { worldId } from "./world.js";
import { excerptOf, pictureOf } from "./welcome-stats.js";

const LINKS = "a.ml[data-id], .chips a[data-id]";
const DELAY_MS = 300;
const GAP = 8;
const WIDTH = 300;
let timer;

function previewHtml(card) {
  const picture = pictureOf(card);
  const image = picture ? `<img src="/images/${worldId}/${picture}" alt="">` : "";
  const excerpt = excerptOf({ kind: "card", source: card });
  return `${image}<strong>${esc(card.title)}</strong><small>${esc(card.type)}</small><p>${esc(excerpt)}</p>`;
}

function hide() {
  clearTimeout(timer);
  $("peek").hidden = true;
}

function show(link) {
  const card = byId(link.dataset.id);
  if (!card || !link.isConnected) return;
  const box = $("peek");
  box.innerHTML = previewHtml(card);
  box.hidden = false;
  const spot = link.getBoundingClientRect();
  const below = spot.bottom + GAP;
  const fitsBelow = below + box.offsetHeight < innerHeight;
  box.style.left = Math.max(GAP, Math.min(spot.left, innerWidth - WIDTH - GAP)) + "px";
  box.style.top = (fitsBelow ? below : Math.max(GAP, spot.top - box.offsetHeight - GAP)) + "px";
}

function onEnter(event) {
  const link = event.target.closest?.(LINKS);
  if (!link) return;
  clearTimeout(timer);
  timer = setTimeout(() => show(link), DELAY_MS);
}

/** Wires up previews for mouse and keyboard. */
export function bindHoverPreview() {
  document.addEventListener("mouseover", onEnter);
  document.addEventListener("focusin", onEnter);
  document.addEventListener("mouseout", (event) => event.target.closest?.(LINKS) && hide());
  document.addEventListener("focusout", hide);
  document.addEventListener("click", hide, true);
  document.addEventListener("scroll", hide, true);
}
