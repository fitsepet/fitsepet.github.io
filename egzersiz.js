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
    if (spec.a) { const j = add(rootP, dir(spec.a[0]), l1); return { j, e: add(j, dir(spec.a[1]), l2), fk: true }; }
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
      if (sa.a && sb.a) kf[kind][side] = { a: [lerpA(sa.a[0], sb.a[0], t), lerpA(sa.a[1], sb.a[1], t)], ft: lerp(sa.ft || 0, sb.ft || 0, t) };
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

  // ---------- hareketler ----------
  // kalip: isinma, diz, kalca, tekbacak, itmeyatay, itmedikey, cekmeyatay, cekmedikey, sirt, triceps, biceps, core, kardiyo, esneme
  const EX = [
    // --- Isınma ---
    { id: 'yerindeyuruyus', ad: 'Yerinde yürüyüş', kalip: 'isinma', yer: ['ev', 'salon'], kas: ['Kardiyo'], sev: 1, etki: 'dusuk', met: 3.5, tip: 'sure',
      nasil: ['Dik dur, karnını hafifçe sık.', 'Dizlerini sırayla kalça hizasına yaklaştır.', 'Kollarını bacaklarının tersine salla.'], hata: 'Öne eğilmek ya da ayak tabanını yere sert vurmak.',
      kf: [
        Object.assign(stand(96), { L: { n: { a: [-35, -105] }, f: { to: [95, G] } }, A: { n: { a: [-130, -70] }, f: { a: [-55, 10] } }, ms: 480 }),
        Object.assign(stand(96), { L: { n: { to: [99, G] }, f: { a: [-35, -105] } }, A: { n: { a: [-55, 10] }, f: { a: [-130, -70] } }, ms: 480 })] },
    { id: 'kolcevirme', ad: 'Kol çevirme', kalip: 'isinma', yer: ['ev', 'salon'], kas: ['Omuz'], sev: 1, etki: 'dusuk', met: 2.8, tip: 'sure',
      nasil: ['Ayaklar kalça genişliğinde, dik dur.', 'Kollarını düz tutarak büyük daireler çiz.', 'Yarı sürede yönü değiştir.'], hata: 'Omuzları kulaklara doğru kaldırmak.',
      kf: [-90, 0, 90, 180].map((a) => Object.assign(stand(96), { A: { n: { a: [a, a] }, f: { a: [a - 8, a - 8] } }, ms: 380 })) },
    { id: 'stepjack', ad: 'Adımlı jumping jack (zıplamasız)', kalip: 'isinma', yer: ['ev', 'salon'], kas: ['Kardiyo', 'Omuz'], sev: 1, etki: 'dusuk', met: 4.0, tip: 'sure', v: 'on',
      nasil: ['Ayakların bitişik, kolların yanda başla.', 'Bir bacağını yana açarken kollarını başının üstüne kaldır.', 'Ortaya dön, diğer tarafa aç.'], hata: 'Kolları yarım kaldırmak.',
      kf: [
        { hip: [100, 64], t: 90, L: { n: { to: [104, G] }, f: { to: [96, G] } }, A: { n: { a: [-80, -85] }, f: { a: [-100, -95] } }, ms: 420 },
        { hip: [100, 63], t: 90, L: { n: { to: [124, G] }, f: { to: [96, G] } }, A: { n: { a: [60, 70] }, f: { a: [120, 110] } }, ms: 420 },
        { hip: [100, 64], t: 90, L: { n: { to: [104, G] }, f: { to: [96, G] } }, A: { n: { a: [-80, -85] }, f: { a: [-100, -95] } }, ms: 420 },
        { hip: [100, 63], t: 90, L: { n: { to: [104, G] }, f: { to: [76, G] } }, A: { n: { a: [60, 70] }, f: { a: [120, 110] } }, ms: 420 }] },
    { id: 'jumpingjack', ad: 'Jumping jack', kalip: 'kardiyo', yer: ['ev', 'salon'], kas: ['Kardiyo', 'Bacak'], sev: 1, etki: 'yuksek', stres: ['diz'], met: 8.0, tip: 'sure', v: 'on',
      nasil: ['Ayaklar bitişik başla.', 'Zıplarken ayaklarını aç, kollarını başının üstünde birleştir.', 'Zıplayarak başlangıca dön; parmak ucuna yumuşak in.'], hata: 'Topuklara sert inmek.',
      kf: [
        { hip: [100, 64], t: 90, L: { n: { to: [104, G] }, f: { to: [96, G] } }, A: { n: { a: [-80, -85] }, f: { a: [-100, -95] } }, ms: 300 },
        { hip: [100, 62], t: 90, L: { n: { to: [122, G] }, f: { to: [78, G] } }, A: { n: { a: [55, 75] }, f: { a: [125, 105] } }, ms: 300 }] },
    { id: 'kalcamentese', ad: 'Kalça menteşesi', kalip: 'isinma', yer: ['ev', 'salon'], kas: ['Arka bacak', 'Kalça'], sev: 1, etki: 'dusuk', met: 3.0, tip: 'tekrar',
      nasil: ['Ellerini göğsünde çaprazla, dizleri hafif bük.', 'Kalçanı geriye iterek gövdeni öne eğ; sırtın düz kalsın.', 'Arka bacakta gerilme hissedince kalçayı öne iterek doğrul.'], hata: 'Sırtı yuvarlamak.',
      kf: [
        Object.assign(stand(94), { A: { n: { a: [-96, -90] }, f: { a: [-90, -86] } }, ms: 900, h: 200 }),
        { hip: [86, 62], t: 30, L: { n: { to: [97, G] }, f: { to: [93, G] } }, A: { n: { a: [-80, -72] }, f: { a: [-78, -70] } }, ms: 900, h: 200 }] },

    // --- Bacak (diz baskın) ---
    { id: 'squat', ad: 'Squat', kalip: 'diz', yer: ['ev', 'salon'], kas: ['Ön bacak', 'Kalça'], sev: 1, etki: 'orta', stres: ['diz'], met: 5.0, tip: 'tekrar',
      nasil: ['Ayaklar omuz genişliğinde, parmak uçları hafif dışa.', 'Kalçanı geriye ve aşağı indir; dizler ayak parmaklarıyla aynı yöne baksın.', 'Uyluklar yere paralele yaklaşınca topuklarından iterek kalk.'], hata: 'Topukları yerden kaldırmak, dizleri içe çökertmek.',
      kf: [
        Object.assign(stand(96), { ms: 1000, h: 250 }),
        { hip: [80, 41], t: 58, L: { n: { to: [100, G] }, f: { to: [97, G] } }, A: { n: { a: [8, 6] }, f: { a: [4, 2] } }, ms: 900, h: 200 }] },
    { id: 'gobletsquat', ad: 'Goblet squat (dambıl)', kalip: 'diz', yer: ['ev', 'salon'], ekip: ['dambil'], props: ['dambilGogus'], kas: ['Ön bacak', 'Kalça', 'Karın'], sev: 1, etki: 'orta', stres: ['diz'], met: 5.5, tip: 'tekrar',
      nasil: ['Dambılı iki elinle göğsünün önünde dik tut.', 'Dirseklerin dizlerinin içinden geçecek kadar çömel.', 'Göğsünü dik tutarak topuklarından itip kalk.'], hata: 'Dambılı gövdeden uzaklaştırıp öne düşmek.',
      kf: [
        Object.assign(stand(96), { A: { n: { rs: [9, -12], s: -1 }, f: { rs: [8, -13], s: -1 } }, ms: 1000, h: 250 }),
        { hip: [80, 41], t: 62, L: { n: { to: [100, G] }, f: { to: [97, G] } }, A: { n: { rs: [10, -12], s: -1 }, f: { rs: [9, -13], s: -1 } }, ms: 900, h: 200 }] },
    { id: 'barbellsquat', ad: 'Halter squat', kalip: 'diz', yer: ['salon'], props: ['halterSirt'], kas: ['Ön bacak', 'Kalça', 'Bel'], sev: 2, etki: 'orta', stres: ['diz', 'bel'], met: 6.0, tip: 'tekrar',
      nasil: ['Barı sehpadan omuzlarının arkasına al, sıkıca kavra.', 'Karnını sık, kalçanı geriye ve aşağı indir.', 'Paralele yaklaşınca dizleri kilitlemeden kalk. Güvenlik çubuklarını ayarla.'], hata: 'Bel çukurunu kaybetmek, dizleri içe çökertmek.',
      kf: [
        Object.assign(stand(96), { A: { n: { rs: [-6, 4], s: -1 }, f: { rs: [-7, 4], s: -1 } }, ms: 1100, h: 250 }),
        { hip: [79, 42], t: 55, L: { n: { to: [100, G] }, f: { to: [97, G] } }, A: { n: { rs: [-6, 4], s: -1 }, f: { rs: [-7, 4], s: -1 } }, ms: 1000, h: 200 }] },
    { id: 'legpress', ad: 'Leg press', kalip: 'diz', yer: ['salon'], props: ['legpress'], kas: ['Ön bacak', 'Kalça'], sev: 1, etki: 'dusuk', stres: ['diz'], met: 5.0, tip: 'tekrar',
      nasil: ['Sırtını ve kalçanı mindere tam yasla, ayaklar platformda omuz genişliğinde.', 'Kilidi açıp dizler göğsüne yaklaşana kadar platformu indir.', 'Topuklarından iterek kaldır, dizleri tam kilitleme.'], hata: 'Kalçanın minderden kalkması, dizleri kilitlemek.',
      kf: [
        { hip: [66, 40], t: 128, L: { n: { to: add([66, 40], dir(38), 49), ft: 128 }, f: { to: add([64, 40], dir(38), 49), ft: 128 } }, A: { n: { a: [-120, -60] }, f: { a: [-115, -58] } }, ms: 1000, h: 200 },
        { hip: [66, 40], t: 128, L: { n: { to: add([66, 40], dir(38), 27), ft: 128 }, f: { to: add([64, 40], dir(38), 27), ft: 128 } }, A: { n: { a: [-120, -60] }, f: { a: [-115, -58] } }, ms: 1000, h: 200 }] },
    { id: 'wallsit', ad: 'Duvarda oturma', kalip: 'diz', yer: ['ev', 'salon'], ekip: ['duvar'], props: ['duvar'], kas: ['Ön bacak'], sev: 1, etki: 'dusuk', stres: ['diz'], met: 4.0, tip: 'sure',
      nasil: ['Sırtını duvara yasla, ayaklarını yarım adım öne al.', 'Uyluklar yere paralel olana kadar kay; dizler bileklerin üstünde.', 'Nefesini tutmadan pozisyonu koru.'], hata: 'Dizlerin ayak parmaklarını geçmesi.',
      kf: [
        { hip: [70, 38], t: 90, L: { n: { to: [97, G] }, f: { to: [95, G] } }, A: { n: { to: [90, 40] }, f: { to: [88, 41] } }, ms: 1400 },
        { hip: [70, 37.4], t: 90, L: { n: { to: [97, G] }, f: { to: [95, G] } }, A: { n: { to: [90, 39.4] }, f: { to: [88, 40.4] } }, ms: 1400 }] },

    // --- Kalça baskın ---
    { id: 'glutebridge', ad: 'Kalça köprüsü', kalip: 'kalca', yer: ['ev', 'salon'], ekip: ['mat'], props: ['mat'], poz: 'sirtustu', kas: ['Kalça', 'Arka bacak'], sev: 1, etki: 'dusuk', met: 3.8, tip: 'tekrar',
      nasil: ['Sırtüstü uzan, dizlerini bük, ayakların kalça genişliğinde.', 'Topuklarından iterek kalçanı omuz-diz hizasına kaldır.', 'Tepede kalçanı 1 saniye sık, yavaşça indir.'], hata: 'Beli aşırı çukurlaştırmak.',
      kf: [
        { hip: [95, 19], t: 181, L: { n: { to: [124, G + 2] }, f: { to: [122, G + 2] } }, A: { n: { a: [-4, -2] }, f: { a: [-3, -1] } }, ms: 900, h: 150 },
        { hip: [91, 37], t: 211, L: { n: { to: [124, G + 2] }, f: { to: [122, G + 2] } }, A: { n: { a: [-30, -2] }, f: { a: [-28, -1] } }, ms: 900, h: 500 }] },
    { id: 'rdl', ad: 'Romanian deadlift (dambıl)', kalip: 'kalca', yer: ['ev', 'salon'], ekip: ['dambil'], props: ['dambil'], kas: ['Arka bacak', 'Kalça', 'Bel'], sev: 2, etki: 'dusuk', stres: ['bel'], met: 5.5, tip: 'tekrar',
      nasil: ['Dambılları uyluklarının önünde tut, dizler hafif bükük.', 'Kalçanı geriye iterek dambılları bacaklarına yakın indir; sırt düz.', 'Arka bacakta gerilme hissedince kalçanı öne iterek doğrul.'], hata: 'Sırtı yuvarlamak, dambılları vücuttan uzaklaştırmak.',
      kf: [
        Object.assign(stand(94), { A: { n: { a: [-92, -90] }, f: { a: [-88, -88] } }, ms: 1100, h: 200 }),
        { hip: [84, 61], t: 24, L: { n: { to: [97, G] }, f: { to: [93, G] } }, A: { n: { a: [-90, -90] }, f: { a: [-88, -88] } }, ms: 1000, h: 200 }] },
    { id: 'deadlift', ad: 'Deadlift (halter)', kalip: 'kalca', yer: ['salon'], props: ['halter'], kas: ['Arka bacak', 'Kalça', 'Sırt'], sev: 3, etki: 'orta', stres: ['bel'], met: 6.0, tip: 'tekrar',
      nasil: ['Bar ayak ortasının üstünde, kalça genişliğinde dur.', 'Sırtın düz, göğüs açık; barı bacaklarına sürterek kaldır.', 'Kalça ve dizleri birlikte açarak dik dur; kontrollü indir.'], hata: 'Sırtı yuvarlamak, barı vücuttan uzaklaştırmak.',
      kf: [
        { hip: [78, 45], t: 36, L: { n: { to: [97, G] }, f: { to: [94, G] } }, A: { n: { a: [-90, -90] }, f: { a: [-89, -89] } }, ms: 1200, h: 200 },
        Object.assign(stand(93), { A: { n: { a: [-90, -88] }, f: { a: [-89, -88] } }, ms: 1200, h: 300 })] },

    // --- Tek bacak ---
    { id: 'lunge', ad: 'Öne hamle (lunge)', kalip: 'tekbacak', yer: ['ev', 'salon'], kas: ['Ön bacak', 'Kalça'], sev: 1, etki: 'orta', stres: ['diz'], met: 5.0, tip: 'tekrar',
      nasil: ['Ellerin belinde dik dur.', 'Bir adım öne at; iki diz de 90 dereceye yaklaşana kadar in.', 'Öndeki topuktan iterek geri dön, bacak değiştir.'], hata: 'Öndeki dizin içe kaçması, gövdenin öne düşmesi.',
      kf: [
        Object.assign(stand(92), { L: { n: { to: [96, G] }, f: { to: [91, G] } }, A: { n: { a: [-120, -20] }, f: { a: [-118, -22] } }, ms: 900, h: 150 }),
        { hip: [93, 39], t: 90, L: { n: { to: [118, G] }, f: { to: [68, G + 3], ft: -35 } }, A: { n: { a: [-120, -20] }, f: { a: [-118, -22] } }, ms: 900, h: 200 }] },
    { id: 'stepup', ad: 'Basamağa çıkış (step-up)', kalip: 'tekbacak', yer: ['ev', 'salon'], ekip: ['basamak'], props: ['basamak'], kas: ['Ön bacak', 'Kalça'], sev: 1, etki: 'dusuk', stres: ['diz'], met: 5.0, tip: 'tekrar',
      nasil: ['Sağlam bir basamağın önünde dur, bir ayağını üstüne koy.', 'Üstteki ayaktan iterek basamağa çık.', 'Kontrollü in; set bitince bacak değiştir.'], hata: 'Alttaki ayaktan sıçrayarak çıkmak.',
      kf: [
        { hip: [90, 60], t: 92, L: { n: { to: [114, 38] }, f: { to: [88, G] } }, A: armsDown, ms: 1000, h: 150 },
        { hip: [109, 88], t: 90, L: { n: { to: [114, 38] }, f: { to: [109, 40] } }, A: armsDown, ms: 1000, h: 200 }] },

    // --- İtme ---
    { id: 'pushup', ad: 'Şınav', kalip: 'itmeyatay', yer: ['ev', 'salon'], poz: 'yuzustu', kas: ['Göğüs', 'Arka kol', 'Omuz'], sev: 2, etki: 'orta', stres: ['omuz'], met: 5.0, tip: 'tekrar',
      nasil: ['Eller omuz altında, vücut baştan topuğa düz.', 'Dirsekleri gövdeye 45 derece açıyla bükerek göğsünü yere yaklaştır.', 'Karnını sıkı tutarak it.'], hata: 'Kalçayı düşürmek ya da havaya kaldırmak.',
      kf: [
        Object.assign(bodyLine([47, 14], 24), { L: { n: { to: [47, 14], ft: 30 }, f: { to: [45, 14], ft: 30 } }, A: { n: { to: [124, G] }, f: { to: [122, G] } }, ms: 900, h: 150 }),
        Object.assign(bodyLine([47, 14], 9), { L: { n: { to: [47, 14], ft: 30 }, f: { to: [45, 14], ft: 30 } }, A: { n: { to: [124, G] }, f: { to: [122, G] } }, ms: 900, h: 150 })] },
    { id: 'dizustusinav', ad: 'Dizüstü şınav', kalip: 'itmeyatay', yer: ['ev', 'salon'], ekip: ['mat'], props: ['mat'], poz: 'yuzustu', kas: ['Göğüs', 'Arka kol'], sev: 1, etki: 'dusuk', stres: ['omuz'], met: 4.0, tip: 'tekrar',
      nasil: ['Dizlerin yerde, eller omuz altında; dizden başa düz bir çizgi.', 'Göğsünü kontrollü indir.', 'Avuçlarından iterek kalk.'], hata: 'Kalçayı geride bırakıp sadece başı indirmek.',
      kf: [
        { hip: add([70, 15], dir(33), 26), t: 33, L: { n: { a: [213, 165] }, f: { a: [213, 160] } }, A: { n: { to: [120, G] }, f: { to: [118, G] } }, ms: 900, h: 150 },
        { hip: add([70, 15], dir(14), 26), t: 14, L: { n: { a: [194, 165] }, f: { a: [194, 160] } }, A: { n: { to: [120, G] }, f: { to: [118, G] } }, ms: 900, h: 150 }] },
    { id: 'benchpress', ad: 'Bench press (halter)', kalip: 'itmeyatay', yer: ['salon'], props: ['sehpa', 'halterEl'], poz: 'sirtustu', kas: ['Göğüs', 'Arka kol', 'Omuz'], sev: 2, etki: 'dusuk', stres: ['omuz'], met: 5.5, tip: 'tekrar',
      nasil: ['Sehpaya uzan, gözlerin barın altında; ayaklar yerde.', 'Barı omuz genişliğinden biraz geniş kavra, göğüs altına kontrollü indir.', 'Göğsünü dik tutarak yukarı it. Ağırsa yanında biri dursun.'], hata: 'Barı göğüste sektirmek, kalçayı sehpadan kaldırmak.',
      kf: [
        { hip: [95, 40], t: 180, L: { n: { to: [120, G] }, f: { to: [117, G] } }, A: { n: { to: [63, 75] }, f: { to: [61, 75] } }, ms: 1000, h: 150 },
        { hip: [95, 40], t: 180, L: { n: { to: [120, G] }, f: { to: [117, G] } }, A: { n: { to: [67, 50] }, f: { to: [65, 50] } }, ms: 1000, h: 150 }] },
    { id: 'dambilbench', ad: 'Dambıl bench press', kalip: 'itmeyatay', yer: ['salon'], props: ['sehpa', 'dambil'], poz: 'sirtustu', kas: ['Göğüs', 'Arka kol'], sev: 1, etki: 'dusuk', stres: ['omuz'], met: 5.0, tip: 'tekrar',
      nasil: ['Sehpaya uzan, dambıllar göğüs hizasında.', 'Dambılları göğsünün üstünde birbirine yaklaştırarak it.', 'Dirsekler gövde hizasının biraz altına inene kadar kontrollü indir.'], hata: 'Dirsekleri tam yana açmak.',
      kf: [
        { hip: [95, 40], t: 180, L: { n: { to: [120, G] }, f: { to: [117, G] } }, A: { n: { to: [63, 75] }, f: { to: [61, 75] } }, ms: 1000, h: 150 },
        { hip: [95, 40], t: 180, L: { n: { to: [120, G] }, f: { to: [117, G] } }, A: { n: { to: [68, 52] }, f: { to: [66, 52] } }, ms: 1000, h: 150 }] },
    { id: 'dambilpress', ad: 'Omuz press (dambıl)', kalip: 'itmedikey', yer: ['ev', 'salon'], ekip: ['dambil'], props: ['dambil'], v: 'on', kas: ['Omuz', 'Arka kol'], sev: 1, etki: 'dusuk', stres: ['omuz'], met: 5.0, tip: 'tekrar',
      nasil: ['Dambılları omuz hizasında, avuçlar öne bakacak şekilde tut.', 'Karnını sık, dambılları başının üstüne it.', 'Kontrollü omuz hizasına indir.'], hata: 'Beli çukurlaştırıp gövdeyi geriye atmak.',
      kf: [
        { hip: [100, 64], t: 90, L: { n: { to: [110, G] }, f: { to: [90, G] } }, A: { n: { a: [-5, 88] }, f: { a: [185, 92] } }, ms: 1000, h: 150 },
        { hip: [100, 64], t: 90, L: { n: { to: [110, G] }, f: { to: [90, G] } }, A: { n: { a: [72, 88] }, f: { a: [108, 92] } }, ms: 1000, h: 150 }] },

    // --- Çekme ---
    { id: 'dambilrow', ad: 'Tek kol dambıl row', kalip: 'cekmeyatay', yer: ['ev', 'salon'], ekip: ['dambil', 'sandalye'], props: ['dambilN', 'sandalye'], kas: ['Sırt', 'Ön kol'], sev: 1, etki: 'dusuk', stres: ['bel'], met: 5.0, tip: 'tekrar',
      nasil: ['Bir elinle sehpaya ya da sağlam sandalyeye dayan, sırtın düz.', 'Dambılı dirseğini geriye çekerek kalçana doğru kaldır.', 'Kontrollü indir; set bitince taraf değiştir.'], hata: 'Gövdeyi döndürerek çekmek.',
      kf: [
        { hip: [80, 62], t: 14, L: { n: { to: [96, G] }, f: { to: [70, G] } }, A: { n: { to: [113, 38] }, f: { to: [130, 45] } }, ms: 900, h: 150 },
        { hip: [80, 62], t: 14, L: { n: { to: [96, G] }, f: { to: [70, G] } }, A: { n: { to: [99, 62] }, f: { to: [130, 45] } }, ms: 900, h: 300 }] },
    { id: 'seatedrow', ad: 'Kablo row (oturarak)', kalip: 'cekmeyatay', yer: ['salon'], props: ['kabloRow'], kas: ['Sırt', 'Ön kol'], sev: 1, etki: 'dusuk', met: 5.0, tip: 'tekrar',
      nasil: ['Oturup ayaklarını platforma koy, dizler hafif bükük.', 'Göğsün dik, tutamağı karnına doğru çek; kürek kemiklerini sık.', 'Kollar uzayana kadar kontrollü bırak, gövdeyle sallanma.'], hata: 'Gövdeyi ileri geri sallayarak çekmek.',
      kf: [
        { hip: [70, 33], t: 88, L: { n: { to: [116, 26] }, f: { to: [114, 26] } }, A: { n: { to: [104, 60] }, f: { to: [102, 60] } }, ms: 1000, h: 150 },
        { hip: [70, 33], t: 94, L: { n: { to: [116, 26] }, f: { to: [114, 26] } }, A: { n: { to: [82, 56] }, f: { to: [80, 56] } }, ms: 1000, h: 300 }] },
    { id: 'latpulldown', ad: 'Lat pulldown', kalip: 'cekmedikey', yer: ['salon'], props: ['pulldown'], v: 'on', kas: ['Sırt', 'Ön kol'], sev: 1, etki: 'dusuk', stres: ['omuz'], met: 5.0, tip: 'tekrar',
      nasil: ['Dizlerini pedin altına sabitle, barı geniş kavra.', 'Göğsünü hafif yukarı kaldırıp barı köprücük kemiğine çek.', 'Kollar uzayana kadar kontrollü bırak.'], hata: 'Barı ensenin arkasına çekmek.',
      kf: [
        { hip: [100, 40], t: 90, L: { n: { to: [118, G] }, f: { to: [82, G] } }, A: { n: { a: [68, 80] }, f: { a: [112, 100] } }, ms: 1000, h: 150 },
        { hip: [100, 40], t: 90, L: { n: { to: [118, G] }, f: { to: [82, G] } }, A: { n: { a: [-25, 88] }, f: { a: [205, 92] } }, ms: 1000, h: 300 }] },
    { id: 'superman', ad: 'Süperman', kalip: 'sirt', yer: ['ev', 'salon'], ekip: ['mat'], props: ['mat'], poz: 'yuzustu', kas: ['Sırt', 'Kalça'], sev: 1, etki: 'dusuk', stres: ['bel'], met: 3.5, tip: 'tekrar',
      nasil: ['Yüzüstü uzan, kolların başının önünde uzanmış.', 'Kollarını, göğsünü ve bacaklarını yerden hafifçe kaldır.', '2 saniye tut, yavaşça indir; boynun nötr kalsın.'], hata: 'Başı geriye atmak, aşırı yükseğe kalkmak.',
      kf: [
        { hip: [80, 17], t: 1, L: { n: { a: [181, 180], ft: 180 }, f: { a: [180, 180], ft: 180 } }, A: { n: { a: [2, 1] }, f: { a: [1, 0] } }, ms: 800, h: 200 },
        { hip: [80, 17], t: 11, L: { n: { a: [172, 172], ft: 172 }, f: { a: [173, 173], ft: 173 } }, A: { n: { a: [16, 14] }, f: { a: [15, 13] } }, ms: 800, h: 1200 }] },

    // --- Kol ---
    { id: 'sandalyedips', ad: 'Sandalyede triceps dips', kalip: 'triceps', yer: ['ev', 'salon'], ekip: ['sandalye'], props: ['sandalyeArka'], kas: ['Arka kol', 'Omuz'], sev: 1, etki: 'dusuk', stres: ['omuz'], met: 4.0, tip: 'tekrar',
      nasil: ['Sağlam bir sandalyenin kenarına ellerinle tutun, kalçan sandalyenin önünde.', 'Dirseklerini geriye bükerek kalçanı aşağı indir.', 'Avuçlarından iterek kollarını uzat.'], hata: 'Dirsekleri yana açmak, omuzları kulaklara kaldırmak.',
      kf: [
        { hip: [95, 50], t: 100, L: { n: { to: [131, G] }, f: { to: [129, G] } }, A: { n: { to: [88, 47] }, f: { to: [86, 47] } }, ms: 900, h: 150 },
        { hip: [96, 31], t: 97, L: { n: { to: [131, G] }, f: { to: [129, G] } }, A: { n: { to: [88, 47] }, f: { to: [86, 47] } }, ms: 900, h: 150 }] },
    { id: 'tricepspushdown', ad: 'Kablo triceps pushdown', kalip: 'triceps', yer: ['salon'], props: ['kabloUst'], kas: ['Arka kol'], sev: 1, etki: 'dusuk', met: 4.5, tip: 'tekrar',
      nasil: ['Makineye dön, ipi ya da barı göğüs hizasında tut.', 'Dirseklerini gövdene sabitle, ön kolu aşağı it.', 'Kontrollü göğüs hizasına bırak.'], hata: 'Dirseklerin öne-arkaya kayması.',
      kf: [
        Object.assign(stand(94), { t: 84, A: { n: { a: [-96, 40] }, f: { a: [-92, 42] } }, ms: 800, h: 150 }),
        Object.assign(stand(94), { t: 84, A: { n: { a: [-96, -82] }, f: { a: [-92, -80] } }, ms: 800, h: 300 })] },
    { id: 'dambilcurl', ad: 'Biceps curl (dambıl)', kalip: 'biceps', yer: ['ev', 'salon'], ekip: ['dambil'], props: ['dambil'], kas: ['Ön kol'], sev: 1, etki: 'dusuk', met: 4.0, tip: 'tekrar',
      nasil: ['Dambıllar yanlarda, avuçlar öne bakıyor.', 'Dirsekleri gövdeye sabitleyip dambılları omza doğru kıvır.', 'Kontrollü indir; gövdeyle sallanma.'], hata: 'Belden destek alarak sallamak.',
      kf: [
        Object.assign(stand(94), { A: { n: { a: [-92, -88] }, f: { a: [-88, -86] } }, ms: 800, h: 150 }),
        Object.assign(stand(94), { A: { n: { a: [-92, 75] }, f: { a: [-88, 78] } }, ms: 800, h: 250 })] },

    // --- Karın / core ---
    { id: 'plank', ad: 'Plank', kalip: 'core', yer: ['ev', 'salon'], ekip: ['mat'], props: ['mat'], poz: 'yuzustu', kas: ['Karın', 'Bel'], sev: 1, etki: 'dusuk', met: 3.8, tip: 'sure',
      nasil: ['Dirsekler omuz altında, ön kollar yerde.', 'Vücudun baştan topuğa düz; karnını ve kalçanı sık.', 'Nefes almayı unutmadan süreyi tamamla.'], hata: 'Kalçanın düşmesi ya da tepeye kalkması.',
      kf: [
        Object.assign(bodyLine([44, 14], 13.1), { L: { n: { to: [44, 14], ft: 30 }, f: { to: [42, 14], ft: 30 } }, A: { n: { a: [-90, 0] }, f: { a: [-90, 1] } }, ms: 1600 }),
        Object.assign(bodyLine([44, 14], 13.8), { L: { n: { to: [44, 14], ft: 30 }, f: { to: [42, 14], ft: 30 } }, A: { n: { a: [-92, 0] }, f: { a: [-92, 1] } }, ms: 1600 })] },
    { id: 'crunch', ad: 'Mekik (crunch)', kalip: 'core', yer: ['ev', 'salon'], ekip: ['mat'], props: ['mat'], poz: 'sirtustu', kas: ['Karın'], sev: 1, etki: 'dusuk', stres: ['bel'], met: 3.8, tip: 'tekrar',
      nasil: ['Sırtüstü uzan, dizler bükük, kolların yanlarda.', 'Karnını sıkarak omuz başlarını kaldır, ellerini dizlerine doğru uzat.', 'Kontrollü indir; boynunu çekme.'], hata: 'Elleri enseye koyup başı çekmek.',
      kf: [
        { hip: [95, 18], t: 179, L: { n: { to: [126, G + 2] }, f: { to: [124, G + 2] } }, A: { n: { a: [-3, -1] }, f: { a: [-2, 0] } }, ms: 700, h: 150 },
        { hip: [95, 18], t: 150, L: { n: { to: [126, G + 2] }, f: { to: [124, G + 2] } }, A: { n: { a: [2, 4] }, f: { a: [3, 5] } }, ms: 700, h: 400 }] },
    { id: 'deadbug', ad: 'Dead bug', kalip: 'core', yer: ['ev', 'salon'], ekip: ['mat'], props: ['mat'], poz: 'sirtustu', kas: ['Karın'], sev: 1, etki: 'dusuk', met: 3.5, tip: 'tekrar',
      nasil: ['Sırtüstü uzan; kollar tavana, dizler 90 derece havada.', 'Belini yere bastırarak bir kolu başının arkasına, karşı bacağı öne uzat.', 'Başlangıca dön, taraf değiştir.'], hata: 'Belin yerden kalkması.',
      kf: [
        { hip: [92, 17], t: 180, L: { n: { a: [90, 0] }, f: { a: [92, 2] } }, A: { n: { a: [88, 90] }, f: { a: [92, 90] } }, ms: 800, h: 150 },
        { hip: [92, 17], t: 180, L: { n: { a: [14, 6] }, f: { a: [92, 2] } }, A: { n: { a: [88, 90] }, f: { a: [168, 172] } }, ms: 800, h: 300 },
        { hip: [92, 17], t: 180, L: { n: { a: [90, 0] }, f: { a: [92, 2] } }, A: { n: { a: [88, 90] }, f: { a: [92, 90] } }, ms: 800, h: 150 },
        { hip: [92, 17], t: 180, L: { n: { a: [90, 0] }, f: { a: [16, 6] } }, A: { n: { a: [166, 170] }, f: { a: [92, 90] } }, ms: 800, h: 300 }] },
    { id: 'birddog', ad: 'Bird dog', kalip: 'core', yer: ['ev', 'salon'], ekip: ['mat'], props: ['mat'], kas: ['Karın', 'Bel', 'Kalça'], sev: 1, etki: 'dusuk', met: 3.0, tip: 'tekrar',
      nasil: ['Eller omuz altında, dizler kalça altında dört ayak dur.', 'Bir kolu öne, karşı bacağı geriye uzat; sırtın masa gibi düz.', '2 saniye tut, dön ve taraf değiştir.'], hata: 'Kalçayı yana çevirmek.',
      kf: [
        { hip: [80, 40], t: 13.5, L: { n: { a: [-90, 180], ft: 180 }, f: { a: [-90, 180], ft: 180 } }, A: { n: { a: [-90, -90] }, f: { a: [-90, -90] } }, ms: 800, h: 100 },
        { hip: [80, 40], t: 13.5, L: { n: { a: [-90, 180], ft: 180 }, f: { a: [178, 178], ft: 178 } }, A: { n: { a: [6, 6] }, f: { a: [-90, -90] } }, ms: 800, h: 800 }] },
    { id: 'mountain', ad: 'Mountain climber', kalip: 'kardiyo', yer: ['ev', 'salon'], poz: 'yuzustu', kas: ['Karın', 'Kardiyo', 'Omuz'], sev: 2, etki: 'yuksek', stres: ['omuz'], met: 8.0, tip: 'sure',
      nasil: ['Şınav pozisyonunda başla, eller omuz altında.', 'Dizlerini sırayla göğsüne doğru hızlıca çek.', 'Kalçanı omuz hizasında tut.'], hata: 'Kalçayı havaya kaldırmak.',
      kf: [
        Object.assign(bodyLine([47, 14], 24), { L: { n: { to: [47, 14], ft: 30 }, f: { to: [96, 24], ft: -30 } }, A: { n: { to: [124, G] }, f: { to: [122, G] } }, ms: 320 }),
        Object.assign(bodyLine([47, 14], 24), { L: { n: { to: [96, 24], ft: -30 }, f: { to: [45, 14], ft: 30 } }, A: { n: { to: [124, G] }, f: { to: [122, G] } }, ms: 320 })] },

    // --- Kardiyo ---
    { id: 'highknees', ad: 'Yüksek diz', kalip: 'kardiyo', yer: ['ev', 'salon'], kas: ['Kardiyo', 'Bacak'], sev: 1, etki: 'yuksek', stres: ['diz'], met: 8.0, tip: 'sure',
      nasil: ['Yerinde hafif koşar gibi başla.', 'Dizlerini sırayla kalça hizasına kadar kaldır.', 'Parmak uçlarına yumuşak bas, kolları hızla salla.'], hata: 'Geriye yaslanmak.',
      kf: [
        { hip: [96, 66], t: 92, L: { n: { a: [2, -100] }, f: { to: [95, G + 2], ft: -20 } }, A: { n: { a: [-140, -60] }, f: { a: [-40, 50] } }, ms: 280 },
        { hip: [96, 66], t: 92, L: { n: { to: [99, G + 2], ft: -20 }, f: { a: [2, -100] } }, A: { n: { a: [-40, 50] }, f: { a: [-140, -60] } }, ms: 280 }] },
    { id: 'burpee', ad: 'Burpee', kalip: 'kardiyo', yer: ['ev', 'salon'], kas: ['Tüm vücut', 'Kardiyo'], sev: 2, etki: 'yuksek', stres: ['diz', 'omuz'], met: 8.0, tip: 'sure',
      nasil: ['Çömel, ellerini yere koy.', 'Ayaklarını geriye atıp şınav pozisyonuna geç, sonra öne getir.', 'Kalkarken kollarını yukarı uzatıp hafifçe zıpla.'], hata: 'Plank pozisyonunda belin çökmesi.',
      kf: [
        Object.assign(stand(90), { L: { n: { to: [94, G] }, f: { to: [90, G] } }, ms: 420 }),
        { hip: [84, 38], t: 45, L: { n: { to: [96, G] }, f: { to: [93, G] } }, A: { n: { to: [112, G] }, f: { to: [110, G] } }, ms: 380 },
        Object.assign(bodyLine([35, 14], 24), { L: { n: { to: [35, 14], ft: 30 }, f: { to: [33, 14], ft: 30 } }, A: { n: { to: [112, G] }, f: { to: [110, G] } }, ms: 380 }),
        { hip: [84, 38], t: 45, L: { n: { to: [96, G] }, f: { to: [93, G] } }, A: { n: { to: [112, G] }, f: { to: [110, G] } }, ms: 380 },
        { hip: [90, 74], t: 90, L: { n: { to: [92, 24], ft: -30 }, f: { to: [89, 24], ft: -30 } }, A: { n: { a: [96, 94] }, f: { a: [88, 88] } }, ms: 420 }] },
    { id: 'yuruyus', ad: 'Tempolu yürüyüş', kalip: 'kardiyo', yer: ['ev'], kas: ['Kardiyo'], sev: 1, etki: 'dusuk', met: 4.3, tip: 'dk',
      nasil: ['Dışarıda ya da AVM koridorunda hızlı adımlarla yürü.', 'Konuşabileceğin ama şarkı söyleyemeyeceğin tempoyu yakala.', 'Kollarını dirsekten bükerek salla.'], hata: 'Çok yavaş, vitrin gezer gibi yürümek.',
      kf: [
        { hip: [96, 63], t: 88, L: { n: { to: [112, G], ft: 10 }, f: { to: [80, G + 2], ft: -25 } }, A: { n: { a: [-120, -60] }, f: { a: [-55, 10] } }, ms: 450 },
        { hip: [96, 64.5], t: 88, L: { n: { a: [-95, -100] }, f: { a: [-80, -95] } }, A: { n: { a: [-90, -80] }, f: { a: [-90, -80] } }, ms: 450 },
        { hip: [96, 63], t: 88, L: { n: { to: [80, G + 2], ft: -25 }, f: { to: [112, G], ft: 10 } }, A: { n: { a: [-55, 10] }, f: { a: [-120, -60] } }, ms: 450 },
        { hip: [96, 64.5], t: 88, L: { n: { a: [-80, -95] }, f: { a: [-95, -100] } }, A: { n: { a: [-90, -80] }, f: { a: [-90, -80] } }, ms: 450 }] },
    { id: 'kosubandi', ad: 'Koşu bandı', kalip: 'kardiyo', yer: ['salon'], props: ['kosubandi'], kas: ['Kardiyo'], sev: 1, etki: 'orta', stres: ['diz'], met: 6.0, tip: 'dk',
      nasil: ['Güvenlik klipsini tak, yavaş hızla başla.', 'Hızı tempolu yürüyüşe ya da hafif koşuya çıkar.', 'Tutamaklara asılmadan, dik duruşla koş.'], hata: 'Tutamaklara yaslanmak.',
      kf: [
        { hip: [96, 66], t: 84, L: { n: { a: [-50, -110], ft: 10 }, f: { a: [-125, -165], ft: -40 } }, A: { n: { a: [-130, -40] }, f: { a: [-50, 40] } }, ms: 300 },
        { hip: [96, 63], t: 84, L: { n: { to: [98, G + 9] }, f: { a: [-100, -175], ft: -60 } }, A: { n: { a: [-95, -10] }, f: { a: [-85, 0] } }, ms: 300 },
        { hip: [96, 66], t: 84, L: { n: { a: [-125, -165], ft: -40 }, f: { a: [-50, -110], ft: 10 } }, A: { n: { a: [-50, 40] }, f: { a: [-130, -40] } }, ms: 300 },
        { hip: [96, 63], t: 84, L: { n: { a: [-100, -175], ft: -60 }, f: { to: [98, G + 9] } }, A: { n: { a: [-85, 0] }, f: { a: [-95, -10] } }, ms: 300 }] },
    { id: 'bisiklet', ad: 'Kondisyon bisikleti', kalip: 'kardiyo', yer: ['salon'], props: ['bisiklet'], kas: ['Kardiyo', 'Bacak'], sev: 1, etki: 'dusuk', met: 6.8, tip: 'dk',
      nasil: ['Seleyi kalça hizasına ayarla; pedal en alttayken diz hafif bükük kalsın.', 'Orta dirençte, düzenli tempoda pedal çevir.', 'Sırtın dik, omuzlar gevşek.'], hata: 'Sele çok alçakken diz ağrısıyla devam etmek.',
      kf: [0, 1, 2, 3, 4, 5, 6, 7].map((i) => { const ph = -i * 45; const c = [104, 31]; return { hip: [80, 63], t: 72, L: { n: { to: add(c, dir(ph), 10), ft: -10 }, f: { to: add(c, dir(ph + 180), 10), ft: -10 } }, A: { n: { to: [121, 84] }, f: { to: [119, 84] } }, ms: 170 }; }) },

    // --- Esneme ---
    { id: 'hamstring', ad: 'Arka bacak esnetme', kalip: 'esneme', yer: ['ev', 'salon'], kas: ['Arka bacak'], sev: 1, etki: 'dusuk', met: 2.3, tip: 'sure',
      nasil: ['Ayaklar kalça genişliğinde, dizler hafif bükük.', 'Kalçadan öne eğilip ellerini kaval kemiklerine doğru uzat.', 'Zorlamadan, derin nefes alarak bekle.'], hata: 'Yaylanmak.',
      kf: [
        { hip: [86, 62], t: 14, L: { n: { to: [97, G] }, f: { to: [94, G] } }, A: { n: { a: [-84, -82] }, f: { a: [-86, -84] } }, ms: 1800 },
        { hip: [86, 62], t: 11, L: { n: { to: [97, G] }, f: { to: [94, G] } }, A: { n: { a: [-82, -80] }, f: { a: [-84, -82] } }, ms: 1800 }] },
    { id: 'quadstretch', ad: 'Ön bacak esnetme', kalip: 'esneme', yer: ['ev', 'salon'], kas: ['Ön bacak'], sev: 1, etki: 'dusuk', met: 2.3, tip: 'sure',
      nasil: ['Gerekirse bir elinle duvara tutun.', 'Bir ayağını tutup topuğunu kalçana yaklaştır; dizler yan yana.', '20–30 saniye bekle, bacak değiştir.'], hata: 'Dizi yana açmak.',
      kf: [
        Object.assign(stand(94), { L: { n: { a: [-110, 95], ft: 175 }, f: { to: [94, G] } }, A: { n: { to: add(add([94, 64], dir(-110), 26), dir(95), 25) }, f: { a: [-60, -20] } }, ms: 1800 }),
        Object.assign(stand(94), { hip: [94, 63.6], L: { n: { a: [-113, 93], ft: 173 }, f: { to: [94, G] } }, A: { n: { to: add(add([94, 63.6], dir(-113), 26), dir(93), 25) }, f: { a: [-62, -22] } }, ms: 1800 })] },
    { id: 'cocukpozu', ad: 'Çocuk pozu', kalip: 'esneme', yer: ['ev', 'salon'], ekip: ['mat'], props: ['mat'], kas: ['Sırt', 'Bel'], sev: 1, etki: 'dusuk', met: 2.3, tip: 'sure',
      nasil: ['Dizlerinin üstüne otur, kalçanı topuklarına bırak.', 'Gövdeni öne uzatıp alnını yere, kollarını öne uzat.', 'Sırtına doğru derin nefes al.'], hata: 'Dizlerde ağrı varken zorlamak.',
      kf: [
        { hip: [68, 31], t: -14, hd: -10, L: { n: { a: [-35, 180], ft: 180 }, f: { a: [-36, 180], ft: 180 } }, A: { n: { a: [-6, -1] }, f: { a: [-7, -2] } }, ms: 2000 },
        { hip: [68, 32.5], t: -12, hd: -10, L: { n: { a: [-37, 180], ft: 180 }, f: { a: [-38, 180], ft: 180 } }, A: { n: { a: [-5, -1] }, f: { a: [-6, -2] } }, ms: 2000 }] },
    { id: 'kalcaflexor', ad: 'Kalça ön esnetme (hamle)', kalip: 'esneme', yer: ['ev', 'salon'], ekip: ['mat'], props: ['mat'], kas: ['Kalça', 'Ön bacak'], sev: 1, etki: 'dusuk', stres: ['diz'], met: 2.3, tip: 'sure',
      nasil: ['Bir dizini yere koy, diğer ayağın önde.', 'Kalçanı hafifçe öne it, gövden dik.', 'Arka bacağın kalça önünde gerilme hisset; taraf değiştir.'], hata: 'Beli çukurlaştırmak.',
      kf: [
        { hip: [92, 38], t: 92, L: { n: { to: [118, G] }, f: { a: [-112, 178], ft: 178 } }, A: { n: { a: [88, 92] }, f: { a: [92, 88] } }, ms: 1800 },
        { hip: [95, 37], t: 94, L: { n: { to: [118, G] }, f: { a: [-118, 178], ft: 178 } }, A: { n: { a: [90, 94] }, f: { a: [94, 90] } }, ms: 1800 }] }
  ];
  const EXI = {}; EX.forEach((e) => { EXI[e.id] = e; e.ekip = e.ekip || []; e.stres = e.stres || []; e.v = e.v || 'yan'; e.props = e.props || []; });

  // ---------- çizim ----------
  const NS = 'http://www.w3.org/2000/svg';
  const sy = (y) => 150 - y;
  function el(tag, attrs, parent) { const e = document.createElementNS(NS, tag); for (const k in attrs) e.setAttribute(k, attrs[k]); if (parent) parent.appendChild(e); return e; }
  function staticProps(g, ex) {
    const P = ex.props;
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
    const pr = ex.props; let s = '';
    const c = (p, r, cls) => { s += '<circle cx="' + p[0].toFixed(1) + '" cy="' + sy(p[1]).toFixed(1) + '" r="' + r + '" class="' + cls + '"/>'; };
    const ln = (a, b, cls, w) => { s += '<line x1="' + a[0].toFixed(1) + '" y1="' + sy(a[1]).toFixed(1) + '" x2="' + b[0].toFixed(1) + '" y2="' + sy(b[1]).toFixed(1) + '" class="' + cls + '" stroke-width="' + w + '"/>'; };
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
    P.top.innerHTML = s;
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

  // ---------- program ----------
  const GUN = ['Paz', 'Pzt', 'Sal', 'Çar', 'Per', 'Cum', 'Cmt'];
  const DEF_GUN = { 2: [1, 4], 3: [1, 3, 5], 4: [1, 2, 4, 5], 5: [1, 2, 3, 5, 6], 6: [1, 2, 3, 4, 5, 6] };
  function defaults(p) {
    return { aktif: true, yer: 'ev', gunler: [1, 3, 5], sure: 30, seviye: 1, evEkipman: [], sakat: [], salonGunleri: [], degis: {}, yerGun: {}, kayit: [], son: {} };
  }
  function norm(sp) {
    const s = Object.assign(defaults(), sp || {});
    s.gunler = (s.gunler || []).filter((g) => g >= 0 && g <= 6).sort((a, b) => ((a + 6) % 7) - ((b + 6) % 7));
    if (s.gunler.length < 1) s.gunler = DEF_GUN[3].slice();
    if (s.gunler.length > 6) s.gunler = s.gunler.slice(0, 6);
    s.seviye = Math.max(1, Math.min(3, +s.seviye || 1)); s.sure = [20, 30, 45, 60].includes(+s.sure) ? +s.sure : 30;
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
    if (yer === 'ev') { const need = ex.ekip.filter((e) => ['dambil'].includes(e)); if (need.some((e) => !(sp.evEkipman || []).includes(e))) return false; }
    if (ex.sev > sp.seviye) return false;
    if (gv.yuksekYok && ex.etki === 'yuksek') return false;
    if (gv.sirtustuYok && ex.poz === 'sirtustu') return false;
    if (gv.yuzustuYok && ex.poz === 'yuzustu') return false;
    if ((sp.sakat || []).some((s) => ex.stres.includes(s))) return false;
    return true;
  }
  // salonda makine/serbest ağırlık, evde vücut ağırlığı öncelikli
  const ONCELIK = {
    salon: { diz: ['legpress', 'gobletsquat', 'barbellsquat', 'squat', 'wallsit'], kalca: ['rdl', 'deadlift', 'glutebridge'], tekbacak: ['lunge', 'stepup'], itmeyatay: ['dambilbench', 'benchpress', 'pushup', 'dizustusinav'],
      itmedikey: ['dambilpress'], cekmeyatay: ['seatedrow', 'dambilrow'], cekmedikey: ['latpulldown'], triceps: ['tricepspushdown', 'sandalyedips'], biceps: ['dambilcurl'], core: ['plank', 'deadbug', 'birddog', 'crunch'], sirt: ['superman', 'birddog'],
      kardiyo: ['bisiklet', 'kosubandi', 'mountain', 'highknees', 'stepjack'], isinma: ['yerindeyuruyus', 'kolcevirme', 'stepjack', 'kalcamentese'], esneme: ['hamstring', 'quadstretch', 'cocukpozu', 'kalcaflexor'] },
    ev: { diz: ['gobletsquat', 'squat', 'wallsit'], kalca: ['rdl', 'glutebridge'], tekbacak: ['lunge', 'stepup'], itmeyatay: ['pushup', 'dizustusinav'], itmedikey: ['dambilpress'], cekmeyatay: ['dambilrow'], cekmedikey: [],
      triceps: ['sandalyedips'], biceps: ['dambilcurl'], core: ['plank', 'deadbug', 'birddog', 'crunch'], sirt: ['superman', 'birddog'], kardiyo: ['highknees', 'mountain', 'jumpingjack', 'burpee', 'stepjack', 'yerindeyuruyus', 'yuruyus'], isinma: ['yerindeyuruyus', 'kolcevirme', 'stepjack', 'kalcamentese'], esneme: ['hamstring', 'quadstretch', 'cocukpozu', 'kalcaflexor'] }
  };
  const SABLON = {
    tam: { ad: 'Tüm vücut', kalip: ['diz', 'itmeyatay', 'kalca', 'cekmeyatay|cekmedikey|sirt', 'core', 'tekbacak', 'itmedikey', 'core'] },
    ust: { ad: 'Üst vücut', kalip: ['itmeyatay', 'cekmedikey|cekmeyatay|sirt', 'itmedikey', 'cekmeyatay|sirt', 'triceps', 'biceps', 'core'] },
    alt: { ad: 'Alt vücut ve karın', kalip: ['diz', 'kalca', 'tekbacak', 'diz', 'core', 'core'] },
    it: { ad: 'İtiş günü', kalip: ['itmeyatay', 'itmedikey', 'itmeyatay', 'triceps', 'core'] },
    cek: { ad: 'Çekiş günü', kalip: ['cekmedikey|cekmeyatay', 'cekmeyatay|sirt', 'kalca', 'biceps', 'core'] },
    bacak: { ad: 'Bacak günü', kalip: ['diz', 'kalca', 'tekbacak', 'diz', 'core'] },
    kardiyo: { ad: 'Kardiyo ve karın', kalip: ['kardiyo', 'core', 'core', 'core'] }
  };
  function haftaSablon(n, sev) {
    if (n <= 1) return ['tam']; if (n === 2) return ['tam', 'tam']; if (n === 3) return ['tam', 'tam', 'tam'];
    if (n === 4) return ['ust', 'alt', 'ust', 'alt']; if (n === 5) return ['ust', 'alt', 'kardiyo', 'ust', 'alt'];
    return sev >= 2 ? ['it', 'cek', 'bacak', 'it', 'cek', 'bacak'] : ['ust', 'alt', 'kardiyo', 'ust', 'alt', 'kardiyo'];
  }
  function doz(ex, hedef, sev, ana) {
    if (ex.tip === 'dk') return { set: 1, dk: ana ? 15 : 8, din: 0 };
    if (ex.tip === 'sure') {
      const sn = ex.kalip === 'esneme' ? 30 : ex.kalip === 'isinma' ? 40 : ex.kalip === 'kardiyo' ? 30 : [20, 30, 45][sev - 1];
      return { set: ex.kalip === 'esneme' || ex.kalip === 'isinma' ? 1 : sev === 1 ? 2 : 3, sn, din: ex.kalip === 'kardiyo' ? 30 : 45 };
    }
    if (ex.kalip === 'isinma') return { set: 1, tekrar: 10, din: 0 };
    const H = { ver: { set: 3, tekrar: '12-15', din: 45 }, koru: { set: 3, tekrar: '10-12', din: 60 }, al: { set: 4, tekrar: '8-12', din: 90 } }[hedef] || { set: 3, tekrar: '10-12', din: 60 };
    const set = Math.max(2, H.set - (sev === 1 ? 1 : 0));
    const core = ex.kalip === 'core' || ex.kalip === 'sirt';
    return { set: core ? Math.min(3, set) : set, tekrar: core ? '10-12' : H.tekrar, din: core ? 40 : H.din };
  }
  function itemSaniye(it) {
    if (it.dk) return it.dk * 60;
    const tek = it.sn ? it.sn : (String(it.tekrar).split('-').map(Number).reduce((a, b) => a + b, 0) / (String(it.tekrar).includes('-') ? 2 : 1)) * 3.2;
    return it.set * (tek + 15) + (it.set - 1) * (it.din || 0) + 20;
  }
  function yerOf(sp, tarih, wd) {
    if (sp.yerGun && sp.yerGun[tarih]) return sp.yerGun[tarih];
    if (sp.yer === 'karma') return (sp.salonGunleri || []).includes(wd) ? 'salon' : 'ev';
    return sp.yer;
  }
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
    const kullanildi = new Set();
    const sec = (kalipStr, slotKey) => {
      const deg = sp.degis && sp.degis[tarih] && sp.degis[tarih][slotKey];
      if (deg && EXI[deg] && uygun(EXI[deg], yer, sp, gv)) return deg;
      for (const k of kalipStr.split('|')) {
        const order = (ONCELIK[yer][k] || []).filter((id) => EXI[id] && uygun(EXI[id], yer, sp, gv) && !kullanildi.has(id));
        if (!order.length) continue;
        // ilk ikisinden birini çeşitleme için seç (sıra, hafta ve A/B'ye göre)
        const pick = order[Math.min(order.length - 1, (sira + Math.floor(rnd() * 2)) % Math.min(2, order.length))];
        return pick;
      }
      return null;
    };
    const items = (kaliplar, prefix, ana) => {
      const out = [];
      kaliplar.forEach((k, i) => { const id = sec(k, prefix + i); if (!id) return; kullanildi.add(id); out.push(Object.assign({ ex: id, slot: prefix + i }, doz(EXI[id], hedef, sp.seviye, ana))); });
      return out;
    };
    const isinma = items(['isinma', 'isinma', 'isinma'], 'i', false).map((x) => Object.assign(x, { set: 1, sn: 40, tekrar: null, din: 0 }));
    const esneme = items(['esneme', 'esneme', 'esneme'], 'e', false).map((x) => Object.assign(x, { set: 1, sn: 30, tekrar: null, din: 0 }));
    let ana = items(SABLON[tip].kalip, 'a', true);
    const ekNot = [];
    // kısıtlar yüzünden az hareket kaldıysa: önce tüm vücut kalıplarından tamamla, sonra düşük etkili kardiyo ekle
    if (ana.length < 3) { ana = ana.concat(items(SABLON.tam.kalip, 'x', true)).slice(0, 5); }
    if (ana.length < 2) {
      const kid = yer === 'salon' ? 'bisiklet' : 'yuruyus';
      if (uygun(EXI[kid], yer, sp, gv) && !kullanildi.has(kid)) { kullanildi.add(kid); ana.push({ ex: kid, slot: 'k0', set: 1, dk: Math.max(10, sp.sure - 15), din: 0 }); }
      ekNot.push('Seçtiğin ağrılar ve kısıtlarla bu güne az hareket kaldı; yerine düşük etkili kardiyo eklendi. Bir fizyoterapistle sana özel hareketler belirlemek iyi olur.');
    }
    // bitiriş: kilo vermede kısa kardiyo
    let bitir = [];
    if (tip !== 'kardiyo' && hedef !== 'al') {
      const kid = sec('kardiyo', 'b0');
      if (kid && EXI[kid].tip === 'sure') bitir = [{ ex: kid, slot: 'b0', set: hedef === 'ver' ? 4 : 3, sn: 30, din: 30 }];
      else if (kid) bitir = [{ ex: kid, slot: 'b0', set: 1, dk: hedef === 'ver' ? 10 : 6, din: 0 }];
    }
    if (tip === 'kardiyo') ana = ana.map((x) => (EXI[x.ex].kalip === 'kardiyo' ? Object.assign(x, EXI[x.ex].tip === 'dk' ? { set: 1, dk: Math.max(10, sp.sure - 15) } : { set: Math.max(6, Math.round((sp.sure - 15) * 60 / 60)), sn: 30, din: 30 }) : x));
    // süreye sığdır
    const butceSn = sp.sure * 60;
    const top = () => [...isinma, ...ana, ...bitir, ...esneme].reduce((t, x) => t + itemSaniye(x), 0);
    while (top() > butceSn && ana.length > 3) ana.pop();
    if (top() > butceSn && bitir.length) bitir = [];
    while (top() > butceSn && ana.some((x) => x.set > 2)) { const x = ana.find((y) => y.set > 2); x.set--; }
    const bolum = [{ ad: 'Isınma', items: isinma }, { ad: 'Ana bölüm', items: ana }];
    if (bitir.length) bolum.push({ ad: 'Bitiriş', items: bitir });
    bolum.push({ ad: 'Esneme', items: esneme });
    const sn = top(); const kg = (profil && profil.kilo) || 70;
    const kcal = bolum.reduce((t, b) => t + b.items.reduce((u, x) => u + EXI[x.ex].met * kg * (itemSaniye(x) / 3600) * (x.dk ? 1 : 0.75), 0), 0);
    return { tarih, gun: wd, tip, ad: SABLON[tip].ad + (sp.gunler.length > 1 && tipler.filter((x) => x === tip).length > 1 ? ' ' + 'ABC'[sira] : ''), yer, bolum, dk: Math.round(sn / 60), kcal: Math.round(kcal), notlar: gv.notlar.concat(ekNot) };
  }
  function alternatives(spIn, profil, tarih, slot) {
    const S = session(spIn, profil, tarih); if (!S) return [];
    const it = S.bolum.flatMap((b) => b.items).find((x) => x.slot === slot); if (!it) return [];
    const k = EXI[it.ex].kalip; const sp = norm(spIn); const gv = guvenlik(profil);
    const liste = (ONCELIK[S.yer][k] || []).concat(EX.filter((e) => e.kalip === k).map((e) => e.id));
    return [...new Set(liste)].filter((id) => id !== it.ex && EXI[id] && uygun(EXI[id], S.yer, sp, gv)).filter((id) => EXI[id].kalip === k || (ONCELIK[S.yer][k] || []).includes(id));
  }
  function hafta(spIn, profil, pazartesi) {
    const out = []; const d0 = new Date(pazartesi + 'T12:00:00');
    for (let i = 0; i < 7; i++) { const d = new Date(d0); d.setDate(d.getDate() + i); const iso = d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); out.push({ tarih: iso, gun: d.getDay(), s: session(spIn, profil, iso) }); }
    return out;
  }
  function dozMetni(it) {
    if (it.dk) return it.dk + ' dk';
    if (it.sn) return (it.set > 1 ? it.set + ' × ' : '') + it.sn + ' sn';
    return it.set + ' × ' + it.tekrar + ' tekrar';
  }

  root.FSEX = { EX, EXI, GUN, DEF_GUN, defaults, norm, session, hafta, alternatives, guvenlik, dozMetni, itemSaniye, mount, mountAll, toggle, render, poseAt, solve, _uygun: uygun };
})(typeof self !== 'undefined' ? self : this);
