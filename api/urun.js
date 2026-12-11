const { readCatalog } = require("./_lib/githubStore");

function escapeHtml(str) {
  return String(str || "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function toAbsoluteUrl(baseOrigin, imgPath) {
  if (!imgPath) return `${baseOrigin}/images/kaful-logo-kare.png`;
  if (/^https?:\/\//i.test(imgPath)) return imgPath;
  const clean = String(imgPath).replace(/^\/+/, "");
  return `${baseOrigin}/${clean}`;
}

module.exports = async function handler(req, res) {
  try {
    const host = req.headers["x-forwarded-host"] || req.headers.host || "www.kafulcicekcilik.com";
    const isLocalHost = /^(localhost|127\.0\.0\.1)(:\d+)?$/i.test(host);
    const proto = req.headers["x-forwarded-proto"] || (isLocalHost ? "http" : "https");
    const baseOrigin = `${proto}://${host}`;

    const urlObj = new URL(req.url, baseOrigin);
    let rawCode = urlObj.searchParams.get("code") || "";
    if (!rawCode) {
      const m = urlObj.pathname.match(/\/u\/([^/?#]+)/i);
      if (m) rawCode = decodeURIComponent(m[1]);
    }
    const targetCode = rawCode.replace(/^#+/, "").trim().toLowerCase();

    const catalog = await readCatalog();
    const product = (catalog.products || []).find(
      (p) =>
        String(p.code || "").replace(/^#+/, "").trim().toLowerCase() === targetCode ||
        String(p.id || "").trim().toLowerCase() === targetCode
    );

    if (!product) {
      res.statusCode = 302;
      res.setHeader("Location", `${baseOrigin}/#koleksiyon`);
      res.end();
      return;
    }

    const col = (catalog.collections || []).find((c) => c.id === product.category);
    const collectionLabel = col ? col.label : product.categoryLabel || "Özel Koleksiyon";
    const absImage = toAbsoluteUrl(baseOrigin, product.image);
    const cleanCode = String(product.code || product.id || "").replace(/^#+/, "").trim();
    const shareUrl = `${baseOrigin}/u/${encodeURIComponent(cleanCode)}`;

    const ogTitle = `[#${cleanCode}] ${product.title} — ${product.price}`;
    const ogDesc = `Koleksiyon: ${collectionLabel}${product.badge ? ` · ${product.badge}` : ""} | ${product.shortDesc || ""}`;

    const phoneRaw = ((catalog.settings && catalog.settings.phoneRaw) || "905425174673").replace(/\D/g, "");
    const waHeader = (catalog.settings && catalog.settings.waHeaderTitle) || "KAFUL ÇİÇEKÇİLİK — SİPARİŞ TALEBİ";
    const waFooter = (catalog.settings && catalog.settings.waFooterNote) || "Merhaba, yukarıdaki tasarım için sipariş vermek istiyorum.";
    const waMessage =
      `${shareUrl}\n\n` +
      `🌸 *${waHeader}*\n` +
      `• *Ürün Kodu:* #${cleanCode}\n` +
      `• *Koleksiyon:* [${collectionLabel}]\n` +
      (product.badge ? `• *Etiket:* ${product.badge}\n` : "") +
      `• *Ürün Adı:* ${product.title}\n` +
      `• *Fiyat:* ${product.price}\n` +
      `• *Ürün Görseli:* ${absImage}\n\n` +
      waFooter;
    const waHref = `https://wa.me/${phoneRaw}?text=${encodeURIComponent(waMessage)}`;

    const html = `<!DOCTYPE html>
<html lang="tr">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>${escapeHtml(ogTitle)} | Kaful Çiçekçilik</title>
  <meta name="description" content="${escapeHtml(ogDesc)}" />

  <meta property="og:type" content="product" />
  <meta property="og:locale" content="tr_TR" />
  <meta property="og:site_name" content="Kaful Çiçekçilik" />
  <meta property="og:url" content="${escapeHtml(shareUrl)}" />
  <meta property="og:title" content="${escapeHtml(ogTitle)}" />
  <meta property="og:description" content="${escapeHtml(ogDesc)}" />
  <meta property="og:image" content="${escapeHtml(absImage)}" />
  <meta property="og:image:secure_url" content="${escapeHtml(absImage)}" />
  <meta itemprop="image" content="${escapeHtml(absImage)}" />
  <link rel="image_src" href="${escapeHtml(absImage)}" />
  <meta name="twitter:card" content="summary_large_image" />
  <meta name="twitter:title" content="${escapeHtml(ogTitle)}" />
  <meta name="twitter:description" content="${escapeHtml(ogDesc)}" />
  <meta name="twitter:image" content="${escapeHtml(absImage)}" />

  <link rel="icon" type="image/png" href="${baseOrigin}/images/kaful-logo.png" />
  <link rel="preconnect" href="https://fonts.googleapis.com" />
  <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin />
  <link href="https://fonts.googleapis.com/css2?family=Oswald:wght@600;700&family=Plus+Jakarta+Sans:wght@400;500;600;700&display=swap" rel="stylesheet" />
  <style>
    * { box-sizing: border-box; margin: 0; padding: 0; }
    body { font-family: 'Plus Jakarta Sans', sans-serif; background: #EAE8E3; color: #121211; min-height: 100vh; display: flex; flex-direction: column; align-items: center; justify-content: center; padding: 1.5rem; }
    .card { background: #fff; max-width: 880px; width: 100%; border-radius: 12px; overflow: hidden; box-shadow: 0 22px 60px rgba(0,0,0,0.12); display: grid; grid-template-columns: 1fr 1.05fr; }
    .media { background: #F5F3EE; position: relative; }
    .media img { width: 100%; height: 100%; min-height: 340px; object-fit: cover; display: block; }
    .code-pill { position: absolute; top: 1rem; left: 1rem; background: #121211; color: #fff; font-weight: 700; font-size: 0.78rem; padding: 0.4rem 0.85rem; border-radius: 999px; letter-spacing: 0.06em; }
    .content { padding: 2.25rem; display: flex; flex-direction: column; }
    .meta { font-size: 0.76rem; font-weight: 700; text-transform: uppercase; letter-spacing: 0.12em; color: #75736D; margin-bottom: 0.45rem; }
    h1 { font-family: 'Oswald', sans-serif; font-size: 2rem; text-transform: uppercase; line-height: 1.15; margin-bottom: 0.55rem; }
    .price { font-family: 'Oswald', sans-serif; font-size: 1.5rem; color: #121211; margin-bottom: 1rem; }
    .desc { font-size: 0.94rem; color: #4A4945; line-height: 1.65; margin-bottom: 1.25rem; }
    .specs { background: #FAF9F6; border: 1px solid rgba(0,0,0,0.1); border-radius: 8px; padding: 0.95rem 1.1rem; font-size: 0.85rem; display: grid; gap: 0.4rem; margin-bottom: 1.5rem; }
    .actions { display: flex; gap: 0.75rem; flex-wrap: wrap; margin-top: auto; }
    .btn { display: inline-flex; align-items: center; justify-content: center; padding: 0.9rem 1.5rem; border-radius: 999px; font-weight: 700; font-size: 0.78rem; letter-spacing: 0.08em; text-transform: uppercase; text-decoration: none; }
    .btn-wa { background: #1FA855; color: #fff; }
    .btn-dark { background: #121211; color: #fff; }
    @media (max-width: 768px) { .card { grid-template-columns: 1fr; } .media img { max-height: 340px; } .content { padding: 1.5rem; } }
  </style>
</head>
<body>
  <article class="card">
    <div class="media">
      <img src="${escapeHtml(absImage)}" alt="${escapeHtml(product.title)}" />
      <span class="code-pill">#${escapeHtml(cleanCode)}</span>
    </div>
    <div class="content">
      <div class="meta">${escapeHtml(collectionLabel)}${product.badge ? ` · ${escapeHtml(product.badge)}` : ""}</div>
      <h1>${escapeHtml(product.title)}</h1>
      <div class="price">${escapeHtml(product.price)}</div>
      <p class="desc">${escapeHtml(product.fullDesc || product.shortDesc)}</p>
      <div class="specs">
        ${product.dimensions ? `<div><strong>Boyut & Sunum:</strong> ${escapeHtml(product.dimensions)}</div>` : ""}
        ${product.deliveryInfo ? `<div><strong>Teslimat:</strong> ${escapeHtml(product.deliveryInfo)}</div>` : ""}
      </div>
      <div class="actions">
        <a href="${escapeHtml(waHref)}" class="btn btn-wa" id="urunWaOrderBtn">WhatsApp ile Sipariş Ver</a>
        <a href="${baseOrigin}/#koleksiyon" class="btn btn-dark">Tüm Koleksiyona Dön</a>
      </div>
    </div>
  </article>
  <script>
    (function () {
      window.va = window.va || function () { (window.vaq = window.vaq || []).push(arguments); };
      if (!/^(localhost|127\\.0\\.0\\.1)$/i.test(window.location.hostname)) {
        var s = document.createElement("script");
        s.defer = true;
        s.src = "/_vercel/insights/script.js";
        document.head.appendChild(s);
      }
      function send(type) {
        try {
          var body = JSON.stringify({
            type: type,
            referrer: document.referrer || "",
            code: ${JSON.stringify(cleanCode)},
            title: ${JSON.stringify(product.title || "")},
            collectionId: ${JSON.stringify(product.category || "")},
            collectionLabel: ${JSON.stringify(collectionLabel || "")}
          });
          if (navigator.sendBeacon) {
            navigator.sendBeacon("/api/track", new Blob([body], { type: "application/json" }));
          } else {
            fetch("/api/track", { method: "POST", headers: { "Content-Type": "application/json" }, body: body, keepalive: true });
          }
        } catch (e) {}
      }
      send("pageview");
      send("product_view");
      var btn = document.getElementById("urunWaOrderBtn");
      if (btn) btn.addEventListener("click", function () { send("whatsapp_click"); });
    })();
  </script>
</body>
</html>`;

    res.statusCode = 200;
    res.setHeader("Content-Type", "text/html; charset=utf-8");
    res.setHeader("Cache-Control", "public, max-age=60, s-maxage=60");
    res.end(html);
  } catch (err) {
    res.statusCode = 500;
    res.setHeader("Content-Type", "text/plain; charset=utf-8");
    res.end("Ürün kartı yüklenemedi.");
  }
};
