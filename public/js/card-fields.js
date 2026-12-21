// The optional date and relationships of a card: cleaning, parsing and formatting. Pure.
const MAX_LABEL = 60;
const DATE_TEXT = /^\s*(-?\d{1,9})(?:\s*-\s*(\d{1,2})(?:\s*-\s*(\d{1,3}))?)?\s*$/;

const isPositive = (value) => Number.isInteger(value) && value > 0;

/** A safe copy of a stored date, or undefined if it isn't one. */
export function cleanDate(date) {
  if (!date || !Number.isInteger(date.year)) return undefined;
  const clean = { year: date.year };
  if (isPositive(date.month)) clean.month = date.month;
  if (clean.month && isPositive(date.day)) clean.day = date.day;
  return clean;
}

/** Reads "1203", "-300", "1203-4" or "1203-4-12". Returns undefined for anything else. */
export function parseDate(text) {
  const [, year, month, day] = DATE_TEXT.exec(String(text)) || [];
  return year === undefined ? undefined : cleanDate({ year: Number(year), month: Number(month), day: Number(day) });
}

/** The same form parseDate reads. */
export const formatDate = (date) => (date ? [date.year, date.month, date.day].filter((part) => part !== undefined).join("-") : "");

/** Orders dates from earliest to latest. */
export const compareDates = (a, b) =>
  a.year - b.year || (a.month || 0) - (b.month || 0) || (a.day || 0) - (b.day || 0);

/** A safe copy of a stored list of relationships. */
export const cleanRelations = (list) =>
  (Array.isArray(list) ? list : [])
    .filter((r) => r && typeof r.to === "string" && r.to)
    .map((r) => ({ to: r.to, label: String(r.label || "").slice(0, MAX_LABEL) }));
