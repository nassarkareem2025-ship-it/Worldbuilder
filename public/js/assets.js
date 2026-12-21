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
import { api } from "./api.js";
import { mapUsing } from "./boards-model.js";

export async function listAssets() {
  try {
    const { images } = await api.listImages(worldId);
    if (Array.isArray(images)) return { list: images, full: true };
  } catch {
    // Fall back to the pictures the cards mention, below.
  }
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

const DELETE_CONFIRM_MS = 3500;

function bindFilePicker() {
  const choose = () => $("aFile").click();
  $("aUp").onclick = choose;
  $("adrop").onclick = choose;
  $("adrop").onkeydown = (e) => {
    if (e.key !== "Enter" && e.key !== " ") return;
    e.preventDefault();
    choose();
  };
  $("aFile").onchange = (e) => {
    if (e.target.files?.length) uploadAssets(e.target.files);
    e.target.value = "";
  };
}

function bindFileDrop() {
  const area = $("assets");
  const highlight = (on) => $("adrop").classList.toggle("over", on);
  area.addEventListener("dragover", (e) => {
    if (![...(e.dataTransfer?.types || [])].includes("Files")) return;
    e.preventDefault();
    highlight(true);
  });
  area.addEventListener("dragleave", (e) => {
    if (!area.contains(e.relatedTarget)) highlight(false);
  });
  area.addEventListener("drop", (e) => {
    e.preventDefault();
    highlight(false);
    if (e.dataTransfer?.files?.length) uploadAssets(e.dataTransfer.files);
  });
}

function refresh() {
  renderAssets();
  renderWorkspace();
}

async function useAsCover(file) {
  if (!state.focusId || !byId(state.focusId)) return;
  await save(state.focusId, { cover: file });
  toast(`Cover set on “${byId(state.focusId).title}”.`);
  refresh();
}

function askToDelete(button, userCount) {
  button.dataset.armed = "1";
  button.textContent = userCount
    ? `Used on ${userCount} ${userCount === 1 ? "card" : "cards"}. Delete anyway?`
    : "Sure?";
  setTimeout(() => {
    if (!button.isConnected) return;
    button.dataset.armed = "";
    button.textContent = "Delete";
  }, DELETE_CONFIRM_MS);
}

/** The changes that take a picture off a card. */
function withoutPicture(card, file) {
  const patch = {};
  if (card.cover === file) patch.cover = null;
  if ((card.images || []).includes(file)) patch.images = card.images.filter((x) => x !== file);
  if (JSON.stringify(card.sections).includes(file))
    patch.sections = card.sections.map((s) =>
      s.kind === "media" ? { ...s, items: (s.items || []).filter((it) => it.file !== file) } : s,
    );
  return patch;
}

async function deleteAsset(button, file) {
  const map = mapUsing(state.boards.maps, file);
  // A map is nothing without its picture, and it is not a card that can simply drop it.
  if (map) return toast(`This picture is the map “${map.name}”. Delete the map first.`);
  const users = usersOf(file);
  if (button.dataset.armed !== "1") return askToDelete(button, users.length);
  for (const card of users) {
    const patch = withoutPicture(card, file);
    if (Object.keys(patch).length) await save(card.id, patch);
  }
  await dropFile(file);
  toast("Picture deleted.");
  refresh();
}

const ASSET_ACTIONS = { cover: (button, file) => useAsCover(file), del: deleteAsset };

function enlarge(image) {
  $("lb").querySelector("img").src = image.src;
  $("lb").showModal();
}

function onGridClick(e) {
  const tile = e.target.closest(".asset");
  if (!tile) return;
  if (e.target.dataset.alb) return enlarge(e.target);
  const button = e.target.closest("[data-aact]");
  if (button) ASSET_ACTIONS[button.dataset.aact]?.(button, tile.dataset.f);
}

/** Wires up the assets view. */
export function bindAssets() {
  bindFilePicker();
  bindFileDrop();
  $("agrid").addEventListener("click", onGridClick);
}
