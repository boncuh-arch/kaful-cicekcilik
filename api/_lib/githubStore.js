const crypto = require("crypto");
const fs = require("fs");
const path = require("path");

const DEFAULT_REPO = process.env.GITHUB_REPO || "boncuh-arch/kaful-cicekcilik";
const DEFAULT_BRANCH = process.env.GITHUB_BRANCH || "main";
const PUBLIC_DIR = path.resolve(__dirname, "../../public");
const DATA_DIR = path.resolve(__dirname, "../../data");
const LOCAL_CATALOG_PATH = path.join(PUBLIC_DIR, "catalog.json");
const LOCAL_ADMIN_CONFIG_PATH = path.join(DATA_DIR, "admin-config.json");

function isVercelProd() {
  return Boolean(process.env.VERCEL);
}

function getStorageStatus() {
  if (!isVercelProd()) {
    return {
      mode: "local",
      repo: DEFAULT_REPO,
      writable: true,
      label: "Yerel Sunucu (Geliştirme Modu — Anında Kayıt Aktif)"
    };
  }
  const hasToken = Boolean(process.env.GITHUB_TOKEN);
  return {
    mode: "github",
    repo: DEFAULT_REPO,
    writable: hasToken,
    label: hasToken
      ? `GitHub Bulut Depolama Aktif (${DEFAULT_REPO})`
      : `Okuma Aktif · Yazma İçin GITHUB_TOKEN Bekleniyor (${DEFAULT_REPO})`
  };
}

function safeCompare(a, b) {
  const bufA = Buffer.from(String(a || ""), "utf8");
  const bufB = Buffer.from(String(b || ""), "utf8");
  if (bufA.length !== bufB.length) return false;
  return crypto.timingSafeEqual(bufA, bufB);
}

function hashPassword(password, salt) {
  return crypto.scryptSync(String(password), String(salt), 64).toString("hex");
}

async function githubRequest(repoPath, options = {}) {
  const token = process.env.GITHUB_TOKEN;
  const url = `https://api.github.com/repos/${DEFAULT_REPO}/contents/${repoPath}${options.query || ""}`;
  const headers = {
    "Accept": "application/vnd.github+json",
    "User-Agent": "Kaful-Cicekcilik-CMS",
    "X-GitHub-Api-Version": "2022-11-28"
  };
  if (token) {
    headers["Authorization"] = `Bearer ${token}`;
  }
  if (options.body) {
    headers["Content-Type"] = "application/json";
  }

  return fetch(url, {
    method: options.method || "GET",
    headers,
    body: options.body ? JSON.stringify(options.body) : undefined,
    cache: "no-store"
  });
}

async function readAdminConfig() {
  if (isVercelProd() || process.env.GITHUB_TOKEN) {
    try {
      const res = await githubRequest("data/admin-config.json", {
        query: `?ref=${encodeURIComponent(DEFAULT_BRANCH)}`
      });
      if (res.ok) {
        const json = await res.json();
        const decoded = Buffer.from(json.content, "base64").toString("utf8");
        return JSON.parse(decoded);
      }
    } catch (err) {
      console.error("GitHub admin-config okuma hatasi, yerel dosyaya geciliyor:", err.message);
    }
  }

  if (fs.existsSync(LOCAL_ADMIN_CONFIG_PATH)) {
    return JSON.parse(fs.readFileSync(LOCAL_ADMIN_CONFIG_PATH, "utf8"));
  }

  // Yedek varsayılan yapılandırma
  const fallbackSalt = "kaful-default-salt-v1";
  return {
    adminEmail: (process.env.ADMIN_EMAIL || "info@kafulcicekcilik.com").toLowerCase().trim(),
    passwordSalt: fallbackSalt,
    passwordHash: hashPassword(process.env.ADMIN_PASSWORD || "kaful2026", fallbackSalt),
    sessionSecret: "kaful-fallback-session-secret"
  };
}

async function writeAdminConfig(newConfig, commitMessage = "Admin giris ayarlari guncellendi") {
  newConfig.updatedAt = new Date().toISOString();
  const formatted = JSON.stringify(newConfig, null, 2) + "\n";

  if (isVercelProd()) {
    if (!process.env.GITHUB_TOKEN) {
      throw new Error("GITHUB_TOKEN ortam değişkeni tanımlı değil. Lütfen Vercel ayarlarına ekleyin.");
    }
    let sha;
    const existingRes = await githubRequest("data/admin-config.json", {
      query: `?ref=${encodeURIComponent(DEFAULT_BRANCH)}`
    });
    if (existingRes.ok) {
      const existingJson = await existingRes.json();
      sha = existingJson.sha;
    }

    const putRes = await githubRequest("data/admin-config.json", {
      method: "PUT",
      body: {
        message: commitMessage,
        content: Buffer.from(formatted, "utf8").toString("base64"),
        branch: DEFAULT_BRANCH,
        ...(sha ? { sha } : {})
      }
    });

    if (!putRes.ok) {
      const errTxt = await putRes.text();
      throw new Error(`Admin ayarları GitHub'a kaydedilemedi (${putRes.status}): ${errTxt}`);
    }
    return newConfig;
  }

  fs.mkdirSync(DATA_DIR, { recursive: true });
  fs.writeFileSync(LOCAL_ADMIN_CONFIG_PATH, formatted, "utf8");
  return newConfig;
}

