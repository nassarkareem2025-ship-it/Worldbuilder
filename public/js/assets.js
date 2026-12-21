import { byId, state } from "./state.js";
import { isFolder } from "./model.js";
import { esc, fmtSize } from "./util.js";
import { $ } from "./dom.js";
import { toast } from "./ui.js";
import { save } from "./cards.js";
import { dropFile, uploadFile } from "./media.js";
import { renderWorkspace } from "./pane-view.js";
import { IMGRE } from "./transfer.js";
import { worldId } from "./world.js";

export async function listAssets() {
  try {
    const r = await fetch(`/api/worlds/${worldId}/images`);
    if (r.ok) {
      const j = await r.json();
      if (Array.isArray(j.images)) return { list: j.images, full: true };
    }
  } catch (e) {}
  const used = new Set();
  state.cards.forEach((c) => (JSON.stringify(c).match(IMGRE) || []).forEach((f) => used.add(f)));
  return { list: [...used].map((file) => ({ file, size: 0 })), full: false };
}
const usersOf = (f) => [
  ...state.cards.filter((c) => !isFolder(c) && JSON.stringify(c).includes(f)),
  ...state.boards.maps.filter((map) => map.image === f).map((map) => ({ title: map.name + " (map)" })),
];
let assetList = [];
let assetFull = true;
export async function renderAssets() {
  const r = await listAssets();
  assetList = r.list;
  assetFull = r.full;
  assetList.sort((a, b) => (b.mtime || 0) - (a.mtime || 0));
  const tot = assetList.reduce((n, i) => n + (i.size || 0), 0);
  $("astat").textContent = assetList.length
    ? `${assetList.length} ${assetList.length === 1 ? "picture" : "pictures"}${tot ? " · " + fmtSize(tot) : ""}`
    : "";
  const note = assetFull
    ? ""
    : `<p class="asub" style="grid-column:1/-1">Showing only pictures used on cards. Restart “node server.js” to list every uploaded picture.</p>`;
  $("agrid").innerHTML =
    note +
    (assetList.length
      ? assetList
          .map((i) => {
            const u = usersOf(i.file);
            return `<div class="asset" data-f="${i.file}"><img src="/images/${worldId}/${i.file}" loading="lazy" alt="" data-alb="1"><div class="ameta" title="${esc(u.map((c) => c.title).join(", "))}">${
              u.length
                ? `Used in ${esc(
                    u
                      .slice(0, 2)
                      .map((c) => c.title)
                      .join(", "),
                  )}${u.length > 2 ? " +" + (u.length - 2) : ""}`
                : "Not used yet"
            }${i.size ? " · " + fmtSize(i.size) : ""}</div><div class="aact">${state.focusId && byId(state.focusId) && !isFolder(byId(state.focusId)) ? `<button data-aact="cover" title="Make this the cover of ${esc(byId(state.focusId).title)}">Use as cover</button>` : ""}<button data-aact="del" class="danger">Delete</button></div></div>`;
          })
          .join("")
      : `<p class="asub" style="grid-column:1/-1">No pictures yet. Upload some, then use them as card covers.</p>`);
}
async function uploadAssets(files) {
  const fl = [...files].filter((f) => f.type.startsWith("image/"));
  if (!fl.length) {
    toast("Choose PNG, JPEG, WebP or GIF pictures.");
    return;
  }
  let n = 0;
  for (const f of fl) {
    if (await uploadFile(f)) n++;
  }
  toast(n ? `Uploaded ${n} ${n === 1 ? "picture" : "pictures"}.` : "Nothing was uploaded.");
  renderAssets();
}

export function bindAssets() {
  $("aUp").onclick = () => $("aFile").click();
  $("adrop").onclick = () => $("aFile").click();
  $("adrop").onkeydown = (e) => {
    if (e.key === "Enter" || e.key === " ") {
      e.preventDefault();
      $("aFile").click();
    }
  };
  $("aFile").onchange = (e) => {
    const f = e.target.files;
    if (f && f.length) uploadAssets(f);
    e.target.value = "";
  };
  $("assets").addEventListener("dragover", (e) => {
    if ([...(e.dataTransfer?.types || [])].includes("Files")) {
      e.preventDefault();
      $("adrop").classList.add("over");
    }
  });
  $("assets").addEventListener("dragleave", (e) => {
    if (!$("assets").contains(e.relatedTarget)) $("adrop").classList.remove("over");
  });
  $("assets").addEventListener("drop", (e) => {
    e.preventDefault();
    $("adrop").classList.remove("over");
    if (e.dataTransfer?.files?.length) uploadAssets(e.dataTransfer.files);
  });
  $("agrid").addEventListener("click", async (e) => {
    const card = e.target.closest(".asset");
    if (!card) return;
    const f = card.dataset.f;
    if (e.target.dataset.alb) {
      $("lb").querySelector("img").src = e.target.src;
      $("lb").showModal();
      return;
    }
    const b = e.target.closest("[data-aact]");
    if (!b) return;
    if (b.dataset.aact === "cover") {
      if (!state.focusId || !byId(state.focusId)) return;
      await save(state.focusId, { cover: f });
      toast(`Cover set on “${byId(state.focusId).title}”.`);
      renderAssets();
      renderWorkspace();
    } else if (b.dataset.aact === "del") {
      const u = usersOf(f);
      if (b.dataset.armed !== "1") {
        b.dataset.armed = "1";
        b.textContent = u.length
          ? `Used on ${u.length} ${u.length === 1 ? "card" : "cards"}. Delete anyway?`
          : "Sure?";
        setTimeout(() => {
          if (b.isConnected) {
            b.dataset.armed = "";
            b.textContent = "Delete";
          }
        }, 3500);
        return;
      }
      for (const c of u) {
        const patch = {};
        if (c.cover === f) patch.cover = null;
        if ((c.images || []).includes(f)) patch.images = c.images.filter((x) => x !== f);
        if (JSON.stringify(c.sections).includes(f))
          patch.sections = c.sections.map((s) =>
            s.kind === "media" ? { ...s, items: (s.items || []).filter((it) => it.file !== f) } : s,
          );
        if (Object.keys(patch).length) await save(c.id, patch);
      }
      await dropFile(f);
      toast("Picture deleted.");
      renderAssets();
      renderWorkspace();
    }
  });
}
