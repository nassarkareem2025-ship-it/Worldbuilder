// Finding cards and documents by anything written in them. Pure.
import { isFolder } from "./model.js";
import { norm } from "./util.js";

const HTML_TAG = /<[^>]+>/g;
const RANK = { name: 0, body: 1 };

const namesOf = (card) => [card.title, ...(card.aliases || [])];
const sectionText = (section) =>
  [section.title, section.text, ...(section.items || []).map((item) => item?.caption)].join(" ");
const bodyOfCard = (card) => (card.sections || []).map(sectionText).join(" ");
const has = (text, query) => String(text || "").toLowerCase().includes(query);

function rankOf(names, body, query) {
  if (names.some((name) => has(name, query))) return RANK.name;
  return has(body, query) ? RANK.body : null;
}

/** True when the query appears in the card's names or text. */
export const cardMatches = (card, query) => rankOf(namesOf(card), bodyOfCard(card), norm(query)) !== null;

/** Cards and documents matching the query, name matches first. An empty query lists everything. */
export function searchAll(cards, docs, query) {
  const wanted = norm(query);
  const found = [
    ...cards.filter((c) => !isFolder(c)).map((c) => ({ kind: "card", id: c.id, title: c.title, detail: c.type, rank: rankOf(namesOf(c), bodyOfCard(c), wanted) })),
    ...docs.map((d) => ({ kind: "doc", id: d.id, title: d.title, detail: "document", rank: rankOf([d.title], String(d.html || "").replace(HTML_TAG, " "), wanted) })),
  ];
  return found.filter((r) => r.rank !== null).sort((a, b) => a.rank - b.rank || a.title.localeCompare(b.title));
}