function getSigningKeyFromConfig(adminCfg) {
  const base = process.env.ADMIN_SESSION_SECRET || adminCfg.sessionSecret || "kaful-session-key";
  return crypto.createHash("sha256").update(`kaful-admin:${base}`).digest();
}

async function verifyAdminCredentials(email, password) {
  const cfg = await readAdminConfig();
  const inputEmail = String(email || "").toLowerCase().trim();
  const expectedEmail = String(process.env.ADMIN_EMAIL || cfg.adminEmail || "info@kafulcicekcilik.com")
    .toLowerCase()
    .trim();

  if (!safeCompare(inputEmail, expectedEmail)) {
    return null;
  }

  // Eğer ortam değişkeninde ADMIN_PASSWORD açıkça verilmişse onu da kabul et, aksi halde scrypt özetini doğrula
  if (process.env.ADMIN_PASSWORD) {
    if (safeCompare(String(password || ""), process.env.ADMIN_PASSWORD)) {
      return cfg;
    }
  }

  const computedHash = hashPassword(String(password || ""), cfg.passwordSalt);
  if (safeCompare(computedHash, cfg.passwordHash)) {
    return cfg;
  }
  return null;
}

async function updateAdminCredentials(currentPassword, newEmail, newPassword) {
  const cfg = await readAdminConfig();
  const valid = await verifyAdminCredentials(cfg.adminEmail, currentPassword);
  if (!valid) {
    throw new Error("Mevcut şifreniz hatalı. Güvenliğiniz için mevcut şifrenizi doğru girmelisiniz.");
  }

  const updatedEmail = String(newEmail || cfg.adminEmail).toLowerCase().trim();
  if (!updatedEmail || !updatedEmail.includes("@")) {
    throw new Error("Lütfen geçerli bir yönetici e-posta adresi girin.");
  }

  let passwordSalt = cfg.passwordSalt;
  let passwordHash = cfg.passwordHash;
  let sessionSecret = cfg.sessionSecret;

  if (newPassword && String(newPassword).trim().length > 0) {
    if (String(newPassword).trim().length < 6) {
      throw new Error("Yeni şifre en az 6 karakter olmalıdır.");
    }
    passwordSalt = crypto.randomBytes(16).toString("hex");
    passwordHash = hashPassword(String(newPassword).trim(), passwordSalt);
    sessionSecret = crypto.randomBytes(32).toString("hex");
  }

  const updatedCfg = {
    adminEmail: updatedEmail,
    passwordSalt,
    passwordHash,
    sessionSecret
  };

  await writeAdminConfig(updatedCfg, "Admin paneli uzerinden yonetici giris bilgileri guncellendi");
  return updatedCfg;
}

async function createAdminToken(email, preloadedCfg) {
  const cfg = preloadedCfg || (await readAdminConfig());
  const payload = {
    email: String(email).toLowerCase().trim(),
    exp: Date.now() + 7 * 24 * 60 * 60 * 1000
  };
  const data = Buffer.from(JSON.stringify(payload), "utf8").toString("base64url");
  const sig = crypto.createHmac("sha256", getSigningKeyFromConfig(cfg)).update(data).digest("base64url");
  return `${data}.${sig}`;
}

async function verifyAdminToken(token) {
  if (!token || typeof token !== "string" || !token.includes(".")) return null;
  const [data, sig] = token.split(".");
  const cfg = await readAdminConfig();
  const expected = crypto.createHmac("sha256", getSigningKeyFromConfig(cfg)).update(data).digest("base64url");
  if (!safeCompare(sig, expected)) return null;
  try {
    const payload = JSON.parse(Buffer.from(data, "base64url").toString("utf8"));
    if (!payload.exp || Date.now() > payload.exp) return null;
    return { ...payload, adminEmail: cfg.adminEmail };
  } catch {
    return null;
  }
}

function extractTokenFromReq(req) {
  const auth = req.headers["authorization"] || "";
  if (auth.startsWith("Bearer ")) {
    return auth.slice(7).trim();
  }
  return null;
}

