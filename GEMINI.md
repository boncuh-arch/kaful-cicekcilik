# Kaful Çiçekçilik — Proje Hafıza ve Mimari Belgesi (GEMINI.md)

## 1. Proje Kimliği & Canlı Altyapı
- **Marka:** Kaful Çiçekçilik (Sultan Orhan Mah. 1107. Sok. No: 3, Gebze / Kocaeli)
- **Canlı Alan Adları:** `https://www.kafulcicekcilik.com` ve `https://kafulcicekcilik.com` (Squarespace Domains DNS -> Vercel SSL)
- **GitHub Deposu:** `https://github.com/boncuh-arch/kaful-cicekcilik`
  - `main` dalı: Canlı üretim kodu ve `public/catalog.json` katalog verisi.
  - `analytics-data` dalı: Ziyaretçi ve WhatsApp sipariş tıklama sayaçları (`stats.json`). Vercel üzerinde `previewDeploymentsDisabled: true` yapılandırıldığı için analitik kayıtları yeni derleme (deploy) tetiklemez ve `main` geçmişini kirletmez.
- **Vercel Takım & Proje Kimliği:**
  - Team ID: `team_7N5DPwgU81qTRCjsuqtpvXfw` (`fatihs-projects-6b3eb006`)
  - Project ID: `prj_iiqudWGpT0AHnAxkQIxSblzWr9uz` (`kaful-cicekcilik`, Ücretsiz Hobby Plan)
  - Tanımlı Gizli Değişkenler: `GITHUB_TOKEN` (Production, Secret — Admin paneli ve analitik servisinin GitHub deposuna yazma yetkisi için)

## 2. Mimari Yapı (Harici Veritabanı Olmayan GitHub-Tabanlı CMS + İşletme Analitiği)
- **Statik Vitrin (`public/`):**
  - `public/index.html`, `public/styles.css`, `public/app.js`, `public/data.js`
  - `public/catalog.json`: Tüm koleksiyonlar, `#KFL-xxx` kodlu ürünler, fiyatlar, açıklamalar ve mağaza ayarlarının tutulduğu merkezi veri kaynağı.
  - `public/images/uploads/`: Yönetim panelinden yüklenen ve tarayıcıda otomatik optimize edilen (`<= 1080px` JPEG) ürün görselleri.
- **Yönetim Paneli (`/admin`):**
  - `public/admin.html`, `public/admin.css`, `public/admin.js`
  - Sekmeler: `Ürünler, Görseller & Fiyatlar`, `Koleksiyon Yönetimi`, `📊 İstatistik & Trafik Raporu` (Dönem filtreli tekil ziyaretçi, sayfa görüntüleme, ürün inceleme, WhatsApp sipariş tıklaması, 14 günlük grafik, kaynak/cihaz kırılımı ve Excel/CSV dışa aktarma), `⚙ Ayarlar`.
  - `data/admin-config.json`: `public/` klasörü dışında tutulan, `crypto.scryptSync` + rastgele `salt` ile özetlenmiş yönetici giriş yapılandırması.
- **Sunucusuz API Uç Noktaları (`api/`):**
  - `api/_lib/githubStore.js`: GitHub Contents API katalog okuma/yazma ve HMAC-SHA256 oturum doğrulama katmanı.
  - `api/_lib/analyticsStore.js` & `api/track.js` (`/api/track`): KVKK uyumlu (ham IP saklamayan günlük anonim hash), bot filtreli, 409 SHA çakışma korumalı ziyaretçi, ürün inceleme ve WhatsApp tıklama takip servisi.
  - `api/catalog.js` (`/api/catalog`): Anlık güncel katalog verisini önbelleksiz (`no-store`) sunar.
  - `api/admin.js` (`/api/admin`): Giriş, şifre/e-posta güncelleme, görsel yükleme, katalog kaydetme ve analitik rapor okuma/sıfırlama işlemleri.
  - `api/media.js` (`/api/media?file=...`): Yeni yüklenen görselleri derleme beklemeden anında sunar.
  - `api/urun.js` (`/u/:code`): WhatsApp sipariş mesajlarında ürün fotoğrafı, kodu, koleksiyonu ve fiyatını zengin önizleme kartı (`og:image`, `og:title`, `og:description`) olarak üreten dinamik sayfa.
- **Çift Katmanlı Analitik:**
  - Katman 1: Vercel Web Analytics (`/_vercel/insights/script.js` + özel `WhatsApp Siparis` ve `Urun Inceleme` olayları).
  - Katman 2: `/admin` içi gerçek zamanlı **📊 İstatistik & Trafik Raporu** sekmesi + Excel/CSV rapor indirme.
