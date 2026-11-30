/* FitSepet fiş okuyucu
 * 1) Telefonda OCR: Tesseract.js (Türkçe), görsel gri tonlama + kontrast ile hazırlanır. İnternete fotoğraf gönderilmez;
 *    yalnızca ilk kullanımda OCR motoru ve Türkçe dil paketi indirilir, sonra önbellekten çalışır.
 * 2) Ayrıştırıcı: Türk yazar kasa fişi (ÖKC) metnini market, tarih, toplam ve kalemlere çevirir:
 *    tartılı ürün (1,265 KG X 49,90), adetli ürün (2 AD X 44,95), indirim satırı, KDV oranı (%01, %10, %20),
 *    yıldızlı fiyat (*63,12), TOPKDV / TOPLAM / NAKİT / KREDİ KARTI gibi kapanış satırları.
 * Node'da test edilebilir: const P = require('./ocr.js'); P.parseReceipt(text, FS)
 */
(function (root) {
  'use strict';

  const MONEY = /(-?)\s*\*?\s*(\d{1,3}(?:[.\s]\d{3})+|\d+)\s*[,.]\s*(\d{2})\s*$/;
  const SKIP = /(TOP\s*KDV|TOPKDV|KDV\s*TUTAR|^KDV|FIS\s*NO|FİŞ\s*NO|Z\s*NO|EKU|EKÜ|MERSIS|MERSİS|VERGI|VERGİ|V\.?\s*D\.?|TEL[:.]|KASIYER|KASİYER|TESEKKUR|TEŞEKKÜR|IYI\s*GUNLER|İYİ\s*GÜNLER|NAKIT|NAKİT|KREDI|KREDİ|KART|PARA\s*UST|PARA\s*ÜST|BANKA|ONAY|PROVIZYON|MALI\s*FIS|MALİ\s*FİŞ|ADRES|MAH\.|CAD\.|SOK\.|NO:|ANKARA|ISTANBUL|İSTANBUL|IZMIR|İZMİR|SAAT|TARIH|TARİH|ARA\s*TOPLAM|BELGE|REF\s*NO|\bPOS\b|TERMINAL|TERMİNAL|PUAN|MONEY|KAZANDIN|SANAL)/;
  const DISC = /(INDIRIM|İNDİRİM|IND\.|KAMPANYA|ISKONTO|İSKONTO|KUPON)/;
  const QTY = /^\s*(\d+(?:[.,]\d{1,3})?)\s*(KG|KGR|K\.G|AD|ADT|ADET|AD\.|X)?\s*[X×*xK]\s*\*?\s*(\d+[.,]\d{2})/;
  const MARKETS = [['bim', /B[İI1]M\b|BIRLESIK MAGAZA|BİRLEŞİK MAĞAZA/], ['a101', /A\s?1\s?0\s?1|YENI MAGAZACILIK|YENİ MAĞAZACILIK/], ['sok', /[ŞS]OK\b|SOK MARKET|ŞOK MARKET/],
    ['migros', /M[İI]GROS/], ['carrefour', /CARREFOUR/], ['hakmar', /HAKMAR/], ['tarim', /TARIM\s*KRED|TARIM KREDİ|KOOPERAT/]];

  function up(s) { return String(s || '').toLocaleUpperCase('tr-TR'); }
  function money(m) { const whole = m[2].replace(/[.\s]/g, ''); const v = Number(whole + '.' + m[3]); return m[1] === '-' ? -v : v; }
  function numTR(x) { return Number(String(x).replace(/\./g, '').replace(',', '.')); }

  // OCR'ın sık karıştırdıkları: fiyat bölgesinde O→0, l/I→1, S→5 (yalnızca sayı bağlamında)
  function fixDigits(line) {
    return line.replace(/(\d)[Oo](\d)/g, '$10$2').replace(/(\d)[Oo]\b/g, '$10').replace(/\*([Oo])(\d)/g, '*0$2')
      .replace(/(\d)[lI|](\d)/g, '$11$2').replace(/(\d),\s+(\d{2})\b/g, '$1,$2').replace(/(\d)\s+,(\d{2})\b/g, '$1,$2')
      .replace(/%\s*(\d)/g, '%$1').replace(/(\d)\s*[Kk][Gg]\b/g, '$1 KG');
  }

  // Ürün adındaki paket bilgisi: 1KG, 500 G, 1,5 L, 30LU ...
  function packFromName(name, ing) {
    const n = up(name).replace(/(\d)\s*,\s*(\d)/g, '$1.$2');
    let m = n.match(/(\d+(?:\.\d+)?)\s*(KG|KGR|GR|G|LT|L|ML|CL)\b/);
    if (m) {
      const v = Number(m[1]); const u = m[2];
      let g = u === 'KG' || u === 'KGR' || u === 'LT' || u === 'L' ? v * 1000 : u === 'CL' ? v * 10 : v;
      if (ing && (ing.id === 'zeytinyagi' || ing.id === 'aycicek') && /L|ML|CL|LT/.test(u)) g = g * 0.92; // yağ: 1 L ≈ 920 g
      if (g > 0 && g < 30000) return Math.round(g);
    }
    m = n.match(/(\d+)\s*'?\s*(LU|LI|LÜ|Lİ)\b/);
    if (m && ing && ing.birim && ing.birim.g) return Number(m[1]) * ing.birim.g;
    return null;
  }

  function parseReceipt(text, FS) {
    const raw = String(text || '').split(/\r?\n/).map((l) => fixDigits(up(l).replace(/\s+/g, ' ').trim())).filter(Boolean);
    const out = { market: 'diger', marketAd: '', tarih: null, toplam: null, kalemler: [] };
    // market: ilk satırlarda
    for (const l of raw.slice(0, 10)) { for (const [id, re] of MARKETS) if (re.test(l)) { out.market = id; break; } if (out.market !== 'diger') break; }
    if (out.market === 'diger') for (const l of raw) { for (const [id, re] of MARKETS) if (re.test(l)) { out.market = id; break; } if (out.market !== 'diger') break; }
    // tarih
    for (const l of raw) { const m = l.match(/(\d{2})[./-](\d{2})[./-](20\d{2})/); if (m) { out.tarih = m[3] + '-' + m[2] + '-' + m[1]; break; } }
    // kalem bölgesi: tarih/fiş no satırlarından sonra, TOPLAM'a kadar
    let start = 0; raw.forEach((l, i) => { if (i < 14 && (/(TAR[İI]H|SAAT|F[İI][ŞS]\s*NO|\d{2}[./-]\d{2}[./-]20\d{2})/.test(l) || /^-{4,}|^={4,}/.test(l))) start = i + 1; });
    let end = raw.length;
    for (let i = start; i < raw.length; i++) { if (/^\s*(GENEL\s*)?TOPLAM\b|^\s*TOP\s*\*|^\s*TOPLAM\s*TUTAR/.test(raw[i]) && !/KDV/.test(raw[i])) { end = i; const m = raw[i].match(MONEY); if (m) out.toplam = money(m); break; } }
    if (out.toplam == null) for (let i = end; i < raw.length; i++) { if (/TOPLAM/.test(raw[i]) && !/KDV|ARA/.test(raw[i])) { const m = raw[i].match(MONEY); if (m) { out.toplam = money(m); break; } } }

    let pendingName = null, pendingQty = null;
    const items = [];
    const ING = FS && FS.ING;
    const finish = (name, tutar, qty) => {
      let ad = name.replace(/%\s*\d{1,2}/g, ' ').replace(/\s+/g, ' ').trim();
      // sondaki bozuk KDV işareti: “Ol, <01, X01, 401, #1, “20, 01 ...
      const toks = ad.split(' ');
      if (toks.length > 1) { const t = toks[toks.length - 1]; if (t.length <= 4 && (/[“”"'<>#%«»]/.test(t) || /^[X%]?[0-9OIl|]{1,3}$/.test(t))) toks.pop(); }
      ad = toks.join(' ').replace(/[*#“”"<>«»]/g, ' ').replace(/\s+/g, ' ').trim();
      if (!ad || ad.length < 2 || !/[A-ZÇĞİÖŞÜ]{2}/.test(ad)) ad = pendingName || ad;
      const it = { ham: ad + (qty ? ' (' + (qty.kg ? qty.n.toLocaleString('tr-TR') + ' kg' : qty.n + ' adet') + ')' : ''), ad: ad, ingId: null, gram: 0, tutar: Math.round(tutar * 100) / 100, adet: qty && !qty.kg ? qty.n : 1, kg: qty && qty.kg ? qty.n : null };
      items.push(it); pendingName = null; pendingQty = null; return it;
    };
    for (let i = start; i < end; i++) {
      const l = raw[i];
      if (/^[-=_*.\s]+$/.test(l)) continue;
      const mm = l.match(MONEY);
      const isDisc = DISC.test(l);
      if (isDisc && mm) { const v = Math.abs(money(mm)); const last = items[items.length - 1]; if (last) last.tutar = Math.max(0, Math.round((last.tutar - v) * 100) / 100); continue; }
      if (SKIP.test(l)) continue;
      const q = l.match(QTY);
      if (q && /\d/.test(q[1])) {
        const n = numTR(q[1]); const unit = q[2] || ''; const unitPrice = numTR(q[3]);
        const isKg = /KG|K\.G/.test(unit) || (/[.,]\d{3}$/.test(q[1]) && !/AD/.test(unit)) || (n % 1 !== 0 && !/AD/.test(unit));
        const qty = { n, kg: isKg, unitPrice };
        // aynı satırda tutar var mı (birim fiyattan sonra)
        const rest = l.slice(q[0].length);
        const m2 = rest.match(MONEY);
        if (m2 && rest.replace(MONEY, '').trim().length <= 12) {
          if (pendingName) { finish(pendingName, money(m2), qty); }
          else if (items.length && !items[items.length - 1].kg && items[items.length - 1].adet === 1) { const last = items[items.length - 1]; if (isKg) { last.kg = n; } else last.adet = n; }
          else pendingQty = qty;
        } else pendingQty = qty;
        continue;
      }
      if (mm) {
        const tutar = money(mm); if (tutar <= 0 || tutar > 20000) continue;
        const name = l.replace(MONEY, '').trim();
        finish(name, tutar, pendingQty);
        continue;
      }
      // fiyatsız satır: bir sonraki satıra ait ürün adı
      if (/[A-ZÇĞİÖŞÜ]{3}/.test(l) && l.length < 48) pendingName = (pendingName && !q ? pendingName + ' ' : '') + l;
    }
    // eşleştirme ve gram
    for (const it of items) {
      it.ingId = FS ? FS.matchLine(it.ad) : null;
      const ing = it.ingId && ING ? ING[it.ingId] : null;
      if (it.kg) it.gram = Math.round(it.kg * 1000);
      else {
        const pg = packFromName(it.ad, ing);
        if (!ing) it.gram = 0;
        else if (pg) it.gram = Math.round(pg * (it.adet || 1));
        else if (ing.paket) { // paket boyu okunamadı: tutara en yakın paket kombinasyonu
          let best = null;
          for (const [g, price] of ing.paket) { const n = Math.max(1, Math.round(it.tutar / price)); const err = Math.abs(n * price - it.tutar) / Math.max(it.tutar, 1); if (!best || err < best.err) best = { err, g: n * g }; }
          it.gram = best ? best.g : ing.paket[0][0] * (it.adet || 1);
        }
        else if (ing && ing.dokme != null && it.tutar > 0) it.gram = Math.max(100, Math.round(it.tutar / ing.dokme * 1000 / 50) * 50);
      }
    }
    out.kalemler = items.map((it) => ({ ham: it.ham, ad: it.ad, ingId: it.ingId, gram: it.gram, tutar: it.tutar }));
    if (out.toplam == null) out.toplam = Math.round(items.reduce((s, x) => s + x.tutar, 0) * 100) / 100;
    out.kalemToplam = Math.round(items.reduce((s, x) => s + x.tutar, 0) * 100) / 100;
    if (out.market !== 'diger' && FS && FS.MK[out.market]) out.marketAd = FS.MK[out.market].ad;
    return out;
  }

  // ---------- tarayıcı: Tesseract.js ----------
  const TESS_URL = 'https://cdn.jsdelivr.net/npm/tesseract.js@5.1.1/dist/tesseract.min.js';
  let loading = null, worker = null;
  function loadTesseract() {
    if (root.Tesseract) return Promise.resolve(root.Tesseract);
    if (loading) return loading;
    loading = new Promise((res, rej) => {
      const s = document.createElement('script'); s.src = TESS_URL; s.async = true; s.crossOrigin = 'anonymous';
      s.onload = () => root.Tesseract ? res(root.Tesseract) : rej(new Error('ocr-yok'));
      s.onerror = () => { loading = null; rej(new Error('ocr-indirilemedi')); };
      document.head.appendChild(s);
    });
    return loading;
  }
  // Fişi OCR için hazırla: en fazla 1600 px genişlik, gri ton, kontrast germe
  async function prepare(file) {
    const bmp = await createImageBitmap(file);
    const k = Math.min(1, 1600 / bmp.width);
    const c = document.createElement('canvas'); c.width = Math.round(bmp.width * k); c.height = Math.round(bmp.height * k);
    const x = c.getContext('2d'); x.drawImage(bmp, 0, 0, c.width, c.height);
    const d = x.getImageData(0, 0, c.width, c.height); const a = d.data;
    let lo = 255, hi = 0; const g = new Uint8ClampedArray(a.length / 4);
    for (let i = 0, j = 0; i < a.length; i += 4, j++) { const v = 0.299 * a[i] + 0.587 * a[i + 1] + 0.114 * a[i + 2]; g[j] = v; if (v < lo) lo = v; if (v > hi) hi = v; }
    const span = Math.max(40, hi - lo);
    for (let i = 0, j = 0; i < a.length; i += 4, j++) { let v = (g[j] - lo) * 255 / span; v = v < 128 ? v * 0.85 : Math.min(255, v * 1.08); a[i] = a[i + 1] = a[i + 2] = v; }
    x.putImageData(d, 0, 0);
    return c;
  }
  async function recognize(file, onProgress) {
    const T = await loadTesseract();
    if (!worker) {
      worker = await T.createWorker('tur', 1, { logger: (m) => { if (onProgress && m && m.progress != null) onProgress(m.status, m.progress); } });
      await worker.setParameters({ tessedit_pageseg_mode: '6', preserve_interword_spaces: '1' });
    }
    const canvas = await prepare(file);
    const r = await worker.recognize(canvas);
    return r.data.text || '';
  }

  const api = { parseReceipt, recognize, loadTesseract, packFromName, fixDigits };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.FSOCR = api;
})(typeof self !== 'undefined' ? self : this);
