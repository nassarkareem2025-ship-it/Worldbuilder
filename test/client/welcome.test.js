// Unit tests for the empty-tab numbers and the saved tab layout.
const test = require("node:test");
const assert = require("node:assert/strict");
const path = require("node:path");
const { pathToFileURL } = require("node:url");

const load = (name) => import(pathToFileURL(path.join(__dirname, "../../public/js", name)).href);
const card = (id, extra) => ({ id, title: id, sections: [], links: [], ...extra });

test("welcome: counts words, cards and connections", async () => {
  const { worldStats } = await load("welcome-stats.js");
  const cards = [card("a", { sections: [{ text: "two words" }, { kind: "media", text: "no" }], links: ["b"] }), card("b")];
  assert.deepEqual(worldStats(cards, [{ html: "<p>three more words</p>" }]), { words: 5, cards: 2, connections: 1 });
});

test("welcome: recent items are newest first and excerpts hide [[ ]]", async () => {
  const { recentItems, excerptOf } = await load("welcome-stats.js");
  const older = card("old", { updatedAt: "2026-01-01" });
  const newer = card("new", { updatedAt: "2026-02-01", sections: [{ text: "See [[Sarab]]" }] });
  const items = recentItems([older, newer], []);
  assert.deepEqual(items.map((i) => i.id), ["new", "old"]);
  assert.equal(excerptOf(items[0]), "See Sarab");
});

test("tabs: damaged saved tabs are repaired and open views are remembered", async () => {
  const { normalizeSpaces, emptyTab } = await load("tab-model.js");
  const world = { isCard: (id) => id === "c1", isDoc: () => false, firstTab: () => emptyTab("t", "Tab 1") };
  assert.deepEqual(normalizeSpaces(null, world).viewTabs, []);
  const saved = { viewTabs: ["graph", "graph", "nope"], list: [{ id: "x", name: "Workspace 2", open: ["c1", "c1", "gone"] }], docTabs: ["gone"] };
  const spaces = normalizeSpaces(saved, world);
  assert.deepEqual(spaces.viewTabs, ["graph"]);
  assert.equal(spaces.active, "x");
  assert.deepEqual(spaces.list[0].open, ["c1"]);
  assert.equal(spaces.list[0].name, "Tab 2");
  assert.deepEqual(spaces.docTabs, []);
});
