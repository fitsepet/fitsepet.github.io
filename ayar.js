/* FitSepet bağlantı ayarları
 * Ortak fiyat havuzu (Supabase). url ya da anon boşsa havuz kapalıdır, uygulama yalnızca telefondaki verilerle çalışır.
 * anon anahtarı tarayıcıda görünmek üzere tasarlanmıştır; ne yapılabileceğini veritabanındaki kurallar sınırlar
 * (yalnızca fiyat ekleme ve ortak fiyat özetini okuma).
 */
self.FS_HAVUZ_AYAR = { url: '', anon: '', surum: '1.2' };

/* Hata raporu ve izinli kullanım istatistiği (izleme.js). Bu anahtarlar da tarayıcıda görünmek üzere tasarlanmıştır:
 * yalnızca olay göndermeye yarar, veri okuyamaz. adres dışındaki her yerde (önizleme, test) izleme kapalıdır.
 */
self.FS_IZLEME_AYAR = {
  adres: 'fitsepet.github.io',
  surum: '1.8.3',
  sentryLoader: 'https://js-de.sentry-cdn.com/382e4cbaf9d021ab56f1e72ad08074c5.min.js',
  phToken: 'phc_zNsuUcNYNb9pUSkQJigh6EqYnxdHaTapUWfveUwmz49N',
  phHost: 'https://eu.i.posthog.com',
  phDefaults: '2026-08-30'
};
