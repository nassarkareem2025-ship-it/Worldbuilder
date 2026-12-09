// Pure layout maths for card panes: no DOM, no shared state, so it is unit-testable.
import { clamp } from "./util.js";

const GAP = 12;
const MINW = 240;
const MINH = 220;

export function autoRect(i, n, W, H, mode) {
  const g = GAP;
  if (n <= 1) {
    const w = Math.min(760, W - 2 * g),
      h = Math.min(820, H - 2 * g);
    return { x: (W - w) / 2, y: (H - h) / 2, w, h };
  }
  if (mode === "grid") {
    // quadrants: two across, two down
    const cw = (W - 3 * g) / 2;
    if (n === 2) return { x: g + i * (cw + g), y: g, w: cw, h: H - 2 * g };
    const ch = (H - 3 * g) / 2;
    if (n === 3 && i === 2) return { x: g, y: 2 * g + ch, w: W - 2 * g, h: ch };
    return { x: g + (i % 2) * (cw + g), y: g + Math.floor(i / 2) * (ch + g), w: cw, h: ch };
  }
  // columns: one tall column per card, side by side; wrap to a second row only when the space is too narrow
  const cols = Math.max(1, Math.min(n, Math.floor((W - g) / (MINW + g))));
  const rows = Math.ceil(n / cols);
  const cw = (W - (cols + 1) * g) / cols,
    ch = (H - (rows + 1) * g) / rows;
  return { x: g + (i % cols) * (cw + g), y: g + Math.floor(i / cols) * (ch + g), w: cw, h: ch };
}
export function clampRect(r, W, H) {
  const w = clamp(r.w, Math.min(MINW, W), W),
    h = clamp(r.h, Math.min(MINH, H), H);
  return { x: clamp(r.x, 0, W - w), y: clamp(r.y, 0, H - h), w, h };
}
