import { curSpace, state } from "./state.js";
import { $ } from "./dom.js";
import { motion, toast } from "./ui.js";
import { saveSpaces, setMode } from "./tabs.js";
import { renderWorkspace } from "./pane-view.js";
import { renderAll, setView } from "./views.js";
import { newDoc, openDoc } from "./documents.js";

export function bindToolbar() {
  $("tLayout").onclick = () => setMode(curSpace().mode === "grid" ? "columns" : "grid");
  $("tidy").onclick = () =>
    motion(() => {
      curSpace().layout = {};
      saveSpaces();
      renderWorkspace();
    });
  $("tGraph").onclick = () => setView("graph");
  $("tAssets").onclick = () => setView(state.view === "assets" ? "work" : "assets");
  $("tSplit").onclick = () =>
    motion(() => {
      state.spaces.split = !state.spaces.split;
      const keep = state.view === "graph" || state.view === "assets" ? "work" : state.view;
      if (state.spaces.split && !state.curDoc) {
        const id = (state.spaces.docTabs || []).at(-1) || (state.docs[0] && state.docs[0].id);
        state.view = keep;
        if (id) openDoc(id, true);
        else newDoc(true);
      }
      setView(keep);
      saveSpaces();
      renderAll();
      if (state.spaces.split && state.curDoc)
        toast("Split: cards on the left, your document on the right.");
    });
}
