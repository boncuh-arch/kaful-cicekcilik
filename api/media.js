const path = require("path");
const { readUploadedMedia } = require("./_lib/githubStore");

const EXT_MIME = {
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".png": "image/png",
  ".webp": "image/webp",
  ".svg": "image/svg+xml"
};

module.exports = async function handler(req, res) {
  try {
    const urlObj = new URL(req.url, `http://${req.headers.host || "localhost"}`);
    const file = urlObj.searchParams.get("file") || "";
    const clean = path.basename(file);
    if (!clean) {
      res.statusCode = 400;
      res.end("Dosya belirtilmedi");
      return;
    }

    const buffer = await readUploadedMedia(clean);
    if (!buffer) {
      res.statusCode = 404;
      res.end("Görsel bulunamadı");
      return;
    }

    const ext = path.extname(clean).toLowerCase();
    res.statusCode = 200;
    res.setHeader("Content-Type", EXT_MIME[ext] || "image/jpeg");
    res.setHeader("Cache-Control", "public, max-age=31536000, immutable");
    res.end(buffer);
  } catch (err) {
    res.statusCode = 500;
    res.end("Görsel okuma hatası");
  }
};
