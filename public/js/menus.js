import { $ } from "./dom.js";
import { addSpace, openViewTab } from "./tabs.js";
import { newDoc, openDoc } from "./documents.js";

export function bindMenus() {
  $("list").addEventListener("click", (e) => {
    const li = e.target.closest("[data-doc]");
    if (li) openDoc(li.dataset.doc);
  });
  $("plusMenu").addEventListener("click", (e) => {
    const b = e.target.closest("[data-pm]");
    if (!b) return;
    $("plusMenu").hidden = true;
    if (b.dataset.pm === "space") addSpace();
    else if (b.dataset.pm === "doc") newDoc();
    else if (b.dataset.pm === "view") openViewTab(b.dataset.v);
    else if (b.dataset.pm === "open") openDoc(b.dataset.d);
  });
  document.addEventListener("click", (e) => {
    if (!e.target.closest("#plusMenu,#wAdd")) $("plusMenu").hidden = true;
    if (!e.target.closest("#kindMenu,#new")) $("kindMenu").hidden = true;
    if (!e.target.closest("#setMenu,#setBtn")) $("setMenu").hidden = true;
    if (!e.target.closest("#iconPop,[data-act=icon]")) $("iconPop").hidden = true;
    if (!e.target.closest(".dexp")) $("expMenu").hidden = true;
  });
  document.addEventListener("keydown", (e) => {
    if (e.key === "Escape") {
      $("setMenu").hidden = true;
      $("plusMenu").hidden = true;
      $("expMenu").hidden = true;
      $("kindMenu").hidden = true;
      $("iconPop").hidden = true;
    }
  });
}
