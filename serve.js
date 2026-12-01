// Tiny static server (no dependencies):  node serve.js   ->  http://localhost:5173
// Use this instead of opening index.html directly, so the browser remembers the microphone permission.
const http = require("http"), fs = require("fs"), path = require("path");
const PORT = process.env.PORT || 5173, ROOT = __dirname;
const TYPES = { ".html": "text/html; charset=utf-8", ".js": "text/javascript; charset=utf-8", ".css": "text/css; charset=utf-8", ".json": "application/json", ".png": "image/png", ".svg": "image/svg+xml" };
const PUBLIC = new Set(["index.html", "style.css", "app.js", "ui.js", "schemes.js", "verified.js"]);

http.createServer((req, res) => {
  let name = decodeURIComponent(req.url.split("?")[0]).replace(/^\/+/, "") || "index.html";
  if (!PUBLIC.has(name)) { res.writeHead(404); return res.end("Not found"); }   // only serve the app files
  fs.readFile(path.join(ROOT, name), (err, buf) => {
    if (err) { res.writeHead(404); return res.end("Not found"); }
    res.writeHead(200, { "Content-Type": TYPES[path.extname(name)] || "application/octet-stream", "Cache-Control": "no-cache" });
    res.end(buf);
  });
}).listen(PORT, "127.0.0.1", () => console.log("Sarkari Sahayak running at http://localhost:" + PORT));
