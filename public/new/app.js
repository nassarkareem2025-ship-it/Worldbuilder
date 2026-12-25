// State, saving and every action. The page is redrawn from state after each change.
const App = (() => {
  const { KINDS, uid, esc, items, stats } = Core;
  const $ = (id) => document.getElementById(id);
    const A = { db: { worlds: [], look: {} }, page: "landing", worldId: null, tab: null, editing: new Set(), closed: new Set(), filter: { q: "", type: "" }, board: null, shelf: false, shelfQ: "", focus: null, linkFrom: null, fresh: null };
  const past = [], future = [];
  A.world = () => A.db.worlds.find((x) => x.id === A.worldId);
  const w = A.world;
  const find = (id) => w().cards.find((c) => c.id === id);
  const tab = () => w().tabs.find((t) => t.id === A.tab) || w().tabs[0];
  const now = () => new Date().toISOString();

  const toast = (text) => { $("toast").textContent = text; $("toast").className = "on"; clearTimeout(toast.t); toast.t = setTimeout(() => ($("toast").className = ""), 2600); };
  const save = () => { Store.saveLook(A.db.look); Store.sync(A.world()); };
  A.toast = toast;
  // Every change to a world goes through here, so it can be undone.
  function change(fn, redraw = true) {
    past.push(JSON.stringify(w())); if (past.length > 60) past.shift(); future.length = 0;
    fn();
    if (w()) w().updatedAt = now();
    save();
    if (redraw) render();
  }
  function travel(from, to) {
    if (!from.length || !w()) return;
    to.push(JSON.stringify(w()));
    const old = Core.world(JSON.parse(from.pop()));
    A.db.worlds[A.db.worlds.findIndex((x) => x.id === old.id)] = old;
    save(); render();
  }

  // Only plain formatting survives in documents, including imported ones.
  const ALLOWED = new Set(["P", "DIV", "BR", "HR", "SPAN", "H1", "H2", "H3", "BLOCKQUOTE", "UL", "OL", "LI", "B", "STRONG", "I", "EM", "U", "S", "STRIKE", "A"]);
  A.clean = (html) => {
    const body = new DOMParser().parseFromString(String(html), "text/html").body;
    body.querySelectorAll("script,style,iframe,object,svg,math,template").forEach((n) => n.remove());
    for (const el of [...body.querySelectorAll("*")].reverse()) {
      if (!ALLOWED.has(el.tagName)) { el.replaceWith(...el.childNodes); continue; }
      const href = el.tagName === "A" ? Core.url(el.getAttribute("href")) : null;
      for (const at of [...el.attributes]) el.removeAttribute(at.name);
      if (href) { el.setAttribute("href", href); el.setAttribute("target", "_blank"); el.setAttribute("rel", "noopener noreferrer"); }
    }
    return body.innerHTML;
  };

  // ---- drawing ----
  const VIEWS = ["workspace", "graph", "timeline", "maps", "canvas", "assets", "writing", "library"];
  // The workspace is a tab holding open cards or a document.
  const isDesk = (t) => !t.view && Boolean(t.cards.length || t.doc);
  function rememberDesk() {
    const last = A.db.look.desk;
    const here = isDesk(tab()) ? A.tab : last?.world === A.worldId ? last.tab : null;
    A.db.look.desk = { world: A.worldId, tab: here };
    Store.saveLook(A.db.look);
  }
  async function toDesk() {
    const last = A.db.look.desk;
    $("box").open && $("box").close();
    if (A.page !== "world") await DO.enter({ id: last.world });
    if (A.page !== "world") return;
    const found = w().tabs.find((t) => t.id === last?.tab && isDesk(t)) || w().tabs.find(isDesk);
    if (!found) return showView("workspace");
    A.tab = found.id; A.board = null; render();
  }
  const backButton = () => (A.db.worlds.some((x) => x.id === A.db.look.desk?.world) ? `<button class="main" data-act="workspace">Back to workspace</button>` : "");
  function chrome() {
    const inside = A.page === "world";
    const tabs = inside ? w().tabs.map((t) => {
      const name = t.name || (t.view ? t.view[0].toUpperCase() + t.view.slice(1) : find(t.cards[0])?.title || w().docs.find((d) => d.id === t.doc)?.title || "Home");
      return `<span class="tab ${t === tab() ? "on" : ""}"><button data-act="tab" data-id="${t.id}" data-tab="${t.id}" title="Double-click to rename">${esc(name)}</button>${w().tabs.length > 1 ? `<button data-act="closetab" data-id="${t.id}" aria-label="Close tab ${esc(name)}">${Views.icon("close")}</button>` : ""}</span>`;
    }).join("") : "";
    $("top").innerHTML = `<button class="brand" data-act="${inside ? "worlds" : "front"}">${inside ? "All worlds" : "Worldbuilder"}</button>${inside ? `<div class="tabs">${tabs}<button data-act="newtab" aria-label="New tab">${Views.icon("plus")}</button></div>` : `<span class="gap"></span>${backButton()}`}${inside ? `<button class="main" data-act="newcard" aria-label="New card or folder">${Views.icon("plus")}<span>New</span></button><button data-act="undo" aria-label="Undo" ${past.length ? "" : "disabled"}>${Views.icon("undo")}</button><button data-act="redo" aria-label="Redo" ${future.length ? "" : "disabled"}>${Views.icon("redo")}</button>` : ""}<button data-act="settings">${Views.icon("gear")}<span>Settings</span></button>`;
    $("dock").hidden = !inside;
    if (!inside) return;
    const t = tab(), here = t.view || (isDesk(t) ? "workspace" : "home");
    const item = (id, label, act = "view") => `<button data-act="${act}" data-view="${id}" class="${here === id ? "on" : ""}">${Views.icon(id)}<span>${label}</span></button>`;
    const half = (...ids) => `<div class="half">${ids.map((id) => item(id, id[0].toUpperCase() + id.slice(1), id === "search" ? "search" : "view")).join("")}</div>`;
    $("dock").innerHTML = `${half("home", "library", "graph", "timeline")}<button class="main ${here === "workspace" ? "on" : ""}" data-act="workspace">${Views.icon("workspace")}<span>Workspace</span></button>${half("maps", "canvas", "writing", "assets", "search")}`;
    const dock = $("dock"); // on narrow screens the bar scrolls; keep Workspace in the middle
    dock.scrollLeft = (dock.scrollWidth - dock.clientWidth) / 2;
  }
  // Focus mode blurs everything but one card; it ends by itself if that card is no longer on screen.
  function applyFocus() {
    const card = panes().find((el) => el.dataset.pane === A.focus);
    if (!card) A.focus = null;
    for (const el of panes()) el.classList.toggle("focused", el === card);
    for (const el of [$("top"), $("dock"), ...$("main").querySelectorAll(".shelftab, .shelf"), ...panes()]) el.inert = Boolean(card) && el !== card;
    $("veil").hidden = $("unfocus").hidden = !card;
  }
  function render() {
    const scroll = [...document.querySelectorAll(".pane .scroll")].map((e) => [e.closest(".pane").dataset.pane, e.scrollTop]);
    const top = $("main").scrollTop;
    const shelfAt = $("main").querySelector(".shelflist")?.scrollTop;
    if (A.page === "world" && !w()) A.page = "worlds";
    if (A.page === "world" && !w().tabs.length) w().tabs.push({ id: uid(), name: "", cards: [], view: null, doc: null });
    if (A.page === "world") { A.tab = tab().id; rememberDesk(); }
    chrome();
    $("main").innerHTML = A.page === "landing" ? Views.landing() : A.page === "worlds" ? Views.worlds() : tab().view ? Views[tab().view](tab()) : Views.workspace(tab());
    $("main").scrollTop = top;
    arrange();
    if (shelfAt && $("main").querySelector(".shelflist")) $("main").querySelector(".shelflist").scrollTop = shelfAt;
    for (const [id, y] of scroll) { const el = document.querySelector(`[data-pane="${id}"] .scroll`); if (el) el.scrollTop = y; }
    applyFocus();
    A.fresh = null;
    $("peek").hidden = true;
    const home = A.page === "world" && !tab().view && !tab().cards.length && !tab().doc;
    const screen = A.page !== "world" ? A.page : home ? "home" : tab().view === "workspace" ? "cards" : tab().view || "cards";
    Scene.show(`${screen} ${A.worldId}`, $("main"));
    Intro.mount($("main"), screen);
    if ($("graph")) runGraph();
    if ($("wires")) wires();
  }
  // Narrow screens stack the cards instead.
  const free = matchMedia("(min-width: 701px)");
  const panes = () => [...$("main").querySelectorAll(".panes > .pane")];
  const boxOf = (el) => ({ x: el.offsetLeft, y: el.offsetTop, w: el.offsetWidth, h: el.offsetHeight, z: Number(el.style.zIndex) || 1 });
  const put = (el, b) => Object.assign(el.style, { left: `${b.x}px`, top: `${b.y}px`, width: `${b.w}px`, height: `${b.h}px`, zIndex: b.z });
  const areaOf = (el) => ({ w: el.clientWidth, h: el.clientHeight });
  function arrange() {
    const list = panes();
    if (!list.length || !free.matches) return list.forEach((el) => el.removeAttribute("style"));
    const boxes = Desk.place(list.map((el) => el.dataset.pane), tab().layout, areaOf(list[0].parentElement));
    list.forEach((el, i) => put(el, boxes[i]));
  }
  function keepLayout() {
    tab().layout = { ...tab().layout, ...Object.fromEntries(panes().map((el) => [el.dataset.pane, boxOf(el)])) };
    save();
  }
  /** Moves or resizes a card by (dx, dy) from where it started. */
  function shape(el, from, { resize, dx, dy }) {
    const box = resize ? { ...from, w: Math.min(from.w + dx, el.parentElement.clientWidth - from.x), h: from.h + dy } : { ...from, x: from.x + dx, y: from.y + dy };
    put(el, Desk.fit(box, areaOf(el.parentElement)));
  }
  function applyLook() {
    const l = A.db.look, root = document.documentElement, dark = l.mode === "dark" || (l.mode !== "light" && !matchMedia("(prefers-color-scheme: light)").matches);
    root.dataset.mode = dark ? "dark" : "light";
    root.dataset.surface = l.surface === "glass" ? "glass" : "solid";
    for (const [key, prop] of [["accent", "--accent"], ["second", "--second"], ["ground", "--ground"]]) Core.color(l[key]) ? root.style.setProperty(prop, l[key]) : root.style.removeProperty(prop);
    for (const [key, prop] of [["heading", "--fh"], ["writing", "--fw"], ["interface", "--fu"]]) l[key] ? root.style.setProperty(prop, `"${l[key]}", system-ui, sans-serif`) : root.style.removeProperty(prop);
    const picture = l.picture ? Store.backgroundUrl(l.picture) : "";
    document.body.style.backgroundImage = picture ? `linear-gradient(var(--veil), var(--veil)), url("${picture}")` : "";
  }

  // ---- cards, tabs ----
  function open(id) {
    if (!find(id)) return;
    $("box").open && $("box").close();
    change(() => {
      let t = tab();
      if (t.view === "workspace") t.view = null;
      if (t.view) { t = w().tabs.find((x) => !x.view && x.cards.includes(id)) || w().tabs.find((x) => !x.view); if (!t) { t = { id: uid(), name: "", cards: [], view: null, doc: null }; w().tabs.push(t); } A.tab = t.id; }
      A.focus = null; // a card opened from the focused one must not land behind the blur
      if (t.layout?.[id]) t.layout[id].z = Desk.top(t.layout);
      if (!t.cards.includes(id)) { if (t.cards.length === 4) t.cards.shift(); t.cards.push(id); A.fresh = id; }
    }, false);
    past.pop(); // opening a card is not an edit
    render();
    document.querySelector(`[data-pane="${id}"]`)?.scrollIntoView({ block: "nearest" });
  }
  function create(type, title) {
    const name = (title || `New ${type}`).trim();
    const c = Core.card({ id: uid(), type, title: name, updatedAt: now(), createdAt: now(), sections: KINDS[type][1].split(",").map((t) => ({ title: t, text: "" })) });
    change(() => w().cards.push(c), false);
    A.editing.add(c.id);
    $("box").close();
    open(c.id);
  }
  function showView(view) {
    if (view === "home") {
      let t = w().tabs.find((x) => !x.view && !x.cards.length && !x.doc);
      if (!t) w().tabs.push((t = { id: uid(), name: "", cards: [], view: null, doc: null }));
      A.tab = t.id;
    } else if (VIEWS.includes(view)) {
      // one view tab is reused, so the tab strip does not fill up
      let t = w().tabs.find((x) => x.view);
      if (t) t.view = view;
      if (!t) w().tabs.push((t = { id: uid(), name: "", cards: [], view, doc: null }));
      A.tab = t.id; A.board = null;
    }
    save(); render();
  }
  function openDoc(id) {
    let t = tab();
    if (t.view === "workspace") t.view = null;
    if (t.view) { t = w().tabs.find((x) => !x.view) || w().tabs[w().tabs.push({ id: uid(), name: "", cards: [], view: null, doc: null }) - 1]; A.tab = t.id; }
    t.doc = id; t.cards = t.cards.slice(0, 3);
    save(); render();
  }

  // ---- menus and dialogs ----
  function dialog(title, html) {
    $("menu").hidden = true;
    $("box").innerHTML = `<header><h2>${esc(title)}</h2><button data-act="dismiss" aria-label="Close">${Views.icon("close")}</button></header>${html}`;
    $("box").setAttribute("aria-label", title);
    if (!$("box").open) $("box").showModal();
  }
  function menu(at, html) {
    const r = at.getBoundingClientRect(), m = $("menu");
    m.innerHTML = html; m.hidden = false;
    m.style.left = `${Math.max(8, Math.min(r.left, innerWidth - m.offsetWidth - 8))}px`;
    m.style.top = `${Math.max(8, r.bottom + m.offsetHeight + 8 > innerHeight ? r.top - m.offsetHeight - 6 : r.bottom + 6)}px`;
    m.querySelector("button")?.focus();
  }
  function ask(title, value, done, note = "") {
    dialog(title, `<form id="ask">${note ? `<p>${esc(note)}</p>` : ""}<input id="answer" value="${esc(value)}" maxlength="500" aria-label="${esc(title)}" autofocus><button class="main">OK</button></form>`);
    $("ask").onsubmit = (e) => { e.preventDefault(); const v = $("answer").value.trim(); $("box").close(); if (v) done(v); };
  }
  const confirmThen = (title, note, done) => { dialog(title, `<p>${esc(note)}</p><button class="main" id="yes">${esc(title)}</button>`); $("yes").onclick = () => { $("box").close(); done(); }; };
  const newDialog = (name = "") => dialog("New card", `<input id="newname" placeholder="Name (optional)" aria-label="Name" maxlength="120" value="${esc(name)}"><div class="kinds small">${Object.entries(KINDS).map(([k, v]) => `<button data-act="create" data-type="${k}">${Views.icon(k, v[0])}<b>${k}</b></button>`).join("")}</div><button data-act="newfolder">${Views.icon("folder")}New folder instead</button>`);
  function addCardDialog() {
    const open = tab().cards;
    if (open.length + (tab().doc ? 1 : 0) >= 4) return toast("Four panels are open already. Close one first.");
    const rest = items(w()).filter((c) => !open.includes(c.id));
    dialog("Add another card", `<button class="main" data-act="newcard">${Views.icon("plus")}Make a new card</button><input id="pickq" type="search" placeholder="Find a card to open beside this one" aria-label="Find a card" autofocus><div class="results" id="picks">${rest.map((c) => `<button class="row" data-act="open" data-id="${c.id}">${Views.art(c, "thumb")}<span>${esc(c.title)}</span><small>${c.type}</small></button>`).join("") || "<p>Every card is already open.</p>"}</div>`);
  }
  function searchDialog() {
    dialog("Search", `<input id="q" type="search" placeholder="Jump to a card or document" aria-label="Search" autofocus><div id="hits" class="results"></div>`);
    hits("");
  }
  function hits(q) {
    const has = (t) => t.toLowerCase().includes(q.toLowerCase());
    const found = [...items(w()).filter((c) => has([c.title, ...c.aliases, Core.textOf(c)].join(" "))).map((c) => `<button class="row" data-act="open" data-id="${c.id}">${Views.art(c, "thumb")}<span>${esc(c.title)}</span><small>${c.type}</small></button>`), ...w().docs.filter((d) => has(d.title + d.html)).map((d) => `<button class="row" data-act="opendoc" data-id="${d.id}">${Views.icon("writing")}<span>${esc(d.title)}</span><small>document</small></button>`)];
    $("hits").innerHTML = found.slice(0, 12).join("") || "<p>Nothing found.</p>";
  }
  function settings() {
    const l = A.db.look;
    const sel = (key, label, options) => `<label>${label}<select data-look="${key}">${options.map(([v, n]) => `<option value="${v}" ${(l[key] || "") === v ? "selected" : ""}>${n}</option>`).join("")}</select></label>`;
    const fonts = [["", "Default"], ..."Outfit,Work Sans,Literata,Fredoka,Nunito,Georgia,Consolas".split(",").map((f) => [f, f])];
    const col = (key, label, start) => `<label>${label}<input type="color" data-look="${key}" value="${Core.color(l[key]) || start}"></label>`;
    dialog("Settings", `<h3>Appearance</h3>${sel("mode", "Mode", [["", "Automatic"], ["dark", "Dark"], ["light", "Light"]])}${sel("surface", "Surfaces", [["", "Solid"], ["glass", "Glass"]])}${sel("picture", "Background picture", [["", "None"], ["space", "Space"], ["forest", "Forest"], ["city", "City"]])}<button data-act="bgupload">Upload a background</button>
      <div class="chips">${[["#7c3aed", "#0891b2", "Violet"], ["#c2410c", "#a16207", "Ember"], ["#047857", "#0e7490", "Grove"], ["#be185d", "#6d28d9", "Rose"], ["#1d4ed8", "#0f766e", "Cobalt"]].map(([a, b, n]) => `<button data-act="preset" data-a="${a}" data-b="${b}"><i class="dot" style="background:${a}"></i>${n}</button>`).join("")}</div>
      ${col("accent", "Accent color", "#7c3aed")}${col("second", "Second color", "#0891b2")}${col("ground", "Page color", "#1c1917")}${sel("heading", "Heading font", fonts)}${sel("writing", "Writing font", fonts)}${sel("interface", "Interface font", fonts)}<button data-act="resetlook">Reset appearance</button>
      ${w() && A.page === "world" ? `<h3>${esc(w().name)}</h3><div class="chips"><button data-act="view" data-view="assets">Assets</button><button data-act="trash">Trash (${w().trash.length})</button><button data-act="export-world" data-id="${w().id}">Export world</button><button data-act="import">Import world</button><button data-act="backup">Backup (copy text)</button><button data-act="restore">Restore a backup</button><button data-act="snapshots">Daily backups</button></div>` : ""}
      <h3>Old design</h3><a class="chip" href="/worlds.html">Open the old app</a>`);
  }
  function trashDialog() {
    dialog("Trash", w().trash.map((c) => `<div class="chips"><span class="chip">${esc(c.title)}</span><button data-act="untrash" data-id="${c.id}">Restore</button><button data-act="purge" data-id="${c.id}">Delete forever</button></div>`).join("") || "<p>The trash is empty.</p>");
  }

  // ---- files: export, import, pictures ----
  function download(name, text, type = "application/json") {
    const a = document.createElement("a");
    a.href = URL.createObjectURL(new Blob([text], { type }));
    a.download = name.replace(/[^\p{L}\p{N} ._-]/gu, "").trim().replace(/\s+/g, "-") || "world";
    a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 4000);
  }
  const failed = (error) => toast(error.message || "That did not work.");
  const replaceWorld = (x) => { const i = A.db.worlds.findIndex((v) => v.id === x.id); if (i < 0) A.db.worlds.unshift(x); else A.db.worlds[i] = x; };
  async function receive(text) {
    let data;
    try { data = JSON.parse(text); } catch { return toast("That is not a world file."); }
    if (!Array.isArray(data?.cards)) return toast("That is not a world file.");
    $("box").close(); toast("Importing…");
    const world = await Store.importWorld(data).catch(failed);
    if (!world) return;
    replaceWorld(world); toast(`Imported ${world.name}`); A.page = "worlds"; render();
  }
  function chooseFile(accept, done, multiple = false) {
    const f = $("file");
    f.value = ""; f.accept = accept; f.multiple = multiple;
    f.onchange = () => [...f.files].forEach(done);
    f.click();
  }
  const PICTURES = "image/png,image/jpeg,image/webp,image/gif";
  // Uploads into the open world, then hands the stored file name on.
  const addPicture = (done, file) => {
    const id = A.worldId;
    const use = (f) => Store.upload(id, f).then((name) => { if (A.worldId === id) done(name); }, failed);
    file ? use(file) : chooseFile(PICTURES, use);
  };
  const addAsset = (file) => addPicture((name) => change(() => w().assets.push(name)), file);
  async function removeAsset(file) {
    if (JSON.stringify([w().cards, w().trash, w().maps]).includes(file)) return toast("A card, map or the trash still uses that picture.");
    await Store.removeImage(A.worldId, file);
    past.length = future.length = 0; // undo must not bring back a picture that no longer exists
    w().assets = w().assets.filter((x) => x !== file);
    render();
  }
  async function backupsDialog() {
    const days = await Store.listBackups(A.worldId);
    dialog("Daily backups", `<p>The server keeps a copy from before the first change of each day.</p>${days.map((day) => `<div class="chips"><span class="chip">${esc(day)}</span><button data-act="rewind" data-day="${esc(day)}">Restore</button></div>`).join("") || "<p>No backups yet.</p>"}`);
  }
  async function rewind(day) {
    await Store.restoreBackup(A.worldId, day);
    replaceWorld(await Store.refresh(A.worldId));
    past.length = future.length = 0; render(); toast(`Restored the copy from ${day}`);
  }
  function exportDoc(d, how) {
    const page = `<!doctype html><meta charset="utf-8"><title>${esc(d.title)}</title><body style="font:12pt/1.6 Georgia,serif;max-width:46em;margin:2em auto"><h1>${esc(d.title)}</h1>${A.clean(d.html)}`;
    if (how === "word") return download(`${d.title}.doc`, page, "application/msword");
    if (how === "pdf") {
      const frame = document.createElement("iframe");
      frame.hidden = true; frame.srcdoc = page; frame.onload = () => { frame.contentWindow.print(); setTimeout(() => frame.remove(), 60000); };
      return document.body.append(frame);
    }
    navigator.clipboard.write([new ClipboardItem({ "text/html": new Blob([page], { type: "text/html" }) })]).then(() => toast("Copied. Paste into Google Docs."), () => toast("The browser would not copy. Use Word instead."));
  }

  // ---- graph and canvas ----
  // A small spring simulation: circles push apart, connections pull, and it cools until you touch it.
  function runGraph() {
    const svg = $("graph"), s = stats(w()), cards = items(w());
    const nodes = new Map(cards.map((c, i) => [c.id, { c, x: Math.cos(i * 2.4) * (90 + i * 22), y: Math.sin(i * 2.4) * (70 + i * 16), vx: 0, vy: 0 }]));
    const all = [...nodes.values()];
    let heat = 1, held = null, running = false;
    const tick = () => {
      for (let i = 0; i < all.length; i++) for (let j = i + 1; j < all.length; j++) {
        const a = all[i], b = all[j], dx = b.x - a.x || 0.1, dy = b.y - a.y || 0.1, d = Math.hypot(dx, dy);
        const push = (Math.min(6, 34000 / (d * d)) + Math.max(0, 175 - d) * 0.05) * heat / d;
        a.vx -= dx * push; a.vy -= dy * push; b.vx += dx * push; b.vy += dy * push;
      }
      for (const l of s.links) {
        const a = nodes.get(l.a), b = nodes.get(l.b), dx = b.x - a.x, dy = b.y - a.y, d = Math.hypot(dx, dy) || 1;
        const pull = (d - 260) * 0.012 * heat / d;
        a.vx += dx * pull; a.vy += dy * pull; b.vx -= dx * pull; b.vy -= dy * pull;
      }
      for (const n of all) {
        n.vx -= n.x * 0.003 * heat; n.vy -= n.y * 0.0045 * heat;
        if (n === held) { n.vx = n.vy = 0; continue; }
        n.x += n.vx *= 0.82; n.y += n.vy *= 0.82;
      }
      heat = held ? Math.max(heat, 0.6) : heat * 0.985;
    };
    for (let i = 0; i < 400; i++) tick();
    svg.innerHTML = s.links.map((l) => `<g class="tie" data-a="${l.a}" data-b="${l.b}"><line/>${l.label ? `<text class="edge">${esc(l.label)}</text>` : ""}</g>`).join("") +
      all.map(({ c }) => { const r = 16 + Math.min(14, s.degree.get(c.id) * 2.5); return `<g class="dotnode" tabindex="0" role="button" aria-label="${esc(c.title)}" data-g="${c.id}" data-act="open" data-id="${c.id}"><circle r="${r + 4}" fill="${Views.tone(c)}"/>${c.cover ? `<clipPath id="k${c.id}"><circle r="${r}"/></clipPath><image href="${Views.src(c.cover)}" x="${-r}" y="${-r}" width="${r * 2}" height="${r * 2}" preserveAspectRatio="xMidYMid slice" clip-path="url(#k${c.id})"/>` : `<circle class="hole" r="${r}"/>`}<text y="${r + 24}">${esc(c.title)}</text></g>`; }).join("");
    const dots = [...svg.querySelectorAll(".dotnode")], ties = [...svg.querySelectorAll(".tie")];
    const paint = () => {
      for (const g of dots) { const n = nodes.get(g.dataset.g); g.setAttribute("transform", `translate(${n.x} ${n.y})`); }
      for (const g of ties) {
        const a = nodes.get(g.dataset.a), b = nodes.get(g.dataset.b), line = g.firstChild;
        line.setAttribute("x1", a.x); line.setAttribute("y1", a.y); line.setAttribute("x2", b.x); line.setAttribute("y2", b.y);
        if (g.lastChild !== line) { g.lastChild.setAttribute("x", (a.x + b.x) / 2); g.lastChild.setAttribute("y", (a.y + b.y) / 2); }
      }
    };
    const run = () => {
      if (!svg.isConnected || (!held && heat < 0.02)) { running = false; return; }
      tick(); paint(); requestAnimationFrame(run);
    };
    const wake = () => { if (!running) { running = true; requestAnimationFrame(run); } };
    const box = {};
    const view = () => svg.setAttribute("viewBox", `${box.x} ${box.y} ${box.w} ${box.h}`);
    svg.zoom = (k) => { box.x += (box.w - box.w / k) / 2; box.y += (box.h - box.h / k) / 2; box.w /= k; box.h /= k; view(); };
    svg.fit = () => {
      const xs = all.map((n) => n.x), ys = all.map((n) => n.y);
      const wide = Math.max(1150, (Math.max(0, ...xs) - Math.min(0, ...xs)) * 1.35), tall = Math.max(760, (Math.max(0, ...ys) - Math.min(0, ...ys)) * 1.35);
      Object.assign(box, { x: (Math.min(0, ...xs) + Math.max(0, ...xs) - wide) / 2, y: (Math.min(0, ...ys) + Math.max(0, ...ys) - tall) / 2, w: wide, h: tall });
      view();
    };
    paint(); svg.fit();
    // On the home page the wheel keeps scrolling the page; hold Ctrl to zoom there.
    svg.onwheel = (e) => { if (!tab().view && !e.ctrlKey) return; e.preventDefault(); svg.zoom(e.deltaY < 0 ? 1.12 : 0.89); };
    const light = (id) => {
      const near = new Set([id, ...s.links.filter((l) => l.a === id || l.b === id).flatMap((l) => [l.a, l.b])]);
      for (const g of dots) g.classList.toggle("dim", !!id && !near.has(g.dataset.g));
      for (const g of ties) g.classList.toggle("dim", !!id && g.dataset.a !== id && g.dataset.b !== id);
    };
    svg.onpointerover = svg.onfocusin = (e) => held || light(e.target.closest("[data-g]")?.dataset.g);
    svg.onpointerleave = () => held || light();
    svg.onpointerdown = (e) => {
      const node = nodes.get(e.target.closest("[data-g]")?.dataset.g);
      const scale = () => 1 / svg.getScreenCTM().a;
      let x = e.clientX, y = e.clientY, moved = 0;
      if (node) { held = node; light(node.c.id); }
      follow((ev) => {
        const dx = (ev.clientX - x) * scale(), dy = (ev.clientY - y) * scale();
        moved += Math.abs(ev.clientX - x) + Math.abs(ev.clientY - y); x = ev.clientX; y = ev.clientY;
        if (node) { node.x += dx; node.y += dy; heat = 1; wake(); paint(); } else { box.x -= dx; box.y -= dy; view(); }
      }, () => { held = null; light(); if (node) wake(); if (moved > 6) A.dragged = true; });
    };
  }
  function follow(move, end) {
    const up = () => { removeEventListener("pointermove", move); removeEventListener("pointerup", up); removeEventListener("pointercancel", up); end?.(); setTimeout(() => (A.dragged = false)); };
    addEventListener("pointermove", move);
    addEventListener("pointerup", up);
    addEventListener("pointercancel", up);
  }
  const canvasNow = () => w().canvases.find((x) => x.id === A.board) || w().canvases[0];
  const mapNow = () => w().maps.find((x) => x.id === A.board) || w().maps[0];
  function wires() {
    const b = canvasNow(), at = (id) => document.querySelector(`.node[data-node="${id}"]`);
    $("wires").innerHTML = b.edges.map((e) => { const x = at(e.a), y = at(e.b); return x && y ? `<line x1="${x.offsetLeft + x.offsetWidth / 2}" y1="${x.offsetTop + 30}" x2="${y.offsetLeft + y.offsetWidth / 2}" y2="${y.offsetTop + 30}"/>` : ""; }).join("");
  }

  // ---- actions ----
  const card = (d) => find(d.id);
  const touch = (c) => (c.updatedAt = now());
  const editCard = (d, fn) => change(() => { const c = card(d); fn(c); touch(c); });
  const swap = (arr, i, j) => { if (arr[i] !== undefined && arr[j] !== undefined) [arr[i], arr[j]] = [arr[j], arr[i]]; };
  const DO = {
    start: () => { A.page = "worlds"; render(); $("main").scrollTop = 0; },
    front: () => { A.page = "landing"; render(); $("main").scrollTop = 0; },
    worlds: () => { A.page = "worlds"; past.length = future.length = 0; render(); },
    enter: async (d) => { const x = await Store.refresh(d.id).catch(failed); if (!x) return; replaceWorld(x); A.worldId = d.id; A.page = "world"; A.tab = null; past.length = future.length = 0; A.filter = { q: "", type: "" }; render(); },
    newworld: () => ask("Name your world", "", async (name) => { const x = await Store.createWorld(name).catch(failed); if (x) { replaceWorld(x); DO.enter(x); } }),
    worldmenu: (d, el) => menu(el, `<button data-act="renameworld" data-id="${d.id}">Rename</button><button data-act="export-world" data-id="${d.id}">Export</button><button data-act="delworld" data-id="${d.id}">Delete</button>`),
    renameworld: (d) => { const x = A.db.worlds.find((v) => v.id === d.id); ask("Rename world", x.name, (name) => Store.renameWorld(x.id, name.slice(0, 80)).then((saved) => { x.name = saved.name; render(); }, failed)); },
    delworld: (d) => { const x = A.db.worlds.find((v) => v.id === d.id); confirmThen("Delete world", `Delete ${x.name}? The server moves it to data/deleted.`, () => Store.deleteWorld(x.id).then(() => { A.db.worlds = A.db.worlds.filter((v) => v !== x); render(); }, failed)); },
    "export-world": (d) => { const x = A.db.worlds.find((v) => v.id === d.id); toast("Preparing export…"); Store.exportWorld(x).then((text) => download(`${x.name}-export.json`, text), failed); },
    import: () => chooseFile(".json,application/json", (f) => (f.size > 200e6 ? toast("That file is too large.") : f.text().then(receive))),
    settings, dismiss: () => $("box").close(), search: searchDialog,
    undo: () => travel(past, future), redo: () => travel(future, past),
    workspace: () => toDesk(),
    view: (d) => { $("box").close(); showView(d.view); },
    tab: (d) => { A.tab = d.id; A.board = null; render(); },
    newtab: () => { const t = { id: uid(), name: "", cards: [], view: null, doc: null }; w().tabs.push(t); A.tab = t.id; save(); render(); },
    closetab: (d) => { w().tabs = w().tabs.filter((t) => t.id !== d.id); save(); render(); },
    open: (d) => open(d.id),
    make: (d) => newDialog(d.name),
    newcard: () => newDialog(),
    create: (d) => create(d.type, $("newname")?.value),
    shut: (d) => { const el = document.querySelector(`[data-pane="${d.id}"]`); el.classList.add("leaving"); setTimeout(() => { tab().cards = tab().cards.filter((x) => x !== d.id); A.editing.delete(d.id); save(); render(); }, 180); },
    edit: (d) => { A.editing.has(d.id) ? A.editing.delete(d.id) : A.editing.add(d.id); render(); },
    cardmenu: (d, el) => menu(el, `${A.focus === d.id ? "" : `<button data-act="focus" data-id="${d.id}">Focus mode</button>`}<button data-act="another">Add another card</button><button data-act="solo" data-id="${d.id}">Show only this card</button><button data-act="split" data-id="${d.id}">Put a document beside it</button><button data-act="layout">Default layout</button><button data-act="trashcard" data-id="${d.id}">Delete card</button>`),
    solo: (d) => { tab().cards = [d.id]; tab().doc = null; save(); render(); },
    split: () => { if (!w().docs.length) return DO.newdoc(); openDoc(tab().doc || w().docs[0].id); },
    shelf: () => { A.shelf = !A.shelf; render(); },
    pull: (d) => {
      const t = tab();
      if (!t.cards.includes(d.id)) return open(d.id);
      t.cards = t.cards.filter((x) => x !== d.id); A.editing.delete(d.id);
      if (!t.cards.length && !t.doc) t.view = "workspace"; // stay here, with the menu still to hand
      save(); render();
    },
    focus: (d) => { $("menu").hidden = true; A.focus = d.id; applyFocus(); },
    unfocus: () => { A.focus = null; applyFocus(); },
    layout: () => { delete tab().layout; save(); render(); },
    trashcard: (d) => change(() => { const c = card(d); w().trash.push(c); w().cards = w().cards.filter((x) => x !== c); for (const t of w().tabs) t.cards = t.cards.filter((x) => x !== c.id); toast(`${c.title} moved to the trash`); }),
    trash: trashDialog,
    untrash: (d) => { change(() => { const c = w().trash.find((x) => x.id === d.id); w().trash = w().trash.filter((x) => x !== c); w().cards.push(c); }); trashDialog(); },
    purge: (d) => confirmThen("Delete forever", "This card cannot be brought back.", () => change(() => (w().trash = w().trash.filter((x) => x.id !== d.id)))),
    cover: (d) => addPicture((uri) => editCard(d, (c) => (c.cover = uri))),
    uncover: (d) => editCard(d, (c) => (c.cover = null)),
    addtext: (d) => editCard(d, (c) => c.sections.push({ id: uid(), title: "", text: "" })),
    addmedia: (d) => editCard(d, (c) => c.sections.push({ id: uid(), kind: "media", title: "Pictures", items: [] })),
    addpic: (d) => addPicture((uri) => editCard(d, (c) => c.sections[d.i].items.push({ file: uri, caption: "" }))),
    unpic: (d) => editCard(d, (c) => c.sections[d.i].items.splice(+d.j, 1)),
    up: (d) => editCard(d, (c) => swap(c.sections, +d.i, +d.i - 1)),
    down: (d) => editCard(d, (c) => swap(c.sections, +d.i, +d.i + 1)),
    cut: (d) => editCard(d, (c) => { c.sections.splice(+d.i, 1); toast("Section removed. Undo brings it back."); }),
    unrelate: (d) => editCard(d, (c) => c.relations.splice(+d.i, 1)),
    unref: (d) => editCard(d, (c) => c.refs.splice(+d.i, 1)),
    newfolder: () => ask("New folder", "", (title) => change(() => w().cards.push(Core.card({ id: uid(), type: "folder", title })))),
    fold: (d) => { A.closed.has(d.id) ? A.closed.delete(d.id) : A.closed.add(d.id); render(); },
    rename: (d) => ask("Rename folder", find(d.id).title, (title) => editCard(d, (c) => (c.title = title))),
    delfolder: (d) => change(() => { w().cards = w().cards.filter((c) => c.id !== d.id); for (const c of w().cards) if (c.folder === d.id) c.folder = null; toast("Folder deleted. Its cards are kept."); }),
    libtype: (d) => { A.filter.type = d.type; showView("library"); },
    tladd: () => { const date = Core.date($("tldate").value), id = $("tlcard").value; if (!date || !id) return toast("Write the date as year, year-month or year-month-day, and choose a card."); editCard({ id }, (c) => (c.date = date)); },
    tlremove: (d) => editCard(d, (c) => (c.date = "")),
    newdoc: () => { const doc = { id: uid(), title: "Untitled document", html: "", updatedAt: now() }; change(() => w().docs.push(doc), false); openDoc(doc.id); },
    opendoc: (d) => { $("box").close(); openDoc(d.id); },
    deldoc: (d) => confirmThen("Delete document", "Undo brings it back while you stay in this world.", () => change(() => { w().docs = w().docs.filter((x) => x.id !== d.id); for (const t of w().tabs) if (t.doc === d.id) t.doc = null; })),
    export: (d, el) => menu(el, [["pdf", "PDF (print, then Save as PDF)"], ["word", "Word (.doc file)"], ["google", "Google Docs (copy, then paste)"]].map(([k, n]) => `<button data-act="exportas" data-id="${d.id}" data-how="${k}">${n}</button>`).join("")),
    exportas: (d) => exportDoc(w().docs.find((x) => x.id === d.id), d.how),
    format: (d) => {
      const [cmd, value] = d.cmd.split(":");
      // shortcut: execCommand is deprecated but every browser still runs it; a real build would use an editor library.
      if (cmd !== "createLink") return document.execCommand(cmd, false, value);
      const range = getSelection().rangeCount && getSelection().getRangeAt(0).cloneRange();
      if (!range || range.collapsed) return toast("Select some text to link first.");
      ask("Link address", "https://", (url) => { if (!Core.url(url)) return toast("Use an address starting with http."); document.querySelector(".paper").focus(); getSelection().removeAllRanges(); getSelection().addRange(range); document.execCommand("createLink", false, url); });
    },
    newmap: () => addPicture((image) => ask("Name this map", "Map", (name) => { const m = { id: uid(), name, image, pins: [] }; A.board = m.id; change(() => w().maps.push(m)); })),
    newcanvas: () => { const c = { id: uid(), name: `Canvas ${w().canvases.length + 1}`, nodes: [], edges: [] }; A.board = c.id; change(() => w().canvases.push(c)); },
    board: (d) => { A.board = d.id; render(); },
    renameboard: () => { const b = $("wires") ? canvasNow() : mapNow(); ask("Rename", b.name, (name) => change(() => (b.name = name))); },
    delboard: () => { const key = $("wires") ? "canvases" : "maps", b = $("wires") ? canvasNow() : mapNow(); confirmThen("Delete board", `Delete ${b.name}? The cards on it are kept.`, () => change(() => (w()[key] = w()[key].filter((x) => x !== b)))); },
    pinopen: (d) => open(d.id),
    unpin: (d) => change(() => (mapNow().pins = mapNow().pins.filter((p) => p.id !== d.id))),
    addnote: () => change(() => canvasNow().nodes.push({ id: uid(), x: 40 + canvasNow().nodes.length * 30, y: 40 + canvasNow().nodes.length * 30, cardId: null, text: "" })),
    unnode: (d) => change(() => { const b = canvasNow(); b.nodes = b.nodes.filter((n) => n.id !== d.id); b.edges = b.edges.filter((e) => e.a !== d.id && e.b !== d.id); }),
    connect: (d) => {
      if (!A.linkFrom) { A.linkFrom = d.id; toast("Now select Connect on another box."); return render(); }
      const a = A.linkFrom; A.linkFrom = null;
      if (a === d.id) return render();
      change(() => canvasNow().edges.push({ a, b: d.id }));
    },
    zoom: (d) => $("graph").zoom(+d.z),
    refit: () => $("graph").fit(),
    another: () => addCardDialog(),
    upload: () => chooseFile("image/png,image/jpeg,image/webp,image/gif", addAsset, true),
    delasset: (d) => confirmThen("Delete picture", "This removes the file and cannot be undone.", () => removeAsset(d.file).catch(failed)),
    bgupload: () => chooseFile(PICTURES, (f) => Store.uploadBackground(f).then((name) => { A.db.look.picture = name; save(); applyLook(); settings(); }, failed)),
    preset: (d) => { Object.assign(A.db.look, { accent: d.a, second: d.b }); save(); applyLook(); settings(); },
    resetlook: () => { A.db.look = {}; save(); applyLook(); settings(); },
    backup: () => { const text = Store.backupText(w()); navigator.clipboard.writeText(text).then(() => toast("Backup copied. Paste it somewhere safe."), () => dialog("Backup", `<textarea readonly aria-label="Backup text">${esc(text)}</textarea>`)); },
    restore: () => { dialog("Restore a backup", `<p>Paste the backup text. It is added as a new world.</p><textarea id="paste" aria-label="Backup text"></textarea><button class="main" id="go">Restore</button>`); $("go").onclick = () => receive($("paste").value); },
    snapshots: () => backupsDialog().catch(failed),
    rewind: (d) => confirmThen("Restore this day", "The current copy is set aside in data/deleted first.", () => rewind(d.day).catch(failed)),
  };

  // A field was edited.
  function field(el) {
    const { f, id, i, j } = el.dataset, v = el.value;
    if (f === "dtitle") return change(() => (w().docs.find((d) => d.id === id).title = v.slice(0, 120) || "Untitled document"), false);
    if (f === "note") return change(() => (canvasNow().nodes.find((n) => n.id === id).text = v), false);
    if (f === "ref" && !Core.url(v)) return toast("Use an address starting with http.");
    if (f === "date" && v && !Core.date(v)) { toast("Write the date as year, year-month or year-month-day."); return render(); }
    const c = find(id);
    change(() => {
      if (f === "title") c.title = v.trim().slice(0, 120) || c.title;
      else if (f === "aliases") c.aliases = v.split(",").map((s) => s.trim()).filter(Boolean);
      else if (f === "folder") c.folder = v || null;
      else if (f === "date") c.date = Core.date(v);
      else if (f === "stitle") c.sections[i].title = v;
      else if (f === "text") c.sections[i].text = v;
      else if (f === "caption") c.sections[i].items[j].caption = v;
      else if (f === "rlabel") c.relations[i].label = v;
      else if (f === "relate" && v) c.relations.push({ to: v, label: "" });
      else if (f === "ref") c.refs.push(v);
      else if (f === "type") c.type = v;
      else if (f === "icon") c.icon = v || null;
      else if (f === "color") c.color = v;
      touch(c);
    }, ["type", "relate", "ref", "icon", "color", "date", "folder"].includes(f));
  }

  // ---- events ----
  document.addEventListener("click", (e) => {
    if (!e.target.closest("#menu")) $("menu").hidden = true;
    const el = e.target.closest("[data-act]");
    if (el && !A.dragged) { if (el.closest("#menu")) $("menu").hidden = true; DO[el.dataset.act](el.dataset, el); return; }
    const map = e.target.closest(".mapwrap");
    if (map && e.target.tagName === "IMG") {
      const cardId = $("pincard").value;
      if (!cardId) return toast("Choose the card to pin first.");
      const r = e.target.getBoundingClientRect();
      change(() => mapNow().pins.push({ id: uid(), cardId, x: (e.clientX - r.left) / r.width, y: (e.clientY - r.top) / r.height }));
    }
  });
  document.addEventListener("change", (e) => {
    const el = e.target;
    if (el.dataset.f) return field(el);
    if (el.dataset.look) { A.db.look[el.dataset.look] = el.value; save(); return applyLook(); }
    if (el.id === "nodecard" && el.value) change(() => canvasNow().nodes.push({ id: uid(), x: 60 + canvasNow().nodes.length * 40, y: 60 + canvasNow().nodes.length * 30, cardId: el.value, text: "" }));
  });
  document.addEventListener("input", (e) => {
    if (e.target.id === "q") hits(e.target.value);
    if (e.target.id === "shelfq") { A.shelfQ = e.target.value; for (const b of document.querySelectorAll(".shelf .row")) b.hidden = !b.textContent.toLowerCase().includes(A.shelfQ.toLowerCase()); }
    if (e.target.id === "pickq") for (const b of $("picks").querySelectorAll(".row")) b.hidden = !b.textContent.toLowerCase().includes(e.target.value.toLowerCase());
    if (e.target.id === "libq") { A.filter.q = e.target.value; const h = document.createElement("div"); h.innerHTML = Views.library(); $("libbody").replaceWith(h.querySelector("#libbody")); }
  });
  document.addEventListener("focusout", (e) => {
    const id = e.target.dataset?.doc;
    if (!id) return;
    const d = w()?.docs.find((x) => x.id === id), html = A.clean(e.target.innerHTML);
    if (d && d.html !== html) change(() => { d.html = html; d.updatedAt = now(); }, false);
  });
  // Keeps the text selected while a toolbar button is pressed.
  document.addEventListener("mousedown", (e) => e.target.closest(".toolbar") && e.preventDefault());
  document.addEventListener("dblclick", (e) => {
    const b = e.target.closest("[data-tab]");
    if (b) ask("Rename tab", b.textContent, (name) => { w().tabs.find((t) => t.id === b.dataset.tab).name = name.slice(0, 40); save(); render(); });
  });
  document.addEventListener("keydown", (e) => {
    if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "k" && A.page === "world") { e.preventDefault(); searchDialog(); }
    if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "z" && !e.target.closest("input,textarea,[contenteditable]")) { e.preventDefault(); e.shiftKey ? DO.redo() : DO.undo(); }
    if (e.key === "Enter" && e.target.id === "q") $("hits").querySelector("button")?.click();
    if (e.key === "Escape") $("menu").hidden = $("peek").hidden = true;
    if ((e.key === "Enter" || e.key === " ") && e.target.matches("g[data-act]")) { e.preventDefault(); DO[e.target.dataset.act](e.target.dataset); }
  });
  // Hover: preview a card, and light up its chords on the home ring.
  document.addEventListener("pointerover", (e) => {
    const node = e.target.closest(".chordnode");
    for (const p of document.querySelectorAll(".chords path")) p.classList.toggle("dim", !!node && p.dataset.a !== node.dataset.id && p.dataset.b !== node.dataset.id);
    const link = e.target.closest(".link[data-id], [data-peek]"), peek = $("peek");
    const c = link && w() && find(link.dataset.id);
    if (!c) return void (peek.hidden = true);
    const r = link.getBoundingClientRect();
    peek.innerHTML = `${c.cover ? Views.art(c) : ""}<b>${esc(c.title)}</b><p>${esc(Core.textOf(c).replace(/\[\[|\]\]/g, "").slice(0, 160) || "Unwritten.")}</p>`;
    peek.hidden = false;
    peek.style.left = `${Math.min(r.left, innerWidth - peek.offsetWidth - 8)}px`;
    peek.style.top = `${r.bottom + peek.offsetHeight + 12 > innerHeight ? r.top - peek.offsetHeight - 8 : r.bottom + 8}px`;
  });
  // Drag cards into folders and into your own order.
  let dragging = null;
  document.addEventListener("dragstart", (e) => {
    const el = e.target.closest?.("[data-drag]");
    if (el) { dragging = { kind: el.dataset.drag, id: el.dataset.id }; e.dataTransfer.setData("text/plain", el.dataset.id); }
  });
  document.addEventListener("dragover", (e) => { if (dragging || (w() && tab().view === "assets")) e.preventDefault(); });
  document.addEventListener("dragend", () => (dragging = null));
  document.addEventListener("drop", (e) => {
    if (e.dataTransfer.files.length) { e.preventDefault(); if (w() && tab().view === "assets") [...e.dataTransfer.files].forEach(addAsset); return; }
    if (!dragging) return;
    e.preventDefault();
    const { kind, id } = dragging;
    dragging = null;
    const folder = e.target.closest("[data-folder]"), over = e.target.closest("[data-drag='card']")?.dataset.id;
    if (!folder && !over) return;
    change(() => {
      const c = find(id);
      c.folder = over ? find(over).folder : folder.dataset.folder || null;
      if (over && over !== id) { w().cards.splice(w().cards.indexOf(c), 1); w().cards.splice(w().cards.indexOf(find(over)), 0, c); w().cards.filter((x) => x.folder === c.folder).forEach((x, i) => (x.position = i)); }
    });
  });
  // Open cards are moved by their top bar and resized by the corner, or with the arrow keys.
  document.addEventListener("pointerdown", (e) => {
    const el = e.target.closest(".panes > .pane");
    if (!el || !free.matches || e.button) return;
    const resize = Boolean(e.target.closest(".sizer"));
    const held = resize || (e.target.closest(".pane > header") && !e.target.closest("button, input, select, a"));
    // whatever is picked up or clicked comes to the front
    if (held || tab().layout) el.style.zIndex = 1 + Math.max(...panes().map((p) => boxOf(p).z));
    if (!held) return tab().layout && keepLayout();
    e.preventDefault();
    const from = boxOf(el), x = e.clientX, y = e.clientY;
    let moved = false;
    follow((ev) => { moved = true; shape(el, from, { resize, dx: ev.clientX - x, dy: ev.clientY - y }); }, () => moved && keepLayout());
  });
  const ARROWS = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] };
  const NUDGE = 24;
  document.addEventListener("keydown", (e) => {
    const arrow = ARROWS[e.key];
    if (!arrow || !free.matches || !e.target.matches(".pane > header, .sizer")) return;
    e.preventDefault();
    const el = e.target.closest(".pane");
    shape(el, boxOf(el), { resize: e.shiftKey || e.target.matches(".sizer"), dx: arrow[0] * NUDGE, dy: arrow[1] * NUDGE });
    keepLayout();
  });
  addEventListener("resize", () => w() && A.page === "world" && arrange());
  document.addEventListener("keydown", (e) => { if (e.key === "Escape" && A.focus && !$("box").open) DO.unfocus(); });
  // The bottom bar slides away, and comes back when the mouse goes to the bottom edge.
  const DOCK_SHOWS = 30, DOCK_HIDES = 120;
  if (matchMedia("(hover: hover) and (pointer: fine)").matches) {
    addEventListener("pointermove", (e) => {
      const fromBottom = innerHeight - e.clientY;
      if (e.buttons) return; // not while dragging or resizing a card
      if (fromBottom <= DOCK_SHOWS) $("dock").classList.remove("away");
      else if (fromBottom > DOCK_HIDES) $("dock").classList.add("away");
    });
  }
  // Canvas boxes are moved with the pointer.
  document.addEventListener("pointerdown", (e) => {
    const grip = e.target.closest("[data-drag='node']");
    if (!grip) return;
    e.preventDefault();
    const el = grip.closest(".node"), x = e.clientX, y = e.clientY, left = el.offsetLeft, top = el.offsetTop;
    let moved = false;
    follow((ev) => { moved = true; el.style.left = `${Math.max(0, left + ev.clientX - x)}px`; el.style.top = `${Math.max(0, top + ev.clientY - y)}px`; wires(); },
      () => moved && change(() => Object.assign(canvasNow().nodes.find((n) => n.id === el.dataset.node), { x: el.offsetLeft, y: el.offsetTop }), false));
  });
  matchMedia("(prefers-color-scheme: light)").addEventListener("change", applyLook);

  A.render = render;
  A.init = (db) => { A.db = db; applyLook(); render(); };
  return A;
})();
