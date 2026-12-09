import { S, curSpace, state, zmap } from "./state.js";
import { ws } from "./dom.js";
import { autoRect, clampRect } from "./geometry.js";
import { renderList } from "./sidebar.js";

export function wsSize() {
  const r = ws.getBoundingClientRect();
  return { W: r.width || 900, H: r.height || 600 };
}
function rectFor(id, i, n, W, H) {
  const f = curSpace().layout[id];
  const r =
    f && [f.x, f.y, f.w, f.h].every(Number.isFinite)
      ? { x: f.x * W, y: f.y * H, w: f.w * W, h: f.h * H }
      : autoRect(i, n, W, H, curSpace().mode);
  return clampRect(r, W, H);
}
export function place(p, r) {
  p.style.setProperty("--x", Math.round(r.x) + "px");
  p.style.setProperty("--y", Math.round(r.y) + "px");
  p.style.setProperty("--w", Math.round(r.w) + "px");
  p.style.setProperty("--h", Math.round(r.h) + "px");
}
export function relayout() {
  const { W, H } = wsSize(),
    n = S.open.length;
  ws.querySelectorAll(".pane").forEach((p, i) => place(p, rectFor(p.dataset.pane, i, n, W, H)));
}
export function focusPane(p) {
  const id = p.dataset.pane;
  state.zTop++;
  zmap[id] = state.zTop;
  p.style.setProperty("--z", state.zTop);
  if (id !== state.focusId) {
    state.focusId = id;
    ws.querySelectorAll(".pane").forEach((x) => x.classList.toggle("on", x === p));
    renderList();
  }
}
