// Tiny local server for Worldbuilder. No dependencies, just Node 18+.
// Serves the page and keeps all cards in data/world.json.

const http = require("http");
const fs = require("fs");
const path = require("path");

const PORT = Number(process.env.PORT) || 3000;
const DATA_DIR = path.join(__dirname, "data");
const DATA_FILE = path.join(DATA_DIR, "world.json");
const BACKUP_DIR = path.join(DATA_DIR, "backups");
const INDEX = path.join(__dirname, "public", "index.html");
const MAX_BODY = 50 * 1024 * 1024;

fs.mkdirSync(BACKUP_DIR, { recursive: true });
if (!fs.existsSync(DATA_FILE)) fs.writeFileSync(DATA_FILE, "[]");

// Copy the file as it was before today's first save: data/backups/world-YYYY-MM-DD.json
function dailyBackup() {
  const day = new Date().toISOString().slice(0, 10);
  const target = path.join(BACKUP_DIR, `world-${day}.json`);
  if (!fs.existsSync(target)) fs.copyFileSync(DATA_FILE, target);
}

// Write to a temp file, then swap it in, so a crash mid-write can't corrupt the data.
function writeAtomic(text) {
  const tmp = DATA_FILE + ".tmp";
  fs.writeFileSync(tmp, text);
  fs.renameSync(tmp, DATA_FILE);
}

function send(res, status, body, type = "text/plain; charset=utf-8") {
  res.writeHead(status, { "Content-Type": type, "Cache-Control": "no-store" });
  res.end(body);
}

const server = http.createServer((req, res) => {
  // Only answer requests addressed to localhost (guards against DNS rebinding).
  const host = (req.headers.host || "").split(":")[0];
  if (host !== "localhost" && host !== "127.0.0.1") return send(res, 403, "Forbidden");

  const url = req.url.split("?")[0];

  if (req.method === "GET" && url === "/") {
    return send(res, 200, fs.readFileSync(INDEX), "text/html; charset=utf-8");
  }

  if (url === "/api/cards" && req.method === "GET") {
    return send(res, 200, fs.readFileSync(DATA_FILE), "application/json");
  }

  if (url === "/api/cards" && req.method === "PUT") {
    let size = 0;
    const chunks = [];
    req.on("data", (chunk) => {
      size += chunk.length;
      if (size > MAX_BODY) {
        send(res, 413, "Too large");
        req.destroy();
      } else chunks.push(chunk);
    });
    req.on("end", () => {
      if (res.writableEnded) return;
      try {
        const text = Buffer.concat(chunks).toString("utf8");
        if (!Array.isArray(JSON.parse(text))) throw new Error("Expected an array");
        dailyBackup();
        writeAtomic(text);
        send(res, 200, "ok");
      } catch (err) {
        send(res, 400, "Bad data: " + err.message);
      }
    });
    return;
  }

  send(res, 404, "Not found");
});

server.listen(PORT, "127.0.0.1", () => {
  console.log(`Worldbuilder is running at http://localhost:${PORT}`);
  console.log(`Your cards are saved in ${DATA_FILE}`);
});
