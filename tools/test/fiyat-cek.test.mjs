import test from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import { readFileSync, rmSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { eslesir, birimFiyattan, miktarKg, marketId, ozetle } from '../fiyat-cek.mjs';
import { createRequire } from 'node:module';
const require = createRequire(import.meta.url);
const E = require('../marketfiyati-esleme.json');

const depo = (m, price, unitPrice) => ({ depotId: m + '-1', depotName: 'Şube', price, unitPrice, marketAdi: m, percentage: 0, longitude: 32.8, latitude: 39.9, indexTime: '30.11.2026 09:00' });
const urun = (id, title, rvw, depolar) => ({ id, title, brand: 'X', imageUrl: '', refinedQuantityUnit: null, refinedVolumeOrWeight: rvw, categories: [], productDepotInfoList: depolar });

test('eşleşme ve elemeler', () => {
  assert.ok(eslesir('Pınar Yarım Yağlı Süt 1 Lt', E.sut));
  assert.ok(!eslesir('Ülker Sütlü Çikolata 80 g', E.sut));
  assert.ok(!eslesir('Muzlu Süt 200 ml', E.sut));
  assert.ok(eslesir('Piliç Göğüs Fileto kg', E.tavukgogus));
  assert.ok(!eslesir('Piliç Göğüs Füme Dilimli 100 g', E.tavukgogus));
  assert.ok(eslesir('Yumurta 30lu L Boy', E.yumurta));
  assert.ok(!eslesir('Yumurtalı Erişte 500 g', E.yumurta));
  assert.ok(!eslesir('Bal Kabağı kg', E.bal));
  assert.ok(eslesir('Balparmak Çiçek Balı 450 g', E.bal));
  assert.ok(eslesir('Erikli Doğal Kaynak Suyu 5 Lt', E.su));
  assert.ok(!eslesir('Cappy Portakal Suyu 1 L', E.su));
  assert.ok(!eslesir('Narenciye Karışık kg', E.nar));
  assert.ok(eslesir('Nar kg', E.nar));
  assert.ok(eslesir('Duru Kırmızı Mercimek 1 kg', E.kmercimek));
  assert.ok(!eslesir('Kırmızı Mercimek Çorbası 70 g', E.kmercimek));
  assert.ok(eslesir('Dana Bonfile kg', E.bonfile));
  assert.ok(!eslesir('Piliç But Bonfile kg', E.bonfile));
  assert.ok(eslesir('Bağdat Tatlı Toz Kırmızı Biber 80 g', E.tozbiber));
  assert.ok(!eslesir('Bağdat Toz Karabiber 50 g', E.tozbiber));
  assert.ok(eslesir('Kikkoman Soya Sosu 250 ml', E.soyasosu));
  assert.ok(!eslesir('Soya Fasulyesi 500 g', E.soyasosu));
  assert.ok(eslesir('Kuzu Pirzola kg', E.kuzupirzola));
  assert.ok(!eslesir('Hindi Göğüs Füme 100 g', E.hindigogus));
  assert.ok(eslesir('Tat Biber Salçası Tatlı 650 g', E.bibersalca));
  assert.ok(!eslesir('Tat Domates Salçası 830 g', E.bibersalca));
});
test('birim fiyat ve miktar', () => {
  assert.equal(birimFiyattan('38,50 ₺/lt', E.sut), 38.5);
  assert.equal(Math.round(birimFiyattan('310,00 ₺/lt', E.zeytinyagi)), 337);
  assert.equal(birimFiyattan('45,00 ₺/kg', E.patates), 45);
  assert.equal(Math.round(birimFiyattan('6,50 ₺/adet', E.yumurta)), 118);
  assert.equal(birimFiyattan('12,90 ₺/100 g', E.karabiber), 129);
  assert.equal(miktarKg('500 g', '', E.makarna), 0.5);
  assert.equal(Math.round(miktarKg(null, 'Ayçiçek Yağı 5 L', E.aycicek) * 1000) / 1000, 4.6);
  assert.equal(miktarKg('', "Yumurta 30'lu", E.yumurta), 1.65);
  assert.equal(miktarKg('', 'Ton Balığı 3x75 g', E.ton), 0.225);
  assert.equal(miktarKg('2,5 kg', '', E.pirinc), 2.5);
  assert.equal(marketId('bim'), 'bim'); assert.equal(marketId('ŞOK'), 'sok'); assert.equal(marketId('tarim_kredi'), 'tarim'); assert.equal(marketId('CarrefourSA'), 'carrefour');
});
test('özet: en ucuz 3 ürünün medyanı, aykırılar dışarıda', () => {
  const o = ozetle([
    urun('1', 'Süt 1 L', '1 lt', [depo('bim', 40, '40,00 ₺/lt'), depo('a101', 42, '42,00 ₺/lt')]),
    urun('2', 'Tam Yağlı Süt 1 L', '1 lt', [depo('bim', 44, '44,00 ₺/lt')]),
    urun('3', 'Laktozsuz Süt 1 L', '1 lt', [depo('bim', 60, '60,00 ₺/lt')]),
    urun('4', 'Süt 1 L', '1 lt', [depo('bim', 48, '48,00 ₺/lt')]),
    urun('5', 'Süt 1 L', '1 lt', [depo('bim', 0.5, '0,50 ₺/lt')]),
    urun('6', 'Sütlü Çikolata', '80 g', [depo('bim', 20, '250,00 ₺/kg')])
  ], E.sut, 46);
  assert.deepEqual(Object.keys(o).sort(), ['a101', 'bim']);
  assert.equal(o.bim.kg, 44); assert.equal(o.bim.n, 3); assert.equal(o.a101.kg, 42);
});

test('uçtan uca: sahte API ile fiyatlar.json', async () => {
  const istekler = [];
  const srv = http.createServer((req, res) => {
    let b = ''; req.on('data', (c) => { b += c; }); req.on('end', () => {
      const j = JSON.parse(b || '{}'); istekler.push([req.url, j]);
      res.setHeader('content-type', 'application/json');
      if (req.url.endsWith('/nearest')) return res.end(JSON.stringify([{ id: 'bim-U1', marketName: 'bim', sellerName: 'x', location: { lon: 0, lat: 0 }, distance: 100 }, { id: 'a101-G1', marketName: 'a101', sellerName: 'y', location: { lon: 0, lat: 0 }, distance: 200 }]));
      if (req.url.endsWith('/search')) {
        const k = j.keywords;
        const c = k === 'yumurta' ? [urun('y1', "Yumurta 30'lu", '30 adet', [depo('bim', 189, '6,30 ₺/adet'), depo('a101', 195, '6,50 ₺/adet')])]
          : k === 'kırmızı mercimek' ? [urun('m1', 'Kırmızı Mercimek 1 kg', '1 kg', [depo('bim', 55, '55,00 ₺/kg')]), urun('m2', 'Kırmızı Mercimek Çorbası', '70 g', [depo('bim', 15, '214,00 ₺/kg')])]
          : [];
        return res.end(JSON.stringify({ numberOfFound: c.length, searchResultType: 1, content: c }));
      }
      res.statusCode = 404; res.end('{}');
    });
  });
  await new Promise((r) => srv.listen(0, '127.0.0.1', r));
  const port = srv.address().port; const out = '/tmp/fiyatlar-test.json'; rmSync(out, { force: true });
  try {
    const cikti = await new Promise((resolve, reject) => {
      import('node:child_process').then(({ execFile }) => execFile('node', ['tools/fiyat-cek.mjs'], { env: { ...process.env, MF_API: 'http://127.0.0.1:' + port + '/api/v2', BEKLE_MS: '0', CIKTI: out, SADECE: 'yumurta,kmercimek,sut' } }, (err, so, se) => err ? reject(new Error(se || err.message)) : resolve(so)));
    });
    const v = JSON.parse(readFileSync(out, 'utf8'));
    assert.equal(v.fiyat.yumurta.bim.kg, Math.round(6.3 / 55 * 1000 * 100) / 100);
    assert.equal(v.fiyat.kmercimek.bim.kg, 55);
    assert.ok(!v.fiyat.sut);
    assert.deepEqual(v.marketler.sort(), ['a101', 'bim']);
    assert.ok(/Market Fiyatı/.test(v.kaynak));
    const ara = istekler.filter(([u]) => u.endsWith('/search'));
    assert.equal(ara.length, 3); assert.deepEqual(ara[0][1].depots, ['bim-U1', 'a101-G1']);
    assert.match(cikti, /yumurta: bim/);
  } finally { srv.close(); }
});
