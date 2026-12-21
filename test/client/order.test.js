// Unit tests for the sidebar ordering rules.
const test = require("node:test");
const assert = require("node:assert/strict");
const path = require("node:path");
const { pathToFileURL } = require("node:url");

const load = () => import(pathToFileURL(path.join(__dirname, "../../public/js/order.js")).href);
const card = (id, extra) => ({ id, title: id, type: "note", ...extra });
const ids = (cards) => cards.map((c) => c.id);

test("order: arranged cards first, then folders, then titles", async () => {
  const { compareSiblings } = await load();
  const cards = [card("b"), card("a"), card("z", { type: "folder" }), card("y", { position: 1 }), card("x", { position: 0 })];
  assert.deepEqual(ids(cards.sort(compareSiblings)), ["x", "y", "z", "a", "b"]);
});

test("order: drop zones for cards and folders", async () => {
  const { dropZone } = await load();
  assert.equal(dropZone(0.4, false), "before");
  assert.equal(dropZone(0.6, false), "after");
  assert.equal(dropZone(0.1, true), "before");
  assert.equal(dropZone(0.5, true), "into");
  assert.equal(dropZone(0.9, true), "after");
});

test("order: placeBeside moves a card and renumbers", async () => {
  const { placeBeside } = await load();
  const siblings = [card("a"), card("b"), card("c")];
  const after = placeBeside(siblings, siblings[0], { targetId: "c", zone: "after" });
  assert.deepEqual(ids(after), ["b", "c", "a"]);
  assert.deepEqual(after.map((c) => c.position), [0, 1, 2]);
  assert.deepEqual(ids(placeBeside(siblings, siblings[2], { targetId: "a", zone: "before" })), ["c", "a", "b"]);
  assert.deepEqual(placeBeside(siblings, siblings[0], { targetId: "missing", zone: "after" }), []);
});
