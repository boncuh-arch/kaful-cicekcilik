const crypto = require("crypto");
const fs = require("fs");
const path = require("path");

const DEFAULT_REPO = process.env.GITHUB_REPO || "boncuh-arch/kaful-cicekcilik";
const DEFAULT_BRANCH = process.env.GITHUB_BRANCH || "main";
const PUBLIC_DIR = path.resolve(__dirname, "../../public");
const LOCAL_CATALOG_PATH = path.join(PUBLIC_DIR, "catalog.json");

function isVercelProd() {
  return Boolean(process.env.VERCEL);
}

function getSigningSecret() {
  const base = process.env.ADMIN_SESSION_SECRET || process.env.ADMIN_PASSWORD || "local-dev-secret-only";
  return crypto.createHash("sha256").update(`kaful-admin:${base}`).digest();
}

function safeCompare(a, b) {
  const bufA = Buffer.from(String(a || ""), "utf8");
  const bufB = Buffer.from(String(b || ""), "utf8");
  if (bufA.length !== bufB.length) return false;
  return crypto.timingSafeEqual(bufA, bufB);
}

function createAdminToken(email) {
  const payload = {
    email: String(email).toLowerCase().trim(),
    exp: Date.now() + 7 * 24 * 60 * 60 * 1000 // 7 gün geçerli
  };
  const data = Buffer.from(JSON.stringify(payload), "utf8").toString("base64url");
  const sig = crypto.createHmac("sha256", getSigningSecret()).update(data).digest("base64url");
  return `${data}.${sig}`;
}

function verifyAdminToken(token) {
  if (!token || typeof token !== "string" || !token.includes(".")) return null;
  const [data, sig] = token.split(".");
  const expected = crypto.createHmac("sha256", getSigningSecret()).update(data).digest("base64url");
  if (!safeCompare(sig, expected)) return null;
  try {
    const payload = JSON.parse(Buffer.from(data, "base64url").toString("utf8"));
    if (!payload.exp || Date.now() > payload.exp) return null;
    return payload;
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

  const res = await fetch(url, {
    method: options.method || "GET",
    headers,
    body: options.body ? JSON.stringify(options.body) : undefined,
    cache: "no-store"
  });
  return res;
}

async function readCatalog() {
  // 1. GitHub üzerinden en güncel catalog.json okuma (Vercel ortamında veya GITHUB_TOKEN varsa)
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

  // 2. Yerel dosya geri dönüşü (localhost veya ilk kurulum)
  const raw = fs.readFileSync(LOCAL_CATALOG_PATH, "utf8");
  return JSON.parse(raw);
}

async function writeCatalog(catalogData, commitMessage = "Admin paneli uzerinden katalog guncellendi") {
  catalogData.updatedAt = new Date().toISOString();
  const formatted = JSON.stringify(catalogData, null, 2) + "\n";

  // Vercel üzerinde GITHUB_TOKEN ile doğrudan GitHub deposuna kaydet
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

  // Yerel geliştirme modunda doğrudan diske kaydet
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

    // /api/media uzerinden beklemeden aninda (0 sn gecikmeyle) gosterilir!
    return `/api/media?file=${encodeURIComponent(safeName)}`;
  }

  // Yerel geliştirme modunda public/images/uploads klasörüne kaydet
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
  safeCompare,
  createAdminToken,
  verifyAdminToken,
  extractTokenFromReq,
  readCatalog,
  writeCatalog,
  saveUploadedImage,
  readUploadedMedia
};
