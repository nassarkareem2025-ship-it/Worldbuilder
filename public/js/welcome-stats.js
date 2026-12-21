// The numbers and recent items shown on an empty tab. Pure, so it can be unit tested.
import { okFile } from "./model.js";
import { connectionsOf } from "./connections.js";

const WORD = /[\p{L}\p{N}'’-]+/gu;
const HTML_TAG = /<[^>]+>/g;
const CARD_MENTION = /\[\[([^\[\]]+)\]\]/g;
const RECENT_LIMIT = 6;
const EXCERPT_LENGTH = 200;

const countWords = (text) => (String(text || "").match(WORD) || []).length;
const textOfHtml = (html) => String(html || "").replace(HTML_TAG, " ");
const textSections = (card) => card.sections.filter((section) => !section.kind);
const sum = (items, valueOf) => items.reduce((total, item) => total + valueOf(item), 0);

/** Totals for the words, cards and connections of a world. */
export function worldStats(cards, docs) {
  const cardWords = sum(cards, (card) => sum(textSections(card), (s) => countWords(s.text)));
  const docWords = sum(docs, (doc) => countWords(textOfHtml(doc.html)));
  return {
    words: cardWords + docWords,
    cards: cards.length,
    connections: connectionsOf(cards).length,
  };
}

const toItem = (kind, source) => ({
  kind,
  id: source.id,
  title: source.title,
  updatedAt: source.updatedAt || "",
  source,
});

/** The cards and documents changed most recently, newest first. */
export function recentItems(cards, docs) {
  return [...cards.map((c) => toItem("card", c)), ...docs.map((d) => toItem("doc", d))]
    .sort((a, b) => String(b.updatedAt).localeCompare(String(a.updatedAt)))
    .slice(0, RECENT_LIMIT);
}

/** The card's cover, or failing that its first uploaded picture. */
export const pictureOf = (card) =>
  okFile(card.cover) ? card.cover : (card.images || []).find(okFile) || null;

function cardExcerpt(card) {
  const filled = textSections(card).find((s) => String(s.text || "").trim());
  return (filled ? filled.text : "").replace(CARD_MENTION, "$1").trim();
}

const docExcerpt = (doc) => textOfHtml(doc.html).replace(/\s+/g, " ").trim();

/** The opening words of a recent item. */
export const excerptOf = ({ kind, source }) =>
  (kind === "card" ? cardExcerpt(source) : docExcerpt(source)).slice(0, EXCERPT_LENGTH);
