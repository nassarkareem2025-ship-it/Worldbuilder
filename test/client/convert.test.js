"use strict";

const { test } = require("node:test");
const assert = require("node:assert/strict");
const Convert = require("../../public/new/convert.js");
const Core = require("../../public/new/core.js");
const { assertCards, assertDocs } = require("../../src/server/validation");
const { assertBoards } = require("../../src/server/validation-boards");
const { loadConfig } = require("../../src/server/config");

const PICTURE = "0123456789abcdef.png";
const card = (extra) => ({
  id: "a", type: "character", title: "Ada", aliases: [], links: ["b"], unresolved: [], props: [], coverWide: true,
  icon: "alien", iconColor: null, folder: null, cover: PICTURE, position: 2, createdAt: "2026-01-01", updatedAt: "2026-01-01",
  sections: [{ id: "s", title: "Story", text: "Met [[Bo]].", extra: 1 }, { id: "m", kind: "media", title: "", text: "", items: [] }],
  refs: [{ id: "r", url: "https://example.com" }], relations: [{ to: "b", label: "knows" }], date: { year: -3, month: 4 }, ...extra,
});
const saved = () => ({
  id: "abcdefabcdef", name: "W", updatedAt: "2026-01-01", tabs: [], assets: [],
  cards: [card(), card({ id: "b", title: "Bo" })],
  docs: [{ id: "d", title: "Doc", html: "<p>x</p>", updatedAt: "2026-01-01" }],
  boards: {
    maps: [{ id: "m", name: "Map", image: PICTURE, pins: [{ id: "p", cardId: "a", x: 0.5, y: 0.5 }] }],
    canvases: [{ id: "c", name: "Plan", nodes: [{ id: "n", x: 1, y: 2, cardId: "a" }, { id: "o", x: 3, y: 4, text: "note" }], edges: [{ from: "n", to: "o" }] }],
    trash: [{ deletedAt: "2026-01-02", card: card({ id: "t", title: "Gone" }) }],
  },
});
const assertServerAccepts = ({ cards, docs, boards }) => {
  const { limits } = loadConfig({});
  assertCards(cards, limits);
  assertDocs(docs, limits);
  assertBoards(boards);
};

test("a world that was not edited is written back exactly as it was read", () => {
  const original = saved();
  const { view, base } = Convert.open(original);
  const { cards, docs, boards } = Convert.close(view, base);
  assert.deepEqual({ cards, docs, boards }, { cards: saved().cards, docs: saved().docs, boards: saved().boards });
});

test("an edit changes only the edited field", () => {
  const { view, base } = Convert.open(saved());
  view.cards[0].sections[0].text = "New words.";
  const expected = card();
  expected.sections[0].text = "New words.";
  assert.deepEqual(Convert.close(view, base).cards[0], expected);
});

test("new cards, pins, boxes, lines and trash are accepted by the server", () => {
  const { view, base } = Convert.open(saved());
  view.cards.push(Core.card({ id: "z", type: "planet", title: "New", date: "12-3-4", refs: ["https://a.example"] }));
  view.maps[0].pins.push({ id: "q", cardId: "z", x: 0.1, y: 0.2, text: "" });
  view.canvases[0].nodes.push({ id: "k", x: 99999, y: -5, cardId: null, text: "hi" });
  view.canvases[0].edges.push({ a: "k", b: "n" });
  view.trash.unshift(view.cards.splice(1, 1)[0]);
  const parts = Convert.close(view, base);
  assertServerAccepts(parts);
  assert.deepEqual(parts.cards.at(-1).date, { year: 12, month: 3, day: 4 });
  assert.equal(parts.boards.trash[0].card.coverWide, true);
});

test("after rebasing, saving again changes nothing, and undo of a delete keeps every field", () => {
  const { view, base } = Convert.open(saved());
  view.cards.push(Core.card({ id: "z", type: "note", title: "New", refs: ["https://a.example"] }));
  const first = Convert.close(view, base);
  const rebased = Convert.rebase(view, first, base);
  assert.deepEqual(Convert.close(view, rebased), first);
  const [ada] = view.cards.splice(0, 1);
  const afterDelete = Convert.rebase(view, Convert.close(view, rebased), rebased);
  view.cards.unshift(ada);
  assert.deepEqual(Convert.close(view, afterDelete).cards[0], card());
});
