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
  const o = [...b.childNodes];
  b.textContent = label;
  setTimeout(() => {
    if (b.isConnected) {
      delete b.dataset.armed;
      b.replaceChildren(...o);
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
const FADE_OUT_MS = 200;
const MOVE_MS = 340;

const paneElements = () => [...ws.querySelectorAll(".pane")];

const measurePanes = () =>
  new Map(paneElements().map((p) => [p.dataset.pane, { r: p.getBoundingClientRect(), el: p }]));

// Closed cards shrink and fade away as a ghost copy, so the layout doesn't have to wait.
function fadeOutGhost({ r, el }) {
  const ghost = el.cloneNode(true);
  ghost.removeAttribute("data-pane");
  Object.assign(ghost.style, {
    position: "fixed",
    left: r.left + "px",
    top: r.top + "px",
    width: r.width + "px",
    height: r.height + "px",
    margin: 0,
    zIndex: 20,
    pointerEvents: "none",
  });
  document.body.append(ghost);
  const frames = [{ opacity: 1, transform: "none" }, { opacity: 0, transform: "scale(.88)" }];
  ghost.animate(frames, { duration: FADE_OUT_MS, easing: EASE }).onfinish = () => ghost.remove();
}

function appear(pane) {
  const frames = [{ opacity: 0, transform: "translate(36px,14px) scale(.9)" }, { opacity: 1, transform: "none" }];
  pane.animate(frames, { duration: MOVE_MS, easing: EASE });
}

// Cards that were already open slide (and resize) from their old spot to the new one.
function slideFrom(pane, old) {
  const r = pane.getBoundingClientRect();
  if (!r.width || !r.height) return;
  const [dx, dy] = [old.left - r.left, old.top - r.top];
  const [sx, sy] = [old.width / r.width, old.height / r.height];
  if (Math.abs(dx) < 1 && Math.abs(dy) < 1 && Math.abs(sx - 1) < 0.01 && Math.abs(sy - 1) < 0.01) return;
  pane.style.transformOrigin = "0 0";
  pane.animate(
    [{ transform: `translate(${dx}px,${dy}px) scale(${sx},${sy})` }, { transform: "none" }],
    { duration: MOVE_MS, easing: EASE },
  );
}

/** Runs a layout change, animating the cards that open, close or move because of it. */
export function motion(change) {
  const animated = typeof Element.prototype.animate === "function" && !REDUCE.matches;
  const before = animated && !ws.hidden ? measurePanes() : new Map();
  change();
  if (!animated) return;
  const now = new Map(paneElements().map((p) => [p.dataset.pane, p]));
  for (const [id, old] of before) if (!now.has(id)) fadeOutGhost(old);
  for (const [id, pane] of now) {
    const old = before.get(id);
    if (old) slideFrom(pane, old.r);
    else appear(pane);
  }
}
