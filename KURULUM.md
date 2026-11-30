# FitSepet 1.0 — yayına alma

Bu klasör olduğu gibi yayınlanır: derleme adımı ya da sunucu kodu yok. Bütün veriler kullanıcının telefonunda tutulur.

## 1. GitHub Pages'e koy
1. GitHub'da `fitsepet` adında bir organizasyon aç (Bi Koltuk'taki gibi).
2. İçinde `fitsepet.github.io` adında **public** bir repo aç.
3. Bu klasörün içindekileri repo köküne yükle (`.nojekyll` dosyası dahil).
4. Repo › Settings › Pages › Source: `main` dalı, `/ (root)`.
5. Birkaç dakika sonra `https://fitsepet.github.io` açılır. Telefonda aç, “Ana ekrana ekle” ile kur.

Neden ayrı repo: Play Store uygulamasının adres çubuğunu gizlemesi için `/.well-known/assetlinks.json` dosyasının alan adının kökünde durması gerekiyor. `bikoltuk.github.io/fitsepet/` gibi bir alt klasörde bu dosya Bi Koltuk'unkiyle çakışır.

## 2. Play Store paketi (PWABuilder)
1. https://www.pwabuilder.com adresine `https://fitsepet.github.io` yaz, “Package for stores” › Android.
2. Package ID: `io.github.fitsepet.twa` · Uygulama adı: FitSepet · Kısa ad: FitSepet · Tema rengi `#16804A` · Arka plan `#FFFFFF`.
3. İndirilen zip içinden:
   - `.aab` dosyası → Play Console'a yüklenir.
   - `assetlinks.json` → bu repoda `.well-known/assetlinks.json` olarak yüklenir.
   - İmza anahtarı (`signing.keystore` ve şifreler) → güvenli bir yerde sakla; güncellemelerde aynı anahtar gerekir.

## 3. Play Console
- Mağaza metinleri ve form cevapları: `store/play-store-metni.md`
- Görseller: `store/play/` (simge `icons/play-icon-512.png`)
- Gizlilik politikası adresi: `https://fitsepet.github.io/gizlilik.html`

## Güncelleme
Dosyaları değiştirince `sw.js` içindeki `SURUM` değerini artır (ör. `fitsepet-1.0.2`). Kullanıcılar uygulamayı kapatıp açınca yeni sürüm gelir.

## Bilinenler
- Market fiyatları tahminidir; okutulan fişler o telefonda fiyatları günceller.
- Fiş okuma ilk kullanımda okuma motorunu ve Türkçe dil paketini (yaklaşık 15 MB) jsDelivr'den indirir; sonra internetsiz çalışır.

## Gerçek market fiyatları (Market Fiyatı · TÜBİTAK)
- `tools/fiyat-cek.mjs` her malzeme için marketfiyati.org.tr'de bir arama yapar; market başına en ucuz 3 uygun ürünün kg/L fiyat medyanını `fiyatlar.json`'a yazar. Eşleştirme kuralları `tools/marketfiyati-esleme.json` içinde.
- `.github/workflows/fiyat-guncelle.yml` bunu günde bir kez çalıştırır. **TÜBİTAK'tan kullanım izni gelene kadar kapalıdır**: izin gelince dosyadaki `schedule` ve `cron` satırlarının başındaki `#` kaldırılır.
- Uygulama `fiyatlar.json`'u okur; 14 günden eski veri kullanılmaz. Fiyatı gelen ürünlerde "gerçek fiyat" etiketi ve kaynak satırı görünür, diğerleri tahmini kalır.
- Testler: `node --test tools/test/fiyat-cek.test.mjs`
