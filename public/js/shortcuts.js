// Keyboard shortcuts that work anywhere in the editor.
import { pick } from "./palette.js";
import { openCard } from "./views.js";
import { openDoc } from "./documents.js";

const OPEN = { card: openCard, doc: openDoc };

async function quickOpen() {
  const result = await pick();
  if (result) OPEN[result.kind](result.id);
}

/** Wires up Ctrl+K (or Cmd+K). */
export function bindShortcuts() {
  document.addEventListener("keydown", (event) => {
    if (!(event.ctrlKey || event.metaKey) || event.key.toLowerCase() !== "k") return;
    event.preventDefault();
    quickOpen();
  });
}
