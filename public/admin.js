(function () {
  const TOKEN_KEY = "kaful_admin_token_v1";

  let authToken = localStorage.getItem(TOKEN_KEY) || "";
  let currentAdminEmail = "info@kafulcicekcilik.com";
  let currentStorageStatus = null;
  let analyticsData = null;
  let catalog = {
    settings: {},
    collections: [],
    products: []
  };

  // Yardımcılar
  function escapeHtml(str) {
    return String(str || "")
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#39;");
  }

  function slugifyTr(text) {
    const map = {
      ç: "c", Ç: "c", ğ: "g", Ğ: "g", ı: "i", İ: "i",
      ö: "o", Ö: "o", ş: "s", Ş: "s", ü: "u", Ü: "u"
    };
    return String(text || "")
      .split("")
      .map((ch) => map[ch] || ch)
      .join("")
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-+|-+$/g, "");
  }

  function resolveImgSrc(src) {
    if (!src) return "/images/kaful-logo-kare.png";
    if (/^(https?:\/\/|data:|\/)/i.test(src)) return src;
    return `/${String(src).replace(/^\/+/, "")}`;
  }

  function cleanCode(raw) {
    return String(raw || "").replace(/^#+/, "").trim().toUpperCase();
  }

  function suggestNextProductCode() {
    const rawPrefix = ((catalog.settings && catalog.settings.skuPrefix) || "KFL-").trim().toUpperCase();
    const prefix = rawPrefix.endsWith("-") ? rawPrefix : `${rawPrefix}-`;
    let maxNum = 100;
    (catalog.products || []).forEach((p) => {
      const m = String(p.code || "").match(/(\d+)/);
      if (m) {
        const n = parseInt(m[1], 10);
        if (n > maxNum) maxNum = n;
      }
    });
    return `${prefix}${maxNum + 1}`;
  }

  function switchTab(targetTab) {
    document.querySelectorAll(".admin-tab").forEach((b) => {
      b.classList.toggle("is-active", b.getAttribute("data-tab") === targetTab);
    });
    document.getElementById("tab-products").hidden = targetTab !== "products";
    document.getElementById("tab-collections").hidden = targetTab !== "collections";
    document.getElementById("tab-analytics").hidden = targetTab !== "analytics";
    document.getElementById("tab-settings").hidden = targetTab !== "settings";
    if (targetTab === "analytics") {
      loadAnalyticsReport();
    }
  }

  function showToast(message, isError = false) {
    const wrap = document.getElementById("toastContainer");
    if (!wrap) return;
    const el = document.createElement("div");
    el.className = `toast${isError ? " is-error" : ""}`;
    el.textContent = message;
    wrap.appendChild(el);
    setTimeout(() => {
      el.remove();
    }, 3800);
  }

  function setSaveStatus(text, isSaving = false) {
    const pill = document.getElementById("saveStatusPill");
    if (!pill) return;
    pill.textContent = text;
    pill.classList.toggle("is-saving", Boolean(isSaving));
  }

  async function apiAdmin(method, payload) {
    const headers = {};
    if (authToken) {
      headers["Authorization"] = `Bearer ${authToken}`;
    }
    if (payload) {
      headers["Content-Type"] = "application/json";
    }
    const res = await fetch("/api/admin", {
      method,
      headers,
      body: payload ? JSON.stringify(payload) : undefined,
      cache: "no-store"
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      if (res.status === 401 && payload?.action !== "login" && payload?.action !== "updateCredentials") {
        logout();
      }
      throw new Error(data.error || `İşlem başarısız (${res.status})`);
    }
    return data;
  }

  function sortCatalogInPlace() {
    catalog.collections = (catalog.collections || [])
      .sort((a, b) => (Number(a.order) || 0) - (Number(b.order) || 0))
      .map((c, i) => ({ ...c, order: i + 1 }));

    catalog.products = (catalog.products || [])
      .sort((a, b) => (Number(a.order) || 0) - (Number(b.order) || 0))
      .map((p, i) => ({
        ...p,
        code: cleanCode(p.code || `KFL-${101 + i}`),
        active: p.active !== false,
        order: i + 1
      }));
  }

  async function persistCatalog(commitMessage, successToastText) {
    sortCatalogInPlace();
    setSaveStatus("Kaydediliyor...", true);
    try {
      const res = await apiAdmin("POST", {
        action: "saveCatalog",
        catalog,
        commitMessage
      });
      catalog = res.catalog;
      sortCatalogInPlace();
      renderAll();
      setSaveStatus("Tüm değişiklikler yayında ✓", false);
      if (successToastText) showToast(successToastText, false);
    } catch (err) {
      setSaveStatus("Kaydetme hatası!", true);
      showToast(err.message, true);
      throw err;
    }
  }

  // Oturum Açma / Kapatma
  function showDashboard(loadedCatalog, email, storageStatus) {
    catalog = loadedCatalog || { settings: {}, collections: [], products: [] };
    if (email) currentAdminEmail = email;
    if (storageStatus) currentStorageStatus = storageStatus;
    sortCatalogInPlace();
    document.getElementById("loginScreen").hidden = true;
    document.getElementById("adminShell").hidden = false;
    renderAll();
  }

  function logout() {
    authToken = "";
    localStorage.removeItem(TOKEN_KEY);
    document.getElementById("adminShell").hidden = true;
    document.getElementById("loginScreen").hidden = false;
  }

  async function checkInitialSession() {
    if (!authToken) {
      logout();
      return;
    }
    try {
      const data = await apiAdmin("GET");
      if (data.authenticated && data.catalog) {
        showDashboard(data.catalog, data.email, data.storageStatus);
      } else {
        logout();
      }
    } catch {
      logout();
    }
  }

  // Arayüz Çizimi
  function renderStats() {
    const totalProds = catalog.products.length;
    const activeProds = catalog.products.filter((p) => p.active !== false).length;
    document.getElementById("statTotalProducts").textContent = String(totalProds);
    document.getElementById("statActiveProducts").textContent = `${activeProds} yayında · ${totalProds - activeProds} gizli`;
    document.getElementById("statTotalCollections").textContent = String(catalog.collections.length);
    document.getElementById("statWhatsappPhone").textContent =
      (catalog.settings && catalog.settings.phoneDisplay) || "0542 517 46 73";

    const topEmailEl = document.getElementById("topbarAdminEmail");
    if (topEmailEl) {
      topEmailEl.textContent = `Yönetici: ${currentAdminEmail}`;
    }

    const storageBadge = document.getElementById("settingsStorageBadge");
    const storageSub = document.getElementById("statStorageModeText");
    if (currentStorageStatus) {
      if (storageBadge) {
        storageBadge.textContent = currentStorageStatus.label;
        storageBadge.classList.toggle("is-warn", !currentStorageStatus.writable);
      }
      if (storageSub) {
        storageSub.textContent = currentStorageStatus.writable
          ? "Kodlu & görselli sipariş ve kayıt aktif"
          : "GITHUB_TOKEN tanımlanması bekleniyor";
      }
    }
  }

  function renderCollectionFilterDropdowns() {
    const filterSel = document.getElementById("productCollectionFilter");
    const currentFilter = filterSel.value || "all";
    filterSel.innerHTML = `<option value="all">Tüm Koleksiyonlar (${catalog.products.length})</option>`;

    catalog.collections.forEach((col) => {
      const cnt = catalog.products.filter((p) => p.category === col.id).length;
      const opt = document.createElement("option");
      opt.value = col.id;
      opt.textContent = `${col.label} (${cnt})`;
      filterSel.appendChild(opt);
    });

    if (Array.from(filterSel.options).some((o) => o.value === currentFilter)) {
      filterSel.value = currentFilter;
    }

    const editCatSel = document.getElementById("editProdCategory");
    const prevEditVal = editCatSel.value;
    editCatSel.innerHTML = "";
    catalog.collections.forEach((col) => {
      const opt = document.createElement("option");
      opt.value = col.id;
      opt.textContent = col.label;
      editCatSel.appendChild(opt);
    });
    if (prevEditVal && Array.from(editCatSel.options).some((o) => o.value === prevEditVal)) {
      editCatSel.value = prevEditVal;
    }
  }

  function renderProductList() {
    const wrap = document.getElementById("adminProductList");
    const q = (document.getElementById("productSearchInput").value || "").trim().toLowerCase();
    const colFilter = document.getElementById("productCollectionFilter").value || "all";
    const colMap = new Map(catalog.collections.map((c) => [c.id, c.label]));

    const filtered = catalog.products.filter((p) => {
      if (colFilter !== "all" && p.category !== colFilter) return false;
      if (!q) return true;
      const hay = `${p.code} ${p.title} ${p.badge || ""} ${p.shortDesc || ""}`.toLowerCase();
      return hay.includes(q);
    });

    wrap.innerHTML = "";

    if (filtered.length === 0) {
      wrap.innerHTML = `<div class="collection-list-card"><p class="muted-note" style="margin:0;">Aramanıza uygun ürün bulunamadı. Sağ üstten <strong>+ Yeni Ürün Ekle</strong> butonunu kullanabilirsiniz.</p></div>`;
      return;
    }

    filtered.forEach((prod) => {
      const realIdx = catalog.products.findIndex((x) => x.id === prod.id);
      const colName = colMap.get(prod.category) || "Koleksiyon Seçilmedi";
      const isActive = prod.active !== false;

      const row = document.createElement("article");
      row.className = `prod-row-card${isActive ? "" : " is-hidden-prod"}`;

      row.innerHTML = `
        <div class="prod-thumb-wrap" data-edit-prod="${escapeHtml(prod.id)}" title="Görseli ve bilgileri düzenlemek için tıklayın">
          <img src="${escapeHtml(resolveImgSrc(prod.image))}" alt="${escapeHtml(prod.title)}" loading="lazy" />
          <span class="prod-thumb-edit-hint">Görseli Değiştir</span>
        </div>

        <div class="prod-info-main">
          <div class="prod-chips-row">
            <span class="chip chip-code">#${escapeHtml(prod.code)}</span>
            <span class="chip chip-col">${escapeHtml(colName)}</span>
            ${prod.badge ? `<span class="chip chip-badge">${escapeHtml(prod.badge)}</span>` : ""}
            <span class="chip ${isActive ? "chip-status-on" : "chip-status-off"}">
              ${isActive ? "Yayında" : "Gizli"}
            </span>
          </div>

          <h3 class="prod-row-title">${escapeHtml(prod.title)}</h3>
          <p class="prod-row-desc">${escapeHtml(prod.shortDesc || "")}</p>

          <div class="prod-quick-price">
            <label>Fiyat</label>
            <input type="text" value="${escapeHtml(prod.price)}" data-price-input="${escapeHtml(prod.id)}" aria-label="Hızlı Fiyat" />
            <button type="button" class="btn btn-outline btn-sm" data-save-price="${escapeHtml(prod.id)}">
              Fiyatı Güncelle
            </button>
          </div>
        </div>

        <div class="prod-row-actions">
          <div class="prod-row-btn-group">
            <button type="button" class="icon-btn" data-move-prod="${escapeHtml(prod.id)}" data-dir="-1" ${realIdx === 0 ? "disabled" : ""} title="Yukarı Taşı">↑</button>
            <button type="button" class="icon-btn" data-move-prod="${escapeHtml(prod.id)}" data-dir="1" ${realIdx === catalog.products.length - 1 ? "disabled" : ""} title="Aşağı Taşı">↓</button>
            <button type="button" class="btn btn-outline btn-sm" data-toggle-prod="${escapeHtml(prod.id)}">
              ${isActive ? "Gizle" : "Yayınla"}
            </button>
            <a href="/u/${encodeURIComponent(prod.code)}" target="_blank" rel="noopener" class="btn btn-outline btn-sm" title="WhatsApp Ürün Önizleme Kartını Aç">
              WhatsApp Kartı ↗
            </a>
          </div>
          <div class="prod-row-btn-group">
            <button type="button" class="btn btn-primary btn-sm" data-edit-prod="${escapeHtml(prod.id)}">
              Düzenle / Görsel
            </button>
            <button type="button" class="btn btn-danger-outline btn-sm" data-del-prod="${escapeHtml(prod.id)}">
              Sil
            </button>
          </div>
        </div>
      `;

      wrap.appendChild(row);
    });

    wrap.querySelectorAll("[data-edit-prod]").forEach((el) => {
      el.addEventListener("click", () => {
        const prod = catalog.products.find((p) => p.id === el.getAttribute("data-edit-prod"));
        if (prod) openProductEditor(prod);
      });
    });

    wrap.querySelectorAll("[data-save-price]").forEach((btn) => {
      btn.addEventListener("click", async () => {
        const id = btn.getAttribute("data-save-price");
        const input = wrap.querySelector(`[data-price-input="${CSS.escape(id)}"]`);
        const prod = catalog.products.find((p) => p.id === id);
        if (!prod || !input) return;
        const newPrice = input.value.trim();
        if (!newPrice) {
          showToast("Fiyat alanı boş bırakılamaz.", true);
          return;
        }
        prod.price = newPrice;
        await persistCatalog(`Fiyat güncellendi: ${prod.code} (${newPrice})`, `#${prod.code} fiyatı "${newPrice}" olarak güncellendi.`);
      });
    });

    wrap.querySelectorAll("[data-toggle-prod]").forEach((btn) => {
      btn.addEventListener("click", async () => {
        const id = btn.getAttribute("data-toggle-prod");
        const prod = catalog.products.find((p) => p.id === id);
        if (!prod) return;
        prod.active = prod.active === false;
        await persistCatalog(
          `Ürün görünürlüğü değiştirildi: ${prod.code}`,
          `#${prod.code} ${prod.active ? "yayına alındı" : "gizlendi"}.`
        );
      });
    });

    wrap.querySelectorAll("[data-move-prod]").forEach((btn) => {
      btn.addEventListener("click", async () => {
        const id = btn.getAttribute("data-move-prod");
        const dir = parseInt(btn.getAttribute("data-dir"), 10);
        const idx = catalog.products.findIndex((p) => p.id === id);
        const swapIdx = idx + dir;
        if (idx < 0 || swapIdx < 0 || swapIdx >= catalog.products.length) return;
        const tmp = catalog.products[idx];
        catalog.products[idx] = catalog.products[swapIdx];
        catalog.products[swapIdx] = tmp;
        catalog.products.forEach((p, i) => {
          p.order = i + 1;
        });
        await persistCatalog("Ürün sıralaması güncellendi", "Ürün sıralaması güncellendi.");
      });
    });

    wrap.querySelectorAll("[data-del-prod]").forEach((btn) => {
      btn.addEventListener("click", async () => {
        const id = btn.getAttribute("data-del-prod");
        const prod = catalog.products.find((p) => p.id === id);
        if (!prod) return;
        if (!window.confirm(`"[#${prod.code}] ${prod.title}" ürününü silmek istediğinize emin misiniz?`)) return;
        catalog.products = catalog.products.filter((p) => p.id !== id);
        await persistCatalog(`Ürün silindi: ${prod.code}`, `#${prod.code} silindi.`);
      });
    });
  }

  function renderCollectionsList() {
    const wrap = document.getElementById("adminCollectionList");
    wrap.innerHTML = "";

    catalog.collections.forEach((col, idx) => {
      const prodCount = catalog.products.filter((p) => p.category === col.id).length;
      const row = document.createElement("div");
      row.className = "col-item-row";

      row.innerHTML = `
        <span class="col-order-badge">${idx + 1}</span>
        <div class="col-name-edit">
          <input type="text" value="${escapeHtml(col.label)}" data-col-label-input="${escapeHtml(col.id)}" aria-label="Koleksiyon Adı" />
          <span class="col-slug-note">Kod: <code>${escapeHtml(col.id)}</code> · <strong>${prodCount} ürün</strong></span>
        </div>
        <div class="prod-row-btn-group">
          <button type="button" class="icon-btn" data-move-col="${escapeHtml(col.id)}" data-dir="-1" ${idx === 0 ? "disabled" : ""} title="Yukarı">↑</button>
          <button type="button" class="icon-btn" data-move-col="${escapeHtml(col.id)}" data-dir="1" ${idx === catalog.collections.length - 1 ? "disabled" : ""} title="Aşağı">↓</button>
        </div>
        <div class="prod-row-btn-group">
          <button type="button" class="btn btn-outline btn-sm" data-save-col="${escapeHtml(col.id)}">Adı Kaydet</button>
          <button type="button" class="btn btn-danger-outline btn-sm" data-del-col="${escapeHtml(col.id)}">Sil</button>
        </div>
      `;

      wrap.appendChild(row);
    });

    wrap.querySelectorAll("[data-save-col]").forEach((btn) => {
      btn.addEventListener("click", async () => {
        const id = btn.getAttribute("data-save-col");
        const input = wrap.querySelector(`[data-col-label-input="${CSS.escape(id)}"]`);
        const col = catalog.collections.find((c) => c.id === id);
        if (!col || !input || !input.value.trim()) return;
        col.label = input.value.trim();
        await persistCatalog(`Koleksiyon güncellendi: ${col.label}`, `"${col.label}" koleksiyonu güncellendi.`);
      });
    });

    wrap.querySelectorAll("[data-move-col]").forEach((btn) => {
      btn.addEventListener("click", async () => {
        const id = btn.getAttribute("data-move-col");
        const dir = parseInt(btn.getAttribute("data-dir"), 10);
        const idx = catalog.collections.findIndex((c) => c.id === id);
        const swapIdx = idx + dir;
        if (idx < 0 || swapIdx < 0 || swapIdx >= catalog.collections.length) return;
        const tmp = catalog.collections[idx];
        catalog.collections[idx] = catalog.collections[swapIdx];
        catalog.collections[swapIdx] = tmp;
        catalog.collections.forEach((c, i) => {
          c.order = i + 1;
        });
        await persistCatalog("Koleksiyon sıralaması güncellendi", "Koleksiyon sırası güncellendi.");
      });
    });

    wrap.querySelectorAll("[data-del-col]").forEach((btn) => {
      btn.addEventListener("click", async () => {
        const id = btn.getAttribute("data-del-col");
        const col = catalog.collections.find((c) => c.id === id);
        if (!col) return;
        const linked = catalog.products.filter((p) => p.category === id);
        if (linked.length > 0) {
          showToast(`Bu koleksiyonda ${linked.length} ürün var. Silmeden önce ürünleri başka koleksiyona taşıyın veya silin.`, true);
          return;
        }
        if (!window.confirm(`"${col.label}" koleksiyonunu silmek istediğinize emin misiniz?`)) return;
        catalog.collections = catalog.collections.filter((c) => c.id !== id);
        await persistCatalog(`Koleksiyon silindi: ${col.label}`, `"${col.label}" koleksiyonu silindi.`);
      });
    });
  }

  function renderAllSettingsForms() {
    const s = catalog.settings || {};

    // 3A: Admin hesap bilgisi
    document.getElementById("credAdminEmail").value = currentAdminEmail || "info@kafulcicekcilik.com";

    // 3B: Vitrin & WhatsApp şablon ayarları
    document.getElementById("setSkuPrefix").value = s.skuPrefix || "KFL-";
    document.getElementById("setWaHeaderTitle").value = s.waHeaderTitle || "KAFUL ÇİÇEKÇİLİK — SİPARİŞ TALEBİ";
    document.getElementById("setWaFooterNote").value = s.waFooterNote || "Merhaba, yukarıdaki tasarım için sipariş vermek istiyorum.";
    document.getElementById("setHeroEyebrow").value = s.heroEyebrow || "GEBZE TASARIM ÇİÇEK ATÖLYESİ · AYNI GÜN TESLİMAT";
    document.getElementById("setHeroTitle").value = s.heroTitle || "CESUR ÇİÇEKLERLE İZ BIRAKIN";
    document.getElementById("setHeroSubtitle").value = s.heroSubtitle || "Taze kesim el yapımı buketler, seçkin orkideler ve mekana özel çiçek tasarımlarıyla her ana unutulmaz bir imza atın.";

    // 3C: Mağaza & iletişim bilgileri
    document.getElementById("setPhoneDisplay").value = s.phoneDisplay || "";
    document.getElementById("setPhoneRaw").value = s.phoneRaw || "";
    document.getElementById("setEmail").value = s.email || "";
    document.getElementById("setHours").value = s.workingHours || "";
    document.getElementById("setAddress").value = s.address || "";
    document.getElementById("setMapsUrl").value = s.mapsUrl || "";
    document.getElementById("setIgHandle").value = s.instagramHandle || "";
    document.getElementById("setIgUrl").value = s.instagramUrl || "";
  }

  function renderAll() {
    renderStats();
    renderCollectionFilterDropdowns();
    renderProductList();
    renderCollectionsList();
    renderAllSettingsForms();
    if (analyticsData) {
      renderAnalyticsDashboard();
    }
  }

  // İSTATİSTİK & TRAFİK RAPORU HESAPLAMA VE ÇİZİM
  function getLocalIsoDate(daysAgo = 0) {
    const d = new Date();
    d.setDate(d.getDate() - daysAgo);
    const y = d.getFullYear();
    const m = String(d.getMonth() + 1).padStart(2, "0");
    const day = String(d.getDate()).padStart(2, "0");
    return `${y}-${m}-${day}`;
  }

  function computeFilteredAnalytics() {
    const raw = analyticsData || { totals: {}, daily: {}, products: {}, sources: {}, devices: {} };
    const period = document.getElementById("analyticsPeriodSelect")?.value || "30d";

    if (period === "all") {
      const prodStats = {};
      Object.entries(raw.products || {}).forEach(([code, p]) => {
        prodStats[code] = { views: Number(p.views) || 0, whatsappClicks: Number(p.whatsappClicks) || 0 };
      });
      return {
        uniqueVisitors: Number(raw.totals?.uniqueVisitors) || 0,
        pageviews: Number(raw.totals?.pageviews) || 0,
        productViews: Number(raw.totals?.productViews) || 0,
        whatsappClicks: Number(raw.totals?.whatsappClicks) || 0,
        sources: { ...(raw.sources || {}) },
        devices: { mobile: Number(raw.devices?.mobile) || 0, desktop: Number(raw.devices?.desktop) || 0 },
        products: prodStats
      };
    }

    const daysCount = period === "today" ? 1 : period === "7d" ? 7 : 30;
    const allowedDates = new Set();
    for (let i = 0; i < daysCount; i++) {
      allowedDates.add(getLocalIsoDate(i));
    }

    const agg = {
      uniqueVisitors: 0,
      pageviews: 0,
      productViews: 0,
      whatsappClicks: 0,
      sources: {},
      devices: { mobile: 0, desktop: 0 },
      products: {}
    };

    Object.entries(raw.daily || {}).forEach(([dateKey, d]) => {
      if (!allowedDates.has(dateKey) || !d) return;
      agg.uniqueVisitors += Number(d.uniqueVisitors) || 0;
      agg.pageviews += Number(d.pageviews) || 0;
      agg.productViews += Number(d.productViews) || 0;
      agg.whatsappClicks += Number(d.whatsappClicks) || 0;

      Object.entries(d.sources || {}).forEach(([src, cnt]) => {
        agg.sources[src] = (agg.sources[src] || 0) + (Number(cnt) || 0);
      });
      agg.devices.mobile += Number(d.devices?.mobile) || 0;
      agg.devices.desktop += Number(d.devices?.desktop) || 0;

      Object.entries(d.products || {}).forEach(([code, p]) => {
        agg.products[code] = agg.products[code] || { views: 0, whatsappClicks: 0 };
        agg.products[code].views += Number(p.views) || 0;
        agg.products[code].whatsappClicks += Number(p.whatsappClicks) || 0;
      });
    });

    return agg;
  }

  function renderAnalyticsDashboard() {
    const agg = computeFilteredAnalytics();
    const raw = analyticsData || { daily: {} };

    document.getElementById("kpiUniqueVisitors").textContent = String(agg.uniqueVisitors);
    document.getElementById("kpiPageviews").textContent = String(agg.pageviews);
    document.getElementById("kpiProductViews").textContent = String(agg.productViews);
    document.getElementById("kpiWhatsappClicks").textContent = String(agg.whatsappClicks);

    const baseDenom = agg.uniqueVisitors || agg.pageviews || 0;
    const convPct = baseDenom > 0 ? ((agg.whatsappClicks / baseDenom) * 100).toFixed(1) : "0.0";
    document.getElementById("kpiConversionSub").textContent = `%${convPct} ziyaretçi → WhatsApp eğilimi`;

    const lastUpdEl = document.getElementById("analyticsLastUpdatedText");
    if (lastUpdEl && raw.updatedAt) {
      const dt = new Date(raw.updatedAt);
      lastUpdEl.textContent = `Son güncelleme: ${dt.toLocaleString("tr-TR")}`;
    }

    // Son 14 Günlük Grafik
    const chartWrap = document.getElementById("analyticsDailyChart");
    const last14 = [];
    let maxVal = 1;
    const monthsTr = ["Oca", "Şub", "Mar", "Nis", "May", "Haz", "Tem", "Ağu", "Eyl", "Eki", "Kas", "Ara"];

    for (let i = 13; i >= 0; i--) {
      const key = getLocalIsoDate(i);
      const bucket = (raw.daily && raw.daily[key]) || {};
      const views = Number(bucket.pageviews) || 0;
      const wa = Number(bucket.whatsappClicks) || 0;
      if (views > maxVal) maxVal = views;
      if (wa > maxVal) maxVal = wa;
      const parts = key.split("-");
      const label = `${parseInt(parts[2], 10)} ${monthsTr[parseInt(parts[1], 10) - 1]}`;
      last14.push({ key, label, views, wa });
    }

    chartWrap.innerHTML = last14
      .map((d) => {
        const hViews = Math.max(4, Math.round((d.views / maxVal) * 124));
        const hWa = Math.max(4, Math.round((d.wa / maxVal) * 124));
        return `
          <div class="chart-day-col" title="${escapeHtml(d.label)}: ${d.views} görüntüleme · ${d.wa} WhatsApp tıklaması">
            <div class="chart-bars-pair">
              <div class="chart-bar bar-views" style="height:${d.views === 0 ? 3 : hViews}px;opacity:${d.views === 0 ? 0.2 : 1};"></div>
              <div class="chart-bar bar-wa" style="height:${d.wa === 0 ? 3 : hWa}px;opacity:${d.wa === 0 ? 0.25 : 1};"></div>
            </div>
            <span class="chart-day-label">${escapeHtml(d.label)}</span>
          </div>
        `;
      })
      .join("");

    // Kaynak Dağılımı
    const sourceOrder = ["Instagram", "Google Arama", "WhatsApp", "Doğrudan Giriş", "Diğer"];
    const totalSrc = sourceOrder.reduce((acc, k) => acc + (Number(agg.sources[k]) || 0), 0);
    document.getElementById("analyticsSourcesList").innerHTML = sourceOrder
      .map((name) => {
        const val = Number(agg.sources[name]) || 0;
        const pct = totalSrc > 0 ? Math.round((val / totalSrc) * 100) : 0;
        return `
          <div class="breakdown-row">
            <div class="breakdown-meta">
              <span>${escapeHtml(name)}</span>
              <span>${val} ziyaretçi (%${pct})</span>
            </div>
            <div class="breakdown-track">
              <div class="breakdown-fill" style="width:${pct}%;"></div>
            </div>
          </div>
        `;
      })
      .join("");

    // Cihaz Dağılımı
    const totalDev = (agg.devices.mobile || 0) + (agg.devices.desktop || 0);
    const devRows = [
      { label: "📱 Cep Telefonu / Mobil", val: agg.devices.mobile || 0, green: true },
      { label: "💻 Bilgisayar / Masaüstü", val: agg.devices.desktop || 0, green: false }
    ];
    document.getElementById("analyticsDevicesList").innerHTML = devRows
      .map((d) => {
        const pct = totalDev > 0 ? Math.round((d.val / totalDev) * 100) : 0;
        return `
          <div class="breakdown-row">
            <div class="breakdown-meta">
              <span>${escapeHtml(d.label)}</span>
              <span>${d.val} kişi (%${pct})</span>
            </div>
            <div class="breakdown-track">
              <div class="breakdown-fill ${d.green ? "breakdown-fill-green" : ""}" style="width:${pct}%;"></div>
            </div>
          </div>
        `;
      })
      .join("");

    // Ürün Performans Tablosu
    const colMap = new Map(catalog.collections.map((c) => [c.id, c.label]));
    const mergedProducts = catalog.products.map((p) => {
      const st = agg.products[cleanCode(p.code)] || { views: 0, whatsappClicks: 0 };
      const rate = st.views > 0 ? Math.round((st.whatsappClicks / st.views) * 100) : (st.whatsappClicks > 0 ? 100 : 0);
      return {
        code: cleanCode(p.code),
        title: p.title,
        image: p.image,
        collectionLabel: colMap.get(p.category) || "Özel Koleksiyon",
        views: st.views,
        whatsappClicks: st.whatsappClicks,
        rate
      };
    });

    mergedProducts.sort((a, b) => b.whatsappClicks - a.whatsappClicks || b.views - a.views);

    const tbody = document.getElementById("analyticsProductsTableBody");
    tbody.innerHTML = mergedProducts
      .map(
        (item) => `
        <tr>
          <td><span class="chip chip-code">#${escapeHtml(item.code)}</span></td>
          <td>
            <div class="table-prod-cell">
              <img src="${escapeHtml(resolveImgSrc(item.image))}" alt="${escapeHtml(item.title)}" loading="lazy" />
              <div>
                <strong>${escapeHtml(item.title)}</strong>
                <span>${escapeHtml(item.collectionLabel)}</span>
              </div>
            </div>
          </td>
          <td><strong>${item.views}</strong> inceleme</td>
          <td><span class="chip chip-status-on">${item.whatsappClicks} WhatsApp tıklaması</span></td>
          <td><strong>%${item.rate}</strong></td>
        </tr>
      `
      )
      .join("");
  }

  async function loadAnalyticsReport(showNotification = false) {
    try {
      const res = await apiAdmin("POST", { action: "getAnalytics" });
      analyticsData = res.analytics;
      renderAnalyticsDashboard();
      if (showNotification) showToast("Trafik ve ürün ilgi raporu güncellendi.");
    } catch (err) {
      showToast(`Rapor yüklenemedi: ${err.message}`, true);
    }
  }

  function exportAnalyticsCsv() {
    const agg = computeFilteredAnalytics();
    const colMap = new Map(catalog.collections.map((c) => [c.id, c.label]));
    const periodEl = document.getElementById("analyticsPeriodSelect");
    const periodLabel = periodEl.options[periodEl.selectedIndex].text;

    const lines = [
      ["Kaful Çiçekçilik - Trafik ve Ürün İlgi Raporu", periodLabel],
      ["Rapor Tarihi", new Date().toLocaleString("tr-TR")],
      [],
      ["Özet Metrik", "Değer"],
      ["Tekil Ziyaretçi", agg.uniqueVisitors],
      ["Toplam Vitrin Görüntüleme", agg.pageviews],
      ["Ürün Detay İnceleme", agg.productViews],
      ["WhatsApp Sipariş Tıklaması", agg.whatsappClicks],
      ["Mobil Ziyaretçi", agg.devices.mobile || 0],
      ["Masaüstü Ziyaretçi", agg.devices.desktop || 0],
      [],
      ["Ürün Kodu", "Ürün Adı", "Koleksiyon", "İncelenme Sayısı", "WhatsApp Sipariş Tıklaması"]
    ];

    catalog.products.forEach((p) => {
      const code = cleanCode(p.code);
      const st = agg.products[code] || { views: 0, whatsappClicks: 0 };
      lines.push([
        `#${code}`,
        p.title,
        colMap.get(p.category) || "",
        st.views,
        st.whatsappClicks
      ]);
    });

    const csvContent =
      "\uFEFF" +
      lines
        .map((row) =>
          row
            .map((cell) => `"${String(cell ?? "").replace(/"/g, '""')}"`)
            .join(";")
        )
        .join("\r\n");

    const blob = new Blob([csvContent], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `kaful-trafik-raporu-${getLocalIsoDate(0)}.csv`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
    showToast("Excel uyumlu CSV raporu indirildi.");
  }

  // ÜRÜN EDİTÖR MODALI VE AKILLI GÖRSEL SIKIŞTIRMA / YÜKLEME
  function updateWaLivePreview() {
    const code = cleanCode(document.getElementById("editProdCode").value || "KFL-101");
    const title = document.getElementById("editProdTitle").value.trim() || "Ürün Adı";
    const price = document.getElementById("editProdPrice").value.trim() || "0 ₺";
    const badge = document.getElementById("editProdBadge").value.trim();
    const catId = document.getElementById("editProdCategory").value;
    const col = catalog.collections.find((c) => c.id === catId);
    const colLabel = col ? col.label : "Koleksiyon";
    const waHeader = (catalog.settings && catalog.settings.waHeaderTitle) || "KAFUL ÇİÇEKÇİLİK — SİPARİŞ TALEBİ";
    const waFooter = (catalog.settings && catalog.settings.waFooterNote) || "Merhaba, yukarıdaki tasarım için sipariş vermek istiyorum.";

    document.getElementById("previewCodeTag").textContent = `#${code}`;

    const lines = [
      `https://www.kafulcicekcilik.com/u/${code}`,
      `[Ürün Fotoğraf Kartı Önizlemesi]`,
      "",
      `🌸 *${waHeader}*`,
      `• *Ürün Kodu:* #${code}`,
      `• *Koleksiyon:* [${colLabel}]`,
      ...(badge ? [`• *Etiket:* ${badge}`] : []),
      `• *Ürün Adı:* ${title}`,
      `• *Fiyat:* ${price}`,
      "",
      waFooter
    ];

    document.getElementById("waLivePreviewText").textContent = lines.join("\n");
  }

  function openProductEditor(product) {
    const modal = document.getElementById("productEditorModal");
    renderCollectionFilterDropdowns();

    const isNew = !product;
    document.getElementById("editorModalKicker").textContent = isNew ? "YENİ ÜRÜN OLUŞTUR" : `ÜRÜN DÜZENLE · #${product.code}`;
    document.getElementById("editorModalTitle").textContent = isNew ? "Yeni Çiçek / Tasarım Ekle" : product.title;

    const defaultCat =
      document.getElementById("productCollectionFilter").value !== "all"
        ? document.getElementById("productCollectionFilter").value
        : (catalog.collections[0]?.id || "buket-vazo");

    document.getElementById("editProdOriginalId").value = isNew ? "" : product.id;
    document.getElementById("editProdCode").value = isNew ? suggestNextProductCode() : cleanCode(product.code);
    document.getElementById("editProdActive").value = isNew || product.active !== false ? "true" : "false";
    document.getElementById("editProdTitle").value = isNew ? "" : (product.title || "");
    document.getElementById("editProdCategory").value = isNew ? defaultCat : (product.category || defaultCat);
    document.getElementById("editProdPrice").value = isNew ? "" : (product.price || "");
    document.getElementById("editProdBadge").value = isNew ? "Yeni Tasarım" : (product.badge || "");
    document.getElementById("editProdShortDesc").value = isNew ? "" : (product.shortDesc || "");
    document.getElementById("editProdFullDesc").value = isNew ? "" : (product.fullDesc || "");
    document.getElementById("editProdDimensions").value = isNew ? "" : (product.dimensions || "");
    document.getElementById("editProdDelivery").value = isNew
      ? "Gebze ve çevresine aynı gün özel araçla taze teslimat · Ücretsiz not kartı"
      : (product.deliveryInfo || "");

    const imgVal = isNew ? "images/prod-bouquet.jpg" : (product.image || "images/prod-bouquet.jpg");
    document.getElementById("editProdImage").value = imgVal;
    document.getElementById("editImagePreview").src = resolveImgSrc(imgVal);
    document.getElementById("presetImageSelect").value = "";
    document.getElementById("uploadStatusText").textContent =
      "Telefonunuzdan veya bilgisayarınızdan fotoğraf seçebilirsiniz (WhatsApp önizlemesi için otomatik optimize edilir).";

    updateWaLivePreview();
    modal.hidden = false;
    document.body.style.overflow = "hidden";
  }

  function closeProductEditor() {
    document.getElementById("productEditorModal").hidden = true;
    document.body.style.overflow = "";
  }

  function compressImageFile(file) {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => {
        const img = new Image();
        img.onload = () => {
          const maxDim = 1080;
          let { width, height } = img;
          if (width > maxDim || height > maxDim) {
            if (width >= height) {
              height = Math.round((height * maxDim) / width);
              width = maxDim;
            } else {
              width = Math.round((width * maxDim) / height);
              height = maxDim;
            }
          }
          const canvas = document.createElement("canvas");
          canvas.width = width;
          canvas.height = height;
          const ctx = canvas.getContext("2d");
          ctx.fillStyle = "#ffffff";
          ctx.fillRect(0, 0, width, height);
          ctx.drawImage(img, 0, 0, width, height);

          let quality = 0.84;
          let dataUrl = canvas.toDataURL("image/jpeg", quality);
          while (dataUrl.length > 350000 && quality > 0.58) {
            quality -= 0.08;
            dataUrl = canvas.toDataURL("image/jpeg", quality);
          }
          resolve(dataUrl);
        };
        img.onerror = () => reject(new Error("Görsel dosyası okunamadı."));
        img.src = reader.result;
      };
      reader.onerror = () => reject(new Error("Dosya okunamadı."));
      reader.readAsDataURL(file);
    });
  }

  async function handleImageUpload(file) {
    if (!file) return;
    const statusEl = document.getElementById("uploadStatusText");
    const saveBtn = document.getElementById("saveProductSubmitBtn");
    statusEl.textContent = "⏳ Görsel optimize ediliyor ve yükleniyor...";
    saveBtn.disabled = true;

    try {
      const compressedBase64 = await compressImageFile(file);
      const codePrefix = slugifyTr(document.getElementById("editProdCode").value || "urun");
      const baseName = slugifyTr(file.name.replace(/\.[^.]+$/, "")) || "cicek";
      const finalFilename = `${codePrefix}-${baseName}-${Date.now().toString().slice(-5)}.jpg`;

      const res = await apiAdmin("POST", {
        action: "uploadImage",
        filename: finalFilename,
        base64: compressedBase64
      });

      document.getElementById("editProdImage").value = res.imagePath;
      document.getElementById("editImagePreview").src = compressedBase64;
      statusEl.textContent = "✅ Görsel başarıyla yüklendi! Ürünü kaydettiğinizde vitrinde yayınlanır.";
      showToast("Yeni ürün görseli yüklendi.");
    } catch (err) {
      statusEl.textContent = `❌ Hata: ${err.message}`;
      showToast(err.message, true);
    } finally {
      saveBtn.disabled = false;
    }
  }

  // Başlangıç Olay Bağlantıları
  document.addEventListener("DOMContentLoaded", () => {
    const togglePassBtn = document.getElementById("togglePassBtn");
    const passInput = document.getElementById("loginPassword");
    togglePassBtn.addEventListener("click", () => {
      const isPwd = passInput.type === "password";
      passInput.type = isPwd ? "text" : "password";
      togglePassBtn.textContent = isPwd ? "Gizle" : "Göster";
    });

    // Giriş Formu
    document.getElementById("loginForm").addEventListener("submit", async (e) => {
      e.preventDefault();
      const errEl = document.getElementById("loginError");
      const btn = document.getElementById("loginSubmitBtn");
      errEl.hidden = true;
      btn.disabled = true;
      btn.textContent = "GİRİŞ YAPILIYOR...";

      try {
        const email = document.getElementById("loginEmail").value.trim();
        const password = passInput.value;
        const data = await apiAdmin("POST", { action: "login", email, password });
        authToken = data.token;
        localStorage.setItem(TOKEN_KEY, authToken);
        passInput.value = "";
        showDashboard(data.catalog, data.email, data.storageStatus);
        showToast("Hoş geldiniz! Yönetim paneli hazır.");
      } catch (err) {
        errEl.textContent = err.message;
        errEl.hidden = false;
      } finally {
        btn.disabled = false;
        btn.textContent = "PANELE GİRİŞ YAP";
      }
    });

    document.getElementById("logoutBtn").addEventListener("click", logout);

    // Sekme Geçişleri ve Üst Bardan Hızlı Ayarlar Açma
    document.querySelectorAll(".admin-tab").forEach((tabBtn) => {
      tabBtn.addEventListener("click", () => {
        switchTab(tabBtn.getAttribute("data-tab"));
      });
    });

    document.getElementById("quickOpenSettingsBtn").addEventListener("click", () => {
      switchTab("settings");
      window.scrollTo({ top: 0, behavior: "smooth" });
    });

    document.getElementById("quickOpenAnalyticsBtn").addEventListener("click", () => {
      switchTab("analytics");
      window.scrollTo({ top: 0, behavior: "smooth" });
    });

    document.getElementById("analyticsPeriodSelect").addEventListener("change", () => {
      renderAnalyticsDashboard();
    });

    document.getElementById("refreshAnalyticsBtn").addEventListener("click", () => {
      loadAnalyticsReport(true);
    });

    document.getElementById("exportAnalyticsCsvBtn").addEventListener("click", exportAnalyticsCsv);

    document.getElementById("resetAnalyticsBtn").addEventListener("click", async () => {
      if (!window.confirm("Tüm ziyaretçi ve tıklama sayaçlarını sıfırlamak istediğinize emin misiniz?")) return;
      try {
        const res = await apiAdmin("POST", { action: "resetAnalytics" });
        analyticsData = res.analytics;
        renderAnalyticsDashboard();
        showToast("Analitik sayaçları sıfırlandı.");
      } catch (err) {
        showToast(err.message, true);
      }
    });

    // Ürün Arama & Koleksiyon Filtresi
    document.getElementById("productSearchInput").addEventListener("input", renderProductList);
    document.getElementById("productCollectionFilter").addEventListener("change", renderProductList);
    document.getElementById("addNewProductBtn").addEventListener("click", () => openProductEditor(null));

    // Yeni Koleksiyon Formu
    const newColLabelInput = document.getElementById("newCollectionLabel");
    const newColIdInput = document.getElementById("newCollectionId");
    newColLabelInput.addEventListener("input", () => {
      newColIdInput.value = slugifyTr(newColLabelInput.value);
    });

    document.getElementById("createCollectionForm").addEventListener("submit", async (e) => {
      e.preventDefault();
      const label = newColLabelInput.value.trim();
      const id = slugifyTr(newColIdInput.value || label);
      if (!label || !id) {
        showToast("Lütfen geçerli bir koleksiyon adı yazın.", true);
        return;
      }
      if (id === "all" || catalog.collections.some((c) => c.id === id)) {
        showToast("Bu koleksiyon kodu zaten mevcut, farklı bir isim deneyin.", true);
        return;
      }
      catalog.collections.push({
        id,
        label,
        order: catalog.collections.length + 1
      });
      newColLabelInput.value = "";
      newColIdInput.value = "";
      await persistCatalog(`Yeni koleksiyon eklendi: ${label}`, `"${label}" koleksiyonu oluşturuldu!`);
    });

    // 3A: Yönetici E-posta & Şifre Güncelleme Formu
    document.getElementById("adminCredentialsForm").addEventListener("submit", async (e) => {
      e.preventDefault();
      const newEmail = document.getElementById("credAdminEmail").value.trim();
      const currentPassword = document.getElementById("credCurrentPassword").value;
      const newPassword = document.getElementById("credNewPassword").value;
      const confirmPassword = document.getElementById("credConfirmPassword").value;

      if (newPassword && newPassword !== confirmPassword) {
        showToast("Yeni şifre ile şifre tekrarı birbiriyle eşleşmiyor.", true);
        return;
      }

      const btn = document.getElementById("saveCredentialsBtn");
      btn.disabled = true;
      try {
        const res = await apiAdmin("POST", {
          action: "updateCredentials",
          currentPassword,
          newEmail,
          newPassword
        });
        authToken = res.token;
        currentAdminEmail = res.email;
        localStorage.setItem(TOKEN_KEY, authToken);
        document.getElementById("loginEmail").value = currentAdminEmail;
        document.getElementById("credCurrentPassword").value = "";
        document.getElementById("credNewPassword").value = "";
        document.getElementById("credConfirmPassword").value = "";
        renderStats();
        showToast("Yönetici giriş bilgileriniz başarıyla güncellendi!");
      } catch (err) {
        showToast(err.message, true);
      } finally {
        btn.disabled = false;
      }
    });

    // 3B: Vitrin Başlıkları & WhatsApp Şablon Ayarları Formu
    document.getElementById("panelCustomizationForm").addEventListener("submit", async (e) => {
      e.preventDefault();
      catalog.settings = {
        ...catalog.settings,
        skuPrefix: document.getElementById("setSkuPrefix").value.trim().toUpperCase(),
        waHeaderTitle: document.getElementById("setWaHeaderTitle").value.trim(),
        waFooterNote: document.getElementById("setWaFooterNote").value.trim(),
        heroEyebrow: document.getElementById("setHeroEyebrow").value.trim(),
        heroTitle: document.getElementById("setHeroTitle").value.trim(),
        heroSubtitle: document.getElementById("setHeroSubtitle").value.trim()
      };
      await persistCatalog("Panel ve vitrin ayarlari guncellendi", "Panel, vitrin ve WhatsApp şablon ayarları kaydedildi!");
    });

    // 3C: Mağaza & İletişim Bilgileri Formu
    document.getElementById("storeSettingsForm").addEventListener("submit", async (e) => {
      e.preventDefault();
      catalog.settings = {
        ...catalog.settings,
        phoneDisplay: document.getElementById("setPhoneDisplay").value.trim(),
        phoneRaw: document.getElementById("setPhoneRaw").value.replace(/\D/g, ""),
        email: document.getElementById("setEmail").value.trim(),
        workingHours: document.getElementById("setHours").value.trim(),
        address: document.getElementById("setAddress").value.trim(),
        mapsUrl: document.getElementById("setMapsUrl").value.trim(),
        instagramHandle: document.getElementById("setIgHandle").value.trim(),
        instagramUrl: document.getElementById("setIgUrl").value.trim()
      };
      await persistCatalog("Magaza iletisim bilgileri guncellendi", "Mağaza ve iletişim bilgileri kaydedildi.");
    });

    // Ürün Modalı Kapatma & Alan Değişimleri
    document.getElementById("closeEditorBtn").addEventListener("click", closeProductEditor);
    document.getElementById("cancelEditorBtn").addEventListener("click", closeProductEditor);

    ["editProdCode", "editProdTitle", "editProdPrice", "editProdBadge", "editProdCategory"].forEach((id) => {
      document.getElementById(id).addEventListener("input", updateWaLivePreview);
      document.getElementById(id).addEventListener("change", updateWaLivePreview);
    });

    document.getElementById("editProdImage").addEventListener("input", (e) => {
      document.getElementById("editImagePreview").src = resolveImgSrc(e.target.value.trim());
    });

    document.getElementById("presetImageSelect").addEventListener("change", (e) => {
      if (e.target.value) {
        document.getElementById("editProdImage").value = e.target.value;
        document.getElementById("editImagePreview").src = resolveImgSrc(e.target.value);
      }
    });

    document.getElementById("imageFileInput").addEventListener("change", (e) => {
      const file = e.target.files && e.target.files[0];
      if (file) handleImageUpload(file);
      e.target.value = "";
    });

    const dropZone = document.getElementById("imageDropZone");
    if (dropZone) {
      dropZone.addEventListener("dragover", (e) => {
        e.preventDefault();
        dropZone.style.borderColor = "#1fa855";
      });
      dropZone.addEventListener("dragleave", () => {
        dropZone.style.borderColor = "";
      });
      dropZone.addEventListener("drop", (e) => {
        e.preventDefault();
        dropZone.style.borderColor = "";
        const file = e.dataTransfer && e.dataTransfer.files && e.dataTransfer.files[0];
        if (file && file.type.startsWith("image/")) {
          handleImageUpload(file);
        }
      });
    }

    // Ürün Kaydetme
    document.getElementById("productEditorForm").addEventListener("submit", async (e) => {
      e.preventDefault();
      const origId = document.getElementById("editProdOriginalId").value;
      const code = cleanCode(document.getElementById("editProdCode").value);
      const title = document.getElementById("editProdTitle").value.trim();
      const category = document.getElementById("editProdCategory").value;
      const price = document.getElementById("editProdPrice").value.trim();
      const badge = document.getElementById("editProdBadge").value.trim();
      const shortDesc = document.getElementById("editProdShortDesc").value.trim();
      const fullDesc = document.getElementById("editProdFullDesc").value.trim() || shortDesc;
      const dimensions = document.getElementById("editProdDimensions").value.trim();
      const deliveryInfo = document.getElementById("editProdDelivery").value.trim();
      const image = document.getElementById("editProdImage").value.trim();
      const active = document.getElementById("editProdActive").value === "true";

      if (!code || !title || !price) {
        showToast("Ürün kodu, adı ve fiyatı zorunludur.", true);
        return;
      }

      const duplicateCode = catalog.products.find(
        (p) => cleanCode(p.code) === code && p.id !== origId
      );
      if (duplicateCode) {
        showToast(`#${code} kodu başka bir üründe kullanılıyor. Lütfen farklı bir kod verin.`, true);
        return;
      }

      if (origId) {
        const existing = catalog.products.find((p) => p.id === origId);
        if (existing) {
          Object.assign(existing, {
            code,
            title,
            category,
            price,
            badge,
            shortDesc,
            fullDesc,
            dimensions,
            deliveryInfo,
            image,
            active
          });
        }
      } else {
        const baseSlug = slugifyTr(title) || `urun-${Date.now()}`;
        let uniqueId = baseSlug;
        if (catalog.products.some((p) => p.id === uniqueId)) {
          uniqueId = `${baseSlug}-${Date.now().toString().slice(-4)}`;
        }
        catalog.products.push({
          id: uniqueId,
          code,
          category,
          badge,
          title,
          price,
          shortDesc,
          fullDesc,
          dimensions,
          deliveryInfo,
          image,
          active,
          order: catalog.products.length + 1
        });
      }

      const btn = document.getElementById("saveProductSubmitBtn");
      btn.disabled = true;
      try {
        await persistCatalog(
          origId ? `Ürün güncellendi: ${code} - ${title}` : `Yeni ürün eklendi: ${code} - ${title}`,
          origId ? `#${code} başarıyla güncellendi!` : `#${code} koleksiyona eklendi ve yayınlandı!`
        );
        closeProductEditor();
      } finally {
        btn.disabled = false;
      }
    });

    checkInitialSession();
  });
})();
