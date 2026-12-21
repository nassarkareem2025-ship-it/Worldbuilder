// Unit tests for the client's DOM-free modules. The browser's `crypto` global exists in Node >= 19.
const test = require("node:test");
const assert = require("node:assert/strict");
const path = require("node:path");
const { pathToFileURL } = require("node:url");

const load = (name) => import(pathToFileURL(path.join(__dirname, "../../public/js", name)).href);

test("util: norm, esc and clamp", async () => {
  const { norm, esc, clamp, r4, fmtSize } = await load("util.js");
  assert.equal(norm("  Al-Ard "), "al-ard");
  assert.equal(esc(`<a href="x">&</a>`), "&lt;a href=&quot;x&quot;&gt;&amp;&lt;/a&gt;");
  assert.equal(esc(null), "");
  assert.equal(clamp(5, 0, 3), 3);
  assert.equal(clamp(-1, 0, 3), 0);
  assert.equal(r4(1.234567), 1.2346);
  assert.equal(fmtSize(0), "");
  assert.equal(fmtSize(2048), "2 KB");
  assert.equal(fmtSize(1572864), "1.5 MB");
});

test("model: normalize repairs malformed cards and strips unsafe refs", async () => {
  const { normalize, allText, isFolder } = await load("model.js");
  const card = normalize({
    id: "a",
    title: "T",
    content: "legacy text",
    refs: [{ url: "javascript:alert(1)" }, { url: "https://example.com" }, null],
  });
  assert.equal(card.sections.length, 1);
  assert.equal(card.sections[0].text, "legacy text");
  assert.deepEqual(card.refs.map((r) => r.url), ["https://example.com"]);
  assert.equal("content" in card, false);
  assert.equal(allText({ sections: [{ text: "a" }, { text: "b" }] }), "a\nb");
  assert.equal(isFolder({ type: "folder" }), true);
  assert.equal(isFolder(null), false);
});

test("model: normalize turns old tags into aliases without repeats", async () => {
  const { normalize } = await load("model.js");
  const card = normalize({ id: "a", aliases: ["Sand Folk"], tags: [" sand folk ", "Vael", "", 7] });
  assert.deepEqual(card.aliases, ["Sand Folk", "Vael"]);
  assert.equal("tags" in card, false);
});

test("links: renameIn rewrites only matching [[links]]", async () => {
  const { renameIn } = await load("links.js");
  assert.equal(renameIn("see [[Sarab]] and [[Other]]", "sarab", "Planet X"), "see [[Planet X]] and [[Other]]");
});

test("links: recompute resolves links and unresolved names", async () => {
  const { recompute } = await load("links.js");
  const cards = [
    { id: "1", title: "Sarab", type: "planet", sections: [{ text: "" }], links: [], unresolved: [] },
    { id: "2", title: "Al-Ard", type: "planet", sections: [{ text: "[[Sarab]] [[Nowhere]] [[Al-Ard]]" }], links: [], unresolved: [] },
  ];
  const changed = recompute(cards);
  assert.deepEqual(changed.map((c) => c.id), ["2"]);
  assert.deepEqual(cards[1].links, ["1"]);
  assert.deepEqual(cards[1].unresolved, ["Nowhere"]);
});

test("links: rendered escapes HTML and auto-links known titles", async () => {
  const { rendered } = await load("links.js");
  const { state } = await load("state.js");
  state.cards = [{ id: "1", title: "Sarab", type: "planet", sections: [], aliases: ["the red world"] }];
  const html = rendered("<b>Visit</b> Sarab on the red world", "other");
  assert.ok(html.includes("&lt;b&gt;Visit&lt;/b&gt;"));
  assert.ok(html.includes('<a class="ml" data-id="1">Sarab</a>'));
  assert.ok(html.includes('<a class="ml" data-id="1">the red world</a>'));
  assert.equal(rendered("Sarab", "1").includes("<a"), false, "a card never links to itself");
});

test("geometry: clampRect keeps panes inside the workspace", async () => {
  const { clampRect } = await load("geometry.js");
  assert.deepEqual(clampRect({ x: -50, y: 900, w: 100, h: 5000 }, 1000, 600), { x: 0, y: 0, w: 240, h: 600 });
  const r = clampRect({ x: 900, y: 10, w: 400, h: 300 }, 1000, 600);
  assert.equal(r.x + r.w <= 1000, true);
});

test("geometry: autoRect lays out columns and grid without overlap", async () => {
  const { autoRect } = await load("geometry.js");
  const a = autoRect(0, 2, 1000, 600, "columns");
  const b = autoRect(1, 2, 1000, 600, "columns");
  assert.equal(a.x + a.w <= b.x, true);
  const single = autoRect(0, 1, 1000, 600, "columns");
  assert.equal(single.x, (1000 - single.w) / 2);
  const q = autoRect(3, 4, 1000, 600, "grid");
  assert.equal(q.y > 0 && q.x > 0, true);
});

test("links: underlined titles and aliases count as connections", async () => {
  const { recompute } = await load("links.js");
  const cards = [
    { id: "1", title: "Sarab", type: "planet", sections: [{ text: "" }], aliases: ["the red world"] },
    { id: "2", title: "Al-Ard", type: "planet", sections: [{ text: "" }], aliases: [] },
    { id: "3", title: "Jinn", type: "species", sections: [{ text: "From the red world, not al-ardian. Jinn." }], aliases: [] },
  ];
  recompute(cards);
  assert.deepEqual(cards[2].links, ["1"]);
});
