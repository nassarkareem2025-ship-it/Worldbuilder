import { state } from "./state.js";
import { isFolder } from "./model.js";
import { esc, norm } from "./util.js";
import { hl } from "./links.js";

export const txVal = (el) => {
  let o = "";
  const w = (n) => {
    for (const c of n.childNodes) {
      if (c.nodeType === 3) o += c.data;
      else if (c.nodeName === "BR") {
        if (!c.classList.contains("fill")) o += "\n";
      } else {
        if (/^(DIV|P)$/.test(c.nodeName) && o && !o.endsWith("\n")) o += "\n";
        w(c);
      }
    }
  };
  w(el);
  return o;
};
const caretGet = (el) => {
  const sl = getSelection();
  if (!sl.rangeCount || !el.contains(sl.anchorNode)) return null;
  const r = document.createRange();
  r.selectNodeContents(el);
  r.setEnd(sl.anchorNode, sl.anchorOffset);
  return r.toString().length;
};
const caretSet = (el, n) => {
  const tw = document.createTreeWalker(el, NodeFilter.SHOW_TEXT);
  let acc = 0,
    nd;
  const r = document.createRange();
  while ((nd = tw.nextNode())) {
    if (acc + nd.data.length >= n) {
      r.setStart(nd, n - acc);
      r.collapse(true);
      const sl = getSelection();
      sl.removeAllRanges();
      sl.addRange(r);
      return;
    }
    acc += nd.data.length;
  }
  r.selectNodeContents(el);
  r.collapse(false);
  const sl = getSelection();
  sl.removeAllRanges();
  sl.addRange(r);
};
const txSet = (el, text, caret) => {
  el.innerHTML = hl(text, el.closest(".pane")?.dataset.pane);
  if (caret != null) caretSet(el, caret);
};
const txTimers = new WeakMap();
export const rehl = (el) => {
  if (!el.isConnected || el._comp) return;
  const t = txVal(el);
  const c = document.activeElement === el ? caretGet(el) : null;
  if (!t) {
    if (el.innerHTML !== "") el.innerHTML = "";
    return;
  }
  txSet(el, t, c);
};
export const rehlSoon = (el) => {
  clearTimeout(txTimers.get(el));
  txTimers.set(
    el,
    setTimeout(() => rehl(el), 350),
  );
};
export function autocomplete(ta) {
  const box = ta.nextElementSibling;
  const val = txVal(ta),
    cp = caretGet(ta) ?? val.length;
  const m = /\[\[([^\[\]\n]*)$/.exec(val.slice(0, cp));
  if (!m) {
    box.hidden = true;
    return;
  }
  const self = ta.closest(".pane").dataset.pane;
  const s = state.cards
    .filter((c) => c.id !== self && !isFolder(c) && norm(c.title).includes(norm(m[1])))
    .slice(0, 6);
  box.hidden = !s.length;
  box.innerHTML = s.map((c) => `<li data-t="${esc(c.title)}">${esc(c.title)}</li>`).join("");
  box._pick = (t) => {
    const cur = txVal(ta),
      p = caretGet(ta) ?? cur.length;
    const pre = cur.slice(0, p).replace(/\[\[[^\[\]\n]*$/, "[[" + t + "]]");
    ta.focus();
    txSet(ta, pre + cur.slice(p), pre.length);
    box.hidden = true;
    ta.dispatchEvent(new Event("input", { bubbles: true }));
  };
}
