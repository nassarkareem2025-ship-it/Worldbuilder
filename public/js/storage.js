import { state } from "./state.js";
import { $ } from "./dom.js";
import { normalize, WORLDS_PAGE } from "./model.js";
import { toast } from "./ui.js";
import { loadDocs } from "./documents.js";
import { worldId } from "./world.js";
import { api } from "./api.js";

const data = new Map();
let chain = Promise.resolve();

function showWorldName(name) {
  $("wname").textContent = name;
  document.title = name + " · Worldbuilder";
}

// Saved tabs are a convenience: without them the world still opens.
async function loadTabs() {
  try {
    state.spacesRaw = await api.getTabs(worldId);
  } catch {
    state.spacesRaw = undefined;
  }
}

export async function openDb() {
  try {
    showWorldName((await api.getWorld(worldId)).name);
    (await api.getCards(worldId)).forEach((c) => data.set(c.id, normalize(c)));
    await loadTabs();
    await loadDocs();
  } catch (error) {
    if (error.status === 404) return location.replace(WORLDS_PAGE);
    $("note").hidden = false;
  }
}
const flush = () => {
  chain = chain
    .then(() => api.putCards(worldId, [...data.values()]))
    .catch(() => {
      $("note").hidden = false;
      toast("Couldn’t save. Is the server still running?");
    });
  return chain;
};
export const dbAll = async () => [...data.values()];
export const dbPut = async (cs) => {
  cs.forEach((c) => data.set(c.id, c));
  await flush();
};
export const dbDel = async (id) => {
  data.delete(id);
  await flush();
};
export const dbClear = async () => {
  data.clear();
  await flush();
};
