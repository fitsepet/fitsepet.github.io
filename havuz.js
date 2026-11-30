/* FitSepet ortak fiyat havuzu istemcisi
 * Gönderilen: market, malzeme türü, gram, tutar, fiş tarihi, rastgele cihaz kodu, rastgele fiş kodu, uygulama sürümü.
 * Gönderilmeyen: fotoğraf, fişin metni, ad, konum, kilo, sağlık ve profil bilgileri.
 * Gönderim yalnızca kullanıcı onay verdiyse yapılır; ortak fiyatları okumak için onay gerekmez (kişisel veri gitmez).
 */
(function (root) {
  'use strict';
  const C = root.FS_HAVUZ_AYAR || {};
  const SURUM = C.surum || '1.1';
  const PARTI = 60; // tek istekte en fazla satır
  const CEK_ARALIK = 6 * 3600 * 1000;

  function acik() { return !!(C.url && C.anon) && !root.claude; }
  function uuid() {
    if (root.crypto && root.crypto.randomUUID) return root.crypto.randomUUID();
    const b = new Uint8Array(16); (root.crypto || {}).getRandomValues ? root.crypto.getRandomValues(b) : b.forEach((_, i) => { b[i] = Math.random() * 256; });
    b[6] = (b[6] & 15) | 64; b[8] = (b[8] & 63) | 128;
    const h = [...b].map((x) => x.toString(16).padStart(2, '0')).join('');
    return h.slice(0, 8) + '-' + h.slice(8, 12) + '-' + h.slice(12, 16) + '-' + h.slice(16, 20) + '-' + h.slice(20);
  }
  function durum(S) {
    if (!S.havuz || typeof S.havuz !== 'object') S.havuz = {};
    const h = S.havuz;
    if (!('onay' in h)) h.onay = null;          // null: sorulmadı · true · false
    if (!Array.isArray(h.kuyruk)) h.kuyruk = []; // [{fis, satirlar:[...] }]
    if (!h.fiyat || typeof h.fiyat !== 'object') h.fiyat = {};
    h.cekildi = h.cekildi || 0; h.gonderilen = h.gonderilen || 0;
    return h;
  }
  function basliklar() { return { apikey: C.anon, Authorization: 'Bearer ' + C.anon, 'Content-Type': 'application/json' }; }

  // Bir fişin doğrulanmış satırlarından gönderilecek kayıtları hazırla (aynı malzeme tek satırda toplanır)
  function fistenSatirlar(market, tarih, kalemler) {
    const by = {};
    for (const k of kalemler) {
      if (!k.ingId || !(k.g > 0) || !(k.tutar > 0)) continue;
      const x = by[k.ingId] || (by[k.ingId] = { malzeme: k.ingId, gram: 0, tutar: 0 });
      x.gram += k.g; x.tutar += k.tutar;
    }
    return Object.values(by).map((x) => ({ market, malzeme: x.malzeme, gram: Math.round(x.gram * 10) / 10, tutar: Math.round(x.tutar * 100) / 100, fis_tarihi: tarih }));
  }
  function kuyrugaEkle(S, market, tarih, kalemler) {
    const h = durum(S); if (h.onay !== true || !acik()) return 0;
    if (!h.cihaz) h.cihaz = uuid();
    const satirlar = fistenSatirlar(market, tarih, kalemler).slice(0, PARTI);
    if (!satirlar.length) return 0;
    h.kuyruk.push({ fis: uuid(), satirlar });
    if (h.kuyruk.length > 50) h.kuyruk.splice(0, h.kuyruk.length - 50); // çok uzun süre internetsiz kalırsa en eskiler düşer
    return satirlar.length;
  }

  let gonderiyor = false;
  async function gonder(S) {
    const h = durum(S);
    if (!acik() || h.onay !== true || !h.kuyruk.length || gonderiyor) return { n: 0 };
    if (typeof navigator !== 'undefined' && navigator.onLine === false) return { n: 0, hata: 'internet yok' };
    gonderiyor = true; let n = 0;
    try {
      while (h.kuyruk.length) {
        const f = h.kuyruk[0];
        const rows = f.satirlar.slice(0, PARTI).map((r) => ({ cihaz: h.cihaz, fis: f.fis, market: r.market, malzeme: r.malzeme, gram: r.gram, tutar: r.tutar, fis_tarihi: r.fis_tarihi, surum: SURUM }));
        let res;
        try {
          res = await fetch(C.url + '/rest/v1/fiyat_bildirim', { method: 'POST', headers: Object.assign(basliklar(), { Prefer: 'return=minimal' }), body: JSON.stringify(rows) });
        } catch (e) { return { n, hata: 'ağ' }; }
        if (res.ok || res.status === 409) { // 409: bu fiş zaten gönderilmiş
          h.kuyruk.shift(); if (res.ok) { n += rows.length; h.gonderilen += rows.length; }
          continue;
        }
        if (res.status === 429 || res.status === 408 || res.status >= 500) return { n, hata: 'sonra' };
        h.kuyruk.shift(); h.atilan = (h.atilan || 0) + rows.length; // geçersiz kayıt: tekrar denemenin anlamı yok
      }
      h.sonGonderim = Date.now();
      return { n };
    } finally { gonderiyor = false; }
  }

  async function cek(S, zorla) {
    const h = durum(S);
    if (!acik()) return false;
    if (!zorla && Date.now() - h.cekildi < CEK_ARALIK) return false;
    if (typeof navigator !== 'undefined' && navigator.onLine === false) return false;
    let a;
    try {
      const res = await fetch(C.url + '/rest/v1/rpc/guncel_fiyatlar', { method: 'POST', headers: basliklar(), body: JSON.stringify({ gun: 45 }) });
      if (!res.ok) return false;
      a = await res.json();
    } catch (e) { return false; }
    if (!Array.isArray(a)) return false;
    const FS = root.FS; const f = {};
    for (const x of a) {
      if (!x || !FS.ING[x.malzeme] || !FS.MK[x.market]) continue;
      const kg = Number(x.kg_fiyat); if (!(kg > 0)) continue;
      (f[x.malzeme] = f[x.malzeme] || {})[x.market] = { kg: Math.round(kg * 100) / 100, fis: x.fis_sayisi | 0, cihaz: x.cihaz_sayisi | 0, son: String(x.son || '').slice(0, 10) };
    }
    h.fiyat = f; h.cekildi = Date.now();
    return true;
  }

  function ozet(S) {
    const h = durum(S); let n = 0, fis = 0;
    for (const id in h.fiyat) for (const m in h.fiyat[id]) { n++; fis += h.fiyat[id][m].fis || 0; }
    return { acik: acik(), onay: h.onay, fiyat: n, fis, gonderilen: h.gonderilen, bekleyen: h.kuyruk.reduce((t, f) => t + f.satirlar.length, 0), cekildi: h.cekildi };
  }

  root.FSHAVUZ = { acik, durum, kuyrugaEkle, gonder, cek, ozet, fistenSatirlar };
})(typeof self !== 'undefined' ? self : this);
