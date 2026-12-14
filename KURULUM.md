# FitSepet — yayına alma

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
Dosyaları değiştirince sürümü üç yerde birlikte artır: `sw.js` içindeki `SURUM` (ör. `fitsepet-1.8.5`), `app.js` başındaki `SURUM` ile `SURUM_TARIH`, ve `ayar.js` içindeki `surum`. Açık olan uygulamada üstte "Yeni sürüm hazır · Yenile" çıkar; dokununca yeni sürüm gelir.

## Bilinenler
- Market fiyatları tahminidir; okutulan fişler o telefonda fiyatları günceller.
- Fiş okuma ilk kullanımda okuma motorunu ve Türkçe dil paketini (yaklaşık 15 MB) jsDelivr'den indirir; sonra internetsiz çalışır.