async function readCatalog() {
  if (isVercelProd() || process.env.GITHUB_TOKEN) {
    try {
      const res = await githubRequest("public/catalog.json", {
        query: `?ref=${encodeURIComponent(DEFAULT_BRANCH)}`
      });
      if (res.ok) {
        const json = await res.json();
        const decoded = Buffer.from(json.content, "base64").toString("utf8");
        return JSON.parse(decoded);
      }
    } catch (err) {
      console.error("GitHub catalog okuma hatasi, yerel dosyaya geciliyor:", err.message);
    }
  }

  const raw = fs.readFileSync(LOCAL_CATALOG_PATH, "utf8");
  return JSON.parse(raw);
}

async function writeCatalog(catalogData, commitMessage = "Admin paneli uzerinden katalog guncellendi") {
  catalogData.updatedAt = new Date().toISOString();
  const formatted = JSON.stringify(catalogData, null, 2) + "\n";

  if (isVercelProd()) {
    if (!process.env.GITHUB_TOKEN) {
      throw new Error("GITHUB_TOKEN ortam değişkeni tanımlı değil. Lütfen Vercel ayarlarına ekleyin.");
    }
    const existingRes = await githubRequest("public/catalog.json", {
      query: `?ref=${encodeURIComponent(DEFAULT_BRANCH)}`
    });
    let sha;
    if (existingRes.ok) {
      const existingJson = await existingRes.json();
      sha = existingJson.sha;
    }

    const putRes = await githubRequest("public/catalog.json", {
      method: "PUT",
      body: {
        message: commitMessage,
        content: Buffer.from(formatted, "utf8").toString("base64"),
        branch: DEFAULT_BRANCH,
        ...(sha ? { sha } : {})
      }
    });

    if (!putRes.ok) {
      const errTxt = await putRes.text();
      throw new Error(`GitHub kayıt hatası (${putRes.status}): ${errTxt}`);
    }
    return catalogData;
  }

  fs.writeFileSync(LOCAL_CATALOG_PATH, formatted, "utf8");
  return catalogData;
}

async function saveUploadedImage(filename, base64Data) {
  const safeName = filename
    .toLowerCase()
    .replace(/[^a-z0-9._-]/g, "-")
    .replace(/-+/g, "-");
  const repoFilePath = `public/images/uploads/${safeName}`;
  const cleanBase64 = base64Data.replace(/^data:image\/\w+;base64,/, "");

  if (isVercelProd()) {
    if (!process.env.GITHUB_TOKEN) {
      throw new Error("GITHUB_TOKEN ortam değişkeni tanımlı değil.");
    }
    let sha;
    const checkRes = await githubRequest(repoFilePath, {
      query: `?ref=${encodeURIComponent(DEFAULT_BRANCH)}`
    });
    if (checkRes.ok) {
      const checkJson = await checkRes.json();
      sha = checkJson.sha;
    }

    const putRes = await githubRequest(repoFilePath, {
      method: "PUT",
      body: {
        message: `Yeni urun gorseli yuklendi: ${safeName}`,
        content: cleanBase64,
        branch: DEFAULT_BRANCH,
        ...(sha ? { sha } : {})
      }
    });

    if (!putRes.ok) {
      const errTxt = await putRes.text();
      throw new Error(`Görsel GitHub'a yüklenemedi (${putRes.status}): ${errTxt}`);
    }

    return `/api/media?file=${encodeURIComponent(safeName)}`;
  }

  const uploadsDir = path.join(PUBLIC_DIR, "images", "uploads");
  fs.mkdirSync(uploadsDir, { recursive: true });
  fs.writeFileSync(path.join(uploadsDir, safeName), Buffer.from(cleanBase64, "base64"));
  return `/images/uploads/${safeName}`;
}

async function readUploadedMedia(safeName) {
  const clean = path.basename(String(safeName || ""));
  if (!clean) return null;

  if (isVercelProd() || process.env.GITHUB_TOKEN) {
    const res = await githubRequest(`public/images/uploads/${clean}`, {
      query: `?ref=${encodeURIComponent(DEFAULT_BRANCH)}`
    });
    if (res.ok) {
      const json = await res.json();
      return Buffer.from(json.content, "base64");
    }
  }

  const localPath = path.join(PUBLIC_DIR, "images", "uploads", clean);
  if (fs.existsSync(localPath)) {
    return fs.readFileSync(localPath);
  }
  return null;
}

module.exports = {
  isVercelProd,
  getStorageStatus,
  safeCompare,
  verifyAdminCredentials,
  updateAdminCredentials,
  createAdminToken,
  verifyAdminToken,
  extractTokenFromReq,
  readCatalog,
  writeCatalog,
  saveUploadedImage,
  readUploadedMedia
};
