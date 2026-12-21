import { S, byId, state, zmap } from "./state.js";
import { TYPES, isFolder } from "./model.js";
import { iconFor } from "./icons.js";
import { esc } from "./util.js";
import { ws } from "./dom.js";
import { relayout } from "./layout.js";
import { refsHtml } from "./refs.js";
import { hl, rendered } from "./links.js";
import { IMGTYPES, okFile } from "./media.js";
import { suggestHtml } from "./welcome.js";
import { drawGraphPreview } from "./graph.js";
import { dateFieldHtml, relationsHtml } from "./card-extras.js";
import { folderSelectHtml } from "./folders.js";
import { worldId } from "./world.js";

const coverHtml = (c) =>
  okFile(c.cover)
    ? `<div class="cover"><img src="/images/${worldId}/${c.cover}" data-lb="1" alt="Cover"><div class="cvact"><label class="cvbtn">Change<input type="file" class="cvin" accept="${IMGTYPES}" hidden></label><button class="cvbtn" data-act="delcover">Remove</button></div></div>`
    : `<label class="cover empty" title="Add a cover picture">＋ Cover<input type="file" class="cvin" accept="${IMGTYPES}" hidden></label>`;
function mediaSec(s, i, c, rd) {
  const list = Array.isArray(s.items) ? s.items : [];
  const items = list
    .map((t, k) => {
      if (!t || !okFile(t.file)) return "";
      if (rd)
        return `<figure class="mitem"><div class="mimg"><img src="/images/${worldId}/${t.file}" data-lb="1" alt=""></div>${t.caption ? `<figcaption>${esc(t.caption)}</figcaption>` : ""}</figure>`;
      return `<figure class="mitem"><div class="mimg"><img src="/images/${worldId}/${t.file}" data-lb="1" alt=""><div class="macts"><label class="mbtn" title="Add a picture after this one">＋<input type="file" class="mediain" data-at="${k + 1}" accept="${IMGTYPES}" multiple hidden></label><button class="mbtn" data-act="delitem" data-k="${k}" aria-label="Remove picture" title="Remove picture">🗑</button></div></div><input class="mcap" data-k="${k}" placeholder="Add a caption..." value="${esc(t.caption || "")}" aria-label="Caption"></figure>`;
    })
    .join("");
  const head = rd
    ? s.title
      ? `<h4>${esc(s.title)}</h4>`
      : ""
    : `<div class="sh"><input class="st" placeholder="Section title (optional)" value="${esc(s.title)}" aria-label="Section title"><button class="ic" data-act="up" aria-label="Move section up"${i ? "" : " disabled"}>↑</button><button class="ic" data-act="down" aria-label="Move section down"${i < c.sections.length - 1 ? "" : " disabled"}>↓</button><button class="ic" data-act="delsec" aria-label="Remove section">×</button></div>`;
  const add =
    rd || items
      ? ""
      : `<label class="add">＋ Add picture<input type="file" class="mediain" accept="${IMGTYPES}" multiple hidden></label>`;
  return `<section class="sec msec" data-i="${i}">${head}<div class="mgrid">${items}${add}</div></section>`;
}
function paneHtml(c) {
  if (state.modes[c.id] === undefined)
    state.modes[c.id] = c.sections.some((x) => !x.kind && String(x.text || "").trim())
      ? "read"
      : "edit";
  const rd = state.modes[c.id] === "read";
  const imgs = c.images
    .map(
      (f) =>
        `<figure><img src="/images/${worldId}/${f}" data-lb="1" alt=""><button class="x" data-act="delimg" data-f="${f}" aria-label="Remove image">×</button></figure>`,
    )
    .join("");
  const secs = c.sections
    .map((s, i) =>
      s.kind === "media"
        ? mediaSec(s, i, c, rd)
        : rd
          ? `<section class="sec" data-i="${i}">${s.title ? `<h4>${esc(s.title)}</h4>` : ""}<div class="read">${rendered(s.text, c.id)}</div></section>`
          : `<section class="sec" data-i="${i}"><div class="sh"><input class="st" placeholder="Section title (optional)" value="${esc(s.title)}" aria-label="Section title"><button class="ic" data-act="up" aria-label="Move section up"${i ? "" : " disabled"}>↑</button><button class="ic" data-act="down" aria-label="Move section down"${i < c.sections.length - 1 ? "" : " disabled"}>↓</button><button class="ic" data-act="delsec" aria-label="Remove section">×</button></div><div class="sb"><div class="tx" contenteditable="plaintext-only" role="textbox" aria-multiline="true" spellcheck="true" data-ph="Write here. Type [[ to link to another card." aria-label="Section text">${hl(s.text, c.id)}</div><ul class="ac" hidden></ul></div></section>`,
    )
    .join("");
  return `<article class="pane island ${c.id === state.focusId ? "on" : ""}" data-pane="${c.id}">
  <header><button class="icb" data-act="icon" title="Change icon" aria-label="Change icon">${iconFor(c)}</button><input class="ptitle" value="${esc(c.title)}" aria-label="Title"><select class="ptype" aria-label="Type">${[
    ...new Set([...TYPES, ...state.cards.map((x) => x.type).filter(Boolean), c.type]),
  ]
    .filter((t) => t !== "folder")
    .map((t) => `<option ${t === c.type ? "selected" : ""}>${t}</option>`)
    .join(
      "",
    )}</select><button class="ic" data-act="close" aria-label="Close card">×</button></header>
  <div class="pbody">
    <div class="top"><div class="topl">
    <input class="paliases" placeholder="Aliases, separated by commas" value="${esc(c.aliases.join(", "))}" aria-label="Aliases">
    ${folderSelectHtml(c)}
    ${dateFieldHtml(c)}
    ${c.images.length ? `<div class="gallery">${imgs}</div>` : ""}
    <div class="refs"><input class="refin" type="text" placeholder="Paste a link and press Enter" aria-label="Add link"><div class="reflist">${refsHtml(c)}</div></div>
    <div class="bar"><button data-act="mode">${rd ? "Edit" : "Read"}</button></div>
    </div>${coverHtml(c)}</div>
    ${secs}
    ${relationsHtml(c, rd)}
    ${rd ? "" : `<button class="addsec" data-act="addsec">＋ Add text section</button><button class="addsec" data-act="addmedia">＋ Add media section</button>`}
    <div class="meta"></div>
    <div class="foot"><button class="danger" data-act="delcard">Delete card</button></div>
  </div><span class="grip" aria-hidden="true"></span></article>`;
}
export function renderMetas() {
  ws.querySelectorAll(".pane").forEach((p) => {
    const c = byId(p.dataset.pane),
      m = p.querySelector(".meta");
    if (!c || !m) return;
    const back = state.cards.filter((x) => x.links.includes(c.id));
    m.innerHTML =
      `<h3>Mentioned in (${back.length})</h3><div class="chips">${back.map((b) => `<a data-id="${b.id}">${esc(b.title)}</a>`).join("") || "<em>No other card links here yet.</em>"}</div>` +
      (c.unresolved.length
        ? `<h3>Mentioned here but not created yet</h3><div class="chips">${c.unresolved.map((t) => `<a class="un" data-new="${esc(t)}">${esc(t)} (create)</a>`).join("")}</div>`
        : "");
  });
}
function renderEmptyTab() {
  ws.innerHTML = suggestHtml();
  const preview = ws.querySelector(".wgsvg");
  if (preview) drawGraphPreview(preview, state.cards);
}
export function renderWorkspace() {
  const sc = {};
  ws.querySelectorAll(".pane").forEach(
    (p) => (sc[p.dataset.pane] = p.querySelector(".pbody").scrollTop),
  );
  S.open = S.open.filter((id) => byId(id) && !isFolder(byId(id)));
  if (!S.open.length) {
    renderEmptyTab();
    return;
  }
  ws.innerHTML = S.open.map((id) => paneHtml(byId(id))).join("");
  relayout();
  ws.querySelectorAll(".pane").forEach((p) => {
    const id = p.dataset.pane;
    p.style.setProperty("--z", zmap[id] || 1);
    const n = sc[id];
    if (n) p.querySelector(".pbody").scrollTop = n;
  });
  renderMetas();
}
export const secIdx = (el) => +el.closest(".sec").dataset.i;
