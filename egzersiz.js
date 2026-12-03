/* FitSepet — antrenman modülü
 * 1) Hareket kütüphanesi (salon / ev, ekipman, kaslar, güvenlik etiketleri, nasıl yapılır)
 * 2) Animasyon motoru: özgün çubuk figür, anahtar pozlar + 2 kemikli IK, SVG, tek requestAnimationFrame döngüsü
 * 3) Haftalık program üretici: yer (salon/ev/karma, gün bazında değiştirilebilir), gün sayısı, süre, seviye, hedef, ağrılar
 * Koordinatlar: x sağa, y yukarı; zemin y=10. SVG'ye çizerken y = 150 - y.
 */
(function (root) {
  'use strict';
  const L = { torso: 34, thigh: 26, shin: 25, foot: 9, up: 18, fore: 17, neck: 5, head: 8.5 };
  const G = 13; // ayak bileği zemin yüksekliği
  const rad = (a) => (a * Math.PI) / 180;
  const dir = (a) => [Math.cos(rad(a)), Math.sin(rad(a))];
  const add = (p, v, k) => [p[0] + v[0] * (k == null ? 1 : k), p[1] + v[1] * (k == null ? 1 : k)];
  const lerp = (a, b, t) => a + (b - a) * t;
  const lerpA = (a, b, t) => { let d = ((b - a + 540) % 360) - 180; return a + d * t; };
  const lerpP = (a, b, t) => [lerp(a[0], b[0], t), lerp(a[1], b[1], t)];
  const ease = (t) => (t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2);

  function ik(rootP, target, a, b, s) {
    const dx = target[0] - rootP[0], dy = target[1] - rootP[1];
    let d = Math.hypot(dx, dy); const base = Math.atan2(dy, dx);
    d = Math.max(Math.abs(a - b) + 0.01, Math.min(a + b - 0.01, d));
    const c = Math.max(-1, Math.min(1, (a * a + d * d - b * b) / (2 * a * d)));
    const al = Math.acos(c) * (s || 1);
    const j = [rootP[0] + a * Math.cos(base + al), rootP[1] + a * Math.sin(base + al)];
    const e = [rootP[0] + d * Math.cos(base), rootP[1] + d * Math.sin(base)];
    return [j, e];
  }

  // ---------- poz çözümü ----------
  // kf: { hip:[x,y], t: gövde açısı, L:{n,f}, A:{n,f}, v:'yan'|'on' }
  // bacak/kol: {a:[a1,a2]} ileri kinematik · {to:[x,y]} mutlak hedef · {rs:[dx,dy]} omuza göre · {rh:[dx,dy]} kalçaya göre · s: büküm yönü · ft: ayak açısı
  function roots(kf, view) {
    const sh = add(kf.hip, dir(kf.t), L.torso);
    if (view === 'on') {
      const px = dir(kf.t - 90); // gövdeye dik (sağ)
      return { sh, hipN: add(kf.hip, px, 6), hipF: add(kf.hip, px, -6), shN: add(sh, px, 11), shF: add(sh, px, -11) };
    }
    return { sh, hipN: kf.hip, hipF: [kf.hip[0] - 1.5, kf.hip[1]], shN: sh, shF: [sh[0] - 1.5, sh[1]] };
  }
  function limbTarget(spec, rootP, sh, hip, l1, l2) {
    // k: uzunluk çarpanı (öne/arkaya uzanan uzvun izdüşümü; eksi değer karşı tarafa geçer)
    if (spec.a) { const k = spec.k || [1, 1]; const j = add(rootP, dir(spec.a[0]), l1 * k[0]); return { j, e: add(j, dir(spec.a[1]), l2 * k[1]), fk: true }; }
    const tg = spec.to ? spec.to : spec.rs ? add(sh, spec.rs) : add(hip, spec.rh);
    return { tg };
  }
  function solveLimb(spec, rootP, sh, hip, l1, l2, sDef) {
    const r = limbTarget(spec, rootP, sh, hip, l1, l2);
    if (r.fk) return [r.j, r.e];
    return ik(rootP, r.tg, l1, l2, spec.s || sDef);
  }
  function defS(view, kind, side) {
    if (view === 'on') return kind === 'L' ? (side === 'n' ? 1 : -1) : (side === 'n' ? -1 : 1);
    return kind === 'L' ? 1 : -1;
  }
  function solve(kf, view) {
    const R = roots(kf, view); const out = { hip: kf.hip, sh: R.sh, L: {}, A: {} };
    for (const k of ['n', 'f']) {
      const ls = kf.L[k], as = kf.A[k];
      const [kn, an] = solveLimb(ls, k === 'n' ? R.hipN : R.hipF, R.sh, kf.hip, L.thigh, L.shin, defS(view, 'L', k));
      const toe = view === 'on' ? add(an, [k === 'n' ? 5 : -5, -1]) : add(an, dir(ls.ft == null ? 0 : ls.ft), L.foot);
      out.L[k] = { r: k === 'n' ? R.hipN : R.hipF, j: kn, e: an, toe };
      const [el, wr] = solveLimb(as, k === 'n' ? R.shN : R.shF, R.sh, kf.hip, L.up, L.fore, defS(view, 'A', k));
      out.A[k] = { r: k === 'n' ? R.shN : R.shF, j: el, e: wr };
    }
    out.head = add(R.sh, dir(kf.t + (kf.hd || 0)), L.neck + L.head);
    return out;
  }
  function endOf(spec, kf, view, kind, side) {
    const R = roots(kf, view); const rootP = kind === 'L' ? (side === 'n' ? R.hipN : R.hipF) : (side === 'n' ? R.shN : R.shF);
    const l1 = kind === 'L' ? L.thigh : L.up, l2 = kind === 'L' ? L.shin : L.fore;
    return solveLimb(spec, rootP, R.sh, kf.hip, l1, l2, defS(view, kind, side))[1];
  }
  function blend(a, b, t, view) {
    const kf = { hip: lerpP(a.hip, b.hip, t), t: lerpA(a.t, b.t, t), hd: lerp(a.hd || 0, b.hd || 0, t), L: {}, A: {} };
    for (const kind of ['L', 'A']) for (const side of ['n', 'f']) {
      const sa = a[kind][side], sb = b[kind][side];
      if (sa.a && sb.a) { const ka = sa.k || [1, 1], kb = sb.k || [1, 1]; kf[kind][side] = { a: [lerpA(sa.a[0], sb.a[0], t), lerpA(sa.a[1], sb.a[1], t)], k: [lerp(ka[0], kb[0], t), lerp(ka[1], kb[1], t)], ft: lerp(sa.ft || 0, sb.ft || 0, t) }; }
      else {
        const ea = endOf(sa, a, view, kind, side), eb = endOf(sb, b, view, kind, side);
        kf[kind][side] = { to: lerpP(ea, eb, t), s: (t < 0.5 ? sa.s : sb.s) || sb.s || sa.s, ft: lerp(sa.ft || 0, sb.ft || 0, t) };
      }
    }
    return kf;
  }

  // ---------- hazır pozlar ----------
  const armsDown = { n: { a: [-96, -92] }, f: { a: [-84, -88] } };
  const stand = (x, ex) => Object.assign({ hip: [x, 64], t: 90, L: { n: { to: [x + 3, G] }, f: { to: [x - 1, G] } }, A: armsDown }, ex || {});
  // şınav benzeri düz gövde: ayak bileği A sabit, açı th
  const bodyLine = (A, th) => ({ hip: add(A, dir(th), 50), t: th });
  // önden görünüm, makinede oturan figür: uyluklar bize doğru (kısalmış), baldırlar aşağı
  const LEG_SEAT_ON = { n: { a: [-62, -90], k: [0.38, 1] }, f: { a: [-118, -90], k: [0.38, 1] } };
  const ARM_SEAT_ON = { n: { a: [-74, -98] }, f: { a: [-106, -82] } };
  const SEAT_ON = [['r', 87, 46, 113, 102, 'fx-wood', 4], ['l', 100, 40, 100, 10, 'fx-eq', 4], ['r', 82, 39, 118, 44, 'fx-wood', 2], ['l', 78, 10, 122, 10, 'fx-eq', 4]];
  const RT_L = { n: { a: [62, -96], k: [0.6, 0.72] }, f: { a: [118, -84], k: [0.6, 0.72] } };
  // göğüs önündeki nokta (kollar göğüste çapraz)
  const chestPt = (hip, t, n) => add(add(hip, dir(t), n ? 22 : 19), dir(t - 90), 6);
  const angOf = (a, b) => Math.atan2(b[1] - a[1], b[0] - a[0]) * 180 / Math.PI;

  // ---------- hareketler ----------
  // kalip: isinma, diz, kalca, tekbacak, itmeyatay, itmedikey, cekmeyatay, cekmedikey, sirt, triceps, biceps, core, kardiyo, esneme
  const EX = [
    // --- Isınma ---
    { id: 'yerindeyuruyus', ad: 'Yerinde yürüyüş', kalip: 'isinma', yer: ['ev', 'salon'], sev: 1, etki: 'dusuk', met: 3.5, tip: 'sure',
      nasil: ['Dik dur, karnını hafifçe sık.', 'Dizlerini sırayla kalça hizasına yaklaştır.', 'Kollarını bacaklarının tersine salla.'], hata: 'Öne eğilmek ya da ayak tabanını yere sert vurmak.',
      kf: [
        Object.assign(stand(96), { L: { n: { a: [-35, -105] }, f: { to: [95, G] } }, A: { n: { a: [-130, -70] }, f: { a: [-55, 10] } }, ms: 480 }),
        Object.assign(stand(96), { L: { n: { to: [99, G] }, f: { a: [-35, -105] } }, A: { n: { a: [-55, 10] }, f: { a: [-130, -70] } }, ms: 480 })] },
    { id: 'kolcevirme', ad: 'Kol çevirme', kalip: 'isinma', yer: ['ev', 'salon'], sev: 1, etki: 'dusuk', met: 2.8, tip: 'sure',
      nasil: ['Ayaklar kalça genişliğinde, dik dur.', 'Kollarını düz tutarak büyük daireler çiz.', 'Yarı sürede yönü değiştir.'], hata: 'Omuzları kulaklara doğru kaldırmak.',
      kf: [-90, 0, 90, 180].map((a) => Object.assign(stand(96), { A: { n: { a: [a, a] }, f: { a: [a - 8, a - 8] } }, ms: 380 })) },
    { id: 'stepjack', ad: 'Adımlı jumping jack (zıplamasız)', kalip: 'isinma', yer: ['ev', 'salon'], sev: 1, etki: 'dusuk', met: 4.0, tip: 'sure', v: 'on',
      nasil: ['Ayakların bitişik, kolların yanda başla.', 'Bir bacağını yana açarken kollarını başının üstüne kaldır.', 'Ortaya dön, diğer tarafa aç.'], hata: 'Kolları yarım kaldırmak.',
      kf: [
        { hip: [100, 64], t: 90, L: { n: { to: [104, G] }, f: { to: [96, G] } }, A: { n: { a: [-80, -85] }, f: { a: [-100, -95] } }, ms: 420 },
        { hip: [100, 63], t: 90, L: { n: { to: [124, G] }, f: { to: [96, G] } }, A: { n: { a: [60, 70] }, f: { a: [120, 110] } }, ms: 420 },
        { hip: [100, 64], t: 90, L: { n: { to: [104, G] }, f: { to: [96, G] } }, A: { n: { a: [-80, -85] }, f: { a: [-100, -95] } }, ms: 420 },
        { hip: [100, 63], t: 90, L: { n: { to: [104, G] }, f: { to: [76, G] } }, A: { n: { a: [60, 70] }, f: { a: [120, 110] } }, ms: 420 }] },
    { id: 'jumpingjack', ad: 'Jumping jack', kalip: 'kardiyo', yer: ['ev', 'salon'], sev: 1, etki: 'yuksek', stres: ['diz'], met: 8.0, tip: 'sure', v: 'on',
      nasil: ['Ayaklar bitişik başla.', 'Zıplarken ayaklarını aç, kollarını başının üstünde birleştir.', 'Zıplayarak başlangıca dön; parmak ucuna yumuşak in.'], hata: 'Topuklara sert inmek.',
      kf: [
        { hip: [100, 64], t: 90, L: { n: { to: [104, G] }, f: { to: [96, G] } }, A: { n: { a: [-80, -85] }, f: { a: [-100, -95] } }, ms: 300 },
        { hip: [100, 62], t: 90, L: { n: { to: [122, G] }, f: { to: [78, G] } }, A: { n: { a: [55, 75] }, f: { a: [125, 105] } }, ms: 300 }] },
    { id: 'kalcamentese', ad: 'Kalça menteşesi', kalip: 'isinma', yer: ['ev', 'salon'], sev: 1, etki: 'dusuk', met: 3.0, tip: 'tekrar',
      nasil: ['Ellerini göğsünde çaprazla, dizleri hafif bük.', 'Kalçanı geriye iterek gövdeni öne eğ; sırtın düz kalsın.', 'Arka bacakta gerilme hissedince kalçayı öne iterek doğrul.'], hata: 'Sırtı yuvarlamak.',
      kf: [
        Object.assign(stand(94), { A: { n: { a: [-96, -90] }, f: { a: [-90, -86] } }, ms: 900, h: 200 }),
        { hip: [86, 62], t: 30, L: { n: { to: [97, G] }, f: { to: [93, G] } }, A: { n: { a: [-80, -72] }, f: { a: [-78, -70] } }, ms: 900, h: 200 }] },

    // --- Bacak (diz baskın) ---
    { id: 'squat', ad: 'Squat', kalip: 'diz', yer: ['ev', 'salon'], sev: 1, etki: 'orta', stres: ['diz'], met: 5.0, tip: 'tekrar',
      nasil: ['Ayaklar omuz genişliğinde, parmak uçları hafif dışa.', 'Kalçanı geriye ve aşağı indir; dizler ayak parmaklarıyla aynı yöne baksın.', 'Uyluklar yere paralele yaklaşınca topuklarından iterek kalk.'], hata: 'Topukları yerden kaldırmak, dizleri içe çökertmek.',
      kf: [
        Object.assign(stand(96), { ms: 1000, h: 250 }),
        { hip: [80, 41], t: 58, L: { n: { to: [100, G] }, f: { to: [97, G] } }, A: { n: { a: [8, 6] }, f: { a: [4, 2] } }, ms: 900, h: 200 }] },
    { id: 'gobletsquat', ad: 'Goblet squat (dambıl)', kalip: 'diz', yer: ['ev', 'salon'], ekip: ['dambil'], props: ['dambilGogus'], sev: 1, etki: 'orta', stres: ['diz'], met: 5.5, tip: 'tekrar',
      nasil: ['Dambılı iki elinle göğsünün önünde dik tut.', 'Dirseklerin dizlerinin içinden geçecek kadar çömel.', 'Göğsünü dik tutarak topuklarından itip kalk.'], hata: 'Dambılı gövdeden uzaklaştırıp öne düşmek.',
      kf: [
        Object.assign(stand(96), { A: { n: { rs: [9, -12], s: -1 }, f: { rs: [8, -13], s: -1 } }, ms: 1000, h: 250 }),
        { hip: [80, 41], t: 62, L: { n: { to: [100, G] }, f: { to: [97, G] } }, A: { n: { rs: [10, -12], s: -1 }, f: { rs: [9, -13], s: -1 } }, ms: 900, h: 200 }] },
    { id: 'barbellsquat', ad: 'Halter squat', kalip: 'diz', yer: ['salon'], props: ['halterSirt'], sev: 2, etki: 'orta', stres: ['diz', 'bel'], met: 6.0, tip: 'tekrar',
      nasil: ['Barı sehpadan omuzlarının arkasına al, sıkıca kavra.', 'Karnını sık, kalçanı geriye ve aşağı indir.', 'Paralele yaklaşınca dizleri kilitlemeden kalk. Güvenlik çubuklarını ayarla.'], hata: 'Bel çukurunu kaybetmek, dizleri içe çökertmek.',
      kf: [
        Object.assign(stand(96), { A: { n: { rs: [-6, 4], s: -1 }, f: { rs: [-7, 4], s: -1 } }, ms: 1100, h: 250 }),
        { hip: [79, 42], t: 55, L: { n: { to: [100, G] }, f: { to: [97, G] } }, A: { n: { rs: [-6, 4], s: -1 }, f: { rs: [-7, 4], s: -1 } }, ms: 1000, h: 200 }] },
    { id: 'legpress', ad: 'Leg press', kalip: 'diz', yer: ['salon'], props: ['legpress'], sev: 1, etki: 'dusuk', stres: ['diz'], met: 5.0, tip: 'tekrar',
      nasil: ['Sırtını ve kalçanı mindere tam yasla, ayaklar platformda omuz genişliğinde.', 'Kilidi açıp dizler göğsüne yaklaşana kadar platformu indir.', 'Topuklarından iterek kaldır, dizleri tam kilitleme.'], hata: 'Kalçanın minderden kalkması, dizleri kilitlemek.',
      kf: [
        { hip: [66, 40], t: 128, L: { n: { to: add([66, 40], dir(38), 49), ft: 128 }, f: { to: add([64, 40], dir(38), 49), ft: 128 } }, A: { n: { a: [-120, -60] }, f: { a: [-115, -58] } }, ms: 1000, h: 200 },
        { hip: [66, 40], t: 128, L: { n: { to: add([66, 40], dir(38), 27), ft: 128 }, f: { to: add([64, 40], dir(38), 27), ft: 128 } }, A: { n: { a: [-120, -60] }, f: { a: [-115, -58] } }, ms: 1000, h: 200 }] },
    { id: 'wallsit', ad: 'Duvarda oturma', kalip: 'diz', yer: ['ev', 'salon'], ekip: ['duvar'], props: ['duvar'], sev: 1, etki: 'dusuk', stres: ['diz'], met: 4.0, tip: 'sure',
      nasil: ['Sırtını duvara yasla, ayaklarını yarım adım öne al.', 'Uyluklar yere paralel olana kadar kay; dizler bileklerin üstünde.', 'Nefesini tutmadan pozisyonu koru.'], hata: 'Dizlerin ayak parmaklarını geçmesi.',
      kf: [
        { hip: [70, 38], t: 90, L: { n: { to: [97, G] }, f: { to: [95, G] } }, A: { n: { to: [90, 40] }, f: { to: [88, 41] } }, ms: 1400 },
        { hip: [70, 37.4], t: 90, L: { n: { to: [97, G] }, f: { to: [95, G] } }, A: { n: { to: [90, 39.4] }, f: { to: [88, 40.4] } }, ms: 1400 }] },

    // --- Kalça baskın ---
    { id: 'glutebridge', ad: 'Kalça köprüsü', kalip: 'kalca', yer: ['ev', 'salon'], ekip: ['mat'], props: ['mat'], poz: 'sirtustu', sev: 1, etki: 'dusuk', met: 3.8, tip: 'tekrar',
      nasil: ['Sırtüstü uzan, dizlerini bük, ayakların kalça genişliğinde.', 'Topuklarından iterek kalçanı omuz-diz hizasına kaldır.', 'Tepede kalçanı 1 saniye sık, yavaşça indir.'], hata: 'Beli aşırı çukurlaştırmak.',
      kf: [
        { hip: [95, 19], t: 181, L: { n: { to: [124, G + 2] }, f: { to: [122, G + 2] } }, A: { n: { a: [-4, -2] }, f: { a: [-3, -1] } }, ms: 900, h: 150 },
        { hip: [91, 37], t: 211, L: { n: { to: [124, G + 2] }, f: { to: [122, G + 2] } }, A: { n: { a: [-30, -2] }, f: { a: [-28, -1] } }, ms: 900, h: 500 }] },
    { id: 'rdl', ad: 'Romanian deadlift (dambıl)', kalip: 'kalca', yer: ['ev', 'salon'], ekip: ['dambil'], props: ['dambil'], sev: 2, etki: 'dusuk', stres: ['bel'], met: 5.5, tip: 'tekrar',
      nasil: ['Dambılları uyluklarının önünde tut, dizler hafif bükük.', 'Kalçanı geriye iterek dambılları bacaklarına yakın indir; sırt düz.', 'Arka bacakta gerilme hissedince kalçanı öne iterek doğrul.'], hata: 'Sırtı yuvarlamak, dambılları vücuttan uzaklaştırmak.',
      kf: [
        Object.assign(stand(94), { A: { n: { a: [-92, -90] }, f: { a: [-88, -88] } }, ms: 1100, h: 200 }),
        { hip: [84, 61], t: 24, L: { n: { to: [97, G] }, f: { to: [93, G] } }, A: { n: { a: [-90, -90] }, f: { a: [-88, -88] } }, ms: 1000, h: 200 }] },
    { id: 'deadlift', ad: 'Deadlift (halter)', kalip: 'kalca', yer: ['salon'], props: ['halter'], sev: 3, etki: 'orta', stres: ['bel'], met: 6.0, tip: 'tekrar',
      nasil: ['Bar ayak ortasının üstünde, kalça genişliğinde dur.', 'Sırtın düz, göğüs açık; barı bacaklarına sürterek kaldır.', 'Kalça ve dizleri birlikte açarak dik dur; kontrollü indir.'], hata: 'Sırtı yuvarlamak, barı vücuttan uzaklaştırmak.',
      kf: [
        { hip: [78, 45], t: 36, L: { n: { to: [97, G] }, f: { to: [94, G] } }, A: { n: { a: [-90, -90] }, f: { a: [-89, -89] } }, ms: 1200, h: 200 },
        Object.assign(stand(93), { A: { n: { a: [-90, -88] }, f: { a: [-89, -88] } }, ms: 1200, h: 300 })] },

    // --- Tek bacak ---
    { id: 'lunge', ad: 'Öne hamle (lunge)', kalip: 'tekbacak', yer: ['ev', 'salon'], sev: 1, etki: 'orta', stres: ['diz'], met: 5.0, tip: 'tekrar',
      nasil: ['Ellerin belinde dik dur.', 'Bir adım öne at; iki diz de 90 dereceye yaklaşana kadar in.', 'Öndeki topuktan iterek geri dön, bacak değiştir.'], hata: 'Öndeki dizin içe kaçması, gövdenin öne düşmesi.',
      kf: [
        Object.assign(stand(92), { L: { n: { to: [96, G] }, f: { to: [91, G] } }, A: { n: { a: [-120, -20] }, f: { a: [-118, -22] } }, ms: 900, h: 150 }),
        { hip: [93, 39], t: 90, L: { n: { to: [118, G] }, f: { to: [68, G + 3], ft: -35 } }, A: { n: { a: [-120, -20] }, f: { a: [-118, -22] } }, ms: 900, h: 200 }] },
    { id: 'stepup', ad: 'Basamağa çıkış (step-up)', kalip: 'tekbacak', yer: ['ev', 'salon'], ekip: ['basamak'], props: ['basamak'], sev: 1, etki: 'dusuk', stres: ['diz'], met: 5.0, tip: 'tekrar',
      nasil: ['Sağlam bir basamağın önünde dur, bir ayağını üstüne koy.', 'Üstteki ayaktan iterek basamağa çık.', 'Kontrollü in; set bitince bacak değiştir.'], hata: 'Alttaki ayaktan sıçrayarak çıkmak.',
      kf: [
        { hip: [90, 60], t: 92, L: { n: { to: [114, 38] }, f: { to: [88, G] } }, A: armsDown, ms: 1000, h: 150 },
        { hip: [109, 88], t: 90, L: { n: { to: [114, 38] }, f: { to: [109, 40] } }, A: armsDown, ms: 1000, h: 200 }] },

    // --- İtme ---
    { id: 'pushup', ad: 'Şınav', kalip: 'itmeyatay', yer: ['ev', 'salon'], poz: 'yuzustu', sev: 2, etki: 'orta', stres: ['omuz'], met: 5.0, tip: 'tekrar',
      nasil: ['Eller omuz altında, vücut baştan topuğa düz.', 'Dirsekleri gövdeye 45 derece açıyla bükerek göğsünü yere yaklaştır.', 'Karnını sıkı tutarak it.'], hata: 'Kalçayı düşürmek ya da havaya kaldırmak.',
      kf: [
        Object.assign(bodyLine([47, 14], 24), { L: { n: { to: [47, 14], ft: 30 }, f: { to: [45, 14], ft: 30 } }, A: { n: { to: [124, G] }, f: { to: [122, G] } }, ms: 900, h: 150 }),
        Object.assign(bodyLine([47, 14], 9), { L: { n: { to: [47, 14], ft: 30 }, f: { to: [45, 14], ft: 30 } }, A: { n: { to: [124, G] }, f: { to: [122, G] } }, ms: 900, h: 150 })] },
    { id: 'dizustusinav', ad: 'Dizüstü şınav', kalip: 'itmeyatay', yer: ['ev', 'salon'], ekip: ['mat'], props: ['mat'], poz: 'yuzustu', sev: 1, etki: 'dusuk', stres: ['omuz'], met: 4.0, tip: 'tekrar',
      nasil: ['Dizlerin yerde, eller omuz altında; dizden başa düz bir çizgi.', 'Göğsünü kontrollü indir.', 'Avuçlarından iterek kalk.'], hata: 'Kalçayı geride bırakıp sadece başı indirmek.',
      kf: [
        { hip: add([70, 15], dir(33), 26), t: 33, L: { n: { a: [213, 165] }, f: { a: [213, 160] } }, A: { n: { to: [120, G] }, f: { to: [118, G] } }, ms: 900, h: 150 },
        { hip: add([70, 15], dir(14), 26), t: 14, L: { n: { a: [194, 165] }, f: { a: [194, 160] } }, A: { n: { to: [120, G] }, f: { to: [118, G] } }, ms: 900, h: 150 }] },
    { id: 'benchpress', ad: 'Bench press (halter)', kalip: 'itmeyatay', yer: ['salon'], props: ['sehpa', 'halterEl'], poz: 'sirtustu', sev: 2, etki: 'dusuk', stres: ['omuz'], met: 5.5, tip: 'tekrar',
      nasil: ['Sehpaya uzan, gözlerin barın altında; ayaklar yerde.', 'Barı omuz genişliğinden biraz geniş kavra, göğüs altına kontrollü indir.', 'Göğsünü dik tutarak yukarı it. Ağırsa yanında biri dursun.'], hata: 'Barı göğüste sektirmek, kalçayı sehpadan kaldırmak.',
      kf: [
        { hip: [95, 40], t: 180, L: { n: { to: [120, G] }, f: { to: [117, G] } }, A: { n: { to: [63, 75] }, f: { to: [61, 75] } }, ms: 1000, h: 150 },
        { hip: [95, 40], t: 180, L: { n: { to: [120, G] }, f: { to: [117, G] } }, A: { n: { to: [67, 50] }, f: { to: [65, 50] } }, ms: 1000, h: 150 }] },
    { id: 'dambilbench', ad: 'Dambıl bench press', kalip: 'itmeyatay', yer: ['salon'], props: ['sehpa', 'dambil'], poz: 'sirtustu', sev: 1, etki: 'dusuk', stres: ['omuz'], met: 5.0, tip: 'tekrar',
      nasil: ['Sehpaya uzan, dambıllar göğüs hizasında.', 'Dambılları göğsünün üstünde birbirine yaklaştırarak it.', 'Dirsekler gövde hizasının biraz altına inene kadar kontrollü indir.'], hata: 'Dirsekleri tam yana açmak.',
      kf: [
        { hip: [95, 40], t: 180, L: { n: { to: [120, G] }, f: { to: [117, G] } }, A: { n: { to: [63, 75] }, f: { to: [61, 75] } }, ms: 1000, h: 150 },
        { hip: [95, 40], t: 180, L: { n: { to: [120, G] }, f: { to: [117, G] } }, A: { n: { to: [68, 52] }, f: { to: [66, 52] } }, ms: 1000, h: 150 }] },
    { id: 'dambilpress', ad: 'Omuz press (dambıl)', kalip: 'itmedikey', yer: ['ev', 'salon'], ekip: ['dambil'], props: ['dambil'], v: 'on', sev: 1, etki: 'dusuk', stres: ['omuz'], met: 5.0, tip: 'tekrar',
      nasil: ['Dambılları omuz hizasında, avuçlar öne bakacak şekilde tut.', 'Karnını sık, dambılları başının üstüne it.', 'Kontrollü omuz hizasına indir.'], hata: 'Beli çukurlaştırıp gövdeyi geriye atmak.',
      kf: [
        { hip: [100, 64], t: 90, L: { n: { to: [110, G] }, f: { to: [90, G] } }, A: { n: { a: [-5, 88] }, f: { a: [185, 92] } }, ms: 1000, h: 150 },
        { hip: [100, 64], t: 90, L: { n: { to: [110, G] }, f: { to: [90, G] } }, A: { n: { a: [72, 88] }, f: { a: [108, 92] } }, ms: 1000, h: 150 }] },

    // --- Çekme ---
    { id: 'dambilrow', ad: 'Tek kol dambıl row', kalip: 'cekmeyatay', yer: ['ev', 'salon'], ekip: ['dambil', 'sandalye'], props: ['dambilN', 'sandalye'], sev: 1, etki: 'dusuk', stres: ['bel'], met: 5.0, tip: 'tekrar',
      nasil: ['Bir elinle sehpaya ya da sağlam sandalyeye dayan, sırtın düz.', 'Dambılı dirseğini geriye çekerek kalçana doğru kaldır.', 'Kontrollü indir; set bitince taraf değiştir.'], hata: 'Gövdeyi döndürerek çekmek.',
      kf: [
        { hip: [80, 62], t: 14, L: { n: { to: [96, G] }, f: { to: [70, G] } }, A: { n: { to: [113, 38] }, f: { to: [130, 45] } }, ms: 900, h: 150 },
        { hip: [80, 62], t: 14, L: { n: { to: [96, G] }, f: { to: [70, G] } }, A: { n: { to: [99, 62] }, f: { to: [130, 45] } }, ms: 900, h: 300 }] },
    { id: 'seatedrow', ad: 'Kablo row (oturarak)', kalip: 'cekmeyatay', yer: ['salon'], props: ['kabloRow'], sev: 1, etki: 'dusuk', met: 5.0, tip: 'tekrar',
      nasil: ['Oturup ayaklarını platforma koy, dizler hafif bükük.', 'Göğsün dik, tutamağı karnına doğru çek; kürek kemiklerini sık.', 'Kollar uzayana kadar kontrollü bırak, gövdeyle sallanma.'], hata: 'Gövdeyi ileri geri sallayarak çekmek.',
      kf: [
        { hip: [70, 33], t: 88, L: { n: { to: [116, 26] }, f: { to: [114, 26] } }, A: { n: { to: [104, 60] }, f: { to: [102, 60] } }, ms: 1000, h: 150 },
        { hip: [70, 33], t: 94, L: { n: { to: [116, 26] }, f: { to: [114, 26] } }, A: { n: { to: [82, 56] }, f: { to: [80, 56] } }, ms: 1000, h: 300 }] },
    { id: 'latpulldown', ad: 'Lat pulldown', kalip: 'cekmedikey', yer: ['salon'], props: ['pulldown'], v: 'on', sev: 1, etki: 'dusuk', stres: ['omuz'], met: 5.0, tip: 'tekrar',
      nasil: ['Dizlerini pedin altına sabitle, barı geniş kavra.', 'Göğsünü hafif yukarı kaldırıp barı köprücük kemiğine çek.', 'Kollar uzayana kadar kontrollü bırak.'], hata: 'Barı ensenin arkasına çekmek.',
      kf: [
        { hip: [100, 40], t: 90, L: { n: { to: [118, G] }, f: { to: [82, G] } }, A: { n: { a: [68, 80] }, f: { a: [112, 100] } }, ms: 1000, h: 150 },
        { hip: [100, 40], t: 90, L: { n: { to: [118, G] }, f: { to: [82, G] } }, A: { n: { a: [-25, 88] }, f: { a: [205, 92] } }, ms: 1000, h: 300 }] },
    { id: 'superman', ad: 'Süperman', kalip: 'sirt', yer: ['ev', 'salon'], ekip: ['mat'], props: ['mat'], poz: 'yuzustu', sev: 1, etki: 'dusuk', stres: ['bel'], met: 3.5, tip: 'tekrar',
      nasil: ['Yüzüstü uzan, kolların başının önünde uzanmış.', 'Kollarını, göğsünü ve bacaklarını yerden hafifçe kaldır.', '2 saniye tut, yavaşça indir; boynun nötr kalsın.'], hata: 'Başı geriye atmak, aşırı yükseğe kalkmak.',
      kf: [
        { hip: [80, 17], t: 1, L: { n: { a: [181, 180], ft: 180 }, f: { a: [180, 180], ft: 180 } }, A: { n: { a: [2, 1] }, f: { a: [1, 0] } }, ms: 800, h: 200 },
        { hip: [80, 17], t: 11, L: { n: { a: [172, 172], ft: 172 }, f: { a: [173, 173], ft: 173 } }, A: { n: { a: [16, 14] }, f: { a: [15, 13] } }, ms: 800, h: 1200 }] },

    // --- Kol ---
    { id: 'sandalyedips', ad: 'Sandalyede triceps dips', kalip: 'triceps', yer: ['ev', 'salon'], ekip: ['sandalye'], props: ['sandalyeArka'], sev: 1, etki: 'dusuk', stres: ['omuz'], met: 4.0, tip: 'tekrar',
      nasil: ['Sağlam bir sandalyenin kenarına ellerinle tutun, kalçan sandalyenin önünde.', 'Dirseklerini geriye bükerek kalçanı aşağı indir.', 'Avuçlarından iterek kollarını uzat.'], hata: 'Dirsekleri yana açmak, omuzları kulaklara kaldırmak.',
      kf: [
        { hip: [95, 50], t: 100, L: { n: { to: [131, G] }, f: { to: [129, G] } }, A: { n: { to: [88, 47] }, f: { to: [86, 47] } }, ms: 900, h: 150 },
        { hip: [96, 31], t: 97, L: { n: { to: [131, G] }, f: { to: [129, G] } }, A: { n: { to: [88, 47] }, f: { to: [86, 47] } }, ms: 900, h: 150 }] },
    { id: 'tricepspushdown', ad: 'Kablo triceps pushdown', kalip: 'triceps', yer: ['salon'], props: ['kabloUst'], sev: 1, etki: 'dusuk', met: 4.5, tip: 'tekrar',
      nasil: ['Makineye dön, ipi ya da barı göğüs hizasında tut.', 'Dirseklerini gövdene sabitle, ön kolu aşağı it.', 'Kontrollü göğüs hizasına bırak.'], hata: 'Dirseklerin öne-arkaya kayması.',
      kf: [
        Object.assign(stand(94), { t: 84, A: { n: { a: [-96, 40] }, f: { a: [-92, 42] } }, ms: 800, h: 150 }),
        Object.assign(stand(94), { t: 84, A: { n: { a: [-96, -82] }, f: { a: [-92, -80] } }, ms: 800, h: 300 })] },
    { id: 'dambilcurl', ad: 'Biceps curl (dambıl)', kalip: 'biceps', yer: ['ev', 'salon'], ekip: ['dambil'], props: ['dambil'], sev: 1, etki: 'dusuk', met: 4.0, tip: 'tekrar',
      nasil: ['Dambıllar yanlarda, avuçlar öne bakıyor.', 'Dirsekleri gövdeye sabitleyip dambılları omza doğru kıvır.', 'Kontrollü indir; gövdeyle sallanma.'], hata: 'Belden destek alarak sallamak.',
      kf: [
        Object.assign(stand(94), { A: { n: { a: [-92, -88] }, f: { a: [-88, -86] } }, ms: 800, h: 150 }),
        Object.assign(stand(94), { A: { n: { a: [-92, 75] }, f: { a: [-88, 78] } }, ms: 800, h: 250 })] },

    // --- Karın / core ---
    { id: 'plank', ad: 'Plank', kalip: 'core', yer: ['ev', 'salon'], ekip: ['mat'], props: ['mat'], poz: 'yuzustu', sev: 1, etki: 'dusuk', met: 3.8, tip: 'sure',
      nasil: ['Dirsekler omuz altında, ön kollar yerde.', 'Vücudun baştan topuğa düz; karnını ve kalçanı sık.', 'Nefes almayı unutmadan süreyi tamamla.'], hata: 'Kalçanın düşmesi ya da tepeye kalkması.',
      kf: [
        Object.assign(bodyLine([44, 14], 13.1), { L: { n: { to: [44, 14], ft: 30 }, f: { to: [42, 14], ft: 30 } }, A: { n: { a: [-90, 0] }, f: { a: [-90, 1] } }, ms: 1600 }),
        Object.assign(bodyLine([44, 14], 13.8), { L: { n: { to: [44, 14], ft: 30 }, f: { to: [42, 14], ft: 30 } }, A: { n: { a: [-92, 0] }, f: { a: [-92, 1] } }, ms: 1600 })] },
    { id: 'crunch', ad: 'Mekik (crunch)', kalip: 'core', yer: ['ev', 'salon'], ekip: ['mat'], props: ['mat'], poz: 'sirtustu', sev: 1, etki: 'dusuk', stres: ['bel'], met: 3.8, tip: 'tekrar',
      nasil: ['Sırtüstü uzan, dizler bükük, kolların yanlarda.', 'Karnını sıkarak omuz başlarını kaldır, ellerini dizlerine doğru uzat.', 'Kontrollü indir; boynunu çekme.'], hata: 'Elleri enseye koyup başı çekmek.',
      kf: [
        { hip: [95, 18], t: 179, L: { n: { to: [126, G + 2] }, f: { to: [124, G + 2] } }, A: { n: { a: [-3, -1] }, f: { a: [-2, 0] } }, ms: 700, h: 150 },
        { hip: [95, 18], t: 150, L: { n: { to: [126, G + 2] }, f: { to: [124, G + 2] } }, A: { n: { a: [2, 4] }, f: { a: [3, 5] } }, ms: 700, h: 400 }] },
    { id: 'deadbug', ad: 'Dead bug', kalip: 'core', yer: ['ev', 'salon'], ekip: ['mat'], props: ['mat'], poz: 'sirtustu', sev: 1, etki: 'dusuk', met: 3.5, tip: 'tekrar',
      nasil: ['Sırtüstü uzan; kollar tavana, dizler 90 derece havada.', 'Belini yere bastırarak bir kolu başının arkasına, karşı bacağı öne uzat.', 'Başlangıca dön, taraf değiştir.'], hata: 'Belin yerden kalkması.',
      kf: [
        { hip: [92, 17], t: 180, L: { n: { a: [90, 0] }, f: { a: [92, 2] } }, A: { n: { a: [88, 90] }, f: { a: [92, 90] } }, ms: 800, h: 150 },
        { hip: [92, 17], t: 180, L: { n: { a: [14, 6] }, f: { a: [92, 2] } }, A: { n: { a: [88, 90] }, f: { a: [168, 172] } }, ms: 800, h: 300 },
        { hip: [92, 17], t: 180, L: { n: { a: [90, 0] }, f: { a: [92, 2] } }, A: { n: { a: [88, 90] }, f: { a: [92, 90] } }, ms: 800, h: 150 },
        { hip: [92, 17], t: 180, L: { n: { a: [90, 0] }, f: { a: [16, 6] } }, A: { n: { a: [166, 170] }, f: { a: [92, 90] } }, ms: 800, h: 300 }] },
    { id: 'birddog', ad: 'Bird dog', kalip: 'core', yer: ['ev', 'salon'], ekip: ['mat'], props: ['mat'], sev: 1, etki: 'dusuk', met: 3.0, tip: 'tekrar',
      nasil: ['Eller omuz altında, dizler kalça altında dört ayak dur.', 'Bir kolu öne, karşı bacağı geriye uzat; sırtın masa gibi düz.', '2 saniye tut, dön ve taraf değiştir.'], hata: 'Kalçayı yana çevirmek.',
      kf: [
        { hip: [80, 40], t: 13.5, L: { n: { a: [-90, 180], ft: 180 }, f: { a: [-90, 180], ft: 180 } }, A: { n: { a: [-90, -90] }, f: { a: [-90, -90] } }, ms: 800, h: 100 },
        { hip: [80, 40], t: 13.5, L: { n: { a: [-90, 180], ft: 180 }, f: { a: [178, 178], ft: 178 } }, A: { n: { a: [6, 6] }, f: { a: [-90, -90] } }, ms: 800, h: 800 }] },
    { id: 'mountain', ad: 'Mountain climber', kalip: 'kardiyo', yer: ['ev', 'salon'], poz: 'yuzustu', sev: 2, etki: 'yuksek', stres: ['omuz'], met: 8.0, tip: 'sure',
      nasil: ['Şınav pozisyonunda başla, eller omuz altında.', 'Dizlerini sırayla göğsüne doğru hızlıca çek.', 'Kalçanı omuz hizasında tut.'], hata: 'Kalçayı havaya kaldırmak.',
      kf: [
        Object.assign(bodyLine([47, 14], 24), { L: { n: { to: [47, 14], ft: 30 }, f: { to: [96, 24], ft: -30 } }, A: { n: { to: [124, G] }, f: { to: [122, G] } }, ms: 320 }),
        Object.assign(bodyLine([47, 14], 24), { L: { n: { to: [96, 24], ft: -30 }, f: { to: [45, 14], ft: 30 } }, A: { n: { to: [124, G] }, f: { to: [122, G] } }, ms: 320 })] },

    // --- Kardiyo ---
    { id: 'highknees', ad: 'Yüksek diz', kalip: 'kardiyo', yer: ['ev', 'salon'], sev: 1, etki: 'yuksek', stres: ['diz'], met: 8.0, tip: 'sure',
      nasil: ['Yerinde hafif koşar gibi başla.', 'Dizlerini sırayla kalça hizasına kadar kaldır.', 'Parmak uçlarına yumuşak bas, kolları hızla salla.'], hata: 'Geriye yaslanmak.',
      kf: [
        { hip: [96, 66], t: 92, L: { n: { a: [2, -100] }, f: { to: [95, G + 2], ft: -20 } }, A: { n: { a: [-140, -60] }, f: { a: [-40, 50] } }, ms: 280 },
        { hip: [96, 66], t: 92, L: { n: { to: [99, G + 2], ft: -20 }, f: { a: [2, -100] } }, A: { n: { a: [-40, 50] }, f: { a: [-140, -60] } }, ms: 280 }] },
    { id: 'burpee', ad: 'Burpee', kalip: 'kardiyo', yer: ['ev', 'salon'], sev: 2, etki: 'yuksek', stres: ['diz', 'omuz', 'bel'], met: 8.0, tip: 'sure',
      nasil: ['Çömel, ellerini yere koy.', 'Ayaklarını geriye atıp şınav pozisyonuna geç, sonra öne getir.', 'Kalkarken kollarını yukarı uzatıp hafifçe zıpla.'], hata: 'Plank pozisyonunda belin çökmesi.',
      kf: [
        Object.assign(stand(90), { L: { n: { to: [94, G] }, f: { to: [90, G] } }, ms: 420 }),
        { hip: [84, 38], t: 45, L: { n: { to: [96, G] }, f: { to: [93, G] } }, A: { n: { to: [112, G] }, f: { to: [110, G] } }, ms: 380 },
        Object.assign(bodyLine([35, 14], 24), { L: { n: { to: [35, 14], ft: 30 }, f: { to: [33, 14], ft: 30 } }, A: { n: { to: [112, G] }, f: { to: [110, G] } }, ms: 380 }),
        { hip: [84, 38], t: 45, L: { n: { to: [96, G] }, f: { to: [93, G] } }, A: { n: { to: [112, G] }, f: { to: [110, G] } }, ms: 380 },
        { hip: [90, 74], t: 90, L: { n: { to: [92, 24], ft: -30 }, f: { to: [89, 24], ft: -30 } }, A: { n: { a: [96, 94] }, f: { a: [88, 88] } }, ms: 420 }] },
    { id: 'yuruyus', ad: 'Tempolu yürüyüş', kalip: 'kardiyo', yer: ['ev'], sev: 1, etki: 'dusuk', met: 4.3, tip: 'dk',
      nasil: ['Dışarıda ya da AVM koridorunda hızlı adımlarla yürü.', 'Konuşabileceğin ama şarkı söyleyemeyeceğin tempoyu yakala.', 'Kollarını dirsekten bükerek salla.'], hata: 'Çok yavaş, vitrin gezer gibi yürümek.',
      kf: [
        { hip: [96, 63], t: 88, L: { n: { to: [112, G], ft: 10 }, f: { to: [80, G + 2], ft: -25 } }, A: { n: { a: [-120, -60] }, f: { a: [-55, 10] } }, ms: 450 },
        { hip: [96, 64.5], t: 88, L: { n: { a: [-95, -100] }, f: { a: [-80, -95] } }, A: { n: { a: [-90, -80] }, f: { a: [-90, -80] } }, ms: 450 },
        { hip: [96, 63], t: 88, L: { n: { to: [80, G + 2], ft: -25 }, f: { to: [112, G], ft: 10 } }, A: { n: { a: [-55, 10] }, f: { a: [-120, -60] } }, ms: 450 },
        { hip: [96, 64.5], t: 88, L: { n: { a: [-80, -95] }, f: { a: [-95, -100] } }, A: { n: { a: [-90, -80] }, f: { a: [-90, -80] } }, ms: 450 }] },
    { id: 'kosubandi', ad: 'Koşu bandı', kalip: 'kardiyo', yer: ['salon'], props: ['kosubandi'], sev: 1, etki: 'orta', stres: ['diz'], met: 6.0, tip: 'dk',
      nasil: ['Güvenlik klipsini tak, yavaş hızla başla.', 'Hızı tempolu yürüyüşe ya da hafif koşuya çıkar.', 'Tutamaklara asılmadan, dik duruşla koş.'], hata: 'Tutamaklara yaslanmak.',
      kf: [
        { hip: [96, 66], t: 84, L: { n: { a: [-50, -110], ft: 10 }, f: { a: [-125, -165], ft: -40 } }, A: { n: { a: [-130, -40] }, f: { a: [-50, 40] } }, ms: 300 },
        { hip: [96, 63], t: 84, L: { n: { to: [98, G + 9] }, f: { a: [-100, -175], ft: -60 } }, A: { n: { a: [-95, -10] }, f: { a: [-85, 0] } }, ms: 300 },
        { hip: [96, 66], t: 84, L: { n: { a: [-125, -165], ft: -40 }, f: { a: [-50, -110], ft: 10 } }, A: { n: { a: [-50, 40] }, f: { a: [-130, -40] } }, ms: 300 },
        { hip: [96, 63], t: 84, L: { n: { a: [-100, -175], ft: -60 }, f: { to: [98, G + 9] } }, A: { n: { a: [-85, 0] }, f: { a: [-95, -10] } }, ms: 300 }] },
    { id: 'bisiklet', ad: 'Kondisyon bisikleti', kalip: 'kardiyo', yer: ['salon'], props: ['bisiklet'], sev: 1, etki: 'dusuk', met: 6.8, tip: 'dk',
      nasil: ['Seleyi kalça hizasına ayarla; pedal en alttayken diz hafif bükük kalsın.', 'Orta dirençte, düzenli tempoda pedal çevir.', 'Sırtın dik, omuzlar gevşek.'], hata: 'Sele çok alçakken diz ağrısıyla devam etmek.',
      kf: [0, 1, 2, 3, 4, 5, 6, 7].map((i) => { const ph = -i * 45; const c = [104, 31]; return { hip: [80, 63], t: 72, L: { n: { to: add(c, dir(ph), 10), ft: -10 }, f: { to: add(c, dir(ph + 180), 10), ft: -10 } }, A: { n: { to: [121, 84] }, f: { to: [119, 84] } }, ms: 170 }; }) },

    // --- Esneme ---
    { id: 'hamstring', ad: 'Arka bacak esnetme', kalip: 'esneme', yer: ['ev', 'salon'], sev: 1, etki: 'dusuk', met: 2.3, tip: 'sure',
      nasil: ['Ayaklar kalça genişliğinde, dizler hafif bükük.', 'Kalçadan öne eğilip ellerini kaval kemiklerine doğru uzat.', 'Zorlamadan, derin nefes alarak bekle.'], hata: 'Yaylanmak.',
      kf: [
        { hip: [86, 62], t: 14, L: { n: { to: [97, G] }, f: { to: [94, G] } }, A: { n: { a: [-84, -82] }, f: { a: [-86, -84] } }, ms: 1800 },
        { hip: [86, 62], t: 11, L: { n: { to: [97, G] }, f: { to: [94, G] } }, A: { n: { a: [-82, -80] }, f: { a: [-84, -82] } }, ms: 1800 }] },
    { id: 'quadstretch', ad: 'Ön bacak esnetme', kalip: 'esneme', yer: ['ev', 'salon'], sev: 1, etki: 'dusuk', met: 2.3, tip: 'sure',
      nasil: ['Gerekirse bir elinle duvara tutun.', 'Bir ayağını tutup topuğunu kalçana yaklaştır; dizler yan yana.', '20–30 saniye bekle, bacak değiştir.'], hata: 'Dizi yana açmak.',
      kf: [
        Object.assign(stand(94), { L: { n: { a: [-110, 95], ft: 175 }, f: { to: [94, G] } }, A: { n: { to: add(add([94, 64], dir(-110), 26), dir(95), 25) }, f: { a: [-60, -20] } }, ms: 1800 }),
        Object.assign(stand(94), { hip: [94, 63.6], L: { n: { a: [-113, 93], ft: 173 }, f: { to: [94, G] } }, A: { n: { to: add(add([94, 63.6], dir(-113), 26), dir(93), 25) }, f: { a: [-62, -22] } }, ms: 1800 })] },
    { id: 'cocukpozu', ad: 'Çocuk pozu', kalip: 'esneme', yer: ['ev', 'salon'], ekip: ['mat'], props: ['mat'], sev: 1, etki: 'dusuk', met: 2.3, tip: 'sure',
      nasil: ['Dizlerinin üstüne otur, kalçanı topuklarına bırak.', 'Gövdeni öne uzatıp alnını yere, kollarını öne uzat.', 'Sırtına doğru derin nefes al.'], hata: 'Dizlerde ağrı varken zorlamak.',
      kf: [
        { hip: [68, 31], t: -14, hd: -10, L: { n: { a: [-35, 180], ft: 180 }, f: { a: [-36, 180], ft: 180 } }, A: { n: { a: [-6, -1] }, f: { a: [-7, -2] } }, ms: 2000 },
        { hip: [68, 32.5], t: -12, hd: -10, L: { n: { a: [-37, 180], ft: 180 }, f: { a: [-38, 180], ft: 180 } }, A: { n: { a: [-5, -1] }, f: { a: [-6, -2] } }, ms: 2000 }] },
    { id: 'kalcaflexor', ad: 'Kalça ön esnetme (hamle)', kalip: 'esneme', yer: ['ev', 'salon'], ekip: ['mat'], props: ['mat'], sev: 1, etki: 'dusuk', stres: ['diz'], met: 2.3, tip: 'sure',
      nasil: ['Bir dizini yere koy, diğer ayağın önde.', 'Kalçanı hafifçe öne it, gövden dik.', 'Arka bacağın kalça önünde gerilme hisset; taraf değiştir.'], hata: 'Beli çukurlaştırmak.',
      kf: [
        { hip: [92, 38], t: 92, L: { n: { to: [118, G] }, f: { a: [-112, 178], ft: 178 } }, A: { n: { a: [88, 92] }, f: { a: [92, 88] } }, ms: 1800 },
        { hip: [95, 37], t: 94, L: { n: { to: [118, G] }, f: { a: [-118, 178], ft: 178 } }, A: { n: { a: [90, 94] }, f: { a: [94, 90] } }, ms: 1800 }] }
,
    // ===== Salon makineleri =====
    { id: 'chestpress', ad: 'Göğüs press makinesi', kalip: 'itmeyatay', yer: ['salon'], mak: true, sev: 1, etki: 'dusuk', stres: ['omuz'], met: 5.0, tip: 'tekrar',
      nasil: ['Koltuğu tutamaklar göğsünün ortasına gelecek yüksekliğe ayarla; sırtın minderde.', 'Tutamakları kolların neredeyse düzleşene kadar öne it.', 'Dirsekler gövde hizasına gelene kadar kontrollü geri bırak.'], hata: 'Sırtı minderden ayırıp gövdeyle itmek, dirsekleri kilitlemek.',
      sahne: [['l', 79, 36, 79, 10, 'fx-eq', 4], ['r', 62, 32, 98, 37, 'fx-wood', 2], ['l', 71, 40, 66, 92, 'fx-pad', 7], ['l', 58, 10, 104, 10, 'fx-eq', 4], ['l', 66, 128, 116, 128, 'fx-eq', 4], ['l', 66, 128, 66, 94, 'fx-eq', 3], ['c', 110, 124, 3, 'fx-eqf']],
      ciz: (J, D) => { const w = J.A.n.e; D.ln([110, 124], [w[0], w[1] + 4], 'fx-rail', 3, 1); D.ln([w[0], w[1] - 4], [w[0], w[1] + 5], 'fx-eq', 3.5); },
      kf: [
        { hip: [80, 41], t: 95, L: { n: { a: [-6, -90] }, f: { a: [-6, -88] } }, A: { n: { rs: [9, -5], s: -1 }, f: { rs: [8, -5], s: -1 } }, ms: 1000, h: 150 },
        { hip: [80, 41], t: 95, L: { n: { a: [-6, -90] }, f: { a: [-6, -88] } }, A: { n: { rs: [33, -3], s: -1 }, f: { rs: [32, -3], s: -1 } }, ms: 1000, h: 250 }] },
    { id: 'pecdeck', ad: 'Pec deck (kelebek)', kalip: 'gogusiz', yer: ['salon'], mak: true, v: 'on', kolOn: true, sev: 1, etki: 'dusuk', stres: ['omuz'], met: 4.0, tip: 'tekrar',
      nasil: ['Koltuğu dirseklerin omuz hizasının biraz altında kalacak şekilde ayarla.', 'Ön kollarını pedlere yasla; göğsünü sıkarak pedleri önde birleştir.', 'Göğsünde hafif gerilme hissedene kadar kontrollü aç.'], hata: 'Omuzları öne yuvarlamak, ağırlığı sektirmek.',
      sahne: SEAT_ON.concat([['l', 60, 10, 60, 130, 'fx-eq', 4], ['l', 140, 10, 140, 130, 'fx-eq', 4], ['l', 60, 130, 140, 130, 'fx-eq', 4]]),
      ciz: (J, D) => { for (const k of ['n', 'f']) { const a = J.A[k]; D.ln([a.j[0], a.j[1] - 2], [a.e[0], a.e[1] + 2], 'fx-pad', 8, 1); D.ln([a.e[0], a.e[1] + 2], [k === 'n' ? 128 : 72, 127], 'fx-rail', 3, 1); } },
      kf: [
        { hip: [100, 46], t: 90, L: LEG_SEAT_ON, A: { n: { a: [0, 90] }, f: { a: [180, 90] } }, ms: 1000, h: 200 },
        { hip: [100, 46], t: 90, L: LEG_SEAT_ON, A: { n: { a: [0, 90], k: [-0.42, 1] }, f: { a: [180, 90], k: [-0.42, 1] } }, ms: 1000, h: 300 }] },
    { id: 'shoulderpressmak', ad: 'Omuz press makinesi', kalip: 'itmedikey', yer: ['salon'], mak: true, v: 'on', sev: 1, etki: 'dusuk', stres: ['omuz'], met: 5.0, tip: 'tekrar',
      nasil: ['Koltuğu tutamaklar omuz hizasında kalacak şekilde ayarla, sırtını yasla.', 'Tutamakları başının üstüne doğru it; dirsekleri kilitleme.', 'Kontrollü omuz hizasına indir.'], hata: 'Beli minderden ayırıp çukurlaştırmak.',
      sahne: SEAT_ON.concat([['l', 64, 10, 64, 70, 'fx-eq', 4], ['l', 136, 10, 136, 70, 'fx-eq', 4]]),
      ciz: (J, D) => { for (const k of ['n', 'f']) { const w = J.A[k].e; const o = k === 'n' ? 5 : -5; D.ln([w[0] - 5, w[1]], [w[0] + 5, w[1]], 'fx-eq', 3.5); D.ln([w[0] + o, w[1]], [k === 'n' ? 136 : 64, 66], 'fx-rail', 3, 1); } },
      kf: [
        { hip: [100, 46], t: 90, L: LEG_SEAT_ON, A: { n: { a: [-5, 88] }, f: { a: [185, 92] } }, ms: 1000, h: 150 },
        { hip: [100, 46], t: 90, L: LEG_SEAT_ON, A: { n: { a: [72, 88] }, f: { a: [108, 92] } }, ms: 1000, h: 150 }] },
    { id: 'facepull', ad: 'Face pull (kablo)', kalip: 'arkaomuz', yer: ['salon'], mak: true, sev: 1, etki: 'dusuk', met: 3.5, tip: 'tekrar',
      nasil: ['Makarayı yüz hizasına ayarla, ipi iki ucundan tut ve bir adım geri çekil.', 'İpi yüzüne doğru çekerken dirseklerini yukarı ve yana aç; kürek kemiklerini sık.', 'Kollar uzayana kadar kontrollü bırak.'], hata: 'Gövdeyi geriye atarak çekmek.',
      sahne: [['l', 152, 10, 152, 140, 'fx-eq', 4], ['c', 147, 104, 3.2, 'fx-eqf']],
      ciz: (J, D) => { const m = lerpP(J.A.n.e, J.A.f.e, 0.5); D.ln([147, 104], m, 'fx-cable', 1.4, 1); D.ln([m[0], m[1] - 4], [m[0], m[1] + 4], 'fx-eq', 3); },
      kf: [
        { hip: [88, 64], t: 88, L: { n: { to: [96, G] }, f: { to: [80, G] } }, A: { n: { to: [124, 102], s: 1 }, f: { to: [123, 102], s: 1 } }, ms: 1000, h: 150 },
        { hip: [88, 64], t: 92, L: { n: { to: [96, G] }, f: { to: [80, G] } }, A: { n: { to: [98, 110], s: 1 }, f: { to: [97, 110], s: 1 } }, ms: 1000, h: 300 }] },
    { id: 'legextension', ad: 'Leg extension (bacak uzatma)', kalip: 'quad', yer: ['salon'], mak: true, sev: 1, etki: 'dusuk', stres: ['diz'], met: 4.0, tip: 'tekrar',
      nasil: ['Dizlerin makinenin dönme noktasıyla aynı hizada olacak şekilde otur; ped ayak bileğinin önünde.', 'Bacaklarını düzleşene kadar uzat, üstte bir an ön bacağını sık.', 'Kontrollü indir; ağırlığı düşürme.'], hata: 'Kalçayı koltuktan kaldırıp ağırlığı savurmak.',
      sahne: [['l', 82, 38, 82, 10, 'fx-eq', 4], ['r', 58, 37, 104, 42, 'fx-wood', 2], ['l', 70, 44, 65, 92, 'fx-pad', 7], ['l', 56, 10, 112, 10, 'fx-eq', 4], ['c', 104, 46, 3, 'fx-eqf']],
      ciz: (J, D) => { const k = J.L.n.j, a = J.L.n.e; const an = angOf(k, a); D.ln([104, 46], add(a, dir(an), 2), 'fx-rail', 3, 1); D.c(add(a, dir(an + 90), 5.5), 4.4, 'fx-eqf'); },
      kf: [
        { hip: [78, 46], t: 98, L: { n: { a: [0, -90], ft: 0 }, f: { a: [1, -88], ft: 0 } }, A: { n: { to: [82, 46], s: -1 }, f: { to: [80, 46], s: -1 } }, ms: 900, h: 150 },
        { hip: [78, 46], t: 98, L: { n: { a: [0, -6], ft: 84 }, f: { a: [1, -8], ft: 82 } }, A: { n: { to: [82, 46], s: -1 }, f: { to: [80, 46], s: -1 } }, ms: 900, h: 400 }] },
    { id: 'legcurl', ad: 'Leg curl (yüzüstü)', kalip: 'hamstring', yer: ['salon'], mak: true, poz: 'yuzustu', sev: 1, etki: 'dusuk', met: 4.0, tip: 'tekrar',
      nasil: ['Yüzüstü uzan; ped ayak bileklerinin arkasında, dizlerin sehpanın ucunda olsun.', 'Topuklarını kalçana doğru kıvır; kalçanı sehpaya bastır.', 'Kontrollü uzat; ağırlığı düşürme.'], hata: 'Kalçayı sehpadan kaldırmak.',
      sahne: [['r', 48, 31, 114, 36, 'fx-wood', 2], ['l', 58, 31, 58, 10, 'fx-eq', 4], ['l', 106, 31, 106, 10, 'fx-eq', 4], ['l', 114, 33, 120, 20, 'fx-eq', 3], ['l', 46, 33, 46, 10, 'fx-eq', 4], ['c', 46, 33, 3, 'fx-eqf']],
      ciz: (J, D) => { const k = J.L.n.j, a = J.L.n.e; const an = angOf(k, a); const p = add(a, dir(an - 90), 5.5); D.ln([46, 33], add(p, dir(an), -2), 'fx-rail', 3, 1); D.c(p, 4.4, 'fx-eqf'); },
      kf: [
        { hip: [72, 40], t: 4, hd: 8, L: { n: { a: [180, 180], ft: 270 }, f: { a: [181, 180], ft: 270 } }, A: { n: { to: [119, 24], s: -1 }, f: { to: [117, 24], s: -1 } }, ms: 1000, h: 150 },
        { hip: [72, 40], t: 4, hd: 8, L: { n: { a: [180, 72], ft: 180 }, f: { a: [181, 74], ft: 180 } }, A: { n: { to: [119, 24], s: -1 }, f: { to: [117, 24], s: -1 } }, ms: 1000, h: 300 }] },
    { id: 'hipthrust', ad: 'Hip thrust (halter)', kalip: 'gluteiz', yer: ['salon'], agir: true, poz: 'sirtustu', sev: 2, etki: 'dusuk', met: 5.0, tip: 'tekrar',
      nasil: ['Kürek kemiklerini sehpanın kenarına yasla; bar, pedle birlikte kalça kıvrımında.', 'Topuklarından iterek kalçanı gövdenle düz bir çizgi olana kadar kaldır; çeneni hafifçe göğsüne yaklaştır.', 'Tepede kalçanı 1 saniye sık, kontrollü indir.'], hata: 'Beli aşırı çukurlaştırarak kalkmak.',
      sahne: [['r', 22, 30, 54, 36, 'fx-wood', 2], ['l', 28, 30, 28, 10, 'fx-eq', 4], ['l', 48, 30, 48, 10, 'fx-eq', 4]],
      ciz: (J, D) => { const p = add(J.hip, [3, 9]); D.c(p, 10.5, 'fx-plate'); D.c(p, 2.4, 'fx-hub'); },
      kf: [
        { hip: [80, 23], t: 148, L: { n: { to: [109, G] }, f: { to: [107, G] } }, A: { n: { rh: [5, 9], s: -1 }, f: { rh: [4, 9], s: -1 } }, ms: 1000, h: 150 },
        { hip: [84, 41], t: 180, hd: -18, L: { n: { to: [109, G] }, f: { to: [107, G] } }, A: { n: { rh: [5, 9], s: -1 }, f: { rh: [4, 9], s: -1 } }, ms: 1000, h: 500 }] },
    { id: 'abduktor', ad: 'Abduktor makinesi (dış bacak)', kalip: 'abduktor', yer: ['salon'], mak: true, v: 'on', sev: 1, etki: 'dusuk', met: 3.5, tip: 'tekrar',
      nasil: ['Otur, sırtını yasla; pedler dizlerinin dış yanında olsun.', 'Dizlerini yana doğru aç; tepede yan kalçanı sık.', 'Kontrollü kapat; ağırlıkları çarptırma.'], hata: 'Gövdeyi öne eğip hızla açıp kapamak.',
      sahne: SEAT_ON,
      ciz: (J, D) => { for (const k of ['n', 'f']) { const q = J.L[k].j; const o = k === 'n' ? 6 : -6; D.ln([q[0] + o, q[1] + 6], [q[0] + o, q[1] - 7], 'fx-pad', 6); D.ln([q[0] + o, q[1] - 7], [100 + o, 34], 'fx-rail', 3, 1); } },
      kf: [
        { hip: [100, 46], t: 90, L: { n: { a: [-80, -92], k: [0.36, 1] }, f: { a: [-100, -88], k: [0.36, 1] } }, A: ARM_SEAT_ON, ms: 900, h: 150 },
        { hip: [100, 46], t: 90, L: { n: { a: [-25, -97], k: [0.62, 1] }, f: { a: [-155, -83], k: [0.62, 1] } }, A: ARM_SEAT_ON, ms: 900, h: 400 }] },
    { id: 'adduktor', ad: 'Adduktor makinesi (iç bacak)', kalip: 'adduktor', yer: ['salon'], mak: true, v: 'on', sev: 1, etki: 'dusuk', met: 3.5, tip: 'tekrar',
      nasil: ['Otur, sırtını yasla; pedler dizlerinin iç yanında, bacakların açık.', 'Dizlerini iç bacağını sıkarak birbirine yaklaştır.', 'Kontrollü aç; esnemeyi zorlamadan dur.'], hata: 'Ağırlığı hızla bırakıp kasığı zorlamak.',
      sahne: SEAT_ON,
      ciz: (J, D) => { for (const k of ['n', 'f']) { const q = J.L[k].j; const o = k === 'n' ? -5.5 : 5.5; D.ln([q[0] + o, q[1] + 6], [q[0] + o, q[1] - 7], 'fx-pad', 5, 1); D.ln([q[0] + o, q[1] - 7], [100 + o * 2, 34], 'fx-rail', 3, 1); } },
      kf: [
        { hip: [100, 46], t: 90, L: { n: { a: [-25, -97], k: [0.62, 1] }, f: { a: [-155, -83], k: [0.62, 1] } }, A: ARM_SEAT_ON, ms: 900, h: 150 },
        { hip: [100, 46], t: 90, L: { n: { a: [-72, -92], k: [0.4, 1] }, f: { a: [-108, -88], k: [0.4, 1] } }, A: ARM_SEAT_ON, ms: 900, h: 400 }] },
    { id: 'kablocrunch', ad: 'Kablo crunch (diz üstü)', kalip: 'core', yer: ['salon'], mak: true, sev: 1, etki: 'dusuk', stres: ['bel'], met: 3.8, tip: 'tekrar',
      nasil: ['Makaraya dönük diz çök; ipi iki elinle başının yanında tut.', 'Kalçanı sabit tutarak karnınla gövdeni dirseklerin dizlerine yaklaşana kadar kıvır.', 'Kontrollü dikleş; kollarla çekme.'], hata: 'Kalçadan eğilip ağırlığı kollarla çekmek.',
      sahne: [['r', 56, 8.5, 124, 10.5, 'fx-mat', 1], ['l', 152, 10, 152, 140, 'fx-eq', 4], ['c', 147, 134, 3.2, 'fx-eqf']],
      ciz: (J, D) => { const m = lerpP(J.A.n.e, J.A.f.e, 0.5); D.ln([147, 134], m, 'fx-cable', 1.4, 1); },
      kf: [
        { hip: [92, 40], t: 85, L: { n: { a: [-80, 180], ft: 180 }, f: { a: [-82, 180], ft: 180 } }, A: { n: { rs: [4, 9], s: -1 }, f: { rs: [3, 9], s: -1 } }, ms: 900, h: 150 },
        { hip: [92, 40], t: 24, hd: -28, L: { n: { a: [-80, 180], ft: 180 }, f: { a: [-82, 180], ft: 180 } }, A: { n: { rs: [11, 1], s: -1 }, f: { rs: [10, 1], s: -1 } }, ms: 900, h: 400 }] },
    { id: 'backextension', ad: 'Sırt ekstansiyonu (45°)', kalip: 'sirt', yer: ['salon'], mak: true, agir: true, poz: 'yuzustu', sev: 1, etki: 'dusuk', stres: ['bel'], met: 3.5, tip: 'tekrar',
      nasil: ['Ayak bileklerini pedin altına sabitle; üst ped kalça kemiğinin hemen altında olsun.', 'Kollarını göğsünde çaprazla, gövdeni sırtın düz kalacak şekilde aşağı indir.', 'Kalçanı sıkarak gövdeni bacaklarınla düz bir çizgiye kadar kaldır; daha geriye gitme.'], hata: 'Tepede beli aşırı geriye bükmek.',
      sahne: [['l', 44, 10, 46, 26, 'fx-eq', 4], ['c', 46.5, 26.5, 3.6, 'fx-eqf'], ['l', 57, 14, 99, 56, 'fx-eqbox', 5], ['l', 99, 56, 108, 10, 'fx-eq', 4], ['l', 84, 47, 97, 60, 'fx-pad', 8]],
      kf: [
        { hip: [86, 58], t: 45, L: { n: { a: [225, 225], ft: -45 }, f: { a: [226, 224], ft: -46 } }, A: { n: { to: chestPt([86, 58], 45, 1), s: -1 }, f: { to: chestPt([86, 58], 45, 0), s: -1 } }, ms: 1100, h: 300 },
        { hip: [86, 58], t: -48, L: { n: { a: [225, 225], ft: -45 }, f: { a: [226, 224], ft: -46 } }, A: { n: { to: chestPt([86, 58], -48, 1), s: -1 }, f: { to: chestPt([86, 58], -48, 0), s: -1 } }, ms: 1100, h: 200 }] },
    { id: 'kablokickback', ad: 'Kablo kickback (kalça)', kalip: 'gluteiz', yer: ['salon'], mak: true, tek: true, sev: 1, etki: 'dusuk', met: 4.0, tip: 'tekrar',
      nasil: ['Ayak bileğine kayışı tak, makineye dönük dur ve iki elinle tutun.', 'Gövden hafif öne eğik, bacağını dizi hafif bükük şekilde geriye it.', 'Tepede kalçanı sık, kontrollü geri getir; belini çukurlaştırma.'], hata: 'Bacağı belden savurarak kaldırmak.',
      sahne: [['l', 152, 10, 152, 130, 'fx-eq', 4], ['c', 147, 16, 3.2, 'fx-eqf'], ['l', 130, 96, 150, 96, 'fx-eq', 3]],
      ciz: (J, D) => { const a = J.L.n.e; D.ln([147, 16], a, 'fx-cable', 1.4, 1); D.c(a, 2.6, 'fx-eqf'); },
      kf: [
        { hip: [92, 64], t: 72, L: { n: { a: [-78, -102], ft: 0 }, f: { to: [96, G] } }, A: { n: { to: [130, 96], s: -1 }, f: { to: [129, 96], s: -1 } }, ms: 900, h: 150 },
        { hip: [92, 64], t: 70, L: { n: { a: [-130, -122], ft: -40 }, f: { to: [96, G] } }, A: { n: { to: [130, 96], s: -1 }, f: { to: [129, 96], s: -1 } }, ms: 900, h: 350 }] },
    { id: 'kneeraise', ad: 'Paralel barda diz çekme', kalip: 'altkarin', yer: ['salon'], mak: true, agir: false, sev: 2, etki: 'dusuk', met: 4.0, tip: 'tekrar',
      nasil: ['Ön kollarını pedlere koy, sırtını arka mindere yasla; bacakların sarkık.', 'Karnını sıkarak dizlerini göğsüne doğru çek; kalçan hafifçe öne kıvrılsın.', 'Bacaklarını sallanmadan yavaşça indir.'], hata: 'Bacakları savurarak sallanmak.',
      sahne: [['l', 82, 10, 82, 130, 'fx-eq', 4], ['l', 66, 10, 100, 10, 'fx-eq', 4], ['l', 87, 66, 87, 120, 'fx-pad', 7], ['l', 84, 83, 116, 83, 'fx-pad', 5], ['c', 118, 83, 2.6, 'fx-eqf']],
      kf: [
        { hip: [95, 70], t: 90, L: { n: { a: [-88, -92], ft: -15 }, f: { a: [-90, -94], ft: -15 } }, A: { n: { a: [-92, 0] }, f: { a: [-90, 1] } }, ms: 1000, h: 200 },
        { hip: [97, 71], t: 94, L: { n: { a: [16, -80], ft: 0 }, f: { a: [14, -82], ft: 0 } }, A: { n: { a: [-92, 0] }, f: { a: [-90, 1] } }, ms: 1000, h: 400 }] },
    // --- kardiyo makineleri ---
    { id: 'eliptik', ad: 'Eliptik bisiklet', kalip: 'kardiyo', yer: ['salon'], mak: true, sev: 1, etki: 'dusuk', met: 5.0, tip: 'dk',
      nasil: ['Pedallara bas, tutamakları kavra ve yavaş başla.', 'Bacaklarınla iterken kollarınla tutamakları itip çek; dik dur.', 'Konuşabileceğin ama zorlandığın bir dirence çıkar.'], hata: 'Parmak ucunda kalmak, tutamaklara yaslanmak.',
      sahne: [['r', 58, 10, 150, 15, 'fx-eqbox', 3], ['c', 140, 30, 12, 'fx-wheel'], ['l', 140, 40, 126, 108, 'fx-eq', 4], ['r', 118, 106, 134, 112, 'fx-eqbox', 2]],
      ciz: (J, D) => { for (const k of ['f', 'n']) { const a = J.L[k].e; D.ln([a[0] - 6, a[1] - 3.5], [a[0] + 12, a[1] - 3.5], 'fx-eq', 3.5, 1); D.ln([a[0] + 3, a[1] - 3.5], [140, 30], 'fx-rail', 2.5, 1); D.ln([118, 34], J.A[k].e, 'fx-rail', 3, 1); } },
      kf: [0, 1, 2, 3, 4, 5, 6, 7].map((i) => { const ph = rad(-i * 45); const p = (o) => [101 + 13 * Math.cos(ph + o), 25 + 5 * Math.sin(ph + o)]; const w = (o) => [111 - 8 * Math.cos(ph + o), 92]; return { hip: [93, 69], t: 86, L: { n: { to: p(0), ft: 0 }, f: { to: p(Math.PI), ft: 0 } }, A: { n: { to: w(0), s: -1 }, f: { to: w(Math.PI), s: -1 } }, ms: 210 }; }) },
    { id: 'kurek', ad: 'Kürek çekme makinesi', kalip: 'kardiyo', yer: ['salon'], mak: true, sev: 1, etki: 'dusuk', stres: ['bel'], met: 7.0, tip: 'dk',
      nasil: ['Ayaklarını kayışlara sabitle, tutamağı kollar düz tut.', 'Önce bacaklarla it, sonra gövdeyi hafif geriye yatır, en son tutamağı karnına çek.', 'Dönüşte sırayı tersine çevir: kollar, gövde, sonra dizler.'], hata: 'Sırtı yuvarlayarak kollarla çekmek.',
      sahne: [['r', 30, 12, 150, 16, 'fx-eqbox', 2], ['c', 146, 34, 12, 'fx-wheel'], ['l', 114, 16, 122, 34, 'fx-eq', 4]],
      ciz: (J, D) => { const h = J.hip; D.ln([h[0] - 9, 18.5], [h[0] + 9, 18.5], 'fx-pad', 5, 1); const m = lerpP(J.A.n.e, J.A.f.e, 0.5); D.ln([138, 36], m, 'fx-cable', 1.4, 1); D.ln([m[0], m[1] - 4], [m[0], m[1] + 4], 'fx-eq', 3); },
      kf: [
        { hip: [84, 25], t: 72, L: { n: { to: [116, 22], ft: 68 }, f: { to: [115, 22], ft: 68 } }, A: { n: { to: [124, 36], s: -1 }, f: { to: [123, 36], s: -1 } }, ms: 520, h: 80 },
        { hip: [62, 25], t: 90, L: { n: { to: [112, 22], ft: 68 }, f: { to: [111, 22], ft: 68 } }, A: { n: { to: [96, 52], s: -1 }, f: { to: [95, 52], s: -1 } }, ms: 380 },
        { hip: [62, 25], t: 106, L: { n: { to: [112, 22], ft: 68 }, f: { to: [111, 22], ft: 68 } }, A: { n: { to: [69, 46], s: -1 }, f: { to: [68, 46], s: -1 } }, ms: 450, h: 120 },
        { hip: [62, 25], t: 90, L: { n: { to: [112, 22], ft: 68 }, f: { to: [111, 22], ft: 68 } }, A: { n: { to: [96, 52], s: -1 }, f: { to: [95, 52], s: -1 } }, ms: 600 }] },
    { id: 'merdiven', ad: 'Merdiven makinesi', kalip: 'kardiyo', yer: ['salon'], mak: true, sev: 1, etki: 'orta', stres: ['diz'], met: 8.8, tip: 'dk',
      nasil: ['Tutamaklara hafifçe tutun, yavaş hızla başla.', 'Basamaklara tüm ayak tabanınla bas; dik dur.', 'Tutamaklara asılmadan, nefesinin ritmini koruyarak çık.'], hata: 'Tutamaklara yaslanıp ağırlığı kollara vermek.',
      sahne: [['r', 96, 10, 152, 24, 'fx-eqbox', 2], ['r', 110, 24, 152, 38, 'fx-eqbox', 2], ['r', 124, 38, 152, 52, 'fx-eqbox', 2], ['l', 146, 52, 146, 86, 'fx-eq', 4], ['l', 112, 86, 150, 86, 'fx-eq', 4]],
      kf: [
        { hip: [98, 76], t: 84, L: { n: { to: [116, 41] }, f: { to: [102, 27] } }, A: { n: { to: [118, 87], s: -1 }, f: { to: [116, 87], s: -1 } }, ms: 300 },
        { hip: [98, 78], t: 84, L: { n: { to: [109, 34] }, f: { to: [109, 47] } }, A: { n: { to: [118, 87], s: -1 }, f: { to: [116, 87], s: -1 } }, ms: 300 },
        { hip: [98, 76], t: 84, L: { n: { to: [102, 27] }, f: { to: [116, 41] } }, A: { n: { to: [118, 87], s: -1 }, f: { to: [116, 87], s: -1 } }, ms: 300 },
        { hip: [98, 78], t: 84, L: { n: { to: [109, 47] }, f: { to: [109, 34] } }, A: { n: { to: [118, 87], s: -1 }, f: { to: [116, 87], s: -1 } }, ms: 300 }] },

    // ===== Bölgesel hareketler (salon + ev) =====
    { id: 'lateralraise', ad: 'Yana açış (dambıl)', kalip: 'yanomuz', yer: ['ev', 'salon'], ekip: ['dambil'], props: ['dambil'], v: 'on', sev: 1, etki: 'dusuk', stres: ['omuz'], met: 3.5, tip: 'tekrar',
      nasil: ['Dambıllar yanlarında, dirseklerin hafif bükük dur.', 'Kollarını omuz hizasına kadar yana kaldır.', 'Yavaşça indir; ağırlığı sallayarak kaldırma.'], hata: 'Omuzları kulaklara kaldırmak, ağır dambılla sallanmak.',
      kf: [
        { hip: [100, 64], t: 90, L: { n: { to: [106, G] }, f: { to: [94, G] } }, A: { n: { a: [-82, -84] }, f: { a: [-98, -96] } }, ms: 1000, h: 200 },
        { hip: [100, 64], t: 90, L: { n: { to: [106, G] }, f: { to: [94, G] } }, A: { n: { a: [4, -4] }, f: { a: [176, 184] } }, ms: 1000, h: 300 }] },
    { id: 'overheadtriceps', ad: 'Baş üstü triceps uzatma (dambıl)', kalip: 'triceps', yer: ['ev', 'salon'], ekip: ['dambil'], props: ['dambilGogus'], sev: 1, etki: 'dusuk', stres: ['omuz'], met: 4.0, tip: 'tekrar',
      nasil: ['Tek dambılı iki elinle başının üstünde tut; karnını sık.', 'Dirseklerini kulaklarının yanında sabit tutarak dambılı başının arkasına indir.', 'Kollarını uzatarak başlangıca dön.'], hata: 'Dirsekleri yana açmak, beli çukurlaştırmak.',
      kf: [
        Object.assign(stand(94), { A: { n: { a: [94, 92] }, f: { a: [95, 93] } }, ms: 1000, h: 150 }),
        Object.assign(stand(94), { A: { n: { a: [104, -118] }, f: { a: [105, -117] } }, ms: 1000, h: 250 })] },
    { id: 'pikepushup', ad: 'Pike şınav', kalip: 'itmedikey', yer: ['ev', 'salon'], poz: 'yuzustu', sev: 2, etki: 'dusuk', stres: ['omuz'], met: 5.0, tip: 'tekrar',
      nasil: ['Şınav pozisyonundan kalçanı yukarı kaldır; vücudun ters V olsun.', 'Dirseklerini bükerek başını ellerinin arasına, yere doğru indir.', 'Avuçlarından iterek kollarını uzat.'], hata: 'Kalçayı düşürüp normal şınava dönmek.',
      kf: [
        { hip: [89.5, 57.2], t: -22, L: { n: { a: [240, 240], ft: -10 }, f: { a: [240, 240], ft: -10 } }, A: { n: { to: [126, G] }, f: { to: [124, G] } }, ms: 1000, h: 150 },
        { hip: [93.3, 54.8], t: -42.9, L: { n: { a: [235, 235], ft: -10 }, f: { a: [235, 235], ft: -10 } }, A: { n: { to: [126, G] }, f: { to: [124, G] } }, ms: 1000, h: 150 }] },
    { id: 'bulgarian', ad: 'Bulgar split squat', kalip: 'tekbacak', yer: ['ev', 'salon'], ekip: ['sandalye'], tek: true, sev: 2, etki: 'orta', stres: ['diz'], met: 5.5, tip: 'tekrar',
      nasil: ['Arka ayağının üstünü sehpaya ya da sağlam bir sandalyeye koy; öndeki ayak bir adım ileride.', 'Gövden dik, arka dizini yere doğru indir; öndeki diz ayak bileğinin üstünde kalsın.', 'Öndeki topuktan iterek kalk; set bitince bacak değiştir.'], hata: 'Öndeki dizi içe çökertmek, öndeki ayağı çok yakına koymak.',
      sahne: [['r', 40, 30, 72, 35, 'fx-wood', 2], ['l', 44, 30, 44, 10, 'fx-eq', 3], ['l', 68, 30, 68, 10, 'fx-eq', 3]],
      kf: [
        { hip: [92, 61], t: 86, L: { n: { to: [114, G] }, f: { to: [62, 39], ft: 178 } }, A: armsDown, ms: 1000, h: 150 },
        { hip: [88, 38], t: 84, L: { n: { to: [114, G] }, f: { to: [62, 39], ft: 178 } }, A: armsDown, ms: 1000, h: 200 }] },
    { id: 'sumosquat', ad: 'Sumo squat', kalip: 'diz', yer: ['ev', 'salon'], v: 'on', sev: 1, etki: 'orta', stres: ['diz'], met: 5.0, tip: 'tekrar',
      nasil: ['Ayaklarını omuzlarından geniş aç, parmak uçların dışa baksın.', 'Ellerini göğsünde birleştir; dizlerini ayak uçları yönünde dışa iterek çömel.', 'Topuklarından iterek kalk, tepede iç bacağını ve kalçanı sık.'], hata: 'Dizleri içe kaçırmak.',
      kf: [
        { hip: [100, 61], t: 90, L: { n: { to: [124, G] }, f: { to: [76, G] } }, A: { n: { rs: [3, -15], s: 1 }, f: { rs: [-3, -15], s: -1 } }, ms: 1000, h: 200 },
        { hip: [100, 38], t: 90, L: { n: { to: [124, G] }, f: { to: [76, G] } }, A: { n: { rs: [3, -15], s: 1 }, f: { rs: [-3, -15], s: -1 } }, ms: 1000, h: 200 }] },
    { id: 'yanlunge', ad: 'Yana hamle', kalip: 'tekbacak', yer: ['ev', 'salon'], v: 'on', sev: 1, etki: 'orta', stres: ['diz'], met: 5.0, tip: 'tekrar',
      nasil: ['Ayaklarını geniş aç, parmak uçları öne baksın; ellerini göğsünde birleştir.', 'Ağırlığını bir bacağa verip kalçanı geriye ve yana indir; diğer bacak düz kalsın.', 'Bükük bacağın topuğundan iterek ortaya dön, taraf değiştir.'], hata: 'Bükük dizin ayak ucunu çok geçmesi, topuğun kalkması.',
      kf: [
        { hip: [100, 54], t: 90, L: { n: { to: [132, G] }, f: { to: [68, G] } }, A: { n: { rs: [3, -15], s: 1 }, f: { rs: [-3, -15], s: -1 } }, ms: 900, h: 100 },
        { hip: [118, 38], t: 86, L: { n: { to: [132, G] }, f: { to: [68, G] } }, A: { n: { rs: [3, -15], s: 1 }, f: { rs: [-3, -15], s: -1 } }, ms: 900, h: 200 },
        { hip: [100, 54], t: 90, L: { n: { to: [132, G] }, f: { to: [68, G] } }, A: { n: { rs: [3, -15], s: 1 }, f: { rs: [-3, -15], s: -1 } }, ms: 900, h: 100 },
        { hip: [82, 38], t: 94, L: { n: { to: [132, G] }, f: { to: [68, G] } }, A: { n: { rs: [3, -15], s: 1 }, f: { rs: [-3, -15], s: -1 } }, ms: 900, h: 200 }] },
    { id: 'calfraise', ad: 'Baldır kaldırma', kalip: 'baldir', yer: ['ev', 'salon'], ekip: ['basamak'], sev: 1, etki: 'dusuk', met: 3.0, tip: 'tekrar',
      nasil: ['Ayak uçlarınla basamağın kenarına bas; dengen için bir yere tutun.', 'Parmak uçlarında olabildiğince yükseğe kalk, tepede 1 saniye bekle.', 'Topuklarını basamak hizasının biraz altına kadar yavaşça indir.'], hata: 'Dizleri bükerek yaylanmak, hızlı yapmak.',
      sahne: [['r', 97, 10, 142, 22, 'fx-wood', 3], ['l', 132, 22, 132, 92, 'fx-eq', 3], ['l', 116, 92, 140, 92, 'fx-eq', 4]],
      kf: [
        { hip: [96, 72], t: 90, L: { n: { to: [99, 21], ft: 18 }, f: { to: [97, 21], ft: 18 } }, A: { n: { to: [120, 93], s: -1 }, f: { to: [118, 93], s: -1 } }, ms: 900, h: 150 },
        { hip: [96, 80], t: 90, L: { n: { to: [99, 29], ft: -48 }, f: { to: [97, 29], ft: -48 } }, A: { n: { to: [120, 93], s: -1 }, f: { to: [118, 93], s: -1 } }, ms: 900, h: 500 }] },
    { id: 'yanabacak', ad: 'Ayakta yana bacak açma', kalip: 'abduktor', yer: ['ev', 'salon'], v: 'on', tek: true, sev: 1, etki: 'dusuk', met: 3.5, tip: 'tekrar',
      nasil: ['Dik dur, ellerini beline koy; gerekirse bir elinle duvara tutun.', 'Bir bacağını dizini kilitlemeden yana kaldır; ayak ucu öne baksın.', 'Gövdeni yana yatırmadan yavaşça indir; set bitince taraf değiştir.'], hata: 'Gövdeyi yana eğerek bacağı yüksek kaldırmaya çalışmak.',
      kf: [
        { hip: [98, 64], t: 90, L: { n: { to: [104, G] }, f: { to: [92, G] } }, A: { n: { rh: [12, 7], s: 1 }, f: { rh: [-12, 7], s: -1 } }, ms: 900, h: 150 },
        { hip: [98, 64], t: 95, L: { n: { a: [-52, -52] }, f: { to: [93, G] } }, A: { n: { rh: [12, 7], s: 1 }, f: { rh: [-12, 7], s: -1 } }, ms: 900, h: 350 }] },
    { id: 'yanyatisbacak', ad: 'Yan yatarak bacak kaldırma', kalip: 'abduktor', yer: ['ev', 'salon'], ekip: ['mat'], props: ['mat'], v: 'on', tek: true, sev: 1, etki: 'dusuk', met: 3.0, tip: 'tekrar',
      nasil: ['Yan yat, alttaki kolunu başının altına koy; bacakların üst üste ve düz.', 'Üstteki bacağını ayak ucu öne bakacak şekilde kalça hizasının biraz üstüne kaldır.', 'Yavaşça indir; kalçanı geriye devirme. Set bitince taraf değiştir.'], hata: 'Bacağı öne alıp ön bacakla kaldırmak.',
      kf: [
        { hip: [100, 20], t: 180, L: { n: { a: [-12, -12] }, f: { a: [0, 0] } }, A: { n: { to: [97, 29], s: 1 }, f: { a: [176, 176] } }, ms: 900, h: 150 },
        { hip: [100, 20], t: 180, L: { n: { a: [26, 26] }, f: { a: [0, 0] } }, A: { n: { to: [97, 29], s: 1 }, f: { a: [176, 176] } }, ms: 900, h: 400 }] },
    { id: 'donkeykick', ad: 'Donkey kick (dört ayak)', kalip: 'gluteiz', yer: ['ev', 'salon'], ekip: ['mat'], props: ['mat'], tek: true, sev: 1, etki: 'dusuk', met: 3.5, tip: 'tekrar',
      nasil: ['Eller omuz altında, dizler kalça altında dört ayak dur.', 'Dizin 90 derece bükük kalarak bir ayağının tabanını tavana doğru it.', 'Tepede kalçanı sık, belini çukurlaştırmadan indir; taraf değiştir.'], hata: 'Bacağı kaldırırken beli çökertmek.',
      kf: [
        { hip: [80, 40], t: 13.5, L: { n: { a: [-90, 180], ft: 180 }, f: { a: [-90, 180], ft: 180 } }, A: { n: { a: [-90, -90] }, f: { a: [-90, -90] } }, ms: 800, h: 100 },
        { hip: [80, 40], t: 13.5, L: { n: { a: [172, 84], ft: 175 }, f: { a: [-90, 180], ft: 180 } }, A: { n: { a: [-90, -90] }, f: { a: [-90, -90] } }, ms: 800, h: 500 }] },
    { id: 'tekbacakkopru', ad: 'Tek bacak kalça köprüsü', kalip: 'gluteiz', yer: ['ev', 'salon'], ekip: ['mat'], props: ['mat'], poz: 'sirtustu', tek: true, sev: 1, etki: 'dusuk', met: 3.8, tip: 'tekrar',
      nasil: ['Sırtüstü uzan, bir dizin bükük; diğer bacağını düz uzat.', 'Yerdeki topuktan iterek kalçanı kaldır; uzattığın bacak gövdenle aynı çizgide olsun.', 'Kalçanı yavaşça indir; set bitince taraf değiştir.'], hata: 'Kalçanın bir yana düşmesi.',
      kf: [
        { hip: [95, 19], t: 181, L: { n: { to: [124, G + 2] }, f: { a: [40, 40] } }, A: { n: { a: [-4, -2] }, f: { a: [-3, -1] } }, ms: 900, h: 150 },
        { hip: [91, 37], t: 211, L: { n: { to: [124, G + 2] }, f: { a: [31, 31] } }, A: { n: { a: [-30, -2] }, f: { a: [-28, -1] } }, ms: 900, h: 500 }] },
    { id: 'russiantwist', ad: 'Rus twisti', kalip: 'oblik', yer: ['ev', 'salon'], ekip: ['mat'], props: ['mat'], v: 'on', sev: 1, etki: 'dusuk', stres: ['bel'], met: 4.0, tip: 'tekrar',
      nasil: ['Dizlerin bükük otur, gövdeni hafifçe geriye yatır; zorlanırsan topukların yerde kalsın.', 'Ellerini birleştir ve omuzlarını çevirerek elleri kalçanın yanına götür.', 'Diğer tarafa çevir; hareket gövdeden gelsin, kollardan değil.'], hata: 'Sadece kolları sallamak, sırtı yuvarlamak.',
      kf: [
        { hip: [100, 22], t: 87, L: RT_L, A: { n: { to: [126, 42], s: -1 }, f: { to: [122, 44], s: 1 } }, ms: 650, h: 150 },
        { hip: [100, 22], t: 93, L: RT_L, A: { n: { to: [78, 44], s: -1 }, f: { to: [74, 42], s: 1 } }, ms: 650, h: 150 }] },
    { id: 'yanplank', ad: 'Yan plank', kalip: 'oblik', yer: ['ev', 'salon'], ekip: ['mat'], props: ['mat'], v: 'on', tek: true, sev: 1, etki: 'dusuk', stres: ['omuz'], met: 3.8, tip: 'sure',
      nasil: ['Yan yat; dirseğin omzunun altında, bacakların üst üste.', 'Kalçanı kaldırarak baştan topuğa düz bir çizgi oluştur; üst kolunu tavana uzat.', 'Kalçayı düşürmeden süreyi tamamla, taraf değiştir. Zorlanırsan alttaki dizini yere koy.'], hata: 'Kalçanın sarkması, omzun kulağa yaklaşması.',
      kf: [
        { hip: [87.3, 33], t: 16.2, L: { n: { a: [196.2, 196.2] }, f: { to: [41, 21] } }, A: { n: { a: [-90, 0] }, f: { a: [106, 106] } }, ms: 1600 },
        { hip: [87.3, 31.8], t: 15.4, L: { n: { a: [196.2, 196.2] }, f: { to: [41, 21] } }, A: { n: { a: [-90, 0] }, f: { a: [106, 106] } }, ms: 1600 }] },
    { id: 'reversecrunch', ad: 'Ters mekik', kalip: 'altkarin', yer: ['ev', 'salon'], ekip: ['mat'], props: ['mat'], poz: 'sirtustu', sev: 1, etki: 'dusuk', stres: ['bel'], met: 3.8, tip: 'tekrar',
      nasil: ['Sırtüstü uzan, kolların yanlarda; dizlerin 90 derece bükük havada.', 'Karnını sıkarak kalçanı yerden hafifçe kaldır, dizlerini göğsüne yaklaştır.', 'Kalçanı yavaşça yere indir; bacakları sallama.'], hata: 'Bacakları savurarak momentumla kalkmak.',
      kf: [
        { hip: [96, 17], t: 180, L: { n: { a: [90, 0], ft: 30 }, f: { a: [92, 2], ft: 30 } }, A: { n: { a: [-3, -1] }, f: { a: [-2, 0] } }, ms: 800, h: 150 },
        { hip: [98, 21], t: 186, L: { n: { a: [134, 22], ft: 50 }, f: { a: [136, 24], ft: 50 } }, A: { n: { a: [-3, -1] }, f: { a: [-2, 0] } }, ms: 800, h: 350 }] },
    { id: 'bicyclecrunch', ad: 'Bisiklet mekik', kalip: 'oblik', yer: ['ev', 'salon'], ekip: ['mat'], props: ['mat'], poz: 'sirtustu', sev: 1, etki: 'dusuk', stres: ['bel'], met: 4.0, tip: 'tekrar',
      nasil: ['Sırtüstü uzan, ellerini başının arkasına koy; omuzlarını hafifçe kaldır.', 'Bir dizini göğsüne çekerken karşı dirseğini ona doğru döndür, diğer bacağı uzat.', 'Pedal çevirir gibi taraf değiştir; boynunu ellerinle çekme.'], hata: 'Başı ellerle öne çekmek, hızla savurmak.',
      kf: [
        { hip: [96, 17], t: 158, hd: -14, L: { n: { a: [128, 8], ft: 20 }, f: { a: [22, 18], ft: 20 } }, A: { n: { rs: [-10, 6], s: -1 }, f: { rs: [-9, 7], s: -1 } }, ms: 600, h: 120 },
        { hip: [96, 17], t: 162, hd: -14, L: { n: { a: [22, 18], ft: 20 }, f: { a: [128, 8], ft: 20 } }, A: { n: { rs: [-10, 6], s: -1 }, f: { rs: [-9, 7], s: -1 } }, ms: 600, h: 120 }] },

    // ===== Destek (bel, diz, omuz için güçlendirme) =====
    { id: 'pelviktilt', ad: 'Pelvik tilt (bel düzleştirme)', kalip: 'destek', yer: ['ev', 'salon'], ekip: ['mat'], props: ['mat'], poz: 'sirtustu', sev: 1, etki: 'dusuk', met: 2.5, tip: 'tekrar',
      nasil: ['Sırtüstü uzan, dizlerin bükük, ayak tabanların yerde.', 'Karnını hafifçe içe çekip kalçanı kıvırarak bel boşluğunu yere bastır.', '3–5 saniye tut, nefesini tutmadan bırak.'], hata: 'Kalçayı yerden yüksek kaldırmak, nefesi tutmak.',
      kf: [
        { hip: [95, 17], t: 181, L: { n: { to: [124, G + 2] }, f: { to: [122, G + 2] } }, A: { n: { a: [-4, -2] }, f: { a: [-3, -1] } }, ms: 900, h: 300 },
        { hip: [95.5, 19.5], t: 185, L: { n: { to: [124, G + 2] }, f: { to: [122, G + 2] } }, A: { n: { a: [-4, -2] }, f: { a: [-3, -1] } }, ms: 900, h: 1200 }] },
    { id: 'kedideve', ad: 'Kedi–deve', kalip: 'destek', yer: ['ev', 'salon'], ekip: ['mat'], props: ['mat'], sev: 1, etki: 'dusuk', met: 2.5, tip: 'tekrar',
      nasil: ['Eller omuz altında, dizler kalça altında dört ayak dur.', 'Nefes verirken sırtını tavana doğru yuvarla, başını içe al.', 'Nefes alırken göğsünü öne aç, başını hafifçe kaldır; ağrısız aralıkta yavaşça tekrarla.'], hata: 'Hızlı ve zorlayarak yapmak.',
      kf: [
        { hip: [79, 38], t: 19, hd: -45, L: { n: { a: [-86, 180], ft: 180 }, f: { a: [-86, 180], ft: 180 } }, A: { n: { to: [112, G] }, f: { to: [111, G] } }, ms: 1300, h: 500 },
        { hip: [80, 41], t: 9, hd: 30, L: { n: { a: [-90, 180], ft: 180 }, f: { a: [-90, 180], ft: 180 } }, A: { n: { to: [112, G] }, f: { to: [111, G] } }, ms: 1300, h: 500 }] },
    { id: 'duzbacak', ad: 'Düz bacak kaldırma', kalip: 'destek', yer: ['ev', 'salon'], ekip: ['mat'], props: ['mat'], poz: 'sirtustu', tek: true, sev: 1, etki: 'dusuk', met: 2.8, tip: 'tekrar',
      nasil: ['Sırtüstü uzan; bir dizin bükük, diğer bacağın düz.', 'Düz bacağın ön uyluğunu sıkıp dizini kilitlemeden bacağını diğer diz hizasına kaldır.', 'Yavaşça indir; set bitince taraf değiştir.'], hata: 'Belini yerden kaldırmak, bacağı savurmak.',
      kf: [
        { hip: [95, 17], t: 180, L: { n: { a: [0, 0], ft: 70 }, f: { to: [122, G + 2] } }, A: { n: { a: [-3, -1] }, f: { a: [-2, 0] } }, ms: 1000, h: 200 },
        { hip: [95, 17], t: 180, L: { n: { a: [40, 40], ft: 110 }, f: { to: [122, G + 2] } }, A: { n: { a: [-3, -1] }, f: { a: [-2, 0] } }, ms: 1000, h: 500 }] },
    { id: 'duvarmelegi', ad: 'Duvar meleği', kalip: 'destek', yer: ['ev', 'salon'], ekip: ['duvar'], v: 'on', sev: 1, etki: 'dusuk', met: 2.8, tip: 'tekrar',
      nasil: ['Sırtın, başın ve kalçan duvara değecek şekilde dur; ayakların duvardan bir adım önde.', 'Kollarını dirsekler omuz hizasında, ön kollar yukarı bakacak şekilde duvara yasla.', 'Kollarını duvardan ayırmadan yukarı kaydır, sonra yavaşça indir; ağrısız aralıkta kal.'], hata: 'Bel boşluğunu artırıp kaburgaları öne itmek.',
      sahne: [['r', 58, 10, 142, 138, 'fx-wall', 2]],
      kf: [
        { hip: [100, 64], t: 90, L: { n: { to: [107, G] }, f: { to: [93, G] } }, A: { n: { a: [4, 90] }, f: { a: [176, 90] } }, ms: 1300, h: 200 },
        { hip: [100, 64], t: 90, L: { n: { to: [107, G] }, f: { to: [93, G] } }, A: { n: { a: [52, 78] }, f: { a: [128, 102] } }, ms: 1300, h: 300 }] },

    // ===== Esneme (ek) =====
    { id: 'baldiresnetme', ad: 'Baldır esnetme (duvarda)', kalip: 'esneme', yer: ['ev', 'salon'], ekip: ['duvar'], tek: true, sev: 1, etki: 'dusuk', met: 2.3, tip: 'sure',
      nasil: ['Ellerinle duvara dayan, bir ayağın arkada.', 'Arkadaki bacak düz, topuğu yerde kalsın; öndeki dizini bük.', 'Baldırda gerilme hissedince bekle; taraf değiştir.'], hata: 'Arka topuğu yerden kaldırmak.',
      sahne: [['r', 147, 10, 153, 135, 'fx-wall', 0]],
      kf: [
        { hip: [100, 56], t: 70, L: { n: { to: [118, G] }, f: { to: [70, G], ft: 0 } }, A: { n: { to: [146, 95] }, f: { to: [146, 93] } }, ms: 1800 },
        { hip: [102, 55], t: 68, L: { n: { to: [118, G] }, f: { to: [70, G], ft: 0 } }, A: { n: { to: [146, 95] }, f: { to: [146, 93] } }, ms: 1800 }] },
    { id: 'gogusesnetme', ad: 'Göğüs esnetme (kapı kenarı)', kalip: 'esneme', yer: ['ev', 'salon'], ekip: ['duvar'], tek: true, sev: 1, etki: 'dusuk', met: 2.3, tip: 'sure',
      nasil: ['Ön kolunu kapı kasasına ya da duvar köşesine dayan; dirseğin omuz hizasında.', 'Göğsünü yavaşça öne doğru it.', 'Göğüs ve omuz önünde gerilme hissedince bekle; taraf değiştir.'], hata: 'Omzu kulağa doğru kaldırmak, zorlamak.',
      sahne: [['r', 74, 10, 80, 135, 'fx-wall', 0]],
      kf: [
        { hip: [100, 64], t: 90, L: { n: { to: [110, G] }, f: { to: [94, G] } }, A: { n: { to: [84, 115], s: 1 }, f: { a: [-88, -86] } }, ms: 1800 },
        { hip: [104, 63], t: 84, L: { n: { to: [110, G] }, f: { to: [94, G] } }, A: { n: { to: [84, 115], s: 1 }, f: { a: [-86, -84] } }, ms: 1800 }] },
    // ===== Ek salon makineleri ve aletleri =====
    { id: 'hacksquat', ad: 'Hack squat makinesi', kalip: 'diz', yer: ['salon'], mak: true, sev: 1, etki: 'dusuk', stres: ['diz'], met: 5.0, tip: 'tekrar',
      nasil: ['Sırtını mindere, omuzlarını pedlerin altına yerleştir; ayaklar platformda omuz genişliğinde.', 'Kilidi aç, dizlerini bükerek kızağı uyluklar platforma paralel olana kadar indir.', 'Topuklarından iterek kalk; dizleri tam kilitleme.'], hata: 'Topukları platformdan kaldırmak, dizleri içe çökertmek.',
      sahne: [['l', 91, 10, 63, 120, 'fx-eq', 4], ['l', 104, 14, 128, 34, 'fx-eq', 5], ['l', 54, 10, 132, 10, 'fx-eq', 4]],
      ciz: (J, D) => { const a = angOf(J.hip, J.sh); const b = dir(a + 90); D.ln(add(J.hip, b, 6), add(add(J.sh, b, 6), dir(a), 3), 'fx-pad', 7, 1); D.c(add(J.sh, dir(a), 3), 3.6, 'fx-eqf'); },
      kf: [
        { hip: [88, 62], t: 104, L: { n: { to: [114, 21], ft: 38 }, f: { to: [112, 21], ft: 38 } }, A: { n: { rs: [7, -6], s: -1 }, f: { rs: [6, -6], s: -1 } }, ms: 1000, h: 200 },
        { hip: [93.3, 40.7], t: 104, L: { n: { to: [114, 21], ft: 38 }, f: { to: [112, 21], ft: 38 } }, A: { n: { rs: [7, -6], s: -1 }, f: { rs: [6, -6], s: -1 } }, ms: 1000, h: 200 }] },
    { id: 'smithsquat', ad: 'Smith makinesinde squat', kalip: 'diz', yer: ['salon'], mak: true, props: ['halterSirt'], sev: 1, etki: 'orta', stres: ['diz'], met: 5.5, tip: 'tekrar',
      nasil: ['Barın altına gir, bar omuzlarının arkasında; ayaklarını bir adım öne al.', 'Barı çevirip kancadan kurtar; kalçanı geriye ve aşağı indir.', 'Uyluklar paralele yaklaşınca topuklarından iterek kalk; bitince barı kancaya geri çevir.'], hata: 'Ayakları barın tam altına koyup dizleri çok öne itmek.',
      sahne: [['l', 89, 10, 89, 142, 'fx-eq', 2.5], ['l', 95, 10, 95, 142, 'fx-eq', 2.5], ['l', 70, 10, 120, 10, 'fx-eq', 4]],
      kf: [
        { hip: [92, 64], t: 90, L: { n: { to: [102, G] }, f: { to: [99, G] } }, A: { n: { rs: [-6, 4], s: -1 }, f: { rs: [-7, 4], s: -1 } }, ms: 1100, h: 250 },
        { hip: [80, 42], t: 68, L: { n: { to: [102, G] }, f: { to: [99, G] } }, A: { n: { rs: [-6, 4], s: -1 }, f: { rs: [-7, 4], s: -1 } }, ms: 1000, h: 200 }] },
    { id: 'seatedlegcurl', ad: 'Oturarak leg curl', kalip: 'hamstring', yer: ['salon'], mak: true, sev: 1, etki: 'dusuk', met: 4.0, tip: 'tekrar',
      nasil: ['Dizlerin makinenin dönme noktası hizasında otur; uyluk pedi dizlerinin hemen üstünde.', 'Alttaki pedi topuklarınla koltuğun altına doğru çek.', 'Bacaklar düzleşene kadar kontrollü bırak.'], hata: 'Kalçayı koltuktan kaldırıp ağırlığı savurmak.',
      sahne: [['l', 82, 38, 82, 10, 'fx-eq', 4], ['r', 58, 37, 104, 42, 'fx-wood', 2], ['l', 70, 44, 65, 92, 'fx-pad', 7], ['l', 56, 10, 112, 10, 'fx-eq', 4], ['l', 86, 55, 106, 55, 'fx-pad', 6], ['c', 104, 47, 3, 'fx-eqf']],
      ciz: (J, D) => { const k = J.L.n.j, a = J.L.n.e; const an = angOf(k, a); const p = add(a, dir(an - 90), 5.5); D.ln([104, 47], add(a, dir(an), 2), 'fx-rail', 3, 1); D.c(p, 4.4, 'fx-eqf'); },
      kf: [
        { hip: [78, 46], t: 98, L: { n: { a: [2, -2], ft: 85 }, f: { a: [3, -4], ft: 83 } }, A: { n: { to: [82, 46], s: -1 }, f: { to: [80, 46], s: -1 } }, ms: 900, h: 150 },
        { hip: [78, 46], t: 98, L: { n: { a: [2, -120], ft: -20 }, f: { a: [3, -118], ft: -22 } }, A: { n: { to: [82, 46], s: -1 }, f: { to: [80, 46], s: -1 } }, ms: 900, h: 350 }] },
    { id: 'seatedcalf', ad: 'Oturarak baldır makinesi', kalip: 'baldir', yer: ['salon'], mak: true, sev: 1, etki: 'dusuk', met: 3.0, tip: 'tekrar',
      nasil: ['Otur, pedi dizlerinin üstüne indir; ayak uçların platformun kenarında.', 'Topuklarını olabildiğince yukarı kaldır, tepede 1 saniye bekle.', 'Topuklarını platformun biraz altına kadar yavaşça indir.'], hata: 'Hızlı yaylanıp hareket aralığını kısaltmak.',
      sahne: [['r', 56, 36, 92, 41, 'fx-wood', 2], ['l', 74, 36, 74, 10, 'fx-eq', 4], ['r', 98, 10, 116, 17, 'fx-eqbox', 2], ['l', 124, 10, 124, 66, 'fx-eq', 4]],
      ciz: (J, D) => { const q = J.L.n.j; D.ln([q[0] - 7, q[1] + 6], [q[0] + 7, q[1] + 6], 'fx-pad', 6); D.ln([q[0] + 7, q[1] + 6], [124, 62], 'fx-rail', 3, 1); },
      kf: [
        { hip: [74, 44], t: 92, L: { n: { to: [100, 17], ft: 15 }, f: { to: [98, 17], ft: 15 } }, A: { n: { to: [96, 54], s: -1 }, f: { to: [94, 54], s: -1 } }, ms: 900, h: 150 },
        { hip: [74, 44], t: 92, L: { n: { to: [100, 24], ft: -40 }, f: { to: [98, 24], ft: -40 } }, A: { n: { to: [96, 61], s: -1 }, f: { to: [94, 61], s: -1 } }, ms: 900, h: 450 }] },
    { id: 'cablefly', ad: 'Kablo crossover (göğüs açış)', kalip: 'gogusiz', yer: ['salon'], mak: true, v: 'on', kolOn: true, sev: 1, etki: 'dusuk', stres: ['omuz'], met: 4.0, tip: 'tekrar',
      nasil: ['Makaraları omuz hizasının üstüne ayarla, iki tutamağı al ve bir adım öne çık.', 'Dirsekler hafif bükük, kolları önde ve aşağıda birleştir; göğsünü sık.', 'Göğsünde hafif gerilme hissedene kadar kontrollü aç.'], hata: 'Dirsekleri bükerek hareketi itişe çevirmek.',
      sahne: [['l', 20, 10, 20, 140, 'fx-eq', 4], ['l', 180, 10, 180, 140, 'fx-eq', 4], ['c', 25, 128, 3, 'fx-eqf'], ['c', 175, 128, 3, 'fx-eqf']],
      ciz: (J, D) => { D.ln([175, 128], J.A.n.e, 'fx-cable', 1.4, 1); D.ln([25, 128], J.A.f.e, 'fx-cable', 1.4, 1); },
      kf: [
        { hip: [100, 64], t: 90, L: { n: { to: [110, G] }, f: { to: [90, G] } }, A: { n: { a: [35, 25] }, f: { a: [145, 155] } }, ms: 1000, h: 200 },
        { hip: [100, 64], t: 90, L: { n: { to: [110, G] }, f: { to: [90, G] } }, A: { n: { a: [-55, -140], k: [0.8, 1] }, f: { a: [-125, -40], k: [0.8, 1] } }, ms: 1000, h: 300 }] },
    { id: 'reversefly', ad: 'Ters kelebek (arka omuz)', kalip: 'arkaomuz', yer: ['salon'], mak: true, v: 'on', kolOn: true, sev: 1, etki: 'dusuk', met: 3.5, tip: 'tekrar',
      nasil: ['Pec deck makinesine ters otur, göğsün pede yaslı; tutamaklar önde, omuz hizasında.', 'Kolları hafif bükük tutarak yana doğru aç; kürek kemiklerini sık.', 'Kontrollü öne getir; ağırlıkları çarptırma.'], hata: 'Omuzları kulaklara kaldırmak.',
      sahne: SEAT_ON,
      ciz: (J, D) => { for (const k of ['n', 'f']) { const w = J.A[k].e; D.ln([w[0], w[1] - 4], [w[0], w[1] + 4], 'fx-eq', 3.5); D.ln([w[0], w[1] + 4], [100, 128], 'fx-rail', 2.5, 1); } },
      kf: [
        { hip: [100, 46], t: 90, L: LEG_SEAT_ON, A: { n: { a: [0, 0], k: [-0.35, -0.35] }, f: { a: [180, 180], k: [-0.35, -0.35] } }, ms: 1000, h: 150 },
        { hip: [100, 46], t: 90, L: LEG_SEAT_ON, A: { n: { a: [0, 0] }, f: { a: [180, 180] } }, ms: 1000, h: 350 }] },
    { id: 'cablecurl', ad: 'Kablo biceps curl', kalip: 'biceps', yer: ['salon'], mak: true, sev: 1, etki: 'dusuk', met: 4.0, tip: 'tekrar',
      nasil: ['Alt makaraya bar ya da ip tak, makineye dönük dur.', 'Dirseklerini gövdene sabitleyip barı omuzlarına doğru kıvır.', 'Kollar uzayana kadar kontrollü indir.'], hata: 'Gövdeyi geriye atarak kaldırmak.',
      sahne: [['l', 152, 10, 152, 130, 'fx-eq', 4], ['c', 147, 16, 3.2, 'fx-eqf']],
      ciz: (J, D) => { const m = lerpP(J.A.n.e, J.A.f.e, 0.5); D.ln([147, 16], m, 'fx-cable', 1.4, 1); D.ln([m[0], m[1] - 4], [m[0], m[1] + 4], 'fx-eq', 3.5); },
      kf: [
        Object.assign(stand(94), { A: { n: { a: [-92, -88] }, f: { a: [-88, -86] } }, ms: 800, h: 150 }),
        Object.assign(stand(94), { A: { n: { a: [-92, 75] }, f: { a: [-88, 78] } }, ms: 800, h: 250 })] },
    { id: 'kablolateral', ad: 'Kablo yana açış (tek kol)', kalip: 'yanomuz', yer: ['salon'], mak: true, v: 'on', tek: true, sev: 1, etki: 'dusuk', stres: ['omuz'], met: 3.5, tip: 'tekrar',
      nasil: ['Alt makaranın yanında dur, tutamağı uzaktaki elinle tut; diğer elinle makineye tutun.', 'Kolunu dirseğin hafif bükük, omuz hizasına kadar yana kaldır.', 'Yavaşça indir; set bitince taraf değiştir.'], hata: 'Gövdeyi yana yatırarak kaldırmak.',
      sahne: [['l', 20, 10, 20, 140, 'fx-eq', 4], ['c', 25, 16, 3, 'fx-eqf']],
      ciz: (J, D) => { D.ln([25, 16], J.A.n.e, 'fx-cable', 1.4); },
      kf: [
        { hip: [100, 64], t: 90, L: { n: { to: [108, G] }, f: { to: [92, G] } }, A: { n: { a: [-120, -118] }, f: { to: [26, 86], s: 1 } }, ms: 1000, h: 150 },
        { hip: [100, 64], t: 90, L: { n: { to: [108, G] }, f: { to: [92, G] } }, A: { n: { a: [2, -4] }, f: { to: [26, 86], s: 1 } }, ms: 1000, h: 300 }] },
    { id: 'woodchopper', ad: 'Kablo oduncu (woodchop)', kalip: 'oblik', yer: ['salon'], mak: true, v: 'on', tek: true, sev: 1, etki: 'dusuk', stres: ['bel'], met: 4.0, tip: 'tekrar',
      nasil: ['Makarayı en üste ayarla, yan dönüp tutamağı iki elinle tut; ayaklar geniş.', 'Kolları düz tutarak tutamağı çapraz olarak karşı dizine doğru indir; gövden dönsün, kalçan sabit kalsın.', 'Kontrollü başlangıca dön; set bitince taraf değiştir.'], hata: 'Hareketi belden bükerek yapmak.',
      sahne: [['l', 180, 10, 180, 140, 'fx-eq', 4], ['c', 175, 132, 3, 'fx-eqf']],
      ciz: (J, D) => { const m = lerpP(J.A.n.e, J.A.f.e, 0.5); D.ln([175, 132], m, 'fx-cable', 1.4); D.c(m, 3, 'fx-eqf'); },
      kf: [
        { hip: [102, 63], t: 84, L: { n: { to: [118, G] }, f: { to: [84, G] } }, A: { n: { to: [134, 122] }, f: { to: [131, 120] } }, ms: 900, h: 150 },
        { hip: [97, 59], t: 97, L: { n: { to: [118, G] }, f: { to: [84, G] } }, A: { n: { to: [76, 48] }, f: { to: [73, 50] } }, ms: 900, h: 250 }] },
    { id: 'pullup', ad: 'Barfiks', kalip: 'cekmedikey', yer: ['salon'], v: 'on', sev: 3, etki: 'orta', stres: ['omuz'], met: 8.0, tip: 'tekrar',
      nasil: ['Barı omuzlarından biraz geniş, avuçlar öne bakacak şekilde kavra; sarkarak başla.', 'Kürek kemiklerini aşağı çekip göğsünü bara doğru kaldır; çenen barı geçsin.', 'Kollar uzayana kadar kontrollü in. Yapamıyorsan destekli barfiks ile başla.'], hata: 'Bacakları savurarak momentumla çıkmak.',
      sahne: [['l', 56, 132, 144, 132, 'fx-eq', 4], ['l', 56, 132, 56, 146, 'fx-eq', 4], ['l', 144, 132, 144, 146, 'fx-eq', 4]],
      kf: [
        { hip: [100, 66.5], t: 90, L: { n: { a: [-86, -92] }, f: { a: [-94, -88] } }, A: { n: { to: [126, 132] }, f: { to: [74, 132] } }, ms: 1100, h: 200 },
        { hip: [100, 88.5], t: 90, L: { n: { a: [-86, -96] }, f: { a: [-94, -84] } }, A: { n: { to: [126, 132] }, f: { to: [74, 132] } }, ms: 1100, h: 300 }] },
    { id: 'assistedpullup', ad: 'Destekli barfiks makinesi', kalip: 'cekmedikey', yer: ['salon'], mak: true, v: 'on', sev: 1, etki: 'dusuk', stres: ['omuz'], met: 5.0, tip: 'tekrar',
      nasil: ['Dizlerini destek pedine koy; destek ağırlığı arttıkça hareket kolaylaşır.', 'Tutamakları kavra, göğsünü yukarı kaldırarak çeneni tutamak hizasına çek.', 'Kollar uzayana kadar kontrollü in.'], hata: 'Omuzları kulaklara kaldırıp kollarla asılmak.',
      sahne: [['l', 56, 132, 144, 132, 'fx-eq', 4], ['l', 56, 10, 56, 132, 'fx-eq', 4], ['l', 144, 10, 144, 132, 'fx-eq', 4], ['l', 56, 10, 144, 10, 'fx-eq', 4]],
      ciz: (J, D) => { const a = J.L.n.j, b = J.L.f.j; const y = Math.min(a[1], b[1]) - 5; D.ln([b[0] - 6, y], [a[0] + 6, y], 'fx-pad', 6); D.ln([100, y - 3], [100, 10], 'fx-rail', 3, 1); },
      kf: [
        { hip: [100, 66.5], t: 90, L: { n: { a: [-88, -90], k: [1, 0.3] }, f: { a: [-92, -90], k: [1, 0.3] } }, A: { n: { to: [126, 132] }, f: { to: [74, 132] } }, ms: 1100, h: 200 },
        { hip: [100, 88.5], t: 90, L: { n: { a: [-88, -90], k: [1, 0.3] }, f: { a: [-92, -90], k: [1, 0.3] } }, A: { n: { to: [126, 132] }, f: { to: [74, 132] } }, ms: 1100, h: 300 }] },
    { id: 'dips', ad: 'Paralel bar dips', kalip: 'triceps', yer: ['salon'], sev: 2, etki: 'orta', stres: ['omuz'], met: 6.0, tip: 'tekrar',
      nasil: ['Paralel barlarda kolların düz, omuzların aşağıda dur; dizlerini bükebilirsin.', 'Gövdeni hafifçe öne eğip dirsekler 90 derece olana kadar in.', 'Avuçlarından iterek kollarını uzat. Zorlanırsan destekli makinede yap.'], hata: 'Çok derine inip omzu zorlamak.',
      sahne: [['l', 80, 82, 122, 82, 'fx-eq', 4], ['l', 116, 82, 116, 10, 'fx-eq', 4], ['l', 86, 82, 86, 10, 'fx-eq', 4]],
      kf: [
        { hip: [95.6, 83.1], t: 86, L: { n: { a: [-100, -150], ft: -60 }, f: { a: [-102, -152], ft: -62 } }, A: { n: { to: [100, 84] }, f: { to: [98, 84] } }, ms: 1000, h: 150 },
        { hip: [86.9, 66.7], t: 78, L: { n: { a: [-104, -152], ft: -62 }, f: { a: [-106, -154], ft: -64 } }, A: { n: { to: [100, 84] }, f: { to: [98, 84] } }, ms: 1000, h: 150 }] },
    { id: 'inclinedambil', ad: 'Eğimli dambıl press', kalip: 'itmeyatay', yer: ['salon'], props: ['dambil'], sev: 1, etki: 'dusuk', stres: ['omuz'], met: 5.0, tip: 'tekrar',
      nasil: ['Sehpanın sırtını 30–45 dereceye ayarla, dambıllar göğsünün üst kısmı hizasında.', 'Dambılları yukarı, birbirine yaklaştırarak it.', 'Dirsekler gövde hizasının biraz altına inene kadar kontrollü indir.'], hata: 'Kalçayı sehpadan kaldırmak.',
      sahne: [['r', 90, 31, 114, 36, 'fx-wood', 2], ['l', 100, 31, 100, 10, 'fx-eq', 4], ['l', 95, 35, 62, 59, 'fx-pad', 7], ['l', 76, 44, 82, 10, 'fx-eq', 4]],
      kf: [
        { hip: [98, 40], t: 145, L: { n: { to: [122, G] }, f: { to: [119, G] } }, A: { n: { to: [75, 70] }, f: { to: [73, 70] } }, ms: 1000, h: 150 },
        { hip: [98, 40], t: 145, L: { n: { to: [122, G] }, f: { to: [119, G] } }, A: { n: { to: [74, 94] }, f: { to: [72, 94] } }, ms: 1000, h: 150 }] },
    { id: 'barbellrow', ad: 'Halter row (eğilerek)', kalip: 'cekmeyatay', yer: ['salon'], sev: 2, etki: 'dusuk', stres: ['bel'], met: 5.5, tip: 'tekrar',
      nasil: ['Barı omuz genişliğinde kavra, dizler hafif bükük; gövdeni sırtın düz kalacak şekilde öne eğ.', 'Barı göbeğine doğru çek, dirsekler geriye gitsin; kürek kemiklerini sık.', 'Kollar uzayana kadar kontrollü indir; sırtını yuvarlama.'], hata: 'Gövdeyi kaldırıp indirerek çekmek.',
      ciz: (J, D) => { const m = lerpP(J.A.n.e, J.A.f.e, 0.5); D.c(m, 10, 'fx-plate'); D.c(m, 2.4, 'fx-hub'); },
      kf: [
        { hip: [80, 62], t: 20, L: { n: { to: [97, G] }, f: { to: [94, G] } }, A: { n: { to: [113, 40] }, f: { to: [111, 40] } }, ms: 900, h: 150 },
        { hip: [80, 62], t: 20, L: { n: { to: [97, G] }, f: { to: [94, G] } }, A: { n: { to: [97, 59] }, f: { to: [95, 59] } }, ms: 900, h: 300 }] },
    { id: 'swing', ad: 'Kettlebell / dambıl swing', kalip: 'kalca', yer: ['ev', 'salon'], ekip: ['dambil'], props: ['dambilGogus'], sev: 2, etki: 'orta', stres: ['bel'], met: 8.0, tip: 'tekrar',
      nasil: ['Ayaklar omuzlarından geniş; ağırlığı iki elinle tut, kalçanı geriye it.', 'Ağırlığı bacaklarının arasından geriye savur, sonra kalçanı sertçe öne iterek göğüs hizasına kadar yükselt.', 'Ağırlığı kollarla kaldırma; güç kalçadan gelsin, sırtın düz kalsın.'], hata: 'Squat yapar gibi çömelmek, beli yuvarlamak.',
      kf: [
        { hip: [76, 54], t: 30, L: { n: { to: [98, G] }, f: { to: [95, G] } }, A: { n: { to: [88, 42] }, f: { to: [87, 42] } }, ms: 450, h: 60 },
        { hip: [86, 60], t: 60, L: { n: { to: [98, G] }, f: { to: [95, G] } }, A: { n: { to: [118, 54] }, f: { to: [117, 54] } }, ms: 330 },
        { hip: [94, 64], t: 92, L: { n: { to: [98, G] }, f: { to: [95, G] } }, A: { n: { to: [128, 96] }, f: { to: [127, 96] } }, ms: 450, h: 80 },
        { hip: [86, 60], t: 60, L: { n: { to: [98, G] }, f: { to: [95, G] } }, A: { n: { to: [118, 54] }, f: { to: [117, 54] } }, ms: 330 }] },
    { id: 'battlerope', ad: 'Savaş halatı', kalip: 'kardiyo', yer: ['salon'], sev: 1, etki: 'orta', stres: ['omuz'], met: 8.0, tip: 'sure',
      nasil: ['Halatın uçlarını tut, dizlerini bük; gövden hafif öne eğik.', 'Kollarını sırayla hızlıca yukarı aşağı sallayarak halatta dalga oluştur.', 'Karnın sıkı, nefesini düzenli tut; süre bitince dinlen.'], hata: 'Dizleri düz tutup belden sallanmak.',
      sahne: [['r', 180, 10, 190, 22, 'fx-eqbox', 2]],
      ciz: (J, D) => {
        const an = [182, 16];
        for (const k of ['f', 'n']) {
          const w = J.A[k].e; const A0 = (w[1] - 71) * 0.9; let p0 = w;
          for (let i = 1; i <= 14; i++) { const s = i / 14; const p = [w[0] + (an[0] - w[0]) * s, w[1] + (an[1] - w[1]) * s + A0 * Math.sin(Math.PI * s * 3) * (1 - s)]; D.ln(p0, p, 'fx-cable', 2.2, k === 'f'); p0 = p; }
        }
      },
      kf: [
        { hip: [86, 52], t: 75, L: { n: { to: [100, G] }, f: { to: [74, G] } }, A: { n: { to: [122, 80] }, f: { to: [120, 62] } }, ms: 170 },
        { hip: [86, 51], t: 75, L: { n: { to: [100, G] }, f: { to: [74, G] } }, A: { n: { to: [122, 71] }, f: { to: [120, 71] } }, ms: 170 },
        { hip: [86, 52], t: 75, L: { n: { to: [100, G] }, f: { to: [74, G] } }, A: { n: { to: [122, 62] }, f: { to: [120, 80] } }, ms: 170 },
        { hip: [86, 51], t: 75, L: { n: { to: [100, G] }, f: { to: [74, G] } }, A: { n: { to: [122, 71] }, f: { to: [120, 71] } }, ms: 170 }] },
    { id: 'ipatlama', ad: 'İp atlama', kalip: 'kardiyo', yer: ['ev', 'salon'], ekip: ['ip'], sev: 2, etki: 'yuksek', stres: ['diz'], met: 11.0, tip: 'sure',
      nasil: ['İpin sapları elinde, dirseklerin gövdene yakın.', 'İpi bileklerinle çevir; ayak uçlarında, yere yakın ve yumuşak zıpla.', 'Ritmini kaybedersen dur, nefeslen, yeniden başla.'], hata: 'Yüksek zıplamak, kollarla büyük daireler çizmek.',
      ciz: (J, D) => {
        const b = add(J.hip, [8, 4]); const w = J.A.n.e; const ph = Math.atan2(w[1] - b[1], w[0] - b[0]);
        const c = add(J.hip, [0, 12]); const far = [c[0] + 30 * Math.cos(ph), c[1] + 66 * Math.sin(ph)];
        const mid = (o) => [(w[0] + far[0]) / 2 + o * 14 * Math.cos(ph + Math.PI / 2), (w[1] + far[1]) / 2 + o * 14 * Math.sin(ph + Math.PI / 2)];
        D.ln(w, mid(1), 'fx-cable', 1.6, 1); D.ln(mid(1), far, 'fx-cable', 1.6, 1); D.ln(far, mid(-1), 'fx-cable', 1.6); D.ln(mid(-1), J.A.f.e, 'fx-cable', 1.6);
      },
      kf: [270, 0, 90, 180].map((ph) => { const z = ph === 270 ? 5 : 0; const r = [8 + 2.5 * Math.cos(rad(ph)), 4 + 2.5 * Math.sin(rad(ph))]; return { hip: [96, 64 + z], t: 90, L: { n: { to: [99, G + z], ft: z ? -25 : 0 }, f: { to: [96, G + z], ft: z ? -25 : 0 } }, A: { n: { rh: r, s: -1 }, f: { rh: [r[0] - 2, r[1]], s: -1 } }, ms: 150 }; }) },
    // ===== Ekipmansız seçenekler =====
    { id: 'sandalyesquat', ad: 'Sandalyeye otur-kalk', kalip: 'diz', yer: ['ev', 'salon'], ekip: ['sandalye'], sev: 1, etki: 'dusuk', stres: ['diz'], met: 4.0, tip: 'tekrar',
      nasil: ['Sağlam bir sandalyenin önünde dur, kollarını öne uzat.', 'Kalçanı geriye iterek sandalyeye dokunana kadar yavaşça otur.', 'Topuklarından iterek, ellerden destek almadan kalk.'], hata: 'Sandalyeye kendini bırakıp çökmek.',
      sahne: [['r', 58, 38, 84, 42, 'fx-wood', 2], ['l', 61, 38, 61, 10, 'fx-pad', 3], ['l', 81, 38, 81, 10, 'fx-pad', 3], ['l', 60, 42, 58, 76, 'fx-pad', 4]],
      kf: [
        Object.assign(stand(98), { A: { n: { a: [-8, -8] }, f: { a: [-10, -10] } }, ms: 1100, h: 250 }),
        { hip: [80, 45], t: 64, L: { n: { to: [101, G] }, f: { to: [98, G] } }, A: { n: { a: [4, 4] }, f: { a: [2, 2] } }, ms: 1100, h: 300 }] },
    { id: 'duvarsinav', ad: 'Duvar şınavı', kalip: 'itmeyatay', yer: ['ev', 'salon'], ekip: ['duvar'], sev: 1, etki: 'dusuk', stres: ['omuz'], met: 3.5, tip: 'tekrar',
      nasil: ['Duvara bir adım uzaklıkta dur, ellerini omuz hizasında duvara koy.', 'Vücudun düz kalarak göğsünü duvara yaklaştır.', 'Avuçlarından iterek geri dön. Kolaylaşınca dizüstü şınava geç.'], hata: 'Kalçayı geride bırakıp sadece başı yaklaştırmak.',
      sahne: [['r', 147, 10, 153, 135, 'fx-wall', 0]],
      kf: [
        { hip: [97.4, 60.9], t: 70, L: { n: { to: [80, G], ft: 0 }, f: { to: [78, G], ft: 0 } }, A: { n: { to: [146, 96] }, f: { to: [146, 93] } }, ms: 900, h: 150 },
        { hip: [103.9, 58], t: 62, L: { n: { to: [80, G], ft: 0 }, f: { to: [78, G], ft: 0 } }, A: { n: { to: [146, 96] }, f: { to: [146, 93] } }, ms: 900, h: 150 }] },
    { id: 'masarow', ad: 'Masa altında ters row', kalip: 'cekmeyatay', yer: ['ev'], ekip: ['masa'], poz: 'sirtustu', sev: 1, etki: 'dusuk', met: 4.5, tip: 'tekrar',
      nasil: ['Sağlam, devrilmeyen bir masanın altına uzan; masanın kenarını omuz genişliğinde kavra.', 'Topukların yerde, vücudun düz; göğsünü masanın kenarına doğru çek.', 'Kollar uzayana kadar kontrollü in. Dizlerini bükersen kolaylaşır.'], hata: 'Kalçanın sarkması; sallanan bir masa kullanmak.',
      sahne: [['l', 50, 66, 122, 66, 'fx-pad', 5], ['l', 56, 66, 56, 10, 'fx-pad', 4], ['l', 116, 66, 116, 10, 'fx-pad', 4]],
      kf: [
        { hip: [88.9, 23.4], t: 12, L: { n: { a: [192, 192], ft: 80 }, f: { a: [193, 193], ft: 80 } }, A: { n: { to: [120, 64] }, f: { to: [118, 64] } }, ms: 1000, h: 150 },
        { hip: [83.3, 38], t: 30, L: { n: { a: [210, 210], ft: 98 }, f: { a: [211, 211], ft: 98 } }, A: { n: { to: [120, 64] }, f: { to: [118, 64] } }, ms: 1000, h: 300 }] }
  ];
  // ---------- çalışan bölgeler: [ana (birincil), yardımcı (ikincil)] ----------
  const KAS = {
    yerindeyuruyus: [[], ['quad', 'kalca', 'baldir']], kolcevirme: [['onomuz', 'yanomuz'], ['arkaomuz', 'ustsirt']], stepjack: [['yanomuz', 'yankalca'], ['baldir', 'adduktor']],
    jumpingjack: [['baldir', 'yankalca'], ['yanomuz', 'quad', 'adduktor']], kalcamentese: [['hamstring', 'kalca'], ['bel']],
    squat: [['quad', 'kalca'], ['adduktor', 'hamstring', 'karin']], gobletsquat: [['quad', 'kalca'], ['adduktor', 'karin', 'ustsirt']], barbellsquat: [['quad', 'kalca'], ['adduktor', 'hamstring', 'bel', 'karin']],
    legpress: [['quad', 'kalca'], ['adduktor', 'hamstring']], wallsit: [['quad'], ['kalca', 'adduktor']], glutebridge: [['kalca'], ['hamstring', 'bel', 'karin']],
    rdl: [['hamstring', 'kalca'], ['bel', 'ustsirt', 'onkol']], deadlift: [['kalca', 'hamstring', 'bel'], ['quad', 'ustsirt', 'kanat', 'onkol', 'karin']],
    lunge: [['quad', 'kalca'], ['adduktor', 'hamstring', 'yankalca', 'baldir']], stepup: [['quad', 'kalca'], ['hamstring', 'yankalca', 'baldir']],
    pushup: [['gogus', 'triceps'], ['onomuz', 'karin']], dizustusinav: [['gogus', 'triceps'], ['onomuz']], benchpress: [['gogus', 'triceps'], ['onomuz']], dambilbench: [['gogus'], ['triceps', 'onomuz']],
    dambilpress: [['onomuz', 'yanomuz'], ['triceps', 'ustsirt']], dambilrow: [['kanat', 'ustsirt'], ['arkaomuz', 'biceps', 'onkol']], seatedrow: [['ustsirt', 'kanat'], ['arkaomuz', 'biceps']],
    latpulldown: [['kanat'], ['biceps', 'ustsirt', 'arkaomuz', 'onkol']], superman: [['bel'], ['kalca', 'hamstring', 'ustsirt', 'arkaomuz']],
    sandalyedips: [['triceps'], ['gogus', 'onomuz']], tricepspushdown: [['triceps'], []], dambilcurl: [['biceps'], ['onkol']],
    plank: [['karin'], ['oblik', 'bel', 'onomuz']], crunch: [['karin'], ['oblik']], deadbug: [['karin'], ['oblik']], birddog: [['bel', 'kalca'], ['karin', 'arkaomuz', 'hamstring']],
    mountain: [['karin'], ['onomuz', 'quad', 'oblik']], highknees: [['quad'], ['baldir', 'karin']], burpee: [['quad', 'gogus'], ['kalca', 'triceps', 'onomuz', 'karin', 'baldir']],
    yuruyus: [[], ['quad', 'kalca', 'hamstring', 'baldir']], kosubandi: [[], ['quad', 'kalca', 'hamstring', 'baldir']], bisiklet: [['quad'], ['kalca', 'hamstring', 'baldir']],
    hamstring: [['hamstring'], ['bel', 'baldir']], quadstretch: [['quad'], []], cocukpozu: [['bel'], ['kanat', 'kalca']], kalcaflexor: [['quad'], ['karin']],
    chestpress: [['gogus'], ['triceps', 'onomuz']], pecdeck: [['gogus'], ['onomuz']], shoulderpressmak: [['onomuz', 'yanomuz'], ['triceps']], lateralraise: [['yanomuz'], ['ustsirt', 'onomuz']],
    facepull: [['arkaomuz', 'ustsirt'], ['yanomuz', 'biceps']], legextension: [['quad'], []], legcurl: [['hamstring'], ['baldir']], hipthrust: [['kalca'], ['hamstring', 'quad', 'yankalca']],
    abduktor: [['yankalca'], ['kalca']], adduktor: [['adduktor'], []], calfraise: [['baldir'], []], kablocrunch: [['karin'], ['oblik']],
    eliptik: [[], ['quad', 'kalca', 'hamstring', 'gogus', 'kanat']], kurek: [['kanat', 'ustsirt'], ['quad', 'kalca', 'hamstring', 'biceps', 'bel']], merdiven: [['kalca', 'quad'], ['baldir', 'hamstring']],
    backextension: [['bel'], ['kalca', 'hamstring']], kablokickback: [['kalca'], ['hamstring']], kneeraise: [['karin'], ['oblik', 'onkol']], overheadtriceps: [['triceps'], ['karin']],
    bulgarian: [['quad', 'kalca'], ['adduktor', 'hamstring', 'yankalca']], sumosquat: [['adduktor', 'kalca', 'quad'], ['hamstring']], yanabacak: [['yankalca'], ['oblik']],
    donkeykick: [['kalca'], ['hamstring', 'karin']], russiantwist: [['oblik'], ['karin']], yanplank: [['oblik'], ['yankalca', 'karin', 'onomuz']], reversecrunch: [['karin'], ['oblik']],
    bicyclecrunch: [['oblik', 'karin'], []], pikepushup: [['onomuz', 'triceps'], ['yanomuz', 'ustsirt']], tekbacakkopru: [['kalca', 'hamstring'], ['karin', 'yankalca']],
    yanlunge: [['adduktor', 'quad', 'kalca'], ['yankalca']], yanyatisbacak: [['yankalca'], ['oblik']],
    pelviktilt: [['karin'], ['kalca']], kedideve: [['bel'], ['karin', 'ustsirt']], duzbacak: [['quad'], ['karin']], duvarmelegi: [['ustsirt', 'arkaomuz'], ['yanomuz']],
    baldiresnetme: [['baldir'], []], gogusesnetme: [['gogus'], ['onomuz']],
    hacksquat: [['quad', 'kalca'], ['adduktor', 'hamstring']], smithsquat: [['quad', 'kalca'], ['adduktor', 'hamstring', 'karin']], seatedlegcurl: [['hamstring'], ['baldir']],
    seatedcalf: [['baldir'], []], cablefly: [['gogus'], ['onomuz']], reversefly: [['arkaomuz'], ['ustsirt']], cablecurl: [['biceps'], ['onkol']], kablolateral: [['yanomuz'], ['ustsirt']],
    woodchopper: [['oblik'], ['karin', 'onomuz', 'kalca']], pullup: [['kanat', 'biceps'], ['ustsirt', 'arkaomuz', 'onkol', 'karin']], assistedpullup: [['kanat'], ['biceps', 'ustsirt', 'arkaomuz']],
    dips: [['triceps', 'gogus'], ['onomuz']], inclinedambil: [['gogus', 'onomuz'], ['triceps']], barbellrow: [['kanat', 'ustsirt'], ['arkaomuz', 'biceps', 'bel', 'onkol']],
    swing: [['kalca', 'hamstring'], ['bel', 'karin', 'onomuz', 'onkol']], battlerope: [['onomuz'], ['karin', 'onkol', 'quad']], ipatlama: [['baldir'], ['quad', 'onomuz']],
    sandalyesquat: [['quad', 'kalca'], ['adduktor']], duvarsinav: [['gogus', 'triceps'], ['onomuz']], masarow: [['kanat', 'ustsirt'], ['biceps', 'arkaomuz', 'karin']]
  };
  const MAK = ['legpress', 'seatedrow', 'latpulldown', 'tricepspushdown', 'kosubandi', 'bisiklet'];
  // Salondaki ekipman: kullanıcı olmayanları işaretler (salonYok), plan onlara göre kurulur
  const ALET = [
    { id: 'legpress', ad: 'Leg press', g: 'mak' }, { id: 'hacksquat', ad: 'Hack squat', g: 'mak' }, { id: 'smith', ad: 'Smith makinesi', g: 'mak' },
    { id: 'legext', ad: 'Leg extension', g: 'mak' }, { id: 'legcurl', ad: 'Leg curl', g: 'mak' }, { id: 'abdadd', ad: 'Abduktor / adduktor', g: 'mak' },
    { id: 'baldirmak', ad: 'Baldır makinesi', g: 'mak' }, { id: 'chestpress', ad: 'Göğüs press', g: 'mak' }, { id: 'pecdeck', ad: 'Pec deck (kelebek)', g: 'mak' },
    { id: 'omuzpress', ad: 'Omuz press', g: 'mak' }, { id: 'latpull', ad: 'Lat pulldown', g: 'mak' }, { id: 'row', ad: 'Oturarak row', g: 'mak' },
    { id: 'kablo', ad: 'Kablo istasyonu', g: 'mak' }, { id: 'destekbarfiks', ad: 'Destekli barfiks', g: 'mak' }, { id: 'hiper', ad: '45° sırt sehpası', g: 'mak' },
    { id: 'halter', ad: 'Halter ve sehpa', g: 'serbest' }, { id: 'dambil', ad: 'Dambıl', g: 'serbest' }, { id: 'barfiks', ad: 'Barfiks barı', g: 'serbest' },
    { id: 'paralel', ad: 'Paralel bar', g: 'serbest' }, { id: 'halat', ad: 'Savaş halatı', g: 'serbest' },
    { id: 'kosubandi', ad: 'Koşu bandı', g: 'kardiyo' }, { id: 'bisiklet', ad: 'Kondisyon bisikleti', g: 'kardiyo' }, { id: 'eliptik', ad: 'Eliptik', g: 'kardiyo' },
    { id: 'kurek', ad: 'Kürek makinesi', g: 'kardiyo' }, { id: 'merdiven', ad: 'Merdiven makinesi', g: 'kardiyo' }
  ];
  const ALET_EX = {
    legpress: 'legpress', hacksquat: 'hacksquat', smithsquat: 'smith', legextension: 'legext', legcurl: 'legcurl', seatedlegcurl: 'legcurl', abduktor: 'abdadd', adduktor: 'abdadd',
    seatedcalf: 'baldirmak', chestpress: 'chestpress', pecdeck: 'pecdeck', reversefly: 'pecdeck', shoulderpressmak: 'omuzpress', latpulldown: 'latpull', seatedrow: 'row',
    facepull: 'kablo', tricepspushdown: 'kablo', kablocrunch: 'kablo', kablokickback: 'kablo', cablefly: 'kablo', cablecurl: 'kablo', woodchopper: 'kablo', kablolateral: 'kablo',
    assistedpullup: 'destekbarfiks', backextension: 'hiper', pullup: 'barfiks', dips: 'paralel', kneeraise: 'paralel',
    barbellsquat: 'halter', benchpress: 'halter', deadlift: 'halter', hipthrust: 'halter', barbellrow: 'halter', battlerope: 'halat',
    kosubandi: 'kosubandi', bisiklet: 'bisiklet', eliptik: 'eliptik', kurek: 'kurek', merdiven: 'merdiven'
  };
  const TEK = ['stepup', 'dambilrow', 'quadstretch', 'kalcaflexor'];
  const EXI = {};
  EX.forEach((e) => {
    EXI[e.id] = e; e.ekip = e.ekip || []; e.stres = e.stres || []; e.v = e.v || 'yan'; e.props = e.props || [];
    const m = KAS[e.id] || [[], []]; e.kb = m[0]; e.ki = m[1].filter((b) => !m[0].includes(b));
    if (MAK.includes(e.id)) e.mak = true; if (TEK.includes(e.id)) e.tek = true;
    e.alet = ALET_EX[e.id] || (e.ekip.includes('dambil') || e.props.some((q) => q.startsWith('dambil')) ? 'dambil' : null);
    e.kardiyo = e.kalip === 'kardiyo' || ['yerindeyuruyus', 'stepjack'].includes(e.id);
  });

  // ---------- çizim ----------
  const NS = 'http://www.w3.org/2000/svg';
  const sy = (y) => 150 - y;
  function el(tag, attrs, parent) { const e = document.createElementNS(NS, tag); for (const k in attrs) e.setAttribute(k, attrs[k]); if (parent) parent.appendChild(e); return e; }
  function staticProps(g, ex) {
    const P = ex.props;
    // sahne: ['r',x1,yAlt,x2,yUst,cls,rx] · ['l',x1,y1,x2,y2,cls,w] · ['c',x,y,r,cls]
    const sahne = (q) => {
      if (q[0] === 'r') el('rect', { x: q[1], y: sy(q[4]), width: q[3] - q[1], height: q[4] - q[2], rx: q[6] == null ? 2 : q[6], class: q[5] }, g);
      else if (q[0] === 'l') el('line', { x1: q[1], y1: sy(q[2]), x2: q[3], y2: sy(q[4]), class: q[5], 'stroke-width': q[6] || 3 }, g);
      else if (q[0] === 'c') el('circle', { cx: q[1], cy: sy(q[2]), r: q[3], class: q[4] }, g);
    };
    const rect = (x1, y1, x2, y2, cls, rx) => el('rect', { x: x1, y: sy(y2), width: x2 - x1, height: y2 - y1, rx: rx || 2, class: cls }, g);
    const line = (a, b, cls, w) => el('line', { x1: a[0], y1: sy(a[1]), x2: b[0], y2: sy(b[1]), class: cls, 'stroke-width': w || 3 }, g);
    if (P.includes('mat')) rect(36, 8.5, 164, 10.5, 'fx-mat', 1);
    if (P.includes('duvar')) { rect(57, 10, 63, 135, 'fx-wall', 0); }
    if (P.includes('basamak')) rect(102, 10, 140, 37, 'fx-wood', 3);
    if (P.includes('sandalye')) { rect(116, 40, 150, 44, 'fx-wood', 2); line([118, 40], [118, 10], 'fx-eq', 3); line([148, 40], [148, 10], 'fx-eq', 3); }
    if (P.includes('sandalyeArka')) { rect(56, 42, 90, 46, 'fx-wood', 2); line([58, 42], [58, 10], 'fx-eq', 3); line([88, 42], [88, 10], 'fx-eq', 3); line([58, 46], [58, 80], 'fx-eq', 3); }
    if (P.includes('sehpa')) { rect(40, 30, 112, 35, 'fx-wood', 2); line([48, 30], [48, 10], 'fx-eq', 3); line([104, 30], [104, 10], 'fx-eq', 3); }
    if (P.includes('legpress')) { line([40, 30], [74, 30], 'fx-eq', 4); line([46, 30], [30, 62], 'fx-eq', 4); line([56, 30], [56, 10], 'fx-eq', 3); line([150, 120], [96, 70], 'fx-rail', 3); }
    if (P.includes('kabloRow')) { rect(52, 24, 88, 29, 'fx-wood', 2); line([60, 24], [60, 10], 'fx-eq', 3); line([150, 10], [150, 70], 'fx-eq', 4); line([118, 18], [118, 38], 'fx-eq', 3); el('circle', { cx: 146, cy: sy(60), r: 3.2, class: 'fx-eqf' }, g); }
    if (P.includes('kabloUst')) { line([140, 10], [140, 140], 'fx-eq', 4); el('circle', { cx: 136, cy: sy(134), r: 3.2, class: 'fx-eqf' }, g); }
    if (P.includes('pulldown')) { line([60, 144], [140, 144], 'fx-eq', 4); line([140, 144], [140, 10], 'fx-eq', 3); rect(82, 33, 118, 38, 'fx-wood', 2); line([100, 33], [100, 10], 'fx-eq', 3); }
    if (P.includes('kosubandi')) { rect(48, 10, 150, 17, 'fx-eqbox', 4); line([146, 17], [128, 88], 'fx-eq', 4); line([128, 88], [118, 86], 'fx-eq', 4); }
    (ex.sahne || []).forEach(sahne);
    if (P.includes('bisiklet')) { line([80, 58], [96, 24], 'fx-eq', 4); line([96, 24], [124, 24], 'fx-eq', 4); line([124, 24], [126, 80], 'fx-eq', 4); line([126, 80], [118, 84], 'fx-eq', 4); line([74, 60], [86, 60], 'fx-eq', 5); el('circle', { cx: 104, cy: sy(31), r: 13, class: 'fx-wheel' }, g); line([70, 10], [140, 10], 'fx-eq', 4); }
  }
  function build(host, ex, size) {
    host.innerHTML = '';
    const svg = el('svg', { viewBox: '0 0 200 150', class: 'fx', role: 'img', 'aria-label': ex.ad + ' hareketi animasyonu' });
    el('line', { x1: 14, y1: sy(9.5), x2: 186, y2: sy(9.5), class: 'fx-ground' }, svg);
    const gs = el('g', {}, svg); staticProps(gs, ex);
    const front = ex.v === 'on';
    const mk = (cls, w) => el('line', { class: front && cls === 'fx-f' ? 'fx-n' : cls, 'stroke-width': w }, svg);
    const parts = {
      dyn: el('g', {}, svg),
      fA: [mk('fx-f', 6), mk('fx-f', 5.2)], fL: [mk('fx-f', 8), mk('fx-f', 7), mk('fx-f', 4.6)],
      torso: mk('fx-n', 10.5), head: el('circle', { r: L.head, class: 'fx-head' }, svg),
      nL: [mk('fx-n', 8), mk('fx-n', 7), mk('fx-n', 4.6)], nA: [mk('fx-n', 6.2), mk('fx-n', 5.4)],
      top: el('g', {}, svg)
    };
    // kollar gövdenin önünde (ör. pec deck): uzak kolu gövdenin üstüne taşı
    if (ex.kolOn) { svg.insertBefore(parts.fA[0], parts.nL[0]); svg.insertBefore(parts.fA[1], parts.nL[0]); }
    host.appendChild(svg);
    return { svg, parts, ex };
  }
  const setL = (ln, a, b) => { ln.setAttribute('x1', a[0].toFixed(1)); ln.setAttribute('y1', sy(a[1]).toFixed(1)); ln.setAttribute('x2', b[0].toFixed(1)); ln.setAttribute('y2', sy(b[1]).toFixed(1)); };
  function draw(A, kf) {
    const ex = A.ex; const P = A.parts; const J = solve(kf, ex.v);
    setL(P.fA[0], J.A.f.r, J.A.f.j); setL(P.fA[1], J.A.f.j, J.A.f.e);
    setL(P.fL[0], J.L.f.r, J.L.f.j); setL(P.fL[1], J.L.f.j, J.L.f.e); setL(P.fL[2], J.L.f.e, J.L.f.toe);
    if (ex.v === 'on') { setL(P.torso, J.hip, J.sh); P.torso.setAttribute('stroke-width', 16); } else setL(P.torso, J.hip, J.sh);
    P.head.setAttribute('cx', J.head[0].toFixed(1)); P.head.setAttribute('cy', sy(J.head[1]).toFixed(1));
    setL(P.nL[0], J.L.n.r, J.L.n.j); setL(P.nL[1], J.L.n.j, J.L.n.e); setL(P.nL[2], J.L.n.e, J.L.n.toe);
    setL(P.nA[0], J.A.n.r, J.A.n.j); setL(P.nA[1], J.A.n.j, J.A.n.e);
    // hareketli ekipman
    const pr = ex.props; let s = '', sb = '';
    const c = (p, r, cls, arka) => { const x = '<circle cx="' + p[0].toFixed(1) + '" cy="' + sy(p[1]).toFixed(1) + '" r="' + r + '" class="' + cls + '"/>'; if (arka) sb += x; else s += x; };
    const ln = (a, b, cls, w, arka) => { const x = '<line x1="' + a[0].toFixed(1) + '" y1="' + sy(a[1]).toFixed(1) + '" x2="' + b[0].toFixed(1) + '" y2="' + sy(b[1]).toFixed(1) + '" class="' + cls + '" stroke-width="' + w + '"/>'; if (arka) sb += x; else s += x; };
    if (ex.ciz) ex.ciz(J, { ln, c });
    const wn = J.A.n.e, wf = J.A.f.e;
    if (pr.includes('dambil') || pr.includes('dambilN')) {
      if (ex.v === 'on') { for (const w of [wn, wf]) { ln([w[0] - 6, w[1]], [w[0] + 6, w[1]], 'fx-eq', 3); c([w[0] - 6, w[1]], 3.6, 'fx-eqf'); c([w[0] + 6, w[1]], 3.6, 'fx-eqf'); } }
      else { c(wn, 4.6, 'fx-eqf'); if (pr.includes('dambil')) c(wf, 4.2, 'fx-eqfb'); }
    }
    if (pr.includes('dambilGogus')) { const m = lerpP(wn, wf, 0.5); ln([m[0], m[1] - 6], [m[0], m[1] + 6], 'fx-eq', 3); c([m[0], m[1] + 6], 4, 'fx-eqf'); c([m[0], m[1] - 6], 4, 'fx-eqf'); }
    if (pr.includes('halter') || pr.includes('halterEl')) { c(wn, pr.includes('halter') ? 11 : 9, 'fx-plate'); c(wn, 2.4, 'fx-hub'); }
    if (pr.includes('halterSirt')) { const p = add(J.sh, [-3, 2]); c(p, 11, 'fx-plate'); c(p, 2.4, 'fx-hub'); }
    if (pr.includes('legpress')) { const a = J.L.n.e; ln(add(a, dir(128), 15), add(a, dir(-52), 9), 'fx-plateL', 5); }
    if (pr.includes('kabloRow')) { ln([146, 60], wn, 'fx-cable', 1.4); ln([wn[0], wn[1] - 3], [wn[0], wn[1] + 3], 'fx-eq', 3); }
    if (pr.includes('kabloUst')) { ln([136, 134], wn, 'fx-cable', 1.4); ln([wn[0] - 3, wn[1]], [wn[0] + 3, wn[1]], 'fx-eq', 3); }
    if (pr.includes('pulldown')) { const m = lerpP(wn, wf, 0.5); ln([100, 144], m, 'fx-cable', 1.4); ln([wf[0] - 8, wf[1]], [wn[0] + 8, wn[1]], 'fx-eq', 3.5); }
    P.top.innerHTML = s; if (sb || P.dyn.firstChild) P.dyn.innerHTML = sb;
  }
  function poseAt(ex, ms) {
    const K = ex.kf; let total = 0; K.forEach((k) => { total += (k.h || 0) + (k.ms || 600); });
    let t = ms % total;
    for (let i = 0; i < K.length; i++) {
      const k = K[i], h = k.h || 0, d = k.ms || 600;
      if (t < h) return k;
      t -= h;
      if (t < d) return blend(k, K[(i + 1) % K.length], ease(t / d), ex.v);
      t -= d;
    }
    return K[0];
  }

  // ---------- canlandırma döngüsü ----------
  const live = new Set(); let raf = 0; let t0 = 0;
  const reduce = typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;
  const vis = typeof IntersectionObserver === 'function' ? new IntersectionObserver((ents) => ents.forEach((e) => { const A = e.target.__fx; if (A) A.visible = e.isIntersecting; }), { threshold: 0 }) : null;
  function loop(ts) {
    raf = 0; if (!t0) t0 = ts;
    for (const A of live) {
      if (!A.host.isConnected) { live.delete(A); if (vis) vis.unobserve(A.host); continue; }
      if (A.paused || A.visible === false) continue;
      draw(A, poseAt(A.ex, (ts - t0) * A.speed + A.off));
    }
    if (live.size) raf = requestAnimationFrame(loop);
  }
  function mount(host, id, opts) {
    const ex = EXI[id]; if (!ex || !host) return null;
    opts = opts || {};
    const A = build(host, ex); A.host = host; A.speed = opts.speed || 1; A.off = opts.offset || 0; A.paused = !!opts.still || (reduce && !opts.force);
    host.__fx = A; draw(A, ex.kf[opts.pose == null ? Math.min(1, ex.kf.length - 1) : opts.pose]);
    if (!A.paused) { live.add(A); if (vis) vis.observe(host); if (!raf) raf = requestAnimationFrame(loop); }
    return A;
  }
  function mountAll(scope) { (scope || document).querySelectorAll('[data-fx]').forEach((h) => { if (!h.__fx || h.__fx.ex.id !== h.dataset.fx) mount(h, h.dataset.fx, { still: h.dataset.still === '1', offset: (+h.dataset.off || 0) }); }); }
  function toggle(host) { const A = host && host.__fx; if (!A) return false; A.paused = !A.paused; if (!A.paused) { live.add(A); if (vis) vis.observe(host); if (!raf) raf = requestAnimationFrame(loop); } return !A.paused; }
  // test ve önizleme için: belirli andaki poz
  function render(host, id, ms) { const ex = EXI[id]; const A = build(host, ex); draw(A, ms == null ? ex.kf[0] : poseAt(ex, ms)); return A; }

  // ---------- bölgeler ----------
  const BOLGE = {
    gogus: 'Göğüs', onomuz: 'Ön omuz', yanomuz: 'Yan omuz', arkaomuz: 'Arka omuz', ustsirt: 'Üst sırt', kanat: 'Kanat (sırt)', bel: 'Bel (alt sırt)',
    biceps: 'Pazı (ön kol üstü)', triceps: 'Arka kol', onkol: 'Ön kol ve bilek', karin: 'Karın', oblik: 'Yan karın',
    kalca: 'Kalça', yankalca: 'Yan kalça (basen)', quad: 'Ön bacak', hamstring: 'Arka bacak', adduktor: 'İç bacak', baldir: 'Baldır'
  };
  const BOLGE_GRUP = [
    { id: 'gogus', ad: 'Göğüs', b: ['gogus'] }, { id: 'omuz', ad: 'Omuz', b: ['onomuz', 'yanomuz', 'arkaomuz'] }, { id: 'sirt', ad: 'Sırt', b: ['ustsirt', 'kanat', 'bel'] },
    { id: 'kol', ad: 'Kol', b: ['biceps', 'triceps', 'onkol'] }, { id: 'karin', ad: 'Karın', b: ['karin', 'oblik'] }, { id: 'kalca', ad: 'Kalça', b: ['kalca', 'yankalca'] },
    { id: 'bacak', ad: 'Bacak', b: ['quad', 'hamstring', 'adduktor'] }, { id: 'baldir', ad: 'Baldır', b: ['baldir'] }, { id: 'kardiyo', ad: 'Kardiyo', b: [] }
  ];
  // "Buradan incelmek istiyorum": o bölgenin kaslarına ek hareket (yağ yine tüm vücuttan, kalori açığıyla azalır)
  const HEDEF_BOLGE = {
    gobek: { ad: 'Göbek', b: ['karin', 'oblik'], k: ['altkarin', 'core'], gun: 'hep' },
    yanbel: { ad: 'Yan bel', b: ['oblik'], k: ['oblik'], gun: 'hep' },
    kalca: { ad: 'Kalça', b: ['kalca'], k: ['gluteiz'], gun: 'alt' },
    basen: { ad: 'Basen', b: ['yankalca'], k: ['abduktor'], gun: 'alt' },
    bacak: { ad: 'Uyluk', b: ['quad', 'hamstring'], k: ['quad', 'hamstring'], gun: 'alt' },
    icbacak: { ad: 'İç bacak', b: ['adduktor'], k: ['adduktor'], gun: 'alt' },
    baldir: { ad: 'Baldır', b: ['baldir'], k: ['baldir'], gun: 'alt' },
    kol: { ad: 'Kol (sarkma)', b: ['triceps'], k: ['triceps'], gun: 'it' },
    gogus: { ad: 'Göğüs', b: ['gogus'], k: ['gogusiz', 'itmeyatay'], gun: 'it' },
    sirt: { ad: 'Sırt', b: ['kanat', 'ustsirt', 'arkaomuz'], k: ['arkaomuz', 'cekmeyatay'], gun: 'cek' }
  };
  const VURGU_GUN = { hep: ['tam', 'ust', 'alt', 'it', 'cek', 'bacak', 'kardiyo'], alt: ['tam', 'alt', 'bacak', 'kardiyo'], it: ['tam', 'ust', 'it'], cek: ['tam', 'ust', 'cek'] };
  // Ağrı ya da rahatsızlık: yük bindiren hareketler çıkar, o bölgeyi destekleyen hareketler ayrı bölüm olarak eklenir
  const DESTEK = {
    bel: { ad: 'Bel desteği', kisa: 'Bel için', liste: ['pelviktilt', 'birddog', 'deadbug', 'glutebridge', 'kedideve', 'yanplank'],
      not: 'Beli destekleyen hareketler eklendi (mavi). Bunlar bel ağrısında genel olarak önerilen güçlendirme hareketleridir, tedavinin yerini tutmaz. Bir hareket ağrını artırırsa o hareketi bırak.',
      uyari: 'Fıtık tanın varsa, ağrı bacağına yayılıyorsa, uyuşma ya da güç kaybı varsa başlamadan önce doktoruna veya fizyoterapistine danış. İdrar ya da dışkı kontrolünde sorun veya kasıkta uyuşma olursa vakit kaybetmeden acile başvur.' },
    diz: { ad: 'Diz desteği', kisa: 'Diz için', liste: ['duzbacak', 'glutebridge', 'yanyatisbacak', 'tekbacakkopru', 'calfraise'],
      not: 'Dizi destekleyen hareketler eklendi (mavi): dizi zorlamadan ön bacağı ve kalçayı güçlendirirler. Bir hareket ağrını artırırsa o hareketi bırak.',
      uyari: 'Dizinde şişlik, kilitlenme ya da boşalma hissi varsa başlamadan önce doktoruna veya fizyoterapistine danış.' },
    omuz: { ad: 'Omuz desteği', kisa: 'Omuz için', liste: ['duvarmelegi', 'facepull', 'kolcevirme'],
      not: 'Omzu destekleyen hareketler eklendi (mavi): omuz arkası ve kürek kemiği kaslarını çalıştırırlar. Bir hareket ağrını artırırsa o hareketi bırak.',
      uyari: 'Ağrı gece de sürüyorsa, kolunu kaldıramıyorsan ya da düşme, darbe sonrası başladıysa önce doktoruna danış.' }
  };
  const destekOf = (id) => Object.keys(DESTEK).filter((k) => DESTEK[k].liste.includes(id));
  function kasMetni(e, hepsi) {
    const a = e.kb.map((b) => BOLGE[b]); if (e.kardiyo && !a.length) a.push('Kardiyo');
    return hepsi && e.ki.length ? a.join(', ') + ' · yardımcı: ' + e.ki.map((b) => BOLGE[b]).join(', ') : a.join(', ');
  }

  // ---------- vücut haritası (önden / arkadan) ----------
  const BM = {
    on: { onomuz: [['e', 22, 42, 6.5, 7]], yanomuz: [['e', 28.5, 45, 3.8, 7.5]], gogus: [['p', [[2, 38], [12, 35], [21, 40], [20, 51], [12, 56], [3, 54]]]],
      biceps: [['e', 29.5, 61, 4.6, 12]], onkol: [['e', 32.5, 93, 4.3, 13]], karin: [['r', -8.5, 59, 17, 40, 5]], oblik: [['e', 15, 79, 4.2, 13]],
      quad: [['e', 12.5, 127, 7, 20]], adduktor: [['e', 4.8, 118, 3.3, 12]] },
    arka: { ustsirt: [['p0', [[0, 27], [17, 36], [9, 50], [0, 66], [-9, 50], [-17, 36]]]], arkaomuz: [['e', 22, 42, 6.5, 6.5]], yanomuz: [['e', 28.5, 45, 3.8, 7.5]],
      kanat: [['p', [[9, 52], [21, 47], [20, 62], [15, 83], [8, 79]]]], triceps: [['e', 29.5, 61, 4.6, 12]], onkol: [['e', 32.5, 93, 4.3, 13]], bel: [['e', 4.6, 87, 3.8, 12]],
      yankalca: [['e', 18, 99, 4.2, 6]], kalca: [['e', 9.5, 110, 9.5, 9.5]], hamstring: [['e', 11, 137, 7, 16]], baldir: [['e', 12, 167, 6, 13]] }
  };
  const f1 = (v) => (Math.round(v * 10) / 10).toString();
  function bmShape(q, cx, cls, ad) {
    const t = '<title>' + ad + '</title>';
    if (q[0] === 'e') return [1, -1].map((k) => '<ellipse class="' + cls + '" cx="' + f1(cx + q[1] * k) + '" cy="' + q[2] + '" rx="' + q[3] + '" ry="' + q[4] + '">' + t + '</ellipse>').join('');
    if (q[0] === 'r') return '<rect class="' + cls + '" x="' + f1(cx + q[1]) + '" y="' + q[2] + '" width="' + q[3] + '" height="' + q[4] + '" rx="' + q[5] + '">' + t + '</rect>';
    if (q[0] === 'p0') return '<polygon class="' + cls + '" points="' + q[1].map((p) => f1(cx + p[0]) + ',' + p[1]).join(' ') + '">' + t + '</polygon>';
    return [1, -1].map((k) => '<polygon class="' + cls + '" points="' + q[1].map((p) => f1(cx + p[0] * k) + ',' + p[1]).join(' ') + '">' + t + '</polygon>').join('');
  }
  function bmSil(cx) {
    const L = (x1, y1, x2, y2, w) => '<line x1="' + f1(cx + x1) + '" y1="' + y1 + '" x2="' + f1(cx + x2) + '" y2="' + y2 + '" stroke-width="' + w + '"/>';
    let s = '<g class="bm-base"><circle cx="' + cx + '" cy="16" r="9.5"/>' + L(0, 22, 0, 32, 8);
    s += '<path d="M' + (cx - 22) + ' 34 Q' + cx + ' 30 ' + (cx + 22) + ' 34 L' + (cx + 25) + ' 44 Q' + (cx + 21) + ' 64 ' + (cx + 17) + ' 84 L' + (cx + 20) + ' 103 Q' + cx + ' 110 ' + (cx - 20) + ' 103 L' + (cx - 17) + ' 84 Q' + (cx - 21) + ' 64 ' + (cx - 25) + ' 44 Z"/>';
    for (const k of [1, -1]) {
      s += L(26 * k, 40, 30.5 * k, 76, 11) + L(30.5 * k, 76, 33.5 * k, 110, 9) + '<circle cx="' + f1(cx + 34 * k) + '" cy="116" r="4.6"/>';
      s += L(10 * k, 104, 12 * k, 150, 18) + L(12 * k, 150, 11.5 * k, 190, 12) + '<ellipse cx="' + f1(cx + 12.5 * k) + '" cy="196" rx="5.5" ry="3.2"/>';
    }
    return s + '</g>';
  }
  // o: { p:[ana bölgeler], s:[yardımcı], lv:{bölge:1..4}, cls, aria }
  function bodyMap(o) {
    o = o || {}; const P1 = new Set(o.p || []), S1 = new Set(o.s || []), LV = o.lv || null;
    const cls = (b) => (LV ? (LV[b] ? 'bm-l' + LV[b] : 'bm-0') : P1.has(b) ? 'bm-p' : S1.has(b) ? 'bm-s' : 'bm-0');
    const aria = String(o.aria || 'Çalışan bölgeler').replace(/[&<>"]/g, '');
    let h = '<svg viewBox="0 0 220 214" class="bm' + (o.cls ? ' ' + o.cls : '') + '" role="img" aria-label="' + aria + '">';
    [['on', 55], ['arka', 165]].forEach(([yuz, cx]) => {
      h += bmSil(cx); const R = BM[yuz];
      for (const b in R) { const c = cls(b); R[b].forEach((q) => { h += bmShape(q, cx, c, BOLGE[b]); }); }
      h += '<text x="' + cx + '" y="212" class="bm-t">' + (yuz === 'on' ? 'Önden' : 'Arkadan') + '</text>';
    });
    return h + '</svg>';
  }
  // haftalık set → yoğunluk seviyesi (bir kas için haftada 10+ set yüksek sayılır)
  const lvOf = (set) => (set <= 0 ? 0 : set < 3 ? 1 : set < 6 ? 2 : set < 10 ? 3 : 4);

  // ---------- program ----------
  const GUN = ['Paz', 'Pzt', 'Sal', 'Çar', 'Per', 'Cum', 'Cmt'];
  const DEF_GUN = { 2: [1, 4], 3: [1, 3, 5], 4: [1, 2, 4, 5], 5: [1, 2, 3, 5, 6], 6: [1, 2, 3, 4, 5, 6] };
  function defaults(p) {
    return { aktif: true, yer: 'ev', gunler: [1, 3, 5], sure: 30, seviye: 1, evEkipman: [], sakat: [], hedefBolge: [], makine: true, salonYok: [], salonGunleri: [], degis: {}, yerGun: {}, kayit: [], son: {} };
  }
  function norm(sp) {
    const s = Object.assign(defaults(), sp || {});
    s.gunler = (s.gunler || []).filter((g) => g >= 0 && g <= 6).sort((a, b) => ((a + 6) % 7) - ((b + 6) % 7));
    if (s.gunler.length < 1) s.gunler = DEF_GUN[3].slice();
    if (s.gunler.length > 6) s.gunler = s.gunler.slice(0, 6);
    s.seviye = Math.max(1, Math.min(3, +s.seviye || 1)); s.sure = [20, 30, 45, 60].includes(+s.sure) ? +s.sure : 30;
    s.hedefBolge = [...new Set((s.hedefBolge || []).filter((k) => HEDEF_BOLGE[k]))].slice(0, 3);
    s.sakat = [...new Set((s.sakat || []).filter((k) => DESTEK[k]))];
    s.makine = s.makine !== false;
    s.salonYok = [...new Set((s.salonYok || []).filter((k) => ALET.some((a) => a.id === k)))];
    return s;
  }
  function seedRand(str) { let h = 2166136261; for (let i = 0; i < str.length; i++) { h ^= str.charCodeAt(i); h = Math.imul(h, 16777619); } return () => { h ^= h << 13; h ^= h >>> 17; h ^= h << 5; return ((h >>> 0) % 100000) / 100000; }; }
  function guvenlik(p) {
    const r = { yuksekYok: false, sirtustuYok: false, yuzustuYok: false, notlar: [] };
    const bmi = p && p.kilo && p.boy ? p.kilo / Math.pow(p.boy / 100, 2) : 0;
    if (p && p.gebelik) { r.yuksekYok = true; r.sirtustuYok = true; r.yuzustuYok = true; r.notlar.push('Hamilelik ya da emzirme döneminde: zıplamalı, sırtüstü ve yüzüstü hareketler çıkarıldı. Başlamadan önce doktorunun onayını al.'); }
    if (bmi >= 35) { r.yuksekYok = true; r.notlar.push('Eklemlerini korumak için zıplamalı hareketler çıkarıldı.'); }
    if (p && p.yas >= 65) { r.yuksekYok = true; r.notlar.push('65 yaş üstü için düşük etkili hareketler seçildi.'); }
    if (p && p.kronik) r.notlar.push('Kronik bir sağlık durumun olduğu için antrenmana başlamadan önce doktoruna danış.');
    return r;
  }
  function uygun(ex, yer, sp, gv, kalip) {
    if (kalip && ex.kalip !== kalip) return false;
    if (!ex.yer.includes(yer)) return false;
    if (yer === 'ev') { const need = ex.ekip.filter((e) => ['dambil', 'ip'].includes(e)); if (need.some((e) => !(sp.evEkipman || []).includes(e))) return false; }
    if (yer === 'salon' && ex.alet && (sp.salonYok || []).includes(ex.alet)) return false;
    if (ex.sev > sp.seviye) return false;
    if (gv.yuksekYok && ex.etki === 'yuksek') return false;
    if (gv.sirtustuYok && ex.poz === 'sirtustu') return false;
    if (gv.yuzustuYok && ex.poz === 'yuzustu') return false;
    if ((sp.sakat || []).some((s) => ex.stres.includes(s))) return false;
    return true;
  }
  // Kalıp başına öncelik sırası. Salonda makine/serbest ağırlık, evde vücut ağırlığı öne çıkar.
  const ORTAK = {
    isinma: ['yerindeyuruyus', 'kolcevirme', 'stepjack', 'kalcamentese'],
    esnemeUst: ['gogusesnetme', 'cocukpozu', 'hamstring'], esnemeAlt: ['hamstring', 'quadstretch', 'kalcaflexor', 'baldiresnetme', 'cocukpozu'], esnemeBel: ['kalcaflexor', 'cocukpozu', 'hamstring'],
    core: ['plank', 'deadbug', 'birddog', 'crunch'], altkarin: ['reversecrunch', 'deadbug'], oblik: ['yanplank', 'russiantwist', 'bicyclecrunch'],
    yanomuz: ['lateralraise'], baldir: ['calfraise'], biceps: ['dambilcurl']
  };
  const ONCELIK = {
    salon: Object.assign({}, ORTAK, {
      diz: ['legpress', 'hacksquat', 'smithsquat', 'gobletsquat', 'barbellsquat', 'sumosquat', 'squat', 'sandalyesquat', 'wallsit'], kalca: ['hipthrust', 'rdl', 'deadlift', 'swing', 'glutebridge'],
      tekbacak: ['bulgarian', 'lunge', 'stepup', 'yanlunge'],
      itmeyatay: ['chestpress', 'dambilbench', 'inclinedambil', 'benchpress', 'pushup', 'dizustusinav', 'duvarsinav'], gogusiz: ['pecdeck', 'cablefly', 'chestpress', 'inclinedambil', 'dambilbench', 'pushup'],
      itmedikey: ['shoulderpressmak', 'dambilpress', 'pikepushup'], yanomuz: ['kablolateral', 'lateralraise'],
      arkaomuz: ['reversefly', 'facepull', 'dambilrow', 'superman'], cekmeyatay: ['seatedrow', 'barbellrow', 'dambilrow'], cekmedikey: ['latpulldown', 'assistedpullup', 'pullup'],
      sirt: ['backextension', 'superman', 'birddog'], triceps: ['tricepspushdown', 'dips', 'overheadtriceps', 'sandalyedips'], biceps: ['cablecurl', 'dambilcurl'],
      quad: ['legextension', 'legpress', 'hacksquat', 'gobletsquat', 'wallsit'], hamstring: ['legcurl', 'seatedlegcurl', 'rdl', 'tekbacakkopru'], baldir: ['seatedcalf', 'calfraise'],
      gluteiz: ['hipthrust', 'kablokickback', 'donkeykick', 'glutebridge'], abduktor: ['abduktor', 'yanabacak', 'yanyatisbacak'], adduktor: ['adduktor', 'sumosquat', 'yanlunge'],
      core: ['kablocrunch', 'plank', 'deadbug', 'crunch', 'birddog'], altkarin: ['kneeraise', 'reversecrunch', 'deadbug'], oblik: ['woodchopper', 'yanplank', 'russiantwist', 'bicyclecrunch'],
      kardiyo: ['eliptik', 'kurek', 'bisiklet', 'kosubandi', 'merdiven', 'battlerope', 'mountain', 'highknees', 'ipatlama', 'stepjack'] }),
    ev: Object.assign({}, ORTAK, {
      diz: ['gobletsquat', 'squat', 'sumosquat', 'sandalyesquat', 'wallsit'], kalca: ['rdl', 'swing', 'glutebridge', 'tekbacakkopru'], tekbacak: ['lunge', 'bulgarian', 'stepup', 'yanlunge'],
      itmeyatay: ['pushup', 'dizustusinav', 'duvarsinav'], gogusiz: ['pushup', 'dizustusinav', 'duvarsinav'], itmedikey: ['dambilpress', 'pikepushup'], arkaomuz: ['dambilrow', 'superman'],
      cekmeyatay: ['dambilrow', 'masarow'], cekmedikey: [], sirt: ['superman', 'birddog'], triceps: ['sandalyedips', 'overheadtriceps'], quad: ['wallsit', 'squat', 'gobletsquat'],
      hamstring: ['tekbacakkopru', 'rdl', 'glutebridge'], gluteiz: ['donkeykick', 'glutebridge', 'tekbacakkopru'], abduktor: ['yanyatisbacak', 'yanabacak'], adduktor: ['sumosquat', 'yanlunge'],
      kardiyo: ['highknees', 'mountain', 'jumpingjack', 'ipatlama', 'burpee', 'stepjack', 'yerindeyuruyus', 'yuruyus'] })
  };
  // salonda: makine tercihine göre makineler öne (ya da sona)
  function sirala(list, yer, sp) {
    if (yer !== 'salon') return list;
    const m = sp.makine !== false;
    return list.filter((id) => EXI[id] && !!EXI[id].mak === m).concat(list.filter((id) => EXI[id] && !!EXI[id].mak !== m));
  }
  // '|' = sırayla yedek, '/' = haftaya ve güne göre dönüşümlü
  const SABLON = {
    tam: { ad: 'Tüm vücut', kalip: ['diz', 'itmeyatay', 'kalca', 'cekmedikey|cekmeyatay|sirt', 'itmedikey', 'tekbacak', 'core', 'oblik'] },
    ust: { ad: 'Üst vücut', kalip: ['itmeyatay', 'cekmedikey|cekmeyatay|sirt', 'itmedikey', 'cekmeyatay|sirt', 'yanomuz', 'arkaomuz', 'triceps', 'biceps', 'core'] },
    alt: { ad: 'Alt vücut ve karın', kalip: ['diz', 'kalca', 'tekbacak', 'hamstring/quad', 'gluteiz', 'abduktor/adduktor', 'baldir', 'altkarin'] },
    it: { ad: 'İtiş günü', kalip: ['itmeyatay', 'itmedikey', 'gogusiz', 'yanomuz', 'triceps', 'triceps', 'core'] },
    cek: { ad: 'Çekiş günü', kalip: ['cekmedikey|cekmeyatay|sirt', 'cekmeyatay|sirt', 'kalca', 'arkaomuz', 'biceps', 'sirt', 'oblik'] },
    bacak: { ad: 'Bacak günü', kalip: ['diz', 'kalca', 'tekbacak', 'quad', 'hamstring', 'gluteiz', 'abduktor/adduktor', 'baldir', 'core'] },
    kardiyo: { ad: 'Kardiyo ve karın', kalip: ['kardiyo', 'core', 'oblik', 'altkarin'] }
  };
  const ESNEME = { tam: ['esnemeAlt', 'esnemeUst', 'esnemeAlt'], ust: ['esnemeUst', 'esnemeUst', 'esnemeAlt'], it: ['esnemeUst', 'esnemeUst', 'esnemeAlt'], cek: ['esnemeUst', 'esnemeAlt', 'esnemeUst'],
    alt: ['esnemeAlt', 'esnemeAlt', 'esnemeAlt'], bacak: ['esnemeAlt', 'esnemeAlt', 'esnemeAlt'], kardiyo: ['esnemeAlt', 'esnemeUst', 'esnemeAlt'] };
  function haftaSablon(n, sev) {
    if (n <= 1) return ['tam']; if (n === 2) return ['tam', 'tam']; if (n === 3) return ['tam', 'tam', 'tam'];
    if (n === 4) return ['ust', 'alt', 'ust', 'alt']; if (n === 5) return ['ust', 'alt', 'kardiyo', 'ust', 'alt'];
    return sev >= 2 ? ['it', 'cek', 'bacak', 'it', 'cek', 'bacak'] : ['ust', 'alt', 'kardiyo', 'ust', 'alt', 'kardiyo'];
  }
  const IZO = ['quad', 'hamstring', 'gluteiz', 'abduktor', 'adduktor', 'baldir', 'yanomuz', 'arkaomuz', 'gogusiz', 'triceps', 'biceps'];
  const CORE = ['core', 'sirt', 'oblik', 'altkarin'];
  function doz(ex, hedef, sev, ana) {
    if (ex.tip === 'dk') return { set: 1, dk: ana ? 15 : 8, din: 0 };
    if (ex.tip === 'sure') {
      const sn = ex.kalip === 'esneme' ? 30 : ex.kalip === 'isinma' ? 40 : ex.kalip === 'kardiyo' ? 30 : [20, 30, 45][sev - 1];
      return { set: ex.kalip === 'esneme' || ex.kalip === 'isinma' ? 1 : sev === 1 ? 2 : 3, sn, din: ex.kalip === 'kardiyo' ? 30 : 45 };
    }
    if (ex.kalip === 'isinma') return { set: 1, tekrar: 10, din: 0 };
    const H = { ver: { set: 3, tekrar: '12-15', din: 45 }, koru: { set: 3, tekrar: '10-12', din: 60 }, al: { set: 4, tekrar: '8-12', din: 90 } }[hedef] || { set: 3, tekrar: '10-12', din: 60 };
    const set = Math.max(2, H.set - (sev === 1 ? 1 : 0));
    if (CORE.includes(ex.kalip)) return { set: Math.min(3, set), tekrar: ex.tek ? '8-10' : '10-15', din: 40 };
    if (IZO.includes(ex.kalip)) return { set: Math.min(3, set), tekrar: ex.kalip === 'baldir' ? '15-20' : hedef === 'al' ? '10-15' : '12-15', din: Math.min(60, H.din) };
    return { set, tekrar: H.tekrar, din: H.din };
  }
  // destek hareketleri: az set, kontrollü tempo
  function destekDoz(ex) {
    if (ex.tip === 'sure') return { set: 2, sn: 20, din: 30 };
    return { set: 2, tekrar: ex.id === 'pelviktilt' ? 10 : ex.id === 'kedideve' ? 8 : ex.tek ? '8-10' : '10-12', din: 30 };
  }
  function itemSaniye(it) {
    if (it.dk) return it.dk * 60;
    const e = EXI[it.ex]; const kat = e && e.tek ? 2 : 1;
    const tek = it.sn ? it.sn : (String(it.tekrar).split('-').map(Number).reduce((a, b) => a + b, 0) / (String(it.tekrar).includes('-') ? 2 : 1)) * 3.2;
    return it.set * (tek * kat + 15) + (it.set - 1) * (it.din || 0) + 20;
  }
  function yerOf(sp, tarih, wd) {
    if (sp.yerGun && sp.yerGun[tarih]) return sp.yerGun[tarih];
    if (sp.yer === 'karma') return (sp.salonGunleri || []).includes(wd) ? 'salon' : 'ev';
    return sp.yer;
  }
  const ATLA = ['isinma', 'esneme'];
  // bir günün antrenmanı (yoksa null = dinlenme)
  function session(spIn, profil, tarih) {
    const sp = norm(spIn); const d = new Date(tarih + 'T12:00:00'); const wd = d.getDay();
    const idx = sp.gunler.indexOf(wd); if (!sp.aktif || idx < 0) return null;
    const tipler = haftaSablon(sp.gunler.length, sp.seviye); const tip = tipler[idx];
    const yer = yerOf(sp, tarih, wd); const gv = guvenlik(profil); const hedef = (profil && profil.hedef) || 'koru';
    // haftanın kaçıncı aynı tipli günü → A/B/C çeşitlemesi
    const sira = tipler.slice(0, idx).filter((x) => x === tip).length;
    const hafta = (() => { const j = new Date(d); j.setDate(j.getDate() - ((wd + 6) % 7)); return j.toISOString().slice(0, 10); })();
    const rnd = seedRand(hafta + tip + sira + yer);
    const haftaNo = Math.floor(new Date(hafta + 'T12:00:00').getTime() / 6048e5);
    const kullanildi = new Set();
    const sec = (kalipStr, slotKey) => {
      let parts = kalipStr.split('|');
      if (kalipStr.includes('/')) { const r = kalipStr.split('/'); const o = (sira + idx + haftaNo) % r.length; parts = r.slice(o).concat(r.slice(0, o)); }
      const deg = sp.degis && sp.degis[tarih] && sp.degis[tarih][slotKey];
      if (deg && EXI[deg] && uygun(EXI[deg], yer, sp, gv)) return { id: deg, k: parts[0] };
      for (const k of parts) {
        const order = sirala(ONCELIK[yer][k] || [], yer, sp).filter((id) => EXI[id] && uygun(EXI[id], yer, sp, gv) && !kullanildi.has(id));
        if (!order.length) continue;
        // ilk ikisinden birini çeşitleme için seç (sıra, hafta ve A/B'ye göre)
        return { id: order[Math.min(order.length - 1, (sira + Math.floor(rnd() * 2)) % Math.min(2, order.length))], k };
      }
      return null;
    };
    const items = (kaliplar, prefix, ana) => {
      const out = [];
      kaliplar.forEach((k, i) => { const r = sec(k, prefix + i); if (!r) return; kullanildi.add(r.id); out.push(Object.assign({ ex: r.id, slot: prefix + i, k: r.k }, doz(EXI[r.id], hedef, sp.seviye, ana))); });
      return out;
    };
    const isinma = items(['isinma', 'isinma', 'isinma'], 'i', false).map((x) => Object.assign(x, { set: 1, sn: 40, tekrar: null, din: 0 }));
    // destek: rahatsızlık seçildiyse her antrenmana 2'şer (birden çok seçildiyse toplam en fazla 4) hareket
    const destek = [];
    const ds = sp.sakat.filter((k) => DESTEK[k]);
    ds.forEach((key, j) => {
      const adet = ds.length < 3 ? 2 : j === 0 ? 2 : 1; // en fazla 4 destek hareketi
      const liste = DESTEK[key].liste.filter((id) => EXI[id] && uygun(EXI[id], yer, sp, gv) && !kullanildi.has(id));
      if (!liste.length) return;
      const bas = (idx * 2 + haftaNo) % liste.length;
      for (let n = 0; n < Math.min(adet, liste.length); n++) {
        const slot = 'd' + j + n; const deg = sp.degis && sp.degis[tarih] && sp.degis[tarih][slot];
        const id = deg && EXI[deg] && uygun(EXI[deg], yer, sp, gv) ? deg : liste[(bas + n) % liste.length];
        if (kullanildi.has(id)) continue; kullanildi.add(id);
        destek.push(Object.assign({ ex: id, slot, k: 'destek', destek: key }, destekDoz(EXI[id])));
      }
    });
    let ana = items(SABLON[tip].kalip, 'a', true);
    const ekNot = [];
    // kısıtlar yüzünden az hareket kaldıysa: önce tüm vücut kalıplarından tamamla, sonra düşük etkili kardiyo ekle
    if (ana.length < 3) { ana = ana.concat(items(SABLON.tam.kalip, 'x', true)).slice(0, 5); }
    if (ana.length < 2) {
      const kid = yer === 'salon' ? 'bisiklet' : 'yuruyus';
      if (uygun(EXI[kid], yer, sp, gv) && !kullanildi.has(kid)) { kullanildi.add(kid); ana.push({ ex: kid, slot: 'k0', k: 'kardiyo', set: 1, dk: Math.max(10, sp.sure - 15), din: 0 }); }
      ekNot.push('Seçtiğin ağrılar ve kısıtlarla bu güne az hareket kaldı; yerine düşük etkili kardiyo eklendi. Bir fizyoterapistle sana özel hareketler belirlemek iyi olur.');
    }
    // hedef bölge vurgusu: o güne uyan bölgelerden en fazla 2 ek hareket, ilk iki temel hareketin hemen ardına
    const hbGun = sp.hedefBolge.filter((k) => VURGU_GUN[HEDEF_BOLGE[k].gun].includes(tip));
    const hbSec = hbGun.length > 2 ? [hbGun[idx % hbGun.length], hbGun[(idx + 1) % hbGun.length]] : hbGun;
    const vurgu = [];
    hbSec.forEach((key, j) => {
      const H = HEDEF_BOLGE[key]; const o = (sira + idx + j + haftaNo) % H.k.length;
      const r = sec(H.k.slice(o).concat(H.k.slice(0, o)).join('|'), 'v' + j); if (!r) return;
      kullanildi.add(r.id); vurgu.push(Object.assign({ ex: r.id, slot: 'v' + j, k: r.k, vurgu: key }, doz(EXI[r.id], hedef, sp.seviye, true)));
    });
    ana.splice(Math.min(2, ana.length), 0, ...vurgu);
    // bitiriş: kilo vermede ve hedef bölge seçildiğinde kısa kardiyo
    let bitir = [];
    const yagOdak = hbGun.length > 0 && hedef !== 'al';
    if (tip !== 'kardiyo' && (hedef !== 'al' || yagOdak)) {
      const r = sec('kardiyo', 'b0'); const kid = r && r.id;
      if (kid && EXI[kid].tip === 'sure') bitir = [{ ex: kid, slot: 'b0', k: 'kardiyo', set: (hedef === 'ver' ? 4 : 3) + (yagOdak ? 1 : 0), sn: 30, din: 30 }];
      else if (kid) bitir = [{ ex: kid, slot: 'b0', k: 'kardiyo', set: 1, dk: (hedef === 'ver' ? 10 : 6) + (yagOdak ? 2 : 0), din: 0 }];
    }
    if (tip === 'kardiyo') ana = ana.map((x) => (EXI[x.ex].kalip === 'kardiyo' ? Object.assign(x, EXI[x.ex].tip === 'dk' ? { set: 1, dk: Math.max(10, sp.sure - 15) } : { set: Math.max(6, sp.sure - 15), sn: 30, din: 30 }) : x));
    const esneme = items(ESNEME[tip].map((k, i) => (i === 0 && sp.sakat.includes('bel') ? 'esnemeBel' : k)), 'e', false).map((x) => Object.assign(x, { set: 1, sn: 30, tekrar: null, din: 0 }));
    // süreye sığdır: önce sondaki sıradan hareketler, sonra bitiriş kardiyosu, sonra set sayısı; destek ve vurgu en son
    const butceSn = sp.sure * 60;
    const top = () => [...isinma, ...destek, ...ana, ...bitir, ...esneme].reduce((t, x) => t + itemSaniye(x), 0);
    const sil = () => { for (let i = ana.length - 1; i >= 2; i--) if (!ana[i].vurgu) return i; return -1; };
    while (top() > butceSn && ana.length > 3) { const i = sil(); if (i < 0) break; ana.splice(i, 1); }
    if (top() > butceSn && bitir.length) bitir = [];
    while (top() > butceSn && ana.some((x) => x.set > 2)) { const x = ana.find((y) => y.set > 2); x.set--; }
    // kardiyo gününde kardiyo süresi kalan zamana göre kısalır
    const kar = () => ana.find((x) => EXI[x.ex].kalip === 'kardiyo' && ((x.dk && x.dk > 8) || (x.sn && x.set > 6)));
    while (top() > butceSn && kar()) { const x = kar(); if (x.dk) x.dk--; else x.set--; }
    // kısa antrenmanlarda: ısınma ve esneme 2 harekete, ana bölüm 2 harekete, en son destek setleri 1'e iner
    while (top() > butceSn + 60 && isinma.length > 2) isinma.pop();
    while (top() > butceSn + 60 && esneme.length > 2) esneme.pop();
    while (top() > butceSn + 60 && ana.length > 3) ana.pop();
    while (top() > butceSn + 60 && ana.length > 2) { const i = sil(); ana.splice(i < 0 ? ana.length - 1 : i, 1); }
    while (top() > butceSn + 60 && destek.length > 2) destek.pop();
    while (top() > butceSn + 60 && destek.some((x) => x.set > 1)) destek.find((x) => x.set > 1).set = 1;
    const bolum = [{ id: 'isinma', ad: 'Isınma', items: isinma }];
    if (destek.length) bolum.push({ id: 'destek', ad: ds.length === 1 ? DESTEK[ds[0]].ad : 'Destek hareketleri', items: destek });
    bolum.push({ id: 'ana', ad: 'Ana bölüm', items: ana });
    if (bitir.length) bolum.push({ id: 'bitir', ad: 'Bitiriş', items: bitir });
    bolum.push({ id: 'esneme', ad: 'Esneme', items: esneme });
    const sn = top(); const kg = (profil && profil.kilo) || 70;
    const kcal = bolum.reduce((t, b) => t + b.items.reduce((u, x) => u + EXI[x.ex].met * kg * (itemSaniye(x) / 3600) * (x.dk ? 1 : 0.75), 0), 0);
    // günün çalıştırdığı bölgeler
    const pB = new Set(), sB = new Set();
    bolum.forEach((b) => { if (ATLA.includes(b.id)) return; b.items.forEach((x) => { const e = EXI[x.ex]; if (e.kalip === 'kardiyo') return; e.kb.forEach((q) => pB.add(q)); e.ki.forEach((q) => sB.add(q)); }); });
    pB.forEach((q) => sB.delete(q));
    const notlar = gv.notlar.concat(ekNot);
    const destekNot = destek.length ? ds.map((k) => ({ id: k, ad: DESTEK[k].ad, not: DESTEK[k].not, uyari: DESTEK[k].uyari })) : [];
    return { tarih, gun: wd, tip, ad: SABLON[tip].ad + (sp.gunler.length > 1 && tipler.filter((x) => x === tip).length > 1 ? ' ' + 'ABC'[sira] : ''), yer, bolum, dk: Math.round(sn / 60), kcal: Math.round(kcal), notlar, destekNot, vurgu: hbSec, bolge: { p: [...pB], s: [...sB] } };
  }
  function alternatives(spIn, profil, tarih, slot) {
    const S = session(spIn, profil, tarih); if (!S) return [];
    const it = S.bolum.flatMap((b) => b.items).find((x) => x.slot === slot); if (!it) return [];
    const cur = EXI[it.ex]; const sp = norm(spIn); const gv = guvenlik(profil);
    if (it.destek) return DESTEK[it.destek].liste.filter((id) => id !== it.ex && EXI[id] && uygun(EXI[id], S.yer, sp, gv));
    const k = it.k || cur.kalip;
    const ozel = ['esneme', 'isinma', 'kardiyo'];
    const ayniBolge = !ozel.includes(cur.kalip) && cur.kb[0] ? EX.filter((e) => e.kb[0] === cur.kb[0] && !ozel.includes(e.kalip) && e.kalip !== 'destek').map((e) => e.id) : [];
    const liste = sirala((ONCELIK[S.yer][k] || []).concat(ONCELIK[S.yer][cur.kalip] || []), S.yer, sp).concat(EX.filter((e) => e.kalip === k || e.kalip === cur.kalip).map((e) => e.id)).concat(ayniBolge);
    return [...new Set(liste)].filter((id) => id !== it.ex && EXI[id] && uygun(EXI[id], S.yer, sp, gv));
  }
  // hareket türü: makine / serbest ağırlık / vücut ağırlığı
  function turOf(e) { if (e.mak) return 'makine'; if (['halter', 'dambil', 'halat'].includes(e.alet)) return 'serbest'; return 'vucut'; }
  const TUR_AD = { makine: 'Makineyle', serbest: 'Serbest ağırlıkla', vucut: 'Vücut ağırlığıyla' };
  // bu hareketin makinesi/aleti yoksa: aynı bölgeyi çalıştıran, o aleti gerektirmeyen seçenekler (yer: 'salon' ya da 'ev')
  function yerine(id, spIn, profil, yer) {
    const e = EXI[id]; if (!e) return []; const sp = norm(spIn); const gv = guvenlik(profil);
    if (e.alet) sp.salonYok = [...new Set(sp.salonYok.concat([e.alet]))];
    const ozel = ['esneme', 'isinma'];
    const kar = e.kalip === 'kardiyo';
    const ayni = (x) => (kar ? x.kardiyo : x.kalip !== 'kardiyo' && (x.kalip === e.kalip || (e.kb[0] && x.kb.includes(e.kb[0]))));
    const sira = { makine: 0, serbest: 1, vucut: 2 };
    const pr = (ONCELIK[yer || 'salon'][e.kalip] || []);
    return EX.filter((x) => x.id !== id && !ozel.includes(x.kalip) && x.kalip !== 'destek' && ayni(x) && uygun(x, yer || 'salon', sp, gv))
      .sort((a, b) => (sira[turOf(a)] - sira[turOf(b)]) || ((pr.indexOf(a.id) + 1 || 99) - (pr.indexOf(b.id) + 1 || 99)) || ((b.kb[0] === e.kb[0]) - (a.kb[0] === e.kb[0])));
  }
  function hafta(spIn, profil, pazartesi) {
    const out = []; const d0 = new Date(pazartesi + 'T12:00:00');
    for (let i = 0; i < 7; i++) { const d = new Date(d0); d.setDate(d.getDate() + i); const iso = d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); out.push({ tarih: iso, gun: d.getDay(), s: session(spIn, profil, iso) }); }
    return out;
  }
  // haftalık bölge hacmi: ana bölge 1 set, yardımcı bölge yarım set sayılır
  function bolgeHacim(gunler) {
    const set = {}; let kardiyoDk = 0;
    gunler.forEach((s) => {
      if (!s) return;
      s.bolum.forEach((b) => {
        if (ATLA.includes(b.id)) return;
        b.items.forEach((it) => {
          const e = EXI[it.ex];
          if (e.kalip === 'kardiyo') { kardiyoDk += it.dk || Math.round(itemSaniye(it) / 60); return; }
          const n = it.set || 1;
          e.kb.forEach((q) => { set[q] = (set[q] || 0) + n; }); e.ki.forEach((q) => { set[q] = (set[q] || 0) + n * 0.5; });
        });
      });
    });
    return { set, kardiyoDk };
  }
  function dozMetni(it) {
    const e = EXI[it.ex]; const her = e && e.tek && !it.dk ? ' (her taraf)' : '';
    if (it.dk) return it.dk + ' dk';
    if (it.sn) return (it.set > 1 ? it.set + ' × ' : '') + it.sn + ' sn' + her;
    return it.set + ' × ' + it.tekrar + ' tekrar' + her;
  }

  root.FSEX = { ALET, turOf, TUR_AD, yerine, EX, EXI, GUN, DEF_GUN, BOLGE, BOLGE_GRUP, HEDEF_BOLGE, DESTEK, destekOf, kasMetni, bodyMap, lvOf, bolgeHacim, defaults, norm, session, hafta, alternatives, guvenlik, dozMetni, itemSaniye, mount, mountAll, toggle, render, poseAt, solve, _uygun: uygun };
})(typeof self !== 'undefined' ? self : this);
