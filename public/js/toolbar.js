import { curSpace, state } from "./state.js";
import { $ } from "./dom.js";
import { motion, toast } from "./ui.js";
import { saveSpaces, setMode } from "./tabs.js";
import { renderWorkspace } from "./pane-view.js";
import { renderAll, setView } from "./views.js";
import { newDoc, openDoc } from "./documents.js";

const isFullScreenView = () => state.view !== "work" && state.view !== "doc";

// Split needs a document to show: reopen the last one, or start a new one.
function openSplitDocument() {
  const id = (state.spaces.docTabs || []).at(-1) || state.docs[0]?.id;
  if (id) openDoc(id, true);
  else newDoc(true);
}

function toggleSplit() {
  state.spaces.split = !state.spaces.split;
  const keep = isFullScreenView() ? "work" : state.view;
  if (state.spaces.split && !state.curDoc) {
    state.view = keep;
    openSplitDocument();
  }
  setView(keep);
  saveSpaces();
  renderAll();
  if (state.spaces.split && state.curDoc) toast("Split: cards on the left, your document on the right.");
}

function resetLayout() {
  curSpace().layout = {};
  saveSpaces();
  renderWorkspace();
}

/** Wires up the buttons of the top bar and the settings menu entry for assets. */
export function bindToolbar() {
  $("tLayout").onclick = () => setMode(curSpace().mode === "grid" ? "columns" : "grid");
  $("tidy").onclick = () => motion(resetLayout);
  $("setAssets").onclick = () => setView("assets");
  $("tSplit").onclick = () => motion(toggleSplit);
}
