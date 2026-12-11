(function () {
  let state = normalizeCatalog(window.KAFUL_CONFIG || {});
  let activeCategory = "all";
  let currentModalProduct = null;
  let selectedFormProduct = null;

  function escapeHtml(str) {
    return String(str || "")
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#39;");
  }

  function cleanSku(code, fallbackId) {
    const raw = String(code || fallbackId || "").replace(/^#+/, "").trim();
    return raw || "KFL-000";
  }

  function resolveImgSrc(src) {
    if (!src) return "/images/kaful-logo-kare.png";
    if (/^(https?:\/\/|data:|\/)/i.test(src)) return src;
    return `/${String(src).replace(/^\/+/, "")}`;
  }

  function getPublicBaseOrigin() {
    const host = window.location.hostname || "";
    if (host.endsWith("kafulcicekcilik.com")) {
      return window.location.origin.replace(/\/+$/, "");
    }
    const cfgUrl = (state.settings && state.settings.websiteUrl) || "https://www.kafulcicekcilik.com";
    return cfgUrl.replace(/\/+$/, "");
  }

  function toAbsolutePublicUrl(src) {
    const base = getPublicBaseOrigin();
    if (!src) return `${base}/images/kaful-logo-kare.png`;
    if (/^https?:\/\//i.test(src)) return src;
    return `${base}/${String(src).replace(/^\/+/, "")}`;
  }

  function normalizeCatalog(raw) {
    const baseSettings = raw.settings || raw;
    const settings = {
      brandName: baseSettings.brandName || "KAFUL ÇİÇEKÇİLİK",
      domain: baseSettings.domain || "www.kafulcicekcilik.com",
      websiteUrl: baseSettings.websiteUrl || "https://www.kafulcicekcilik.com",
      tagline: baseSettings.tagline || "Doğanın En Çarpıcı İmzası",
      skuPrefix: baseSettings.skuPrefix || "KFL-",
      heroEyebrow: baseSettings.heroEyebrow || "GEBZE TASARIM ÇİÇEK ATÖLYESİ · AYNI GÜN TESLİMAT",
      heroTitle: baseSettings.heroTitle || "CESUR ÇİÇEKLERLE İZ BIRAKIN",
      heroSubtitle: baseSettings.heroSubtitle || "Taze kesim el yapımı buketler, seçkin orkideler ve mekana özel çiçek tasarımlarıyla her ana unutulmaz bir imza atın.",
      waHeaderTitle: baseSettings.waHeaderTitle || "KAFUL ÇİÇEKÇİLİK — SİPARİŞ TALEBİ",
      waFooterNote: baseSettings.waFooterNote || "Merhaba, yukarıdaki tasarım için sipariş vermek istiyorum.",
      phoneDisplay: baseSettings.phoneDisplay || "0542 517 46 73",
      phoneRaw: baseSettings.phoneRaw || "905425174673",
      email: baseSettings.email || "info@kafulcicekcilik.com",
      instagramHandle: baseSettings.instagramHandle || "",
      instagramUrl: baseSettings.instagramUrl || "",
      address: baseSettings.address || "Sultan Orhan Mah. 1107. Sok. No: 3, Gebze / Kocaeli",
      mapsUrl: baseSettings.mapsUrl || "",
      workingHours: baseSettings.workingHours || ""
    };

    const rawCols = Array.isArray(raw.collections)
      ? raw.collections
      : (Array.isArray(raw.categories) ? raw.categories.filter((c) => c.id !== "all") : []);

    const collections = [...rawCols]
      .filter((c) => c && c.id && c.label)
      .sort((a, b) => (Number(a.order) || 0) - (Number(b.order) || 0));

    const colMap = new Map(collections.map((c) => [c.id, c.label]));

    const products = (Array.isArray(raw.products) ? raw.products : [])
      .filter((p) => p && p.active !== false)
      .sort((a, b) => (Number(a.order) || 0) - (Number(b.order) || 0))
      .map((p, idx) => ({
        ...p,
        code: cleanSku(p.code, `KFL-${101 + idx}`),
        collectionLabel: colMap.get(p.category) || p.categoryLabel || "Özel Koleksiyon",
        imageResolved: resolveImgSrc(p.image)
      }));

    return { settings, collections, products };
  }

  function buildWhatsappUrl(message) {
    const cleanPhone = (state.settings.phoneRaw || "905425174673").replace(/\D/g, "");
    return `https://wa.me/${cleanPhone}?text=${encodeURIComponent(message)}`;
  }

  // Ziyaretçi, ürün inceleme ve WhatsApp sipariş tıklaması izleyici (0 gecikmeli sendBeacon)
  function trackEvent(type, extra = {}) {
    try {
      const params = new URLSearchParams(window.location.search);
      const payload = {
        type,
        referrer: document.referrer || "",
        utmSource: params.get("utm_source") || "",
        ...extra
      };
      const jsonStr = JSON.stringify(payload);
      if (navigator.sendBeacon) {
        const blob = new Blob([jsonStr], { type: "application/json" });
        navigator.sendBeacon("/api/track", blob);
      } else {
        fetch("/api/track", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: jsonStr,
          keepalive: true
        }).catch(() => {});
      }

      if (typeof window.va === "function" && type !== "pageview") {
        window.va("event", {
          name: type === "whatsapp_click" ? "WhatsApp Siparis" : "Urun Inceleme",
          data: {
            code: extra.code || "GENEL",
            collection: extra.collectionLabel || "Genel"
          }
        });
      }
    } catch {
      // İzleme hatası kullanıcı deneyimini asla etkilemez
    }
  }

  // Ürün bazlı etiketli + kodlu + görsel önizlemeli WhatsApp mesaj oluşturucu
  function buildProductWhatsappUrl(product, extraNote) {
    const base = getPublicBaseOrigin();
    const sku = cleanSku(product.code, product.id);
    const shareCardUrl = `${base}/u/${encodeURIComponent(sku)}`;
    const absImageUrl = toAbsolutePublicUrl(product.image);

    const waHeader = (state.settings && state.settings.waHeaderTitle) || "KAFUL ÇİÇEKÇİLİK — SİPARİŞ TALEBİ";
    const waFooter = (state.settings && state.settings.waFooterNote) || "Merhaba, yukarıdaki tasarım için sipariş vermek istiyorum.";

    const lines = [
      shareCardUrl,
      "",
      `🌸 *${waHeader}*`,
      `• *Ürün Kodu:* #${sku}`,
      `• *Koleksiyon:* [${product.collectionLabel}]`
    ];

    if (product.badge && String(product.badge).trim()) {
      lines.push(`• *Etiket:* ${String(product.badge).trim()}`);
    }

    lines.push(`• *Ürün Adı:* ${product.title}`);
    lines.push(`• *Fiyat:* ${product.price}`);
    lines.push(`• *Ürün Görseli:* ${absImageUrl}`);

    if (extraNote && String(extraNote).trim()) {
      lines.push(`• *Müşteri Notu / Bölge:* ${String(extraNote).trim()}`);
    }

    lines.push("");
    lines.push(waFooter);

    return buildWhatsappUrl(lines.join("\n"));
  }

  // 1. İletişim Bilgilerini ve Genel WhatsApp Bağlantılarını Doldur
  function hydrateSiteInfo() {
    const s = state.settings;
    const phoneCallEl = document.getElementById("contactPhoneCall");
    const addressEl = document.getElementById("contactAddressDisplay");
    const hoursEl = document.getElementById("contactHoursDisplay");
    const mapsBtnEl = document.getElementById("contactMapsBtn");
    const webLinkEl = document.getElementById("contactWebLink");
    const igSepEl = document.getElementById("contactIgSep");
    const igEl = document.getElementById("contactInstagramLink");
    const emailEl = document.getElementById("contactEmailLink");
    const yearEl = document.getElementById("currentYear");
    const heroEyebrowEl = document.getElementById("heroEyebrowText");
    const heroTitleEl = document.getElementById("heroMainTitle");
    const heroSubEl = document.getElementById("heroSubTitle");

    if (heroEyebrowEl && s.heroEyebrow) heroEyebrowEl.textContent = s.heroEyebrow;
    if (heroTitleEl && s.heroTitle) heroTitleEl.textContent = s.heroTitle;
    if (heroSubEl && s.heroSubtitle) heroSubEl.textContent = s.heroSubtitle;

    if (phoneCallEl) {
      phoneCallEl.textContent = s.phoneDisplay;
      phoneCallEl.href = `tel:+${(s.phoneRaw || "").replace(/\D/g, "")}`;
    }
    if (addressEl) addressEl.textContent = s.address;
    if (hoursEl) hoursEl.textContent = s.workingHours;
    if (mapsBtnEl && s.mapsUrl) mapsBtnEl.href = s.mapsUrl;
    if (webLinkEl) {
      webLinkEl.textContent = s.domain;
      webLinkEl.href = s.websiteUrl || `https://${s.domain}`;
    }
    if (igEl) {
      if (s.instagramHandle && s.instagramUrl) {
        igEl.textContent = s.instagramHandle;
        igEl.href = s.instagramUrl;
        igEl.hidden = false;
        if (igSepEl) igSepEl.hidden = false;
      } else {
        igEl.hidden = true;
        if (igSepEl) igSepEl.hidden = true;
      }
    }
    if (emailEl) {
      emailEl.textContent = s.email;
      emailEl.href = `mailto:${s.email}`;
    }
    if (yearEl) {
      yearEl.textContent = new Date().getFullYear();
    }

    document.querySelectorAll(".js-whatsapp-general").forEach((el) => {
      el.href = buildWhatsappUrl("Merhaba Kaful Çiçekçilik, sipariş vermek / tasarımlarınız hakkında bilgi almak istiyorum.");
    });
  }

  // 2. Üst Bar Kaydırma ve Mobil Menü Kontrolü
  function initNavigation() {
    const header = document.getElementById("siteHeader");
    const toggle = document.getElementById("mobileMenuToggle");
    const nav = document.getElementById("mainNav");

    function handleScroll() {
      if (window.scrollY > 48) {
        header.classList.add("is-scrolled");
      } else {
        header.classList.remove("is-scrolled");
      }
    }

    window.addEventListener("scroll", handleScroll, { passive: true });
    handleScroll();

    if (toggle && nav) {
      toggle.addEventListener("click", () => {
        const isOpen = nav.classList.toggle("is-open");
        toggle.setAttribute("aria-expanded", String(isOpen));
      });

      nav.querySelectorAll("a").forEach((link) => {
        link.addEventListener("click", () => {
          nav.classList.remove("is-open");
          toggle.setAttribute("aria-expanded", "false");
        });
      });
    }
  }

  // 3. Koleksiyon Sekmelerini Oluştur
  function renderCategoryTabs() {
    const tabsWrap = document.getElementById("categoryTabs");
    if (!tabsWrap) return;

    if (activeCategory !== "all" && !state.collections.some((c) => c.id === activeCategory)) {
      activeCategory = "all";
    }

    const tabs = [{ id: "all", label: "Tümü" }, ...state.collections];
    tabsWrap.innerHTML = "";

    tabs.forEach((cat) => {
      const count =
        cat.id === "all"
          ? state.products.length
          : state.products.filter((p) => p.category === cat.id).length;

      const btn = document.createElement("button");
      btn.type = "button";
      btn.role = "tab";
      btn.className = `tab-btn${cat.id === activeCategory ? " is-active" : ""}`;
      btn.setAttribute("aria-selected", String(cat.id === activeCategory));
      btn.textContent = `${cat.label} (${count})`;

      btn.addEventListener("click", () => {
        activeCategory = cat.id;
        renderCategoryTabs();
        renderProducts();
      });

      tabsWrap.appendChild(btn);
    });
  }

  // 4. Ürün Kartlarını Oluştur
  function renderProducts() {
    const grid = document.getElementById("productGrid");
    if (!grid) return;

    const filtered =
      activeCategory === "all"
        ? state.products
        : state.products.filter((p) => p.category === activeCategory);

    grid.innerHTML = "";

    if (filtered.length === 0) {
      grid.innerHTML = `<p style="color:var(--ink-muted);padding:1.5rem 0;">Bu koleksiyonda henüz aktif ürün bulunmuyor.</p>`;
      return;
    }

    filtered.forEach((product) => {
      const card = document.createElement("article");
      card.className = "product-card";

      const waHref = buildProductWhatsappUrl(product, "");
      const badgeHtml = product.badge
        ? `<span class="product-badge">${escapeHtml(product.badge)}</span>`
        : "";

      card.innerHTML = `
        <div class="product-media" data-open-modal="${escapeHtml(product.id)}">
          <img src="${escapeHtml(product.imageResolved)}" alt="${escapeHtml(product.title)}" loading="lazy" />
          ${badgeHtml}
          <span class="product-code-chip">#${escapeHtml(product.code)}</span>
          <span class="quick-inspect-hint">Detayları İncele</span>
        </div>
        <div class="product-body">
          <div class="product-meta-top">
            <span class="product-cat-tag">${escapeHtml(product.collectionLabel)}</span>
            <span class="product-price">${escapeHtml(product.price)}</span>
          </div>
          <h3 class="product-title" data-open-modal="${escapeHtml(product.id)}">${escapeHtml(product.title)}</h3>
          <p class="product-desc">${escapeHtml(product.shortDesc)}</p>
          <div class="product-card-actions">
            <a href="${escapeHtml(waHref)}" target="_blank" rel="noopener" class="btn btn-pill btn-whatsapp" data-track-wa="${escapeHtml(product.id)}">
              WhatsApp Sipariş
            </a>
            <button type="button" class="btn btn-pill btn-outline-dark" data-prefill-form="${escapeHtml(product.id)}">
              Talep / Detay
            </button>
          </div>
        </div>
      `;

      grid.appendChild(card);
    });

    grid.querySelectorAll("[data-open-modal]").forEach((el) => {
      el.addEventListener("click", () => {
        const prod = state.products.find((p) => p.id === el.getAttribute("data-open-modal"));
        if (prod) openProductModal(prod);
      });
    });

    grid.querySelectorAll("[data-prefill-form]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const prod = state.products.find((p) => p.id === btn.getAttribute("data-prefill-form"));
        if (prod) openProductModal(prod);
      });
    });

    grid.querySelectorAll("[data-track-wa]").forEach((link) => {
      link.addEventListener("click", () => {
        const prod = state.products.find((p) => p.id === link.getAttribute("data-track-wa"));
        if (prod) {
          trackEvent("whatsapp_click", {
            code: prod.code,
            title: prod.title,
            collectionId: prod.category,
            collectionLabel: prod.collectionLabel
          });
        }
      });
    });
  }

  // İletişim Formundaki Koleksiyon Seçeneklerini Senkronla
  function syncFormSubjectOptions() {
    const select = document.getElementById("selectedSubject");
    if (!select) return;
    const currentVal = select.value;
    select.innerHTML = "";

    state.collections.forEach((col) => {
      const opt = document.createElement("option");
      opt.value = col.label;
      opt.textContent = col.label;
      select.appendChild(opt);
    });

    const extraOpt = document.createElement("option");
    extraOpt.value = "Genel Bilgi & Özel Tasarım Talebi";
    extraOpt.textContent = "Genel Bilgi & Özel Tasarım Talebi";
    select.appendChild(extraOpt);

    if (currentVal && Array.from(select.options).some((o) => o.value === currentVal)) {
      select.value = currentVal;
    }
  }

  // 5. Ürün Detay Modalı
  function openProductModal(product) {
    currentModalProduct = product;
    const modal = document.getElementById("productModal");
    const img = document.getElementById("modalImage");
    const codeBadge = document.getElementById("modalCodeBadge");
    const cat = document.getElementById("modalCategory");
    const title = document.getElementById("modalTitle");
    const price = document.getElementById("modalPrice");
    const desc = document.getElementById("modalDesc");
    const dims = document.getElementById("modalDimensions");
    const deliv = document.getElementById("modalDelivery");
    const noteInput = document.getElementById("modalCardNote");
    const waBtn = document.getElementById("modalWhatsappBtn");

    if (!modal) return;

    img.src = product.imageResolved;
    img.alt = product.title;
    if (codeBadge) codeBadge.textContent = `#${product.code}`;
    cat.textContent = `${product.collectionLabel}${product.badge ? ` · ${product.badge}` : ""}`;
    title.textContent = product.title;
    price.textContent = product.price;
    desc.textContent = product.fullDesc || product.shortDesc || "";
    dims.textContent = product.dimensions || "Standart atölye sunumu";
    deliv.textContent = product.deliveryInfo || "Gebze & çevresi aynı gün özenli teslimat";
    if (noteInput) noteInput.value = "";

    function syncModalWhatsappHref() {
      const note = noteInput && noteInput.value.trim() ? noteInput.value.trim() : "";
      waBtn.href = buildProductWhatsappUrl(product, note);
    }

    syncModalWhatsappHref();
    if (noteInput) {
      noteInput.oninput = syncModalWhatsappHref;
    }

    trackEvent("product_view", {
      code: product.code,
      title: product.title,
      collectionId: product.category,
      collectionLabel: product.collectionLabel
    });

    if (waBtn) {
      waBtn.onclick = () => {
        trackEvent("whatsapp_click", {
          code: product.code,
          title: product.title,
          collectionId: product.category,
          collectionLabel: product.collectionLabel
        });
      };
    }

    modal.hidden = false;
    modal.setAttribute("aria-hidden", "false");
    document.body.style.overflow = "hidden";
  }

  function closeProductModal() {
    const modal = document.getElementById("productModal");
    if (!modal) return;
    modal.hidden = true;
    modal.setAttribute("aria-hidden", "true");
    document.body.style.overflow = "";
    currentModalProduct = null;
  }

  function initModalEvents() {
    const modal = document.getElementById("productModal");
    const closeBtn = document.getElementById("modalCloseBtn");
    const formSelectBtn = document.getElementById("modalFormSelectBtn");

    if (closeBtn) closeBtn.addEventListener("click", closeProductModal);
    if (modal) {
      modal.addEventListener("click", (e) => {
        if (e.target === modal) closeProductModal();
      });
    }
    document.addEventListener("keydown", (e) => {
      if (e.key === "Escape") closeProductModal();
    });

    if (formSelectBtn) {
      formSelectBtn.addEventListener("click", () => {
        const prod = currentModalProduct;
        const noteInput = document.getElementById("modalCardNote");
        const extraNote = noteInput && noteInput.value.trim() ? ` (${noteInput.value.trim()})` : "";
        closeProductModal();

        if (prod) {
          selectedFormProduct = prod;
          const label = `[#${prod.code}] ${prod.title} — ${prod.collectionLabel}`;
          prefillOrderForm(
            label,
            `[#${prod.code}] "${prod.title}" (${prod.price} · ${prod.collectionLabel}) tasarımı için sipariş/bilgi talebi${extraNote}. `,
            prod
          );
        }
      });
    }
  }

  // 6. Form Ön-Doldurma & Gönderim İşlemleri
  function prefillOrderForm(subjectText, starterMessage, linkedProduct) {
    selectedFormProduct = linkedProduct || null;
    const select = document.getElementById("selectedSubject");
    const textarea = document.getElementById("orderMessage");
    const contactSec = document.getElementById("iletisim");

    if (select) {
      let existing = Array.from(select.options).find((o) => o.value === subjectText);
      if (!existing) {
        existing = document.createElement("option");
        existing.value = subjectText;
        existing.textContent = `Seçilen Tasarım: ${subjectText}`;
        select.prepend(existing);
      }
      select.value = subjectText;
    }

    if (textarea && starterMessage) {
      textarea.value = starterMessage;
    }

    if (contactSec) {
      contactSec.scrollIntoView({ behavior: "smooth" });
      setTimeout(() => {
        const firstInput = document.getElementById("firstName");
        if (firstInput) firstInput.focus();
      }, 550);
    }
  }

  function initForms() {
    const corpBtn = document.querySelector(".js-prefill-corporate");
    if (corpBtn) {
      corpBtn.addEventListener("click", (e) => {
        e.preventDefault();
        prefillOrderForm(
          "Kurumsal & Açılış / Tören",
          "Kurumsal ofis/mekan çiçek aboneliği ve açılış tasarımlarınız hakkında teklif almak istiyoruz. ",
          null
        );
      });
    }

    const selectEl = document.getElementById("selectedSubject");
    if (selectEl) {
      selectEl.addEventListener("change", () => {
        if (selectedFormProduct) {
          const expected = `[#${selectedFormProduct.code}] ${selectedFormProduct.title} — ${selectedFormProduct.collectionLabel}`;
          if (selectEl.value !== expected) {
            selectedFormProduct = null;
          }
        }
      });
    }

    const form = document.getElementById("orderContactForm");
    const waSendBtn = document.getElementById("sendFormViaWhatsapp");
    const feedback = document.getElementById("formFeedback");

    function composeFormSummary() {
      const firstName = document.getElementById("firstName").value.trim();
      const lastName = document.getElementById("lastName").value.trim();
      const contact = document.getElementById("contactPhoneOrEmail").value.trim();
      const subject = document.getElementById("selectedSubject").value;
      const message = document.getElementById("orderMessage").value.trim();
      return { firstName, lastName, contact, subject, message };
    }

    function buildFormWhatsappUrl(data) {
      const fullName = [data.firstName, data.lastName].filter(Boolean).join(" ") || "Ziyaretçi";
      if (selectedFormProduct) {
        const customerSummary =
          `${fullName}${data.contact ? ` (${data.contact})` : ""}` +
          (data.message ? ` — ${data.message}` : "");
        return buildProductWhatsappUrl(selectedFormProduct, customerSummary);
      }

      const text =
        `🌸 *KAFUL ÇİÇEKÇİLİK — İLETİŞİM / ÖZEL SİPARİŞ TALEBİ*\n` +
        `• *Ad Soyad:* ${fullName}\n` +
        (data.contact ? `• *İletişim:* ${data.contact}\n` : "") +
        `• *Koleksiyon / Konu:* [${data.subject}]\n` +
        (data.message ? `• *Mesaj / Not:* ${data.message}` : "");
      return buildWhatsappUrl(text);
    }

    if (waSendBtn) {
      waSendBtn.addEventListener("click", () => {
        const data = composeFormSummary();
        if (selectedFormProduct) {
          trackEvent("whatsapp_click", {
            code: selectedFormProduct.code,
            title: selectedFormProduct.title,
            collectionId: selectedFormProduct.category,
            collectionLabel: selectedFormProduct.collectionLabel
          });
        } else {
          trackEvent("whatsapp_click", { collectionLabel: data.subject || "Genel Form" });
        }
        window.open(buildFormWhatsappUrl(data), "_blank", "noopener");
      });
    }

    document.querySelectorAll(".js-whatsapp-general").forEach((el) => {
      el.addEventListener("click", () => {
        trackEvent("whatsapp_click", { collectionLabel: "Genel Hızlı Sipariş" });
      });
    });

    if (form) {
      form.addEventListener("submit", (e) => {
        e.preventDefault();
        const data = composeFormSummary();
        const fullName = `${data.firstName} ${data.lastName}`.trim();
        const waUrl = buildFormWhatsappUrl(data);

        if (feedback) {
          feedback.hidden = false;
          feedback.innerHTML = `
            <strong>Teşekkürler ${escapeHtml(fullName)}!</strong> Talebiniz hazırlandı. Siparişinizin görsel ve etiket bilgileriyle anında hattımıza düşmesi için
            <a href="${escapeHtml(waUrl)}" target="_blank" rel="noopener" style="text-decoration:underline;font-weight:700;color:#157a3c;">
              buraya tıklayarak WhatsApp üzerinden onaylayabilirsiniz
            </a>.
          `;
        }
        form.reset();
        selectedFormProduct = null;
      });
    }
  }

  // Canlı Kataloğu Sunucudan (/api/catalog veya /catalog.json) Çek ve Arayüzü Güncelle
  async function loadLiveCatalog() {
    const endpoints = ["/api/catalog", "/catalog.json"];
    for (const url of endpoints) {
      try {
        const res = await fetch(url, { cache: "no-store" });
        if (res.ok) {
          const liveJson = await res.json();
          if (liveJson && (Array.isArray(liveJson.products) || Array.isArray(liveJson.collections))) {
            state = normalizeCatalog(liveJson);
            hydrateSiteInfo();
            renderCategoryTabs();
            renderProducts();
            syncFormSubjectOptions();
            return;
          }
        }
      } catch {
        // Sonraki yedek uç noktayı dene
      }
    }
  }

  document.addEventListener("DOMContentLoaded", () => {
    hydrateSiteInfo();
    initNavigation();
    renderCategoryTabs();
    renderProducts();
    syncFormSubjectOptions();
    initModalEvents();
    initForms();
    loadLiveCatalog();
    trackEvent("pageview");
  });
})();
