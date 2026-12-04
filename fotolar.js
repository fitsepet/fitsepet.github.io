/* FitSepet tarif fotoğrafları (Unsplash)
 * Yalnızca tarifle gerçekten örtüşen fotoğraflar eklendi; olmayan tariflerde tabak çizimi kalır.
 * Unsplash kuralları: görsel Unsplash sunucusundan gösterilir (ixid ile), fotoğrafçı ve Unsplash adı bağlantılı olarak yazılır.
 * p: fotoğraf yolu, x: ixid, ad: fotoğrafçı, k: Unsplash kullanıcı adı
 */
(function (root) {
  const F = {
    mercimekcorbasi: { p: 'photo-1741026079032-7cb660e44bad', x: 'M3wxMDE3MjIwfDB8MXxzZWFyY2h8Mnx8dHVya2lzaCUyMGxlbnRpbCUyMHNvdXB8ZW58MHwwfHx8MTc5NjQwNzg4NXwy', ad: 'Markus Winkler', k: 'markuswinkler' },
    ezogelin: { p: 'photo-1773958731765-122d692891a6', x: 'M3wxMDE3MjIwfDB8MXxzZWFyY2h8MXx8dHVya2lzaCUyMGxlbnRpbCUyMHNvdXB8ZW58MHwwfHx8MTc5NjQwNzg4NXwy', ad: 'Cemrecan Yurtman', k: 'cmrcn_' },
    cilbir: { p: 'photo-1715194288597-cd4df523776e', x: 'M3wxMDE3MjIwfDB8MXxzZWFyY2h8M3x8bWVuZW1lbiUyMHR1cmtpc2glMjBzY3JhbWJsZWQlMjBlZ2dzJTIwdG9tYXRvfGVufDB8MHx8fDE3OTY0MDgwMDJ8Mg', ad: 'Alexandra Tran', k: 'alexgoesglobal' },
    menemen: { p: 'photo-1759216280661-e785edc3922e', x: 'M3wxMDE3MjIwfDB8MXxzZWFyY2h8NHx8bWVuZW1lbiUyMHR1cmtpc2glMjBzY3JhbWJsZWQlMjBlZ2dzJTIwdG9tYXRvfGVufDB8MHx8fDE3OTY0MDgwMDJ8Mg', ad: 'Raamin ka', k: 'raaminka' },
    yulaflapasi: { p: 'photo-1598259298632-e785684cfa90', x: 'M3wxMDE3MjIwfDB8MXxzZWFyY2h8MXx8b2F0bWVhbCUyMGJhbmFuYSUyMHdhbG51dHN8ZW58MHwwfHx8MTc5NjQwNzg4NHwy', ad: 'Yente Van Eynde', k: 'yente95' },
    kahvaltitabagi: { p: 'photo-1661685452870-e89b6e8c14fa', x: 'M3wxMDE3MjIwfDB8MXxzZWFyY2h8MXx8dHVya2lzaCUyMGJyZWFrZmFzdHxlbnwwfDB8fHwxNzk2NDA3ODg1fDI', ad: 'Igor Sporynin', k: 'igorharrier' },
    tahinpekmez: { p: 'photo-1633040243823-6bf8d4edb0ec', x: 'M3wxMDE3MjIwfDB8MXxzZWFyY2h8Mnx8dHVya2lzaCUyMGJyZWFrZmFzdHxlbnwwfDB8fHwxNzk2NDA3ODg1fDI', ad: 'Ömer Haktan Bulut', k: 'omerhaktan' },
    bolonez: { p: 'photo-1598866594230-a7c12756260f', x: 'M3wxMDE3MjIwfDB8MXxzZWFyY2h8Mnx8c3BhZ2hldHRpJTIwYm9sb2duZXNlfGVufDB8MHx8fDE3OTY0MDc5MDF8Mg', ad: 'Danijela Prijovic', k: 'dacakockica' },
    napolitenmakarna: { p: 'photo-1622973536968-3ead9e780960', x: 'M3wxMDE3MjIwfDB8MXxzZWFyY2h8MXx8c3BhZ2hldHRpJTIwYm9sb2duZXNlfGVufDB8MHx8fDE3OTY0MDc5MDF8Mg', ad: 'Homescreenify', k: 'homescreenify' },
    avokadotost: { p: 'photo-1613769049987-b31b641f25b1', x: 'M3wxMDE3MjIwfDB8MXxzZWFyY2h8MXx8YXZvY2FkbyUyMHRvYXN0JTIwZWdnfGVufDB8MHx8fDE3OTY0MDc5MDF8Mg', ad: 'David B Townsend', k: 'dbtownsend' },
    avokadoyumurta: { p: 'photo-1541519227354-08fa5d50c44d', x: 'M3wxMDE3MjIwfDB8MXxzZWFyY2h8Mnx8YXZvY2FkbyUyMHRvYXN0JTIwZWdnfGVufDB8MHx8fDE3OTY0MDc5MDF8Mg', ad: 'Wesual Click', k: 'wesual' },
    tavuksis: { p: 'photo-1705359573325-f2006d5e459f', x: 'M3wxMDE3MjIwfDB8MXxzZWFyY2h8MXx8Y2hpY2tlbiUyMHNoaXNoJTIwa2ViYWIlMjBza2V3ZXJzfGVufDB8MHx8fDE3OTY0MDc5MDF8Mg', ad: 'Mihir Sabnis', k: 'wkndbassist' },
    karniyarik: { p: 'photo-1782878906030-a1c4b89aefab', x: 'M3wxMDE3MjIwfDB8MXxzZWFyY2h8MXx8c3R1ZmZlZCUyMGVnZ3BsYW50JTIwbWluY2VkJTIwbWVhdHxlbnwwfDB8fHwxNzk2NDA4MDAyfDI', ad: 'Chris Christou', k: 'chrischristou' },
    cacik: { p: 'photo-1777199264017-84af9308a41f', x: 'M3wxMDE3MjIwfDB8MXxzZWFyY2h8MXx8dHphdHppa2klMjBjdWN1bWJlciUyMHlvZ3VydCUyMGJvd2x8ZW58MHwwfHx8MTc5NjQwODAwMnwy', ad: 'Arne Buss', k: 'arnedaman' },
    smoothie: { p: 'photo-1712056407284-c1eda76e7bcd', x: 'M3wxMDE3MjIwfDB8MXxzZWFyY2h8MXx8YmFuYW5hJTIwb2F0JTIwc21vb3RoaWUlMjBnbGFzc3xlbnwwfDB8fHwxNzk2NDA4MDAyfDI', ad: 'Elena Leya', k: 'foodistika' },
    evburger: { p: 'photo-1594212699903-ec8a3eca50f5', x: 'M3wxMDE3MjIwfDB8MXxzZWFyY2h8MXx8YnVyZ2VyJTIwYW5kJTIwZnJpZXMlMjBob21lbWFkZXxlbnwwfDB8fHwxNzk2NDA3OTAxfDI', ad: 'Mike', k: 'omaha' }
  };
  const UTM = 'utm_source=fitsepet&utm_medium=referral';
  function url(f, w, h) { return 'https://images.unsplash.com/' + f.p + '?ixid=' + f.x + '&ixlib=rb-4.1.0&auto=format&fit=crop&w=' + w + '&h=' + h + '&q=70'; }
  function profil(f) { return 'https://unsplash.com/@' + f.k + '?' + UTM; }
  root.FS_FOTO = { F, url, profil, unsplash: 'https://unsplash.com/?' + UTM, var: (id) => !!F[id], al: (id) => F[id] || null };
})(typeof self !== 'undefined' ? self : this);
