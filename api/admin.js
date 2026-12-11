const {
  getStorageStatus,
  verifyAdminCredentials,
  updateAdminCredentials,
  createAdminToken,
  verifyAdminToken,
  extractTokenFromReq,
  readCatalog,
  writeCatalog,
  saveUploadedImage
} = require("./_lib/githubStore");
const { readAnalytics, resetAnalyticsData } = require("./_lib/analyticsStore");

function readRequestBody(req) {
  return new Promise((resolve, reject) => {
    if (req.body && typeof req.body === "object") {
      resolve(req.body);
      return;
    }
    if (typeof req.body === "string") {
      try {
        resolve(JSON.parse(req.body));
      } catch (e) {
        reject(e);
      }
      return;
    }
    const chunks = [];
    let total = 0;
    req.on("data", (chunk) => {
      total += chunk.length;
      if (total > 12 * 1024 * 1024) {
        reject(new Error("Dosya boyutu çok büyük (maksimum 10 MB)."));
        req.destroy();
        return;
      }
      chunks.push(chunk);
    });
    req.on("end", () => {
      try {
        const str = Buffer.concat(chunks).toString("utf8");
        resolve(str ? JSON.parse(str) : {});
      } catch {
        reject(new Error("Geçersiz JSON isteği."));
      }
    });
    req.on("error", reject);
  });
}

function sendJson(res, status, payload) {
  res.statusCode = status;
  res.setHeader("Content-Type", "application/json; charset=utf-8");
  res.setHeader("Cache-Control", "no-store");
  res.end(JSON.stringify(payload));
}

module.exports = async function handler(req, res) {
  if (req.method === "GET") {
    const token = extractTokenFromReq(req);
    const session = await verifyAdminToken(token);
    if (!session) {
      return sendJson(res, 401, { authenticated: false });
    }
    const catalog = await readCatalog();
    return sendJson(res, 200, {
      authenticated: true,
      email: session.adminEmail || session.email,
      storageStatus: getStorageStatus(),
      catalog
    });
  }

  if (req.method !== "POST") {
    return sendJson(res, 405, { error: "Yalnızca GET ve POST desteklenir." });
  }

  let body;
  try {
    body = await readRequestBody(req);
  } catch (err) {
    return sendJson(res, 400, { error: err.message });
  }

  const action = body.action;

  // 1. Admin Giriş İşlemi
  if (action === "login") {
    const inputEmail = String(body.email || "").toLowerCase().trim();
    const inputPass = String(body.password || "");

    const verifiedCfg = await verifyAdminCredentials(inputEmail, inputPass);
    if (!verifiedCfg) {
      return sendJson(res, 401, { error: "E-posta adresi veya şifre hatalı." });
    }

    const token = await createAdminToken(verifiedCfg.adminEmail, verifiedCfg);
    const catalog = await readCatalog();
    return sendJson(res, 200, {
      ok: true,
      token,
      email: verifiedCfg.adminEmail,
      storageStatus: getStorageStatus(),
      catalog
    });
  }

  // Diğer tüm işlemler için oturum doğrulaması zorunludur
  const token = extractTokenFromReq(req);
  const session = await verifyAdminToken(token);
  if (!session) {
    return sendJson(res, 401, { error: "Oturum süreniz doldu veya yetkiniz yok. Lütfen tekrar giriş yapın." });
  }

  // 2. Yönetici Giriş E-postası ve Şifresi Güncelleme İşlemi
  if (action === "updateCredentials") {
    try {
      const updatedCfg = await updateAdminCredentials(
        body.currentPassword,
        body.newEmail,
        body.newPassword
      );
      const freshToken = await createAdminToken(updatedCfg.adminEmail, updatedCfg);
      return sendJson(res, 200, {
        ok: true,
        token: freshToken,
        email: updatedCfg.adminEmail
      });
    } catch (err) {
      return sendJson(res, 400, { error: err.message });
    }
  }

  // 3. Görsel Yükleme İşlemi
  if (action === "uploadImage") {
    if (!body.filename || !body.base64) {
      return sendJson(res, 400, { error: "Görsel verisi eksik." });
    }
    try {
      const imagePath = await saveUploadedImage(body.filename, body.base64);
      return sendJson(res, 200, { ok: true, imagePath });
    } catch (err) {
      return sendJson(res, 500, { error: err.message });
    }
  }

  // 4. Katalog (Koleksiyonlar, Ürünler ve Tüm Vitrin/Mağaza Ayarları) Kaydetme İşlemi
  if (action === "saveCatalog") {
    const cat = body.catalog;
    if (!cat || !Array.isArray(cat.collections) || !Array.isArray(cat.products)) {
      return sendJson(res, 400, { error: "Geçersiz katalog formatı." });
    }
    try {
      const saved = await writeCatalog(cat, body.commitMessage || "Admin panelinden katalog güncellendi");
      return sendJson(res, 200, { ok: true, catalog: saved });
    } catch (err) {
      return sendJson(res, 500, { error: err.message });
    }
  }

  // 5. Ziyaretçi ve Ürün İlgi Analitiği Okuma / Sıfırlama
  if (action === "getAnalytics") {
    try {
      const analytics = await readAnalytics();
      return sendJson(res, 200, { ok: true, analytics });
    } catch (err) {
      return sendJson(res, 500, { error: err.message });
    }
  }

  if (action === "resetAnalytics") {
    try {
      const analytics = await resetAnalyticsData();
      return sendJson(res, 200, { ok: true, analytics });
    } catch (err) {
      return sendJson(res, 500, { error: err.message });
    }
  }

  return sendJson(res, 400, { error: "Bilinmeyen işlem." });
};
