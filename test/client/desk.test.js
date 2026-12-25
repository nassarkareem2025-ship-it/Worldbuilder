"use strict";

const { test } = require("node:test");
const assert = require("node:assert/strict");
const Desk = require("../../public/new/desk.js");
const Core = require("../../public/new/core.js");

const area = { w: 1200, h: 700 };
const overlaps = (a, b) => a.x < b.x + b.w && b.x < a.x + a.w && a.y < b.y + b.h && b.y < a.y + a.h;

test("untouched cards sit inside the area without covering each other", () => {
  for (let count = 1; count <= 4; count += 1) {
    const boxes = Desk.place(["a", "b", "c", "d"].slice(0, count), undefined, area);
    boxes.forEach((box, i) => {
      assert.ok(box.x >= 0 && box.x + box.w <= area.w && box.y >= 0 && box.y + box.h <= area.h);
      boxes.slice(i + 1).forEach((other) => assert.equal(overlaps(box, other), false));
    });
  }
});

test("a saved box is kept, and a later card opens on top of it", () => {
  const saved = { a: { x: 10, y: 20, w: 400, h: 300, z: 3 } };
  const [first, second] = Desk.place(["a", "b"], saved, area);
  assert.deepEqual(first, saved.a);
  assert.equal(second.z, 4);
});

test("a box is never lost off the screen or made too small to hold", () => {
  const box = Desk.fit({ x: 5000, y: -50, w: 1, h: 1, z: 1 }, area);
  assert.deepEqual(box, { x: area.w - Desk.MIN.w, y: 0, w: Desk.MIN.w, h: Desk.MIN.h, z: 1 });
});

test("a tab keeps its layout when it is read again, without junk", () => {
  const layout = { a: { x: 1, y: 2, w: 300, h: 200, z: 1 }, b: { x: "1" } };
  const world = Core.world({ id: "w", cards: [], docs: [], tabs: [{ id: "t", cards: [], layout }] });
  assert.deepEqual(world.tabs[0].layout, { a: layout.a });
});
