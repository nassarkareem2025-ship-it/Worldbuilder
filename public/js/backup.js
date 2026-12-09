import { S, curSpace, state } from "./state.js";
import { isFolder, normalize } from "./model.js";
import { $ } from "./dom.js";
import { recompute } from "./links.js";
import { dbClear, dbPut } from "./storage.js";
import { reload } from "./cards.js";
import { toast, twice } from "./ui.js";
import { saveSpaces } from "./tabs.js";
import { renderAll } from "./views.js";

async function doImport(replace) {
  try {
    const data = JSON.parse($("bk").value);
    if (!data || !Array.isArray(data.cards)) throw new Error("That doesn’t look like a backup.");
    const incoming = data.cards.map((c) => normalize(c));
    for (const c of incoming)
      if (!c.id || !c.title || typeof c.type !== "string" || !c.type)
        throw new Error("A card in the backup is missing an id, title, or valid type.");
    if (replace) await dbClear();
    const map = new Map((replace ? [] : state.cards).map((c) => [c.id, c]));
    incoming.forEach((c) => map.set(c.id, c));
    const all = [...map.values()];
    recompute(all);
    await dbPut(all);
    await reload();
    {
      const c0 = state.cards.find((c) => !isFolder(c));
      S.open = c0 ? [c0.id] : [];
    }
    curSpace().layout = {};
    state.focusId = S.open[0] ?? null;
    saveSpaces();
    renderAll();
    $("dlg").close();
    toast(`Imported ${incoming.length} cards.`);
  } catch (err) {
    toast(err.message);
  }
}

export function bindBackup() {
  $("backup").onclick = () => {
    $("bk").value = JSON.stringify(
      { version: 1, exportedAt: new Date().toISOString(), cards: state.cards },
      null,
      2,
    );
    $("dlg").showModal();
    $("bk").select();
  };
  $("bClose").onclick = () => $("dlg").close();
  $("bMerge").onclick = () => doImport(false);
  twice($("bRep"), "Click again to replace everything", () => doImport(true));
}
