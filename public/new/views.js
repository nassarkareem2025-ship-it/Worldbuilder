// Everything that turns data into HTML. It reads App.db and never changes it.
const Views = (() => {
  const { KINDS, esc, items, textOf, mentions, stats, dateKey } = Core;
  const src = (f) => Store.src(f);
  const w = () => App.world();
  const find = (id) => w().cards.find((c) => c.id === id);
  const PATHS = {
    home: "M4 11l8-7 8 7v9h-5v-6H9v6H4z", workspace: "M3 5h8v14H3zM13 5h8v14h-8z", library: "M4 4h7v7H4zM13 4h7v7h-7zM4 13h7v7H4zM13 13h7v7h-7z", graph: "M6 6a2 2 0 1 0 .1 0M18 8a2 2 0 1 0 .1 0M10 18a2 2 0 1 0 .1 0M8 7l8 1M7 8l3 8M17 10l-6 7",
    timeline: "M4 12h16M8 9v6M16 9v6", maps: "M3 6l6-2 6 2 6-2v14l-6 2-6-2-6 2zM9 4v14M15 6v14", canvas: "M4 4h8v6H4zM14 14h6v6h-6zM8 10v7h6", writing: "M4 20h4L19 9l-4-4L4 16zM13 7l4 4",
    assets: "M4 5h16v14H4zM4 16l5-5 4 4 3-3 4 4", plus: "M12 5v14M5 12h14", search: "M11 4a7 7 0 1 0 0 14a7 7 0 0 0 0-14M20 20l-4-4", gear: "M4 7h16M4 17h16M9 4v6M15 14v6",
    close: "M6 6l12 12M18 6L6 18", more: "M5 12h.1M12 12h.1M19 12h.1", undo: "M9 7L4 12l5 5M4 12h11a5 5 0 0 1 0 10", redo: "M15 7l5 5-5 5M20 12H9a5 5 0 0 0 0 10", folder: "M3 6h6l2 3h10v10H3z",
  };
  const icon = (name, c) => `<svg class="ico" viewBox="0 0 24 24" aria-hidden="true"${c ? ` style="color:${c}"` : ""}><path d="${PATHS[name] || KINDS[name]?.[2] || KINDS.note[2]}"/></svg>`;
  const tone = (c) => c.color || KINDS[c.type]?.[0] || "#facc15";
  const art = (c, cls = "art") => (c.cover ? `<img class="${cls}" src="${src(c.cover)}" alt="" loading="lazy">` : `<span class="${cls} blankart" style="--c:${tone(c)}">${icon(c.icon || c.type)}</span>`);
  const ago = (t) => {
    const s = (Date.now() - new Date(t)) / 1000;
    if (!(s >= 0)) return "";
    return s < 3600 ? `${Math.max(1, Math.floor(s / 60))} min ago` : s < 86400 ? `${Math.floor(s / 3600)} h ago` : `${Math.floor(s / 86400)} days ago`;
  };
  const plural = (n, one, many = `${one}s`) => `${n.toLocaleString()} ${n === 1 ? one : many}`;
  const rich = (text, self) => mentions(text, items(w())).map((p) => {
    if (!p.mention || p.card?.id === self) return esc(p.text);
    return p.card ? `<button class="link" data-act="open" data-id="${p.card.id}">${esc(p.text)}</button>` : `<button class="link new" data-act="make" data-name="${esc(p.text)}" title="Not created yet. Select to create it.">${esc(p.text)}</button>`;
  }).join("");

  // ---- the signature: every card on a ring, every connection a chord ----
  function chord(s) {
    const cards = items(w()).sort((a, b) => a.type.localeCompare(b.type));
    const at = new Map(cards.map((c, i) => { const a = (i / cards.length) * 6.2832 - 1.5708; return [c.id, [Math.cos(a), Math.sin(a), a]]; }));
    const lines = s.links.map((l) => { const [x1, y1] = at.get(l.a), [x2, y2] = at.get(l.b); return `<path data-a="${l.a}" data-b="${l.b}" d="M${x1 * 190} ${y1 * 190}Q0 0 ${x2 * 190} ${y2 * 190}" style="stroke:${tone(find(l.a))}"/>`; }).join("");
    const nodes = cards.map((c) => {
      const [x, y, a] = at.get(c.id), flip = x < 0, deg = (a * 180) / Math.PI + (flip ? 180 : 0);
      const label = cards.length <= 28 ? `<text transform="rotate(${deg})" x="${flip ? -208 : 208}" y="4" text-anchor="${flip ? "end" : "start"}">${esc(c.title.length > 18 ? `${c.title.slice(0, 17)}…` : c.title)}</text>` : "";
      return `<g class="chordnode" tabindex="0" role="button" aria-label="${esc(c.title)}, ${plural(s.degree.get(c.id), "connection")}" data-act="open" data-id="${c.id}">${label}<circle cx="${x * 190}" cy="${y * 190}" r="${5 + Math.min(8, s.degree.get(c.id))}" fill="${tone(c)}"/></g>`;
    }).join("");
    return `<svg class="chord" viewBox="-355 -355 710 710"><g class="chords">${lines}</g>${nodes}</svg>`;
  }

  const tile = (cls, title, body) => `<section class="tile ${cls}">${title ? `<h2>${title}</h2>` : ""}${body}</section>`;
  const figure = (n, label) => `<section class="tile figure"><b data-count="${n}">${n.toLocaleString()}</b><span>${label}</span></section>`;
  const cardRow = (c, meta) => `<button class="row" data-act="open" data-id="${c.id}">${art(c, "thumb")}<span>${esc(c.title)}</span><small>${esc(meta)}</small></button>`;

  function home() {
    const cards = items(w());
    if (!cards.length) return `<div class="wrap homepage"><h1>${esc(w().name)} is empty</h1><p class="lede">Begin with one of these. Each comes with sections you can fill in, rename or delete.</p><div class="kinds">${Object.entries(KINDS).map(([k, v]) => `<button data-act="create" data-type="${k}">${icon(k, v[0])}<b>${k}</b><small>${esc(v[1].split(",").slice(0, 3).join(", ") || "An open page")}</small></button>`).join("")}</div></div>`;
    const s = stats(w());
    const done = s.sections ? Math.round((s.filled / s.sections) * 100) : 0;
    const max = Math.max(...Object.values(s.by));
    const bars = Object.entries(s.by).sort((a, b) => b[1] - a[1]).map(([k, n]) => `<button class="bar" data-act="libtype" data-type="${k}"><span>${k}</span><i style="width:${(n / max) * 100}%;background:${KINDS[k][0]}"></i><b>${n}</b></button>`).join("");
    const recent = [...cards].sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
    const last = recent.find((c) => c.cover) || recent[0];
    const loose = [...s.missing.map((n) => `<button class="chip" data-act="make" data-name="${esc(n)}">Create “${esc(n)}”</button>`), ...s.orphans.map((c) => `<button class="chip" data-act="open" data-id="${c.id}">${esc(c.title)} has no connections</button>`)].join("");
    return `<div class="wrap homepage">
      <div class="homehead"><h1>${esc(w().name)}</h1><div class="quick"><button class="main" data-act="newcard">${icon("plus")}New card</button><button data-act="newdoc">${icon("writing")}New document</button><button data-act="view" data-view="graph">${icon("graph")}Open graph</button></div></div>
      <div class="bento">
        ${tile("web", "How it all connects", chord(s))}
        ${figure(s.cards, s.cards === 1 ? "card" : "cards")}${figure(s.connections, s.connections === 1 ? "connection" : "connections")}
        ${figure(s.words, "words written")}${figure(s.pictures, s.pictures === 1 ? "picture" : "pictures")}
        ${tile("ring", "Sections written", `<div class="donut" style="--p:${done}"><b>${done}%</b></div><p>${s.filled} of ${s.sections}</p>`)}
        <button class="tile resume" data-act="open" data-id="${last.id}">${art(last)}<span><small>Pick up where you left off</small><b>${esc(last.title)}</b><em>${esc(textOf(last).replace(/\[\[|\]\]/g, "").slice(0, 120))}</em></span></button>
        ${tile("types", "What it is made of", bars)}
        ${tile("top", "Most connected", s.top.map(([c, n]) => cardRow(c, plural(n, "line"))).join(""))}
        ${tile("facts", "Odds and ends", `<dl><dt>Connections per card</dt><dd>${s.average.toFixed(1)}</dd><dt>Longest card</dt><dd>${esc(s.longest.title)}</dd><dt>Documents</dt><dd>${s.docs}</dd><dt>Other names (aliases)</dt><dd>${s.aliases}</dd><dt>Folders</dt><dd>${s.folders}</dd><dt>Dated on the timeline</dt><dd>${s.dated}</dd><dt>Map pins</dt><dd>${s.pins}</dd><dt>Unlinked cards</dt><dd>${s.orphans.length}</dd></dl>`)}
        ${tile("recent", "Recent", recent.slice(0, 6).map((c) => cardRow(c, ago(c.updatedAt) || c.type)).join(""))}
        ${tile("loose", "Loose ends", loose || "<p>Everything is tied up.</p>")}
        ${tile("map", "Your world as a graph", `<p class="meta">Drag any circle and the rest follow. Select one to open it.</p>${graphBox()}`)}
      </div></div>`;
  }

  const graphBox = () => `<div class="chips"><button data-act="zoom" data-z="1.25">Zoom in</button><button data-act="zoom" data-z="0.8">Zoom out</button><button data-act="refit">Fit all</button></div><svg id="graph" role="group" aria-label="Graph of cards and their connections"></svg>`;

  function cardBody(c) {
    const all = items(w());
    const s = stats(w());
    const near = s.links.filter((l) => l.a === c.id || l.b === c.id).map((l) => [find(l.a === c.id ? l.b : l.a), l.label]);
    const inbound = all.filter((o) => o.id !== c.id && mentions(textOf(o), all).some((m) => m.card?.id === c.id));
    const missing = mentions(textOf(c), all).filter((m) => m.mention && !m.card);
    const chips = (title, html) => (html ? `<h3>${title}</h3><div class="chips">${html}</div>` : "");
    const goto = (o, label) => `<button class="chip" data-act="open" data-id="${o.id}">${esc(o.title)}${label ? ` <small>${esc(label)}</small>` : ""}</button>`;
    const sections = c.sections.map((x) => {
      const head = x.title ? `<h3>${esc(x.title)}</h3>` : "";
      if (x.kind === "media") return `${head}<div class="media">${x.items.map((i) => `<figure><img src="${src(i.file)}" alt="${esc(i.caption)}" loading="lazy"><figcaption>${esc(i.caption)}</figcaption></figure>`).join("")}</div>`;
      return `${head}<div class="prose">${x.text.trim() ? rich(x.text, c.id) : `<button class="blank" data-act="edit" data-id="${c.id}">Unwritten. Select to write.</button>`}</div>`;
    }).join("");
    return `${sections}
      ${chips("Relationships", c.relations.map((r) => (find(r.to) ? goto(find(r.to), r.label) : "")).join(""))}
      ${chips("Mentioned in", inbound.map((o) => goto(o)).join(""))}
      ${chips("Connected to", near.filter(([o, l]) => l || !inbound.includes(o)).map(([o, l]) => goto(o, l)).join(""))}
      ${chips("Mentioned here but not created yet", missing.map((m) => `<button class="chip dashed" data-act="make" data-name="${esc(m.text)}">${esc(m.text)}</button>`).join(""))}
      ${chips("Links", c.refs.map((u) => `<a class="chip" href="${esc(u)}" target="_blank" rel="noopener noreferrer">${esc(u.replace(/^https?:\/\//, "").slice(0, 40))}</a>`).join(""))}`;
  }

  function cardForm(c) {
    const all = items(w());
    const f = (field, extra = "") => `data-f="${field}" data-id="${c.id}" ${extra}`;
    const folders = w().cards.filter((x) => x.type === "folder");
    return `<label>Type<select ${f("type")}>${Object.keys(KINDS).map((k) => `<option ${k === c.type ? "selected" : ""}>${k}</option>`).join("")}</select></label>
      <label>Aliases, separated by commas<input ${f("aliases")} value="${esc(c.aliases.join(", "))}"></label>
      <label>Folder<select ${f("folder")}><option value="">No folder</option>${folders.map((x) => `<option value="${x.id}" ${x.id === c.folder ? "selected" : ""}>${esc(x.title)}</option>`).join("")}</select></label>
      <label>Date (year, year-month or year-month-day)<input ${f("date")} value="${esc(c.date)}"></label>
      <div class="chips"><label>Icon<select ${f("icon")}><option value="">Default</option>${Object.keys(KINDS).map((k) => `<option ${k === c.icon ? "selected" : ""}>${k}</option>`).join("")}</select></label><label>Color<input type="color" ${f("color")} value="${tone(c)}"></label><button data-act="cover" data-id="${c.id}">${c.cover ? "Change cover" : "Add cover"}</button>${c.cover ? `<button data-act="uncover" data-id="${c.id}">Remove cover</button>` : ""}</div>
      ${c.sections.map((x, i) => `<fieldset><div class="chips"><input ${f("stitle", `data-i="${i}"`)} value="${esc(x.title)}" aria-label="Section title" placeholder="Section title"><button data-act="up" data-id="${c.id}" data-i="${i}">Move up</button><button data-act="down" data-id="${c.id}" data-i="${i}">Move down</button><button data-act="cut" data-id="${c.id}" data-i="${i}">Remove</button></div>
        ${x.kind === "media" ? `<div class="media">${x.items.map((m, j) => `<figure><img src="${src(m.file)}" alt=""><input ${f("caption", `data-i="${i}" data-j="${j}"`)} value="${esc(m.caption)}" placeholder="Caption" aria-label="Caption"><button data-act="unpic" data-id="${c.id}" data-i="${i}" data-j="${j}">Remove picture</button></figure>`).join("")}</div><button data-act="addpic" data-id="${c.id}" data-i="${i}">Add picture</button>` : `<textarea ${f("text", `data-i="${i}"`)} aria-label="${esc(x.title || "Text")}" placeholder="Write. Names of cards link themselves; [[brackets]] mark one to create later.">${esc(x.text)}</textarea>`}</fieldset>`).join("")}
      <div class="chips"><button data-act="addtext" data-id="${c.id}">Add section</button><button data-act="addmedia" data-id="${c.id}">Add picture section</button></div>
      <h3>Relationships</h3>${c.relations.map((r, i) => `<div class="chips"><span class="chip">${esc(find(r.to)?.title || "Deleted card")}</span><input ${f("rlabel", `data-i="${i}"`)} value="${esc(r.label)}" placeholder="Relationship" aria-label="Relationship"><button data-act="unrelate" data-id="${c.id}" data-i="${i}">Remove</button></div>`).join("")}
      <select ${f("relate")} aria-label="Add a relationship"><option value="">Add a relationship with…</option>${all.filter((o) => o.id !== c.id).map((o) => `<option value="${o.id}">${esc(o.title)}</option>`).join("")}</select>
      <h3>Reference links</h3>${c.refs.map((u, i) => `<div class="chips"><span class="chip">${esc(u)}</span><button data-act="unref" data-id="${c.id}" data-i="${i}">Remove</button></div>`).join("")}<input ${f("ref")} placeholder="https://example.com" aria-label="Add a link">`;
  }

  const sizer = `<button class="sizer" aria-label="Resize: arrow keys"></button>`;
  function pane(c, tab) {
    const editing = App.editing.has(c.id);
    return `<article class="pane ${App.fresh === c.id ? "fresh" : ""}" data-pane="${c.id}">
      <header tabindex="0" aria-label="${esc(c.title)}: arrow keys move, Shift and arrow keys resize">${icon(c.icon || c.type, tone(c))}<small>${c.type}</small><span class="gap"></span>
        <button class="${editing ? "main" : ""}" data-act="edit" data-id="${c.id}">${editing ? "Done" : "Edit"}</button><button data-act="cardmenu" data-id="${c.id}" aria-label="Card options">${icon("more")}</button><button data-act="shut" data-id="${c.id}" aria-label="Close card">${icon("close")}</button></header>
      <div class="scroll">${c.cover ? `<img class="cover" src="${src(c.cover)}" alt="">` : ""}${editing ? `<input class="title" data-f="title" data-id="${c.id}" value="${esc(c.title)}" aria-label="Title">` : `<h1 class="title">${esc(c.title)}</h1>`}
      ${!editing && c.aliases.length ? `<p class="meta">Also called ${esc(c.aliases.join(", "))}</p>` : ""}${!editing && c.date ? `<p class="meta">Dated ${esc(c.date)}</p>` : ""}
      ${editing ? cardForm(c) : cardBody(c)}</div>${sizer}</article>`;
  }

  const TOOLS = [["formatBlock:p", "Text"], ["formatBlock:h1", "H1"], ["formatBlock:h2", "H2"], ["formatBlock:h3", "H3"], ["formatBlock:blockquote", "Quote"], ["insertUnorderedList", "• List"], ["insertOrderedList", "1. List"], ["bold", "Bold"], ["italic", "Italic"], ["underline", "Underline"], ["strikeThrough", "Strike"], ["createLink", "Link"], ["removeFormat", "Clear"], ["undo", "Undo"], ["redo", "Redo"]];
  function doc(d) {
    const found = mentions(d.html.replace(/<[^>]+>/g, " "), items(w())).filter((m) => m.card);
    const linked = [...new Map(found.map((m) => [m.card.id, m.card])).values()];
    return `<article class="pane doc" data-pane="doc"><header tabindex="0" aria-label="Document: arrow keys move, Shift and arrow keys resize"><span class="handle" aria-hidden="true">⠿</span><input class="title" data-f="dtitle" data-id="${d.id}" value="${esc(d.title)}" aria-label="Document title"><button data-act="export" data-id="${d.id}">Export</button><button data-act="deldoc" data-id="${d.id}">Delete</button></header>
      <div class="toolbar">${TOOLS.map(([cmd, label]) => `<button data-act="format" data-cmd="${cmd}">${label}</button>`).join("")}</div>
      <div class="scroll"><div class="paper" contenteditable="true" data-doc="${d.id}" role="textbox" aria-multiline="true" aria-label="Document text">${App.clean(d.html) || "<p><br></p>"}</div>
      ${linked.length ? `<h3>Cards in this document</h3><div class="chips">${linked.map((c) => `<button class="chip" data-act="open" data-id="${c.id}">${esc(c.title)}</button>`).join("")}</div>` : ""}</div>${sizer}</article>`;
  }

  const newButton = () => `<button class="main" data-act="newcard">${icon("plus")}New card or folder</button>`;
  // The workspace with nothing in it: ways to get something onto it.
  function nothingOpen() {
    const recent = items(w()).sort((a, b) => b.updatedAt.localeCompare(a.updatedAt)).slice(0, 5);
    const missing = recent.length ? stats(w()).missing.slice(0, 6) : [];
    return `<div class="wrap nothing"><h1>Nothing open yet</h1><p class="lede">Pick something to work on.</p>
      <div class="chips">${newButton()}<button data-act="newdoc">${icon("writing")}New document</button><button data-act="view" data-view="library">${icon("library")}Browse the Library</button></div>
      ${recent.length ? tile("recent", "Pick up where you left off", recent.map((c) => cardRow(c, ago(c.updatedAt) || c.type)).join("")) : ""}
      ${missing.length ? tile("loose", "Mentioned but not written yet", `<div class="chips">${missing.map((n) => `<button class="chip dashed" data-act="make" data-name="${esc(n)}">${esc(n)}</button>`).join("")}</div>`) : ""}</div>`;
  }

  // The side menu: every card in the world, pressed when it is in this workspace.
  function shelf(tab) {
    const q = App.shelfQ.toLowerCase();
    const row = (c) => {
      const open = tab.cards.includes(c.id);
      return `<button class="row" data-act="pull" data-id="${c.id}" aria-pressed="${open}" ${c.title.toLowerCase().includes(q) ? "" : "hidden"}>${art(c, "thumb")}<span>${esc(c.title)}</span><small aria-hidden="true">${open ? "−" : "+"}</small></button>`;
    };
    const handle = `<button class="shelftab" data-act="shelf" aria-expanded="${App.shelf}" aria-label="${App.shelf ? "Hide" : "Show"} the card menu">${icon("library")}<span>Cards</span></button>`;
    if (!App.shelf) return handle;
    const cards = items(w()).sort((a, b) => a.title.localeCompare(b.title));
    return `${handle}<aside class="shelf" aria-label="Cards"><input type="search" id="shelfq" placeholder="Find a card" aria-label="Find a card" value="${esc(App.shelfQ)}"><div class="shelflist">${cards.map(row).join("") || "<p>No cards yet.</p>"}</div></aside>`;
  }

  function workspace(tab) {
    const cards = tab.cards.map(find).filter(Boolean);
    const d = w().docs.find((x) => x.id === tab.doc);
    if (!cards.length && !d) return tab.view === "workspace" ? `<div class="desk">${shelf(tab)}${nothingOpen()}</div>` : home();
    return `<div class="desk">${shelf(tab)}<div class="panes n${cards.length + (d ? 1 : 0)}">${cards.map((c) => pane(c, tab)).join("")}${d ? doc(d) : ""}</div></div>`;
  }

  function library() {
    const q = App.filter.q.toLowerCase(), type = App.filter.type;
    const shown = (c) => (!type || c.type === type) && (!q || [c.title, ...c.aliases].join(" ").toLowerCase().includes(q));
    const box = (c) => `<button class="gcard" draggable="true" data-drag="card" data-id="${c.id}" data-act="open" data-peek="${c.id}" style="--c:${tone(c)}">${art(c)}<b>${esc(c.title)}</b><small>${c.type}</small></button>`;
    const folders = w().cards.filter((c) => c.type === "folder");
    const loose = items(w()).filter((c) => shown(c) && !folders.some((f) => f.id === c.folder));
    const groups = folders.map((f) => {
      const inside = items(w()).filter((c) => c.folder === f.id && shown(c));
      const open = !App.closed.has(f.id);
      return `<section class="folder" data-folder="${f.id}"><header><button data-act="fold" data-id="${f.id}" aria-expanded="${open}">${icon("folder", f.color || "#facc15")}${esc(f.title)} <small>${inside.length}</small></button><button data-act="rename" data-id="${f.id}">Rename</button><button data-act="delfolder" data-id="${f.id}">Delete folder</button></header>${open ? `<div class="gallery">${inside.map(box).join("") || "<p>Drag cards here.</p>"}</div>` : ""}</section>`;
    }).join("");
    return `<div class="wrap"><div class="homehead"><h1>Library</h1><div class="quick"><button class="main" data-act="newcard">${icon("plus")}New card</button><button data-act="newfolder">${icon("folder")}New folder</button></div></div>
      <div class="chips"><input type="search" id="libq" placeholder="Search titles and aliases" aria-label="Search cards" value="${esc(App.filter.q)}"><button class="chip ${type ? "" : "on"}" data-act="libtype" data-type="">All</button>${[...new Set(items(w()).map((c) => c.type))].map((k) => `<button class="chip ${k === type ? "on" : ""}" data-act="libtype" data-type="${k}">${k}</button>`).join("")}</div>
      <div id="libbody">${groups}<div class="gallery" data-folder="">${loose.map(box).join("")}</div></div></div>`;
  }

  function graph() {
    return `<div class="wrap full"><h1>Graph</h1><p class="lede">Drag a circle and the rest follow. Drag the background to move around, scroll to zoom, and select a circle to open it.</p>${graphBox()}</div>`;
  }
  function timeline() {
    const rows = items(w()).filter((c) => c.date).sort((a, b) => dateKey(a.date) - dateKey(b.date) || a.title.localeCompare(b.title));
    return `<div class="wrap"><h1>Timeline</h1><div class="chips"><input id="tldate" placeholder="year-month-day" aria-label="Date to add"><select id="tlcard" aria-label="Card to date"><option value="">Choose a card…</option>${items(w()).filter((c) => !c.date).map((c) => `<option value="${c.id}">${esc(c.title)}</option>`).join("")}</select><button class="main" data-act="tladd">Add to timeline</button></div>
      <ol class="line">${rows.map((c) => `<li style="--c:${tone(c)}"><input data-f="date" data-id="${c.id}" value="${esc(c.date)}" aria-label="Date of ${esc(c.title)}">${cardRow(c, c.type)}<button data-act="tlremove" data-id="${c.id}" aria-label="Take ${esc(c.title)} off the timeline">${icon("close")}</button></li>`).join("") || "<p>No dates yet. Type a date above and choose a card.</p>"}</ol></div>`;
  }
  const boardBar = (kind, all, current) => `<div class="chips">${all.map((b) => `<button class="chip ${b === current ? "on" : ""}" data-act="board" data-id="${b.id}">${esc(b.name)}</button>`).join("")}<button data-act="new${kind}">New ${kind}</button>${current ? `<button data-act="renameboard">Rename</button><button data-act="delboard">Delete ${kind}</button>` : ""}</div>`;
  const pickCard = (id, label) => `<select id="${id}" aria-label="${label}"><option value="">${label}…</option>${items(w()).map((c) => `<option value="${c.id}">${esc(c.title)}</option>`).join("")}</select>`;
  function maps() {
    const m = w().maps.find((x) => x.id === App.board) || w().maps[0];
    return `<div class="wrap full"><h1>Maps</h1>${boardBar("map", w().maps, m)}${m ? `<div class="chips">${pickCard("pincard", "Choose the card to pin")}<span>then select the spot on the map</span></div><div class="mapwrap" data-map="${m.id}"><img src="${src(m.image)}" alt="Map: ${esc(m.name)}">${m.pins.map((p) => { const c = find(p.cardId); return c ? `<span class="pin" style="left:${p.x * 100}%;top:${p.y * 100}%" data-node="${p.id}"><button data-act="pinopen" data-id="${c.id}">${esc(c.title)}</button><button data-act="unpin" data-id="${p.id}" aria-label="Remove pin for ${esc(c.title)}">${icon("close")}</button></span>` : ""; }).join("")}</div>` : `<p class="lede">Upload a picture to make your first map, then pin cards to it.</p>`}</div>`;
  }
  function canvas() {
    const b = w().canvases.find((x) => x.id === App.board) || w().canvases[0];
    if (!b) return `<div class="wrap full"><h1>Canvas</h1>${boardBar("canvas", [], null)}<p class="lede">A free board for cards, notes and the lines between them.</p></div>`;
    const node = (n) => {
      const c = n.cardId && find(n.cardId);
      return `<div class="node ${App.linkFrom === n.id ? "on" : ""}" data-node="${n.id}" style="left:${n.x}px;top:${n.y}px"><div class="grip" data-drag="node">${c ? art(c) : ""}<b>${c ? esc(c.title) : n.cardId ? "Deleted card" : "Note"}</b></div>${n.cardId ? "" : `<textarea data-f="note" data-id="${n.id}" aria-label="Note">${esc(n.text)}</textarea>`}<div class="chips">${c ? `<button data-act="open" data-id="${c.id}">Open</button>` : ""}<button data-act="connect" data-id="${n.id}">${App.linkFrom === n.id ? "Cancel" : "Connect"}</button><button data-act="unnode" data-id="${n.id}">Remove</button></div></div>`;
    };
    return `<div class="wrap full"><h1>Canvas</h1>${boardBar("canvas", w().canvases, b)}<div class="chips">${pickCard("nodecard", "Add card")}<button data-act="addnote">Add note</button></div><div class="board" data-canvas="${b.id}"><svg id="wires"></svg>${b.nodes.map(node).join("")}</div></div>`;
  }
  function assets() {
    const used = new Map();
    const add = (f, by) => f && used.set(f, [...(used.get(f) || []), by]);
    for (const f of w().assets) if (!used.has(f)) used.set(f, []);
    for (const c of items(w())) { add(c.cover, c.title); for (const s of c.sections) for (const i of s.items || []) add(i.file, c.title); }
    for (const m of w().maps) add(m.image, m.name);
    return `<div class="wrap"><div class="homehead"><h1>Assets</h1><button class="main" data-act="upload">Upload images</button></div><p class="lede">Drop pictures anywhere on this page.</p><div class="gallery">${[...used].map(([f, by]) => `<figure class="gcard"><img class="art" src="${src(f)}" alt="" loading="lazy"><small>${by.length ? esc([...new Set(by)].join(", ")) : "Not used"}</small>${by.length ? "" : `<button data-act="delasset" data-file="${esc(f)}">Delete</button>`}</figure>`).join("")}</div></div>`;
  }
  function writing() {
    return `<div class="wrap"><div class="homehead"><h1>Documents</h1><button class="main" data-act="newdoc">${icon("plus")}New document</button></div><div class="gallery">${w().docs.map((d) => `<button class="gcard page" data-act="opendoc" data-id="${d.id}"><b>${esc(d.title)}</b><small>${esc(d.html.replace(/<[^>]+>/g, " ").replace(/&nbsp;/g, " ").slice(0, 180))}</small></button>`).join("") || "<p>No documents yet.</p>"}</div></div>`;
  }

  function landing() {
    const all = App.db.worlds.map(stats), total = (k) => all.reduce((n, x) => n + x[k], 0);
    const art = App.db.worlds.flatMap((x) => x.cards.map((c) => c.cover).filter(Boolean)).slice(0, 9).map(src);
    return Intro.html(art, [[total("cards"), "cards"], [total("connections"), "connections"], [total("words"), "words"]], Object.keys(KINDS));
  }
  function worlds() {
    const all = App.db.worlds.map(stats), total = (k) => all.reduce((n, x) => n + x[k], 0);
    return `<div class="wrap worldspage"><div class="homehead"><h1>Welcome back</h1><div class="quick"><button class="main" data-act="newworld">${icon("plus")}New world</button><button data-act="import">Import a world</button></div></div><div class="totals">${[[App.db.worlds.length, "worlds"], [total("cards"), "cards"], [total("connections"), "connections"], [total("words"), "words written"]].map(([n, l]) => `<div><b data-count="${n}">${n.toLocaleString()}</b><span>${l}</span></div>`).join("")}</div><div class="worlds">${App.db.worlds.map((x, index) => {
      const cover = x.cards.find((c) => c.cover)?.cover, s = stats(x);
      return `<article class="world" style="--i:${index}"><button data-act="enter" data-id="${x.id}">${cover ? `<img src="${src(cover)}" alt="">` : "<span class=\"noart\"></span>"}<b>${esc(x.name)}</b><small>${plural(s.cards, "card")}, ${plural(s.connections, "connection")}, ${plural(s.words, "word")}${ago(x.updatedAt) ? `. Edited ${ago(x.updatedAt)}` : ""}</small></button><button class="dots" data-act="worldmenu" data-id="${x.id}" aria-label="Options for ${esc(x.name)}">${icon("more")}</button></article>`;
    }).join("")}</div></div>`;
  }

  return { src, icon, tone, art, rich, home, workspace, library, graph, timeline, maps, canvas, assets, writing, landing, worlds, plural };
})();
