# Kaful Çiçekçilik (`www.kafulcicekcilik.com`)

Gebze / Kocaeli tasarım çiçek atölyesi resmi web sitesi kaynak kodları.

## Hızlı İçerik Güncelleme Rehberi

- **Telefon, WhatsApp, Adres, Instagram ve Ürün/Fiyat Listesi:**
  Tüm iletişim bilgileri ve koleksiyon ürünleri `public/data.js` dosyası içindedir. Yeni ürün eklemek, fiyat güncellemek veya Instagram hesabınızı aktif etmek için yalnızca bu dosyayı düzenlemeniz yeterlidir.
- **Görseller ve Logo:**
  - Site görselleri: `public/images/`
  - Baskı ve sosyal medya için 1024px yüksek çözünürlüklü düzeltilmiş logolar: `logo-yuksek-cozunurluk/`
- **Yerel Önizleme:**
  ```bash
  node server.js
  ```
  Tarayıcıdan `http://localhost:4173` adresini açarak değişiklikleri canlı görebilirsiniz.

## Canlı Yayın (Vercel + GitHub)
`main` dalına (`git push`) gönderilen her değişiklik Vercel üzerinde otomatik olarak `www.kafulcicekcilik.com` adresinde yayına alınır.
