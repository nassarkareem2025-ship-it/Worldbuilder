import { WORLDS_PAGE } from "./model.js";

// The id of the world this page is editing, taken from the URL (?w=<12 hex characters>).
// A missing or malformed id sends the visitor back to the world list.
export const worldId = new URLSearchParams(location.search).get("w");

if (!/^[a-f0-9]{12}$/.test(worldId || "")) location.replace(WORLDS_PAGE);
