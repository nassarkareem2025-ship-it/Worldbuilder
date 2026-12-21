// A free board for arranging cards and notes and drawing lines between them.
import { byId } from "./state.js";
import { $ } from "./dom.js";
import { esc, uid, clamp } from "./util.js";
import { toast } from "./ui.js";
import { iconFor } from "./icons.js";
import { createBoardView } from "./board-view.js";
import { patchById, removeNode, toggleEdge } from "./boards-model.js";
import { followPointer } from "./drag.js";
import { pick } from "./palette.js";
import { openCard } from "./views.js";

const SIZE = { width: 3000, height: 2000 };
const NODE = { width: 180, height: 56 };
const NEW_NODE_STEP = 32;
const NEW_NODE_WRAP = 10;
let linking = false;
let linkFrom = null;

const centre = (node) => ({ x: node.x + NODE.width / 2, y: node.y + NODE.height / 2 });

function edgeHtml(canvas, edge) {
  const [from, to] = [edge.from, edge.to].map((id) => canvas.nodes.find((n) => n.id === id));
  if (!from || !to) return "";
  const [a, b] = [centre(from), centre(to)];
  return `<line data-from="${from.id}" data-to="${to.id}" x1="${a.x}" y1="${a.y}" x2="${b.x}" y2="${b.y}"/>`;
}

function bodyHtml(node) {
  if (node.cardId === undefined) return `<textarea class="ctext" maxlength="2000" aria-label="Note">${esc(node.text)}</textarea>`;
  const card = byId(node.cardId);
  if (!card) return `<em>Deleted card</em>`;
  return `<button class="copen">${iconFor(card)}<span>${esc(card.title)}</span></button>`;
}

const nodeHtml = (node) =>
  `<div class="cnode ${node.id === linkFrom ? "picked" : ""}" data-node="${node.id}" style="left:${node.x}px;top:${node.y}px">${bodyHtml(node)}<button class="cdel" aria-label="Remove from canvas">×</button></div>`;

const view = createBoardView({
  element: "canvasv",
  key: "canvases",
  noun: "canvas",
  newHtml: `<button class="pri" data-canvas="new">New canvas</button>`,
  toolsHtml: () =>
    `<button data-canvas="card">Add card</button><button data-canvas="note">Add note</button><button data-canvas="link" aria-pressed="${linking}" class="${linking ? "on" : ""}">Connect</button>`,
  stageHtml: (canvas) =>
    `<div class="cscroll"><div class="csurface ${linking ? "linking" : ""}" style="width:${SIZE.width}px;height:${SIZE.height}px"><svg width="${SIZE.width}" height="${SIZE.height}">${canvas.edges.map((e) => edgeHtml(canvas, e)).join("")}</svg>${canvas.nodes.map(nodeHtml).join("")}</div></div>`,
});

/** Redraws the canvas view. */
export const renderCanvas = view.render;

function addNode(content) {
  const { nodes } = view.current();
  const step = (nodes.length % NEW_NODE_WRAP) * NEW_NODE_STEP + NEW_NODE_STEP;
  const scroll = $("canvasv").querySelector(".cscroll");
  const at = { x: scroll.scrollLeft + step, y: scroll.scrollTop + step };
  view.update({ nodes: [...nodes, { id: uid(), ...at, ...content }] });
}

async function addCardNode() {
  const result = await pick({ cardsOnly: true, placeholder: "Add which card?" });
  if (result) addNode({ cardId: result.id });
}

function toggleLinking() {
  linking = !linking;
  linkFrom = null;
  if (linking) toast("Click two things to connect or disconnect them.");
  view.render();
}

const COMMANDS = {
  new: () => view.add({ id: uid(), name: "Canvas", nodes: [], edges: [] }),
  card: addCardNode,
  note: () => addNode({ text: "" }),
  link: toggleLinking,
};

function connect(nodeId) {
  if (!linkFrom) {
    linkFrom = nodeId;
    return view.render();
  }
  const { edges } = toggleEdge(view.current(), linkFrom, nodeId);
  linkFrom = null;
  view.update({ edges });
}

const nodeOf = (id) => view.current().nodes.find((n) => n.id === id);

function onClick(event) {
  const command = event.target.closest("[data-canvas]");
  if (command) return COMMANDS[command.dataset.canvas]();
  const id = event.target.closest("[data-node]")?.dataset.node;
  if (!id) return;
  if (event.target.closest(".cdel")) return view.update(removeNode(view.current(), id));
  if (linking) return connect(id);
  if (event.target.closest(".copen") && !dragged) openCard(nodeOf(id).cardId);
}

function moveLines(id, spot) {
  const at = centre(spot);
  $("canvasv").querySelectorAll(`line[data-from="${id}"]`).forEach((line) => (line.setAttribute("x1", at.x), line.setAttribute("y1", at.y)));
  $("canvasv").querySelectorAll(`line[data-to="${id}"]`).forEach((line) => (line.setAttribute("x2", at.x), line.setAttribute("y2", at.y)));
}

let dragged = false;

function onPointerDown(event) {
  const element = event.target.closest("[data-node]");
  if (!element || linking || event.target.closest(".ctext,.cdel")) return;
  event.preventDefault();
  dragged = false;
  const node = nodeOf(element.dataset.node);
  const spot = (dx, dy) => ({ x: Math.round(clamp(node.x + dx, 0, SIZE.width - NODE.width)), y: Math.round(clamp(node.y + dy, 0, SIZE.height - NODE.height)) });
  followPointer(event, {
    onMove: (dx, dy) => {
      Object.assign(element.style, { left: spot(dx, dy).x + "px", top: spot(dx, dy).y + "px" });
      moveLines(node.id, spot(dx, dy));
    },
    onEnd: (dx, dy) => {
      dragged = true;
      saveInPlace(node.id, spot(dx, dy));
    },
  });
}

// Saving a move or typed text must not rebuild the board, or scroll position and focus are lost.
function saveInPlace(id, patch) {
  view.update({ nodes: patchById(view.current().nodes, id, patch) }, { redraw: false });
}

function onTextChange(event) {
  if (event.target.matches(".ctext")) saveInPlace(event.target.closest("[data-node]").dataset.node, { text: event.target.value });
}

/** Wires up the canvas view. */
export function bindCanvas() {
  const element = $("canvasv");
  view.bind();
  element.addEventListener("click", onClick);
  element.addEventListener("pointerdown", onPointerDown);
  element.addEventListener("change", onTextChange);
}
