/* FitSepet servis çalışanı
 * - Uygulama dosyaları sürümlü önbellekte: internetsiz açılır.
 * - Sayfa (navigasyon) önce ağdan, olmazsa önbellekten: yeni sürüm internet varken hemen gelir.
 * - Yazı tipleri ve fiş okuma motoru (jsDelivr) ilk kullanımda önbelleğe alınır.
 * Yeni sürüm yayınlarken yalnızca SURUM'u artır.
 */
const SURUM = 'fitsepet-1.6.0';
const RUNTIME = 'fitsepet-runtime-1';
const SHELL = ['./', 'index.html', 'app.js', 'engine.js', 'ayar.js', 'izleme.js', 'data.js', 'fotolar.js', 'ocr.js', 'havuz.js', 'egzersiz.js', 'manifest.webmanifest', 'gizlilik.html',
  'icons/icon-192.png', 'icons/icon-512.png', 'icons/maskable-512.png', 'icons/favicon-64.png', 'icons/apple-touch-icon.png'];

self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(SURUM).then((c) => c.addAll(SHELL)).then(() => self.skipWaiting()));
});

self.addEventListener('activate', (e) => {
  e.waitUntil(caches.keys().then((keys) => Promise.all(keys.filter((k) => k !== SURUM && k !== RUNTIME && k.startsWith('fitsepet-')).map((k) => caches.delete(k))))
    .then(() => self.clients.claim()));
});

self.addEventListener('fetch', (e) => {
  const req = e.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);

  // Sayfa: önce ağ
  if (req.mode === 'navigate') {
    e.respondWith(fetch(req).then((res) => { const copy = res.clone(); caches.open(SURUM).then((c) => c.put('index.html', copy)); return res; })
      .catch(() => caches.match('index.html')));
    return;
  }

  // Günlük fiyat dosyası: önce ağ (yeni fiyat hemen gelsin), internet yoksa son kopya
  if (url.origin === self.location.origin && url.pathname.endsWith('/fiyatlar.json')) {
    e.respondWith(fetch(req).then((res) => { if (res.ok) { const copy = res.clone(); caches.open(RUNTIME).then((c) => c.put(req, copy)); } return res; })
      .catch(() => caches.match(req)));
    return;
  }

  // Kendi dosyalarımız: önbellek, arkada güncelle
  if (url.origin === self.location.origin) {
    e.respondWith(caches.match(req).then((hit) => {
      const net = fetch(req).then((res) => { if (res.ok) { const copy = res.clone(); caches.open(SURUM).then((c) => c.put(req, copy)); } return res; }).catch(() => hit);
      return hit || net;
    }));
    return;
  }

  // Yazı tipleri ve OCR motoru: önbellekte varsa oradan
  if (/fonts\.(googleapis|gstatic)\.com$/.test(url.hostname) || url.hostname === 'cdn.jsdelivr.net' || url.hostname === 'images.unsplash.com') {
    e.respondWith(caches.open(RUNTIME).then((c) => c.match(req).then((hit) => hit || fetch(req).then((res) => { if (res.ok || res.type === 'opaque') c.put(req, res.clone()); return res; }))));
  }
});
