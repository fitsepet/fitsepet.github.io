#!/usr/bin/env node
/* FitSepet — Market Fiyatı (marketfiyati.org.tr, TÜBİTAK BİLGEM) günlük fiyat çekici
 *
 * Günde bir kez GitHub Actions'ta çalışır; FitSepet'teki her malzeme için tek arama yapar,
 * her market için eşleşen ürünlerin en ucuz 3'ünün kg/L fiyat medyanını fiyatlar.json'a yazar.
 * Uygulama bu dosyayı okur; kullanıcıların telefonlarından Market Fiyatı'na istek gitmez.
 *
 * Ortam değişkenleri:
 *   MF_API      API kökü (varsayılan https://api.marketfiyati.org.tr/api/v2)
 *   KONUM       "enlem,boylam" (varsayılan Ankara Kızılay)
 *   KONUM_AD    dosyaya yazılacak konum adı (varsayılan Ankara)
 *   MESAFE      km (varsayılan 5)
 *   BEKLE_MS    istekler arası bekleme (varsayılan 1500)
 *   CIKTI       çıktı dosyası (varsayılan fiyatlar.json)
 *   SADECE      virgülle malzeme kimlikleri (deneme için)
 */
import { createRequire } from 'node:module';
import { readFileSync, writeFileSync, existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import path from 'node:path';

const require = createRequire(import.meta.url);
const KOK = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const D = require(path.join(KOK, 'data.js'));
const ESLEME = JSON.parse(readFileSync(path.join(KOK, 'tools', 'marketfiyati-esleme.json'), 'utf8'));

const API = (process.env.MF_API || 'https://api.marketfiyati.org.tr/api/v2').replace(/\/$/, '');
const [LAT, LON] = (process.env.KONUM || '39.9208,32.8541').split(',').map(Number);
const KONUM_AD = process.env.KONUM_AD || 'Ankara';
const MESAFE = Number(process.env.MESAFE || 5);
const BEKLE = Number(process.env.BEKLE_MS || 1500);
const CIKTI = path.resolve(KOK, process.env.CIKTI || 'fiyatlar.json');
const SADECE = process.env.SADECE ? process.env.SADECE.split(',') : null;
const UA = 'FitSepet-fiyat/1.0 (+https://fitsepet.github.io)';

export function norm(s) {
  return ' ' + String(s || '').toLocaleLowerCase('tr-TR')
    .replace(/ç/g, 'c').replace(/ğ/g, 'g').replace(/ı/g, 'i').replace(/ö/g, 'o').replace(/ş/g, 's').replace(/ü/g, 'u')
    .replace(/â/g, 'a').replace(/î/g, 'i').replace(/û/g, 'u')
    .replace(/[^a-z0-9.,']+/g, ' ').replace(/\s+/g, ' ').trim() + ' ';
}
export function marketId(ad) {
  const n = norm(ad);
  if (/ bim /.test(n) || n.includes(' bim')) return 'bim';
  if (n.includes('a101')) return 'a101';
  if (n.includes(' sok ') || n.includes(' sok market')) return 'sok';
  if (n.includes('migros')) return 'migros';
  if (n.includes('carrefour')) return 'carrefour';
  if (n.includes('tarim') || n.includes('kooperatif')) return 'tarim';
  if (n.includes('hakmar')) return 'hakmar';
  return null;
}
export function eslesir(baslik, e) {
  const n = norm(baslik);
  const var_ = (t) => (e.kelime ? n.includes(' ' + t + ' ') : n.includes(' ' + t));
  if (!e.icer.every((grup) => grup.some((t) => var_(norm(t).trim())))) return false;
  if ((e.haric || []).some((t) => n.includes(' ' + norm(t).trim()))) return false;
  return true;
}
const sayi = (s) => Number(String(s).replace(/\./g, '').replace(',', '.'));
// "38,50 ₺/lt" · "₺/kg" · "12,90 ₺/adet" · "45,00 ₺/100 g"
export function birimFiyattan(s, e) {
  const m = String(s || '').match(/([\d.]+,\d+|\d+(?:[.,]\d+)?)\s*(?:₺|tl)?\s*\/\s*(\d+(?:[.,]\d+)?)?\s*(kg|gr|g|lt|l|ml|cl|adet)\b/i);
  if (!m) return null;
  const v = sayi(m[1]); const q = m[2] ? sayi(m[2]) : 1; const u = m[3].toLowerCase();
  if (!(v > 0)) return null;
  if (u === 'kg') return v / q;
  if (u === 'g' || u === 'gr') return v / q * 1000;
  if (u === 'lt' || u === 'l') return v / q / (e.yogunluk || 1);
  if (u === 'ml') return v / q * 1000 / (e.yogunluk || 1);
  if (u === 'cl') return v / q * 100 / (e.yogunluk || 1);
  if (u === 'adet') return e.adetG ? v / q / e.adetG * 1000 : null;
  return null;
}
// "500 g" · "1 kg" · "1 lt" · "30 adet" · "10'lu" · "3x75 g"
export function miktarKg(s, baslik, e) {
  const t = norm((s || '') + ' ' + (baslik || ''));
  let m = t.match(/ (\d+)\s*x\s*(\d+(?:[.,]\d+)?)\s*(kg|gr|g|lt|l|ml) /);
  if (m) { const k = Number(m[1]); return miktarKg(String(k * sayi(m[2])) + ' ' + m[3], '', e); }
  m = t.match(/ (\d+(?:[.,]\d+)?)\s*(kg|gr|g|lt|l|ml|cl) /);
  if (m) {
    const v = sayi(m[1]); const u = m[2];
    if (u === 'kg') return v; if (u === 'g' || u === 'gr') return v / 1000;
    if (u === 'lt' || u === 'l') return v * (e.yogunluk || 1); if (u === 'ml') return v / 1000 * (e.yogunluk || 1); if (u === 'cl') return v / 100 * (e.yogunluk || 1);
  }
  m = t.match(/ (\d+)\s*(?:adet|'li|'lu|'lı|'lü|li|lu) /);
  if (m && e.adetG) return Number(m[1]) * e.adetG / 1000;
  return null;
}
export function urunKg(p, depo, e) {
  const u = birimFiyattan(depo.unitPrice, e);
  if (u) return u;
  const kg = miktarKg(p.refinedVolumeOrWeight, p.title, e);
  return kg ? depo.price / kg : null;
}
const medyan = (a) => { const s = [...a].sort((x, y) => x - y); const n = s.length; return n % 2 ? s[(n - 1) / 2] : (s[n / 2 - 1] + s[n / 2]) / 2; };
function refKg(g) { return g.dokme != null ? g.dokme : Math.min(...g.paket.map(([gr, tl]) => tl / gr * 1000)); }

// Bir arama sonucundan market başına fiyat
export function ozetle(icerik, e, ref) {
  const byM = {};
  for (const p of icerik || []) {
    if (!p || !eslesir(p.title, e)) continue;
    for (const d of p.productDepotInfoList || []) {
      const m = marketId(d.marketAdi); if (!m) continue;
      const kg = urunKg(p, d, e); if (!(kg > 0)) continue;
      if (kg < ref / 4 || kg > ref * 4) continue; // birim okuma hatası ya da alakasız ürün
      const k = byM[m] || (byM[m] = {});
      if (!k[p.id] || kg < k[p.id].kg) k[p.id] = { kg, urun: p.title, zaman: d.indexTime };
    }
  }
  const out = {};
  for (const [m, urunler] of Object.entries(byM)) {
    const list = Object.values(urunler).sort((a, b) => a.kg - b.kg).slice(0, 3);
    const kg = medyan(list.map((x) => x.kg));
    const orta = list[Math.floor((list.length - 1) / 2)];
    out[m] = { kg: Math.round(kg * 100) / 100, urun: orta.urun, n: Object.keys(urunler).length };
  }
  return out;
}

async function post(uc, govde) {
  for (let deneme = 0; deneme < 3; deneme++) {
    try {
      const r = await fetch(API + '/' + uc, { method: 'POST', headers: { 'content-type': 'application/json', 'user-agent': UA }, body: JSON.stringify(govde), signal: AbortSignal.timeout(15000) });
      if (r.status === 429 || r.status >= 500) { await bekle(5000 * (deneme + 1)); continue; }
      if (!r.ok) throw new Error(uc + ' HTTP ' + r.status);
      return await r.json();
    } catch (err) { if (deneme === 2) throw err; await bekle(3000); }
  }
  throw new Error(uc + ' başarısız');
}
const bekle = (ms) => new Promise((r) => setTimeout(r, ms));

export async function calistir() {
  const depolar = await post('nearest', { latitude: LAT, longitude: LON, distance: MESAFE });
  const depoIds = (Array.isArray(depolar) ? depolar : []).map((d) => d.id).filter(Boolean);
  if (!depoIds.length) throw new Error('Yakında market şubesi bulunamadı');
  const marketler = [...new Set(depolar.map((d) => marketId(d.marketName)).filter(Boolean))];
  const fiyat = {}; const rapor = [];
  for (const g of D.INGREDIENTS) {
    if (SADECE && !SADECE.includes(g.id)) continue;
    const e = ESLEME[g.id]; if (!e) continue;
    try {
      const r = await post('search', { keywords: e.ara, latitude: LAT, longitude: LON, distance: MESAFE, depots: depoIds, pages: 0, size: 50 });
      const o = ozetle(r && r.content, e, refKg(g));
      if (Object.keys(o).length) fiyat[g.id] = o;
      rapor.push(g.id + ': ' + (Object.keys(o).length ? Object.entries(o).map(([m, v]) => m + ' ' + v.kg).join(', ') : 'eşleşme yok'));
    } catch (err) { rapor.push(g.id + ': HATA ' + err.message); }
    await bekle(BEKLE);
  }
  const bugun = new Date().toISOString().slice(0, 10);
  const veri = { kaynak: 'Market Fiyatı (marketfiyati.org.tr) · TÜBİTAK BİLGEM', guncelleme: bugun, konum: KONUM_AD, marketler, fiyat };
  const bulunan = Object.keys(fiyat).length;
  // Çok az sonuç geldiyse (API değişmiş olabilir) eski dosyanın üzerine yazma
  if (bulunan < 15 && !SADECE && existsSync(CIKTI)) throw new Error('Yalnızca ' + bulunan + ' malzeme bulundu; eski fiyatlar korunuyor\n' + rapor.join('\n'));
  writeFileSync(CIKTI, JSON.stringify(veri, null, 1) + '\n');
  return { bulunan, rapor, marketler };
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  calistir().then((s) => { console.log(s.rapor.join('\n')); console.log('\n' + s.bulunan + ' malzeme · marketler: ' + s.marketler.join(', ')); })
    .catch((err) => { console.error(err.message); process.exit(1); });
}
