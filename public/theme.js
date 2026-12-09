// theme.js: appearance settings shared by every page (theme picture, style, mode, colors).
// Choices are saved in this browser's localStorage under "wb-theme".
// Built-in theme pictures live in public/backgrounds/<id>.jpg; uploaded ones in data/backgrounds/.
(() => {
  const KEY = "wb-theme", R = document.documentElement;
  const MAP = { accent: "--accent", bg: "--bg", bg2: "--bg2", panel: "--panel", text: "--text" };
  const LABELS = [["accent", "Accent"], ["bg", "Background start"], ["bg2", "Background end"], ["panel", "Panels"], ["text", "Text"]];
  const PRESETS = [["Teal", "#3aa58f"], ["Green", "#58a74c"], ["Blue", "#4a8fe0"], ["Violet", "#8b6fe0"], ["Rose", "#e0628d"], ["Amber", "#d9962e"]];
  const HEX = /^#[0-9a-f]{6}$/i;
  const FILE = /^[a-f0-9]{16}\.(png|jpg|webp)$/;

  // Each built-in theme has a picture plus a gradient that shows until the picture file exists.
  const BUILTIN = [
    { id: "space", name: "Space", accent: "#5fd0e6", mode: "dark",
      fall: "radial-gradient(35% 45% at 75% 25%,#5b3d8f 0%,transparent 70%),radial-gradient(40% 40% at 20% 80%,#1f4f7a 0%,transparent 70%),radial-gradient(circle at 50% 50%,#0d1230,#05060f)" },
    { id: "forest", name: "Forest", accent: "#8fd19e", mode: "dark",
      fall: "radial-gradient(45% 55% at 30% 20%,#4f7f45 0%,transparent 70%),radial-gradient(40% 50% at 80% 85%,#24483a 0%,transparent 70%),linear-gradient(170deg,#1c3324,#0c1a12)" },
    { id: "city", name: "City", accent: "#ff5c7a", mode: "dark",
      fall: "radial-gradient(60% 30% at 60% 65%,#8a2c45 0%,transparent 70%),linear-gradient(180deg,#140f12,#2b151c 60%,#0f0a0c)" },
  ];

  // Fonts: [name, CSS stack, Google Fonts request or null for fonts already on the computer].
  const FONTS = [
    ["Newsreader", '"Newsreader",Georgia,serif', "Newsreader:wght@400;600"],
    ["Lora", '"Lora",Georgia,serif', "Lora:wght@400;600"],
    ["Merriweather", '"Merriweather",Georgia,serif', "Merriweather:wght@400;700"],
    ["Playfair Display", '"Playfair Display",Georgia,serif', "Playfair+Display:wght@400;600"],
    ["Cinzel", '"Cinzel",Georgia,serif', "Cinzel:wght@400;600"],
    ["Inter", '"Inter",system-ui,sans-serif', "Inter:wght@400;600"],
    ["Space Grotesk", '"Space Grotesk",system-ui,sans-serif', "Space+Grotesk:wght@400;600"],
    ["Orbitron", '"Orbitron",system-ui,sans-serif', "Orbitron:wght@400;600"],
    ["JetBrains Mono", '"JetBrains Mono",ui-monospace,Consolas,monospace', "JetBrains+Mono:wght@400;600"],
    ["System", 'system-ui,-apple-system,"Segoe UI",sans-serif', null],
  ];
  // Which font each part of the page uses: headings and titles, the writing in cards, and buttons/menus.
  const SLOTS = [["fh", "--fh", "Headings", "Newsreader"], ["fw", "--fw", "Writing", "Newsreader"], ["fu", "--fu", "Interface", "System"]];
  const font = (n) => FONTS.find((f) => f[0] === n);
  function loadFonts(names) {
    const fams = [...new Set(names)].map((n) => font(n) && font(n)[2]).filter(Boolean);
    const href = fams.length ? "https://fonts.googleapis.com/css2?" + fams.map((f) => "family=" + f).join("&") + "&display=swap" : "";
    let l = document.getElementById("wbFonts" + (names.length > 3 ? "All" : ""));
    if (!href) { if (l) l.remove(); return; }
    if (!l) { l = document.createElement("link"); l.rel = "stylesheet"; l.id = "wbFonts" + (names.length > 3 ? "All" : ""); document.head.append(l); }
    if (l.getAttribute("href") !== href) l.href = href;
  }

  let t = { style: "solid", mode: "auto", pic: "plain", customs: [] };
  try { Object.assign(t, JSON.parse(localStorage.getItem(KEY) || "{}")); } catch (e) {}
  if (!["solid", "glass"].includes(t.style)) t.style = "glass"; // the old "dusk" style becomes glass
  if (!["auto", "light", "dark"].includes(t.mode)) t.mode = "auto";
  for (const k in MAP) if (t[k] && !HEX.test(t[k])) delete t[k];
  if (!Array.isArray(t.customs)) t.customs = [];
  for (const [k, , , def] of SLOTS) if (!font(t[k])) t[k] = def;
  t.customs = t.customs.filter((c) => c && typeof c.id === "string" && FILE.test(c.file || "") && HEX.test(c.accent || ""));
  const save = () => { try { localStorage.setItem(KEY, JSON.stringify(t)); } catch (e) {} };

  const findTheme = (id) => BUILTIN.find((b) => b.id === id) || t.customs.find((c) => c.id === id) || null;
  const picUrl = (th) => (th.file ? `/custom-backgrounds/${th.file}` : `/backgrounds/${th.id}.jpg`);
  const bgCss = (th) => `url('${picUrl(th)}') center/cover no-repeat${th.fall ? "," + th.fall : ""}`;

  // Picks dark or white text for a given accent color.
  const lum = (h) => {
    const n = parseInt(h.slice(1), 16);
    const f = (v) => { v /= 255; return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; };
    return 0.2126 * f(n >> 16) + 0.7152 * f((n >> 8) & 255) + 0.0722 * f(n & 255);
  };

  function apply() {
    R.dataset.style = t.style;
    if (t.mode === "auto") R.removeAttribute("data-theme"); else R.dataset.theme = t.mode;
    const s = R.style;
    for (const k in MAP) t[k] ? s.setProperty(MAP[k], t[k]) : s.removeProperty(MAP[k]);
    t.accent ? s.setProperty("--onacc", lum(t.accent) > 0.4 ? "#10201c" : "#fff") : s.removeProperty("--onacc");
    // Solid style derives its soft fill from accent and panel; glass sets its own in CSS.
    if (t.style === "solid" && (t.accent || t.panel)) s.setProperty("--soft", "color-mix(in srgb,var(--accent) 12%,var(--panel))");
    else s.removeProperty("--soft");
    if (t.text) {
      s.setProperty("--mute", "color-mix(in srgb,var(--text) 62%,var(--panel))");
      s.setProperty("--line", "color-mix(in srgb,var(--text) 14%,var(--panel))");
    } else { s.removeProperty("--mute"); s.removeProperty("--line"); }
    for (const [k, v] of SLOTS) s.setProperty(v, font(t[k])[1]);
    loadFonts(SLOTS.map(([k]) => t[k]));
    const th = findTheme(t.pic);
    if (th) { R.dataset.pic = th.id; s.setProperty("--pic", bgCss(th)); }
    else { delete R.dataset.pic; s.removeProperty("--pic"); }
  }
  apply();

  // Choosing a theme sets its picture, accent and mode, and switches to glass so the picture shows through.
  function useTheme(id) {
    const th = findTheme(id);
    Object.keys(MAP).forEach((k) => delete t[k]);
    if (!th) { t.pic = "plain"; return; }
    Object.assign(t, { pic: th.id, accent: th.accent, mode: th.mode, style: "glass" });
  }

  const CSS = `
html:root[data-style="glass"]{--soft:color-mix(in srgb,var(--accent) 11%,transparent);--glass:color-mix(in srgb,var(--panel) 46%,transparent);--edge:color-mix(in srgb,#fff 45%,transparent);--shadow:0 12px 36px color-mix(in srgb,var(--accent) 16%,transparent),0 1px 2px rgba(0,0,0,.05)}
html:root[data-style="glass"] body{background:radial-gradient(55% 45% at 10% 8%,color-mix(in srgb,var(--accent) 30%,transparent),transparent 70%),radial-gradient(50% 45% at 92% 90%,color-mix(in srgb,var(--accent) 22%,var(--bg2)),transparent 70%),linear-gradient(160deg,var(--bg),var(--bg2)) fixed}
html:root[data-style="glass"] .island,html:root[data-style="glass"] dialog{background:linear-gradient(135deg,color-mix(in srgb,var(--accent) 8%,transparent),transparent 60%),var(--glass);-webkit-backdrop-filter:blur(22px) saturate(150%);backdrop-filter:blur(22px) saturate(150%);box-shadow:var(--shadow),inset 0 0 0 1px var(--edge)}
html:root[data-style="glass"] dialog{--glass:color-mix(in srgb,var(--panel) 74%,transparent)}
html:root[data-style="glass"] #lb{background:transparent;box-shadow:none;-webkit-backdrop-filter:none;backdrop-filter:none}
html:root[data-pic][data-pic] body{background:var(--pic);background-attachment:fixed}
html:root[data-pic][data-style="glass"]{--glass:color-mix(in srgb,var(--panel) 68%,transparent);--edge:color-mix(in srgb,#fff 14%,transparent);--shadow:0 16px 44px rgba(0,0,0,.35)}
#appearance{width:min(460px,92vw);max-height:90vh;overflow:auto}
#appearance h3{font:600 20px var(--fh)}
#appearance h4{font-size:12px;color:var(--mute);text-transform:uppercase;letter-spacing:.05em;margin:16px 0 6px;font-weight:600}
.ap-head{display:flex;justify-content:space-between;align-items:center}
.seg,.sw{display:flex;gap:6px 8px;flex-wrap:wrap}
.sw button{width:28px;height:28px;padding:0;border-radius:50%;border:2px solid var(--panel);box-shadow:0 0 0 1px var(--line)}
.cg{display:grid;grid-template-columns:1fr 1fr;gap:8px 14px}
.cg label{display:flex;justify-content:space-between;align-items:center;gap:8px;font-size:14px}
.cg input{width:44px;height:30px;padding:0;border:0;border-radius:10px;cursor:pointer;background:transparent}
.thg{display:grid;grid-template-columns:repeat(3,1fr);gap:8px}
.th{position:relative;display:flex;flex-direction:column;justify-content:flex-end;height:74px;padding:6px 8px;border-radius:12px;border:2px solid transparent;background-size:cover;background-position:center;color:#fff;font-size:13px;font-weight:600;text-shadow:0 1px 3px #000c;text-align:left;cursor:pointer;overflow:hidden}
.th:hover{border-color:var(--line)}
.th.on{border-color:var(--accent);box-shadow:0 0 0 2px var(--accent);color:#fff}
.th.plain.on{color:var(--text)}
.th.plain{background:linear-gradient(160deg,var(--bg),var(--bg2));color:var(--text);text-shadow:none}
.th.new{background:transparent;border:2px dashed var(--line);color:var(--mute);text-shadow:none;justify-content:center;align-items:center}
.th .del{position:absolute;top:4px;right:4px;padding:0 7px;font-size:12px;line-height:18px;background:#000b;color:#fff;border:0;border-radius:999px;text-shadow:none}
#apNew{display:grid;gap:8px;margin-top:10px;padding:12px;border-radius:14px;background:var(--soft)}
#apNew label{display:flex;justify-content:space-between;align-items:center;gap:10px;font-size:14px}
#apNew input[type=color]{width:44px;height:30px;padding:0;border:0;background:transparent;cursor:pointer}
.th .edit{position:absolute;top:4px;left:4px;padding:0 7px;font-size:12px;line-height:18px;background:#000b;color:#fff;border:0;border-radius:999px;text-shadow:none}
#apNewTitle{margin:0;font-size:14px;font-weight:600}
#apDrop{height:110px;border-radius:10px;border:2px dashed var(--line);background:var(--panel) center/cover;display:grid;place-items:center;color:var(--mute);font-size:13px;text-align:center;padding:8px;cursor:pointer;transition:border-color .15s}
#apDrop.has{border-style:solid;color:#fff;text-shadow:0 1px 3px #000c}
#apDrop.over,#apDrop:hover{border-color:var(--accent)}
#apMsg{color:var(--danger);font-size:13px;min-height:1em}
/* "Show background" hides only the cards (world page) or the world tiles (home page); the sidebar and top bar stay. */
#ws,#graph,#grid{transition:opacity .35s ease}
html.peek #ws,html.peek #graph,html.peek #grid{opacity:0;pointer-events:none}
.fg{display:grid;gap:6px}
.fg label{display:flex;justify-content:space-between;align-items:center;gap:10px;font-size:14px}
.fg select{min-width:190px}
.fprev{margin-top:8px;padding:10px 12px;border-radius:12px;background:var(--soft)}
.fprev b{display:block;font:600 20px var(--fh)}
.fprev p{margin:4px 0 8px;font:15px/1.6 var(--fw)}
.fprev button{font-size:13px;padding:4px 12px}`;

  function ui() {
    const st = document.createElement("style");
    st.textContent = CSS;
    document.head.append(st);

    const d = document.createElement("dialog");
    d.id = "appearance";
    d.innerHTML = `<div class="ap-head"><h3>Appearance</h3><button id="apClose">Close</button></div>
<h4>Theme</h4><div class="thg" id="apThemes"></div>
<form id="apNew" hidden>
  <p id="apNewTitle">New theme</p>
  <label>Name <input id="apName" maxlength="30" placeholder="My theme" required></label>
  <label id="apDrop" tabindex="0">Drop a picture here, or click to choose one<input id="apFile" type="file" accept="image/png,image/jpeg,image/webp" hidden></label>
  <label>Accent color <input id="apAcc" type="color" value="#8fb3ff"></label>
  <label>Text <select id="apMode"><option value="dark">Light text on a dark picture</option><option value="light">Dark text on a light picture</option></select></label>
  <div id="apMsg" role="status"></div>
  <div class="row"><button class="pri" id="apSave">Save theme</button><button type="button" id="apCancel">Cancel</button></div>
</form>
<h4>Fonts</h4><div class="fg">${SLOTS.map(([k, , n]) => `<label>${n}<select data-f="${k}">${FONTS.map(([f, st]) => `<option style="font-family:${st.replace(/"/g, "'")}">${f}</option>`).join("")}</select></label>`).join("")}</div>
<div class="fprev"><b>Sultarian Empire</b><p>Deep under its orange atmosphere lie rich resources that fly undetected under the scanners of large miners.</p><button type="button">A button</button></div>
<h4>Style</h4><div class="seg" data-k="style"><button data-v="solid">Solid</button><button data-v="glass">Glass</button></div>
<h4>Mode</h4><div class="seg" data-k="mode"><button data-v="auto">Auto</button><button data-v="light">Light</button><button data-v="dark">Dark</button></div>
<h4>Accent presets</h4><div class="sw">${PRESETS.map(([n, c]) => `<button data-sw="${c}" title="${n}" aria-label="${n}" style="background:${c}"></button>`).join("")}</div>
<h4>Colors</h4><div class="cg">${LABELS.map(([k, n]) => `<label>${n}<input type="color" data-c="${k}"></label>`).join("")}</div>
<div class="row" style="margin-top:16px"><button id="apColors">Reset colors</button><button id="apAll" class="danger">Reset everything</button></div>`;
    document.body.append(d);
    const $ = (id) => d.querySelector("#" + id);
    const esc = (s) => s.replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));

    function themes() {
      const tile = (th) => `<button class="th ${t.pic === th.id ? "on" : ""}" data-th="${th.id}" style="background:${bgCss(th)}">${esc(th.name)}${th.file ? `<span class="edit" data-edit="${th.id}" role="button" aria-label="Edit ${esc(th.name)}">✎</span><span class="del" data-del="${th.id}" role="button" aria-label="Delete ${esc(th.name)}">×</span>` : ""}</button>`;
      $("apThemes").innerHTML = `<button class="th plain ${findTheme(t.pic) ? "" : "on"}" data-th="plain">Plain</button>`
        + BUILTIN.map(tile).join("") + t.customs.map(tile).join("")
        + `<button class="th new" id="apAdd">＋ Create your own</button>`;
    }

    // Shows the current choices, reading default colors from the active theme.
    function sync() {
      themes();
      d.querySelectorAll("[data-f]").forEach((sel) => { sel.value = t[sel.dataset.f]; });
      d.querySelectorAll(".seg").forEach((s) => s.querySelectorAll("button").forEach((b) => b.classList.toggle("on", t[s.dataset.k] === b.dataset.v)));
      const cs = getComputedStyle(R);
      d.querySelectorAll(".cg input[type=color]").forEach((i) => {
        const v = t[i.dataset.c] || cs.getPropertyValue(MAP[i.dataset.c]).trim();
        if (HEX.test(v)) i.value = v.toLowerCase();
      });
    }

    let upload = null;   // the picture chosen in the form
    let editing = null;  // the custom theme being edited, or null when making a new one
    const DROP_TEXT = "Drop a picture here, or click to choose one";
    function showPic(url, label) {
      const z = $("apDrop");
      z.style.backgroundImage = url ? `url('${url}')` : "";
      z.classList.toggle("has", !!url);
      z.firstChild.textContent = url ? label : DROP_TEXT;
    }
    function resetForm() {
      $("apNew").reset(); $("apNew").hidden = true; upload = null; editing = null;
      showPic(null); $("apMsg").textContent = "";
    }
    function openForm(c) {
      resetForm(); editing = c || null;
      $("apNewTitle").textContent = c ? `Edit “${c.name}”` : "New theme";
      $("apSave").textContent = c ? "Save changes" : "Save theme";
      if (c) {
        $("apName").value = c.name; $("apAcc").value = c.accent; $("apMode").value = c.mode;
        showPic(`/custom-backgrounds/${c.file}`, "Drop or click to replace the picture");
      }
      $("apNew").hidden = false; $("apName").focus();
      $("apNew").scrollIntoView({ block: "nearest" });
    }
    function takeFile(f) {
      if (!f) return;
      if (!/^image\/(png|jpeg|webp)$/.test(f.type)) { $("apMsg").textContent = "Use a PNG, JPEG, or WebP picture."; return; }
      upload = f; $("apMsg").textContent = "";
      showPic(URL.createObjectURL(f), f.name);
    }

    d.addEventListener("click", async (e) => {
      const del = e.target.closest("[data-del]");
      if (del) {
        e.stopPropagation();
        if (!del.dataset.armed) { del.dataset.armed = 1; del.textContent = "Delete?"; setTimeout(() => { if (del.isConnected) { delete del.dataset.armed; del.textContent = "×"; } }, 3000); return; }
        const c = t.customs.find((x) => x.id === del.dataset.del);
        t.customs = t.customs.filter((x) => x !== c);
        if (t.pic === c.id) useTheme("plain");
        fetch(`/api/backgrounds/${c.file}`, { method: "DELETE" }).catch(() => {});
        save(); apply(); sync(); return;
      }
      const ed = e.target.closest("[data-edit]");
      if (ed) { e.stopPropagation(); return openForm(t.customs.find((x) => x.id === ed.dataset.edit)); }
      const b = e.target.closest("button");
      if (!b) return;
      if (b.id === "apClose") return d.close();
      if (b.id === "apAdd") return openForm(null);
      if (b.id === "apCancel") return resetForm();
      if (b.id === "apSave") return;
      if (b.dataset.th) useTheme(b.dataset.th);
      else if (b.closest(".seg")) t[b.closest(".seg").dataset.k] = b.dataset.v;
      else if (b.dataset.sw) t.accent = b.dataset.sw;
      else if (b.id === "apColors") Object.keys(MAP).forEach((k) => delete t[k]);
      else if (b.id === "apAll") { t = { style: "solid", mode: "auto", pic: "plain", customs: t.customs }; SLOTS.forEach(([k, , , def]) => (t[k] = def)); }
      else return;
      save(); apply(); sync();
    });
    d.addEventListener("change", (e) => {
      const k = e.target.dataset.f;
      if (k) { t[k] = e.target.value; save(); apply(); }
    });
    d.addEventListener("input", (e) => {
      const k = e.target.dataset.c;
      if (k) { t[k] = e.target.value; save(); apply(); }
    });
    $("apFile").addEventListener("change", (e) => takeFile(e.target.files[0]));
    const z = $("apDrop");
    z.addEventListener("keydown", (e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); $("apFile").click(); } });
    ["dragenter", "dragover"].forEach((ev) => z.addEventListener(ev, (e) => { e.preventDefault(); z.classList.add("over"); }));
    ["dragleave", "drop"].forEach((ev) => z.addEventListener(ev, () => z.classList.remove("over")));
    z.addEventListener("drop", (e) => { e.preventDefault(); takeFile(e.dataTransfer.files[0]); });
    // Dropping a picture anywhere in the open form counts too, instead of the browser opening the file.
    $("apNew").addEventListener("dragover", (e) => e.preventDefault());
    $("apNew").addEventListener("drop", (e) => { e.preventDefault(); z.classList.remove("over"); takeFile(e.dataTransfer.files[0]); });
    $("apNew").addEventListener("submit", async (e) => {
      e.preventDefault();
      const name = $("apName").value.trim();
      if (!name) return $("apName").focus();
      if (!upload && !editing) { $("apMsg").textContent = "Choose a picture first."; return; }
      $("apSave").disabled = true; $("apMsg").textContent = upload ? "Uploading…" : "";
      try {
        let file = editing && editing.file;
        if (upload) {
          const r = await fetch("/api/backgrounds", { method: "POST", headers: { "Content-Type": upload.type }, body: upload });
          if (!r.ok) throw new Error(await r.text());
          file = (await r.json()).file;
        }
        const fields = { name, file, accent: $("apAcc").value, mode: $("apMode").value };
        let id;
        if (editing) {
          const c = t.customs.find((x) => x.id === editing.id);
          if (upload && c.file !== file) fetch(`/api/backgrounds/${c.file}`, { method: "DELETE" }).catch(() => {});
          Object.assign(c, fields); id = c.id;
        } else {
          id = "c" + file.slice(0, 8); t.customs.push({ id, ...fields });
        }
        useTheme(id); save(); apply(); resetForm(); sync();
      } catch (err) { $("apMsg").textContent = "Couldn’t upload: " + err.message; }
      $("apSave").disabled = false;
    });
    // "Show background" hides the cards and swaps its own label; Esc or a second click brings them back.
    const peek = (on) => {
      R.classList.toggle("peek", on);
      document.querySelectorAll("#peekBtn").forEach((b) => { b.textContent = on ? "Show workspace" : "Show background"; b.classList.toggle("on", on); });
    };
    window.wbPeek = peek; // the world page calls this to bring the cards back when one is opened
    document.addEventListener("keydown", (e) => { if (e.key === "Escape" && R.classList.contains("peek") && !d.open) peek(false); });
    document.addEventListener("click", (e) => {
      if (e.target.closest("#peekBtn")) { peek(!R.classList.contains("peek")); return; }
      if (e.target.closest("#appBtn")) { loadFonts(FONTS.map((f) => f[0])); resetForm(); sync(); d.showModal(); }
    });
  }
  if (document.readyState === "loading") addEventListener("DOMContentLoaded", ui); else ui();
})();
