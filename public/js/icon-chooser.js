import { byId, state } from "./state.js";
import { iconColor, iconName, loadTabler, svg } from "./icons.js";
import { norm } from "./util.js";
import { $ } from "./dom.js";
import { save } from "./cards.js";
import { renderAll } from "./views.js";

let ipId = null;
let ipLimit = 120;
let ipNames = null;
export async function openIconPop(id, anchor) {
  const c = byId(id);
  if (!c) return;
  ipId = id;
  ipLimit = 120;
  const pop = $("iconPop");
  pop.innerHTML = `<input id="ipq" type="search" placeholder="Search icons (try sword, tree, crown)" aria-label="Search icons"><div class="iprow"><label>Color <input id="ipc" type="color" value="${iconColor(c)}"></label><button id="ipcr">Default color</button><button id="ipdef">Default icon</button></div><div id="ipg" class="ipg">Loading icons…</div>`;
  const r = anchor.getBoundingClientRect();
  pop.style.left = Math.max(8, Math.min(r.left, innerWidth - 380)) + "px";
  pop.style.top = Math.max(8, Math.min(r.bottom + 6, innerHeight - 440)) + "px";
  pop.hidden = false;
  await loadTabler();
  if (!state.TAB) {
    $("ipg").textContent = "Couldn’t load the icon list (public/icons/tabler.json).";
    return;
  }
  ipFill();
  $("ipq").focus();
}
function ipFill() {
  const g = $("ipg");
  if (!g || !state.TAB) return;
  const toks = norm($("ipq").value || "")
    .split(/\s+/)
    .filter(Boolean);
  if (!ipNames) ipNames = Object.keys(state.TAB).filter((n) => !/-off$/.test(n));
  const rank = (n) => {
    if (!toks.length) return 0;
    const t = toks.join("-");
    if (n === t) return 0;
    if (toks.every((x) => n.split("-").includes(x))) return 1;
    if (n.startsWith(toks[0])) return 2;
    if (toks.every((x) => n.includes(x))) return 3;
    return 4;
  };
  const hit = ipNames
    .filter((n) => {
      const k = n + " " + ((state.TMETA && state.TMETA[n] && state.TMETA[n][1]) || "");
      return toks.every((t) => k.includes(t));
    })
    .sort((x, y) => rank(x) - rank(y));
  const cur = iconName(byId(ipId) || {});
  g.innerHTML =
    hit
      .slice(0, ipLimit)
      .map(
        (n) =>
          `<button class="ipb ${n === cur ? "on" : ""}" data-ic="${n}" title="${n}" aria-label="${n}">${svg(n)}</button>`,
      )
      .join("") +
      (hit.length > ipLimit
        ? `<button class="ipmore" data-more="1">Show more (${hit.length - ipLimit} left)</button>`
        : "") || "No icons match.";
}

export function bindIconChooser() {
  $("iconPop").addEventListener("input", (e) => {
    if (e.target.id === "ipq") {
      ipLimit = 120;
      ipFill();
    }
  });
  $("iconPop").addEventListener("change", async (e) => {
    if (e.target.id === "ipc" && ipId) {
      await save(ipId, { iconColor: e.target.value });
      renderAll();
    }
  });
  $("iconPop").addEventListener("click", async (e) => {
    const b = e.target.closest("button");
    if (!b || !ipId) return;
    if (b.dataset.ic) {
      await save(ipId, { icon: b.dataset.ic });
      $("iconPop").hidden = true;
      renderAll();
    } else if (b.dataset.more) {
      ipLimit += 120;
      ipFill();
    } else if (b.id === "ipdef") {
      await save(ipId, { icon: null });
      $("iconPop").hidden = true;
      renderAll();
    } else if (b.id === "ipcr") {
      await save(ipId, { iconColor: null });
      $("iconPop").hidden = true;
      renderAll();
    }
  });
}
