import { byId, state } from "./state.js";
import { uid } from "./util.js";
import { toast } from "./ui.js";
import { save } from "./cards.js";
import { renderWorkspace } from "./pane-view.js";
import { worldId } from "./world.js";
import { okFile } from "./model.js";

export const IMGTYPES = "image/png,image/jpeg,image/webp,image/gif";
export { okFile };
/** Every picture file a card refers to. */
export const filesOfCard = (card) =>
  [...(card.images || []), card.cover, ...(card.sections || []).flatMap((s) => (s.items || []).map((t) => t?.file))].filter(okFile);
/** True while a card, a map or the trash still shows the picture. */
export const usedAnywhere = (f) => JSON.stringify([state.cards, state.boards]).includes(f);
export const dropFile = (f) => fetch(`/api/worlds/${worldId}/images/${f}`, { method: "DELETE" });
export async function uploadFile(f) {
  if (!f.type.startsWith("image/")) return null;
  try {
    const r = await fetch(`/api/worlds/${worldId}/images`, {
      method: "POST",
      headers: { "Content-Type": f.type },
      body: f,
    });
    if (!r.ok) throw new Error(await r.text());
    return (await r.json()).file;
  } catch (e) {
    toast("Upload failed: " + e.message);
    return null;
  }
}
export async function setCover(id, f) {
  const file = await uploadFile(f);
  if (!file) return;
  const old = byId(id).cover;
  await save(id, { cover: file });
  if (okFile(old) && old !== file && !usedAnywhere(old)) dropFile(old);
  renderWorkspace();
}
export async function removeCover(id) {
  const old = byId(id).cover;
  await save(id, { cover: null });
  if (okFile(old) && !usedAnywhere(old)) dropFile(old);
  renderWorkspace();
}
export async function addMediaFiles(id, files, si, at) {
  const c = byId(id);
  let sec = si != null ? c.sections[si] : [...c.sections].reverse().find((x) => x.kind === "media");
  const items = [];
  for (const f of files) {
    const file = await uploadFile(f);
    if (file) items.push({ file, caption: "" });
  }
  if (!items.length) return;
  let secs = c.sections;
  if (!sec) {
    sec = { id: uid(), kind: "media", title: "Pictures", text: "", items: [] };
    secs = [...secs, sec];
  }
  {
    const cur = sec.items || [],
      pos = Math.min(at == null ? cur.length : at, cur.length);
    sec.items = [...cur.slice(0, pos), ...items, ...cur.slice(pos)];
  }
  await save(id, { sections: secs });
  renderWorkspace();
}
