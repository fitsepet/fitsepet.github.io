/* FitSepet veri paketi v1 — Kasım 2026
 * Besin değerleri: 100 g yenebilir kısım için yaklaşık değerler (USDA FoodData Central / TürKomp ile uyumlu
 * aralıklar). Canlıya çıkmadan önce TürKomp (turkomp.tarimorman.gov.tr) ile tek tek doğrulanacak.
 * Fiyatlar: Kasım 2026 market seviyelerine göre ayarlanmış DEMO taban fiyatlardır (TL, normal etiket).
 * Market fiyatları = taban × market katsayısı × ürün bazlı sapma. Gerçek veri bağlanınca bu dosya değişir.
 */
(function (root) {
  'use strict';

  // Reyonlar (alışveriş listesi sırası = markette dolaşma sırası)
  const AISLES = [
    { id: 'sebze', ad: 'Sebze' },
    { id: 'meyve', ad: 'Meyve' },
    { id: 'et', ad: 'Et, tavuk, balık' },
    { id: 'sut', ad: 'Süt ürünleri ve yumurta' },
    { id: 'firin', ad: 'Ekmek ve fırın' },
    { id: 'kuru', ad: 'Bakliyat, tahıl, makarna' },
    { id: 'kahvalti', ad: 'Kahvaltılık ve konserve' },
    { id: 'yag', ad: 'Yağlar' },
    { id: 'kuruyemis', ad: 'Kuruyemiş' },
    { id: 'baharat', ad: 'Tuz ve baharat' },
    { id: 'donuk', ad: 'Donuk ürünler' },
    { id: 'icecek', ad: 'Çay ve su' }
  ];

  const MARKETS = [
    { id: 'bim', ad: 'BİM', kat: 0.94, renk: '#d6332b' },
    { id: 'a101', ad: 'A101', kat: 0.96, renk: '#00a0dc' },
    { id: 'sok', ad: 'ŞOK', kat: 0.975, renk: '#f2b705' },
    { id: 'tarim', ad: 'Tarım Kredi', kat: 0.95, renk: '#2e8b3e' },
    { id: 'hakmar', ad: 'Hakmar', kat: 1.0, renk: '#e4572e' },
    { id: 'carrefour', ad: 'CarrefourSA', kat: 1.06, renk: '#1b4fa0' },
    { id: 'migros', ad: 'Migros', kat: 1.09, renk: '#f07c00' }
  ];

  /* Malzeme alanları
   * id, ad, r: reyon, k/p/c/y: 100 g'da kcal / protein / karbonhidrat / yağ
   * paket: [gram, taban fiyat TL, etiket]  — dokme: kg fiyatı (tartılı ürün, 50 g adımlarla)
   * birim: görüntüleme birimi {ad, g}  — tazelik: buzdolabı/kiler ömrü (gün)
   * renk: tabak çizimi için — al: alerjen etiketleri — tur: et | kirmizi | balik
   * mevsim: Kasım'da mevsiminde mi
   */
  const I = [
    // Sebze (tartılı)
    { id: 'patates', ad: 'Patates', r: 'sebze', k: 77, p: 2, c: 17, y: 0.1, dokme: 36, tazelik: 30, renk: '#e3c168' },
    { id: 'sogan', ad: 'Kuru soğan', r: 'sebze', k: 40, p: 1.1, c: 9.3, y: 0.1, dokme: 33, tazelik: 30, renk: '#d9b98f' },
    { id: 'domates', ad: 'Domates', r: 'sebze', k: 18, p: 0.9, c: 3.9, y: 0.2, dokme: 52, tazelik: 7, renk: '#e3402b' },
    { id: 'salatalik', ad: 'Salatalık', r: 'sebze', k: 15, p: 0.7, c: 3.6, y: 0.1, dokme: 55, tazelik: 7, renk: '#5f9e43' },
    { id: 'sivribiber', ad: 'Sivri biber', r: 'sebze', k: 20, p: 0.9, c: 4.6, y: 0.2, dokme: 85, tazelik: 7, renk: '#3f8f33' },
    { id: 'kapya', ad: 'Kapya biber', r: 'sebze', k: 31, p: 1, c: 6, y: 0.3, dokme: 95, tazelik: 7, renk: '#c92a24' },
    { id: 'havuc', ad: 'Havuç', r: 'sebze', k: 41, p: 0.9, c: 9.6, y: 0.2, dokme: 32, tazelik: 21, renk: '#ee8424', mevsim: true },
    { id: 'kabak', ad: 'Kabak', r: 'sebze', k: 17, p: 1.2, c: 3.1, y: 0.3, dokme: 48, tazelik: 7, renk: '#87b356' },
    { id: 'ispanak', ad: 'Ispanak', r: 'sebze', k: 23, p: 2.9, c: 3.6, y: 0.4, dokme: 45, tazelik: 4, renk: '#2c6a2e', mevsim: true },
    { id: 'pirasa', ad: 'Pırasa', r: 'sebze', k: 61, p: 1.5, c: 14, y: 0.3, dokme: 38, tazelik: 7, renk: '#97bf63', mevsim: true },
    { id: 'lahana', ad: 'Beyaz lahana', r: 'sebze', k: 25, p: 1.3, c: 5.8, y: 0.1, dokme: 22, tazelik: 14, renk: '#c6dea6', mevsim: true },
    { id: 'karnabahar', ad: 'Karnabahar', r: 'sebze', k: 25, p: 1.9, c: 5, y: 0.3, dokme: 42, tazelik: 7, renk: '#eee8d2', mevsim: true },
    { id: 'brokoli', ad: 'Brokoli', r: 'sebze', k: 34, p: 2.8, c: 7, y: 0.4, dokme: 85, tazelik: 5, renk: '#367a36', mevsim: true, yok: ['bim', 'tarim'] },
    { id: 'marul', ad: 'Marul (göbek)', r: 'sebze', k: 15, p: 1.4, c: 2.9, y: 0.2, paket: [[400, 28, '1 adet']], birim: { ad: 'adet', g: 400 }, tazelik: 5, renk: '#93c564' },
    { id: 'maydanoz', ad: 'Maydanoz', r: 'sebze', k: 36, p: 3, c: 6.3, y: 0.8, paket: [[80, 15, '1 demet']], birim: { ad: 'demet', g: 80 }, tazelik: 5, renk: '#3a8a3a' },
    { id: 'dereotu', ad: 'Dereotu', r: 'sebze', k: 43, p: 3.5, c: 7, y: 1.1, paket: [[80, 15, '1 demet']], birim: { ad: 'demet', g: 80 }, tazelik: 4, renk: '#5a9a46', yok: ['bim'] },
    { id: 'mantar', ad: 'Kültür mantarı', r: 'sebze', k: 22, p: 3.1, c: 3.3, y: 0.3, paket: [[400, 65, '400 g']], tazelik: 4, renk: '#c9b398', yok: ['tarim'] },
    { id: 'sarimsak', ad: 'Sarımsak', r: 'sebze', k: 149, p: 6.4, c: 33, y: 0.5, paket: [[200, 45, '200 g file']], birim: { ad: 'diş', g: 5 }, tazelik: 60, renk: '#ece3d0' },
    // Meyve
    { id: 'limon', ad: 'Limon', r: 'meyve', k: 29, p: 1.1, c: 9.3, y: 0.3, dokme: 38, birim: { ad: 'adet', g: 100 }, tazelik: 21, renk: '#f2d33b', mevsim: true },
    { id: 'elma', ad: 'Elma', r: 'meyve', k: 52, p: 0.3, c: 14, y: 0.2, dokme: 48, birim: { ad: 'adet', g: 150 }, tazelik: 21, renk: '#d4473a', mevsim: true },
    { id: 'portakal', ad: 'Portakal', r: 'meyve', k: 47, p: 0.9, c: 12, y: 0.1, dokme: 40, birim: { ad: 'adet', g: 200 }, tazelik: 14, renk: '#f0932b', mevsim: true },
    { id: 'mandalina', ad: 'Mandalina', r: 'meyve', k: 53, p: 0.8, c: 13, y: 0.3, dokme: 42, birim: { ad: 'adet', g: 75 }, tazelik: 10, renk: '#f39a35', mevsim: true },
    { id: 'muz', ad: 'Muz', r: 'meyve', k: 89, p: 1.1, c: 23, y: 0.3, dokme: 88, birim: { ad: 'adet', g: 120 }, tazelik: 5, renk: '#efcf55' },
    { id: 'armut', ad: 'Armut', r: 'meyve', k: 57, p: 0.4, c: 15, y: 0.1, dokme: 58, birim: { ad: 'adet', g: 170 }, tazelik: 10, renk: '#c2bd55', mevsim: true },
    { id: 'nar', ad: 'Nar', r: 'meyve', k: 83, p: 1.7, c: 19, y: 1.2, dokme: 45, tazelik: 21, renk: '#ab2637', mevsim: true },
    // Et, tavuk, balık
    { id: 'tavukgogus', ad: 'Tavuk göğsü (fileto)', r: 'et', k: 120, p: 22.5, c: 0, y: 2.6, paket: [[500, 175, '500 g'], [1000, 340, '1 kg']], tazelik: 3, renk: '#efc39d', tur: 'et' },
    { id: 'tavukbut', ad: 'Tavuk but (bonfile)', r: 'et', k: 150, p: 19, c: 0, y: 8, paket: [[500, 150, '500 g'], [1000, 285, '1 kg']], tazelik: 3, renk: '#d48a5c', tur: 'et' },
    { id: 'kiyma', ad: 'Dana kıyma (orta yağlı)', r: 'et', k: 230, p: 18, c: 0, y: 17, paket: [[500, 365, '500 g'], [1000, 720, '1 kg']], tazelik: 2, renk: '#a44238', tur: 'kirmizi' },
    { id: 'kusbasi', ad: 'Dana kuşbaşı', r: 'et', k: 160, p: 21, c: 0, y: 8, paket: [[500, 390, '500 g'], [1000, 760, '1 kg']], tazelik: 3, renk: '#8a2e29', tur: 'kirmizi' },
    { id: 'hamsi', ad: 'Hamsi (taze)', r: 'et', k: 131, p: 20, c: 0, y: 4.8, dokme: 190, tazelik: 1, renk: '#7a8a97', tur: 'balik', al: ['balik'], mevsim: true, yok: ['bim', 'sok', 'tarim'] },
    { id: 'ton', ad: 'Ton balığı (suda, 3×75 g)', r: 'kahvalti', k: 116, p: 26, c: 0, y: 1, paket: [[225, 165, '3×75 g']], tazelik: 720, renk: '#c4987f', tur: 'balik', al: ['balik'] },
    // Süt ürünleri ve yumurta
    { id: 'yumurta', ad: 'Yumurta', r: 'sut', k: 143, p: 12.6, c: 0.7, y: 9.5, paket: [[550, 85, "10'lu"], [1650, 179, "30'lu"]], birim: { ad: 'adet', g: 55 }, tazelik: 21, renk: '#f4c03f', al: ['yumurta'] },
    { id: 'sut', ad: 'Süt (yarım yağlı)', r: 'sut', k: 46, p: 3.3, c: 4.8, y: 1.5, paket: [[1000, 46, '1 L']], birim: { ad: 'ml', g: 1 }, tazelik: 5, renk: '#f3efe6', al: ['sut'] },
    { id: 'yogurt', ad: 'Yoğurt', r: 'sut', k: 61, p: 3.5, c: 4.7, y: 3.3, paket: [[1000, 72, '1 kg'], [3000, 175, '3 kg']], tazelik: 10, renk: '#f6f3ec', al: ['sut'] },
    { id: 'suzme', ad: 'Süzme yoğurt', r: 'sut', k: 97, p: 9, c: 4, y: 5, paket: [[750, 105, '750 g']], tazelik: 14, renk: '#f1ede2', al: ['sut'] },
    { id: 'beyazpeynir', ad: 'Beyaz peynir', r: 'sut', k: 260, p: 17, c: 1.5, y: 21, paket: [[500, 165, '500 g'], [1000, 310, '1 kg']], tazelik: 20, renk: '#f2ead0', al: ['sut'] },
    { id: 'kasar', ad: 'Kaşar peyniri', r: 'sut', k: 380, p: 26, c: 1, y: 30, paket: [[400, 195, '400 g'], [1000, 450, '1 kg']], tazelik: 25, renk: '#efbe4b', al: ['sut'] },
    { id: 'lor', ad: 'Lor peyniri', r: 'sut', k: 110, p: 12, c: 3.5, y: 5, paket: [[500, 65, '500 g']], tazelik: 5, renk: '#faf4e8', al: ['sut'] },
    { id: 'kefir', ad: 'Kefir', r: 'sut', k: 55, p: 3.4, c: 4.5, y: 2.4, paket: [[1000, 75, '1 L']], birim: { ad: 'ml', g: 1 }, tazelik: 7, renk: '#f4f1ea', al: ['sut'], yok: ['tarim'] },
    { id: 'tereyagi', ad: 'Tereyağı', r: 'sut', k: 717, p: 0.9, c: 0.1, y: 81, paket: [[250, 225, '250 g']], tazelik: 60, renk: '#f5d46f', al: ['sut'] },
    // Fırın
    { id: 'ekmek', ad: 'Ekmek (beyaz)', r: 'firin', k: 265, p: 9, c: 49, y: 3.2, paket: [[200, 13, '200 g']], birim: { ad: 'dilim', g: 25 }, tazelik: 2, renk: '#d6a259', al: ['gluten'] },
    { id: 'tamekmek', ad: 'Tam buğday ekmeği', r: 'firin', k: 247, p: 13, c: 41, y: 3.4, paket: [[450, 42, '450 g']], birim: { ad: 'dilim', g: 25 }, tazelik: 4, renk: '#a5723a', al: ['gluten'] },
    { id: 'lavas', ad: 'Lavaş', r: 'firin', k: 275, p: 9, c: 55, y: 1.2, paket: [[360, 45, "6'lı"]], birim: { ad: 'adet', g: 60 }, tazelik: 7, renk: '#e6c68c', al: ['gluten'] },
    // Kuru gıda
    { id: 'yulaf', ad: 'Yulaf ezmesi', r: 'kuru', k: 379, p: 13, c: 68, y: 6.5, paket: [[500, 58, '500 g'], [1000, 105, '1 kg']], tazelik: 180, renk: '#d6c197', al: ['gluten'] },
    { id: 'pirinc', ad: 'Pirinç (baldo)', r: 'kuru', k: 360, p: 6.7, c: 79, y: 0.6, paket: [[1000, 78, '1 kg'], [2500, 185, '2,5 kg']], tazelik: 365, renk: '#f3efe3' },
    { id: 'bulgur', ad: 'Bulgur (pilavlık)', r: 'kuru', k: 342, p: 12, c: 76, y: 1.3, paket: [[1000, 46, '1 kg'], [2500, 105, '2,5 kg']], tazelik: 365, renk: '#c69853', al: ['gluten'] },
    { id: 'makarna', ad: 'Makarna', r: 'kuru', k: 371, p: 13, c: 75, y: 1.5, paket: [[500, 21, '500 g']], tazelik: 365, renk: '#eecd78', al: ['gluten'] },
    { id: 'sehriye', ad: 'Arpa şehriye', r: 'kuru', k: 371, p: 13, c: 75, y: 1.5, paket: [[500, 22, '500 g']], tazelik: 365, renk: '#ead08a', al: ['gluten'] },
    { id: 'kmercimek', ad: 'Kırmızı mercimek', r: 'kuru', k: 358, p: 24, c: 63, y: 2.2, paket: [[1000, 52, '1 kg'], [2500, 125, '2,5 kg']], tazelik: 365, renk: '#dd7736' },
    { id: 'ymercimek', ad: 'Yeşil mercimek', r: 'kuru', k: 352, p: 25, c: 63, y: 1.1, paket: [[1000, 72, '1 kg']], tazelik: 365, renk: '#6b6838' },
    { id: 'nohut', ad: 'Nohut', r: 'kuru', k: 364, p: 19, c: 61, y: 6, paket: [[1000, 78, '1 kg']], tazelik: 365, renk: '#dbb06a' },
    { id: 'kfasulye', ad: 'Kuru fasulye', r: 'kuru', k: 333, p: 23, c: 60, y: 0.8, paket: [[1000, 98, '1 kg']], tazelik: 365, renk: '#efe5d3' },
    { id: 'un', ad: 'Un', r: 'kuru', k: 364, p: 10, c: 76, y: 1, paket: [[1000, 36, '1 kg'], [5000, 165, '5 kg']], tazelik: 270, renk: '#f6f2ea', al: ['gluten'] },
    { id: 'misirunu', ad: 'Mısır unu', r: 'kuru', k: 369, p: 7, c: 79, y: 1.7, paket: [[500, 32, '500 g']], tazelik: 270, renk: '#f0cc5a', yok: ['sok'] },
    { id: 'seker', ad: 'Toz şeker', r: 'kuru', k: 387, p: 0, c: 100, y: 0, paket: [[1000, 48, '1 kg'], [5000, 225, '5 kg']], tazelik: 730, renk: '#fbfaf7' },
    // Kahvaltılık / konserve
    { id: 'zeytin', ad: 'Siyah zeytin', r: 'kahvalti', k: 280, p: 1.6, c: 4, y: 28, paket: [[500, 135, '500 g'], [1000, 255, '1 kg']], tazelik: 90, renk: '#3a2e2e' },
    { id: 'salca', ad: 'Domates salçası', r: 'kahvalti', k: 82, p: 4.3, c: 19, y: 0.5, paket: [[830, 72, '830 g']], birim: { ad: 'yk', g: 15 }, tazelik: 60, renk: '#b5311f' },
    { id: 'bal', ad: 'Bal', r: 'kahvalti', k: 304, p: 0.3, c: 82, y: 0, paket: [[450, 225, '450 g']], birim: { ad: 'tk', g: 7 }, tazelik: 720, renk: '#df9f36' },
    { id: 'pekmez', ad: 'Üzüm pekmezi', r: 'kahvalti', k: 293, p: 0, c: 74, y: 0, paket: [[800, 115, '800 g']], birim: { ad: 'yk', g: 20 }, tazelik: 365, renk: '#57291d' },
    { id: 'tahin', ad: 'Tahin', r: 'kahvalti', k: 595, p: 17, c: 21, y: 54, paket: [[300, 105, '300 g']], birim: { ad: 'yk', g: 15 }, tazelik: 365, renk: '#d5bb8b', al: ['susam'] },
    { id: 'fistikezmesi', ad: 'Fıstık ezmesi', r: 'kahvalti', k: 588, p: 25, c: 20, y: 50, paket: [[340, 125, '340 g']], birim: { ad: 'yk', g: 16 }, tazelik: 180, renk: '#b07639', al: ['kuruyemis'] },
    // Yağ
    { id: 'zeytinyagi', ad: 'Zeytinyağı (sızma)', r: 'yag', k: 884, p: 0, c: 0, y: 100, paket: [[460, 165, '500 ml'], [920, 310, '1 L']], birim: { ad: 'yk', g: 12 }, tazelik: 365, renk: '#a3a03c' },
    { id: 'aycicek', ad: 'Ayçiçek yağı', r: 'yag', k: 884, p: 0, c: 0, y: 100, paket: [[920, 92, '1 L'], [4600, 430, '5 L']], birim: { ad: 'yk', g: 12 }, tazelik: 365, renk: '#e8c547' },
    // Kuruyemiş
    { id: 'ceviz', ad: 'Ceviz içi', r: 'kuruyemis', k: 654, p: 15, c: 14, y: 65, paket: [[200, 155, '200 g']], tazelik: 120, renk: '#87582f', al: ['kuruyemis'] },
    { id: 'badem', ad: 'Çiğ badem', r: 'kuruyemis', k: 579, p: 21, c: 22, y: 50, paket: [[200, 165, '200 g']], tazelik: 180, renk: '#bd8858', al: ['kuruyemis'] },
    // Baharat
    { id: 'tuz', ad: 'Tuz', r: 'baharat', k: 0, p: 0, c: 0, y: 0, paket: [[750, 22, '750 g']], birim: { ad: 'çk', g: 5 }, tazelik: 3650, renk: '#f4f4f4' },
    { id: 'karabiber', ad: 'Karabiber', r: 'baharat', k: 251, p: 10, c: 64, y: 3, paket: [[50, 38, '50 g']], birim: { ad: 'çk', g: 2 }, tazelik: 720, renk: '#3b3530' },
    { id: 'pulbiber', ad: 'Pul biber', r: 'baharat', k: 282, p: 12, c: 50, y: 14, paket: [[100, 45, '100 g']], birim: { ad: 'çk', g: 2 }, tazelik: 365, renk: '#b2341f' },
    { id: 'kimyon', ad: 'Kimyon', r: 'baharat', k: 375, p: 18, c: 44, y: 22, paket: [[50, 35, '50 g']], birim: { ad: 'çk', g: 2 }, tazelik: 720, renk: '#9b7442' },
    { id: 'nane', ad: 'Kuru nane', r: 'baharat', k: 285, p: 20, c: 52, y: 6, paket: [[50, 32, '50 g']], birim: { ad: 'çk', g: 1 }, tazelik: 365, renk: '#5f7d45' },
    { id: 'kekik', ad: 'Kekik', r: 'baharat', k: 276, p: 9, c: 64, y: 7, paket: [[50, 30, '50 g']], birim: { ad: 'çk', g: 1 }, tazelik: 365, renk: '#6b7a48' },
    { id: 'tarcin', ad: 'Tarçın', r: 'baharat', k: 247, p: 4, c: 81, y: 1.2, paket: [[50, 38, '50 g']], birim: { ad: 'çk', g: 2 }, tazelik: 720, renk: '#9a5b32' },
    // Donuk
    { id: 'bezelye', ad: 'Bezelye (dondurulmuş)', r: 'donuk', k: 81, p: 5.4, c: 14, y: 0.4, paket: [[450, 58, '450 g']], tazelik: 180, renk: '#79ad46' },
    // İçecek
    { id: 'cay', ad: 'Çay (siyah, dökme)', r: 'icecek', k: 0, p: 0, c: 0, y: 0, paket: [[500, 155, '500 g'], [1000, 290, '1 kg']], tazelik: 720, renk: '#7a3b1e' },
    { id: 'su', ad: 'İçme suyu', r: 'icecek', k: 0, p: 0, c: 0, y: 0, paket: [[5000, 32, '5 L pet'], [19000, 125, '19 L damacana']], birim: { ad: 'L', g: 1000 }, tazelik: 365, renk: '#9fd3ea' }
  ];

  /* Tarifler — 1 porsiyon (yetişkin, ~orta kalori) taban gramajı.
   * s: uygun öğünler  K kahvaltı · O öğle · A akşam ana · Y akşam yanı/çorba · S ara öğün
   * m: malzemeler [id, gram]   d: dakika   e: etiketler   a: adımlar
   * Motor porsiyonu kişinin hedefine göre 0,6–1,9 kat ölçekler.
   */
  const R = [
    // Kahvaltı
    { id: 'menemen', ad: 'Menemen', s: ['K'], d: 15, e: ['vejetaryen', 'ekonomik'],
      m: [['yumurta', 110], ['domates', 150], ['sivribiber', 40], ['sogan', 25], ['zeytinyagi', 7], ['tamekmek', 50], ['tuz', 1], ['pulbiber', 0.3]],
      a: ['Soğanı ve biberi ince doğrayıp zeytinyağında 3–4 dakika kavur.', 'Kabuğunu soyduğun domatesi küp doğra, suyunu çekene kadar pişir.', 'Yumurtaları kır, tuz ve pul biberle hafifçe karıştır; yumurta tam katılaşmadan ocaktan al.', 'Tam buğday ekmeğiyle servis et.'] },
    { id: 'kahvaltitabagi', ad: 'Haşlanmış yumurtalı kahvaltı tabağı', s: ['K'], d: 12, e: ['vejetaryen'],
      m: [['yumurta', 110], ['beyazpeynir', 30], ['zeytin', 15], ['domates', 100], ['salatalik', 100], ['tamekmek', 60]],
      a: ['Yumurtaları kaynar suda 8 dakika haşla, soğuk suya al.', 'Domates ve salatalığı dilimle.', 'Peynir, zeytin ve ekmekle tabağa diz.'] },
    { id: 'yulaflapasi', ad: 'Muzlu cevizli yulaf lapası', s: ['K'], d: 8, e: ['vejetaryen', 'pratik'],
      m: [['yulaf', 50], ['sut', 200], ['muz', 60], ['ceviz', 8], ['tarcin', 0.5], ['bal', 5]],
      a: ['Yulafı sütle küçük bir tencereye al, kısık ateşte 4–5 dakika karıştırarak pişir.', 'Kaseye al, dilimlenmiş muz ve kırılmış ceviz ekle.', 'Tarçın serp, balı gezdir.'] },
    { id: 'lorluomlet', ad: 'Lorlu maydanozlu omlet', s: ['K'], d: 10, e: ['vejetaryen', 'yuksekprotein'],
      m: [['yumurta', 110], ['lor', 50], ['maydanoz', 10], ['zeytinyagi', 5], ['domates', 100], ['tamekmek', 50], ['karabiber', 0.2]],
      a: ['Yumurtaları çırp, lor ve kıyılmış maydanozu ekle.', 'Yağı tavada ısıt, karışımı dök, kısık ateşte kapağı kapalı 4 dakika pişir.', 'Katlayıp domates ve ekmekle servis et.'] },
    { id: 'kasartost', ad: 'Kaşarlı tam buğday tost', s: ['K'], d: 8, e: ['vejetaryen', 'pratik'],
      m: [['tamekmek', 80], ['kasar', 30], ['domates', 80], ['salatalik', 60], ['zeytin', 10]],
      a: ['Ekmek dilimlerinin arasına rendelenmiş kaşarı koy.', 'Tost makinesinde ya da kapaklı tavada iki yüzünü kızart.', 'Domates, salatalık ve zeytinle servis et.'] },
    { id: 'ispanakliyumurta', ad: 'Ispanaklı yumurta', s: ['K'], d: 15, e: ['vejetaryen', 'mevsim'],
      m: [['ispanak', 150], ['yumurta', 110], ['sogan', 25], ['zeytinyagi', 7], ['tamekmek', 50], ['yogurt', 60], ['tuz', 1]],
      a: ['Ispanağı yıka, iri doğra.', 'Soğanı yağda kavur, ıspanağı ekleyip söndür.', 'Ortasını açıp yumurtaları kır, kapağı kapalı 4–5 dakika pişir.', 'Yanında yoğurt ve ekmekle servis et.'] },
    { id: 'suzmekase', ad: 'Elmalı süzme yoğurt kasesi', s: ['K', 'S'], d: 5, e: ['vejetaryen', 'yuksekprotein', 'pratik'],
      m: [['suzme', 200], ['yulaf', 30], ['elma', 100], ['ceviz', 10], ['bal', 8]],
      a: ['Süzme yoğurdu kaseye al.', 'Küp doğranmış elmayı, yulafı ve cevizi üstüne ekle.', 'Balı gezdir.'] },
    { id: 'patatesliyumurta', ad: 'Patatesli yumurta', s: ['K'], d: 18, e: ['vejetaryen', 'ekonomik'],
      m: [['patates', 150], ['yumurta', 110], ['zeytinyagi', 8], ['maydanoz', 5], ['domates', 80], ['ekmek', 40], ['tuz', 1]],
      a: ['Patatesi küçük küp doğra, yağda kapağı kapalı yumuşayana kadar pişir.', 'Yumurtaları üstüne kır, tuzla.', 'Maydanoz serpip domates ve ekmekle servis et.'] },
    { id: 'fistikezmelikahvalti', ad: 'Fıstık ezmeli ekmek, muz ve süt', s: ['K'], d: 4, e: ['vejetaryen', 'pratik', 'sporcu'],
      m: [['tamekmek', 60], ['fistikezmesi', 20], ['muz', 100], ['sut', 200]],
      a: ['Ekmeği kızart, fıstık ezmesini sür.', 'Muzu dilimleyip üstüne diz.', 'Bir bardak sütle servis et.'] },
    { id: 'tahinpekmez', ad: 'Tahin pekmezli köy kahvaltısı', s: ['K'], d: 5, e: ['vejetaryen', 'ekonomik'],
      m: [['ekmek', 70], ['tahin', 15], ['pekmez', 15], ['beyazpeynir', 30], ['salatalik', 100], ['domates', 60]],
      a: ['Tahin ve pekmezi küçük bir kasede karıştır.', 'Peynir, salatalık ve domatesi tabağa diz.', 'Ekmekle servis et.'] },
    { id: 'cilbir', ad: 'Çılbır', s: ['K'], d: 12, e: ['vejetaryen'],
      m: [['yumurta', 110], ['yogurt', 120], ['sarimsak', 2], ['tereyagi', 5], ['pulbiber', 0.3], ['tamekmek', 50]],
      a: ['Yoğurdu ezilmiş sarımsakla karıştırıp tabağa yay.', 'Kaynayan, sirkeli suda yumurtaları 3 dakika poşe et.', 'Yoğurdun üstüne al, pul biberle kızdırılmış tereyağını gezdir.'] },
    { id: 'kefirliyulaf', ad: 'Kefirli gece yulafı', s: ['K'], d: 5, e: ['vejetaryen', 'pratik'],
      m: [['yulaf', 50], ['kefir', 200], ['elma', 80], ['ceviz', 8], ['tarcin', 0.5]],
      a: ['Yulafı kefirle bir kavanozda karıştır.', 'Rendelenmiş elma ve tarçını ekle, buzdolabında bir gece beklet.', 'Sabah cevizle servis et.'] },

    // Çorbalar (akşam yanı)
    { id: 'mercimekcorbasi', ad: 'Mercimek çorbası', s: ['Y'], d: 30, e: ['vegan', 'ekonomik', 'tencere'],
      m: [['kmercimek', 45], ['sogan', 25], ['havuc', 25], ['patates', 25], ['zeytinyagi', 5], ['salca', 5], ['tuz', 1], ['kimyon', 0.3], ['limon', 10]],
      a: ['Soğanı yağda kavur, salçayı ekle.', 'Yıkanmış mercimek, havuç ve patatesi ekle, üzerini 3 parmak geçecek kadar su koy.', '25 dakika pişir, blenderdan geçir.', 'Kimyon ve limonla servis et.'] },
    { id: 'ezogelin', ad: 'Ezogelin çorbası', s: ['Y'], d: 35, e: ['vegan', 'ekonomik', 'tencere'],
      m: [['kmercimek', 35], ['bulgur', 12], ['pirinc', 8], ['sogan', 25], ['salca', 10], ['zeytinyagi', 5], ['nane', 0.5], ['pulbiber', 0.3], ['tuz', 1]],
      a: ['Soğanı yağda kavur, salçayı ekle.', 'Mercimek, bulgur ve pirinci ekleyip su koy.', '30 dakika kısık ateşte pişir.', 'Nane ve pul biberle tatlandır.'] },
    { id: 'tavukcorbasi', ad: 'Tavuk şehriye çorbası', s: ['Y'], d: 30, e: ['tencere'],
      m: [['tavukgogus', 50], ['sehriye', 20], ['havuc', 30], ['limon', 10], ['zeytinyagi', 3], ['tuz', 1], ['karabiber', 0.2]],
      a: ['Tavuğu suda 20 dakika haşla, didikle; suyunu sakla.', 'Rendelenmiş havucu yağda çevir, tavuk suyunu ekle.', 'Şehriye ve tavuğu ekleyip 8 dakika pişir.', 'Limonla servis et.'] },
    { id: 'yaylacorbasi', ad: 'Yayla çorbası', s: ['Y'], d: 25, e: ['vejetaryen', 'ekonomik'],
      m: [['yogurt', 120], ['pirinc', 18], ['un', 5], ['yumurta', 15], ['tereyagi', 4], ['nane', 0.5], ['tuz', 1]],
      a: ['Pirinci suda yumuşayana kadar haşla.', 'Yoğurt, un ve yumurtayı çırp; çorbadan biraz alıp ılıştır, tencereye ekle.', 'Sürekli karıştırarak kaynat.', 'Tereyağında naneyi kızdırıp üstüne gezdir.'] },
    { id: 'domatescorbasi', ad: 'Kaşarlı domates çorbası', s: ['Y'], d: 25, e: ['vejetaryen'],
      m: [['domates', 180], ['salca', 8], ['un', 8], ['sut', 60], ['zeytinyagi', 5], ['kasar', 10], ['tuz', 1]],
      a: ['Unu yağda kokusu çıkana kadar kavur, salçayı ekle.', 'Rendelenmiş domatesi ve 1 bardak suyu ekle, 15 dakika pişir.', 'Sütü ekleyip blenderdan geçir.', 'Rendelenmiş kaşarla servis et.'] },
    { id: 'sebzecorbasi', ad: 'Sebze çorbası', s: ['Y'], d: 30, e: ['vegan', 'ekonomik'],
      m: [['patates', 50], ['havuc', 40], ['kabak', 60], ['sogan', 25], ['zeytinyagi', 5], ['maydanoz', 5], ['tuz', 1]],
      a: ['Tüm sebzeleri küçük küp doğra.', 'Soğanı yağda çevir, sebzeleri ekle.', 'Üzerini geçecek kadar su koyup 20 dakika pişir.', 'İstersen blenderdan geçir, maydanozla servis et.'] },

    // Ana yemekler
    { id: 'tavuksote', ad: 'Tavuk sote', s: ['O', 'A'], d: 25, e: ['yuksekprotein', 'sporcu'],
      m: [['tavukgogus', 150], ['kapya', 50], ['sivribiber', 30], ['domates', 80], ['sogan', 40], ['zeytinyagi', 8], ['kekik', 0.3], ['karabiber', 0.2], ['tuz', 1]],
      a: ['Tavuğu kuşbaşı doğra, yüksek ateşte suyunu salıp çekene kadar sotele.', 'Soğan ve biberleri ekleyip 5 dakika çevir.', 'Domatesi ekle, 8 dakika pişir.', 'Kekik ve karabiberle tatlandır.'] },
    { id: 'firintavuk', ad: 'Fırında tavuk but ve patates', s: ['O', 'A'], d: 50, e: ['yuksekprotein', 'tencere'],
      m: [['tavukbut', 170], ['patates', 200], ['sogan', 40], ['zeytinyagi', 8], ['kekik', 0.3], ['pulbiber', 0.3], ['tuz', 1]],
      a: ['Patatesleri elma dilim doğra, soğanı halka halka kes.', 'Tavuk, patates ve soğanı yağ ve baharatlarla harmanla.', '200°C fırında 40–45 dakika pişir.'] },
    { id: 'izgaratavuk', ad: 'Yoğurtlu ızgara tavuk', s: ['O', 'A'], d: 25, e: ['yuksekprotein', 'sporcu'],
      m: [['tavukgogus', 160], ['zeytinyagi', 5], ['yogurt', 30], ['kekik', 0.3], ['limon', 10], ['tuz', 1]],
      a: ['Tavuğu yoğurt, limon, kekik ve yağla en az 30 dakika marine et.', 'Döküm tavada ya da ızgarada iki yüzünü 6–7 dakika pişir.', 'Dinlendirip dilimle.'] },
    { id: 'nohutyemegi', ad: 'Nohut yemeği', s: ['O', 'A'], d: 40, e: ['vegan', 'ekonomik', 'tencere'],
      m: [['nohut', 65], ['sogan', 30], ['salca', 10], ['domates', 40], ['zeytinyagi', 8], ['kimyon', 0.2], ['tuz', 1]],
      a: ['Nohutu bir gece önceden ıslat, düdüklüde 15 dakika haşla.', 'Soğanı yağda kavur, salça ve domatesi ekle.', 'Nohutu ve haşlama suyunu ekleyip 20 dakika pişir.'] },
    { id: 'etlinohut', ad: 'Etli nohut', s: ['O', 'A'], d: 60, e: ['tencere'],
      m: [['nohut', 55], ['kusbasi', 50], ['sogan', 30], ['salca', 10], ['zeytinyagi', 5], ['tuz', 1]],
      a: ['Nohutu bir gece ıslat ve haşla.', 'Eti suyunu salıp çekene kadar kavur, soğanı ekle.', 'Salça, nohut ve su ekleyip kısık ateşte 40 dakika pişir.'] },
    { id: 'kurufasulye', ad: 'Kuru fasulye', s: ['O', 'A'], d: 60, e: ['vegan', 'ekonomik', 'tencere'],
      m: [['kfasulye', 70], ['sogan', 30], ['salca', 10], ['zeytinyagi', 8], ['pulbiber', 0.3], ['tuz', 1]],
      a: ['Fasulyeyi bir gece önceden ıslat, suyunu dök.', 'Soğanı yağda kavur, salçayı ekle.', 'Fasulye ve sıcak suyu ekle; düdüklüde 25, normal tencerede 60 dakika pişir.'] },
    { id: 'yesilmercimek', ad: 'Bulgurlu yeşil mercimek', s: ['O', 'A'], d: 40, e: ['vegan', 'ekonomik', 'tencere'],
      m: [['ymercimek', 65], ['bulgur', 15], ['sogan', 30], ['salca', 10], ['zeytinyagi', 8], ['havuc', 20], ['tuz', 1]],
      a: ['Mercimeği yıka, 15 dakika haşla.', 'Soğan ve havucu yağda çevir, salçayı ekle.', 'Mercimek, bulgur ve sıcak su ekleyip 20 dakika pişir.'] },
    { id: 'kiymaliispanak', ad: 'Kıymalı ıspanak', s: ['O', 'A'], d: 30, e: ['mevsim', 'tencere'],
      m: [['ispanak', 250], ['kiyma', 50], ['pirinc', 15], ['sogan', 30], ['zeytinyagi', 5], ['salca', 5], ['tuz', 1]],
      a: ['Kıymayı soğanla kavur, salçayı ekle.', 'Doğranmış ıspanağı ve pirinci ekle.', 'Yarım bardak su koyup kapağı kapalı 15 dakika pişir.'] },
    { id: 'kiymalipatates', ad: 'Kıymalı patates', s: ['O', 'A'], d: 35, e: ['ekonomik', 'tencere'],
      m: [['patates', 200], ['kiyma', 60], ['sogan', 30], ['salca', 10], ['zeytinyagi', 5], ['sivribiber', 20], ['tuz', 1]],
      a: ['Kıymayı soğanla kavur.', 'Salça ve biberi ekle.', 'Küp doğranmış patatesi ve sıcak suyu ekleyip patatesler yumuşayana kadar pişir.'] },
    { id: 'firinkofte', ad: 'Fırında sebzeli köfte', s: ['O', 'A'], d: 50, e: ['yuksekprotein'],
      m: [['kiyma', 120], ['sogan', 20], ['ekmek', 15], ['yumurta', 10], ['patates', 120], ['kapya', 40], ['domates', 60], ['zeytinyagi', 5], ['kimyon', 0.3], ['karabiber', 0.2], ['tuz', 1]],
      a: ['Kıyma, rendelenmiş soğan, bayat ekmek içi, yumurta ve baharatı yoğur.', 'Köfteleri şekillendir, patates, biber ve domatesle tepsiye diz.', 'Yarım bardak salçalı su gezdirip 200°C fırında 35 dakika pişir.'] },
    { id: 'zeytinyaglipirasa', ad: 'Zeytinyağlı pırasa', s: ['O', 'A'], d: 40, e: ['vejetaryen', 'mevsim', 'ekonomik'],
      m: [['pirasa', 250], ['havuc', 40], ['pirinc', 15], ['zeytinyagi', 12], ['limon', 10], ['seker', 2], ['yogurt', 100], ['tuz', 1]],
      a: ['Pırasayı 2 cm doğra, havucu halka kes.', 'Yağda çevir, pirinci ve 1 bardak sıcak suyu ekle.', 'Kısık ateşte 30 dakika pişir, limon ve şekerle dengele.', 'Ilık ya da soğuk, yoğurtla servis et.'] },
    { id: 'kiymalikarnabahar', ad: 'Kıymalı karnabahar', s: ['O', 'A'], d: 35, e: ['mevsim', 'tencere'],
      m: [['karnabahar', 250], ['kiyma', 50], ['sogan', 30], ['salca', 8], ['zeytinyagi', 5], ['tuz', 1]],
      a: ['Karnabaharı çiçeklerine ayır.', 'Kıymayı soğanla kavur, salçayı ekle.', 'Karnabaharı ve 1 bardak suyu ekleyip 20 dakika pişir.'] },
    { id: 'firinhamsi', ad: 'Fırında hamsi', s: ['A'], d: 30, e: ['yuksekprotein', 'mevsim', 'balik'],
      m: [['hamsi', 200], ['misirunu', 15], ['zeytinyagi', 8], ['limon', 15], ['marul', 60], ['sogan', 20], ['tuz', 1]],
      a: ['Hamsileri temizle, yıka, süzdür.', 'Mısır ununa bulayıp yağlı kâğıt serili tepsiye diz, üstüne yağ gezdir.', '220°C fırında 15 dakika pişir.', 'Limon, marul ve soğanla servis et.'] },
    { id: 'tonsalata', ad: 'Ton balıklı salata', s: ['O'], d: 10, e: ['yuksekprotein', 'pratik', 'balik'],
      m: [['ton', 75], ['marul', 100], ['domates', 100], ['salatalik', 100], ['zeytinyagi', 8], ['limon', 10], ['tamekmek', 50]],
      a: ['Marulu, domatesi ve salatalığı doğra.', 'Süzülmüş ton balığını ekle.', 'Zeytinyağı ve limonla sos yapıp karıştır, ekmekle servis et.'] },
    { id: 'mercimekkoftesi', ad: 'Mercimek köftesi', s: ['O', 'A'], d: 40, e: ['vegan', 'ekonomik'],
      m: [['kmercimek', 45], ['bulgur', 40], ['sogan', 30], ['salca', 10], ['zeytinyagi', 8], ['maydanoz', 15], ['marul', 60], ['limon', 10], ['kimyon', 0.3], ['pulbiber', 0.3], ['tuz', 1]],
      a: ['Mercimeği 2 katı suyla dağılana kadar pişir, ocaktan alıp bulguru ekle, kapağı kapalı demlendir.', 'Soğanı yağda salçayla kavur, karışıma ekle.', 'Baharat ve maydanozla yoğurup şekil ver.', 'Marul yaprağı ve limonla servis et.'] },
    { id: 'tonmakarna', ad: 'Ton balıklı domatesli makarna', s: ['O', 'A'], d: 20, e: ['yuksekprotein', 'pratik', 'balik'],
      m: [['makarna', 80], ['ton', 75], ['domates', 100], ['sarimsak', 3], ['zeytinyagi', 8], ['tuz', 1]],
      a: ['Makarnayı tuzlu suda haşla.', 'Sarımsağı yağda çevir, rendelenmiş domatesi ekleyip 8 dakika pişir.', 'Ton balığını ve makarnayı sosa ekleyip karıştır.'] },
    { id: 'yogurtlumakarna', ad: 'Yoğurtlu makarna', s: ['O', 'A'], d: 15, e: ['vejetaryen', 'ekonomik', 'pratik'],
      m: [['makarna', 90], ['yogurt', 120], ['sarimsak', 3], ['tereyagi', 6], ['pulbiber', 0.3], ['nane', 0.3], ['tuz', 1]],
      a: ['Makarnayı haşla, süz.', 'Yoğurdu sarımsakla çırp.', 'Makarnanın üstüne yoğurt, onun üstüne pul biber ve naneyle kızdırılmış tereyağı gezdir.'] },
    { id: 'mantarlitavuk', ad: 'Mantarlı tavuk', s: ['O', 'A'], d: 25, e: ['yuksekprotein', 'sporcu'],
      m: [['tavukgogus', 150], ['mantar', 100], ['sut', 50], ['sogan', 30], ['zeytinyagi', 8], ['un', 5], ['tuz', 1], ['karabiber', 0.2]],
      a: ['Tavuğu şerit doğrayıp sotele.', 'Soğan ve mantarı ekleyip suyunu çekene kadar pişir.', 'Unu serpip çevir, sütü ekle, koyulaşana kadar karıştır.'] },
    { id: 'mucver', ad: 'Fırında kabak mücver', s: ['O', 'A'], d: 40, e: ['vejetaryen'],
      m: [['kabak', 220], ['yumurta', 55], ['un', 25], ['lor', 40], ['dereotu', 10], ['maydanoz', 10], ['zeytinyagi', 8], ['tuz', 1]],
      a: ['Kabağı rendele, tuzlayıp 10 dakika beklet, suyunu iyice sık.', 'Yumurta, un, lor ve yeşilliklerle karıştır.', 'Yağlanmış tepsiye kaşıkla döküp 200°C fırında 25 dakika pişir.'] },
    { id: 'turlu', ad: 'Etli kış türlüsü', s: ['O', 'A'], d: 60, e: ['tencere'],
      m: [['kusbasi', 100], ['patates', 100], ['havuc', 50], ['kabak', 80], ['sogan', 30], ['salca', 10], ['zeytinyagi', 5], ['tuz', 1]],
      a: ['Eti kendi suyunu salıp çekene kadar kavur.', 'Soğan ve salçayı ekle.', 'Doğranmış sebzeleri ve sıcak suyu ekleyip kısık ateşte 40 dakika pişir.'] },
    { id: 'tavukbrokoli', ad: 'Haşlanmış tavuk ve buharda brokoli', s: ['O', 'A'], d: 25, e: ['yuksekprotein', 'sporcu', 'mevsim'],
      m: [['tavukgogus', 150], ['brokoli', 150], ['havuc', 80], ['zeytinyagi', 8], ['limon', 10], ['tuz', 1]],
      a: ['Tavuğu tuzlu suda 20 dakika haşla, dilimle.', 'Brokoli ve havucu buharda 6–7 dakika pişir.', 'Zeytinyağı ve limonla sosla.'] },
    { id: 'kapuska', ad: 'Kapuska', s: ['O', 'A'], d: 40, e: ['ekonomik', 'mevsim', 'tencere'],
      m: [['lahana', 280], ['kiyma', 40], ['pirinc', 15], ['sogan', 30], ['salca', 10], ['zeytinyagi', 5], ['pulbiber', 0.3], ['tuz', 1]],
      a: ['Lahanayı ince doğra.', 'Kıymayı soğanla kavur, salçayı ekle.', 'Lahana ve pirinci ekleyip 1 bardak su koy, 30 dakika pişir.'] },
    { id: 'tavukdurum', ad: 'Ev usulü tavuk dürüm', s: ['O'], d: 20, e: ['yuksekprotein', 'sporcu', 'pratik'],
      m: [['lavas', 60], ['tavukgogus', 120], ['domates', 60], ['marul', 40], ['yogurt', 40], ['sogan', 15], ['kekik', 0.3], ['tuz', 1]],
      a: ['Tavuğu ince şerit doğrayıp kekikle sotele.', 'Lavaşa yoğurt sür, tavuk ve sebzeleri diz.', 'Sıkıca sar, istersen tavada iki yüzünü bastır.'] },
    { id: 'zeytinyaglibezelye', ad: 'Zeytinyağlı bezelye', s: ['O', 'A'], d: 35, e: ['vejetaryen'],
      m: [['bezelye', 150], ['havuc', 40], ['patates', 60], ['sogan', 25], ['zeytinyagi', 10], ['dereotu', 5], ['yogurt', 100], ['tuz', 1]],
      a: ['Soğanı yağda çevir, küp havuç ve patatesi ekle.', 'Bezelye ve 1 bardak sıcak su ekleyip 25 dakika pişir.', 'Dereotuyla, yanında yoğurtla servis et.'] },
    { id: 'tavuklupilav', ad: 'Nohutlu tavuklu pilav', s: ['O', 'A'], d: 35, e: ['yuksekprotein', 'sporcu'],
      m: [['pirinc', 70], ['tavukgogus', 100], ['tereyagi', 5], ['nohut', 15], ['tuz', 1], ['karabiber', 0.2]],
      a: ['Tavuğu haşla, didikle; suyunu sakla.', 'Haşlanmış nohut ve pirinci tereyağında çevir.', 'Tavuk suyunu ekleyip suyunu çekene kadar pişir, tavukla servis et.'] },
    { id: 'firinkarnabahar', ad: 'Fırın karnabahar, nohut ve yoğurt', s: ['O', 'A'], d: 35, e: ['vejetaryen', 'mevsim'],
      m: [['karnabahar', 300], ['nohut', 30], ['zeytinyagi', 10], ['yogurt', 120], ['sarimsak', 3], ['kimyon', 0.3], ['tuz', 1]],
      a: ['Karnabaharı ve haşlanmış nohutu yağ ve kimyonla harmanla.', '220°C fırında 25 dakika kızart.', 'Sarımsaklı yoğurtla servis et.'] },
    { id: 'tavukguvec', ad: 'Kış sebzeli tavuk güveç', s: ['O', 'A'], d: 55, e: ['yuksekprotein', 'mevsim', 'tencere'],
      m: [['tavukbut', 150], ['havuc', 50], ['patates', 100], ['pirasa', 80], ['salca', 8], ['zeytinyagi', 5], ['tuz', 1]],
      a: ['Tavuğu ve sebzeleri iri doğra.', 'Salçayı 1 bardak suyla aç, hepsini güveçte karıştır.', 'Üstü kapalı 200°C fırında 45 dakika pişir.'] },

    // Yanlar
    { id: 'bulgurpilavi', ad: 'Bulgur pilavı', s: ['Y'], d: 25, e: ['vegan', 'ekonomik'],
      m: [['bulgur', 60], ['salca', 5], ['sogan', 15], ['zeytinyagi', 5], ['sivribiber', 15], ['tuz', 1]],
      a: ['Soğan ve biberi yağda çevir, salçayı ekle.', 'Bulguru ekleyip kavur, 1,5 katı sıcak su koy.', 'Suyunu çekince 10 dakika demlendir.'] },
    { id: 'pirincpilavi', ad: 'Pirinç pilavı', s: ['Y'], d: 25, e: ['vejetaryen'],
      m: [['pirinc', 60], ['tereyagi', 5], ['zeytinyagi', 3], ['tuz', 1]],
      a: ['Pirinci ılık tuzlu suda 20 dakika beklet, süz.', 'Yağda şeffaflaşana kadar kavur.', '1,5 katı sıcak su ekleyip kısık ateşte pişir, demlendir.'] },
    { id: 'cobansalata', ad: 'Çoban salata', s: ['Y'], d: 10, e: ['vegan', 'pratik'],
      m: [['domates', 150], ['salatalik', 100], ['sivribiber', 25], ['sogan', 20], ['maydanoz', 10], ['zeytinyagi', 8], ['limon', 10], ['tuz', 0.5]],
      a: ['Sebzeleri küçük küp doğra.', 'Zeytinyağı, limon ve tuzla karıştır.'] },
    { id: 'cacik', ad: 'Cacık', s: ['Y'], d: 5, e: ['vejetaryen', 'pratik'],
      m: [['yogurt', 150], ['salatalik', 80], ['sarimsak', 2], ['nane', 0.3], ['tuz', 0.5]],
      a: ['Salatalığı rendele ya da küçük doğra.', 'Yoğurt, ezilmiş sarımsak ve biraz suyla karıştır.', 'Nane serp.'] },
    { id: 'mevsimsalata', ad: 'Narlı mevsim salata', s: ['Y'], d: 10, e: ['vegan', 'mevsim'],
      m: [['marul', 100], ['havuc', 50], ['nar', 30], ['zeytinyagi', 8], ['limon', 10], ['tuz', 0.5]],
      a: ['Marulu ince kıy, havucu rendele.', 'Nar tanelerini ekle.', 'Zeytinyağı ve limonla sosla.'] },
    { id: 'piyaz', ad: 'Piyaz', s: ['Y'], d: 10, e: ['vejetaryen', 'ekonomik'],
      m: [['kfasulye', 40], ['sogan', 30], ['domates', 60], ['maydanoz', 10], ['zeytinyagi', 8], ['limon', 10], ['yumurta', 25], ['tuz', 0.5]],
      a: ['Haşlanmış fasulyeyi kaseye al.', 'Piyazlık doğranmış soğan, domates ve maydanozu ekle.', 'Yağ ve limonla sosla, haşlanmış yumurta dilimleriyle süsle.'] },
    { id: 'havuctarator', ad: 'Havuç tarator', s: ['Y'], d: 15, e: ['vejetaryen'],
      m: [['havuc', 150], ['yogurt', 100], ['sarimsak', 2], ['zeytinyagi', 5], ['ceviz', 5], ['tuz', 0.5]],
      a: ['Havucu rendeleyip yağda 5 dakika çevir, soğut.', 'Sarımsaklı yoğurtla karıştır.', 'Kırılmış cevizle servis et.'] },
    { id: 'kaseyogurt', ad: 'Bir kase yoğurt', s: ['Y'], d: 1, e: ['vejetaryen', 'pratik', 'ekonomik'],
      m: [['yogurt', 150]],
      a: ['Kaseye al, istersen nane serp.'] },

    // Ara öğünler
    { id: 'elmaceviz', ad: 'Elma ve ceviz', s: ['S'], d: 1, e: ['vegan', 'pratik'],
      m: [['elma', 150], ['ceviz', 15]], a: ['Elmayı dilimle, cevizle birlikte ye.'] },
    { id: 'yogurtmuz', ad: 'Muzlu yoğurt', s: ['S'], d: 2, e: ['vejetaryen', 'pratik'],
      m: [['yogurt', 150], ['muz', 100]], a: ['Muzu dilimleyip yoğurda ekle.'] },
    { id: 'kefirmandalina', ad: 'Kefir ve mandalina', s: ['S'], d: 1, e: ['vejetaryen', 'pratik', 'mevsim'],
      m: [['kefir', 250], ['mandalina', 150]], a: ['Bir bardak kefir ve iki mandalina.'] },
    { id: 'yumurtasalatalik', ad: 'Haşlanmış yumurta ve salatalık', s: ['S'], d: 10, e: ['vejetaryen', 'yuksekprotein'],
      m: [['yumurta', 110], ['salatalik', 150], ['tuz', 0.3]], a: ['Yumurtaları 8 dakika haşla.', 'Salatalıkla birlikte, tuz ve karabiberle ye.'] },
    { id: 'suzmebal', ad: 'Ballı cevizli süzme yoğurt', s: ['S'], d: 2, e: ['vejetaryen', 'yuksekprotein', 'sporcu'],
      m: [['suzme', 150], ['bal', 10], ['ceviz', 10]], a: ['Süzme yoğurdun üstüne bal ve ceviz ekle.'] },
    { id: 'fistikelma', ad: 'Fıstık ezmeli elma', s: ['S'], d: 2, e: ['vegan', 'pratik'],
      m: [['elma', 150], ['fistikezmesi', 15]], a: ['Elmayı dilimle, fıstık ezmesine batırarak ye.'] },
    { id: 'portakalbadem', ad: 'Portakal ve badem', s: ['S'], d: 1, e: ['vegan', 'pratik', 'mevsim'],
      m: [['portakal', 200], ['badem', 15]], a: ['Bir portakal ve bir avuç badem.'] },
    { id: 'smoothie', ad: 'Muzlu yulaflı smoothie', s: ['S'], d: 4, e: ['vejetaryen', 'sporcu'],
      m: [['sut', 250], ['yulaf', 30], ['muz', 100]], a: ['Hepsini blenderdan geçir.'] },
    { id: 'minisandvic', ad: 'Peynirli mini sandviç', s: ['S'], d: 3, e: ['vejetaryen', 'ekonomik'],
      m: [['tamekmek', 40], ['beyazpeynir', 30], ['salatalik', 50]], a: ['Bir dilim ekmeğe peynir ve salatalık koy.'] },
    { id: 'lorarmut', ad: 'Ballı lor ve armut', s: ['S'], d: 3, e: ['vejetaryen', 'yuksekprotein'],
      m: [['lor', 100], ['armut', 120], ['bal', 5]], a: ['Loru kaseye al, armut dilimleri ve balla servis et.'] }
  ];

  /* Bu haftanın örnek kampanyaları (aktüel katalog akışı burada olacak) */
  const CAMPAIGNS = {
    gecerlilik: '27 Kasım – 3 Aralık 2026',
    liste: [
      { market: 'a101', ing: 'tavukbut', indirim: 0.18 },
      { market: 'bim', ing: 'yogurt', indirim: 0.12 },
      { market: 'sok', ing: 'mandalina', indirim: 0.2 },
      { market: 'migros', ing: 'hamsi', indirim: 0.25 },
      { market: 'carrefour', ing: 'zeytinyagi', indirim: 0.22 },
      { market: 'tarim', ing: 'kmercimek', indirim: 0.15 },
      { market: 'hakmar', ing: 'yumurta', indirim: 0.12 },
      { market: 'bim', ing: 'tavukgogus', indirim: 0.1 },
      { market: 'a101', ing: 'kasar', indirim: 0.15 }
    ]
  };

  const TAGS = {
    vegan: 'Vegan', vejetaryen: 'Vejetaryen', ekonomik: 'Ekonomik', yuksekprotein: 'Yüksek protein',
    sporcu: 'Sporcu', pratik: 'Pratik', tencere: 'Tencere yemeği', mevsim: 'Mevsiminde', balik: 'Balık'
  };

  const data = { AISLES, MARKETS, INGREDIENTS: I, RECIPES: R, CAMPAIGNS, TAGS, VERSION: '2026-11-27' };
  if (typeof module !== 'undefined' && module.exports) module.exports = data;
  else root.FS_DATA = data;
})(typeof self !== 'undefined' ? self : this);
