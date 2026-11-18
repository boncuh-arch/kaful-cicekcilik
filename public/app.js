(function () {
  const cfg = window.KAFUL_CONFIG;
  if (!cfg) return;

  let activeCategory = "all";
  let currentModalProduct = null;

  // Yardımcı: WhatsApp URL oluşturucu
  function buildWhatsappUrl(message) {
    const cleanPhone = (cfg.phoneRaw || "").replace(/\D/g, "");
    const encoded = encodeURIComponent(message);
    return `https://wa.me/${cleanPhone}?text=${encoded}`;
  }

  // 1. İletişim Bilgilerini ve Genel WhatsApp Bağlantılarını Doldur
  function hydrateSiteInfo() {
    const phoneCallEl = document.getElementById("contactPhoneCall");
    const addressEl = document.getElementById("contactAddressDisplay");
    const hoursEl = document.getElementById("contactHoursDisplay");
    const mapsBtnEl = document.getElementById("contactMapsBtn");
    const webLinkEl = document.getElementById("contactWebLink");
    const igSepEl = document.getElementById("contactIgSep");
    const igEl = document.getElementById("contactInstagramLink");
    const emailEl = document.getElementById("contactEmailLink");
    const yearEl = document.getElementById("currentYear");

    if (phoneCallEl) {
      phoneCallEl.textContent = cfg.phoneDisplay;
      phoneCallEl.href = `tel:+${(cfg.phoneRaw || "").replace(/\D/g, "")}`;
    }
    if (addressEl) addressEl.textContent = cfg.address;
    if (hoursEl) hoursEl.textContent = cfg.workingHours;
    if (mapsBtnEl && cfg.mapsUrl) mapsBtnEl.href = cfg.mapsUrl;
    if (webLinkEl) {
      webLinkEl.textContent = cfg.domain;
      webLinkEl.href = cfg.websiteUrl || `https://${cfg.domain}`;
    }
    if (igEl) {
      if (cfg.instagramHandle && cfg.instagramUrl) {
        igEl.textContent = cfg.instagramHandle;
        igEl.href = cfg.instagramUrl;
        igEl.hidden = false;
        if (igSepEl) igSepEl.hidden = false;
      } else {
        igEl.hidden = true;
        if (igSepEl) igSepEl.hidden = true;
      }
    }
    if (emailEl) {
      emailEl.textContent = cfg.email;
      emailEl.href = `mailto:${cfg.email}`;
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

  // 3. Kategori Sekmelerini Oluştur
  function renderCategoryTabs() {
    const tabsWrap = document.getElementById("categoryTabs");
    if (!tabsWrap) return;

    tabsWrap.innerHTML = "";
    cfg.categories.forEach((cat) => {
      const count =
        cat.id === "all"
          ? cfg.products.length
          : cfg.products.filter((p) => p.category === cat.id).length;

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
        ? cfg.products
        : cfg.products.filter((p) => p.category === activeCategory);

    grid.innerHTML = "";

    filtered.forEach((product) => {
      const card = document.createElement("article");
      card.className = "product-card";

      const waText = `Merhaba Kaful Çiçekçilik, "${product.title}" (${product.price}) tasarımı için sipariş vermek / bilgi almak istiyorum.`;
      const waHref = buildWhatsappUrl(waText);

      card.innerHTML = `
        <div class="product-media" data-open-modal="${product.id}">
          <img src="${product.image}" alt="${product.title}" loading="lazy" />
          <span class="product-badge">${product.badge}</span>
          <span class="quick-inspect-hint">Detayları İncele</span>
        </div>
        <div class="product-body">
          <div class="product-meta-top">
            <span class="product-cat-tag">${product.categoryLabel}</span>
            <span class="product-price">${product.price}</span>
          </div>
          <h3 class="product-title" data-open-modal="${product.id}">${product.title}</h3>
          <p class="product-desc">${product.shortDesc}</p>
          <div class="product-card-actions">
            <a href="${waHref}" target="_blank" rel="noopener" class="btn btn-pill btn-whatsapp">
              WhatsApp Sipariş
            </a>
            <button type="button" class="btn btn-pill btn-outline-dark" data-prefill-form="${product.id}">
              Talep / Detay
            </button>
          </div>
        </div>
      `;

      grid.appendChild(card);
    });

    // Kart içi modal ve form butonlarını bağla
    grid.querySelectorAll("[data-open-modal]").forEach((el) => {
      el.addEventListener("click", () => {
        const prod = cfg.products.find((p) => p.id === el.getAttribute("data-open-modal"));
        if (prod) openProductModal(prod);
      });
    });

    grid.querySelectorAll("[data-prefill-form]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const prod = cfg.products.find((p) => p.id === btn.getAttribute("data-prefill-form"));
        if (prod) openProductModal(prod);
      });
    });
  }

  // 5. Ürün Detay Modalı
  function openProductModal(product) {
    currentModalProduct = product;
    const modal = document.getElementById("productModal");
    const img = document.getElementById("modalImage");
    const cat = document.getElementById("modalCategory");
    const title = document.getElementById("modalTitle");
    const price = document.getElementById("modalPrice");
    const desc = document.getElementById("modalDesc");
    const dims = document.getElementById("modalDimensions");
    const deliv = document.getElementById("modalDelivery");
    const noteInput = document.getElementById("modalCardNote");
    const waBtn = document.getElementById("modalWhatsappBtn");

    if (!modal) return;

    img.src = product.image;
    img.alt = product.title;
    cat.textContent = product.categoryLabel;
    title.textContent = product.title;
    price.textContent = product.price;
    desc.textContent = product.fullDesc;
    dims.textContent = product.dimensions;
    deliv.textContent = product.deliveryInfo;
    if (noteInput) noteInput.value = "";

    function syncModalWhatsappHref() {
      const note = noteInput && noteInput.value.trim() ? `\nNot / Bölge: ${noteInput.value.trim()}` : "";
      const msg = `Merhaba Kaful Çiçekçilik,\n"${product.title}" (${product.price}) tasarımı için sipariş vermek istiyorum.${note}`;
      waBtn.href = buildWhatsappUrl(msg);
    }

    syncModalWhatsappHref();
    if (noteInput) {
      noteInput.oninput = syncModalWhatsappHref;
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
          prefillOrderForm(prod.title, `"${prod.title}" (${prod.price}) tasarımı için sipariş/bilgi talebi${extraNote}. `);
        }
      });
    }
  }

  // 6. Form Ön-Doldurma & Gönderim İşlemleri
  function prefillOrderForm(subjectText, starterMessage) {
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
          "Kurumsal Mekan / Ofis Çiçek Aboneliği",
          "Kurumsal ofis/mekan çiçek aboneliği ve açılış tasarımlarınız hakkında teklif almak istiyoruz. "
        );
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

    if (waSendBtn) {
      waSendBtn.addEventListener("click", () => {
        const data = composeFormSummary();
        const fullName = [data.firstName, data.lastName].filter(Boolean).join(" ") || "Ziyaretçi";
        const text =
          `Merhaba Kaful Çiçekçilik,\n` +
          `Ad Soyad: ${fullName}\n` +
          (data.contact ? `İletişim: ${data.contact}\n` : "") +
          `Konu / Tasarım: ${data.subject}\n` +
          (data.message ? `Not: ${data.message}` : "");
        window.open(buildWhatsappUrl(text), "_blank", "noopener");
      });
    }

    if (form) {
      form.addEventListener("submit", (e) => {
        e.preventDefault();
        const data = composeFormSummary();
        const fullName = `${data.firstName} ${data.lastName}`.trim();

        const waMsg =
          `Merhaba Kaful Çiçekçilik, web sitenizden talep oluşturdum:\n` +
          `Ad Soyad: ${fullName}\n` +
          `İletişim: ${data.contact}\n` +
          `Tasarım / Hizmet: ${data.subject}\n` +
          `Mesaj: ${data.message}`;

        const waUrl = buildWhatsappUrl(waMsg);

        if (feedback) {
          feedback.hidden = false;
          feedback.innerHTML = `
            <strong>Teşekkürler ${fullName}!</strong> Talebiniz kaydedildi. En hızlı geri dönüş için dilerseniz
            <a href="${waUrl}" target="_blank" rel="noopener" style="text-decoration:underline;font-weight:700;color:#157a3c;">
              buraya tıklayarak talebinizi doğrudan WhatsApp hattımıza da iletebilirsiniz
            </a>.
          `;
        }
        form.reset();
      });
    }
  }

  document.addEventListener("DOMContentLoaded", () => {
    hydrateSiteInfo();
    initNavigation();
    renderCategoryTabs();
    renderProducts();
    initModalEvents();
    initForms();
  });
})();
