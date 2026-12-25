// Pure rules (names, links, stats, cleaning) with no page access, so test.js can run them in Node.
const Core = (() => {
  const KINDS = {
    character: ["#fb7185", "Appearance,Personality,Background,Goals and relationships", "M12 4a4 4 0 1 0 0 8a4 4 0 0 0 0-8M5 21a7 6 0 0 1 14 0"],
    location: ["#2dd4bf", "Overview,Geography,Inhabitants,Points of interest,History", "M12 21s7-6 7-11a7 7 0 0 0-14 0c0 5 7 11 7 11M12 8a2 2 0 1 0 0 4a2 2 0 0 0 0-4"],
    faction: ["#a78bfa", "Purpose,Leadership,Members,Allies and rivals", "M5 21V4h13l-3 4.5L18 13H5"],
    item: ["#facc15", "Description,Properties,Origin", "M7 4h10l4 5-9 11L3 9z"],
    event: ["#f472b6", "Summary,Causes,Key figures,Consequences", "M4 6h16v14H4zM4 11h16M8 3v5M16 3v5"],
    species: ["#4ade80", "Biology,Habitat,Society,Abilities", "M12 13c-3 0-5 3-5 5s3 1 5 1s5 1 5-1s-2-5-5-5M7 8h.1M11 5h.1M15 6h.1M18 10h.1"],
    culture: ["#fb923c", "Beliefs,Customs,Language,Daily life", "M4 5h16v6a8 8 0 0 1-16 0zM9 10h.1M15 10h.1M9 14c2 2 4 2 6 0"],
    concept: ["#38bdf8", "Definition,How it works,Impact on the world", "M9 18h6M10 21h4M12 3a6 6 0 0 0-3 11v1h6v-1a6 6 0 0 0-3-11"],
    corporation: ["#f59e0b", "Overview,Leadership,Operations,Reputation", "M4 21V5l9-2v18M13 9l7 3v9M3 21h18M8 8h.1M8 12h.1M8 16h.1"],
    government: ["#818cf8", "Structure,Leaders,Laws and policies,Foreign relations", "M3 21h18M4 10h16L12 4zM6 10v8M10 10v8M14 10v8M18 10v8"],
    planet: ["#60a5fa", "Overview,Climate and terrain,Inhabitants,Notable places,History", "M12 6a6 6 0 1 0 0 12a6 6 0 0 0 0-12M5 15C0 18 8 14 14 11s8-6 3-4"],
    technology: ["#22d3ee", "Description,How it works,Uses,Limitations", "M7 7h10v10H7zM10 3v4M14 3v4M10 17v4M14 17v4M3 10h4M3 14h4M17 10h4M17 14h4"],
    note: ["#d6d3d1", "", "M5 4h14v11l-5 5H5zM14 20v-5h5"],
  };
  const uid = () => Math.random().toString(36).slice(2, 10) + Date.now().toString(36).slice(-4);
  const esc = (t) => String(t ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
  const str = (v, max = 20000) => (typeof v === "string" ? v.slice(0, max) : "");
  const list = (v) => (Array.isArray(v) ? v.filter((x) => x != null) : []);
  const safeId = (v) => (typeof v === "string" && /^[\w-]{1,60}$/.test(v) ? v : uid());
  const num = (v) => (Number.isFinite(v) ? v : 0);
  // A picture is a copied file name or an inline image; anything else is dropped.
  const pic = (v) => (typeof v === "string" && /^([a-f0-9]{16}\.(png|jpg|webp|gif)|data:image\/(png|jpeg|webp|gif);base64,[A-Za-z0-9+/=]+)$/.test(v) ? v : null);
  const color = (v) => (typeof v === "string" && /^#[0-9a-f]{6}$/i.test(v) ? v : null);
  const url = (v) => (typeof v === "string" && /^https?:\/\//i.test(v) ? v.slice(0, 500) : null);
  const names = (v) => [...new Map(list(v).filter((n) => typeof n === "string" && n.trim()).map((n) => [n.trim().toLowerCase(), n.trim()])).values()];
  const date = (v) => {
    const m = /^(-?\d{1,7})(?:-(\d{1,2})(?:-(\d{1,2}))?)?$/.exec(String(v ?? "").trim());
    if (!m || +m[2] > 12 || +m[3] > 31) return "";
    return [m[1], m[2], m[3]].filter(Boolean).join("-");
  };
  const dateKey = (d) => { const m = /^(-?\d+)(?:-(\d+))?(?:-(\d+))?/.exec(d); return +m[1] * 10000 + (+m[2] || 0) * 100 + (+m[3] || 0); };

  const section = (s) => (s.kind === "media"
    ? { id: safeId(s.id), kind: "media", title: str(s.title, 300), items: list(s.items).map((i) => ({ file: pic(i.file), caption: str(i.caption, 300) })).filter((i) => i.file) }
    : { id: safeId(s.id), title: str(s.title, 300), text: str(s.text, 1000000) });
  function card(c) {
    const type = c.type === "folder" || Object.hasOwn(KINDS, c.type) ? c.type : "note";
    const loose = list(c.images).map(pic).filter(Boolean);
    const sections = list(c.sections).map(section);
    if (loose.length && !sections.some((s) => s.kind)) sections.push({ id: "loose-pictures", kind: "media", title: "Pictures", items: loose.map((file) => ({ file, caption: "" })) });
    return {
      id: safeId(c.id), type, title: str(c.title, 300) || "Untitled", aliases: names([...list(c.aliases), ...list(c.tags)]),
      folder: typeof c.folder === "string" ? c.folder : null, cover: pic(c.cover), color: color(c.iconColor || c.color), icon: Object.hasOwn(KINDS, c.icon) ? c.icon : null,
      date: date(c.date && typeof c.date === "object" ? [c.date.year, c.date.month, c.date.day].filter((x) => x != null).join("-") : c.date),
      sections, refs: list(c.refs).map((r) => url(r.url ?? r)).filter(Boolean),
      ...(Number.isInteger(c.position) && { position: c.position }),
      relations: list(c.relations).map((r) => ({ to: str(r.to, 60), label: str(r.label, 80) })),
      updatedAt: str(c.updatedAt, 40), createdAt: str(c.createdAt, 40),
    };
  }
  const spot = (n) => ({ id: safeId(n.id), x: num(n.x), y: num(n.y), cardId: typeof n.cardId === "string" ? n.cardId : null, text: str(n.text, 1000) });
  function world(w) {
    const b = w.boards || {};
    return {
      id: safeId(w.id), name: str(w.name, 80) || "Untitled world", updatedAt: str(w.updatedAt, 40),
      cards: list(w.cards).map(card),
      docs: list(w.docs).map((d) => ({ id: safeId(d.id), title: str(d.title, 120) || "Untitled document", html: str(d.html, 20000000), updatedAt: str(d.updatedAt, 40) })),
      maps: list(w.maps || b.maps).map((m) => ({ id: safeId(m.id), name: str(m.name, 100), image: pic(m.image), pins: list(m.pins).map(spot) })).filter((m) => m.image),
      canvases: list(w.canvases || b.canvases).map((c) => ({ id: safeId(c.id), name: str(c.name, 100) || "Canvas", nodes: list(c.nodes).map(spot), edges: list(c.edges).map((e) => ({ a: str(e.a || e.from, 60), b: str(e.b || e.to, 60) })) })),
      tabs: list(w.tabs).map((t) => ({ id: safeId(t.id), name: str(t.name, 40), cards: list(t.cards).filter((x) => typeof x === "string").slice(0, 4), view: typeof t.view === "string" ? t.view : null, doc: typeof t.doc === "string" ? t.doc : null, ...(t.layout && { layout: boxes(t.layout) }) })),
      trash: list(w.trash).map(card), assets: list(w.assets).map(pic).filter(Boolean),
    };
  }

  /** Where each open card sits; anything that is not five numbers is dropped. */
  const boxes = (layout) => Object.fromEntries(Object.entries(layout)
    .filter(([, b]) => ["x", "y", "w", "h", "z"].every((k) => Number.isFinite(b?.[k])))
    .map(([key, { x, y, w, h, z }]) => [key, { x, y, w, h, z }]));

  const items = (w) => w.cards.filter((c) => c.type !== "folder");
  const textOf = (c) => c.sections.filter((s) => !s.kind).map((s) => s.text).join("\n");
  function nameMap(cards) {
    const map = new Map();
    for (const c of cards) for (const n of [c.title, ...c.aliases]) if (n && !map.has(n.toLowerCase())) map.set(n.toLowerCase(), c);
    return map;
  }
  // Splits text into plain runs and mentions of [[anything]], a title or an alias.
  function mentions(text, cards) {
    const map = nameMap(cards);
    const known = [...map.keys()].sort((a, b) => b.length - a.length).map((n) => n.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")).join("|");
    const pattern = new RegExp(`\\[\\[([^\\[\\]]+)\\]\\]${known ? `|(?<![\\p{L}\\p{N}])(${known})(?![\\p{L}\\p{N}])` : ""}`, "giu");
    const out = [];
    let last = 0;
    for (const m of text.matchAll(pattern)) {
      const label = m[1] || m[2];
      out.push({ text: text.slice(last, m.index) }, { text: label, card: map.get(label.toLowerCase()) || null, mention: true });
      last = m.index + m[0].length;
    }
    out.push({ text: text.slice(last) });
    return out;
  }
  function connections(w) {
    const cards = items(w), known = new Set(cards.map((c) => c.id)), pairs = new Map();
    const add = (a, b, label) => {
      if (a === b || !known.has(b)) return;
      const key = [a, b].sort().join("|");
      pairs.set(key, { a, b, key, label: label || pairs.get(key)?.label || "" });
    };
    for (const c of cards) {
      for (const m of mentions(textOf(c), cards)) if (m.card) add(c.id, m.card.id, "");
      for (const r of c.relations) add(c.id, r.to, r.label);
    }
    return [...pairs.values()];
  }
  const words = (t) => (String(t).replace(/<[^>]+>/g, " ").replace(/&nbsp;/g, " ").match(/[\p{L}\p{N}'’-]+/gu) || []).length;
  const cardWords = (c) => words(textOf(c));
  function stats(w) {
    const cards = items(w), links = connections(w);
    const degree = new Map(cards.map((c) => [c.id, 0]));
    for (const l of links) { degree.set(l.a, degree.get(l.a) + 1); degree.set(l.b, degree.get(l.b) + 1); }
    const sections = cards.flatMap((c) => c.sections.filter((s) => !s.kind));
    const missing = new Map();
    for (const c of cards) for (const m of mentions(textOf(c), cards)) if (m.mention && !m.card) missing.set(m.text.toLowerCase(), m.text);
    const by = {};
    for (const c of cards) by[c.type] = (by[c.type] || 0) + 1;
    const pictures = new Set([...cards.flatMap((c) => [c.cover, ...c.sections.flatMap((s) => (s.items || []).map((i) => i.file))]), ...w.maps.map((m) => m.image), ...w.assets].filter(Boolean));
    return {
      cards: cards.length, connections: links.length, docs: w.docs.length,
      words: cards.reduce((n, c) => n + cardWords(c), 0) + w.docs.reduce((n, d) => n + words(d.html), 0),
      pictures: pictures.size, aliases: cards.reduce((n, c) => n + c.aliases.length, 0),
      folders: w.cards.length - cards.length, dated: cards.filter((c) => c.date).length,
      pins: w.maps.reduce((n, m) => n + m.pins.length, 0),
      filled: sections.filter((s) => s.text.trim()).length, sections: sections.length,
      average: cards.length ? (links.length * 2) / cards.length : 0,
      orphans: cards.filter((c) => !degree.get(c.id)), missing: [...missing.values()],
      top: [...cards].sort((a, b) => degree.get(b.id) - degree.get(a.id)).slice(0, 5).map((c) => [c, degree.get(c.id)]),
      longest: [...cards].sort((a, b) => cardWords(b) - cardWords(a))[0], by, degree, links,
    };
  }
  return { KINDS, uid, esc, pic, url, color, date, dateKey, card, world, items, textOf, mentions, connections, words, stats };
})();
if (typeof module !== "undefined") module.exports = Core;
