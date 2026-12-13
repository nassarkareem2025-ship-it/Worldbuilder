const $ = (id) => document.getElementById(id);
const esc = (s) =>
  String(s).replace(
    /[&<>"]/g,
    (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c],
  );
const say = (m) => ($("msg").textContent = m);
const api = async (u, o) => {
  const r = await fetch(u, o);
  if (!r.ok) throw new Error((await r.text()) || r.status);
  return r.json();
};
const send = (method, body) => ({
  method,
  headers: { "Content-Type": "application/json" },
  body: JSON.stringify(body),
});
const go = (id) => (location.href = "/world.html?w=" + id);
const GLOBE =
  '<svg class="ico" viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="9"/><path d="M3.6 9h16.8M3.6 15h16.8"/><path d="M11.5 3a17 17 0 0 0 0 18M12.5 3a17 17 0 0 1 0 18"/></svg>';
let worlds = [],
  covers = {},
  naming = false;
const ago = (t) => {
  const d = (Date.now() - new Date(t)) / 1000;
  if (!(d >= 0)) return new Date(t).toLocaleDateString();
  if (d < 60) return "just now";
  if (d < 3600) return Math.floor(d / 60) + "m ago";
  if (d < 86400) return Math.floor(d / 3600) + "h ago";
  if (d < 604800) return Math.floor(d / 86400) + "d ago";
  return new Date(t).toLocaleDateString();
};
const IMG = /^[a-f0-9]{16}\.(png|jpg|webp|gif)$/;

async function coverOf(w) {
  try {
    const cs = await api(`/api/worlds/${w.id}/cards`);
    if (!Array.isArray(cs)) return null;
    for (const c of cs) {
      if (c && IMG.test(c.cover || "")) return c.cover;
    }
    for (const c of cs) {
      const m = (c.sections || [])
        .flatMap((s) => (s && s.kind === "media" ? s.items || [] : []))
        .find((i) => IMG.test(i.file || ""));
      if (m) return m.file;
      const f = (c.images || []).find((x) => IMG.test(x));
      if (f) return f;
    }
  } catch (e) {}
  return null;
}
async function load() {
  try {
    worlds = await api("/api/worlds");
    say("");
  } catch (e) {
    worlds = [];
    say("Can’t reach the local server. Check that “node server.js” is still running.");
  }
  render();
  for (const w of worlds) {
    if (covers[w.id] === undefined) {
      covers[w.id] = await coverOf(w);
      const el = document.querySelector(`.world[data-id="${w.id}"] .cv`);
      if (el && covers[w.id]) el.style.backgroundImage = `url(/images/${w.id}/${covers[w.id]})`;
    }
  }
}
function render() {
  $("head").textContent = worlds.length ? "Welcome back" : "Welcome";
  $("grid").innerHTML = worlds
    .map(
      (w) =>
        `<article class="world" data-id="${w.id}" tabindex="0"><div class="cv"${covers[w.id] ? ` style="background-image:url(/images/${w.id}/${covers[w.id]})"` : ""}></div><div class="tx"><h2>${esc(w.name)}</h2><p>Edited ${ago(w.updatedAt)} · ${w.cardCount} card${w.cardCount === 1 ? "" : "s"}</p></div><button class="dots" data-act="menu" aria-label="Options for ${esc(w.name)}" aria-haspopup="menu">···</button></article>`,
    )
    .join("");
  $("sep").hidden = !worlds.length;
  $("acts").innerHTML = naming
    ? `<form id="nf">${GLOBE}<input id="nn" placeholder="Name your world" maxlength="80" aria-label="World name" autocomplete="off"><button class="pri">Create</button></form>`
    : `<button id="nw">${GLOBE}New world</button>`;
  if (naming) $("nn").focus();
}
const closeMenus = () => document.querySelectorAll(".menu").forEach((m) => m.remove());

document.addEventListener("submit", async (e) => {
  e.preventDefault();
  const n = $("nn").value.trim();
  if (!n) return $("nn").focus();
  try {
    go((await api("/api/worlds", send("POST", { name: n }))).id);
  } catch (err) {
    say(err.message);
  }
});
$("acts").addEventListener("click", (e) => {
  if (e.target.closest("#nw")) {
    naming = true;
    render();
  }
});
$("acts").addEventListener("keydown", (e) => {
  if (e.key === "Escape" && naming) {
    naming = false;
    render();
  }
});
document.addEventListener("click", (e) => {
  if (!e.target.closest(".menu,.dots")) closeMenus();
});

$("grid").addEventListener("click", async (e) => {
  const t = e.target.closest(".world[data-id]");
  if (!t) return;
  const id = t.dataset.id,
    act = e.target.dataset.act,
    b = e.target;
  if (act === "menu") {
    const had = t.querySelector(".menu");
    closeMenus();
    if (had) return;
    t.insertAdjacentHTML(
      "beforeend",
      `<div class="menu" role="menu"><button data-act="rename" role="menuitem">Rename</button><button class="danger" data-act="del" role="menuitem">Delete</button></div>`,
    );
    return;
  }
  if (act === "rename") {
    closeMenus();
    const h = t.querySelector("h2"),
      w = worlds.find((x) => x.id === id);
    h.innerHTML = `<input class="rn" value="${esc(w.name)}" maxlength="80" aria-label="World name">`;
    const i = h.firstChild;
    i.focus();
    i.select();
    i.onclick = (ev) => ev.stopPropagation();
    i.onblur = async () => {
      try {
        if (i.value.trim() && i.value.trim() !== w.name)
          await api("/api/worlds/" + id, send("PATCH", { name: i.value }));
      } catch (err) {
        say(err.message);
      }
      load();
    };
    i.onkeydown = (ev) => {
      if (ev.key === "Enter") i.blur();
      if (ev.key === "Escape") {
        i.onblur = null;
        render();
      }
    };
    return;
  }
  if (act === "del") {
    if (b.dataset.armed) {
      try {
        await api("/api/worlds/" + id, { method: "DELETE" });
      } catch (err) {
        say(err.message);
      }
      closeMenus();
      load();
    } else {
      b.dataset.armed = 1;
      b.textContent = "Click again to delete";
      setTimeout(() => {
        if (b.isConnected) {
          delete b.dataset.armed;
          b.textContent = "Delete";
        }
      }, 3000);
    }
    return;
  }
  if (t.querySelector("input.rn")) return;
  go(id);
});
$("grid").addEventListener("keydown", (e) => {
  if (e.key === "Enter" && e.target.matches(".world[data-id]")) go(e.target.dataset.id);
});
load();
