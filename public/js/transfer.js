import { S, curSpace, state } from "./state.js";
import { isFolder, normalize } from "./model.js";
import { $ } from "./dom.js";
import { recompute } from "./links.js";
import { dbClear, dbPut } from "./storage.js";
import { reload } from "./cards.js";
import { toast, twice } from "./ui.js";
import { saveSpaces } from "./tabs.js";
import { okFile, uploadFile } from "./media.js";
import { renderAll, setView } from "./views.js";
import { clean } from "./sanitize.js";
import { saveDocs } from "./documents.js";
import { toDataUrl } from "./util.js";
import { listAssets, renderAssets } from "./assets.js";
import { worldId } from "./world.js";
import { normalizeBoards } from "./boards-model.js";
import { saveBoards } from "./boards.js";

export const IMGRE = /[a-f0-9]{16}\.(?:png|jpg|webp|gif)/g;
async function exportWorld() {
  toast("Preparing export…");
  try {
    const { list } = await listAssets();
    const files = new Set(list.map((i) => i.file));
    (JSON.stringify([state.cards, state.boards]).match(IMGRE) || []).forEach((f) => files.add(f));
    const images = {};
    for (const f of files) {
      try {
        const r = await fetch(`/images/${worldId}/${f}`);
        if (r.ok) images[f] = await toDataUrl(await r.blob());
      } catch (e) {}
    }
    const out = {
      app: "worldbuilder",
      version: 2,
      exportedAt: new Date().toISOString(),
      name: $("wname").textContent,
      cards: state.cards,
      docs: state.docs,
      boards: state.boards,
      images,
    };
    const blob = new Blob([JSON.stringify(out)], { type: "application/json" });
    const name =
      ($("wname").textContent || "world")
        .replace(/[^\p{L}\p{N} _-]/gu, "")
        .trim()
        .replace(/\s+/g, "-") || "world";
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = `${name}-export.json`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(a.href), 4000);
    toast(
      `Exported ${state.cards.length} cards, ${state.docs.length} documents and ${Object.keys(images).length} pictures.`,
    );
  } catch (err) {
    toast("Export failed: " + err.message);
  }
}
const mergeById = (kept, incoming) => [...new Map([...kept, ...incoming].map((item) => [item.id, item])).values()];

async function importBoards(raw, replace) {
  const incoming = normalizeBoards(raw);
  state.boards = {
    maps: mergeById(replace ? [] : state.boards.maps, incoming.maps),
    canvases: mergeById(replace ? [] : state.boards.canvases, incoming.canvases),
    trash: state.boards.trash,
  };
  await saveBoards();
}

let pendingImport = null;
async function runImport(replace) {
  const data = pendingImport;
  if (!data) return;
  $("impDlg").close();
  toast("Importing…");
  try {
    const remap = {};
    for (const [old, uri] of Object.entries(data.images || {})) {
      if (!okFile(old) || typeof uri !== "string" || !uri.startsWith("data:image/")) continue;
      try {
        const ex = await fetch(`/images/${worldId}/${old}`);
        if (ex.ok) {
          remap[old] = old;
          continue;
        }
        const blob = await (await fetch(uri)).blob();
        const nf = await uploadFile(new File([blob], "i", { type: blob.type }));
        if (nf) remap[old] = nf;
      } catch (e) {}
    }
    const fix = (o) => JSON.parse(JSON.stringify(o).replace(IMGRE, (m) => remap[m] ?? m));
    const incoming = data.cards.map((c) => normalize(fix(c)));
    for (const c of incoming)
      if (!c.id || !c.title || typeof c.type !== "string" || !c.type)
        throw new Error("A card in the file is missing an id, title or type.");
    if (replace) await dbClear();
    const map = new Map((replace ? [] : state.cards).map((c) => [c.id, c]));
    incoming.forEach((c) => map.set(c.id, c));
    const all = [...map.values()];
    recompute(all);
    await dbPut(all);
    if (Array.isArray(data.docs)) {
      const inc = data.docs
        .filter((d) => d && typeof d.id === "string")
        .map((d) => ({
          id: d.id,
          title: String(d.title || "Untitled document").slice(0, 120),
          html: clean(typeof d.html === "string" ? d.html : ""),
          updatedAt: d.updatedAt || new Date().toISOString(),
        }));
      const dm = new Map((replace ? [] : state.docs).map((d) => [d.id, d]));
      inc.forEach((d) => dm.set(d.id, d));
      state.docs = [...dm.values()];
      state.spaces.docTabs = (state.spaces.docTabs || []).filter((id) =>
        state.docs.some((d) => d.id === id),
      );
      if (state.curDoc && !state.docs.some((d) => d.id === state.curDoc.id)) state.curDoc = null;
      await saveDocs();
    }
    if (data.boards) await importBoards(fix(data.boards), replace);
    await reload();
    {
      const c0 = state.cards.find((c) => !isFolder(c));
      S.open = c0 ? [c0.id] : [];
    }
    curSpace().layout = {};
    state.focusId = S.open[0] ?? null;
    saveSpaces();
    state.view === "doc" && !state.curDoc ? setView("work") : 0;
    renderAll();
    if (state.view === "assets") renderAssets();
    toast(`Imported ${incoming.length} cards.`);
  } catch (err) {
    toast("Import failed: " + err.message);
  }
  pendingImport = null;
}

export function bindTransfer() {
  $("exportBtn").onclick = exportWorld;
  $("importBtn").onclick = () => {
    $("importFile").value = "";
    $("importFile").click();
  };
  $("importFile").onchange = async (e) => {
    const f = e.target.files[0];
    if (!f) return;
    try {
      if (f.size > 200 * 1024 * 1024) throw new Error("That file is too big.");
      const data = JSON.parse(await f.text());
      if (!data || !Array.isArray(data.cards))
        throw new Error("That doesn’t look like a world export or backup.");
      pendingImport = data;
      const nc = data.cards.length,
        nd = Array.isArray(data.docs) ? data.docs.length : 0,
        ni = data.images && typeof data.images === "object" ? Object.keys(data.images).length : 0;
      $("impInfo").textContent =
        `${data.name ? data.name + ": " : ""}${nc} cards, ${nd} documents and ${ni} pictures. “Add to this world” keeps what you have and adds or updates these. “Replace everything” removes your current cards and documents first.`;
      $("impDlg").showModal();
    } catch (err) {
      toast(err.message);
    }
  };
  $("impCancel").onclick = () => {
    pendingImport = null;
    $("impDlg").close();
  };
  $("impMerge").onclick = () => runImport(false);
  twice($("impRep"), "Click again to replace everything", () => runImport(true));
}
