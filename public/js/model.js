import { norm, uid } from "./util.js";
import { cleanDate, cleanRelations } from "./card-fields.js";

/** The page that lists all worlds. */
export const WORLDS_PAGE = "/worlds.html";

export const TYPES = [
  "character",
  "location",
  "faction",
  "item",
  "event",
  "species",
  "culture",
  "concept",
  "corporation",
  "government",
  "planet",
  "technology",
  "note",
];
export const KINDS = [
  [
    "character",
    "Character",
    "Someone who lives, schemes, or wanders through your world.",
    ["Appearance", "Personality", "Background", "Goals and relationships"],
  ],
  [
    "location",
    "Location",
    "A city, wilderness, building, or whole realm.",
    ["Overview", "Geography", "Inhabitants", "Points of interest", "History"],
  ],
  [
    "faction",
    "Faction",
    "A guild, kingdom, order, or movement.",
    ["Purpose", "Leadership", "Members", "Allies and rivals"],
  ],
  [
    "item",
    "Item",
    "An artifact, weapon, tool, or treasure.",
    ["Description", "Properties", "Origin"],
  ],
  [
    "event",
    "Event",
    "A battle, festival, disaster, or turning point.",
    ["Summary", "Causes", "Key figures", "Consequences"],
  ],
  [
    "species",
    "Species",
    "A people, creature, or form of life.",
    ["Biology", "Habitat", "Society", "Abilities"],
  ],
  [
    "culture",
    "Culture",
    "Traditions, beliefs, and ways of living.",
    ["Beliefs", "Customs", "Language", "Daily life"],
  ],
  [
    "concept",
    "Concept",
    "Magic, a law, a technology, or an idea.",
    ["Definition", "How it works", "Impact on the world"],
  ],
  [
    "corporation",
    "Corporation",
    "A company, guild, or business that trades or schemes.",
    ["Overview", "Leadership", "Operations", "Reputation"],
  ],
  [
    "government",
    "Government",
    "A state, council, or system of rule.",
    ["Structure", "Leaders", "Laws and policies", "Foreign relations"],
  ],
  [
    "planet",
    "Planet",
    "A world, moon, or other celestial body.",
    ["Overview", "Climate and terrain", "Inhabitants", "Notable places", "History"],
  ],
  [
    "technology",
    "Technology",
    "A device, system, or advance in science or engineering.",
    ["Description", "How it works", "Uses", "Limitations"],
  ],
  ["note", "Blank note", "An open page for anything else.", [""]],
];
const COLORS = [
  "#e07a5f",
  "#3d9970",
  "#7b6fd0",
  "#d9a441",
  "#c4527a",
  "#3a8fb7",
  "#8c6d46",
  "#6b8f3a",
  "#c0703a",
  "#5b7fa6",
  "#3aa6a0",
  "#8f6bd1",
  "#8a9a97",
];
export const color = (t) => (t === "folder" ? "#d9a441" : COLORS[Math.max(0, TYPES.indexOf(t))]);
export const isFolder = (c) => !!c && c.type === "folder";
/** True for a file name the server could have given an uploaded picture. */
export const okFile = (f) => typeof f === "string" && /^[a-f0-9]{16}\.(png|jpg|webp|gif)$/.test(f);
export const allText = (c) => c.sections.map((s) => s.text).join("\n");
/** Trims the names and drops non-text, blank and repeated ones (ignoring case). */
export function uniqueNames(names) {
  const byKey = new Map();
  for (const name of names) {
    if (typeof name !== "string" || !name.trim()) continue;
    if (!byKey.has(norm(name))) byKey.set(norm(name), name.trim());
  }
  return [...byKey.values()];
}
const listOf = (value) => (Array.isArray(value) ? value : []);
export function normalize(c) {
  const n = { images: [], links: [], unresolved: [], ...c };
  // Older cards stored these names as tags.
  n.aliases = uniqueNames([...listOf(n.aliases), ...listOf(n.tags)]);
  delete n.tags;
  if (!Number.isInteger(n.position) || n.position < 0) delete n.position;
  if (!Array.isArray(n.sections)) n.sections = [{ id: uid(), title: "", text: n.content || "" }];
  n.refs = (Array.isArray(n.refs) ? n.refs : [])
    .filter((r) => r && typeof r.url === "string" && /^https?:\/\//i.test(r.url))
    .map((r) => ({ id: r.id || uid(), url: r.url }));
  n.sections = n.sections.map((x) => {
    x = x || {};
    return { ...x, id: x.id || uid(), title: String(x.title ?? ""), text: String(x.text ?? "") };
  });
  n.date = cleanDate(n.date);
  n.relations = cleanRelations(n.relations);
  delete n.content;
  delete n.image;
  return n;
}
export const MAX = 4;
