// Loads and saves maps, canvases and the trash.
import { state } from "./state.js";
import { $ } from "./dom.js";
import { worldId } from "./world.js";
import { normalizeBoards } from "./boards-model.js";

const URL_PATH = `/api/worlds/${worldId}/boards`;
let chain = Promise.resolve();

/** Reads the saved boards into the state. */
export async function loadBoards() {
  try {
    const response = await fetch(URL_PATH);
    if (!response.ok) throw new Error("load failed");
    state.boards = normalizeBoards(await response.json());
  } catch (error) {
    $("note").hidden = false;
  }
}

async function put() {
  try {
    const response = await fetch(URL_PATH, {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(state.boards),
    });
    if (!response.ok) throw new Error("save failed");
    return true;
  } catch (error) {
    $("note").hidden = false;
    return false;
  }
}

/** Saves the boards, one request after another so an older one never wins. Resolves true if saved. */
export function saveBoards() {
  chain = chain.then(put);
  return chain;
}
