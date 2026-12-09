import { $, ws } from "./dom.js";

let tt;
export const toast = (m) => {
  $("toast").textContent = m;
  clearTimeout(tt);
  tt = setTimeout(() => ($("toast").textContent = ""), 3500);
};
export function arm(b, label, fn) {
  if (b.dataset.armed) {
    fn();
    return;
  }
  b.dataset.armed = 1;
  const o = b.textContent;
  b.textContent = label;
  setTimeout(() => {
    if (b.isConnected) {
      delete b.dataset.armed;
      b.textContent = o;
    }
  }, 3000);
}
export function twice(btn, label, fn) {
  let armed = false,
    t;
  const orig = btn.textContent;
  btn.onclick = () => {
    if (!armed) {
      armed = true;
      btn.textContent = label;
      t = setTimeout(() => {
        armed = false;
        btn.textContent = orig;
      }, 3000);
      return;
    }
    clearTimeout(t);
    armed = false;
    btn.textContent = orig;
    fn();
  };
}
export function fade() {
  if (!REDUCE.matches && ws.animate)
    ws.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 180, easing: "ease-out" });
}
const REDUCE = window.matchMedia
  ? matchMedia("(prefers-reduced-motion: reduce)")
  : { matches: false };
const EASE = "cubic-bezier(.22,1,.36,1)";
export function motion(change) {
  const can = typeof Element.prototype.animate === "function" && !REDUCE.matches;
  const before = new Map();
  if (can && !ws.hidden)
    ws.querySelectorAll(".pane").forEach((p) =>
      before.set(p.dataset.pane, { r: p.getBoundingClientRect(), el: p }),
    );
  change();
  if (!can) return;
  const now = new Map([...ws.querySelectorAll(".pane")].map((p) => [p.dataset.pane, p]));
  // Closed cards shrink and fade away as a ghost copy, so the layout doesn't have to wait.
  for (const [id, b] of before)
    if (!now.has(id)) {
      const g = b.el.cloneNode(true);
      g.removeAttribute("data-pane");
      Object.assign(g.style, {
        position: "fixed",
        left: b.r.left + "px",
        top: b.r.top + "px",
        width: b.r.width + "px",
        height: b.r.height + "px",
        margin: 0,
        zIndex: 20,
        pointerEvents: "none",
      });
      document.body.append(g);
      g.animate(
        [
          { opacity: 1, transform: "none" },
          { opacity: 0, transform: "scale(.88)" },
        ],
        { duration: 200, easing: EASE },
      ).onfinish = () => g.remove();
    }
  for (const [id, p] of now) {
    const b = before.get(id);
    if (!b) {
      p.animate(
        [
          { opacity: 0, transform: "translate(36px,14px) scale(.9)" },
          { opacity: 1, transform: "none" },
        ],
        { duration: 340, easing: EASE },
      );
      continue;
    }
    // Cards that were already open slide (and resize) from their old spot to the new one.
    const r = p.getBoundingClientRect();
    if (!r.width || !r.height) continue;
    const dx = b.r.left - r.left,
      dy = b.r.top - r.top,
      sx = b.r.width / r.width,
      sy = b.r.height / r.height;
    if (Math.abs(dx) < 1 && Math.abs(dy) < 1 && Math.abs(sx - 1) < 0.01 && Math.abs(sy - 1) < 0.01)
      continue;
    p.style.transformOrigin = "0 0";
    p.animate(
      [{ transform: `translate(${dx}px,${dy}px) scale(${sx},${sy})` }, { transform: "none" }],
      { duration: 340, easing: EASE },
    );
  }
}
