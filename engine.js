/* FitSepet motoru v1
 * - Hedef hesabı (Mifflin-St Jeor + aktivite, güvenlik tabanları)
 * - Bütçe kısıtlı haftalık menü (benzetimli tavlama / simulated annealing)
 * - Gram → paket çevirimi, kiler düşümü, market bazlı maliyet, 1-2 market stratejisi
 * - Alışveriş listesi, israf tahmini, alternatif öneri, "evdekilerle ne pişer"
 * Tarayıcıda ve Node'da çalışır. Bağımlılığı yok.
 */
(function (root) {
  'use strict';
  const D = (typeof module !== 'undefined' && module.exports) ? require('./data.js') : root.FS_DATA;

  // ---------- indeksler ----------
  const ING = {}; D.INGREDIENTS.forEach((x, i) => { x._i = i; ING[x.id] = x; });
  const REC = {}; D.RECIPES.forEach((r) => { REC[r.id] = r; });
  const MK = {}; D.MARKETS.forEach((m) => { MK[m.id] = m; });
  const NI = D.INGREDIENTS.length;
  const DAY_NAMES = ['Pazar', 'Pazartesi', 'Salı', 'Çarşamba', 'Perşembe', 'Cuma', 'Cumartesi'];
  const DAY_SHORT = ['Paz', 'Pzt', 'Sal', 'Çar', 'Per', 'Cum', 'Cmt'];
  const MONTHS = ['Ocak', 'Şubat', 'Mart', 'Nisan', 'Mayıs', 'Haziran', 'Temmuz', 'Ağustos', 'Eylül', 'Ekim', 'Kasım', 'Aralık'];
  const SLOT_NAMES = { K: 'Kahvaltı', O: 'Öğle', A: 'Akşam', Y: 'Akşam yanı', S: 'Ara öğün', S2: 'İkinci ara öğün' };
  // Zeytinyağının şart olduğu tarifler (salata, zeytinyağlı). Diğerlerinde bütçe modunda ayçiçek yağı kullanılabilir.
  const OLIVE_ESSENTIAL = new Set(['cobansalata', 'mevsimsalata', 'piyaz', 'tonsalata', 'zeytinyaglipirasa', 'zeytinyaglibezelye', 'havuctarator', 'tavukbrokoli',
    'kinoaton', 'zeytinyaglikereviz', 'kisir', 'gavurdagi', 'rokasalata', 'patlicansalata', 'avokadoyumurta', 'labnelikahvalti']);

  // ---------- yardımcılar ----------
  function hash(str) { let h = 2166136261; for (let i = 0; i < str.length; i++) { h ^= str.charCodeAt(i); h = Math.imul(h, 16777619); } return ((h >>> 0) % 100000) / 100000; }
  function rng(seed) { let s = (seed >>> 0) || 1; return () => { s = (s * 16807) % 2147483647; return (s - 1) / 2147483646; }; }
  const clamp = (x, a, b) => Math.max(a, Math.min(b, x));
  function retail(x) { // perakende fiyat görünümü: 44,95 / 12,50
    if (x >= 20) return Math.max(0, Math.round(x) - 0.05);
    return Math.round(x * 2) / 2;
  }
  function tl(x, dec) { const d = dec == null ? 2 : dec; return '₺' + Number(x).toLocaleString('tr-TR', { minimumFractionDigits: d, maximumFractionDigits: d }); }
  function tl0(x) { return '₺' + Math.round(x).toLocaleString('tr-TR'); }
  function addDays(date, n) { const d = new Date(date.getTime()); d.setDate(d.getDate() + n); return d; }
  function dayLabel(date) { return DAY_SHORT[date.getDay()] + ' ' + date.getDate(); }
  function dateLong(date) { return date.getDate() + ' ' + MONTHS[date.getMonth()] + ' ' + DAY_NAMES[date.getDay()]; }

  // Miktarı insan diliyle: 110 g yumurta → "2 adet", 7 g zeytinyağı → "7 g (~½ yk)"
  function qty(ingId, g, opts) {
    const ing = ING[ingId]; const o = opts || {};
    if (!ing) return Math.round(g) + ' g';
    const b = ing.birim;
    if (b && (b.ad === 'adet' || b.ad === 'demet' || b.ad === 'diş' || b.ad === 'yaprak')) {
      const n = g / b.g; const r = n < 1 ? Math.round(n * 4) / 4 : Math.round(n * 2) / 2;
      const s = frac(r) + ' ' + b.ad;
      return o.short ? s : s + ' (' + gram(g) + ')';
    }
    if (b && b.ad === 'ml') return gram(g, 'ml');
    if (b && b.ad === 'L') return (Math.round(g / 100) / 10).toLocaleString('tr-TR') + ' L';
    if (b && (b.ad === 'yk' || b.ad === 'tk' || b.ad === 'çk')) {
      const n = g / b.g; if (n < 0.2) return 'bir tutam';
      const s = frac(Math.round(n * 2) / 2 || 0.5) + ' ' + ({ yk: 'yemek kaşığı', tk: 'tatlı kaşığı', 'çk': 'çay kaşığı' })[b.ad];
      return o.short ? s : gram(g) + ' (' + s + ')';
    }
    return gram(g);
  }
  function gram(g, unit) {
    const u = unit || 'g';
    if (g >= 1000) return (Math.round(g / 50) * 50 / 1000).toLocaleString('tr-TR', { maximumFractionDigits: 2 }) + (u === 'ml' ? ' L' : ' kg');
    if (g >= 100) return Math.round(g / 5) * 5 + ' ' + u;
    if (g >= 10) return Math.round(g) + ' ' + u;
    return (Math.round(g * 10) / 10).toLocaleString('tr-TR') + ' ' + u;
  }
  function frac(n) {
    const w = Math.floor(n); const f = n - w;
    const fs = f >= 0.74 ? '¾' : f >= 0.49 ? '½' : f >= 0.24 ? '¼' : '';
    if (f >= 0.875) return String(w + 1);
    return (w ? String(w) : '') + fs || '0';
  }

  // ---------- fiyat ----------
  function campaignFor(ingId, market) {
    const c = D.CAMPAIGNS.liste.find((x) => x.ing === ingId && x.market === market);
    return c ? c.indirim : 0;
  }
  function available(ingId, market) { const ing = ING[ingId]; return !(ing.yok && ing.yok.includes(market)); }
  // Fiyat katmanı: price overrides (fişten öğrenilen fiyatlar) {ingId:{market: TLperKg}} öncelikli
  function marketFactor(ingId, market) {
    const m = MK[market];
    const noise = 1 + (hash(ingId + '|' + market) - 0.5) * 0.16; // ±%8
    return m.kat * noise;
  }
  function packPrices(ingId, market, overrides) {
    const ing = ING[ingId];
    if (!available(ingId, market)) return null;
    const camp = 1 - campaignFor(ingId, market);
    const ov = overrides && overrides[ingId] && overrides[ingId][market];
    if (ing.dokme != null) {
      const perKg = ov ? ov : retail(ing.dokme * marketFactor(ingId, market)) * camp;
      return { loose: true, perKg: Math.round(perKg * 100) / 100, campaign: camp < 1 };
    }
    const f = marketFactor(ingId, market);
    const packs = ing.paket.map(([g, price, label]) => {
      let p = retail(price * f) * camp;
      if (ov) p = ov * g / 1000; // fişten öğrenilen kg fiyatı
      return { g, price: Math.round(p * 100) / 100, label };
    });
    return { loose: false, packs, campaign: camp < 1 };
  }
  // Gerçek fiyat katmanı: kendi fişlerin (state.fiyatlar + fiyatKaynak tarihleri) ve ortak havuz (state.havuz.fiyat).
  // Aynı ürün-market için hangisi daha yeniyse o kullanılır; eşitlikte kendi fişin. Havuz fiyatı 45 günden eskiyse kullanılmaz.
  function isoGunOnce(n, now) { const d = now ? new Date(now) : new Date(); d.setDate(d.getDate() - n); return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); }
  function ownDates(state) {
    const t = {}; for (const k of (state.fiyatKaynak || [])) { const key = k.ing + '|' + k.m; if (!t[key] || String(k.t) > t[key]) t[key] = String(k.t || ''); } return t;
  }
  // Aday fiyatlar: senin fişin, Market Fiyatı (TÜBİTAK, 14 günden yeni), ortak havuz (45 günden yeni). En yenisi kazanır;
  // aynı gün içinde öncelik: senin fişin > Market Fiyatı > ortak havuz.
  function bestPrice(state, id, m, now, od) {
    const c = [];
    const o = state.fiyatlar && state.fiyatlar[id] && state.fiyatlar[id][m];
    if (o > 0) c.push({ tip: 'fis', kg: o, son: (od || ownDates(state))[id + '|' + m] || '', s: 3 });
    const rs = state.resmi; const r = rs && rs.fiyat && rs.fiyat[id] && rs.fiyat[id][m];
    if (r && r.kg > 0 && String(rs.guncelleme) >= isoGunOnce(14, now)) c.push({ tip: 'resmi', kg: r.kg, son: String(rs.guncelleme), urun: r.urun || '', s: 2 });
    const h = state.havuz && state.havuz.fiyat && state.havuz.fiyat[id] && state.havuz.fiyat[id][m];
    if (h && h.kg > 0 && String(h.son) >= isoGunOnce(45, now)) c.push({ tip: 'havuz', kg: h.kg, son: String(h.son), fis: h.fis || 1, cihaz: h.cihaz || 1, s: 1 });
    if (!c.length) return null;
    c.sort((a, b) => (a.son < b.son ? 1 : a.son > b.son ? -1 : b.s - a.s));
    return c[0];
  }
  function priceOverrides(state, now) {
    const od = ownDates(state); const out = {};
    const srcs = [state.fiyatlar || {}, (state.resmi && state.resmi.fiyat) || {}, (state.havuz && state.havuz.fiyat) || {}];
    const ids = new Set(); srcs.forEach((x) => Object.keys(x).forEach((k) => ids.add(k)));
    for (const id of ids) {
      if (!ING[id]) continue;
      const ms = new Set(); srcs.forEach((x) => Object.keys(x[id] || {}).forEach((k) => ms.add(k)));
      for (const m of ms) { if (!MK[m]) continue; const b = bestPrice(state, id, m, now, od); if (b) { out[id] = out[id] || {}; out[id][m] = b.kg; } }
    }
    return out;
  }
  function priceSource(state, id, m, now) { return bestPrice(state, id, m, now) || { tip: 'tahmini' }; }

  // q gramı karşılayan en ucuz paket kombinasyonu
  function coverCost(pp, q) {
    if (!pp) return null;
    if (q <= 0) return { cost: 0, bought: 0, parts: [] };
    if (pp.loose) {
      const g = Math.max(100, Math.ceil(q / 50) * 50);
      return { cost: g / 1000 * pp.perKg, bought: g, parts: [{ label: 'tartılı', g, n: 1, price: g / 1000 * pp.perKg }] };
    }
    const ps = pp.packs;
    if (ps.length === 1) {
      const n = Math.ceil(q / ps[0].g - 1e-9);
      return { cost: n * ps[0].price, bought: n * ps[0].g, parts: [{ label: ps[0].label, g: ps[0].g, n, price: ps[0].price }] };
    }
    // iki paket boyu: büyük paketten k adet, kalan küçükten
    const big = ps[ps.length - 1], small = ps[0];
    let best = null;
    const kmax = Math.ceil(q / big.g - 1e-9);
    for (let k = 0; k <= kmax; k++) {
      const rest = q - k * big.g; const ns = rest > 0 ? Math.ceil(rest / small.g - 1e-9) : 0;
      const cost = k * big.price + ns * small.price;
      if (!best || cost < best.cost - 1e-6 || (Math.abs(cost - best.cost) < 1e-6 && k * big.g + ns * small.g < best.bought)) {
        const parts = []; if (ns) parts.push({ label: small.label, g: small.g, n: ns, price: small.price }); if (k) parts.push({ label: big.label, g: big.g, n: k, price: big.price });
        best = { cost, bought: k * big.g + ns * small.g, parts };
      }
    }
    return best;
  }
  // gram başı en ucuz birim fiyat (tarif maliyet tahmini için)
  function unitPrice(ingId, markets, overrides) {
    let best = Infinity;
    for (const m of markets) {
      const pp = packPrices(ingId, m, overrides); if (!pp) continue;
      const v = pp.loose ? pp.perKg / 1000 : Math.min(...pp.packs.map((p) => p.price / p.g));
      if (v < best) best = v;
    }
    if (best === Infinity) { // seçili marketlerde yok: tüm marketlere bak
      for (const m of D.MARKETS) { const pp = packPrices(ingId, m.id, overrides); if (!pp) continue; const v = pp.loose ? pp.perKg / 1000 : Math.min(...pp.packs.map((p) => p.price / p.g)); if (v < best) best = v; }
    }
    return best;
  }

  // ---------- hedefler ----------
  const ACT = [
    { v: 1.2, ad: 'Hareketsiz', ac: 'Masa başı, spor yok' },
    { v: 1.375, ad: 'Az hareketli', ac: 'Haftada 1–3 gün hafif spor' },
    { v: 1.55, ad: 'Orta', ac: 'Haftada 3–5 gün spor' },
    { v: 1.725, ad: 'Çok hareketli', ac: 'Haftada 6–7 gün ağır antrenman' },
    { v: 1.9, ad: 'Sporcu / ağır iş', ac: 'Günde iki antrenman ya da bedensel iş' }
  ];
  function bmiOf(p) { const h = p.boy / 100; return p.kilo / (h * h); }
  function targets(p) {
    const out = { uyarilar: [] };
    if (p.cocuk || p.yas < 18) {
      const kcal = p.yas <= 3 ? 1000 : p.yas <= 8 ? 1400 : p.yas <= 13 ? 1800 : (p.cinsiyet === 'e' ? 2400 : 2000);
      out.kcal = kcal; out.protein = Math.round(p.yas <= 8 ? 25 : p.yas <= 13 ? 40 : 55);
      out.su = p.yas <= 8 ? 1.4 : 1.9; out.cocuk = true; out.bmr = null; out.tdee = null; out.hedefTip = 'koru';
      out.uyarilar.push('18 yaş altı için kalori kısıtlaması yapılmaz; porsiyonlar büyüme dönemine göre yaklaşık ayarlanır.');
      return out;
    }
    const bmr = 10 * p.kilo + 6.25 * p.boy - 5 * p.yas + (p.cinsiyet === 'e' ? 5 : -161);
    const tdee = bmr * (p.aktivite || 1.375);
    const bmi = bmiOf(p);
    let goal = p.hedef || 'koru';
    if (p.gebelik) { goal = 'koru'; out.uyarilar.push('Hamilelik ve emzirme döneminde kalori açığı uygulanmaz. Planı doktorun ya da diyetisyeninle paylaş.'); }
    if (goal === 'ver' && bmi < 18.5) { goal = 'koru'; out.uyarilar.push('Vücut kitle indeksin 18,5\'in altında; kilo verme hedefi kapatıldı. Bir diyetisyenle görüşmeni öneririz.'); }
    let kcal = tdee; const floor = p.cinsiyet === 'e' ? 1500 : 1200;
    if (goal === 'ver') {
      const deficit = Math.min(tdee * (p.kronik ? 0.1 : 0.2), 600);
      kcal = Math.max(tdee - deficit, floor, bmr);
      if (tdee - deficit < floor) out.uyarilar.push('Güvenli alt sınır nedeniyle günlük hedef ' + Math.round(kcal) + ' kcal\'nin altına inmez.');
    } else if (goal === 'al') kcal = tdee + 250;
    // protein (g/kg), obezitede düzeltilmiş kilo
    const ideal = 25 * (p.boy / 100) ** 2; const wAdj = bmi > 30 ? ideal + 0.4 * (p.kilo - ideal) : p.kilo;
    const mode = p.mod || 'dengeli';
    let gpk = goal === 'ver' ? 1.4 : goal === 'al' ? 1.6 : 1.1;
    if (mode === 'sporcu') gpk = goal === 'koru' ? 1.6 : 1.8;
    if (mode === 'butce') gpk = Math.max(1.0, gpk - 0.2);
    if (p.kronik) gpk = Math.min(gpk, 1.2);
    out.bmr = Math.round(bmr); out.tdee = Math.round(tdee); out.kcal = Math.round(kcal / 10) * 10;
    out.protein = Math.round(gpk * wAdj); out.gpk = gpk; out.bmi = Math.round(bmi * 10) / 10; out.hedefTip = goal;
    out.yag = Math.round(out.kcal * 0.28 / 9); out.karb = Math.round((out.kcal - out.protein * 4 - out.yag * 9) / 4);
    out.su = Math.round(clamp(p.kilo * 0.033 + (p.aktivite >= 1.55 ? 0.4 : 0), 1.8, 3.8) * 10) / 10;
    const weekly = (tdee - kcal) * 7 / 7700; out.haftalikDegisim = Math.round(-weekly * 100) / 100;
    if (p.kronik) out.uyarilar.push('Kronik bir sağlık durumun olduğunu belirttin. Bu plan genel sağlıklı beslenme önerisidir; tıbbi beslenme tedavisi için diyetisyenine danış.');
    return out;
  }

  // ---------- tarif uygunluğu ----------
  function recipeFlags(r) {
    let meat = false, red = false, fish = false, animal = false; const al = new Set();
    for (const [id] of r.m) { const g = ING[id]; if (g.tur) { meat = meat || g.tur !== 'balik'; red = red || g.tur === 'kirmizi'; fish = fish || g.tur === 'balik'; }
      if (g.al) g.al.forEach((a) => al.add(a)); if (g.hv || ['yumurta', 'sut', 'yogurt', 'suzme', 'beyazpeynir', 'kasar', 'lor', 'kefir', 'tereyagi', 'bal'].includes(id)) animal = true; }
    return { meat, red, fish, vegan: !meat && !fish && !animal, vejetaryen: !meat && !fish, alerjen: [...al] };
  }
  function recipeCat(r) {
    const g = (id) => (r.m.find((x) => x[0] === id) || [0, 0])[1];
    const tur = (t) => r.m.reduce((s, [id, gr]) => s + (ING[id].tur === t ? gr : 0), 0);
    if (tur('et') >= 60) return 'tavuk';
    if (tur('kirmizi') >= 40) return 'kirmizi';
    if (tur('balik') >= 50) return 'balik';
    if (g('kmercimek') + g('ymercimek') + g('nohut') + g('kfasulye') >= 40) return 'bakliyat';
    if (g('makarna') >= 50) return 'hamur';
    return 'sebze';
  }
  D.RECIPES.forEach((r) => { r._f = recipeFlags(r); r._cat = recipeCat(r); });
  // ---------- öğün, mutfak ve tarz tercihleri ----------
  // Öğle "soğuk": yanında götürülebilen, soğuk ya da oda sıcaklığında yenen yemekler
  const SOGUK_OGLE = new Set(['tonsalata', 'mercimekkoftesi', 'tavukdurum', 'kinoaton', 'zeytinyaglipirasa', 'zeytinyaglibezelye', 'zeytinyaglikereviz', 'mucver', 'pestomakarna', 'izgarakofte', 'izgaratavuk', 'firinsomon']);
  const ARA_TATLI = new Set(['suzmekase', 'elmaceviz', 'yogurtmuz', 'kefirmandalina', 'suzmebal', 'fistikelma', 'portakalbadem', 'smoothie', 'lorarmut', 'kivifindik']);
  // Fırın şart olan tarifler; bir kısmı airfryer'da da olur. Tarifte "ızgarada ya da fırında" gibi seçenek varsa listede yok.
  const FIRIN_GEREK = new Set(['firintavuk', 'firinkofte', 'firinhamsi', 'mucver', 'firinkarnabahar', 'tavukguvec', 'firinsomon', 'firincipura', 'karidesguvec', 'kuzuguvec', 'bonfileizgara', 'islimkebabi', 'karniyarik', 'evburger', 'firinkanat']);
  const AIRFRYER_OLUR = new Set(['firintavuk', 'firinkofte', 'firinhamsi', 'mucver', 'firinkarnabahar', 'firinsomon', 'firincipura', 'bonfileizgara', 'evburger', 'firinkanat']);
  const BLENDER_GEREK = new Set(['smoothie']);
  const DUDUKLU_EK = { nohutyemegi: 45 }; // düdüklü yoksa eklenen dakika
  const anaYemek = (r) => r.s.includes('O') || r.s.includes('A');
  const STIL = [
    { id: 'ev', ad: 'Ev yemeği', ac: 'Kuru fasulye, türlü, kapuska gibi tencere yemekleri', ornek: 'kurufasulye', has: (r) => anaYemek(r) && r.e.includes('tencere') },
    { id: 'hizli', ad: 'Hızlı ve kolay', ac: 'Yarım saatten kısa sürenler: sote, makarna, dürüm', ornek: 'tavuksote', has: (r) => anaYemek(r) && r.d <= 25 },
    { id: 'toplu', ad: 'Toplu pişirmeye uygun', ac: 'Akşam pişir, ertesi gün öğlen de ye', ornek: 'etlinohut', has: (r) => anaYemek(r) && (r.e.includes('tencere') || ['korilitavuk', 'bolonez', 'mercimekkoftesi', 'firinkofte', 'tavuklupilav'].includes(r.id)) },
    { id: 'izgara', ad: 'Izgara ve fırın', ac: 'Tavuk, köfte, balık; fırında ya da ızgarada', ornek: 'izgaratavuk', has: (r) => anaYemek(r) && /^(izgara|firin)|izgara$|^tavuksis$|^kuzupirzola$/.test(r.id) },
    { id: 'zeytinyagli', ad: 'Zeytinyağlı ve sebze', ac: 'Pırasa, bezelye, kereviz, türlü, mücver', ornek: 'zeytinyaglipirasa', has: (r) => anaYemek(r) && (/^zeytinyagli/.test(r.id) || ['turlu', 'mucver', 'firinkarnabahar', 'kapuska'].includes(r.id)) },
    { id: 'bakliyat', ad: 'Bakliyat', ac: 'Nohut, kuru fasulye, mercimek', ornek: 'nohutyemegi', has: (r) => anaYemek(r) && r._cat === 'bakliyat' },
    { id: 'dunya', ad: 'Dünya mutfağı', ac: 'Makarna, köri, burger, dürüm, kinoa', ornek: 'pestomakarna', has: (r) => ['pestomakarna', 'napolitenmakarna', 'bolonez', 'korilitavuk', 'evburger', 'tavukdurum', 'kinoaton', 'tonmakarna'].includes(r.id) },
    { id: 'deniz', ad: 'Balık ve deniz ürünleri', ac: 'Somon, levrek, çipura, hamsi, karides', ornek: 'firinsomon', has: (r) => anaYemek(r) && r._cat === 'balik' }
  ];
  function sureOf(r, prefs) { const e = prefs && prefs.ekipman; return r.d + (e && e.duduklu === false && DUDUKLU_EK[r.id] ? DUDUKLU_EK[r.id] : 0); }
  function ekipmanUygun(r, prefs) {
    const e = (prefs && prefs.ekipman) || {};
    if (e.firin === false && FIRIN_GEREK.has(r.id) && !(e.airfryer && AIRFRYER_OLUR.has(r.id))) return false;
    if (e.blender === false && BLENDER_GEREK.has(r.id)) return false;
    return true;
  }
  function eligible(r, prefs) {
    const f = r._f; const p = prefs || {};
    if (p.istemem && p.istemem.includes(r.id)) return false;
    if (!ekipmanUygun(r, p)) return false;
    if (p.diyet === 'vegan' && !f.vegan) return false;
    if (p.diyet === 'vejetaryen' && !f.vejetaryen) return false;
    if (p.balikYok && f.fish) return false;
    if (p.kirmiziYok && f.red) return false;
    if (p.alerji && p.alerji.some((a) => f.alerjen.includes(a))) return false;
    if (p.sevmem && r.m.some(([id]) => p.sevmem.includes(id))) return false;
    if (p.maxDakika && sureOf(r, p) > p.maxDakika && !(r.s.includes('Y') || r.s.includes('S'))) return false;
    return true;
  }
  // yağ ikamesi uygulanmış malzeme listesi
  function ingredientsOf(r, prefs) {
    if (prefs && prefs.pisirmeYagi === 'aycicek' && !OLIVE_ESSENTIAL.has(r.id)) return r.m.map(([id, g]) => [id === 'zeytinyagi' ? 'aycicek' : id, g]);
    return r.m;
  }
  function recipeNutrition(r, prefs) {
    let k = 0, p = 0, c = 0, y = 0, veg = 0;
    for (const [id, g] of ingredientsOf(r, prefs)) { const x = ING[id]; k += x.k * g / 100; p += x.p * g / 100; c += x.c * g / 100; y += x.y * g / 100; if (x.r === 'sebze' || x.r === 'meyve' || id === 'bezelye') veg += g; }
    return { k, p, c, y, veg };
  }

  // ---------- hane ----------
  function household(state) {
    const members = state.hane && state.hane.length ? state.hane : [state.profil];
    const t = members.map((m) => ({ m, t: targets(m) }));
    const primary = t[0];
    const H = t.reduce((s, x) => s + x.t.kcal, 0) / primary.t.kcal; // porsiyon çarpanı
    const adults = members.filter((m) => !(m.cocuk || m.yas < 18)).length;
    const water = t.reduce((s, x) => s + x.t.su, 0);
    return { members: t, primary, H, adults, water };
  }

  // ---------- planlayıcı ----------
  // Akşam her zaman var; kahvaltı ve öğleden en az biri açık kalır (arayüz bunu zorlar).
  function slotsFor(kcal, prefs) {
    const o = (prefs && prefs.ogunler) || {}; const s = [];
    if (o.K !== false || o.O === false) s.push('K');
    if (o.O !== false) s.push('O');
    s.push('A');
    if (o.Y !== false) s.push('Y');
    if (o.S !== false) s.push('S');
    if (o.S2 === true || (o.S2 == null && o.S !== false && kcal >= 2300)) s.push('S2');
    return s;
  }
  function candidates(slot, prefs) {
    const key = slot === 'S2' ? 'S' : slot; const p = prefs || {};
    let list = D.RECIPES.filter((r) => r.s.includes(key) && eligible(r, prefs));
    if (key === 'O' && p.ogleTip === 'soguk') { const c = list.filter((r) => SOGUK_OGLE.has(r.id)); if (c.length >= 4) list = c; }
    if (key === 'S' && (p.araTip === 'tatli' || p.araTip === 'tuzlu')) { const c = list.filter((r) => ARA_TATLI.has(r.id) === (p.araTip === 'tatli')); if (c.length >= 3) list = c; }
    return list;
  }
  function stilAgirlik(prefs) {
    const st = (prefs && prefs.stil) || {}; const w = {};
    for (const x of STIL) { const v = +st[x.id] || 0; if (!v) continue; for (const r of D.RECIPES) if (x.has(r)) w[r.id] = (w[r.id] || 0) + (v > 0 ? -14 : 40); }
    return w;
  }

  // Harcama iştahı (0–1): bütçe, dengeli bir haftanın rahat maliyetinin (kişi başı ~1.300 TL) ne kadar üstünde?
  // 0: her kuruş önemli (şimdiki davranış) · 1: bütçe bol, keyifli tarifler (et, balık, soslar) öne çıkar. Bütçe modunda hep 0.
  function istahOf(state, hh) {
    const mod = (state.profil && state.profil.mod) || 'dengeli';
    if (mod === 'butce') return 0;
    const ref = 1300 * Math.max(1, hh.H);
    return Math.max(0, Math.min(1, ((state.butce || 0) / ref - 1) / 2));
  }
  function makeContext(state) {
    const hh = household(state);
    const prefs = state.tercih || {};
    const markets = (state.marketler && state.marketler.length) ? state.marketler : D.MARKETS.map((m) => m.id);
    const target = hh.primary.t.kcal, ptarget = hh.primary.t.protein;
    const slots = slotsFor(target, prefs);
    const cand = {}; slots.forEach((s) => { cand[s] = candidates(s, prefs); }); const candAll = { ...cand };
    const ov = priceOverrides(state);
    // tarif başına vektör (gram), besin
    const recVec = {}; const recNut = {};
    D.RECIPES.forEach((r) => {
      const v = new Float64Array(NI); for (const [id, g] of ingredientsOf(r, prefs)) v[ING[id]._i] += g;
      recVec[r.id] = v; recNut[r.id] = recipeNutrition(r, prefs);
    });
    // market fiyat tabloları
    const pp = {}; for (const ing of D.INGREDIENTS) { pp[ing.id] = {}; for (const m of D.MARKETS) pp[ing.id][m.id] = packPrices(ing.id, m.id, ov); }
    const up = {}; for (const ing of D.INGREDIENTS) up[ing.id] = unitPrice(ing.id, markets, ov);
    // Bütçe darken pahalı tarifleri aday listesinden çıkar: arama uzayı küçülür, ucuz ve doyurucu menü daha kolay bulunur.
    if (istahOf(state, hh) < 0.25) {
      for (const sl of slots) {
        const list = cand[sl]; if (list.length <= 10) continue;
        const pc = (r) => ingredientsOf(r, prefs).reduce((t, [id, g]) => t + g * (up[id] || 0), 0);
        const costs = list.map(pc).sort((a, b) => a - b); const med = costs[Math.floor(costs.length / 2)];
        const kept = list.filter((r) => pc(r) <= med * 1.6);
        cand[sl] = kept.length >= 10 ? kept : list.slice().sort((a, b) => pc(a) - pc(b)).slice(0, 10);
      }
    }
    // sabit ekler: çay, çaydaki şeker, su
    const extras = new Float64Array(NI); const days = 7;
    const tea = (prefs.cay || 0) * hh.adults; // günlük bardak
    if (tea > 0) extras[ING.cay._i] += tea * 2.2 * days;
    const sugarG = (prefs.cay || 0) * (prefs.seker || 0) * 3; // kişi başı günlük (küp ≈ 3 g)
    if (sugarG > 0) extras[ING.seker._i] += sugarG * hh.adults * days;
    if (prefs.su === 'pet' || prefs.su === 'damacana') extras[ING.su._i] += hh.water * 1000 * days * 0.8; // suyun ~%20'si yemek ve diğer içeceklerden
    const pantry = new Float64Array(NI); if (state.kiler) for (const id in state.kiler) if (ING[id]) pantry[ING[id]._i] = Math.max(0, state.kiler[id].g || 0);
    const mode = state.profil.mod || 'dengeli';
    return { state, hh, prefs, markets, target, ptarget, slots, cand, candAll, recVec, recNut, pp, up, extras, pantry, mode, stilW: stilAgirlik(prefs), topluSever: !!(prefs.stil && prefs.stil.toplu > 0),
      teaSugarKcal: sugarG * 3.87, ek: Array.isArray(state.antrenmanEk) ? state.antrenmanEk.map((x) => Math.max(0, Math.min(800, +x || 0))) : null, istah: istahOf(state, hh), budget: state.butce || 1200, strategy: state.strateji || 'iki', butceTipi: state.butceTipi || 'kasa' };
  }

  // gün çarpanı: günü hedef kaloriye oturt
  // antrenman günlerinde hedefe eklenen kalori (state.antrenmanEk: başlangıçtan itibaren 7 gün, ana kişi için)
  function dayTarget(ctx, d) { return ctx.target + ((ctx.ek && ctx.ek[d]) || 0) / Math.max(1, ctx.hh.H); } // hane varsa ek kalori toplamda doğru kalsın
  function dayFactor(ctx, day, d) {
    let k = ctx.teaSugarKcal;
    let base = 0; for (const s of ctx.slots) { const r = day[s]; if (r) base += ctx.recNut[r].k; }
    const f = clamp((dayTarget(ctx, d || 0) - k) / Math.max(base, 1), 0.6, 1.9);
    return f;
  }

  function costOfNeeds(ctx, need, detail) {
    // need: Float64Array gram. Market stratejisine göre toplam maliyet.
    const ms = ctx.markets; const items = [];
    const perM = {}; ms.forEach((m) => { perM[m] = 0; });
    let waste = 0, carry = 0;
    for (let i = 0; i < NI; i++) {
      const q = need[i]; if (q <= 0.5) continue;
      const ing = D.INGREDIENTS[i];
      const row = { i, id: ing.id, q, by: {} };
      let bestAny = null;
      for (const m of ms) {
        const c = coverCost(ctx.pp[ing.id][m], q);
        row.by[m] = c;
        if (c && (!bestAny || c.cost < bestAny.cost)) bestAny = { ...c, m };
      }
      if (!bestAny) { // seçili marketlerde yok
        for (const m of D.MARKETS) { const c = coverCost(ctx.pp[ing.id][m.id], q); if (c && (!bestAny || c.cost < bestAny.cost)) bestAny = { ...c, m: m.id, outside: true }; }
      }
      row.best = bestAny;
      items.push(row);
    }
    // tek market toplamları (o markette olmayan ürün en ucuz diğer seçili marketten)
    for (const m of ms) { let t = 0; for (const it of items) { const c = it.by[m]; t += c ? c.cost : it.best.cost; } perM[m] = t; }
    let bestSingle = null; for (const m of ms) if (!bestSingle || perM[m] < perM[bestSingle]) bestSingle = m;
    let bestPair = null, pairTotal = Infinity;
    if (ms.length >= 2) {
      for (let a = 0; a < ms.length; a++) for (let b = a + 1; b < ms.length; b++) {
        let t = 0; for (const it of items) { const ca = it.by[ms[a]], cb = it.by[ms[b]]; const v = Math.min(ca ? ca.cost : Infinity, cb ? cb.cost : Infinity); t += v === Infinity ? it.best.cost : v; }
        if (t < pairTotal) { pairTotal = t; bestPair = [ms[a], ms[b]]; }
      }
    } else { pairTotal = perM[bestSingle]; bestPair = [bestSingle]; }
    let allTotal = 0; for (const it of items) allTotal += it.best.cost;
    const strat = ctx.strategy;
    const total = strat === 'tek' ? perM[bestSingle] : strat === 'hepsi' ? allTotal : pairTotal;
    // israf: bozulabilir üründen artan kısım
    const chosenSet = strat === 'tek' ? [bestSingle] : strat === 'hepsi' ? ms : bestPair;
    for (const it of items) {
      let pick = null; for (const m of chosenSet) { const c = it.by[m]; if (c && (!pick || c.cost < pick.cost)) pick = { ...c, m }; }
      if (!pick) pick = it.best;
      it.pick = pick;
      const ing = D.INGREDIENTS[it.i];
      if (pick.bought > it.q) {
        const v = (pick.bought - it.q) / pick.bought * pick.cost;
        if (ing.tazelik <= 7) waste += v; else carry += v;
      }
    }
    const effective = total - carry * (ctx.butceTipi === 'ortalama' ? 0.85 : 0.3); // kilere kalan dayanıklı ürün sonraki haftalara devreder
    if (!detail) return { total, waste, carry, effective };
    return { total, waste, carry, effective, items, perM, bestSingle, bestPair, pairTotal, allTotal, chosenSet };
  }

  function evaluate(ctx, plan, detail) {
    const tot = new Float64Array(NI); const days = [];
    let pen = 0, keyif = 0; const HS = Math.max(1, ctx.hh.H);
    const use = {};
    for (let d = 0; d < 7; d++) {
      const day = plan.days[d]; const f = dayFactor(ctx, day, d); const tgt = dayTarget(ctx, d);
      let k = ctx.teaSugarKcal, p = 0, veg = 0;
      for (const s of ctx.slots) {
        const r = day[s]; if (!r) continue; const n = ctx.recNut[r]; k += n.k * f; p += n.p * f; veg += n.veg * f; keyif += (REC[r].l || 1) - 1; if (ctx.stilW && ctx.stilW[r]) pen += ctx.stilW[r] * HS;
        if (!(ctx.skip && ctx.skip.has(d + s))) { const v = ctx.recVec[r]; const mul = f * ctx.hh.H; for (let i = 0; i < NI; i++) if (v[i]) tot[i] += v[i] * mul; }
        const leftover = s === 'O' && d > 0 && plan.days[d - 1].A === r;
        const key = (s === 'S2' ? 'S' : (s === 'O' || s === 'A') ? 'M' : s) + ':' + r; use[key] = (use[key] || 0) + (leftover ? 0.5 : 1);
      }
      // kalori sapması (sıkıştırma nedeniyle)
      const dev = Math.abs(k - tgt) / tgt; if (dev > 0.05) pen += (dev - 0.05) * tgt * 0.6 * HS;
      const ps = ctx.ptarget - p; if (ps > 0) pen += ps * (ctx.mode === 'sporcu' ? 9 : ctx.mode === 'butce' ? 3 : 4) * HS;
      if (veg < 400) pen += (400 - veg) * 0.06 * HS;
      if (detail) days.push({ f, k, p, veg, tgt });
    }
    // çeşitlilik
    const vw = ctx.mode === 'butce' ? 0.6 : ctx.mode === 'sporcu' ? 0.9 : 1.2;
    for (const key in use) {
      const n = use[key]; const s = key[0];
      const lim = s === 'K' ? 2 : s === 'M' ? 2 : 3;
      if (n > lim) pen += (n - lim) * (s === 'K' ? 35 : s === 'Y' || s === 'S' ? 32 : 55) * vw * HS;
    }
    // soğuk öğle: sıcak yemek gelmesin, aynı öğle yemeği haftada ikiden fazla olmasın (aday havuzu küçük)
    if (ctx.prefs.ogleTip === 'soguk') {
      const so = {};
      for (let d = 0; d < 7; d++) { const o = plan.days[d].O; if (!o) continue; if (!SOGUK_OGLE.has(o)) pen += 80 * HS; so[o] = (so[o] || 0) + 1; }
      for (const o in so) if (so[o] > 2) pen += (so[o] - 2) * 70 * HS;
    }
    // aynı ana yemek peş peşe akşam (tencere devri hariç)
    for (let d = 1; d < 7; d++) {
      if (plan.days[d].A === plan.days[d - 1].A) pen += 60 * vw * HS;
      if (plan.days[d].O && plan.days[d].O === plan.days[d - 1].A) pen -= (ctx.mode === 'butce' ? 14 : 6) * (ctx.topluSever ? 2.5 : 1) * HS; // akşamdan kalan öğlene: tencere yemeği
    }
    for (let d = 0; d < 7; d++) {
      const o = plan.days[d].O, a = plan.days[d].A; if (!o || !a) continue;
      if (o === a) pen += 120 * HS;
      else if (REC[o]._cat === REC[a]._cat && !(d > 0 && plan.days[d - 1].A === o)) pen += 22 * vw * HS;
    }
    // ihtiyaç - kiler
    const need = new Float64Array(NI);
    const rf = ctx.remainFrac == null ? 1 : ctx.remainFrac;
    for (let i = 0; i < NI; i++) need[i] = Math.max(0, tot[i] + ctx.extras[i] * rf - ctx.pantry[i]);
    const c = costOfNeeds(ctx, need, detail);
    const ist = ctx.istah || 0;
    const costW = (ctx.mode === 'butce' ? 1.0 : ctx.mode === 'sporcu' ? 0.45 : 0.6) * (1 - 0.85 * ist);
    let score = c.effective * costW + pen + c.waste * 0.6 * (1 - 0.5 * ist) - keyif * 35 * ist * HS;
    const asim = (ctx.butceTipi === 'kasa' ? c.total : c.effective) - ctx.budget; // kasa: kasada ödenen tutar bütçeyi aşmasın
    if (asim > 0) score += asim * 3;
    if (!detail) return score;
    return { score, pen, cost: c, days, tot, need };
  }

  function randomPlan(ctx, rand, base) {
    const days = [];
    for (let d = 0; d < 7; d++) {
      const day = {};
      for (const s of ctx.slots) {
        if (base && base.days[d] && base.days[d][s] && base.locks && base.locks[d + s]) { day[s] = base.days[d][s]; continue; }
        const list = ctx.cand[s]; day[s] = list.length ? list[Math.floor(rand() * list.length)].id : null;
      }
      days.push(day);
    }
    return { days, locks: base ? { ...(base.locks || {}) } : {} };
  }

  // Benzetimli tavlama. step(i,total) ile ilerleme bildirilebilir. Tarayıcıda parça parça çalıştırmak için iterator döner.
  function* optimizeIter(state, opts) {
    const o = opts || {};
    const ctx = makeContext(state);
    const rand = rng(o.seed || (Date.now() & 0xffff));
    let cur = randomPlan(ctx, rand, o.base);
    let curS = evaluate(ctx, cur);
    let best = JSON.parse(JSON.stringify(cur)), bestS = curS;
    const N = o.iter || 9000; const T0 = 90, T1 = 0.4;
    for (let it = 0; it < N; it++) {
      const T = T0 * Math.pow(T1 / T0, it / N);
      const d = Math.floor(rand() * 7); const s = ctx.slots[Math.floor(rand() * ctx.slots.length)];
      if (cur.locks[d + s]) continue;
      const mv = rand();
      const old = cur.days[d][s]; let d2 = -1, old2 = null, snap = null;
      if (mv < 0.12 && old) { // malzeme eleme: bir malzemeyi tüm haftadan çıkar (pahalı paket artığını kırmak için)
        const ingr = REC[old].m.filter(([id]) => ING[id].r !== 'baharat'); if (!ingr.length) continue;
        const x = ingr[Math.floor(rand() * ingr.length)][0];
        snap = cur.days.map((dy) => ({ ...dy }));
        for (let dd = 0; dd < 7; dd++) for (const ss of ctx.slots) {
          const rr = cur.days[dd][ss]; if (!rr || cur.locks[dd + ss] || !REC[rr].m.some(([id]) => id === x)) continue;
          const alt = ctx.cand[ss].filter((c) => !c.m.some(([id]) => id === x)); if (alt.length) cur.days[dd][ss] = alt[Math.floor(rand() * alt.length)].id;
        }
      } else if (mv < 0.64) { const list = ctx.cand[s]; if (!list.length) continue; cur.days[d][s] = list[Math.floor(rand() * list.length)].id; }
      else if (mv < 0.84) { d2 = Math.floor(rand() * 7); if (d2 === d || cur.locks[d2 + s]) continue; old2 = cur.days[d2][s]; cur.days[d][s] = old2; cur.days[d2][s] = old; }
      else { // tencere: dünkü akşam yemeği bugün öğlene
        if (s !== 'O' || d === 0) continue; const prev = cur.days[d - 1].A; if (!prev || !REC[prev].s.includes('O') || !eligible(REC[prev], ctx.prefs) || (ctx.prefs.ogleTip === 'soguk' && !SOGUK_OGLE.has(prev))) continue; cur.days[d].O = prev;
      }
      const ns = evaluate(ctx, cur);
      if (ns <= curS || rand() < Math.exp((curS - ns) / T)) { curS = ns; if (ns < bestS) { bestS = ns; best = JSON.parse(JSON.stringify(cur)); } }
      else if (snap) { cur.days = snap; }
      else { cur.days[d][s] = old; if (d2 >= 0) cur.days[d2][s] = old2; }
      if (it % 600 === 0) yield { progress: it / N, best: bestS };
    }
    yield { progress: 1, done: true, plan: best, score: bestS };
  }
  function optimize(state, opts) { let last; for (const x of optimizeIter(state, opts)) last = x; return last.plan; }

  // ---------- ayrıntılı rapor ----------
  function report(state, plan, opts) {
    const ctx = makeContext(state);
    const o = opts || {};
    if (o.skip) { ctx.skip = o.skip; ctx.remainFrac = o.remainFrac == null ? 1 : o.remainFrac; }
    const ev = evaluate(ctx, plan, true);
    const start = state.baslangic ? new Date(state.baslangic) : new Date();
    const c = ev.cost;
    // seçilen markete göre gram başı fiyat
    const gp = {}; for (const it of c.items) gp[it.id] = it.pick.cost / Math.max(it.pick.bought, 1);
    const priceG = (id) => gp[id] != null ? gp[id] : ctx.up[id];
    const days = plan.days.map((day, d) => {
      const dd = ev.days[d]; const meals = [];
      let cost = 0;
      for (const s of ctx.slots) {
        const rid = day[s]; if (!rid) continue; const r = REC[rid]; const n = ctx.recNut[rid];
        const ing = ingredientsOf(r, ctx.prefs).map(([id, g]) => ({ id, g: g * dd.f }));
        const mcost = ing.reduce((t, x) => t + x.g * priceG(x.id), 0);
        cost += mcost * ctx.hh.H;
        const leftover = d > 0 && s === 'O' && plan.days[d - 1].A === rid;
        meals.push({ slot: s, slotAd: SLOT_NAMES[s], id: rid, ad: r.ad, f: dd.f, kcal: n.k * dd.f, p: n.p * dd.f, c: n.c * dd.f, y: n.y * dd.f, cost: mcost, ing, leftover, d: sureOf(r, ctx.prefs), locked: !!(plan.locks && plan.locks[d + s]) });
      }
      const date = addDays(start, d);
      return { i: d, date, label: dayLabel(date), long: dateLong(date), kcal: dd.k, p: dd.p, veg: dd.veg, f: dd.f, meals, cost, target: dd.tgt, ek: Math.round(dd.tgt - ctx.target) };
    });
    // alışveriş listesi
    const usedIn = {}; plan.days.forEach((day, d) => ctx.slots.forEach((s) => { const r = day[s]; if (!r) return; for (const [id] of ingredientsOf(REC[r], ctx.prefs)) { (usedIn[id] = usedIn[id] || new Set()).add(REC[r].ad); } }));
    // taze ürün: hafta ortası alım günü
    const lastUse = {}, firstUse = {}; plan.days.forEach((day, d) => ctx.slots.forEach((s) => { const r = day[s]; if (!r) return; for (const [id] of ingredientsOf(REC[r], ctx.prefs)) { lastUse[id] = d; if (firstUse[id] == null) firstUse[id] = d; } }));
    const list = c.items.map((it) => {
      const ing = D.INGREDIENTS[it.i];
      const totalNeed = ev.tot[it.i] + ctx.extras[it.i] * (ctx.remainFrac == null ? 1 : ctx.remainFrac);
      const fromPantry = Math.min(ctx.pantry[it.i], totalNeed);
      const fresh = ing.tazelik <= 3 && lastUse[ing.id] >= 3;
      return {
        id: ing.id, ad: ing.ad, r: ing.r, need: totalNeed, fromPantry, toBuy: it.q,
        pick: it.pick, by: it.by, best: it.best, leftover: Math.max(0, it.pick.bought - it.q),
        usedIn: usedIn[ing.id] ? [...usedIn[ing.id]] : (ing.id === 'cay' ? ['Günlük çay'] : ing.id === 'seker' ? ['Çaydaki şeker'] : ing.id === 'su' ? ['İçme suyu'] : []),
        fresh, freshDay: fresh ? addDays(start, 3) : null, mevsim: !!ing.mevsim,
        campaign: !!(ctx.pp[ing.id][it.pick.m] && ctx.pp[ing.id][it.pick.m].campaign)
      };
    }).sort((a, b) => D.AISLES.findIndex((x) => x.id === a.r) - D.AISLES.findIndex((x) => x.id === b.r) || a.ad.localeCompare(b.ad, 'tr'));
    // kilerden kullanılıp yetenler (alınmayacaklar)
    const pantryOnly = [];
    for (let i = 0; i < NI; i++) { const tn = ev.tot[i] + ctx.extras[i] * (ctx.remainFrac == null ? 1 : ctx.remainFrac); if (tn > 0.5 && ctx.pantry[i] >= tn) pantryOnly.push({ id: D.INGREDIENTS[i].id, ad: D.INGREDIENTS[i].ad, need: tn, have: ctx.pantry[i] }); }
    const avg = (k) => days.reduce((s, x) => s + x[k], 0) / 7;
    const marketTotals = ctx.markets.map((m) => ({ m, ad: MK[m].ad, total: c.perM[m], missing: c.items.filter((it) => !it.by[m]).map((it) => D.INGREDIENTS[it.i].ad) })).sort((a, b) => a.total - b.total);
    const worst = marketTotals[marketTotals.length - 1];
    return {
      ctx, days, list, pantryOnly, slots: ctx.slots,
      total: c.total, waste: c.waste, carry: c.carry, effective: c.total - c.carry, scoreCost: c.effective, strategy: ctx.strategy, chosen: c.chosenSet,
      bestSingle: c.bestSingle, bestPair: c.bestPair, pairTotal: c.pairTotal, allTotal: c.allTotal,
      marketTotals, saving: worst ? worst.total - c.total : 0,
      avgKcal: avg('kcal'), avgP: avg('p'), avgVeg: avg('veg'),
      target: ctx.target, ptarget: ctx.ptarget, budget: ctx.budget, H: ctx.hh.H, hh: ctx.hh,
      leftoverToPantry: list.filter((x) => x.leftover > 0 && D.INGREDIENTS.find((g) => g.id === x.id).tazelik > 7).map((x) => ({ id: x.id, ad: x.ad, g: x.leftover }))
    };
  }

  // Bu hedef ve tercihlerle gerçekçi en düşük haftalık bütçe (kilere devreden hariç)
  function minBudget(state) {
    const s = JSON.parse(JSON.stringify(state)); s.butce = 1; s.profil = { ...s.profil, mod: 'butce' }; if (s.hane && s.hane.length) s.hane[0] = s.profil;
    const plan = optimize(s, { seed: 11, iter: 5000 }); const r = report(s, plan);
    return { cash: r.total, effective: r.effective };
  }

  // Bir öğün için alternatifler: maliyet farkı ve protein farkıyla
  function alternatives(state, plan, d, s, limit) {
    const ctx = makeContext(state);
    const baseScore = evaluate(ctx, plan); const res = [];
    const cur = plan.days[d][s];
    for (const r of (ctx.candAll || ctx.cand)[s]) {
      if (r.id === cur) continue;
      plan.days[d][s] = r.id; const ev = evaluate(ctx, plan, true);
      res.push({ id: r.id, ad: r.ad, delta: ev.cost.total, score: ev.score - baseScore, p: ctx.recNut[r.id].p * ev.days[d].f, kcal: ctx.recNut[r.id].k * ev.days[d].f, d: sureOf(r, ctx.prefs), e: r.e });
    }
    plan.days[d][s] = cur;
    const curCost = evaluate(ctx, plan, true).cost.total;
    res.forEach((x) => { x.delta -= curCost; });
    return res.sort((a, b) => a.score - b.score).slice(0, limit || 8);
  }

  // Kilerdekilerle yapılabilecek tarifler
  function cookable(state, minCover) {
    const k = state.kiler || {}; const prefs = state.tercih || {}; const out = [];
    for (const r of D.RECIPES) {
      if (!eligible(r, prefs)) continue;
      const ing = ingredientsOf(r, prefs).filter(([id]) => ING[id].r !== 'baharat');
      let have = 0, wsum = 0; const missing = [];
      for (const [id, g] of ing) { const w = Math.max(g, 10); wsum += w; const h = (k[id] && k[id].g) || 0; if (h >= g * 0.95) have += w; else missing.push(ING[id].ad); }
      const cover = have / wsum;
      if (cover >= (minCover || 0.7)) out.push({ id: r.id, ad: r.ad, cover, missing, s: r.s, d: r.d });
    }
    return out.sort((a, b) => b.cover - a.cover || a.missing.length - b.missing.length);
  }

  // Pişirilen öğünü kilerden düş
  function consume(state, meal, H) {
    const k = state.kiler || (state.kiler = {});
    const used = [];
    for (const x of meal.ing) {
      const g = x.g * (H || 1); if (k[x.id] && k[x.id].g > 0) { const take = Math.min(k[x.id].g, g); k[x.id].g = Math.round((k[x.id].g - take) * 10) / 10; used.push({ id: x.id, g: Math.round(take * 10) / 10 }); if (k[x.id].g < 1) delete k[x.id]; }
    }
    return used;
  }
  function addToPantry(state, id, g, dateISO) {
    const k = state.kiler || (state.kiler = {});
    if (!ING[id] || !(g > 0)) return;
    const prev = k[id] || { g: 0 };
    const ing = ING[id];
    const exp = new Date(dateISO || Date.now()); exp.setDate(exp.getDate() + ing.tazelik);
    k[id] = { g: Math.round((prev.g + g) * 10) / 10, skt: prev.skt && new Date(prev.skt) < exp ? prev.skt : exp.toISOString().slice(0, 10) };
  }

  // Fiş satırını kataloğa eşle (yapay zekâ ingId vermezse yedek eşleştirici)
  // Fiş satırı → katalog. "~" ile başlayan eş anlamlılar geneldir (daha düşük ağırlık).
  const SYN = {
    tavukgogus: ['tavuk gogus', 'tvk gogus', 'pilic gogus', 'gogus fileto', 'gogus', 'fileto'], tavukbut: ['tavuk but', 'tvk but', 'pilic but', 'but bonfile', 'baget', 'incik', '~but'],
    kiyma: ['dana kiyma', 'kiyma', 'kiyma dana'], kusbasi: ['kusbasi', 'kus basi', 'dana kusbasi'], hamsi: ['hamsi'], ton: ['ton balig', 'ton bal', 'tuna'],
    yumurta: ['yumurta', 'yum '], sut: ['sut ', 'y yagli sut', 'yarim yagli sut', 'yarim yagli', 'uht sut', 'gunluk sut'], yogurt: ['yogurt', 'yog '],
    suzme: ['suzme yog', 'suzme'], beyazpeynir: ['beyaz peyn', 'b peynir', 'tam yagli peyn', 'klasik peyn', 'inek peyn', '~peynir'], kasar: ['kasar'], lor: ['lor '], kefir: ['kefir'], tereyagi: ['tereyag', 'tere yag'],
    ekmek: ['ekmek', 'somun', 'francala'], tamekmek: ['tam bugday', 'tambugday', 'kepekli ekmek', 'tam tahil ekmek'], lavas: ['lavas', 'tortilla'], yulaf: ['yulaf'],
    pirinc: ['pirinc', 'baldo', 'osmancik'], bulgur: ['bulgur'], makarna: ['makarna', 'spagetti', 'penne', 'burgu', 'fiyonk', 'kelebek mak'], sehriye: ['sehriye'],
    kmercimek: ['k mercimek', 'kirmizi mercimek', 'mercimek kirmizi', 'kirmizi merc'], ymercimek: ['yesil mercimek', 'y mercimek', '~mercimek'], nohut: ['nohut'], kfasulye: ['kuru fasulye', 'fasulye kuru', 'k fasulye', 'fasulye'],
    un: [' un ', 'bugday unu', 'un 1', 'un 5', 'un 2'], misirunu: ['misir unu'], seker: ['toz seker', 'kup seker', 'seker'], zeytin: ['siyah zeytin', 'yesil zeytin', 'zeytin '], salca: ['salca'],
    bal: ['bal ', 'suzme bal', 'cicek bal'], pekmez: ['pekmez'], tahin: ['tahin'], fistikezmesi: ['fistik ezme', 'yer fistigi ezme'],
    zeytinyagi: ['zeytinyag', 'zeytin yag', 'riviera', 'sizma', 'naturel sizma'], aycicek: ['aycicek', 'aycic', 'sivi yag', 'mazola', 'misir yag'], ceviz: ['ceviz'], badem: ['badem'],
    tuz: ['tuz ', 'sofra tuz', 'kaya tuz'], karabiber: ['karabiber', 'kara biber'], pulbiber: ['pul biber', 'pulbiber'], kimyon: ['kimyon'], nane: ['nane'], kekik: ['kekik'], tarcin: ['tarcin'],
    cay: ['cay ', 'caykur', 'rize turist', 'dokme cay', 'filiz cay'], su: ['su 5', 'su 19', 'su 1 5', 'damacana', 'icme suyu', 'pet su', 'kaynak suyu', 'dogal kaynak'],
    patates: ['patates'], sogan: ['kuru sogan', 'sogan kuru', 'sogan'], domates: ['domates'], salatalik: ['salatalik', 'hiyar'], sivribiber: ['sivri', 'carliston', 'biber sivri', '~biber'], kapya: ['kapya'],
    havuc: ['havuc'], kabak: ['kabak'], ispanak: ['ispanak'], pirasa: ['pirasa'], lahana: ['lahana'], karnabahar: ['karnabahar'], brokoli: ['brokoli'], marul: ['marul', 'gobek'],
    maydanoz: ['maydanoz'], dereotu: ['dereotu', 'dere otu'], mantar: ['mantar'], sarimsak: ['sarimsak'], bezelye: ['bezelye'],
    limon: ['limon'], elma: ['elma'], portakal: ['portakal'], mandalina: ['mandalina'], muz: ['muz '], armut: ['armut'], nar: ['nar ']
  };
  // Gıda dışı: bunları içeren satır katalogla eşlenmez
  const NONFOOD = ['deterjan', 'camasir', 'bulasik', 'sampuan', 'sabun', 'kagit havlu', 'havlu', 'tuvalet', 'poset', 'pecete', 'temizlik', 'yumusatici', 'islak mendil', 'mendil', 'dis macun', 'dis fircas', 'cop torba', 'cop pos', 'pil ', 'ampul', 'sigara', 'cakmak', 'kolonya', 'parfum', 'deodorant', 'bebek bezi', 'ped ', 'jilet', 'sunger', 'folyo', 'streç', 'strec', 'buzdolabi pos'];
  function norm(s) { return (' ' + String(s || '').toLocaleLowerCase('tr-TR').replace(/[ç]/g, 'c').replace(/[ğ]/g, 'g').replace(/[ıİ]/g, 'i').replace(/[ö]/g, 'o').replace(/[ş]/g, 's').replace(/[ü]/g, 'u').replace(/[âà]/g, 'a').replace(/[^a-z0-9 ]/g, ' ').replace(/\s+/g, ' ') + ' '); }
  const SYN_N = Object.entries(SYN).map(([id, list]) => [id, list.map((k) => { const generic = k.startsWith('~'); const kk = norm(generic ? k.slice(1) : k).trim(); return { kk, w: kk.length * (generic ? 0.4 : 1) }; })]);
  const NONFOOD_N = NONFOOD.map((k) => ' ' + norm(k).trim() + (k.endsWith(' ') ? ' ' : ''));
  function isNonFood(text) { const t = norm(text); return NONFOOD_N.some((k) => t.includes(k)); }
  function matchLine(text) {
    const t = norm(text); if (isNonFood(text)) return null;
    let best = null, bw = 0;
    for (const [id, list] of SYN_N) for (const { kk, w } of list) { if (kk && t.includes(' ' + kk) && w > bw) { best = id; bw = w; } }
    return best;
  }

  const api = { D, ING, REC, MK, ACT, SLOT_NAMES, DAY_NAMES, DAY_SHORT, MONTHS, OLIVE_ESSENTIAL,
    targets, bmiOf, household, makeContext, evaluate, optimize, optimizeIter, report, minBudget, alternatives, cookable, consume, addToPantry,
    packPrices, coverCost, unitPrice, campaignFor, available, priceOverrides, priceSource, matchLine, isNonFood, norm, recipeNutrition, ingredientsOf, eligible,
    STIL, SOGUK_OGLE, ARA_TATLI, FIRIN_GEREK, AIRFRYER_OLUR, sureOf, ekipmanUygun, slotsFor,
    tl, tl0, qty, gram, frac, addDays, dayLabel, dateLong, hash, rng };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.FS = api;
})(typeof self !== 'undefined' ? self : this);
