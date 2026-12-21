import { S, byId, state } from "./state.js";
import { KINDS, allText } from "./model.js";
import { norm, uid } from "./util.js";
import { recompute, renameIn } from "./links.js";
import { dbAll, dbDel, dbPut } from "./storage.js";
import { ws } from "./dom.js";
import { motion, toast } from "./ui.js";
import { pruneSpaces, saveSpaces } from "./tabs.js";
import { trashCard } from "./trash.js";
import { renderMetas, renderWorkspace } from "./pane-view.js";
import { openCard, renderAll } from "./views.js";
import { worldId } from "./world.js";

const sortCards = () => state.cards.sort((a, b) => a.title.localeCompare(b.title));
export async function reload() {
  state.cards = await dbAll();
  sortCards();
  if (state.spaces.list.length && pruneSpaces()) saveSpaces();
}
export async function createCard(title, type = "note", secs = [""]) {
  title = title.trim();
  if (!title) return null;
  if (state.cards.some((c) => norm(c.title) === norm(title))) {
    toast("A card with that title already exists.");
    return null;
  }
  const now = new Date().toISOString();
  const c = {
    id: crypto.randomUUID(),
    type,
    title,
    sections: secs.map((t) => ({ id: uid(), title: t, text: "" })),
    aliases: [],
    images: [],
    refs: [],
    links: [],
    unresolved: [],
    createdAt: now,
    updatedAt: now,
  };
  const ch = recompute([...state.cards, c]);
  await dbPut([c, ...ch.filter((x) => x.id !== c.id)]);
  await reload();
  return c;
}
export async function newCard(kind) {
  const k =
    KINDS.find((x) => x[0] === kind) ||
    (typeof kind === "string" && kind
      ? [kind, kind[0].toUpperCase() + kind.slice(1), "", [""]]
      : KINDS[KINDS.length - 1]);
  const base = k[0] === "note" ? "Untitled" : "New " + k[1].toLowerCase();
  let n = 1,
    t = base;
  while (state.cards.some((c) => norm(c.title) === norm(t))) t = base + " " + ++n;
  const c = await createCard(t, k[0], k[3]);
  if (!c) return;
  openCard(c.id);
  const el = ws.querySelector(`[data-pane="${c.id}"] .ptitle`);
  el?.focus();
  el?.select();
}
export async function save(id, patch) {
  const c = byId(id);
  if (!c) return false;
  const old = c.title,
    next = { ...c, ...patch };
  if (patch.title !== undefined) {
    next.title = patch.title.trim();
    if (!next.title || state.cards.some((x) => x.id !== id && norm(x.title) === norm(next.title))) {
      toast("Titles must be unique and not empty.");
      return false;
    }
  }
  next.updatedAt = new Date().toISOString();
  const touched = new Set([id]);
  const rn = (x) => x.sections.forEach((s) => (s.text = renameIn(s.text, old, next.title)));
  if (norm(old) !== norm(next.title)) {
    for (const o of state.cards) {
      if (o.id === id) continue;
      const b = allText(o);
      rn(o);
      if (allText(o) !== b) touched.add(o.id);
    }
    rn(next);
  }
  const all = state.cards.map((x) => (x.id === id ? next : x));
  recompute(all).forEach((x) => touched.add(x.id));
  await dbPut(all.filter((x) => touched.has(x.id)));
  state.cards = all;
  sortCards();
  return true;
}
export const scheduleSave = (id) => {
  clearTimeout(state.tmr[id]);
  state.tmr[id] = setTimeout(async () => {
    if (!byId(id)) return;
    await save(id, { sections: byId(id).sections });
    renderMetas();
  }, 350);
};
/** Brings the stored connections up to date with the text of every card. */
export async function refreshLinks() {
  const changed = recompute(state.cards);
  if (changed.length) await dbPut(changed);
}
export async function removeCard(id) {
  if (!(await trashCard(byId(id)))) return toast("Not deleted: the trash couldn’t be saved. Restart the server.");
  await dbDel(id);
  await reload();
  await refreshLinks();
  toast("Moved to the trash (in Settings).");
  motion(() => {
    if (state.focusId === id) state.focusId = S.open.at(-1) ?? null;
    renderAll();
  });
}
async function uploadImages(id, files) {
  for (const f of files) {
    if (!f.type.startsWith("image/")) continue;
    try {
      const r = await fetch(`/api/worlds/${worldId}/images`, {
        method: "POST",
        headers: { "Content-Type": f.type },
        body: f,
      });
      if (!r.ok) throw new Error(await r.text());
      byId(id).images.push((await r.json()).file);
    } catch (e) {
      toast("Upload failed: " + e.message);
    }
  }
  await save(id, { images: byId(id).images });
  renderWorkspace();
}
export async function removeImage(id, file) {
  fetch(`/api/worlds/${worldId}/images/${file}`, { method: "DELETE" });
  {
    const cc = byId(id);
    await save(id, {
      images: cc.images.filter((f) => f !== file),
      cover: cc.cover === file ? null : cc.cover,
    });
  }
  renderWorkspace();
}
