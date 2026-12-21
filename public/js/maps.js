// Pictures with pins that open cards.
import { byId } from "./state.js";
import { $ } from "./dom.js";
import { esc, uid, clamp, r4 } from "./util.js";
import { toast } from "./ui.js";
import { worldId } from "./world.js";
import { IMGTYPES, dropFile, uploadFile, usedAnywhere } from "./media.js";
import { createBoardView } from "./board-view.js";
import { patchById, withoutId } from "./boards-model.js";
import { followPointer } from "./drag.js";
import { pick } from "./palette.js";
import { openCard } from "./views.js";

const percent = (fraction) => fraction * 100 + "%";

function pinHtml(pin) {
  const card = byId(pin.cardId);
  if (!card) return "";
  return `<div class="pin" data-pin="${pin.id}" style="left:${percent(pin.x)};top:${percent(pin.y)}"><button class="pinopen">${esc(card.title)}</button><button class="pindel" aria-label="Remove pin for ${esc(card.title)}">×</button></div>`;
}

const view = createBoardView({
  element: "mapsv",
  key: "maps",
  noun: "map",
  newHtml: `<label class="filebtn pri">New map<input type="file" class="mapfile" accept="${IMGTYPES}" hidden></label>`,
  toolsHtml: () => `<span class="asub">Click the picture to add a pin</span>`,
  stageHtml: (map) =>
    `<div class="mapscroll"><div class="mapwrap"><img class="mapimg" src="/images/${worldId}/${map.image}" alt="Map: ${esc(map.name)}">${map.pins.map(pinHtml).join("")}</div></div>`,
});

/** Redraws the maps view. */
export const renderMaps = view.render;

async function createMap(input) {
  const file = input.files[0];
  input.value = "";
  const image = file && (await uploadFile(file));
  if (!image) return toast("Choose a PNG, JPEG, WebP or GIF picture.");
  view.add({ id: uid(), name: file.name.replace(/\.[^.]+$/, "").slice(0, 100), image, pins: [] });
}

const fractionAt = (event, box) => ({
  x: r4(clamp((event.clientX - box.left) / box.width, 0, 1)),
  y: r4(clamp((event.clientY - box.top) / box.height, 0, 1)),
});

async function addPin(event) {
  const spot = fractionAt(event, event.target.getBoundingClientRect());
  const result = await pick({ cardsOnly: true, placeholder: "Which card is here?" });
  if (result) view.update({ pins: [...view.current().pins, { id: uid(), cardId: result.id, ...spot }] });
}

const pinIdOf = (element) => element.closest("[data-pin]")?.dataset.pin;
const pinOf = (id) => view.current().pins.find((pin) => pin.id === id);

let dragged = false;

function onPointerDown(event) {
  const handle = event.target.closest(".pinopen");
  if (!handle) return;
  event.preventDefault();
  dragged = false;
  const element = handle.closest("[data-pin]");
  const box = element.parentElement.getBoundingClientRect();
  const pin = pinOf(element.dataset.pin);
  const spot = (dx, dy) => ({ x: r4(clamp(pin.x + dx / box.width, 0, 1)), y: r4(clamp(pin.y + dy / box.height, 0, 1)) });
  followPointer(event, {
    onMove: (dx, dy) => Object.assign(element.style, { left: percent(spot(dx, dy).x), top: percent(spot(dx, dy).y) }),
    onEnd: (dx, dy) => {
      dragged = true;
      view.update({ pins: patchById(view.current().pins, pin.id, spot(dx, dy)) });
    },
  });
}

function onClick(event) {
  if (event.target.matches(".mapimg")) return addPin(event);
  if (event.target.closest(".pindel")) return view.update({ pins: withoutId(view.current().pins, pinIdOf(event.target)) });
  if (event.target.closest(".pinopen") && !dragged) openCard(pinOf(pinIdOf(event.target)).cardId);
}

async function onClickDelete(event) {
  if (!event.target.closest("[data-board=delete][data-armed]")) return;
  const { image } = view.current();
  setTimeout(() => usedAnywhere(image) || dropFile(image));
}

/** Wires up the maps view. */
export function bindMaps() {
  const element = $("mapsv");
  element.addEventListener("click", onClickDelete, true);
  view.bind();
  element.addEventListener("click", onClick);
  element.addEventListener("pointerdown", onPointerDown);
  element.addEventListener("change", (event) => event.target.matches(".mapfile") && createMap(event.target));
}
