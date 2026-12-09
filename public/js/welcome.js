import { state } from "./state.js";
import { KINDS, isFolder } from "./model.js";
import { iconFor, iconType, svg } from "./icons.js";
import { esc } from "./util.js";
import { $ } from "./dom.js";
import { okFile } from "./media.js";
import { worldId } from "./world.js";

export function suggestHtml() {
  const real = state.cards.filter((c) => !isFolder(c));
  if (!real.length)
    return `<div class="suggest island"><h2>Your world is empty</h2><p>Begin with one of these. Each comes with sections you can fill in, rename, or delete.</p><div class="skinds">${KINDS.map((k) => `<button class="stile" data-kind="${k[0]}"><b>${iconType(k[0])}${k[1]}</b><em>${k[2]}</em></button>`).join("")}</div></div>`;
  const wc = (t) => (String(t || "").match(/[\p{L}\p{N}'’-]+/gu) || []).length;
  const words =
    real.reduce((n, c) => n + c.sections.reduce((m, x) => m + (x.kind ? 0 : wc(x.text)), 0), 0) +
    state.docs.reduce((n, d) => n + wc(String(d.html || "").replace(/<[^>]+>/g, " ")), 0);
  const conns = real.reduce((n, c) => n + (c.links || []).length, 0);
  const rec = [
    ...real.map((c) => ({ k: "c", id: c.id, t: c.title, at: c.updatedAt || "", c })),
    ...state.docs.map((d) => ({ k: "d", id: d.id, t: d.title, at: d.updatedAt || "" })),
  ]
    .sort((a, b) => String(b.at).localeCompare(String(a.at)))
    .slice(0, 6);
  const cvr = (c) => (okFile(c.cover) ? c.cover : null);
  const rows = rec
    .map((r) =>
      r.k === "c"
        ? `<button class="wrow" data-wc="${r.id}">${cvr(r.c) ? `<img class="wthumb" src="/images/${worldId}/${cvr(r.c)}" alt="">` : `<span class="wico">${iconFor(r.c)}</span>`}<span>${esc(r.t)}</span><small>${esc(r.c.type)}</small></button>`
        : `<button class="wrow" data-wd="${r.id}"><span class="wico">${svg("file-text")}</span><span>${esc(r.t)}</span><small>document</small></button>`,
    )
    .join("");
  const n = (x) => x.toLocaleString();
  const top = rec.find((r) => r.k === "c") || rec[0];
  let feat = "";
  if (top) {
    let img = null,
      ex = "",
      kind = "document";
    if (top.k === "c") {
      img = cvr(top.c) || (top.c.images || []).find(okFile) || null;
      kind = top.c.type;
      ex = (top.c.sections.find((x) => !x.kind && String(x.text || "").trim()) || { text: "" }).text
        .replace(/\[\[([^\[\]]+)\]\]/g, "$1")
        .trim()
        .slice(0, 200);
    } else
      ex = String((state.docs.find((d) => d.id === top.id) || {}).html || "")
        .replace(/<[^>]+>/g, " ")
        .replace(/\s+/g, " ")
        .trim()
        .slice(0, 200);
    feat = `<button class="wfeat${img ? "" : " plain"}" ${top.k === "c" ? `data-wc="${top.id}"` : `data-wd="${top.id}"`}${img ? ` style="background-image:url(/images/${worldId}/${img})"` : ""}><small>Pick up where you left off · ${esc(kind)}</small><strong>${esc(top.t)}</strong><em>${esc(ex)}</em></button>`;
  }
  return (
    `<div class="suggest island"><div class="welcome"><h2>Welcome back</h2><p class="wsub">${esc($("wname").textContent || "Your world")}</p>` +
    `<div class="wstats"><div class="wstat"><b>${n(words)}</b><span>words</span></div><div class="wstat"><b>${n(real.length)}</b><span>${real.length === 1 ? "card" : "cards"}</span></div><div class="wstat"><b>${n(conns)}</b><span>${conns === 1 ? "connection" : "connections"}</span></div></div>` +
    `<div class="wcols"><div>${feat}</div><div><h3>Recent</h3><div class="wrecent">${rows}</div></div></div>` +
    `<div class="wquick"><button data-wq="card">${svg("file-text")} New card</button><button data-wq="doc">${svg("file-text")} New document</button><button data-wq="graph">Graph</button><button data-wq="assets">Assets</button></div></div></div>`
  );
}
