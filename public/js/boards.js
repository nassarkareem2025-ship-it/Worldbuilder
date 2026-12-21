// Loads and saves maps, canvases and the trash.
import { state } from "./state.js";
import { $ } from "./dom.js";
import { worldId } from "./world.js";
import { api } from "./api.js";
import { normalizeBoards } from "./boards-model.js";

let chain = Promise.resolve();

/** Reads the saved boards into the state. */
export async function loadBoards() {
  try {
    state.boards = normalizeBoards(await api.getBoards(worldId));
  } catch {
    $("note").hidden = false;
  }
}

async function put() {
  try {
    await api.putBoards(worldId, state.boards);
    return true;
  } catch {
    $("note").hidden = false;
    return false;
  }
}

/** Saves the boards, one request after another so an older one never wins. Resolves true if saved. */
export function saveBoards() {
  chain = chain.then(put);
  return chain;
}
