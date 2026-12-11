const crypto = require("crypto");
const fs = require("fs");
const path = require("path");
const { isVercelProd } = require("./githubStore");

const DEFAULT_REPO = process.env.GITHUB_REPO || "boncuh-arch/kaful-cicekcilik";
const DEFAULT_BRANCH = process.env.GITHUB_BRANCH || "main";
const ANALYTICS_BRANCH = process.env.GITHUB_ANALYTICS_BRANCH || "analytics-data";
const DATA_DIR = path.resolve(__dirname, "../../data");
const LOCAL_STATS_PATH = path.join(DATA_DIR, "stats.json");

function createEmptyStats() {
  return {
    updatedAt: new Date().toISOString(),
    totals: {
      pageviews: 0,
      uniqueVisitors: 0,
      productViews: 0,
      whatsappClicks: 0
    },
    daily: {},
    products: {},
    collections: {},
    sources: {
      "Doğrudan Giriş": 0,
      "Google Arama": 0,
      "Instagram": 0,
      "WhatsApp": 0,
      "Diğer": 0
    },
    devices: {
      mobile: 0,
      desktop: 0
    }
  };
}

function getIstanbulDateKey(date = new Date()) {
  try {
    const fmt = new Intl.DateTimeFormat("en-CA", {
      timeZone: "Europe/Istanbul",
      year: "numeric",
      month: "2-digit",
      day: "2-digit"
    });
    return fmt.format(date); // YYYY-MM-DD
  } catch {
    return date.toISOString().slice(0, 10);
  }
}

function classifySource(referrer, utmSource) {
  const utm = String(utmSource || "").toLowerCase().trim();
  const ref = String(referrer || "").toLowerCase().trim();

  if (utm.includes("ig") || utm.includes("instagram") || ref.includes("instagram.com")) {
    return "Instagram";
  }
  if (utm.includes("google") || ref.includes("google.")) {
    return "Google Arama";
  }
  if (utm.includes("wa") || utm.includes("whatsapp") || ref.includes("whatsapp.com") || ref.includes("wa.me")) {
    return "WhatsApp";
  }
  if (!ref || ref.includes("kafulcicekcilik.com") || ref.includes("localhost") || ref.includes("127.0.0.1")) {
    return "Doğrudan Giriş";
  }
  return "Diğer";
}

function classifyDevice(userAgent) {
  const ua = String(userAgent || "").toLowerCase();
  if (/mobile|android|iphone|ipad|ipod|iemobile|opera mini/i.test(ua)) {
    return "mobile";
  }
  return "desktop";
}

function isBotTraffic(userAgent) {
  if (!isVercelProd()) return false;
  const ua = String(userAgent || "");
  if (!ua) return true;
  return /bot|crawl|spider|slurp|facebookexternalhit|whatsapp|twitterbot|linkedinbot|embedly|quora|pinterest|slackbot|discordbot|headlesschrome|lighthouse|vercel-screenshot|uptimerobot/i.test(
    ua
  );
}

function computeVisitorHash(dateKey, ip, userAgent) {
  return crypto
    .createHash("sha256")
    .update(`kaful-v1:${dateKey}:${ip || "0.0.0.0"}:${userAgent || "ua"}`)
    .digest("hex")
    .slice(0, 12);
}

