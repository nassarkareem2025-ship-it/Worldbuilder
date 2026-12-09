import { $ } from "./dom.js";

export function bindSettings() {
  $("setBtn").onclick = (e) => {
    e.stopPropagation();
    const m = $("setMenu");
    if (!m.hidden) {
      m.hidden = true;
      return;
    }
    $("plusMenu").hidden = true;
    $("kindMenu").hidden = true;
    $("expMenu").hidden = true;
    const r = $("setBtn").getBoundingClientRect();
    m.style.top = r.bottom + 6 + "px";
    m.style.right = Math.max(8, innerWidth - r.right) + "px";
    m.hidden = false;
  };
  $("setMenu").addEventListener("click", (e) => {
    if (e.target.closest("button")) $("setMenu").hidden = true;
  });
}
