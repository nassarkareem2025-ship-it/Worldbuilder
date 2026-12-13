import { state } from "./state.js";
import { $ } from "./dom.js";
import { normalize, WORLDS_PAGE } from "./model.js";
import { toast } from "./ui.js";
import { loadDocs } from "./documents.js";
import { worldId } from "./world.js";

const API = "/api/worlds/" + worldId + "/cards";
const data = new Map();
let chain = Promise.resolve();
export async function openDb() {
  try {
    const m = await fetch("/api/worlds/" + worldId);
    if (m.status === 404) {
      location.replace(WORLDS_PAGE);
      return;
    }
    const info = await m.json();
    $("wname").textContent = info.name;
    document.title = info.name + " · Worldbuilder";
    const r = await fetch(API);
    if (!r.ok) throw new Error("bad response");
    (await r.json()).forEach((c) => data.set(c.id, normalize(c)));
    try {
      const s = await fetch("/api/worlds/" + worldId + "/workspaces");
      if (s.ok) state.spacesRaw = await s.json();
    } catch (e) {}
    await loadDocs();
  } catch (e) {
    $("note").hidden = false;
  }
}
const flush = () => {
  chain = chain
    .then(async () => {
      const r = await fetch(API, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify([...data.values()]),
      });
      if (!r.ok) throw new Error("save failed");
    })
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
