import { byId } from "./state.js";
import { esc, uid } from "./util.js";
import { toast } from "./ui.js";
import { save } from "./cards.js";
import { renderWorkspace } from "./pane-view.js";

export function parseUrl(s) {
  s = (s || "").trim();
  if (!s || /\s/.test(s)) return null;
  for (const [c, needDot] of [
    [s, false],
    ["https://" + s, true],
  ]) {
    try {
      const u = new URL(c);
      if ((u.protocol !== "http:" && u.protocol !== "https:") || u.username || u.password) continue;
      if (needDot && !u.hostname.includes(".")) continue;
      return u.href;
    } catch (e) {}
  }
  return null;
}
export async function addRef(id, raw) {
  const u = parseUrl(raw);
  if (!u) {
    toast("Paste a full web link, such as https://example.com");
    return false;
  }
  const c = byId(id);
  if (c.refs.some((r) => r.url === u)) {
    toast("That link is already on this card.");
    return false;
  }
  await save(id, { refs: [...c.refs, { id: uid(), url: u }] });
  renderWorkspace();
  return true;
}
export const removeRef = async (id, rid) => {
  await save(id, { refs: byId(id).refs.filter((r) => r.id !== rid) });
  renderWorkspace();
};
const isImg = (u) => /\.(png|jpe?g|gif|webp|avif)(\?.*)?$/i.test(u);
function refLabel(u) {
  try {
    const x = new URL(u);
    const t = x.hostname.replace(/^www\./, "") + (x.pathname !== "/" ? x.pathname : "");
    return t.length > 42 ? t.slice(0, 41) + "…" : t;
  } catch (e) {
    return u;
  }
}
export const refsHtml = (c) =>
  c.refs
    .map((r) =>
      isImg(r.url)
        ? `<figure class="rimg"><img src="${esc(r.url)}" data-lb="1" alt="" loading="lazy" referrerpolicy="no-referrer"><button class="x" data-act="delref" data-r="${r.id}" aria-label="Remove link">${svg("x")}</button></figure>`
        : `<span class="chip"><a href="${esc(r.url)}" target="_blank" rel="noopener noreferrer">${esc(refLabel(r.url))}</a><button class="ic" data-act="delref" data-r="${r.id}" aria-label="Remove link">${svg("x")}</button></span>`,
    )
    .join("");
