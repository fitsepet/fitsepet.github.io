/* FitSepet tarif fotoğrafları (Unsplash)
 * KURAL: Fotoğrafta tarifte olmayan bir malzeme görünmemeli (ör. yumurtasız tarife yumurtalı fotoğraf yok).
 * Her fotoğraf tek tek gözle kontrol edildi; uymayan tariflerde tabak çizimi kalır.
 * Unsplash kuralları: görsel Unsplash sunucusundan gösterilir (ixid ile), fotoğrafçı ve Unsplash adı bağlantılı olarak yazılır.
 * p: fotoğraf yolu, x: ixid, ad: fotoğrafçı, k: Unsplash kullanıcı adı
 */
(function (root) {
  const F = {
    mercimekcorbasi: { p: 'photo-1741026079032-7cb660e44bad', x: 'M3wxMDE3MjIwfDB8MXxzZWFyY2h8Mnx8dHVya2lzaCUyMGxlbnRpbCUyMHNvdXB8ZW58MHwwfHx8MTc5NjQwNzg4NXwy', ad: 'Markus Winkler', k: 'markuswinkler' },
    cilbir: { p: 'photo-1715194288597-cd4df523776e', x: 'M3wxMDE3MjIwfDB8MXxzZWFyY2h8M3x8bWVuZW1lbiUyMHR1cmtpc2glMjBzY3JhbWJsZWQlMjBlZ2dzJTIwdG9tYXRvfGVufDB8MHx8fDE3OTY0MDgwMDJ8Mg', ad: 'Alexandra Tran', k: 'alexgoesglobal' },
    bolonez: { p: 'photo-1598866594230-a7c12756260f', x: 'M3wxMDE3MjIwfDB8MXxzZWFyY2h8Mnx8c3BhZ2hldHRpJTIwYm9sb2duZXNlfGVufDB8MHx8fDE3OTY0MDc5MDF8Mg', ad: 'Danijela Prijovic', k: 'dacakockica' },
    napolitenmakarna: { p: 'photo-1713561058969-793049b01712', x: 'M3wxMDE3MjIwfDB8MXxzZWFyY2h8M3x8c3BhZ2hldHRpJTIwdG9tYXRvJTIwc2F1Y2UlMjBiYXNpbHxlbnwwfDB8fHwxNzk2NDE5NzczfDI', ad: 'Mandy Bourke', k: 'myshegotripped' },
    avokadotost: { p: 'photo-1588137378633-dea1336ce1e2', x: 'M3wxMDE3MjIwfDB8MXxzZWFyY2h8MXx8YXZvY2FkbyUyMHRvYXN0fGVufDB8MHx8fDE3OTY0MTk3NzJ8Mg', ad: 'Doug Bagg', k: 'dougbagg_' },
    avokadoyumurta: { p: 'photo-1541519227354-08fa5d50c44d', x: 'M3wxMDE3MjIwfDB8MXxzZWFyY2h8Mnx8YXZvY2FkbyUyMHRvYXN0JTIwZWdnfGVufDB8MHx8fDE3OTY0MDc5MDF8Mg', ad: 'Wesual Click', k: 'wesual' },
    tavuksis: { p: 'photo-1705359573325-f2006d5e459f', x: 'M3wxMDE3MjIwfDB8MXxzZWFyY2h8MXx8Y2hpY2tlbiUyMHNoaXNoJTIwa2ViYWIlMjBza2V3ZXJzfGVufDB8MHx8fDE3OTY0MDc5MDF8Mg', ad: 'Mihir Sabnis', k: 'wkndbassist' },
    smoothie: { p: 'photo-1712056407284-c1eda76e7bcd', x: 'M3wxMDE3MjIwfDB8MXxzZWFyY2h8MXx8YmFuYW5hJTIwb2F0JTIwc21vb3RoaWUlMjBnbGFzc3xlbnwwfDB8fHwxNzk2NDA4MDAyfDI', ad: 'Elena Leya', k: 'foodistika' },
    evburger: { p: 'photo-1594212699903-ec8a3eca50f5', x: 'M3wxMDE3MjIwfDB8MXxzZWFyY2h8MXx8YnVyZ2VyJTIwYW5kJTIwZnJpZXMlMjBob21lbWFkZXxlbnwwfDB8fHwxNzk2NDA3OTAxfDI', ad: 'Mike', k: 'omaha' }
  };
  const UTM = 'utm_source=fitsepet&utm_medium=referral';
  function url(f, w, h) { return 'https://images.unsplash.com/' + f.p + '?ixid=' + f.x + '&ixlib=rb-4.1.0&auto=format&fit=crop&w=' + w + '&h=' + h + '&q=70'; }
  function profil(f) { return 'https://unsplash.com/@' + f.k + '?' + UTM; }
  root.FS_FOTO = { F, url, profil, unsplash: 'https://unsplash.com/?' + UTM, var: (id) => !!F[id], al: (id) => F[id] || null };
})(typeof self !== 'undefined' ? self : this);
