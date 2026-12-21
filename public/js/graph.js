// The connections graph: one node per card, one line per connection.
import { S, state } from "./state.js";
import { color, isFolder, okFile } from "./model.js";
import { worldId } from "./world.js";
import { $ } from "./dom.js";
import { openCard } from "./views.js";
import { connectionsOf } from "./connections.js";

const COVER_RADIUS = 16;
const DOT_RADIUS = 6;
const GROWTH = 1.5;
const MAX_GROWTH = 8;
const LABEL_GAP = 5;
const NODE_SPACING = 6;
const LINK_DISTANCE = 80;
const CHARGE = -220;
const ZOOM_RANGE = [0.2, 4];
const FALLBACK_SIZE = { width: 600, height: 400 };
const DRAG_HEAT = 0.3;
const PREVIEW_SIZE = { width: 1100, height: 320 };
const PREVIEW_TICKS = 200;
const PREVIEW_MARGIN = 40;
// Pulls stray cards in; stronger downwards because the widget is wide and short.
const PREVIEW_PULL = { x: 0.08, y: 0.3 };

/** A card with a cover gets a larger dot, so the picture can be seen. */
const nodeRadius = (d) => (d.cover ? COVER_RADIUS : DOT_RADIUS) + Math.min(d.deg, MAX_GROWTH) * GROWTH;

const ringColor = (d) => {
  if (S.open.includes(d.id)) return "var(--text)";
  return d.cover ? color(d.type) : "none";
};

const toNode = (card) => ({
  id: card.id,
  title: card.title,
  type: card.type,
  cover: okFile(card.cover) ? card.cover : null,
  deg: 0,
});

function graphData(cards) {
  const nodes = cards.filter((c) => !isFolder(c)).map(toNode);
  const byNodeId = new Map(nodes.map((n) => [n.id, n]));
  const links = connectionsOf(cards.filter((c) => byNodeId.has(c.id)));
  links.forEach((link) => {
    byNodeId.get(link.source).deg++;
    byNodeId.get(link.target).deg++;
  });
  return { nodes, links };
}

function showMessage(svg, size, text) {
  svg
    .append("text")
    .attr("x", size.width / 2)
    .attr("y", size.height / 2)
    .attr("text-anchor", "middle")
    .attr("class", "glabel")
    .text(text);
}

function zoomableLayer(svg) {
  const layer = svg.append("g");
  const zoom = d3.zoom().scaleExtent(ZOOM_RANGE);
  svg.call(zoom.on("zoom", (event) => layer.attr("transform", event.transform)));
  return layer;
}

const drawLinks = (layer, links) =>
  layer.append("g").attr("class", "glinks").selectAll("line").data(links).join("line");

const drawLinkLabels = (layer, links) =>
  layer
    .append("g")
    .selectAll("text")
    .data(links.filter((link) => link.label))
    .join("text")
    .attr("class", "glabel gedge")
    .attr("text-anchor", "middle")
    .text((d) => d.label);

function drawCovers(nodes) {
  nodes
    .filter((d) => d.cover)
    .append("image")
    .attr("class", "gcover")
    .attr("href", (d) => `/images/${worldId}/${d.cover}`)
    .attr("x", (d) => -nodeRadius(d))
    .attr("y", (d) => -nodeRadius(d))
    .attr("width", (d) => nodeRadius(d) * 2)
    .attr("height", (d) => nodeRadius(d) * 2)
    .attr("preserveAspectRatio", "xMidYMid slice");
}

function drawDots(nodes) {
  nodes
    .append("circle")
    .attr("r", nodeRadius)
    .attr("fill", (d) => (d.cover ? "transparent" : color(d.type)))
    .attr("stroke", ringColor)
    .attr("stroke-width", 3);
}

function drawLabels(nodes) {
  nodes
    .append("text")
    .attr("dy", (d) => -nodeRadius(d) - LABEL_GAP)
    .attr("text-anchor", "middle")
    .attr("class", "glabel")
    .text((d) => d.title);
}

function drawNodes(layer, data) {
  const nodes = layer
    .append("g")
    .selectAll("g")
    .data(data)
    .join("g")
    .attr("class", "gnode");
  drawCovers(nodes);
  drawDots(nodes);
  drawLabels(nodes);
  return nodes;
}

