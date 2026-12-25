// Where the open cards sit in the workspace: free to move and resize, remembered per tab.
const Desk = (() => {
  const MIN = { w: 260, h: 160 };
  const GAP = 14;
  const WIDEST = 860;
  const CASCADE = { step: 40, w: 560 };
  const clamp = (value, low, high) => Math.min(Math.max(value, low), Math.max(low, high));

  /** Side by side (two by two for four), filling the area. */
  function tiled(index, count, area) {
    const cols = count === 4 ? 2 : count, rows = count === 4 ? 2 : 1;
    const w = Math.min(WIDEST, (area.w - GAP * (cols - 1)) / cols);
    const left = (area.w - (cols * w + GAP * (cols - 1))) / 2;
    const h = (area.h - GAP * (rows - 1)) / rows;
    return { x: left + (index % cols) * (w + GAP), y: Math.floor(index / cols) * (h + GAP), w, h, z: 1 };
  }

  /** A card opened after the others were arranged lands on top of them, stepped down and across. */
  const cascade = (index, area, z) => ({ x: GAP + CASCADE.step * index, y: CASCADE.step * index, w: CASCADE.w, h: area.h - CASCADE.step * index, z });

  /** Keeps a box usable: big enough to hold, and never off the sides or above the top. */
  function fit(box, area) {
    const w = clamp(box.w, MIN.w, area.w);
    return { x: clamp(box.x, 0, area.w - w), y: Math.max(0, box.y), w, h: Math.max(MIN.h, box.h), z: box.z };
  }

  const top = (saved) => 1 + Math.max(0, ...Object.values(saved || {}).map((box) => box.z));

  /** One box for each key, in order. */
  function place(keys, saved, area) {
    const arranged = keys.some((key) => saved?.[key]);
    return keys.map((key, i) => fit(saved?.[key] || (arranged ? cascade(i, area, top(saved)) : tiled(i, keys.length, area)), area));
  }

  return { place, fit, top, MIN };
})();
if (typeof module !== "undefined") module.exports = Desk;
