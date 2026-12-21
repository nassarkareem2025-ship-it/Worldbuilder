// Every line between two cards: names mentioned in text, plus labelled relationships. Pure.
import { compareDates } from "./card-fields.js";

/** One entry per ordered pair of cards; a relationship adds its label to the pair. */
export function connectionsOf(cards) {
  const known = new Set(cards.map((c) => c.id));
  const byPair = new Map();
  const add = (source, target, label) => {
    if (source === target || !known.has(target)) return;
    const key = source + ">" + target;
    byPair.set(key, { source, target, label: label || byPair.get(key)?.label || "" });
  };
  for (const card of cards) {
    (card.links || []).forEach((target) => add(card.id, target, ""));
    (card.relations || []).forEach((r) => add(card.id, r.to, r.label));
  }
  return [...byPair.values()];
}

/** Cards that have a date, earliest first. */
export const timelineOf = (cards) =>
  cards.filter((c) => c.date).sort((a, b) => compareDates(a.date, b.date) || a.title.localeCompare(b.title));
