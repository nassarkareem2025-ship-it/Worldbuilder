import { S, state } from "./state.js";
import { color, isFolder } from "./model.js";
import { $ } from "./dom.js";
import { openCard } from "./views.js";

export function renderGraph() {
  const svg = d3.select("#gsvg");
  svg.selectAll("*").remove();
  if (state.sim) state.sim.stop();
  const box = $("graph").getBoundingClientRect(),
    W = box.width || 600,
    H = box.height || 400;
  svg.attr("viewBox", [0, 0, W, H]);
  const msg = (t) =>
    svg
      .append("text")
      .attr("x", W / 2)
      .attr("y", H / 2)
      .attr("text-anchor", "middle")
      .attr("class", "glabel")
      .text(t);
  if (!state.cards.some((c) => !isFolder(c))) return msg("No cards yet");
  const nodes = state.cards
    .filter((c) => !isFolder(c))
    .map((c) => ({ id: c.id, title: c.title, type: c.type, deg: 0 }));
  const idx = new Map(nodes.map((n) => [n.id, n]));
  const links = state.cards.flatMap((c) =>
    c.links.filter((t) => idx.has(t)).map((t) => ({ source: c.id, target: t })),
  );
  links.forEach((l) => {
    idx.get(l.source).deg++;
    idx.get(l.target).deg++;
  });
  const g = svg.append("g");
  svg.call(
    d3
      .zoom()
      .scaleExtent([0.2, 4])
      .on("zoom", (e) => g.attr("transform", e.transform)),
  );
  const lk = g.append("g").attr("class", "glinks").selectAll("line").data(links).join("line");
  const nd = g
    .append("g")
    .selectAll("g")
    .data(nodes)
    .join("g")
    .attr("class", "gnode")
    .on("click", (e, d) => {
      if (!e.defaultPrevented) openCard(d.id);
    });
  nd.append("circle")
    .attr("r", (d) => 6 + Math.min(d.deg, 8) * 1.5)
    .attr("fill", (d) => color(d.type))
    .attr("stroke", (d) => (S.open.includes(d.id) ? "var(--text)" : "none"))
    .attr("stroke-width", 3);
  nd.append("text")
    .attr("dy", -13)
    .attr("text-anchor", "middle")
    .attr("class", "glabel")
    .text((d) => d.title);
  state.sim = d3
    .forceSimulation(nodes)
    .force(
      "link",
      d3
        .forceLink(links)
        .id((d) => d.id)
        .distance(80),
    )
    .force("charge", d3.forceManyBody().strength(-220))
    .force("center", d3.forceCenter(W / 2, H / 2))
    .force("collide", d3.forceCollide(22))
    .on("tick", () => {
      lk.attr("x1", (d) => d.source.x)
        .attr("y1", (d) => d.source.y)
        .attr("x2", (d) => d.target.x)
        .attr("y2", (d) => d.target.y);
      nd.attr("transform", (d) => `translate(${d.x},${d.y})`);
    });
  nd.call(
    d3
      .drag()
      .on("start", (e, d) => {
        if (!e.active) state.sim.alphaTarget(0.3).restart();
        d.fx = d.x;
        d.fy = d.y;
      })
      .on("drag", (e, d) => {
        d.fx = e.x;
        d.fy = e.y;
      })
      .on("end", (e, d) => {
        if (!e.active) state.sim.alphaTarget(0);
        d.fx = null;
        d.fy = null;
      }),
  );
}
