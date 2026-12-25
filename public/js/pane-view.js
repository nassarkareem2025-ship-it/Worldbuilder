import { S, byId, state, zmap } from "./state.js";
import { TYPES, isFolder } from "./model.js";
import { iconColor, iconFor, iconName, svg } from "./icons.js";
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
    : `<label class="cover empty" title="Add a cover picture">${svg(iconName(c), iconColor(c))}<span>Add cover</span><input type="file" class="cvin" accept="${IMGTYPES}" hidden></label>`;
const sectionHeadHtml = (section, index, count) =>
  `<div class="sh"><input class="st" placeholder="Section title (optional)" value="${esc(section.title)}" aria-label="Section title"><button class="ic" data-act="up" aria-label="Move section up"${index ? "" : " disabled"}>${svg("arrow-up")}</button><button class="ic" data-act="down" aria-label="Move section down"${index < count - 1 ? "" : " disabled"}>${svg("arrow-down")}</button><button class="ic" data-act="delsec" aria-label="Remove section">${svg("x")}</button></div>`;

const titleHtml = (section) => (section.title ? `<h4>${esc(section.title)}</h4>` : "");

const pictureHtml = (file) => `<img src="/images/${worldId}/${file}" data-lb="1" alt="">`;

function mediaItemHtml(item, index, reading) {
  if (!item || !okFile(item.file)) return "";
  if (reading)
    return `<figure class="mitem"><div class="mimg">${pictureHtml(item.file)}</div>${item.caption ? `<figcaption>${esc(item.caption)}</figcaption>` : ""}</figure>`;
  return `<figure class="mitem"><div class="mimg">${pictureHtml(item.file)}<div class="macts"><label class="mbtn" title="Add a picture after this one">${svg("plus")}<input type="file" class="mediain" data-at="${index + 1}" accept="${IMGTYPES}" multiple hidden></label><button class="mbtn" data-act="delitem" data-k="${index}" aria-label="Remove picture" title="Remove picture">${svg("trash")}</button></div></div><input class="mcap" data-k="${index}" placeholder="Add a caption..." value="${esc(item.caption || "")}" aria-label="Caption"></figure>`;
}

function mediaSectionHtml(section, index, { card, reading }) {
  const list = Array.isArray(section.items) ? section.items : [];
  const items = list.map((item, at) => mediaItemHtml(item, at, reading)).join("");
  const head = reading ? titleHtml(section) : sectionHeadHtml(section, index, card.sections.length);
  const add =
    reading || items
      ? ""
      : `<label class="add">${svg("plus")} Add picture<input type="file" class="mediain" accept="${IMGTYPES}" multiple hidden></label>`;
  return `<section class="sec msec" data-i="${index}">${head}<div class="mgrid">${items}${add}</div></section>`;
}

function textSectionHtml(section, index, { card, reading }) {
  if (reading)
    return `<section class="sec" data-i="${index}">${titleHtml(section)}<div class="read">${rendered(section.text, card.id)}</div></section>`;
  const head = sectionHeadHtml(section, index, card.sections.length);
  return `<section class="sec" data-i="${index}">${head}<div class="sb"><div class="tx" contenteditable="plaintext-only" role="textbox" aria-multiline="true" spellcheck="true" data-ph="Write here. Type [[ to link to another card." aria-label="Section text">${hl(section.text, card.id)}</div><ul class="ac" hidden></ul></div></section>`;
}

const sectionsHtml = (card, reading) =>
  card.sections
    .map((section, index) =>
      (section.kind === "media" ? mediaSectionHtml : textSectionHtml)(section, index, { card, reading }),
    )
    .join("");

const typeOptionsHtml = (card) =>
  [...new Set([...TYPES, ...state.cards.map((x) => x.type).filter(Boolean), card.type])]
    .filter((type) => type !== "folder")
    .map((type) => `<option ${type === card.type ? "selected" : ""}>${type}</option>`)
    .join("");

const headerHtml = (card) =>
  `<header><button class="icb" data-act="icon" title="Change icon" aria-label="Change icon">${iconFor(card)}</button><textarea class="ptitle" rows="1" aria-label="Title">${esc(card.title)}</textarea><select class="ptype" aria-label="Type">${typeOptionsHtml(card)}</select><button class="ic" data-act="close" aria-label="Close card">${svg("x")}</button></header>`;

function galleryHtml(card) {
  if (!card.images.length) return "";
  const figures = card.images
    .map((f) => `<figure>${pictureHtml(f)}<button class="x" data-act="delimg" data-f="${f}" aria-label="Remove image">${svg("x")}</button></figure>`)
    .join("");
  return `<div class="gallery">${figures}</div>`;
}

const topHtml = (c, reading) => `<div class="top"><div class="topl">
    <label class="pfl"><span>Aliases</span><input class="paliases" placeholder="Other names" value="${esc(c.aliases.join(", "))}" aria-label="Aliases"></label>
    ${folderSelectHtml(c)}
    ${dateFieldHtml(c)}
    ${galleryHtml(c)}
    <div class="refs"><label class="pfl"><span>Link</span><input class="refin" type="text" placeholder="Paste + Enter" aria-label="Add link"></label><div class="reflist">${refsHtml(c)}</div></div>
    <div class="bar"><button class="pri" data-act="mode">${reading ? "Edit" : "Read"}</button></div>
    </div>${coverHtml(c)}</div>`;

const addSectionsHtml = (reading) =>
  reading
    ? ""
    : `<button class="addsec" data-act="addsec">${svg("plus")} Add text section</button><button class="addsec" data-act="addmedia">${svg("plus")} Add media section</button>`;

// A card with something written opens for reading; an empty one opens ready to write.
function isReading(card) {
  const written = card.sections.some((x) => !x.kind && String(x.text || "").trim());
  state.modes[card.id] ??= written ? "read" : "edit";
  return state.modes[card.id] === "read";
}

function paneHtml(c) {
  const reading = isReading(c);
  return `<article class="pane island ${c.id === state.focusId ? "on" : ""}" data-pane="${c.id}">
  ${headerHtml(c)}
  <div class="pbody">
    ${topHtml(c, reading)}
    ${sectionsHtml(c, reading)}
    ${relationsHtml(c, reading)}
    ${addSectionsHtml(reading)}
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
  const shown = new Set([...ws.querySelectorAll(".pane")].map((p) => p.dataset.pane));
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
    p.classList.toggle("fresh", !shown.has(id));
    const n = sc[id];
    if (n) p.querySelector(".pbody").scrollTop = n;
  });
  renderMetas();
}
export const secIdx = (el) => +el.closest(".sec").dataset.i;
