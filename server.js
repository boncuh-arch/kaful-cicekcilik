const http = require("http");
const fs = require("fs");
const path = require("path");

const apiCatalog = require("./api/catalog");
const apiAdmin = require("./api/admin");
const apiMedia = require("./api/media");
const apiUrun = require("./api/urun");
const apiTrack = require("./api/track");

const PORT = process.env.PORT || 4173;
const PUBLIC_DIR = path.join(__dirname, "public");

const MIME_TYPES = {
  ".html": "text/html; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".js": "application/javascript; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".svg": "image/svg+xml",
  ".png": "image/png",
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".webp": "image/webp",
  ".ico": "image/x-icon"
};

const server = http.createServer(async (req, res) => {
  try {
    const rawPathname = decodeURIComponent(req.url.split("?")[0]);

    // 1. Dinamik API ve WhatsApp Ürün Kartı Rotaları
    if (rawPathname === "/api/catalog") {
      return await apiCatalog(req, res);
    }
    if (rawPathname === "/api/admin") {
      return await apiAdmin(req, res);
    }
    if (rawPathname === "/api/media") {
      return await apiMedia(req, res);
    }
    if (rawPathname === "/api/track") {
      return await apiTrack(req, res);
    }
    if (rawPathname === "/api/urun" || rawPathname.startsWith("/u/")) {
      return await apiUrun(req, res);
    }

    // 2. Statik Dosyalar ve Clean URL (/admin -> /admin.html)
    let relativeTarget = rawPathname === "/" ? "index.html" : rawPathname.replace(/^\/+/, "");
    if (rawPathname === "/admin" || rawPathname === "/admin/") {
      relativeTarget = "admin.html";
    }

    let filePath = path.join(PUBLIC_DIR, relativeTarget);
    if (!filePath.startsWith(PUBLIC_DIR)) {
      res.writeHead(403);
      res.end("Forbidden");
      return;
    }

    fs.stat(filePath, (err, stats) => {
      if (err || stats.isDirectory()) {
        filePath = path.join(PUBLIC_DIR, "index.html");
      }
      const ext = path.extname(filePath).toLowerCase();
      const contentType = MIME_TYPES[ext] || "application/octet-stream";

      fs.readFile(filePath, (readErr, content) => {
        if (readErr) {
          res.writeHead(404, { "Content-Type": "text/plain; charset=utf-8" });
          res.end("Sayfa bulunamadı");
          return;
        }
        res.writeHead(200, { "Content-Type": contentType });
        res.end(content);
      });
    });
  } catch (err) {
    res.writeHead(500, { "Content-Type": "text/plain; charset=utf-8" });
    res.end("Sunucu hatası: " + err.message);
  }
});

server.listen(PORT, "127.0.0.1", () => {
  console.log(`Kaful Çiçekçilik önizleme sunucusu çalışıyor: http://localhost:${PORT}`);
});
