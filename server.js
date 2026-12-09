// Local server for Worldbuilder. No dependencies, just Node 18+.
// Each world is one file: data/worlds/<id>.json

const http = require("http");
const fs = require("fs");
const path = require("path");
const crypto = require("crypto");

const PORT = Number(process.env.PORT) || 3000;
const DATA = path.join(__dirname, "data");
const WORLDS = path.join(DATA, "worlds");
const BACKUPS = path.join(DATA, "backups");
const DELETED = path.join(DATA, "deleted");
const PUB = path.join(__dirname, "public");
const MAX_BODY = 50 * 1024 * 1024;
const IMG_DIR = path.join(DATA, "images");
const EXT = { "image/png": "png", "image/jpeg": "jpg", "image/webp": "webp", "image/gif": "gif" };
const MIME = { png: "image/png", jpg: "image/jpeg", webp: "image/webp", gif: "image/gif" };
const MAX_IMG = 25 * 1024 * 1024;
[WORLDS, BACKUPS, DELETED, IMG_DIR].forEach((d) => fs.mkdirSync(d, { recursive: true }));

const wfile = (id) => path.join(WORLDS, id + ".json");
const fail = (status, msg) => Object.assign(new Error(msg), { status });

function readWorld(id) {
  try { return JSON.parse(fs.readFileSync(wfile(id), "utf8")); }
  catch (e) { throw fail(404, "No such world"); }
}

// Copies the world as it was before today's first save, then writes via a temp file.
function writeWorld(id, w) {
  const day = new Date().toISOString().slice(0, 10);
  const b = path.join(BACKUPS, `${id}-${day}.json`);
  if (fs.existsSync(wfile(id)) && !fs.existsSync(b)) fs.copyFileSync(wfile(id), b);
  const tmp = wfile(id) + ".tmp";
  fs.writeFileSync(tmp, JSON.stringify(w));
  fs.renameSync(tmp, wfile(id));
}

const meta = (w) => ({ id: w.id, name: w.name, createdAt: w.createdAt, updatedAt: w.updatedAt, cardCount: w.cards.length });

function createWorld(name, cards = []) {
  const now = new Date().toISOString();
  const w = { id: crypto.randomBytes(6).toString("hex"), name, createdAt: now, updatedAt: now, cards };
  writeWorld(w.id, w);
  return w;
}

function cleanName(n) {
  if (typeof n !== "string" || !n.trim() || n.trim().length > 80) throw fail(400, "Name must be 1 to 80 characters");
  return n.trim();
}

// One-time migration: the old single-world file becomes the world "My World".
const OLD = path.join(DATA, "world.json");
if (fs.existsSync(OLD) && !fs.readdirSync(WORLDS).some((f) => f.endsWith(".json"))) {
  try {
    const cards = JSON.parse(fs.readFileSync(OLD, "utf8"));
    if (Array.isArray(cards) && cards.length) {
      createWorld("My World", cards);
      console.log(`Moved your ${cards.length} existing cards into a world called "My World".`);
    }
    fs.renameSync(OLD, path.join(DATA, "world.migrated.json"));
  } catch (e) {
    console.error("Couldn’t migrate data/world.json:", e.message);
  }
}

function send(res, status, body, type = "text/plain; charset=utf-8") {
  res.writeHead(status, { "Content-Type": type, "Cache-Control": "no-store" });
  res.end(body);
}
const json = (res, obj) => send(res, 200, JSON.stringify(obj), "application/json");

function readBuf(req, max = MAX_BODY) {
  return new Promise((ok, no) => {
    let n = 0;
    const chunks = [];
    req.on("data", (c) => {
      n += c.length;
      if (n > max) { no(fail(413, "Too large")); req.destroy(); } else chunks.push(c);
    });
    req.on("end", () => ok(Buffer.concat(chunks)));
    req.on("error", no);
  });
}
const readBody = async (req) => (await readBuf(req)).toString("utf8");

