// Tiny local server so the mic and offline mode work while testing on your PC.
// Run start.bat (or: node serve.js) and it opens http://localhost:5174
const http = require("http"), fs = require("fs"), path = require("path"), { exec } = require("child_process");
const PORT = 5174, ROOT = __dirname;
const TYPES = { ".html": "text/html", ".js": "text/javascript", ".css": "text/css", ".svg": "image/svg+xml", ".json": "application/json", ".webmanifest": "application/manifest+json" };
http.createServer((req, res) => {
  let p = decodeURIComponent(req.url.split("?")[0].split("#")[0]);
  if (p.endsWith("/")) p += "index.html";
  const file = path.join(ROOT, p);
  if (!file.startsWith(ROOT)) { res.writeHead(403); return res.end(); }
  fs.readFile(file, (err, data) => {
    if (err) { res.writeHead(404); return res.end("Not found"); }
    res.writeHead(200, { "Content-Type": (TYPES[path.extname(file)] || "application/octet-stream") + "; charset=utf-8", "Cache-Control": "no-cache" });
    res.end(data);
  });
}).listen(PORT, () => {
  const url = "http://localhost:" + PORT;
  console.log("Falar running at " + url + "  (close this window to stop)");
  exec((process.platform === "win32" ? "start \"\" " : "open ") + url);
});