const positionOnTick = ({ lines, labels, nodes }) => () => {
  labels.attr("x", (d) => (d.source.x + d.target.x) / 2).attr("y", (d) => (d.source.y + d.target.y) / 2);
  lines
    .attr("x1", (d) => d.source.x)
    .attr("y1", (d) => d.source.y)
    .attr("x2", (d) => d.target.x)
    .attr("y2", (d) => d.target.y);
  nodes.attr("transform", (d) => `translate(${d.x},${d.y})`);
};

function startSimulation(data, size) {
  const linkForce = d3.forceLink(data.links).id((d) => d.id).distance(LINK_DISTANCE);
  return d3
    .forceSimulation(data.nodes)
    .force("link", linkForce)
    .force("charge", d3.forceManyBody().strength(CHARGE))
    .force("center", d3.forceCenter(size.width / 2, size.height / 2))
    .force("collide", d3.forceCollide((d) => nodeRadius(d) + NODE_SPACING));
}

const pin = (d, x, y) => {
  d.fx = x;
  d.fy = y;
};

const dragNodes = (simulation) =>
  d3
    .drag()
    .on("start", (event, d) => {
      if (!event.active) simulation.alphaTarget(DRAG_HEAT).restart();
      pin(d, d.x, d.y);
    })
    .on("drag", (event, d) => pin(d, event.x, event.y))
    .on("end", (event, d) => {
      if (!event.active) simulation.alphaTarget(0);
      pin(d, null, null);
    });

function clearGraph() {
  const svg = d3.select("#gsvg");
  svg.selectAll("*").remove();
  if (state.sim) state.sim.stop();
  return svg;
}

function graphSize() {
  const box = $("graph").getBoundingClientRect();
  return { width: box.width || FALLBACK_SIZE.width, height: box.height || FALLBACK_SIZE.height };
}

// Grows the view to fit every node, but never zooms in past the widget's own size.
function fittedViewBox(nodes) {
  const [left, right] = d3.extent(nodes, (d) => d.x);
  const [top, bottom] = d3.extent(nodes, (d) => d.y);
  const width = Math.max(PREVIEW_SIZE.width, right - left + PREVIEW_MARGIN * 2);
  const height = Math.max(PREVIEW_SIZE.height, bottom - top + PREVIEW_MARGIN * 2);
  return [(left + right - width) / 2, (top + bottom - height) / 2, width, height];
}

// Runs the layout to rest without animating it.
function settle(data) {
  const centreX = d3.forceX(PREVIEW_SIZE.width / 2).strength(PREVIEW_PULL.x);
  const centreY = d3.forceY(PREVIEW_SIZE.height / 2).strength(PREVIEW_PULL.y);
  const simulation = startSimulation(data, PREVIEW_SIZE).force("x", centreX).force("y", centreY);
  simulation.stop().tick(PREVIEW_TICKS);
}

/** Draws a still picture of the graph, for the widget on an empty tab. */
export function drawGraphPreview(element, cards) {
  const data = graphData(cards);
  const svg = d3.select(element);
  const lines = drawLinks(svg, data.links);
  const labels = drawLinkLabels(svg, data.links);
  const nodes = drawNodes(svg, data.nodes);
  settle(data);
  positionOnTick({ lines, labels, nodes })();
  svg.attr("viewBox", fittedViewBox(data.nodes));
}

/** Redraws the graph from the current cards. */
export function renderGraph() {
  const svg = clearGraph();
  const size = graphSize();
  svg.attr("viewBox", [0, 0, size.width, size.height]);
  const data = graphData(state.cards);
  if (!data.nodes.length) return showMessage(svg, size, "No cards yet");
  const layer = zoomableLayer(svg);
  const lines = drawLinks(layer, data.links);
  const labels = drawLinkLabels(layer, data.links);
  const nodes = drawNodes(layer, data.nodes).on("click", (event, d) => {
    if (!event.defaultPrevented) openCard(d.id);
  });
  state.sim = startSimulation(data, size).on("tick", positionOnTick({ lines, labels, nodes }));
  nodes.call(dragNodes(state.sim));
}