async function githubApi(apiPath, options = {}) {
  const token = process.env.GITHUB_TOKEN;
  const url = `https://api.github.com/repos/${DEFAULT_REPO}${apiPath}`;
  const headers = {
    Accept: "application/vnd.github+json",
    "User-Agent": "Kaful-Cicekcilik-Analytics",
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

async function ensureAnalyticsBranchExists() {
  const check = await githubApi(`/git/ref/heads/${encodeURIComponent(ANALYTICS_BRANCH)}`);
  if (check.ok) return true;

  const mainRef = await githubApi(`/git/ref/heads/${encodeURIComponent(DEFAULT_BRANCH)}`);
  if (!mainRef.ok) return false;
  const mainJson = await mainRef.json();
  const sha = mainJson?.object?.sha;
  if (!sha) return false;

  const created = await githubApi("/git/refs", {
    method: "POST",
    body: {
      ref: `refs/heads/${ANALYTICS_BRANCH}`,
      sha
    }
  });
  return created.ok || created.status === 422;
}

async function readAnalyticsWithSha() {
  if (isVercelProd() && process.env.GITHUB_TOKEN) {
    try {
      const res = await githubApi(
        `/contents/stats.json?ref=${encodeURIComponent(ANALYTICS_BRANCH)}`
      );
      if (res.ok) {
        const json = await res.json();
        const decoded = Buffer.from(json.content, "base64").toString("utf8");
        const parsed = JSON.parse(decoded);
        return { stats: { ...createEmptyStats(), ...parsed }, sha: json.sha };
      }
    } catch (err) {
      console.error("GitHub stats.json okuma hatasi:", err.message);
    }
    return { stats: createEmptyStats(), sha: null };
  }

  if (fs.existsSync(LOCAL_STATS_PATH)) {
    try {
      const parsed = JSON.parse(fs.readFileSync(LOCAL_STATS_PATH, "utf8"));
      return { stats: { ...createEmptyStats(), ...parsed }, sha: null };
    } catch {
      return { stats: createEmptyStats(), sha: null };
    }
  }

  return { stats: createEmptyStats(), sha: null };
}

async function readAnalytics() {
  const { stats } = await readAnalyticsWithSha();
  return stats;
}

function pruneOldBuckets(stats) {
  const keys = Object.keys(stats.daily || {}).sort();
  // Son 120 günü günlük kırılımda tut
  if (keys.length > 120) {
    const toRemove = keys.slice(0, keys.length - 120);
    toRemove.forEach((k) => delete stats.daily[k]);
  }
  // Gizlilik ve boyut için 7 günden eski günlerdeki anonim hash dizisini temizle (sayısal uniqueVisitors korunur)
  const remaining = Object.keys(stats.daily || {}).sort();
  if (remaining.length > 7) {
    const oldHashDays = remaining.slice(0, remaining.length - 7);
    oldHashDays.forEach((k) => {
      if (stats.daily[k] && Array.isArray(stats.daily[k].visitorHashes)) {
        delete stats.daily[k].visitorHashes;
      }
    });
  }
}

async function mutateAnalytics(mutatorFn, commitLabel = "[skip ci] Analitik guncellendi") {
  if (isVercelProd()) {
    if (!process.env.GITHUB_TOKEN) {
      return createEmptyStats();
    }
    await ensureAnalyticsBranchExists();

    for (let attempt = 0; attempt < 3; attempt++) {
      const { stats, sha } = await readAnalyticsWithSha();
      mutatorFn(stats);
      pruneOldBuckets(stats);
      stats.updatedAt = new Date().toISOString();

      const formatted = JSON.stringify(stats, null, 2) + "\n";
      const putRes = await githubApi("/contents/stats.json", {
        method: "PUT",
        body: {
          message: commitLabel,
          content: Buffer.from(formatted, "utf8").toString("base64"),
          branch: ANALYTICS_BRANCH,
          ...(sha ? { sha } : {})
        }
      });

      if (putRes.ok) {
        return stats;
      }
      // 409 veya 422 SHA çakışmasında kısa bekleyip güncel veri üzerine yeniden uygula
      if (putRes.status !== 409 && putRes.status !== 422) {
        const txt = await putRes.text();
        throw new Error(`Analitik kayıt hatası (${putRes.status}): ${txt}`);
      }
      await new Promise((r) => setTimeout(r, 120 * (attempt + 1)));
    }
    throw new Error("Analitik eşzamanlı kayıt çakışması aşıldı.");
  }

  // Yerel mod
  const { stats } = await readAnalyticsWithSha();
  mutatorFn(stats);
  pruneOldBuckets(stats);
  stats.updatedAt = new Date().toISOString();
  fs.mkdirSync(DATA_DIR, { recursive: true });
  fs.writeFileSync(LOCAL_STATS_PATH, JSON.stringify(stats, null, 2) + "\n", "utf8");
  return stats;
}

async function recordAnalyticsEvent(eventPayload, reqMeta = {}) {
  if (isBotTraffic(reqMeta.userAgent)) {
    return { skipped: "bot" };
  }

  const type = String(eventPayload.type || "").trim();
  const allowedTypes = ["pageview", "product_view", "whatsapp_click"];
  if (!allowedTypes.includes(type)) {
    return { skipped: "invalid_type" };
  }

  const dateKey = getIstanbulDateKey();
  const visitorHash = computeVisitorHash(dateKey, reqMeta.ip, reqMeta.userAgent);
  const source = classifySource(eventPayload.referrer || reqMeta.referrer, eventPayload.utmSource);
  const device = classifyDevice(reqMeta.userAgent);

  const code = String(eventPayload.code || "").replace(/^#+/, "").trim().toUpperCase();
  const title = String(eventPayload.title || "").trim();
  const collectionId = String(eventPayload.collectionId || "").trim();
  const collectionLabel = String(eventPayload.collectionLabel || "").trim();

  await mutateAnalytics((stats) => {
    stats.totals = stats.totals || { pageviews: 0, uniqueVisitors: 0, productViews: 0, whatsappClicks: 0 };
    stats.daily = stats.daily || {};
    stats.products = stats.products || {};
    stats.collections = stats.collections || {};
    stats.sources = stats.sources || {};
    stats.devices = stats.devices || { mobile: 0, desktop: 0 };

    if (!stats.daily[dateKey]) {
      stats.daily[dateKey] = {
        pageviews: 0,
        uniqueVisitors: 0,
        visitorHashes: [],
        productViews: 0,
        whatsappClicks: 0,
        sources: {},
        devices: { mobile: 0, desktop: 0 },
        products: {}
      };
    }

    const day = stats.daily[dateKey];
    day.visitorHashes = Array.isArray(day.visitorHashes) ? day.visitorHashes : [];
    day.sources = day.sources || {};
    day.devices = day.devices || { mobile: 0, desktop: 0 };
    day.products = day.products || {};

    // Tekil ziyaretçi kontrolü (günlük anonim hash)
    const isNewDailyVisitor = !day.visitorHashes.includes(visitorHash);
    if (isNewDailyVisitor) {
      day.visitorHashes.push(visitorHash);
      day.uniqueVisitors = (day.uniqueVisitors || 0) + 1;
      stats.totals.uniqueVisitors = (stats.totals.uniqueVisitors || 0) + 1;

      stats.devices[device] = (stats.devices[device] || 0) + 1;
      day.devices[device] = (day.devices[device] || 0) + 1;
    }

    // Kaynak dağılımı: yeni günlük ziyaretçide veya dış kampanya/yönlendirme (Instagram, Google, WhatsApp) girişinde kaydet
    if (isNewDailyVisitor || (type === "pageview" && source !== "Doğrudan Giriş")) {
      stats.sources[source] = (stats.sources[source] || 0) + 1;
      day.sources[source] = (day.sources[source] || 0) + 1;
    }

    if (type === "pageview") {
      stats.totals.pageviews = (stats.totals.pageviews || 0) + 1;
      day.pageviews = (day.pageviews || 0) + 1;
    }

    if (type === "product_view") {
      stats.totals.productViews = (stats.totals.productViews || 0) + 1;
      day.productViews = (day.productViews || 0) + 1;

      if (code) {
        if (!stats.products[code]) {
          stats.products[code] = {
            code,
            title: title || code,
            collection: collectionLabel || "Özel Koleksiyon",
            views: 0,
            whatsappClicks: 0
          };
        }
        if (title) stats.products[code].title = title;
        if (collectionLabel) stats.products[code].collection = collectionLabel;
        stats.products[code].views = (stats.products[code].views || 0) + 1;
        stats.products[code].lastInteractionAt = new Date().toISOString();

        day.products[code] = day.products[code] || { views: 0, whatsappClicks: 0 };
        day.products[code].views += 1;
      }

      if (collectionId || collectionLabel) {
        const cKey = collectionId || collectionLabel;
        stats.collections[cKey] = stats.collections[cKey] || {
          id: cKey,
          label: collectionLabel || cKey,
          views: 0,
          whatsappClicks: 0
        };
        if (collectionLabel) stats.collections[cKey].label = collectionLabel;
        stats.collections[cKey].views += 1;
      }
    }

    if (type === "whatsapp_click") {
      stats.totals.whatsappClicks = (stats.totals.whatsappClicks || 0) + 1;
      day.whatsappClicks = (day.whatsappClicks || 0) + 1;

      if (code) {
        if (!stats.products[code]) {
          stats.products[code] = {
            code,
            title: title || code,
            collection: collectionLabel || "Özel Koleksiyon",
            views: 0,
            whatsappClicks: 0
          };
        }
        if (title) stats.products[code].title = title;
        if (collectionLabel) stats.products[code].collection = collectionLabel;
        stats.products[code].whatsappClicks = (stats.products[code].whatsappClicks || 0) + 1;
        stats.products[code].lastInteractionAt = new Date().toISOString();

        day.products[code] = day.products[code] || { views: 0, whatsappClicks: 0 };
        day.products[code].whatsappClicks += 1;
      }

      if (collectionId || collectionLabel) {
        const cKey = collectionId || collectionLabel;
        stats.collections[cKey] = stats.collections[cKey] || {
          id: cKey,
          label: collectionLabel || cKey,
          views: 0,
          whatsappClicks: 0
        };
        if (collectionLabel) stats.collections[cKey].label = collectionLabel;
        stats.collections[cKey].whatsappClicks += 1;
      }
    }
  });

  return { ok: true };
}

async function resetAnalyticsData() {
  return mutateAnalytics((stats) => {
    const fresh = createEmptyStats();
    Object.keys(stats).forEach((k) => delete stats[k]);
    Object.assign(stats, fresh);
  }, "[skip ci] Analitik sayaclari sifirlandi");
}

module.exports = {
  ANALYTICS_BRANCH,
  readAnalytics,
  recordAnalyticsEvent,
  resetAnalyticsData
};
