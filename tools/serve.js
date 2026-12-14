// Minimal static server for testing the game in a browser: node tools/serve.js [port]
const http = require("http")
const fs = require("fs")
const path = require("path")
const root = path.join(__dirname, "..")
const port = Number(process.argv[2]) || 5178
const types = { ".html": "text/html", ".js": "text/javascript", ".css": "text/css", ".svg": "image/svg+xml", ".png": "image/png" }
http
  .createServer((req, res) => {
    const url = decodeURIComponent(req.url.split("?")[0])
    const file = path.normalize(path.join(root, url === "/" ? "index.html" : url))
    if (!file.startsWith(root)) return res.writeHead(403).end()
    fs.readFile(file, (err, data) => {
      if (err) return res.writeHead(404).end("Not found")
      res.writeHead(200, { "Content-Type": types[path.extname(file)] || "application/octet-stream", "Cache-Control": "no-store" })
      res.end(data)
    })
  })
  .listen(port, "127.0.0.1", () => console.log(`Color Shift on http://localhost:${port}`))