const server = http.createServer(async (req, res) => {
  try {
    // Only answer requests addressed to localhost (guards against DNS rebinding).
    const host = (req.headers.host || "").split(":")[0];
    if (host !== "localhost" && host !== "127.0.0.1") throw fail(403, "Forbidden");
    const url = req.url.split("?")[0];

    const PAGES = { "/": "index.html", "/world.html": "world.html", "/theme.js": "theme.js" };
    if (req.method === "GET" && Object.hasOwn(PAGES, url)) {
      const type = url === "/theme.js" ? "text/javascript; charset=utf-8" : "text/html; charset=utf-8";
      return send(res, 200, fs.readFileSync(path.join(PUB, PAGES[url])), type);
    }

    // Images: served from data/images/<worldId>/, uploaded as raw bytes.
    const im = url.match(/^\/images\/([a-f0-9]{12})\/([a-f0-9]{16}\.(png|jpg|webp|gif))$/);
    if (im && req.method === "GET") {
      const f = path.join(IMG_DIR, im[1], im[2]);
      if (!fs.existsSync(f)) throw fail(404, "Not found");
      res.writeHead(200, { "Content-Type": MIME[im[3]], "Cache-Control": "private, max-age=86400", "X-Content-Type-Options": "nosniff" });
      return res.end(fs.readFileSync(f));
    }
    const ia = url.match(/^\/api\/worlds\/([a-f0-9]{12})\/images(?:\/([a-f0-9]{16}\.(?:png|jpg|webp|gif)))?$/);
    if (ia) {
      readWorld(ia[1]);
      const dir = path.join(IMG_DIR, ia[1]);
      if (req.method === "POST" && !ia[2]) {
        const ext = EXT[(req.headers["content-type"] || "").split(";")[0]];
        if (!ext) throw fail(415, "Only PNG, JPEG, WebP, and GIF images are allowed");
        const buf = await readBuf(req, MAX_IMG);
        fs.mkdirSync(dir, { recursive: true });
        const file = crypto.randomBytes(8).toString("hex") + "." + ext;
        fs.writeFileSync(path.join(dir, file), buf);
        return json(res, { file });
      }
      if (req.method === "DELETE" && ia[2]) {
        fs.rmSync(path.join(dir, ia[2]), { force: true });
        return json(res, { ok: true });
      }
      throw fail(405, "Method not allowed");
    }

    // Theme pictures: built-ins in public/backgrounds, uploads in data/backgrounds.
    const BG = path.join(DATA, "backgrounds");
    fs.mkdirSync(BG, { recursive: true });
    const sb = url.match(/^\/(backgrounds|custom-backgrounds)\/([a-zA-Z0-9_-]+\.(png|jpg|webp|gif))$/);
    if (sb && req.method === "GET") {
      const f = path.join(sb[1] === "backgrounds" ? path.join(PUB, "backgrounds") : BG, sb[2]);
      if (!fs.existsSync(f)) throw fail(404, "Not found");
      res.writeHead(200, { "Content-Type": MIME[sb[3]], "Cache-Control": "private, max-age=86400", "X-Content-Type-Options": "nosniff" });
      return res.end(fs.readFileSync(f));
    }
    const sbi = url.match(/^\/icons\/([a-zA-Z0-9_.-]+\.(png|json|txt))$/);
    if (sbi && req.method === "GET") {
      const f = path.join(PUB, "icons", sbi[1]);
      if (!fs.existsSync(f)) throw fail(404, "Not found");
      const t = { png: "image/png", json: "application/json", txt: "text/plain; charset=utf-8" }[sbi[2]];
      res.writeHead(200, { "Content-Type": t, "Cache-Control": "private, max-age=86400", "X-Content-Type-Options": "nosniff" });
      return res.end(fs.readFileSync(f));
    }
    const ba = url.match(/^\/api\/backgrounds(?:\/([a-f0-9]{16}\.(?:png|jpg|webp|gif)))?$/);
    if (ba) {
      if (req.method === "POST" && !ba[1]) {
        const ext = EXT[(req.headers["content-type"] || "").split(";")[0]];
        if (!ext) throw fail(415, "Only PNG, JPEG, WebP, and GIF images are allowed");
        const buf = await readBuf(req, MAX_IMG);
        const file = crypto.randomBytes(8).toString("hex") + "." + ext;
        fs.writeFileSync(path.join(BG, file), buf);
        return json(res, { file });
      }
      if (req.method === "DELETE" && ba[1]) {
        fs.rmSync(path.join(BG, ba[1]), { force: true });
        return json(res, { ok: true });
      }
      throw fail(405, "Method not allowed");
    }

    const m = url.match(/^\/api\/worlds(?:\/([a-f0-9]{12}))?(\/cards|\/workspaces|\/docs)?$/);
    if (!m) throw fail(404, "Not found");
    const id = m[1], sub = m[2];

    if (!id && !sub) {
      if (req.method === "GET") {
        const list = fs.readdirSync(WORLDS).filter((f) => f.endsWith(".json"))
            .map((f) => meta(JSON.parse(fs.readFileSync(path.join(WORLDS, f), "utf8"))))
            .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
        return json(res, list);
      }
      if (req.method === "POST") {
        const b = JSON.parse(await readBody(req));
        return json(res, meta(createWorld(cleanName(b.name))));
      }
    } else if (id && !sub) {
      if (req.method === "GET") return json(res, meta(readWorld(id)));
      if (req.method === "PATCH") {
        const w = readWorld(id);
        w.name = cleanName(JSON.parse(await readBody(req)).name);
        writeWorld(id, w);
        return json(res, meta(w));
      }
      if (req.method === "DELETE") {
        readWorld(id);
        fs.renameSync(wfile(id), path.join(DELETED, `${id}-${Date.now()}.json`));
        const imgs = path.join(IMG_DIR, id);
        if (fs.existsSync(imgs)) fs.renameSync(imgs, path.join(DELETED, `${id}-images-${Date.now()}`));
        return json(res, { ok: true });
      }
    } else if (id && sub === "/workspaces") {
      // Workspace tabs: which cards are open in each, and where they sit.
      if (req.method === "GET") return json(res, readWorld(id).workspaces ?? null);
      if (req.method === "PUT") {
        const obj = JSON.parse(await readBody(req));
        if (!obj || typeof obj !== "object" || Array.isArray(obj) || JSON.stringify(obj).length > 200000) throw fail(400, "Bad workspaces");
        const w = readWorld(id);
        w.workspaces = obj;
        writeWorld(id, w);
        return json(res, { ok: true });
      }
    } else if (id && sub === "/docs") {
      // Documents written in the built-in editor.
      if (req.method === "GET") return json(res, readWorld(id).docs ?? []);
      if (req.method === "PUT") {
        const arr = JSON.parse(await readBody(req));
        if (!Array.isArray(arr) || arr.length > 500 || JSON.stringify(arr).length > 20000000) throw fail(400, "Bad documents");
        const w = readWorld(id);
        w.docs = arr;
        writeWorld(id, w);
        return json(res, { ok: true });
      }
    } else if (id && sub === "/cards") {
      if (req.method === "GET") return json(res, readWorld(id).cards);
      if (req.method === "PUT") {
        const arr = JSON.parse(await readBody(req));
        if (!Array.isArray(arr)) throw fail(400, "Expected an array");
        const w = readWorld(id);
        w.cards = arr;
        w.updatedAt = new Date().toISOString();
        writeWorld(id, w);
        return json(res, { ok: true });
      }
    }
    throw fail(405, "Method not allowed");
  } catch (e) {
    send(res, e.status || (e instanceof SyntaxError ? 400 : 500), e.message);
  }
});

server.listen(PORT, "127.0.0.1", () => {
  console.log(`Worldbuilder is running at http://localhost:${PORT}`);
  console.log(`Your worlds are saved in ${WORLDS}`);
});