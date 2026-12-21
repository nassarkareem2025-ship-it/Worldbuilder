// Unit tests for search, dates, connections and the maps, canvas and trash data.
const test = require("node:test");
const assert = require("node:assert/strict");
const path = require("node:path");
const { pathToFileURL } = require("node:url");

const load = (name) => import(pathToFileURL(path.join(__dirname, "../../public/js", name)).href);
const card = (id, extra) => ({ id, title: id, type: "note", aliases: [], sections: [], links: [], ...extra });

test("search: finds names before text and skips folders", async () => {
  const { searchAll, cardMatches } = await load("search.js");
  const cards = [card("Alpha", { sections: [{ text: "the sand sea" }] }), card("Sand"), card("Sandbox", { type: "folder" })];
  assert.deepEqual(searchAll(cards, [], "sand").map((r) => r.id), ["Sand", "Alpha"]);
  assert.equal(cardMatches(cards[0], "SEA"), true);
  assert.equal(searchAll(cards, [{ id: "d", title: "Notes", html: "<p>sand</p>" }], "sand").length, 3);
});

test("dates: parse, format and order", async () => {
  const { parseDate, formatDate, compareDates } = await load("card-fields.js");
  assert.deepEqual(parseDate(" -300-4 "), { year: -300, month: 4 });
  assert.equal(formatDate(parseDate("1203-4-12")), "1203-4-12");
  for (const bad of ["", "soon", "12-", "1-2-3-4"]) assert.equal(parseDate(bad), undefined, bad);
  assert.ok(compareDates({ year: -5 }, { year: 3 }) < 0);
});

test("connections: mentions and relationships share a line", async () => {
  const { connectionsOf, timelineOf } = await load("connections.js");
  const cards = [card("a", { links: ["b"], relations: [{ to: "b", label: "rules" }, { to: "gone", label: "x" }], date: { year: 9 } }), card("b", { date: { year: 2 } })];
  assert.deepEqual(connectionsOf(cards), [{ source: "a", target: "b", label: "rules" }]);
  assert.deepEqual(timelineOf(cards).map((c) => c.id), ["b", "a"]);
});

test("boards: cleaning, trash limit, free titles and canvas lines", async () => {
  const m = await load("boards-model.js");
  assert.deepEqual(m.normalizeBoards(null), { maps: [], canvases: [], trash: [] });
  assert.equal(m.normalizeBoards({ maps: [{ id: "m", image: "../x.png" }] }).maps.length, 0);
  const full = Array.from({ length: m.TRASH_LIMIT }, (_, i) => ({ card: card("c" + i) }));
  assert.equal(m.addToTrash(full, card("new"), "now").expired.length, 1);
  assert.equal(m.freeTitle("Sarab", ["sarab"]), "Sarab (restored)");
  const canvas = { nodes: [{ id: "1" }, { id: "2" }], edges: [] };
  const joined = m.toggleEdge(canvas, "1", "2");
  assert.equal(joined.edges.length, 1);
  assert.equal(m.toggleEdge(joined, "2", "1").edges.length, 0);
  assert.equal(m.removeNode(joined, "1").edges.length, 0);
});

test("boards: a map's picture is recognised, so Assets cannot delete it", async () => {
  const { mapUsing } = await load("boards-model.js");
  const maps = [{ id: "m", name: "North", image: "a.png" }];
  assert.equal(mapUsing(maps, "a.png").name, "North");
  assert.equal(mapUsing(maps, "b.png"), undefined);
});
