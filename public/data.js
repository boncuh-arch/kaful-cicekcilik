// Kaful Çiçekçilik - Merkezi İçerik ve İletişim Yapılandırması
// Telefon, WhatsApp, adres, sosyal medya ve ürün bilgilerinizi buradan tek adımda güncelleyebilirsiniz.

window.KAFUL_CONFIG = {
  brandName: "KAFUL ÇİÇEKÇİLİK",
  domain: "www.kafulcicekcilik.com",
  tagline: "Doğanın En Çarpıcı İmzası",
  phoneDisplay: "0542 517 46 73",
  phoneRaw: "905425174673", // WhatsApp ve doğrudan arama bağlantısı
  email: "info@kafulcicekcilik.com",
  websiteUrl: "https://www.kafulcicekcilik.com",
  instagramHandle: "", // Instagram hesabı açıldığında örn: "@kafulcicekcilik" yazmanız yeterlidir
  instagramUrl: "",    // Örn: "https://instagram.com/kafulcicekcilik"
  address: "Sultan Orhan Mah. 1107. Sok. No: 3, Gebze / Kocaeli",
  mapsUrl: "https://www.google.com/maps/search/?api=1&query=Sultan+Orhan+Mahallesi+1107+Sokak+No+3+Gebze+Kocaeli",
  workingHours: "Her Gün · 08:30 – 21:00 (Gebze & Kocaeli Aynı Gün Teslimat)",

  categories: [
    { id: "all", label: "Tümü" },
    { id: "buket-vazo", label: "Buket & Vazo Aranjmanları" },
    { id: "saksi-teraryum", label: "Saksı, Orkide & Teraryum" },
    { id: "kurumsal-toren", label: "Kurumsal & Açılış / Tören" }
  ],

  products: [
    {
      id: "kaful-imza-buket",
      category: "buket-vazo",
      categoryLabel: "Özel Tasarım Buket",
      badge: "İmza Tasarım",
      title: "Kaful İmza Mevsim Buketi",
      price: "1.850 ₺",
      shortDesc: "Bordo yıldız çiçekleri, pudra bahçe gülleri, lisyantus ve okaliptüs dokunuşuyla mat kraft sarım.",
      fullDesc: "Günlük taze kesim kadifemsi bordo yıldız çiçekleri, soluk pembe bahçe gülleri, mürdüm lisyantus ve gümüş yapraklı okaliptüs dallarının dengeli uyumu. Özel dokulu taş rengi kağıt ve siyah saten kurdele ile özenle hazırlanır.",
      dimensions: "Yaklaşık 45–50 cm yükseklik · 35–40 cm çap",
      deliveryInfo: "Gebze ve çevresine aynı gün özel araçla taze teslimat · Ücretsiz not kartı",
      image: "images/prod-bouquet.jpg"
    },
    {
      id: "kuzey-isigi-vazo",
      category: "buket-vazo",
      categoryLabel: "Vazo Aranjmanı",
      badge: "Çok Tercih Edilen",
      title: "Kuzey Işığı Seramik Vazo Aranjmanı",
      price: "2.450 ₺",
      shortDesc: "Oluklu doğal taş seramik vazoda beyaz anemon, krem bahçe gülleri, ortanca ve zeytin dalları.",
      fullDesc: "Sade ve zamansız mimari çizgileri sevenler için tasarlandı. El işçiliği dokulu seramik vazo içerisinde beyaz anemonlar, krem güller, dolgun beyaz ortanca ve doğal zeytin yapraklarıyla bulunduğu her mekana ferahlık katar.",
      dimensions: "Yaklaşık 40 cm yükseklik · Seramik vazo dahildir",
      deliveryInfo: "Özel korumalı taşıma ile teslimat · Bakım kılavuzu dahildir",
      image: "images/prod-vase.jpg"
    },
    {
      id: "antik-ortanca-cam-vazo",
      category: "buket-vazo",
      categoryLabel: "Vazo Aranjmanı",
      badge: "Atölye Özel",
      title: "Antik Mor & Mavi Ortanca Serisi",
      price: "2.750 ₺",
      shortDesc: "Kalın silindir cam vazoda mürdüm, leylak ve antik mavi ithal ortancaların güçlü uyumu.",
      fullDesc: "Koleksiyonumuzun başrol oyuncusu: yüksek hacimli, renk geçişli ithal ortanca buketinin yalın ve ağır silindir cam vazodaki heykelsi duruşu. Ev, ofis ve özel tebrik gönderimleri için çarpıcı bir seçim.",
      dimensions: "Yaklaşık 38–42 cm yükseklik · Kalın cam vazo dahildir",
      deliveryInfo: "Su hazneli taze teslimat · Özel tebrik kartı",
      image: "images/hero-hydrangea.jpg"
    },
    {
      id: "asalet-cift-dalli-orkide",
      category: "saksi-teraryum",
      categoryLabel: "Saksı & Orkide",
      badge: "Kalıcı Zarafet",
      title: "Asalet Çift Dallı Taş Saksı Orkide",
      price: "2.200 ₺",
      shortDesc: "Mat antrasit el yapımı taş saksıda, doğal yosun yatağıyla hazırlanan birinci sınıf çift dallı beyaz orkide.",
      fullDesc: "Klasik plastik saksı görünümünün ötesinde; mat antrasit seramik/taş saksı içerisine canlı tepe yosunu ve çam kabuklarıyla dikilen yoğun tomurcuklu çift dallı beyaz Phalaenopsis orkide. Yeni iş, terfi ve ev hediyeleri için ideal.",
      dimensions: "Yaklaşık 65–75 cm yükseklik · Tasarım taş saksı dahildir",
      deliveryInfo: "Orkide bakım kartı ile birlikte aynı gün güvenli teslimat",
      image: "images/prod-orchid.jpg"
    },
    {
      id: "minyatur-orman-teraryum",
      category: "saksi-teraryum",
      categoryLabel: "Teraryum & İç Mekan",
      badge: "El Yapımı",
      title: "Minyatür Orman Geometrik Teraryum",
      price: "1.950 ₺",
      shortDesc: "Siyah çerçeveli geometrik cam fanusta minyatür eğrelti otu, ficus ginseng ve zümrüt yosun peyzajı.",
      fullDesc: "Doğanın huzur veren mikro ekosistemini çalışma masanıza veya yaşam alanınıza taşıyın. El işçiliği siyah kenarlı geometrik cam prizma içerisinde minyatür bitkiler, canlı yosun tepeleri ve doğal dere taşlarıyla tasarlanmıştır.",
      dimensions: "26 cm x 22 cm geometrik cam prizma · Çok kolay bakım",
      deliveryInfo: "Özel darbe korumalı ambalaj · Sulama/bakım rehberi dahildir",
      image: "images/prod-terrarium.jpg"
    },
    {
      id: "prestij-kurumsal-lobi",
      category: "kurumsal-toren",
      categoryLabel: "Kurumsal Çiçekçilik",
      badge: "Ofis & OSB Kurumsal",
      title: "Prestij Kurumsal Lobi & Yönetici Aranjmanı",
      price: "Teklif / Abonelik",
      shortDesc: "Gebze ve Kocaeli'deki şirket merkezleri, OSB fabrikaları, otel ve klinikler için haftalık çiçek tasarımı.",
      fullDesc: "Markanızın ilk izlenimini güçlendiren mimari çiçek tasarımları. Karşılama bankoları, yönetim kurulu odaları ve makamlar için mekanın kimliğine özel vazolarda tek seferlik veya haftalık düzenli abonelik modeliyle sunulur.",
      dimensions: "Mekana özel ölçeklendirme · Haftalık / Aylık bakım & değişim imkanı",
      deliveryInfo: "Kurumsal faturalandırma · Ücretsiz vazo rotasyonu ve yerinde kurulum",
      image: "images/prod-corporate.jpg"
    },
    {
      id: "modern-acilis-toren-standi",
      category: "kurumsal-toren",
      categoryLabel: "Açılış & Tören",
      badge: "Prestij Gönderim",
      title: "Modern Açılış, Davet & Tören Çiçek Standı",
      price: "3.600 ₺",
      shortDesc: "Klasik çelenklerin ötesinde; ahşap/metal şövale üzerinde beyaz lilyum, gül ve ortancalardan oluşan lüks stand.",
      fullDesc: "Mağaza, fabrika ve iş yeri açılışları, düğün ve resmi törenlerde kurumunuzu veya isminizi en zarif şekilde temsil eder. Sıradan yapay çelenkler yerine tamamı canlı birinci sınıf lilyum, beyaz gül, ortanca ve okaliptüs yapraklarıyla tasarlanır; kurumsal şerit/bant yazınız özenle eklenir.",
      dimensions: "175–190 cm tam boy şövale stand · Kurumsal yazı bandı dahildir",
      deliveryInfo: "Tören saatinden önce zamanında kurulum ve teslimat fotoğrafı",
      image: "images/prod-ceremony.jpg"
    }
  ]
};
