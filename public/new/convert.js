// Translates between the saved world files and what the new screens work with. Pure.
// The rule that protects the data: whatever was not edited is written back exactly as it was read.
const Convert = (() => {
  const core = typeof Core !== "undefined" ? Core : require("./core.js");
  const TRASH_LIMIT = 100;
  const LABEL_LIMIT = 60;
  const CANVAS_LIMIT = 20000;
  const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);
  const byId = (list) => new Map((list || []).map((item) => [item.id, item]));
  const clamp = (value, max) => Math.min(max, Math.max(0, value));

  /** Copies onto `raw` only the fields that differ between `before` and `after`. */
  function merge(raw, before, after, writers = {}) {
    if (raw && before && same(before, after)) return raw;
    const out = { ...raw };
    for (const key of Object.keys(after)) {
      if (raw && before && same(before[key], after[key])) continue;
      if (writers[key]) writers[key](out, after[key], { raw, before });
      else out[key] = after[key];
    }
    return out;
  }

  /** Merges two lists item by item, matched on id. */
  function mergeList({ raw, before, after }, writers) {
    const raws = byId(raw), befores = byId(before);
    return after.map((item) => merge(raws.get(item.id), befores.get(item.id), item, writers));
  }

  const dateOf = (text) => {
    const [, year, month, day] = /^(-?\d+)(?:-(\d+))?(?:-(\d+))?$/.exec(text);
    return { year: Number(year), ...(Number(month) && { month: Number(month) }), ...(Number(month) && Number(day) && { day: Number(day) }) };
  };

  const sectionWriters = {
    items: (out, items, { raw }) => {
      out.items = items.map((item) => ({ ...(raw?.items || []).find((old) => old?.file === item.file), ...item }));
    },
  };

  const cardWriters = {
    color: (out, value) => { out.iconColor = value; },
    position: (out, value) => { if (value !== undefined) out.position = value; },
    date: (out, value) => { if (value) out.date = dateOf(value); else delete out.date; },
    refs: (out, urls, { raw }) => {
      out.refs = urls.map((url) => (raw?.refs || []).find((ref) => ref.url === url) || { id: core.uid(), url });
    },
    relations: (out, list) => { out.relations = list.map((r) => ({ to: r.to, label: r.label.slice(0, LABEL_LIMIT) })); },
    sections: (out, sections, { raw, before }) => {
      out.sections = mergeList({ raw: raw?.sections, before: before?.sections, after: sections }, sectionWriters);
    },
  };

  function cardOut(card, base) {
    const raw = base.cards.get(card.id);
    if (!raw) return merge({ images: [], links: [], unresolved: [] }, undefined, card, cardWriters);
    return merge(raw, base.views.get(card.id), card, cardWriters);
  }

  function pinOut({ id, cardId, x, y }) {
    return { id, cardId, x, y };
  }

  function nodeOut({ id, x, y, cardId, text }) {
    const place = { id, x: clamp(x, CANVAS_LIMIT), y: clamp(y, CANVAS_LIMIT) };
    return cardId ? { ...place, cardId } : { ...place, text: text.slice(0, 2000) };
  }

  /** Spots (pins and canvas boxes) that were not moved or edited keep their saved form. */
  function spotsOut({ raw, before, after }, build) {
    const raws = byId(raw), befores = byId(before);
    return after.map((spot) => (raws.has(spot.id) && same(befores.get(spot.id), spot) ? raws.get(spot.id) : { ...raws.get(spot.id), ...build(spot) }));
  }

  const mapWriters = {
    pins: (out, pins, { raw, before }) => { out.pins = spotsOut({ raw: raw?.pins, before: before?.pins, after: pins }, pinOut); },
  };

  const canvasWriters = {
    nodes: (out, nodes, { raw, before }) => { out.nodes = spotsOut({ raw: raw?.nodes, before: before?.nodes, after: nodes }, nodeOut); },
    edges: (out, edges) => { out.edges = edges.map((edge) => ({ from: edge.a, to: edge.b })); },
  };

  const trashOut = (trash, base, now) =>
    trash.slice(0, TRASH_LIMIT).map((card) => ({ deletedAt: now, ...base.trash.get(card.id), card: cardOut(card, base) }));

  const copyOf = (value) => JSON.parse(JSON.stringify(value));
  const added = (older, items) => new Map([...(older || []), ...byId(items)]);

  /**
   * Remembers what is saved now. Entries are kept after a card goes, so undo brings back every field.
   * @param {object} view The screens' world
   * @param {{cards: object[], docs: object[], boards: {maps: object[], canvases: object[], trash: object[]}}} saved The same world as stored
   */
  function rebase(view, saved, older = {}) {
    const copy = copyOf(view);
    const { maps, canvases, trash } = saved.boards;
    return {
      cards: added(older.cards, [...saved.cards, ...trash.map((entry) => entry.card)]),
      views: added(older.views, [...copy.cards, ...copy.trash]),
      trash: new Map([...(older.trash || []), ...trash.map((entry) => [entry.card.id, entry])]),
      docs: saved.docs, maps, canvases, copy,
    };
  }

  /**
   * Reads saved data into the screens' shape.
   * @param {{id: string, name: string, updatedAt: string, cards: object[], docs: object[], boards: ?object, tabs: object[], assets: string[]}} saved
   */
  function open(saved) {
    const boards = { maps: [], canvases: [], trash: [], ...saved.boards };
    const trashed = boards.trash.map((entry) => entry.card);
    const view = core.world({ ...saved, maps: boards.maps, canvases: boards.canvases, trash: trashed });
    return { view, base: rebase(view, { cards: saved.cards, docs: saved.docs, boards }) };
  }

  /** The three saved parts, built from the screens' world. */
  function close(view, base, now = new Date().toISOString()) {
    return {
      cards: view.cards.map((card) => cardOut(card, base)),
      docs: mergeList({ raw: base.docs, before: base.copy.docs, after: view.docs }),
      boards: {
        maps: mergeList({ raw: base.maps, before: base.copy.maps, after: view.maps }, mapWriters),
        canvases: mergeList({ raw: base.canvases, before: base.copy.canvases, after: view.canvases }, canvasWriters),
        trash: trashOut(view.trash, base, now),
      },
    };
  }

  return { open, close, rebase };
})();
if (typeof module !== "undefined") module.exports = Convert;
