import { state } from "./state.js";
import { allText, isFolder } from "./model.js";
import { esc, norm } from "./util.js";

const RE = /\[\[([^\[\]]+?)\]\]/g;
const mentions = (t) => [...new Set([...t.matchAll(RE)].map((m) => m[1].trim()))];
/** Ids of the cards named in the text: typed as [[Title]], or underlined automatically. */
function resolve(content, cards, self) {
  const by = new Map(cards.filter((c) => c.type !== "folder").map((c) => [norm(c.title), c.id]));
  const links = new Set(),
    unresolved = [];
  for (const t of mentions(content)) {
    const id = by.get(norm(t));
    if (!id) unresolved.push(t);
    else if (id !== self) links.add(id);
  }
  const { map, auto } = linkIdx(cards, self, (name) => name);
  const plainText = content.replace(RE, " ");
  if (auto) for (const [name] of plainText.matchAll(auto)) links.add(map.get(name.toLowerCase()));
  return { links: [...links], unresolved };
}
export function recompute(cards) {
  const changed = [];
  for (const c of cards) {
    const r = resolve(allText(c), cards, c.id);
    if (
      JSON.stringify(r.links) !== JSON.stringify(c.links) ||
      JSON.stringify(r.unresolved) !== JSON.stringify(c.unresolved)
    ) {
      c.links = r.links;
      c.unresolved = r.unresolved;
      changed.push(c);
    }
  }
  return changed;
}
export const renameIn = (t, o, n) =>
  t.replace(RE, (f, i) => (norm(i) === norm(o) ? "[[" + n + "]]" : f));
const linkIdx = (cards, self, encode) => {
  const map = new Map();
  for (const c of cards) {
    if (isFolder(c) || c.id === self) continue;
    for (const n of [c.title, ...(Array.isArray(c.aliases) ? c.aliases : [])]) {
      const k = encode(String(n || "").trim()).toLowerCase();
      if (k.length > 1 && !map.has(k)) map.set(k, c.id);
    }
  }
  const keys = [...map.keys()]
    .sort((a, b) => b.length - a.length)
    .map((k) => k.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"));
  const auto = keys.length
    ? new RegExp("(?<![\\p{L}\\p{N}_])(" + keys.join("|") + ")(?![\\p{L}\\p{N}_])", "giu")
    : null;
  return { map, auto };
};
export const rendered = (t, self) => {
  t = String(t ?? "");
  const { map, auto } = linkIdx(state.cards, self, esc);
  const plain = (x) => {
    x = esc(x);
    return auto
      ? x.replace(auto, (w) => `<a class="ml" data-id="${map.get(w.toLowerCase())}">${w}</a>`)
      : x;
  };
  let out = "",
    last = 0,
    m;
  RE.lastIndex = 0;
  while ((m = RE.exec(t))) {
    out += plain(t.slice(last, m.index));
    const n = m[1],
      h = state.cards.find((x) => !isFolder(x) && norm(x.title) === norm(n));
    out += h
      ? `<a class="ml" data-id="${h.id}">${esc(n)}</a>`
      : `<a class="ml un" data-new="${esc(n)}">${esc(n)}</a>`;
    last = m.index + m[0].length;
  }
  out += plain(t.slice(last));
  return out || "<em>Empty.</em>";
};
export const hl = (t, self) => {
  t = String(t ?? "");
  const { map, auto } = linkIdx(state.cards, self, esc);
  const plain = (x) => {
    x = esc(x);
    return auto ? x.replace(auto, (w) => `<span class="lk" spellcheck="false">${w}</span>`) : x;
  };
  let out = "",
    last = 0,
    m;
  RE.lastIndex = 0;
  while ((m = RE.exec(t))) {
    out += plain(t.slice(last, m.index));
    const h = state.cards.find((x) => !isFolder(x) && norm(x.title) === norm(m[1]));
    out += `<span class="lk${h ? "" : " un"}" spellcheck="false">${esc(m[0])}</span>`;
    last = m.index + m[0].length;
  }
  return out + plain(t.slice(last)) + (t.endsWith("\n") ? '<br class="fill">' : "");
};
