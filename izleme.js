/* FitSepet izleme: hata raporu (Sentry) ve izinli kullanım istatistiği (PostHog)
 * - Kilo, boy, sağlık, bütçe, kiler ya da fiş içeriği hiçbir zaman gönderilmez; olaylar yalnızca ekran ve eylem adlarıdır.
 * - Hata raporu varsayılan açıktır, Ayarlar'dan kapatılır. Kullanım istatistiği yalnızca kullanıcı izin verirse açılır.
 * - Yalnızca yayındaki adreste (fitsepet.github.io, Android uygulaması dahil) çalışır; önizlemede ve testte kapalıdır.
 * - İki hizmet de Avrupa Birliği'ndeki sunucuları kullanır (Sentry: Almanya, PostHog: AB).
 */
(function (root) {
  const C = (root.FS_IZLEME_AYAR || {});
  const CANLI = !!C.adres && location.hostname === C.adres;
  const KEY = 'fitsepet.izin';
  const ANDROID = /^android-app:\/\//.test(document.referrer || '') || sessionStorage.getItem('fitsepet.twa') === '1';
  if (ANDROID) try { sessionStorage.setItem('fitsepet.twa', '1'); } catch (e) { /* yok */ }
  let izin = oku();
  const kuyruk = [];
  let phDurum = 'yok'; // yok | yukleniyor | hazir

  function oku() {
    try { const j = JSON.parse(localStorage.getItem(KEY) || '{}'); return { hata: j.hata !== false, istatistik: typeof j.istatistik === 'boolean' ? j.istatistik : null }; }
    catch (e) { return { hata: true, istatistik: null }; }
  }
  function yaz() { try { localStorage.setItem(KEY, JSON.stringify(izin)); } catch (e) { /* depolama kapalı */ } }
  function betik(src, onload) { const s = document.createElement('script'); s.src = src; s.async = true; s.crossOrigin = 'anonymous'; s.onload = onload; document.head.appendChild(s); }

  // ---------- Sentry: hata raporu ----------
  function sentryBaslat() {
    if (!CANLI || !izin.hata || !C.sentryLoader || root.Sentry) return;
    betik(C.sentryLoader, () => {
      if (!root.Sentry || !root.Sentry.onLoad) return;
      root.Sentry.onLoad(() => {
        root.Sentry.init({
          release: 'fitsepet@' + (C.surum || ''),
          environment: ANDROID ? 'android' : 'web',
          sendDefaultPii: false,
          // yalnızca hata: performans izleme ve ekran kaydı (replay) kesin kapalı
          tracesSampleRate: 0,
          replaysSessionSampleRate: 0,
          replaysOnErrorSampleRate: 0,
          integrations: (liste) => liste.filter((i) => !/Replay|BrowserTracing|Feedback/i.test(i.name)),
          beforeSendTransaction: () => null,
          // konsol ve yazı alanı izleri gönderilmez (kişisel bilgi içerebilir)
          beforeBreadcrumb: (b) => (b && (b.category === 'console' || b.category === 'ui.input') ? null : b),
          beforeSend: (ev) => { if (!izin.hata) return null; if (ev.request) { delete ev.request.cookies; if (ev.request.url) ev.request.url = ev.request.url.split('?')[0]; } if (ev.user) delete ev.user.ip_address; return ev; }
        });
      });
    });
  }
  function hata(err, baglam) {
    if (!CANLI || !izin.hata) return;
    try { if (root.Sentry && root.Sentry.captureException) root.Sentry.captureException(err, baglam ? { tags: baglam } : undefined); } catch (e) { /* sessiz */ }
  }

  // ---------- PostHog: izinli kullanım istatistiği ----------
  function phBaslat() {
    if (!CANLI || izin.istatistik !== true || !C.phToken || phDurum !== 'yok') return;
    phDurum = 'yukleniyor';
    betik(C.phHost.replace('.i.posthog.com', '-assets.i.posthog.com') + '/static/array.js', () => {
      if (!root.posthog || !root.posthog.init) { phDurum = 'yok'; return; }
      root.posthog.init(C.phToken, {
        api_host: C.phHost,
        defaults: C.phDefaults,
        persistence: 'localStorage',
        autocapture: false,
        capture_pageview: false,
        capture_pageleave: false,
        disable_session_recording: true,
        disable_surveys: true,
        advanced_disable_flags: true,
        capture_exceptions: false,
        mask_all_text: true,
        person_profiles: 'never',
        loaded: (ph) => {
          phDurum = 'hazir';
          ph.register({ uygulama_surum: C.surum || '', kanal: ANDROID ? 'android' : 'web' });
          while (kuyruk.length) { const [a, o] = kuyruk.shift(); ph.capture(a, o); }
        }
      });
    });
  }
  // yalnızca izin verildiyse; özellikler kişisel veri içermemeli (sayılar ve sabit etiketler)
  function olay(ad, ozellik) {
    if (!CANLI || izin.istatistik !== true) return;
    const o = Object.assign({}, ozellik || {});
    if (phDurum === 'hazir' && root.posthog) root.posthog.capture(ad, o);
    else if (kuyruk.length < 50) { kuyruk.push([ad, o]); phBaslat(); }
  }

  function ayarla(tur, deger) {
    if (tur === 'hata') {
      izin.hata = !!deger; yaz();
      if (izin.hata) sentryBaslat(); else if (root.Sentry && root.Sentry.close) try { root.Sentry.close(); } catch (e) { /* yok */ }
    } else if (tur === 'istatistik') {
      izin.istatistik = !!deger; yaz();
      if (izin.istatistik) { if (root.posthog && root.posthog.opt_in_capturing && phDurum === 'hazir') root.posthog.opt_in_capturing(); else phBaslat(); }
      else { kuyruk.length = 0; if (root.posthog && root.posthog.opt_out_capturing && phDurum === 'hazir') root.posthog.opt_out_capturing(); }
    }
  }

  // hata yakalayıcı hemen kurulur (açılıştaki hatalar da gelsin); istatistik kütüphanesi sayfa yüklendikten sonra
  sentryBaslat();
  if (document.readyState === 'complete') setTimeout(phBaslat, 0); else root.addEventListener('load', () => setTimeout(phBaslat, 0));

  root.FSIZ = { canli: CANLI, olay, hata, ayarla, izin: () => Object.assign({}, izin), soruldu: () => izin.istatistik !== null };
})(typeof self !== 'undefined' ? self : this);
