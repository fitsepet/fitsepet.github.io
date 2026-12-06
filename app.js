/* FitSepet arayüzü — sürüm 1.0 (Kasım 2026) */
{
'use strict';
const FS = window.FS, D = FS.D;
const KEY = 'fitsepet.v1';
const SURUM = '1.8.1';
const SURUM_TARIH = '7 Aralık 2026';
let installEvt = null;
const standalone = () => { try { return matchMedia('(display-mode: standalone)').matches || navigator.standalone === true; } catch (e) { return false; } };
let S = null;           // durum
let ver = 0;            // rapor önbellek sürümü
let tab = 'bugun';
let menuDay = 0;
let OB = null;          // onboarding taslağı
let pendingReceipt = null;
let havuzBekleyen = null; // onay beklenen fiş satırları
const cache = {};

// ---------- yardımcılar ----------
const $ = (s, el) => (el || document).querySelector(s);
const esc = (x) => String(x == null ? '' : x).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const iso = (d) => { const z = new Date(d); return z.getFullYear() + '-' + String(z.getMonth() + 1).padStart(2, '0') + '-' + String(z.getDate()).padStart(2, '0'); };
const parseISO = (s) => { const [y, m, d] = String(s).slice(0, 10).split('-').map(Number); return new Date(y, m - 1, d); };
const todayISO = () => iso(new Date());
const daysBetween = (a, b) => Math.round((parseISO(b) - parseISO(a)) / 864e5);
const n0 = (x) => Math.round(x).toLocaleString('tr-TR');
const n1 = (x) => (Math.round(x * 10) / 10).toLocaleString('tr-TR');
const tl = FS.tl, tl0 = FS.tl0;
const ING = FS.ING, REC = FS.REC, MK = FS.MK;
function todayIdx() { return S && S.baslangic ? daysBetween(S.baslangic, todayISO()) : -1; }
function save() { ver++; try { localStorage.setItem(KEY, JSON.stringify(S)); } catch (e) { /* depolama yoksa bellekte devam */ } if (!save._p && navigator.storage && navigator.storage.persist) { save._p = true; navigator.storage.persist().catch(() => {}); } }
function load() { try { const t = localStorage.getItem(KEY); return t ? JSON.parse(t) : null; } catch (e) { return null; } }
function toast(msg) { const t = $('#toast'); t.textContent = msg; t.classList.add('on'); clearTimeout(toast._t); toast._t = setTimeout(() => t.classList.remove('on'), 2600); }
function weekStart(d) { const x = new Date(d); const k = (x.getDay() + 6) % 7; x.setDate(x.getDate() - k); x.setHours(0, 0, 0, 0); return x; }
function shortDate(s) { const d = parseISO(s); return d.getDate() + ' ' + FS.MONTHS[d.getMonth()].slice(0, 3); }

const IC = {
  lock: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><rect x="5" y="11" width="14" height="9" rx="2"/><path d="M8 11V8a4 4 0 0 1 8 0v3"/></svg>',
  swap: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M4 8h13l-3-3M20 16H7l3 3"/></svg>',
  check: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"><path d="m5 12.5 4.5 4.5L19 7.5"/></svg>',
  x: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"><path d="M6 6l12 12M18 6 6 18"/></svg>',
  cam: '<svg viewBox="0 0 24 24" width="28" height="28" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round"><path d="M4 8h3l2-3h6l2 3h3v11H4z"/><circle cx="12" cy="13" r="3.5"/></svg>',
  back: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M15 5l-7 7 7 7"/></svg>'
};

// ---------- tabak çizimi ----------
function plateParts(ing) {
  const m = {};
  for (const x of ing) { const g = ING[x.id]; if (!g || g.r === 'baharat' || g.r === 'yag' || x.g < 6) continue; m[g.renk] = (m[g.renk] || 0) + x.g; }
  return Object.entries(m).map(([c, w]) => ({ c, w: Math.sqrt(w) })).sort((a, b) => b.w - a.w).slice(0, 6);
}
function plateSVG(parts, o) {
  o = o || {}; const R = FS.rng(o.seed || 7);
  const cx = 100, cy = 100, Rm = 64;
  const tot = parts.reduce((s, p) => s + p.w, 0) || 1;
  let angs = parts.map((p) => Math.max(p.w / tot * Math.PI * 2, 0.42)); const sm = angs.reduce((a, b) => a + b, 0) || 1; angs = angs.map((a) => a / sm * Math.PI * 2);
  let a = -Math.PI / 2 + R() * 0.8; let food = '';
  parts.forEach((p, i) => {
    const a0 = a, a1 = a + angs[i]; a = a1; const mid = (a0 + a1) / 2;
    const ox = cx + Math.cos(mid) * 3, oy = cy + Math.sin(mid) * 3;
    const st = Math.max(3, Math.ceil((a1 - a0) / 0.3)); const pts = [];
    for (let k = 0; k <= st; k++) { const t = a0 + (a1 - a0) * k / st; const rr = Rm * (0.84 + 0.16 * R()); pts.push([ox + Math.cos(t) * rr, oy + Math.sin(t) * rr]); }
    let d = 'M' + ox.toFixed(1) + ' ' + oy.toFixed(1) + ' L' + pts[0][0].toFixed(1) + ' ' + pts[0][1].toFixed(1);
    for (let k = 1; k < pts.length; k++) { const pr = pts[k - 1], cu = pts[k]; d += ' Q' + pr[0].toFixed(1) + ' ' + pr[1].toFixed(1) + ' ' + ((pr[0] + cu[0]) / 2).toFixed(1) + ' ' + ((pr[1] + cu[1]) / 2).toFixed(1); }
    d += ' L' + pts[pts.length - 1][0].toFixed(1) + ' ' + pts[pts.length - 1][1].toFixed(1) + 'Z';
    food += '<path d="' + d + '" fill="' + p.c + '" stroke="' + p.c + '" stroke-width="3" stroke-linejoin="round"/>';
    const dots = Math.min(5, 1 + Math.floor((a1 - a0) * 3));
    for (let k = 0; k < dots; k++) { const t = a0 + (a1 - a0) * (0.2 + 0.6 * R()); const rr = Rm * (0.3 + 0.5 * R()); food += '<circle cx="' + (ox + Math.cos(t) * rr).toFixed(1) + '" cy="' + (oy + Math.sin(t) * rr).toFixed(1) + '" r="' + (2 + R() * 3).toFixed(1) + '" fill="#fff" opacity=".3"/>'; }
  });
  if (!parts.length) food = '<circle cx="100" cy="100" r="30" fill="var(--surf2)"/>';
  let ring = '';
  if (o.ring != null) {
    const C = 2 * Math.PI * 95; const v = Math.max(0, Math.min(1, o.ring));
    ring = '<circle cx="100" cy="100" r="95" fill="none" stroke="var(--surf2)" stroke-width="7"/>' + (v < 0.01 ? '' : '<circle cx="100" cy="100" r="95" fill="none" stroke="var(--green)" stroke-width="7" stroke-linecap="round" stroke-dasharray="' + (C * v).toFixed(1) + ' ' + C.toFixed(1) + '" transform="rotate(-90 100 100)"/>');
  }
  const rimR = o.ring != null ? 86 : 92;
  return '<svg viewBox="0 0 200 200" aria-hidden="true"' + (o.cls ? ' class="' + o.cls + '"' : '') + '>' + ring +
    '<g' + (o.spin ? ' class="spin"' : '') + '><ellipse cx="104" cy="106" rx="' + rimR + '" ry="' + rimR + '" fill="rgba(0,0,0,.08)"/>' +
    '<circle cx="100" cy="100" r="' + rimR + '" fill="var(--plate)" stroke="var(--line)" stroke-width="1.5"/>' +
    '<path d="M' + (100 - rimR * 0.78) + ' ' + (100 - rimR * 0.52) + ' A' + rimR * 0.94 + ' ' + rimR * 0.94 + ' 0 0 1 ' + (100 + rimR * 0.2) + ' ' + (100 - rimR * 0.92) + '" fill="none" stroke="#fff" stroke-opacity=".7" stroke-width="3" stroke-linecap="round"/>' +
    '<circle cx="100" cy="100" r="' + (rimR - 16) + '" fill="var(--well)"/>' +
    '<g transform="translate(100 100) scale(' + ((rimR - 18) / 70).toFixed(3) + ') translate(-100 -100)">' + food + '</g></g></svg>';
}
const platedMeal = (m, cls) => plateSVG(plateParts(m.ing), { seed: FS.hash(m.id) * 1e5 + 3 | 0, cls });

// ---------- rapor önbelleği ----------
function fullRep() { if (cache.f && cache.f.v === ver) return cache.f.r; const r = FS.report(S, S.plan); cache.f = { v: ver, r }; return r; }
function restRep() {
  if (cache.r && cache.r.v === ver) return cache.r.r;
  const ti = todayIdx(); const skip = new Set(); const slots = fullRep().slots;
  for (let d = 0; d < 7; d++) for (const s of slots) if (d < ti || (S.tamam && S.tamam[d + s]) || disariSlot(dayISO(d), s)) skip.add(d + s);
  const remain = Math.max(0, 7 - Math.max(0, ti)) / 7;
  const r = FS.report(S, S.plan, { skip, remainFrac: remain }); cache.r = { v: ver, r }; return r;
}

// ---------- örnek profil ----------
function staples(date) {
  const k = {}; const add = (id, g, days) => { const e = new Date(parseISO(date)); e.setDate(e.getDate() + (days != null ? days : ING[id].tazelik)); k[id] = { g, skt: iso(e) }; };
  [['tuz', 600], ['karabiber', 35], ['pulbiber', 70], ['kimyon', 30], ['nane', 40], ['kekik', 35], ['tarcin', 30], ['salca', 500], ['aycicek', 700], ['zeytinyagi', 300], ['seker', 1200], ['cay', 350], ['un', 700], ['pirinc', 600], ['bulgur', 400]].forEach(([id, g]) => add(id, g));
  return { k, add };
}
function demoState() {
  const t = todayISO();
  const p = { ad: 'Deniz', cinsiyet: 'e', yas: 29, boy: 178, kilo: 88, aktivite: 1.55, hedef: 'ver', mod: 'dengeli', hedefKilo: 80 };
  const st = staples(t); st.add('ispanak', 300, 1); st.add('yogurt', 600); st.add('yumurta', 330); st.add('sogan', 800); st.add('patates', 900); st.add('limon', 200);
  const s = { v: 1, ornek: true, onboarded: true, profil: p, hane: [p], butce: 1500, butceTipi: 'kasa', marketler: ['bim', 'a101', 'sok', 'migros'], strateji: 'iki',
    tercih: { ogunler: {}, ogleTip: 'sicak', araTip: 'farketmez', ekipman: { firin: true, airfryer: false, blender: true, duduklu: true }, stil: {}, istemem: [], diyet: 'hepsi', balikYok: false, kirmiziYok: false, alerji: [], sevmem: [], cay: 4, seker: 1, su: 'musluk', pisirmeYagi: 'aycicek', maxDakika: 0 },
    kiler: st.k, baslangic: t, tamam: {}, su: {}, liste: {}, fiyatlar: {}, fiyatKaynak: [], fisler: [], disari: [], kilo: [], diyetisyen: null };
  s.su[t] = 3;
  // geçmiş 5 haftanın örnek fişleri
  const big = [
    ['bim', [['yumurta', 1, 1], ['sut', 0, 3], ['yogurt', 1, 1], ['domates', 1200], ['salatalik', 1000], ['tavukgogus', 1, 1], ['kmercimek', 0, 1], ['tamekmek', 0, 2], ['beyazpeynir', 0, 1], ['elma', 1500], ['muz', 900], ['NF:Bulaşık deterjanı 1,5 L', 64.5]]],
    ['a101', [['tavukbut', 1, 1], ['patates', 2000], ['sogan', 1500], ['bulgur', 0, 1], ['nohut', 0, 1], ['ispanak', 1000], ['lor', 0, 1], ['mandalina', 1500], ['ekmek', 0, 3], ['yumurta', 1, 1], ['sut', 0, 2], ['yogurt', 0, 1]]],
    ['bim', [['kiyma', 0, 1], ['lahana', 1400], ['havuc', 1000], ['pirasa', 1200], ['yumurta', 1, 1], ['sut', 0, 2], ['makarna', 0, 2], ['portakal', 2000], ['yogurt', 1, 1], ['tamekmek', 0, 2], ['kasar', 1, 1], ['zeytinyagi', 1, 1], ['NF:Kağıt havlu 3’lü', 92.5]]],
    ['migros', [['suzme', 0, 2], ['tavukgogus', 0, 1], ['brokoli', 600], ['mantar', 0, 1], ['yulaf', 0, 1], ['kefir', 0, 1], ['marul', 0, 1], ['tamekmek', 0, 1], ['domates', 800], ['elma', 1000], ['yumurta', 0, 1]]],
    ['bim', [['yumurta', 1, 1], ['yogurt', 1, 1], ['kfasulye', 0, 1], ['ymercimek', 0, 1], ['domates', 900], ['salatalik', 800], ['karnabahar', 1300], ['elma', 1200], ['sut', 0, 2], ['tavukbut', 0, 1]]]
  ];
  const small = [
    ['sok', [['ekmek', 0, 4], ['domates', 700], ['muz', 600], ['sut', 0, 2], ['maydanoz', 0, 1]]],
    ['a101', [['tamekmek', 0, 1], ['salatalik', 700], ['mandalina', 1200], ['lor', 0, 1], ['kefir', 0, 1]]],
    ['sok', [['ekmek', 0, 3], ['ispanak', 600], ['portakal', 1200], ['yogurt', 0, 1], ['limon', 400]]]
  ];
  const now = parseISO(t);
  const plan = [[-27, big[0]], [-24, small[0]], [-20, big[1]], [-17, small[1]], [-13, big[2]], [-10, small[2]], [-6, big[3]], [-3, big[4]]];
  plan.forEach(([off, bk], i) => {
    const [m, items] = bk; const dt = new Date(now); dt.setDate(dt.getDate() + off);
    if (dt > now) return;
    const infl = 1 - 0.0045 * (-off / 7);
    const lines = []; let toplam = 0;
    for (const it of items) {
      if (String(it[0]).startsWith('NF:')) { lines.push({ ad: it[0].slice(3), ingId: null, g: 0, tutar: it[1] }); toplam += it[1]; continue; }
      const pp = FS.packPrices(it[0], m); if (!pp) continue;
      let g, tutar;
      if (pp.loose) { g = it[1]; tutar = g / 1000 * pp.perKg * infl; }
      else { const pk = pp.packs[Math.min(it[1], pp.packs.length - 1)]; g = pk.g * it[2]; tutar = pk.price * it[2] * infl; }
      tutar = Math.round(tutar * 100) / 100; toplam += tutar;
      lines.push({ ad: ING[it[0]].ad, ingId: it[0], g, tutar });
    }
    s.fisler.push({ id: 'o' + i, market: m, tarih: iso(dt), toplam: Math.round(toplam * 100) / 100, kalemler: lines, ornek: true });
  });
  [[-35, 89.6], [-28, 89.2], [-21, 88.9], [-14, 88.6], [-7, 88.3], [0, 88.0]].forEach(([off, kg]) => { const dt = new Date(now); dt.setDate(dt.getDate() + off); s.kilo.push({ t: iso(dt), kg, ornek: true }); });
  s.spor = FSEX.norm({ aktif: true, yer: 'karma', gunler: [1, 3, 5], salonGunleri: [1, 5], sure: 45, seviye: 2, evEkipman: ['dambil'], sakat: [], hedefBolge: ['gobek', 'kalca'] });
  return s;
}

// ---------- plan üretimi ----------
// izinli kullanım istatistiği ve hata raporu (izleme.js yüklenemezse sessizce atlanır)
function olay(ad, o) { try { if (window.FSIZ) FSIZ.olay(ad, o); } catch (e) { /* */ } }
function genPlan(done, opts) {
  // Ortak havuz açıksa menüden önce güncel fiyatları al (en fazla 2,5 sn bekle); menü gerçek fiyatlarla kurulsun
  const sonra = () => { olay('menu_olustu', { yeniden: !!(S && S.plan) }); if (done) done(); setTimeout(havuzSync, 400); };
  if (!(opts && opts.sessiz)) loaderShow(); syncEk();
  const isler = [resmiYukle(true)];
  if (window.FSHAVUZ && FSHAVUZ.acik() && S) { FSHAVUZ.durum(S); isler.push(FSHAVUZ.cek(S).catch(() => false)); }
  Promise.race([Promise.all(isler), new Promise((r) => setTimeout(r, 2500))]).then(() => genPlanRun(sonra, opts));
}
function loaderShow() {
  const L = $('#loader');
  L.innerHTML = plateSVG([{ c: '#e3402b', w: 3 }, { c: '#5f9e43', w: 2.4 }, { c: '#f4c03f', w: 2 }, { c: '#dd7736', w: 1.8 }, { c: '#efc39d', w: 2.2 }, { c: '#c69853', w: 1.6 }], { seed: 9, spin: true }) +
    '<div><h2>Menün hazırlanıyor</h2><p class="mute small" id="ldTxt" style="margin-top:6px">Kalori, protein, bütçe ve paket boyları birlikte hesaplanıyor…</p></div><div class="meter"><i id="ldBar" style="width:2%"></i></div>';
  L.hidden = false;
}
function genPlanRun(done, opts) {
  if (!(opts && opts.sessiz) && ($('#loader').hidden || !$('#ldBar'))) loaderShow();
  const L = $('#loader');
  let base = opts && opts.keepLocks && S.plan ? S.plan : null; let geciciKilit = null;
  if (base && opts.gecmisiKoru) {
    const ti = Math.max(0, todayIdx()); base = JSON.parse(JSON.stringify(S.plan)); base.locks = base.locks || {}; geciciKilit = [];
    for (let d = 0; d < 7; d++) for (const s of Object.keys(base.days[d])) if ((d < ti || S.tamam[d + s]) && !base.locks[d + s]) { base.locks[d + s] = true; geciciKilit.push(d + s); }
  }
  const it = FS.optimizeIter(S, { seed: (Date.now() & 0xffff) + 1, base, iter: 9000 });
  let last = null; const t0 = performance.now();
  const step = () => {
    const end = performance.now() + 28;
    while (performance.now() < end) { const r = it.next(); if (r.done) break; last = r.value; if (last.done) break; }
    const pg = last ? last.progress : 0;
    const bar = $('#ldBar'); if (bar) bar.style.width = Math.max(2, pg * 100) + '%';
    const tx = $('#ldTxt'); if (tx) tx.textContent = n0(pg * 9000) + ' olası menü denendi';
    if (last && last.done) {
      const keep = performance.now() - t0 < 700 ? 700 - (performance.now() - t0) : 0;
      setTimeout(() => { S.plan = last.plan; if (geciciKilit && S.plan.locks) geciciKilit.forEach((k) => { delete S.plan.locks[k]; }); S.plan.created = new Date().toISOString(); save(); L.hidden = true; done && done(); }, keep);
    } else setTimeout(step, 0);
  };
  setTimeout(step, 30);
}

// ---------- görünümler ----------
function render() {
  document.querySelectorAll('.tabs button').forEach((b) => b.setAttribute('aria-current', b.dataset.tab === tab ? 'page' : 'false'));
  const v = $('#view');
  if (!S || !S.plan) { v.innerHTML = ''; return; }
  v.innerHTML = ({ bugun: vBugun, menu: vMenu, spor: vSpor, liste: vListe, kiler: vKiler, butce: vButce })[tab]();
  afterRender();
}
function go(t) { if (t !== tab) olay('ekran', { ad: t }); tab = t; try { if (location.hash !== '#' + t) history.replaceState(null, '', '#' + t); } catch (e) { /* çerçeve izin vermezse */ } render(); $('#view').scrollTop = 0; }

function headerHTML(title, sub) {
  const ini = (S.profil.ad || 'S').trim().charAt(0).toLocaleUpperCase('tr-TR');
  return '<div class="top"><div><h1>' + esc(title) + '</h1>' + (sub ? '<div class="sub">' + sub + '</div>' : '') + '</div><button class="avatar" data-act="settings" aria-label="Profil ve ayarlar">' + esc(ini) + '</button></div>';
}
function sampleNote() { return S.ornek ? '<p class="tiny mute" style="margin:-6px 0 12px">Örnek profil: Deniz, 29, 178 cm, 88 kg. Fişler ve kilo kayıtları örnektir.</p>' : ''; }

// kullanım istatistiği için tek seferlik izin sorusu (yalnızca yayındaki uygulamada)
function izinKart() {
  if (!window.FSIZ || !FSIZ.canli || FSIZ.soruldu()) return '';
  return '<div class="card plain izin"><h3>FitSepet’i geliştirmemize yardım eder misin?</h3><p class="small" style="margin-top:6px">Hangi ekranların kullanıldığını ve nerede takılındığını anonim olarak görmek istiyoruz. Adın, kilon, sağlık bilgilerin, bütçen, kilerin ve fişlerin <b>gönderilmez</b>.</p>' +
    '<div class="btns"><button class="btn sm" data-act="izinver">İzin ver</button><button class="btn line sm" data-act="izinred">Hayır, teşekkürler</button></div><p class="tiny mute" style="margin-top:8px">Fikrini Ayarlar → Veri ve gizlilik bölümünden istediğin zaman değiştirebilirsin.</p></div>';
}
function vBugun() {
  const R = fullRep(); const ti = todayIdx(); const T = FS.targets(S.profil);
  if (ti < 0 || ti > 6) {
    return headerHTML('Merhaba ' + esc(S.profil.ad)) + '<div class="card green"><h2>' + (ti > 6 ? 'Bu haftanın menüsü bitti' : 'Menün ' + shortDate(S.baslangic) + ' günü başlıyor') + '</h2><p class="mute" style="margin-top:6px">Kilerindekileri hesaba katarak yeni haftayı planlayalım.</p><div class="btns"><button class="btn ghost" data-act="newweek">Yeni hafta planla</button></div></div>';
  }
  const day = R.days[ti];
  const bugunISO = dayISO(ti); const dis = disariGun(bugunISO);
  const eaten = day.meals.filter((m) => S.tamam[ti + m.slot] && !disariSlot(bugunISO, m.slot));
  const ek = eaten.reduce((s, m) => s + m.kcal, 0) + dis.reduce((s, x) => s + (+x.kcal || 0), 0), ep = eaten.reduce((s, m) => s + m.p, 0) + dis.reduce((s, x) => s + (+x.p || 0), 0);
  const allIng = []; day.meals.forEach((m) => m.ing.forEach((x) => allIng.push(x)));
  const dayT = day.target || R.target; const left = Math.max(0, dayT - ek);
  let h = headerHTML('Merhaba ' + esc(S.profil.ad), esc(day.long) + ' · menünün ' + (ti + 1) + '. günü') + sampleNote();
  if (!standalone() && !S.kurulumKapat && (installEvt || /iPhone|iPad/.test(navigator.userAgent))) h += '<div class="card wheat"><div class="between"><h3>FitSepet’i ana ekrana ekle</h3><button class="link" data-act="instclose">Kapat</button></div><p class="small" style="margin-top:6px">' + (installEvt ? 'Uygulama gibi açılır, internet olmadan da çalışır.' : 'Safari’de Paylaş düğmesine, sonra “Ana Ekrana Ekle”ye dokun.') + '</p>' + (installEvt ? '<button class="btn sm" style="margin-top:10px" data-act="install">Ana ekrana ekle</button>' : '') + '</div>';
  h += '<div class="card"><div class="hero">' + plateSVG(plateParts(allIng), { seed: ti * 31 + 5, ring: ek / dayT }) +
    '<div><div class="mute small">Bugün kalan</div><div class="big">' + n0(left) + ' <span style="font-size:18px">kcal</span></div>' +
    '<div class="small" style="margin-top:8px">Hedef <b class="num">' + n0(dayT) + '</b> kcal' + (day.ek > 0 ? ' <span class="tag g">antrenman +' + n0(day.ek) + '</span>' : '') + '</div>' +
    '<div class="small">Protein <b class="num">' + n0(ep) + ' / ' + n0(R.ptarget) + '</b> g</div>' +
    '<div class="meter" style="margin-top:6px" title="Protein"><i style="width:' + Math.min(100, ep / R.ptarget * 100) + '%"></i></div></div></div></div>';
  T.uyarilar.forEach((u) => { h += '<div class="warn">' + esc(u) + '</div>'; });
  h += izinKart();
  h += todaySporCard();
  h += '<div class="section"><h2>Bugünün öğünleri</h2><button class="link" data-act="tab" data-v="menu">Haftayı gör</button></div><div class="card plain" style="padding:4px 14px">';
  day.meals.forEach((m) => { h += mealRow(ti, m, true); });
  dis.filter((x) => !x.slot).forEach((x) => { h += disariRow(x, 'Ekstra'); });
  h += '</div><div class="btns" style="margin-top:-2px;margin-bottom:14px"><button class="btn line sm" data-act="disekle" data-d="' + ti + '" data-s="">Dışarıda yedim</button></div>';
  // su
  const glasses = Math.ceil(R.hh.primary.t.su / 0.25); const drunk = (S.su && S.su[todayISO()]) || 0;
  h += '<div class="card"><div class="between"><h3>Su</h3><span class="num">' + n1(drunk * 0.25) + ' / ' + n1(R.hh.primary.t.su) + ' L</span></div><div class="water" role="group" aria-label="Su bardakları">';
  for (let i = 1; i <= glasses; i++) h += '<button data-act="water" data-v="' + i + '" aria-label="' + i + '. bardak" aria-pressed="' + (i <= drunk) + '"><svg viewBox="0 0 32 40"><path d="M6 4h20l-3 32H9z" fill="' + (i <= drunk ? '#4aa8d8' : 'none') + '" stroke="' + (i <= drunk ? '#2f86b8' : 'var(--line)') + '" stroke-width="2" stroke-linejoin="round"/></svg></button>';
  h += '</div><p class="tiny mute" style="margin-top:6px">Kilo başına yaklaşık 33 ml, antrenman günlerinde biraz fazlası. Bir bardak 250 ml.</p></div>';
  // bütçe
  const wk = weekSpend(new Date());
  const pct = wk / S.butce;
  h += '<div class="card"><div class="between"><h3>Bu haftaki yemek harcaman</h3><span class="num">' + tl0(wk) + ' / ' + tl0(S.butce) + '</span></div><div class="meter' + (pct > 1 ? ' t' : '') + '" style="margin-top:10px"><i style="width:' + Math.min(100, pct * 100) + '%"></i></div>' +
    (disariHafta(new Date()) ? '<p class="small mute" style="margin-top:8px">Bunun <b class="num" style="color:var(--ink)">' + tl0(disariHafta(new Date())) + '</b> kadarı dışarıda yemek.</p>' : '') + '<p class="small mute" style="margin-top:8px">Menünün kalan günleri için alınacaklar <b class="num" style="color:var(--ink)">' + tl0(restRep().total) + '</b>. Fişlerini okuttukça bu rakam kendini günceller.</p><div class="btns"><button class="btn sm" data-act="tab" data-v="liste">Alışveriş listesi</button><button class="btn sm ghost" data-act="tab" data-v="kiler">Fiş okut</button></div></div>';
  // bozulacaklar
  const soon = Object.entries(S.kiler || {}).filter(([id, x]) => x.skt && daysBetween(todayISO(), x.skt) <= 1 && ING[id] && ING[id].tazelik <= 10);
  if (soon.length) {
    const names = soon.map(([id]) => ING[id].ad.toLocaleLowerCase('tr-TR'));
    const ck = FS.cookable(S, 0.6).filter((r) => r.s.some((x) => x !== 'S') && REC[r.id].m.some(([id]) => soon.some(([sid]) => sid === id))).slice(0, 2);
    h += '<div class="card tomato"><h3>Yarına kadar tüket: ' + esc(names.join(', ')) + '</h3>' + (ck.length ? '<p class="small" style="margin-top:6px">Kilerindekilerle olur: ' + ck.map((r) => '<button class="link" data-act="cook">' + esc(r.ad) + '</button>').join(', ') + '</p>' : '') + '</div>';
  }
  // kampanya
  const camp = R.list.filter((x) => x.campaign);
  if (camp.length) {
    h += '<div class="card wheat"><h3>Bu haftanın kampanyaları menüne işlendi</h3><p class="small" style="margin-top:6px">' + camp.map((x) => { const c = D.CAMPAIGNS.liste.find((k) => k.ing === x.id && k.market === x.pick.m); return esc(MK[x.pick.m].ad) + '’de ' + esc(x.ad.toLocaleLowerCase('tr-TR')) + ' %' + Math.round(c.indirim * 100); }).join(' · ') + '</p><p class="tiny mute" style="margin-top:6px">Örnek kampanya listesi, ' + esc(D.CAMPAIGNS.gecerlilik) + '.</p></div>';
  }
  return h;
}
function mealRow(d, m, withCheck) {
  const done = !!S.tamam[d + m.slot];
  if (withCheck) { const dx = disariSlot(dayISO(d), m.slot); if (dx) return disariRow(dx, m.slotAd); }
  return '<div class="meal"><span class="pl">' + platedMeal(m) + '</span><button class="open" data-act="meal" data-d="' + d + '" data-s="' + m.slot + '"><div class="slot">' + esc(m.slotAd) + (m.leftover ? ' · dünden kalan' : '') + (m.locked ? ' · kilitli' : '') + '</div><div class="nm">' + esc(m.ad) + '</div><div class="meta"><span>' + n0(m.kcal) + ' kcal</span><span>' + n0(m.p) + ' g protein</span><span>' + tl(m.cost) + '/kişi</span></div></button>' +
    (withCheck ? '<button class="check" data-act="done" data-d="' + d + '" data-s="' + m.slot + '" aria-pressed="' + done + '" aria-label="' + esc(m.ad) + ' yedim">' + IC.check + '</button>'
      : '<button class="iconbtn" data-act="swap" data-d="' + d + '" data-s="' + m.slot + '" aria-label="Değiştir">' + IC.swap + '</button>') + '</div>';
}

function vMenu() {
  const R = fullRep(); const ti = todayIdx();
  if (menuDay < 0 || menuDay > 6) menuDay = 0;
  const perDay = R.effective / 7 / R.H;
  let h = headerHTML('Haftalık menü', shortDate(S.baslangic) + ' – ' + shortDate(iso(FS.addDays(parseISO(S.baslangic), 6))) + (R.H > 1.05 ? ' · ' + S.hane.length + ' kişilik hane' : ''));
  const over = R.total > S.butce;
  const ekm = S.tercih.ekipman || {};
  if (ekm.firin === false) h += '<div class="card plain" style="padding:12px 14px"><div class="between"><span class="small">' + (ekm.airfryer ? 'Fırın yok, airfryer var: ' + ([...FS.FIRIN_GEREK].filter((x) => !FS.AIRFRYER_OLUR.has(x)).length) : 'Fırın yok: ' + FS.FIRIN_GEREK.size) + ' fırın tarifi menüne gelmiyor.</span><button class="link" data-act="mutfak">Fırın aldım</button></div></div>';
  h += '<div class="card green"><div class="between"><div><div class="mute small">Kasada ödeyeceğin</div><div class="big">' + tl0(R.total) + '</div></div><div style="text-align:right"><div class="mute small">Bütçe</div><div class="num" style="font-size:20px">' + tl0(S.butce) + '</div></div></div>' +
    '<p class="small mute" style="margin-top:8px">' + R.chosen.map((m) => esc(MK[m].ad)).join(' + ') + ' · kişi başı günde ' + tl(perDay) + ' · tahmini israf ' + tl0(R.waste) + '</p>' +
    '<div class="stats"><div class="stat"><b>' + n0(R.avgKcal) + '</b><span>kcal/gün</span></div><div class="stat"><b>' + n0(R.avgP) + ' g</b><span>protein/gün</span></div><div class="stat"><b>' + n0(R.avgVeg) + ' g</b><span>sebze, meyve</span></div></div><p class="tiny mute" style="margin-top:8px">Hedef ' + n0(R.target) + ' kcal ve ' + n0(R.ptarget) + ' g protein; günlük ortalamalar.</p></div>';
  if (R.carry > 30) h += '<div class="note">' + tl0(R.carry) + ' değerindeki ürün (ör. ' + R.leftoverToPantry.slice(0, 3).map((x) => esc(x.ad.toLocaleLowerCase('tr-TR'))).join(', ') + ') paketten artıp kilerine kalacak. Gelecek haftanın listesi bunları düşerek gelir; bu haftanın gerçek tüketimi ' + tl0(R.effective) + '.</div>';
  if (over) h += '<div class="warn">Kasa tutarı bütçeni ' + tl0(R.total - S.butce) + ' aşıyor. “Daha ucuz menü” ile bakliyat ve mevsim sebzesi ağırlıklı bir hafta deneyebilir ya da 2 yerine tüm marketlerden en ucuzu seçebilirsin.</div>';
  if (R.avgP < R.ptarget * 0.9) h += '<div class="warn">Bu tercihlerle protein hedefinin %' + n0(R.avgP / R.ptarget * 100) + '’ine ulaşılabildi. Bütçeyi artırmak ya da yumurta, süzme yoğurt, lor gibi ürünlere izin vermek açığı kapatır.</div>';
  h += '<div class="scroller" role="group" aria-label="Günler">';
  R.days.forEach((d, i) => { h += '<button class="daychip' + (i === ti ? ' today' : '') + '" data-act="day" data-v="' + i + '" aria-pressed="' + (i === menuDay) + '">' + esc(FS.DAY_SHORT[d.date.getDay()]) + '<b>' + d.date.getDate() + '</b></button>'; });
  h += '</div>';
  const day = R.days[menuDay];
  h += '<div class="between" style="margin:2px 0 4px"><h2>' + esc(day.long) + '</h2></div><p class="small mute">' + n0(day.kcal) + ' kcal · ' + n0(day.p) + ' g protein · porsiyon ×' + n1(day.f) + ' · günün maliyeti ' + tl0(day.cost) + '</p>' + (day.ek > 0 ? '<p class="small" style="margin-top:4px"><span class="tag g">Antrenman günü</span> porsiyonlar ' + n0(day.ek) + ' kcal büyütüldü</p>' : '');
  h += '<div class="card plain" style="padding:4px 14px;margin-top:10px">';
  day.meals.forEach((m) => { h += mealRow(menuDay, m, false); });
  h += '</div><div class="btns"><button class="btn" data-act="regen">Yeniden oluştur</button><button class="btn ghost" data-act="cheaper">Daha ucuz menü</button>' + (Object.keys(S.plan.locks || {}).length ? '<button class="btn line" data-act="unlock">Kilitleri aç (' + Object.keys(S.plan.locks).length + ')</button>' : '') + '</div>';
  h += '<p class="tiny mute" style="margin-top:12px">Yeniden oluştururken kilitlediğin öğünler korunur. Bir öğünü değiştirmek için yanındaki oka dokun; seçtiğin öğün kilitlenir.</p>';
  return h;
}

function vListe() {
  const R = restRep(); const ti = todayIdx();
  const remainDays = Math.max(0, 7 - Math.max(0, ti));
  let h = headerHTML('Alışveriş listesi', 'Kalan ' + remainDays + ' gün için · ' + R.list.length + ' ürün');
  if (!R.list.length) return h + '<div class="card"><p>Bu hafta için alınacak bir şey kalmadı. Kilerin menüyü karşılıyor.</p></div>';
  const strat = S.strateji || 'iki';
  h += '<div class="seg" role="group" aria-label="Market stratejisi" style="margin-bottom:12px"><button data-act="strat" data-v="tek" aria-pressed="' + (strat === 'tek') + '">Tek market</button><button data-act="strat" data-v="iki" aria-pressed="' + (strat === 'iki') + '">En fazla 2</button><button data-act="strat" data-v="hepsi" aria-pressed="' + (strat === 'hepsi') + '">Her yerden</button></div>';
  h += '<div class="receipt"><div class="rhead">' + R.chosen.map((m) => esc(MK[m].ad)).join(' + ') + '</div><div class="tiny mute" style="text-align:center;font-family:var(--f-body)">' + (strat === 'tek' ? 'Tek markette en ucuz toplam' : strat === 'iki' ? 'İki marketin en ucuz ikilisi' : 'Seçtiğin ' + S.marketler.length + ' marketin her birinden en ucuzu') + '</div><hr>';
  const byM = {}; R.list.forEach((x) => { byM[x.pick.m] = (byM[x.pick.m] || 0) + x.pick.cost; });
  const ekM = Object.keys(byM).filter((m) => !R.chosen.includes(m));
  if (ekM.length) h += '<p class="tiny mute" style="margin:4px 0 8px;text-align:center;font-family:var(--f-body)">' + esc(R.list.filter((x) => ekM.includes(x.pick.m)).map((x) => x.ad).join(', ')) + ' seçtiğin ikilide bulunmuyor; ' + (R.list.filter((x) => ekM.includes(x.pick.m)).length > 1 ? 'bunlar' : 'bunun') + ' için ' + esc(ekM.map((m) => MK[m].ad).join(', ')) + ' sepeti eklendi.</p>';
  Object.entries(byM).forEach(([m, v]) => { h += '<div class="rl"><span>' + esc(MK[m].ad) + ' sepeti</span><span>' + tl(v) + '</span></div>'; });
  const yenecek = R.list.reduce((t, x) => t + (x.pick && x.pick.bought ? x.pick.cost * Math.min(1, x.toBuy / x.pick.bought) : 0), 0);
  h += '<hr><div class="rl tot"><span>TOPLAM</span><span>' + tl(R.total) + '</span></div>' + (R.total - yenecek > 1 ? '<div class="rl"><span>Bu hafta yiyeceklerin</span><span>' + tl(yenecek) + '</span></div><div class="rl"><span>Kilere kalacak</span><span>' + tl(R.total - yenecek) + '</span></div><div style="text-align:center;margin-top:6px"><button class="link" data-act="ikitutar" style="font-family:var(--f-body);font-size:13px">Neden iki tutar?</button></div>' : '') + (R.saving > 1 ? '<div class="rl"><span>En pahalı tek markete göre</span><span style="color:var(--tomato)">−' + tl(R.saving) + '</span></div>' : '') + '</div>';
  // karşılaştırma
  const mx = Math.max(...R.marketTotals.map((x) => x.total));
  h += '<div class="card"><h3>Aynı liste hangi markette kaç lira?</h3><div class="bars" style="margin-top:8px">';
  R.marketTotals.forEach((x) => { h += '<div class="b' + (R.chosen.includes(x.m) ? ' on' : '') + '" title="' + esc(x.ad) + ': ' + tl(x.total) + (x.missing.length ? ' · bu markette olmayan: ' + esc(x.missing.join(', ')) : '') + '"><span>' + esc(x.ad) + '</span><span class="tr"><i style="width:' + (x.total / mx * 100).toFixed(1) + '%"></i></span><span class="v">' + tl0(x.total) + '</span></div>'; });
  h += '</div><p class="tiny mute" style="margin-top:6px">Tek market fiyatlarında o markette olmayan ürünler en ucuz diğer marketten alınmış sayılır. Her ürünü en ucuzdan alırsan ' + tl0(R.allTotal) + '.</p></div>';
  const srcs = R.list.map((x) => FS.priceSource(S, x.id, x.pick.m));
  const say = (t) => srcs.filter((k) => k.tip === t).length; const nR = say('resmi'), nFis = say('fis'), nHv = say('havuz'), nGer = nR + nFis + nHv;
  const parca = [nR ? 'Market Fiyatı ' + nR : '', nFis ? 'senin fişlerin ' + nFis : '', nHv ? 'ortak havuz ' + nHv : ''].filter(Boolean).join(', ');
  h += '<div class="note" style="margin-bottom:12px">' + (nGer ? 'Gerçek fiyat: ' + nGer + '/' + R.list.length + ' ürün (' + parca + '). ' + (nGer < R.list.length ? 'Diğerleri tahmini.' : '') : 'Fiyatlar şimdilik tahmini. Fiş okuttukça senin marketinin gerçek fiyatları gelir.') +
    (nR && S.resmi ? '<div class="tiny mute" style="margin-top:4px">Fiyat verisi: ' + esc(S.resmi.kaynak) + (S.resmi.konum ? ' · ' + esc(S.resmi.konum) : '') + ' · ' + esc(shortDate(S.resmi.guncelleme)) + '</div>' : '') + '</div>';
  // liste
  let aisle = null;
  R.list.forEach((x) => {
    if (x.r !== aisle) { aisle = x.r; h += '<div class="aisle">' + esc(D.AISLES.find((a) => a.id === aisle).ad) + '</div>'; }
    const chk = !!S.liste[x.id];
    const parts = x.pick.parts.map((p) => p.label === 'tartılı' ? FS.gram(p.g) : p.n + ' × ' + p.label).join(' + ');
    h += '<div class="item"><button class="check" data-act="lcheck" data-v="' + x.id + '" aria-pressed="' + chk + '" aria-label="' + esc(x.ad) + ' aldım">' + IC.check + '</button><button class="open" data-act="item" data-v="' + x.id + '"><div class="nm' + (chk ? ' done' : '') + '">' + esc(x.ad) + '</div><div class="meta"><span>' + esc(parts) + '</span>' +
      (x.fromPantry > 1 ? '<span class="tag g">kilerde ' + esc(FS.gram(x.fromPantry)) + '</span>' : '') + (srcs[R.list.indexOf(x)].tip !== 'tahmini' ? '<span class="tag g">gerçek fiyat</span>' : '') + (x.mevsim ? '<span class="tag g">mevsiminde</span>' : '') +
      (x.fresh ? '<span class="tag t">' + esc(FS.DAY_NAMES[x.freshDay.getDay()]) + ' taze al</span>' : '') + '</div></button><div class="pr"><b>' + tl(x.pick.cost) + '</b><span>' + esc(MK[x.pick.m].ad) + '</span></div></div>';
  });
  const nChk = R.list.filter((x) => S.liste[x.id]).length;
  h += '<div class="btns" style="margin-top:16px"><button class="btn" data-act="addbought"' + (nChk ? '' : ' disabled') + '>Aldıklarımı kilere ekle (' + nChk + ')</button><button class="btn ghost" data-act="sharelist">Listeyi paylaş</button></div>';
  if (R.pantryOnly.length) h += '<div class="section"><h2>Evde var, alma</h2></div><p class="small mute">' + R.pantryOnly.map((x) => esc(x.ad)).join(' · ') + '</p>';
  if (R.leftoverToPantry.length) h += '<div class="section"><h2>Paketten artacak</h2></div><p class="small mute">' + R.leftoverToPantry.map((x) => esc(x.ad) + ' ' + esc(FS.gram(x.g))).join(' · ') + '. Kilerine eklenir, sonraki menüde önce bunlar kullanılır.</p>';
  return h;
}

function vKiler() {
  let h = headerHTML('Kiler ve fişler', 'Fişini okut, kilerin ve harcaman kendiliğinden güncellensin');
  h += '<div class="drop"><div style="color:var(--green)">' + IC.cam + '</div><h3 style="margin-top:6px">Fişini okut</h3><p class="small mute" style="margin-top:4px">Ürünü, gramı ve fiyatı telefon okur, sen onaylarsın. Fotoğraf hiçbir yere gönderilmez.</p>' +
    '<div class="btns" style="justify-content:center"><label class="btn" for="rcCam">Fotoğraf çek<input id="rcCam" class="sr" type="file" accept="image/*" capture="environment"></label><label class="btn ghost" for="rcFile">Galeriden seç<input id="rcFile" class="sr" type="file" accept="image/*"></label></div></div>';
  h += '<div class="btns"><button class="btn line block" data-act="rcdemo">Örnek fişle dene</button></div>';
  // kiler
  const items = Object.entries(S.kiler || {}).filter(([id]) => ING[id]).map(([id, x]) => ({ id, ...x, left: x.skt ? daysBetween(todayISO(), x.skt) : 999 })).sort((a, b) => a.left - b.left || ING[a.id].ad.localeCompare(ING[b.id].ad, 'tr'));
  h += '<div class="section"><h2>Kilerim</h2><span><button class="link" data-act="cook">Ne pişer?</button> · <button class="link" data-act="padd">Ekle</button></span></div>';
  if (!items.length) h += '<div class="empty">Kilerin boş. Fiş okutunca ya da listedeki ürünleri “aldım” diye işaretleyince burası dolar.</div>';
  else {
    h += '<div class="card plain" style="padding:2px 14px">';
    items.forEach((x) => {
      const g = ING[x.id]; const tag = x.left <= 1 ? '<span class="tag t">' + (x.left < 0 ? 'süresi geçti' : x.left === 0 ? 'bugün' : 'yarın') + '</span>' : x.left <= 3 ? '<span class="tag w">' + x.left + ' gün</span>' : '';
      h += '<button class="ing" style="width:100%;background:none;border:0;border-top:1px solid var(--line);text-align:left" data-act="pedit" data-v="' + x.id + '"><i style="background:' + g.renk + '"></i><span>' + esc(g.ad) + ' ' + tag + '</span><span>' + esc(FS.qty(x.id, x.g, { short: true })) + '</span></button>';
    });
    h += '</div>';
  }
  // fişler
  h += mutfakKart();
  const rc = (S.fisler || []).slice().sort((a, b) => b.tarih.localeCompare(a.tarih));
  h += '<div class="section"><h2>Son fişler</h2></div>';
  if (!rc.length) h += '<div class="empty">Henüz fiş yok.</div>';
  rc.slice(0, 6).forEach((f) => {
    h += '<button class="card plain" style="width:100%;text-align:left;display:block;background:var(--bg)" data-act="rcopen" data-v="' + esc(f.id) + '"><div class="between"><b>' + esc(MK[f.market] ? MK[f.market].ad : f.market) + '</b><span class="num">' + tl(f.toplam) + '</span></div><div class="small mute">' + esc(shortDate(f.tarih)) + ' · ' + f.kalemler.length + ' kalem' + (f.ornek ? ' · örnek' : '') + (f.ai ? ' · yapay zekâ okudu' : '') + '</div></button>';
  });
  return h;
}

// ---------- dışarıda yemek ----------
// Değerler bir porsiyon için yaklaşıktır; kullanıcı düzeltebilir.
const DISARI_HAZIR = [
  { id: 'tavukdurum', ad: 'Tavuk döner dürüm', k: 550, p: 32 },
  { id: 'etdurum', ad: 'Et döner dürüm', k: 650, p: 34 },
  { id: 'lahmacun', ad: 'Lahmacun (2 adet)', k: 560, p: 24 },
  { id: 'pide', ad: 'Kıymalı pide', k: 780, p: 36 },
  { id: 'iskender', ad: 'İskender', k: 900, p: 45 },
  { id: 'kofteekmek', ad: 'Köfte ekmek', k: 620, p: 30 },
  { id: 'burger', ad: 'Hamburger ve patates', k: 950, p: 32 },
  { id: 'pizza', ad: 'Pizza (2 dilim)', k: 560, p: 22 },
  { id: 'tavukpilav', ad: 'Tavuk pilav', k: 650, p: 30 },
  { id: 'manti', ad: 'Mantı', k: 650, p: 26 },
  { id: 'esnaf', ad: 'Esnaf lokantası (sulu yemek ve pilav)', k: 650, p: 20 },
  { id: 'corba', ad: 'Çorba ve ekmek', k: 320, p: 12 },
  { id: 'tost', ad: 'Kaşarlı tost', k: 380, p: 16 },
  { id: 'simit', ad: 'Simit', k: 300, p: 9 },
  { id: 'kumpir', ad: 'Kumpir', k: 850, p: 22 },
  { id: 'salata', ad: 'Tavuklu salata', k: 420, p: 32 }
];
const PORSIYON = { k: { ad: 'Küçük', f: 0.7 }, n: { ad: 'Normal', f: 1 }, b: { ad: 'Büyük', f: 1.4 } };
const IC_DISARI = '<svg viewBox="0 0 52 52" aria-hidden="true"><circle cx="26" cy="26" r="25" fill="var(--wheatSoft)"/><g fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M14 21h24l-2.5-6.5h-19z"/><path d="M14 21a4 4 0 0 0 8 0a4 4 0 0 0 8 0a4 4 0 0 0 8 0"/><path d="M17 24.5V36h18V24.5"/><path d="M23.5 36v-6.5h5V36"/></g></svg>';
function dayISO(d) { return iso(FS.addDays(parseISO(S.baslangic), d)); }
function disariSlot(tarih, slot) { return (S.disari || []).find((x) => x.tarih === tarih && x.slot === slot); }
function disariGun(tarih) { return (S.disari || []).filter((x) => x.tarih === tarih); }
function disariAralik(a, b) { return (S.disari || []).reduce((t, x) => { const z = parseISO(x.tarih).getTime(); return z >= a && z < b ? t + (+x.tl || 0) : t; }, 0); }
function disariHafta(date) { const ws = weekStart(date).getTime(); return disariAralik(ws, ws + 7 * 864e5); }
function disariRow(x, etiket) {
  return '<div class="meal dis"><span class="pl">' + IC_DISARI + '</span><button class="open" data-act="disedit" data-v="' + esc(x.id) + '"><div class="slot">' + esc(etiket) + ' · dışarıda' + (x.por && x.por !== 'n' && PORSIYON[x.por] ? ' · ' + PORSIYON[x.por].ad.toLocaleLowerCase('tr-TR') + ' porsiyon' : '') + '</div><div class="nm">' + esc(x.ad) + '</div><div class="meta"><span>' + n0(x.kcal) + ' kcal</span><span>' + n0(x.p) + ' g protein</span>' + (x.tl ? '<span>' + tl0(x.tl) + '</span>' : '') + '</div></button>' +
    '<button class="iconbtn" data-act="dissil" data-v="' + esc(x.id) + '" aria-label="' + esc(x.ad) + ' kaydını sil">' + IC.x + '</button></div>';
}
function sDisari(d, s, id) {
  const R = fullRep(); const day = R.days[d]; if (!day) return;
  const x = id ? (S.disari || []).find((e) => e.id === id) : null;
  const slot = x ? x.slot : (s || '');
  let h = shead(x ? 'Dışarıda yediğin' : 'Dışarıda yedim', esc(day.long));
  h += '<div class="small mute" style="margin:2px 0 8px">Hangi öğünün yerine?</div><div class="chips" role="group" aria-label="Öğün" id="dslot">';
  day.meals.forEach((m) => { h += '<button class="chip" data-act="disslot" data-v="' + m.slot + '" aria-pressed="' + (slot === m.slot) + '">' + esc(m.slotAd) + '</button>'; });
  h += '<button class="chip" data-act="disslot" data-v="" aria-pressed="' + (slot === '') + '">Ekstra, öğün dışı</button></div>';
  h += '<div class="small mute" style="margin:16px 0 8px">Ne yedin? Seçince değerler dolar, istersen düzelt.</div><div class="chips">';
  DISARI_HAZIR.forEach((p) => { h += '<button class="chip" data-act="dishazir" data-v="' + p.id + '" aria-pressed="' + (!!x && x.h === p.id) + '">' + esc(p.ad) + '</button>'; });
  h += '</div>';
  const por = x && PORSIYON[x.por] ? x.por : 'n';
  h += '<div class="small mute" style="margin:16px 0 8px">Porsiyon</div><div class="chips" role="group" aria-label="Porsiyon" id="dporg">';
  Object.keys(PORSIYON).forEach((k) => { h += '<button class="chip" data-act="dispor" data-v="' + k + '" aria-pressed="' + (k === por) + '">' + PORSIYON[k].ad + '</button>'; });
  h += '</div><input type="hidden" id="dpor" value="' + por + '">';
  h += '<label class="f" style="margin-top:14px"><span>Yemeğin adı</span><input class="in" id="dad" maxlength="60" autocomplete="off" value="' + esc(x ? x.ad : '') + '" placeholder="ör. Tavuk döner dürüm"></label>';
  h += '<div class="grid2"><label class="f"><span>Kalori (kcal)</span><input class="in" id="dkcal" type="number" inputmode="numeric" min="0" step="10" value="' + (x ? Math.round(x.kcal) : '') + '"></label><label class="f"><span>Protein (g)</span><input class="in" id="dp" type="number" inputmode="numeric" min="0" step="1" value="' + (x ? Math.round(x.p) : '') + '"></label></div>';
  h += '<label class="f"><span>Ödediğin tutar (₺)</span><input class="in" id="dtl" type="number" inputmode="decimal" min="0" step="0.5" value="' + (x && x.tl ? x.tl : '') + '" placeholder="Boş bırakabilirsin"></label>';
  h += '<input type="hidden" id="dhazir" value="' + esc(x && x.h ? x.h : '') + '">';
  h += '<div class="btns"><button class="btn" data-act="dissave" data-d="' + d + '" data-v="' + esc(x ? x.id : '') + '">Kaydet</button>' + (x ? '<button class="btn line" data-act="dissil" data-v="' + esc(x.id) + '">Sil</button>' : '') + '</div>';
  h += '<p class="tiny mute" style="margin-top:10px">Kalori ve protein yaklaşıktır, bildiğin değer varsa düzelt. Tutar haftalık yemek harcamana eklenir. Yerine yediğin öğünün malzemeleri kilerinde kalır ve alışveriş listesinden düşer.</p>';
  openSheet(h);
}

function weekSpend(date) {
  const ws = weekStart(date).getTime(), we = ws + 7 * 864e5;
  return (S.fisler || []).reduce((s, f) => { const t = parseISO(f.tarih).getTime(); return t >= ws && t < we ? s + foodTotal(f) : s; }, 0) + disariAralik(ws, we);
}
function foodTotal(f) { return f.kalemler.reduce((s, k) => s + (k.ingId ? k.tutar : 0), 0); }
function catOf(id) {
  if (!id || !ING[id]) return 'Gıda dışı';
  const g = ING[id];
  if (g.tur) return 'Et, tavuk, balık';
  return ({ sebze: 'Sebze ve meyve', meyve: 'Sebze ve meyve', sut: 'Süt ürünleri ve yumurta', firin: 'Ekmek, bakliyat, tahıl', kuru: 'Ekmek, bakliyat, tahıl', icecek: 'Çay ve su' })[g.r] || 'Kahvaltılık, yağ, diğer';
}

function vButce() {
  const now = new Date(); const weeks = [];
  for (let i = 4; i >= 0; i--) { const d = new Date(now); d.setDate(d.getDate() - i * 7); const ws = weekStart(d); weeks.push({ ws, v: weekSpend(ws) }); }
  const month = (S.fisler || []).filter((f) => { const d = parseISO(f.tarih); return d.getMonth() === now.getMonth() && d.getFullYear() === now.getFullYear(); });
  const mDisL = (S.disari || []).filter((x) => { const z = parseISO(x.tarih); return z.getMonth() === now.getMonth() && z.getFullYear() === now.getFullYear(); });
  const mDis = mDisL.reduce((s, x) => s + (+x.tl || 0), 0);
  const mTot = month.reduce((s, f) => s + foodTotal(f), 0) + mDis;
  const nonFood = month.reduce((s, f) => s + f.kalemler.reduce((a, k) => a + (k.ingId ? 0 : k.tutar), 0), 0);
  const avgW = weeks.slice(0, 4).reduce((s, w) => s + w.v, 0) / 4;
  let h = headerHTML(FS.MONTHS[now.getMonth()] + ' ayında yemeğe ' + tl0(mTot), 'Önceki 4 haftanın ortalaması haftada ' + tl0(avgW) + ' · bütçen ' + tl0(S.butce)) + sampleNote();
  // haftalık sütunlar
  const mx = Math.max(S.butce * 1.15, ...weeks.map((w) => w.v)) || 1;
  h += '<div class="card"><div class="between"><h3>Haftalık yemek harcaması</h3><span class="tiny" style="color:var(--tomato);font-weight:600;white-space:nowrap">– – bütçe ' + tl0(S.butce) + '</span></div><div class="cols" role="img" aria-label="Son 5 haftanın harcaması">';
  weeks.forEach((w, i) => { const cur = i === weeks.length - 1; h += '<div class="c' + (cur ? ' on' : '') + (w.v > S.butce ? ' over' : '') + '" title="' + esc(shortDate(iso(w.ws))) + ' haftası: ' + tl(w.v) + '"><em>' + (w.v ? tl0(w.v) : '—') + '</em><i style="height:' + (w.v / mx * 100 * 0.78).toFixed(1) + '%"></i><span>' + esc(shortDate(iso(w.ws))) + '</span></div>'; });
  h += '<div class="bl" style="bottom:' + (22 + 142 * S.butce / mx * 0.78).toFixed(1) + 'px"></div></div><p class="tiny mute" style="margin-top:8px">Pazartesi başlayan haftalar. Kırmızı sütun bütçeyi aşan hafta, yeşil bu hafta.</p></div>';
  // dışarıda yemek
  if (mDisL.length) {
    const kc = mDisL.reduce((s, x) => s + (+x.kcal || 0), 0);
    h += '<div class="card"><div class="between"><h3>Dışarıda yemek</h3><span class="num">' + tl0(mDis) + '</span></div><p class="small mute" style="margin-top:4px">Bu ay ' + mDisL.length + ' kez · toplam yaklaşık ' + n0(kc) + ' kcal</p>';
    mDisL.slice().sort((a, b) => b.tarih.localeCompare(a.tarih)).slice(0, 6).forEach((x) => { h += '<div class="ing"><i style="background:var(--wheat)"></i><span>' + esc(x.ad) + ' <span class="tiny mute">' + esc(shortDate(x.tarih)) + '</span></span><span>' + (x.tl ? tl0(x.tl) : '—') + '</span></div>'; });
    h += '</div>';
  }
  // kategori
  const cat = {}; let ctot = 0;
  month.forEach((f) => f.kalemler.forEach((k) => { if (!k.ingId) return; const c = catOf(k.ingId); cat[c] = (cat[c] || 0) + k.tutar; ctot += k.tutar; }));
  if (mDis) { cat['Dışarıda yemek'] = mDis; ctot += mDis; }
  const cats = Object.entries(cat).sort((a, b) => b[1] - a[1]);
  if (cats.length) {
    h += '<div class="card"><h3>Para nereye gidiyor?</h3><div class="bars" style="margin-top:8px">';
    cats.forEach(([c, v], i) => { h += '<div class="b' + (i === 0 ? ' on' : '') + '" style="grid-template-columns:140px minmax(0,1fr) 52px"><span class="small">' + esc(c) + '</span><span class="tr"><i style="width:' + (v / cats[0][1] * 100).toFixed(1) + '%"></i></span><span class="v">%' + n0(v / ctot * 100) + '</span></div>'; });
    h += '</div>' + (nonFood ? '<p class="tiny mute" style="margin-top:6px">Gıda dışı ' + tl0(nonFood) + ' (deterjan, kâğıt vb.) mutfak bütçesine sayılmadı.</p>' : '') + '</div>';
    const mk = {}; month.forEach((f) => { mk[f.market] = (mk[f.market] || 0) + foodTotal(f); });
    h += '<div class="card"><h3>Hangi markette ne harcadın?</h3><div class="bars" style="margin-top:8px">';
    const mks = Object.entries(mk).sort((a, b) => b[1] - a[1]);
    mks.forEach(([m, v], i) => { h += '<div class="b' + (i === 0 ? ' on' : '') + '"><span>' + esc(MK[m] ? MK[m].ad : m) + '</span><span class="tr"><i style="width:' + (v / mks[0][1] * 100).toFixed(1) + '%"></i></span><span class="v">' + tl0(v) + '</span></div>'; });
    h += '</div></div>';
  }
  // öğrenilen fiyatlar
  if (S.fiyatKaynak && S.fiyatKaynak.length) {
    h += '<div class="card"><h3>Fişlerinden öğrenilen fiyatlar</h3><div class="scroll"><table class="t" style="margin-top:6px"><thead><tr><th>Ürün</th><th>Market</th><th class="r">kg/L</th></tr></thead><tbody>';
    S.fiyatKaynak.slice(-8).reverse().forEach((x) => { h += '<tr><td>' + esc(ING[x.ing] ? ING[x.ing].ad : x.ing) + '</td><td>' + esc(MK[x.m] ? MK[x.m].ad : x.m) + '</td><td class="r">' + tl(x.perKg) + '</td></tr>'; });
    h += '</tbody></table></div><p class="tiny mute" style="margin-top:6px">Menü ve liste bu fiyatlarla hesaplanır. ' + (S.havuz && S.havuz.onay === true ? 'Ortak fiyat havuzuna da gönderilir (adın ve fişin olmadan).' : 'Yalnızca bu telefonda kalır.') + '</p></div>';
  }
  // kilo
  const T = FS.targets(S.profil);
  h += '<div class="card"><div class="between"><h3>Kilo</h3><button class="link" data-act="wadd">Tartıldım</button></div>';
  if ((S.kilo || []).length >= 2) {
    const k = S.kilo; const first = k[0].kg, last = k[k.length - 1].kg;
    h += '<p class="small mute" style="margin-top:4px">' + n1(last) + ' kg · ' + (last <= first ? n1(first - last) + ' kg verdin' : n1(last - first) + ' kg aldın') + ' (' + esc(shortDate(k[0].t)) + '’den beri)' + (S.profil.hedefKilo ? ' · hedef ' + n1(S.profil.hedefKilo) + ' kg' : '') + '</p><div class="fig" id="wfig" style="margin-top:8px"><svg id="wsvg" role="img" aria-label="Kilo grafiği"></svg></div>';
  } else h += '<p class="small mute">İki tartım sonrası grafik burada.</p>';
  h += '<div class="kv" style="margin-top:10px"><span>Bazal metabolizma</span><span>' + (T.bmr ? n0(T.bmr) + ' kcal' : '—') + '</span><span>Günlük harcama (tahmini)</span><span>' + (T.tdee ? n0(T.tdee) + ' kcal' : '—') + '</span><span>Hedef</span><span>' + n0(T.kcal) + ' kcal</span><span>Beklenen değişim</span><span>' + (T.haftalikDegisim ? n1(T.haftalikDegisim) + ' kg/hafta' : 'kilo koruma') + '</span></div></div>';
  // hane
  const hh = FS.household(S);
  h += '<div class="card"><div class="between"><h3>Hane</h3><button class="link" data-act="settings">Düzenle</button></div>';
  hh.members.forEach((x) => { h += '<div class="between small" style="padding:6px 0;border-top:1px solid var(--line)"><span>' + esc(x.m.ad || 'Üye') + (x.t.cocuk ? ' (çocuk, ' + x.m.yas + ')' : '') + '</span><span class="num">' + n0(x.t.kcal) + ' kcal · ' + n0(x.t.protein) + ' g P</span></div>'; });
  h += '<p class="tiny mute" style="margin-top:6px">' + (hh.members.length > 1 ? 'Herkes aynı yemeği yer; porsiyonlar kişinin hedefine göre büyür ya da küçülür. Hane toplamı ' + n1(hh.H) + ' porsiyon eder.' : 'Tek kişilik plan. Eşini ya da çocuğunu eklersen aynı yemek herkesin hedefine göre porsiyonlanır.') + '</p></div>';
  // diyetisyen
  h += '<div class="card wheat"><h3>Planını diyetisyeninle paylaş</h3><p class="small" style="margin-top:6px">Kronik bir rahatsızlığın, özel bir durumun varsa ya da sadece emin olmak istiyorsan hedeflerini ve 7 günlük menünü gramajlarıyla kendi diyetisyenine gönder.</p><button class="btn sm" style="margin-top:10px" data-act="diyet">Planı hazırla</button></div>';
  h += '<div class="btns"><button class="btn line" data-act="settings">Ayarlar</button><button class="btn line" data-act="backup">Yedeği indir</button></div><p class="tiny mute" style="margin-top:14px">FitSepet · sürüm ' + SURUM + ' (' + SURUM_TARIH + ')</p>';
  return h;
}

function afterRender() {
  const svg = $('#wsvg');
  if (svg) {
    const draw = () => {
      const W = svg.clientWidth, H = svg.clientHeight; if (!W) return;
      const k = S.kilo.slice().sort((a, b) => a.t.localeCompare(b.t));
      const ys = k.map((x) => x.kg); const goal = S.profil.hedefKilo;
      let lo = Math.min(...ys) - 0.6, hi = Math.max(...ys) + 0.6;
      const L = 34, Rr = 14, T = 14, B = 24;
      const t0 = parseISO(k[0].t).getTime(), t1 = parseISO(k[k.length - 1].t).getTime() || t0 + 1;
      const X = (t) => L + (W - L - Rr) * ((parseISO(t).getTime() - t0) / Math.max(1, t1 - t0));
      const Y = (v) => T + (H - T - B) * (1 - (v - lo) / (hi - lo));
      let g = '';
      const step = hi - lo > 4 ? 1 : 0.5; for (let v = Math.ceil(lo / step) * step; v <= hi; v += step) { if (W < 520 && Math.round(v / step) % 2) continue; g += '<line x1="' + L + '" x2="' + (W - Rr) + '" y1="' + Y(v) + '" y2="' + Y(v) + '" stroke="var(--line)"/><text x="' + (L - 6) + '" y="' + (Y(v) + 4) + '" text-anchor="end" font-size="12" fill="var(--mute)">' + n1(v) + '</text>'; }
      const pts = k.map((x) => X(x.t).toFixed(1) + ',' + Y(x.kg).toFixed(1)).join(' ');
      g += '<polyline points="' + pts + '" fill="none" stroke="var(--green)" stroke-width="2" stroke-linejoin="round"/>';
      k.forEach((x, i) => { g += '<circle cx="' + X(x.t) + '" cy="' + Y(x.kg) + '" r="5" fill="var(--green)" stroke="var(--surf)" stroke-width="2"><title>' + esc(shortDate(x.t)) + ': ' + n1(x.kg) + ' kg</title></circle>'; if (i === 0 || i === k.length - 1) g += '<text x="' + X(x.t) + '" y="' + (H - 6) + '" text-anchor="' + (i === 0 ? 'start' : 'end') + '" font-size="12" fill="var(--mute)">' + esc(shortDate(x.t)) + '</text>'; });
      const lx = X(k[k.length - 1].t), ly = Y(k[k.length - 1].kg);
      g += '<text x="' + (lx - 8) + '" y="' + (ly - 10) + '" text-anchor="end" font-size="13" font-weight="600" fill="var(--ink)">' + n1(k[k.length - 1].kg) + ' kg</text>';
      if (goal && goal >= lo && goal <= hi) g += '<line x1="' + L + '" x2="' + (W - Rr) + '" y1="' + Y(goal) + '" y2="' + Y(goal) + '" stroke="var(--tomato)" stroke-dasharray="4 4"/>';
      svg.innerHTML = g;
    };
    if (window._wro) window._wro.disconnect();
    window._wro = new ResizeObserver(draw); window._wro.observe(svg); draw();
  }
  ['#rcFile', '#rcCam'].forEach((q) => { const f = $(q); if (f) f.addEventListener('change', onReceiptFile); });
  if (window.FSEX) FSEX.mountAll($('#view'));
}

// ---------- alt sayfalar ----------
function openSheet(html) { $('#sheetBody').dataset.lib = ''; $('#sheetBody').innerHTML = html; $('#sheet').hidden = false; $('#sheet .panel').scrollTop = 0; if (window.FSEX) FSEX.mountAll($('#sheetBody')); }
function closeSheet() { $('#sheet').hidden = true; $('#sheetBody').innerHTML = ''; ekranBirak(); }
function shead(title, sub) { return '<div class="shead"><div><h2>' + title + '</h2>' + (sub ? '<div class="small mute" style="margin-top:4px">' + sub + '</div>' : '') + '</div><button class="iconbtn" data-act="close" aria-label="Kapat">' + IC.x + '</button></div>'; }

function sRecipe(d, s) {
  const R = fullRep(); const day = R.days[d]; const m = day.meals.find((x) => x.slot === s); if (!m) return;
  const r = REC[m.id]; const done = !!S.tamam[d + s]; const locked = !!(S.plan.locks && S.plan.locks[d + s]);
  let h = shead(esc(m.ad), esc(day.long) + ' · ' + esc(m.slotAd) + ' · ' + r.d + ' dk');
  h += '<div class="row top-a"><div style="width:132px;flex:none">' + platedMeal(m) + '</div><div class="grow"><div class="chips" style="gap:6px">' + r.e.map((e) => '<span class="tag' + (e === 'ekonomik' || e === 'mevsim' ? ' g' : '') + '">' + esc(D.TAGS[e] || e) + '</span>').join('') + (m.leftover ? '<span class="tag w">dünden kalan</span>' : '') + '</div>' +
    '<div class="kv" style="margin-top:10px"><span>Enerji</span><span>' + n0(m.kcal) + ' kcal</span><span>Protein</span><span>' + n0(m.p) + ' g</span><span>Karbonhidrat</span><span>' + n0(m.c) + ' g</span><span>Yağ</span><span>' + n0(m.y) + ' g</span><span>Maliyet</span><span>' + tl(m.cost) + '/kişi</span></div></div></div>';
  const H = R.H;
  h += '<div class="section"><h3>Malzemeler</h3><span class="small mute">' + (H > 1.05 ? 'hane için ' + n1(H * m.f) + ' porsiyon' : 'senin porsiyonun ×' + n1(m.f)) + '</span></div>';
  m.ing.forEach((x) => { const g = ING[x.id]; const has = S.kiler[x.id] && S.kiler[x.id].g >= x.g * H * 0.95; h += '<div class="ing"><i style="background:' + g.renk + '"></i><span>' + esc(g.ad) + (has ? ' <span class="tag g">kilerde</span>' : '') + '</span><span>' + esc(FS.qty(x.id, x.g * H)) + '</span></div>'; });
  if (S.tercih.pisirmeYagi === 'aycicek' && !FS.OLIVE_ESSENTIAL.has(r.id) && r.m.some(([id]) => id === 'zeytinyagi')) h += '<p class="tiny mute" style="margin-top:6px">Pişirmede ayçiçek yağı seçtin; zeytinyağı yerine kullanıldı.</p>';
  const ek = S.tercih.ekipman || {}; const notlar = [];
  if (ek.firin === false && ek.airfryer && FS.FIRIN_GEREK.has(r.id)) notlar.push('Fırın yerine airfryer: sıcaklığı yaklaşık 20 °C düşür, süreyi beşte bir kısalt; sığmazsa iki partide pişir.');
  if (ek.duduklu === false && r.id === 'nohutyemegi') notlar.push('Düdüklün yoksa ıslattığın nohutu normal tencerede yaklaşık 60 dakika haşla.');
  if (ek.blender === false && r.a.some((a) => /blender/i.test(a))) notlar.push('Blenderın yoksa ezici ya da çatalla ez; tanesiyle de olur.');
  h += '<div class="section"><h3>Yapılışı</h3><span class="small mute">Pişirirken adımlara dokun</span></div>' + notlar.map((n) => '<p class="note" style="margin:0 0 8px">' + esc(n) + '</p>').join('') + '<ol class="stepsl">' + r.a.map((a, i) => '<li><button class="adim" data-act="adim" aria-pressed="false"><span class="adimno" aria-hidden="true">' + (i + 1) + '</span><span>' + esc(a) + '</span></button></li>').join('') + '</ol>';
  h += '<div class="btns"><button class="btn" data-act="done" data-d="' + d + '" data-s="' + s + '">' + (done ? 'Yenmedi olarak işaretle' : 'Pişirdim, yedim') + '</button><button class="btn ghost" data-act="swap" data-d="' + d + '" data-s="' + s + '">Değiştir</button><button class="iconbtn" data-act="lock" data-d="' + d + '" data-s="' + s + '" aria-pressed="' + locked + '" aria-label="Kilitle">' + IC.lock + '</button></div>';
  if (d <= todayIdx()) h += '<div class="btns" style="margin-top:8px"><button class="btn line block" data-act="disekle" data-d="' + d + '" data-s="' + s + '">Bunun yerine dışarıda yedim</button></div>';
  h += '<div class="btns" style="margin-top:8px"><button class="btn ghost block" data-act="istemem" data-d="' + d + '" data-s="' + s + '">Bana göre değil, bir daha önerme</button></div>';
  h += '<p class="tiny mute" style="margin-top:10px">“Pişirdim” dediğinde kullanılan malzemeler kilerinden düşülür. Bu sayfa açıkken ekran kararmaz. Besin değerleri yaklaşıktır.</p>';
  openSheet(h); ekranAcik();
}
// pişirirken ekran kararmasın (tarif sayfası açıkken)
let EKRAN_KILIT = null;
function ekranAcik() { try { if (navigator.wakeLock && !EKRAN_KILIT) navigator.wakeLock.request('screen').then((w) => { EKRAN_KILIT = w; w.addEventListener('release', () => { EKRAN_KILIT = null; }); }).catch(() => {}); } catch (e) { /* desteklenmiyor */ } }
function ekranBirak() { try { if (EKRAN_KILIT) EKRAN_KILIT.release(); } catch (e) { /* yok */ } EKRAN_KILIT = null; }
document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible' && !$('#sheet').hidden && $('#sheetBody .stepsl')) ekranAcik(); });
function sSwap(d, s) {
  openSheet(shead('Değiştir', 'Hesaplanıyor…'));
  setTimeout(() => {
    const alts = FS.alternatives(S, S.plan, d, s, 8); const cur = REC[S.plan.days[d][s]];
    let h = shead('Yerine ne olsun?', esc(FS.SLOT_NAMES[s]) + ' · şu an: ' + esc(cur ? cur.ad : '—'));
    h += '<p class="small mute" style="margin-bottom:6px">Menünün geri kalanıyla en uyumlu seçenekler üstte. Fiyat farkı haftalık alışverişe etkisidir.</p>';
    alts.forEach((a) => { h += '<button class="opt" data-act="altpick" data-d="' + d + '" data-s="' + s + '" data-v="' + a.id + '"><div class="between"><b>' + esc(a.ad) + '</b><span class="num" style="color:' + (a.delta <= 0 ? 'var(--green)' : 'var(--tomato)') + '">' + (a.delta <= 0 ? '−' : '+') + tl0(Math.abs(a.delta)) + '</span></div><span>' + n0(a.kcal) + ' kcal · ' + n0(a.p) + ' g protein · ' + a.d + ' dk</span></button>'; });
    $('#sheetBody').innerHTML = h;
  }, 30);
}
function sItem(id) {
  const R = restRep(); const x = R.list.find((y) => y.id === id); if (!x) return;
  let h = shead(esc(x.ad), 'Alınacak ' + esc(FS.qty(id, x.toBuy, { short: false })) + (x.fromPantry > 1 ? ' · kilerde ' + esc(FS.gram(x.fromPantry)) + ' var' : ''));
  h += '<div class="scroll"><table class="t"><thead><tr><th>Market</th><th>Paket</th><th class="r">Tutar</th></tr></thead><tbody>';
  const ovr = FS.priceOverrides(S);
  const rows = D.MARKETS.map((m) => ({ m, c: FS.coverCost(FS.packPrices(id, m.id, ovr), x.toBuy) })).sort((a, b) => (a.c ? a.c.cost : 1e9) - (b.c ? b.c.cost : 1e9));
  rows.forEach(({ m, c }) => { const sel = S.marketler.includes(m.id); h += '<tr' + (x.pick.m === m.id ? ' style="background:var(--greenSoft)"' : '') + '><td>' + esc(m.ad) + (sel ? '' : ' <span class="tiny mute">(seçili değil)</span>') + '<div class="tiny mute">' + esc(kaynakEtiket(FS.priceSource(S, id, m.id))) + '</div>' + (FS.campaignFor(id, m.id) ? ' <span class="tag w">%' + Math.round(FS.campaignFor(id, m.id) * 100) + '</span>' : '') + '</td><td>' + (c ? esc(c.parts.map((p) => p.label === 'tartılı' ? FS.gram(p.g) : p.n + '×' + p.label).join('+')) : '<span class="mute">satılmıyor</span>') + '</td><td class="r">' + (c ? tl(c.cost) : '—') + '</td></tr>'; });
  h += '</tbody></table></div>';
  if (x.leftover > 1) h += '<p class="small mute" style="margin-top:10px">Paketten ' + esc(FS.gram(x.leftover)) + ' artar' + (ING[id].tazelik > 7 ? ', kilerine eklenir.' : '; ' + ING[id].tazelik + ' gün içinde tüketmek ya da dondurmak gerekir.') + '</p>';
  if (x.fresh) h += '<div class="note">Bu ürün ' + ING[id].tazelik + ' günde bozulur ve menünün ikinci yarısında da kullanılıyor. Hafta ortası ' + esc(FS.DAY_NAMES[x.freshDay.getDay()]) + ' günü taze al ya da alır almaz porsiyonlayıp dondur.</div>';
  h += '<div class="section"><h3>Kullanıldığı yerler</h3></div><p class="small">' + x.usedIn.map(esc).join(' · ') + '</p>';
  openSheet(h);
}

// ---------- fiş ----------
const RC_DEMO = {
  market: 'ŞOK', tarih: null, toplam: 0,
  kalemler: [
    { ham: 'TAVUK GOGUS FILETO 1KG', ad: 'Tavuk göğsü fileto 1 kg', ingId: 'tavukgogus', gram: 1000, tutar: 329.9 },
    { ham: 'YUMURTA M 30LU', ad: 'Yumurta 30’lu', ingId: 'yumurta', gram: 1650, tutar: 172.5 },
    { ham: 'SUT Y.YAGLI 1L X2', ad: 'Yarım yağlı süt 1 L × 2', ingId: 'sut', gram: 2000, tutar: 89.9 },
    { ham: 'YOGURT 3KG', ad: 'Yoğurt 3 kg', ingId: 'yogurt', gram: 3000, tutar: 169.5 },
    { ham: 'DOMATES 1,265 KG', ad: 'Domates', ingId: 'domates', gram: 1265, tutar: 63.12 },
    { ham: 'SALATALIK 0,840 KG', ad: 'Salatalık', ingId: 'salatalik', gram: 840, tutar: 45.28 },
    { ham: 'K.MERCIMEK 1KG', ad: 'Kırmızı mercimek 1 kg', ingId: 'kmercimek', gram: 1000, tutar: 49.5 },
    { ham: 'MANDALINA 1,520 KG', ad: 'Mandalina', ingId: 'mandalina', gram: 1520, tutar: 50.01 },
    { ham: 'TAM BUGDAY EKMEK 450G', ad: 'Tam buğday ekmeği', ingId: 'tamekmek', gram: 450, tutar: 39.9 },
    { ham: 'CAMASIR SUYU 2,5L', ad: 'Çamaşır suyu', ingId: null, gram: 0, tutar: 59.9 },
    { ham: 'POSET', ad: 'Poşet', ingId: null, gram: 0, tutar: 0.5 }
  ]
};
async function getSample() { try { if (!window.claude || !window.claude.use) return null; return await window.claude.use('sample'); } catch (e) { return null; } }
function marketId(name) { const n = FS.norm(name).trim(); const m = D.MARKETS.find((x) => FS.norm(x.ad).trim() === n || n.includes(FS.norm(x.ad).trim()) || n.includes(x.id)); return m ? m.id : (n.includes('carrefour') ? 'carrefour' : n.includes('tarim') ? 'tarim' : 'diger'); }
async function onReceiptFile(e) {
  const file = e.target.files && e.target.files[0]; if (!file) return;
  e.target.value = '';
  const spinner = '<div class="empty">' + plateSVG([{ c: '#e9bf5f', w: 1 }], { spin: true, cls: 'pl' }).replace('<svg', '<svg width="90" height="90"') + '<p id="ocrTxt" class="small mute" style="margin-top:10px">Görsel hazırlanıyor…</p><div class="meter" style="max-width:240px;margin:10px auto 0"><i id="ocrBar" style="width:3%"></i></div></div>';
  openSheet(shead('Fiş okunuyor', 'Fotoğraf telefonunda işlenir, hiçbir yere gönderilmez') + spinner);
  // claude.ai içinde açıldıysa Claude'un görsel okumasını kullan, değilse telefonda OCR
  const sample = await getSample();
  let lim = null; try { lim = sample && sample.limits ? await sample.limits() : null; } catch (x) { lim = null; }
  if (sample && lim && lim.images) {
    try {
      const blob = await shrink(file);
      const tx = $('#ocrTxt'); if (tx) tx.textContent = 'Claude fişi okuyor…';
      const catalog = D.INGREDIENTS.map((g) => g.id + ': ' + g.ad).join('\n');
      const prompt = 'Sen Türkiye’deki market fişlerini okuyan bir asistansın. Görseldeki fişi oku ve YALNIZCA geçerli JSON döndür, başka metin yazma.\n' +
        'Şema: {"market":"BİM|A101|ŞOK|Migros|CarrefourSA|Hakmar|Tarım Kredi|Diğer","tarih":"YYYY-AA-GG ya da null","toplam":sayı,"kalemler":[{"ham":"fişteki satır metni","ad":"anlaşılır Türkçe ürün adı","ingId":"aşağıdaki katalogdan kimlik ya da null","gram":toplam gram veya ml (sayı, bilinmiyorsa null),"tutar":satırın ödenen TL tutarı (sayı)}]}\n' +
        'Kurallar: İndirim satırlarını ilgili ürünün tutarından düş. Tartılı ürünlerde (ör. 1,265 KG) gram = kg×1000. “30LU YUMURTA” için gram 1650, 10’lu için 550. 1 L süt 1000. Adetli ürünlerde adet × paket gramajı. Gıda dışı ürünleri ingId null olarak listele. Okunamayan alanları null bırak. Ondalık ayırıcı olarak nokta kullan.\nKatalog:\n' + catalog;
      const res = await sample(prompt, { images: [blob], modelTier: 'default' });
      const txt = res && res.text ? res.text : '';
      const j = JSON.parse(txt.slice(txt.indexOf('{'), txt.lastIndexOf('}') + 1));
      j.ai = true; olay('fis_okundu', { kalem: (j.kalemler || []).length, yz: true }); reviewReceipt(j); return;
    } catch (err) { if (err && err.code === 'rate_limited') { /* telefondaki OCR'a geç */ } }
  }
  if (!window.FSOCR) { $('#sheetBody').innerHTML = shead('Fiş okuyucu yüklenemedi') + '<p>Sayfayı yenileyip tekrar dene.</p>'; return; }
  const ST = { 'loading tesseract core': 'Okuma motoru yükleniyor', 'initializing tesseract': 'Okuma motoru hazırlanıyor', 'loading language traineddata': 'Türkçe dil paketi indiriliyor (yalnızca ilk sefer)', 'initializing api': 'Hazırlanıyor', 'recognizing text': 'Fiş okunuyor' };
  try {
    const text = await FSOCR.recognize(file, (st, pg) => { const tx = $('#ocrTxt'), bar = $('#ocrBar'); if (tx) tx.textContent = (ST[st] || 'Hazırlanıyor') + (st === 'recognizing text' ? ' %' + Math.round(pg * 100) : ''); if (bar) bar.style.width = Math.max(3, Math.round((st === 'recognizing text' ? 0.4 + pg * 0.6 : pg * 0.4) * 100)) + '%'; });
    const j = FSOCR.parseReceipt(text, FS);
    if (!j.kalemler.length) { $('#sheetBody').innerHTML = shead('Fişte ürün satırı bulunamadı') + '<p>Fişi düz bir yüzeye koy, gölge düşmesin, fişin tamamı ve yazılar net görünsün. Uzun fişleri iki parça çekebilirsin.</p><div class="btns"><button class="btn ghost" data-act="rcdemo">Örnek fişle dene</button></div>'; return; }
    j.ocr = true; olay('fis_okundu', { kalem: j.kalemler.length }); reviewReceipt(j);
  } catch (err) {
    const off = !navigator.onLine || /indirilemedi/.test(String(err && err.message));
    $('#sheetBody').innerHTML = shead('Fiş okunamadı') + '<p>' + (off ? 'İlk fiş okumada okuma motoru ve Türkçe dil paketi indirilir (yaklaşık 15 MB), bunun için internet gerekiyor. Sonra internetsiz de çalışır.' : 'Görsel net değil ya da fiş biçimi tanınmadı. Fişi düz bir yüzeye koyup gölgesiz ve tam kadrajlı tekrar çek.') + '</p><div class="btns"><button class="btn ghost" data-act="rcdemo">Örnek fişle dene</button></div>';
  }
}
async function shrink(file) {
  try {
    const bmp = await createImageBitmap(file); const k = Math.min(1, 1600 / Math.max(bmp.width, bmp.height));
    const c = document.createElement('canvas'); c.width = Math.round(bmp.width * k); c.height = Math.round(bmp.height * k);
    c.getContext('2d').drawImage(bmp, 0, 0, c.width, c.height);
    return await new Promise((res) => c.toBlob((b) => res(b || file), 'image/jpeg', 0.85));
  } catch (e) { return file; }
}
function reviewReceipt(j) {
  const lines = (j.kalemler || []).map((k) => {
    let id = k.ingId && ING[k.ingId] ? k.ingId : FS.matchLine((k.ham || '') + ' ' + (k.ad || ''));
    const g = Number(k.gram) || 0;
    return { ham: String(k.ham || k.ad || ''), ad: String(k.ad || k.ham || ''), ingId: id || null, g, tutar: Math.max(0, Number(k.tutar) || 0), on: true };
  });
  const toplam = Number(j.toplam) || lines.reduce((s, l) => s + l.tutar, 0);
  const mid = MK[j.market] ? j.market : marketId(j.market || '');
  pendingReceipt = { market: mid, marketAd: String(j.marketAd || (MK[mid] ? MK[mid].ad : j.market || '')), tarih: /^\d{4}-\d\d-\d\d$/.test(j.tarih || '') ? j.tarih : todayISO(), toplam, lines, ai: !!j.ai, ocr: !!j.ocr, ornek: !!j.ornek };
  drawReview();
}
function drawReview() {
  const p = pendingReceipt;
  let h = shead(p.ornek ? 'Örnek fiş okundu' : 'Fiş okundu, kontrol et', esc(p.marketAd || (MK[p.market] ? MK[p.market].ad : 'Market')) + ' · ' + esc(shortDate(p.tarih)) + (p.ocr ? ' · telefonda okundu' : p.ai ? ' · Claude okudu' : ''));
  const sumL = p.lines.reduce((t, l) => t + (l.on ? l.tutar : 0), 0);
  if (p.toplam && Math.abs(sumL - p.toplam) > Math.max(1, p.toplam * 0.01)) h += '<div class="warn">Fişin toplamı ' + tl(p.toplam) + ', okunan kalemlerin toplamı ' + tl(sumL) + '. Farkı bulmak için tutarları kontrol et.</div>';
  h += '<div class="receipt" style="margin-top:0">';
  p.lines.forEach((l, i) => { h += '<div class="rl"><span>' + esc(l.ham) + '</span><span>' + tl(l.tutar) + '</span></div>'; });
  h += '<hr><div class="rl tot"><span>TOPLAM</span><span>' + tl(p.toplam) + '</span></div></div>';
  h += '<p class="small mute">Eşleşmeyi, gramı ve tutarı düzelt; gıda olmayanlar harcamaya “gıda dışı” olarak yazılır.</p>';
  const opts = '<option value="">Gıda dışı / eşleşme yok</option>' + D.INGREDIENTS.slice().sort((a, b) => a.ad.localeCompare(b.ad, 'tr')).map((g) => '<option value="' + g.id + '">' + esc(g.ad) + '</option>').join('');
  p.lines.forEach((l, i) => {
    h += '<div style="border-top:1px solid var(--line);padding:10px 0"><div class="between"><label class="row small" style="gap:8px"><input type="checkbox" data-rc="on" data-i="' + i + '"' + (l.on ? ' checked' : '') + ' style="width:20px;height:20px;accent-color:var(--green)"><b>' + esc(l.ad) + '</b></label><span class="tiny mute">gram · ₺</span></div>' +
      '<div class="grid3" style="margin-top:8px;grid-template-columns:minmax(0,1.7fr) minmax(0,1fr) minmax(0,1fr)"><select class="in" data-rc="ing" data-i="' + i + '" aria-label="Katalog eşleşmesi">' + opts.replace('value="' + (l.ingId || '') + '"', 'value="' + (l.ingId || '') + '" selected') + '</select><input class="in" type="number" inputmode="numeric" min="0" step="10" data-rc="g" data-i="' + i + '" value="' + Math.round(l.g) + '" aria-label="Gram"><input class="in" type="number" inputmode="decimal" min="0" step="0.01" data-rc="t" data-i="' + i + '" value="' + l.tutar.toFixed(2) + '" aria-label="Tutar (TL)"></div></div>';
  });
  const food = p.lines.filter((l) => l.on && l.ingId && l.g > 0).length;
  h += '<div class="btns" style="position:sticky;bottom:-20px;background:var(--bg);padding:10px 0"><button class="btn block" data-act="rcok">' + food + ' ürünü kilere ekle, ' + tl0(p.lines.filter((l) => l.on).reduce((s, l) => s + l.tutar, 0)) + ' harcama yaz</button></div>';
  $('#sheet').hidden = false; $('#sheetBody').innerHTML = h;
}
function confirmReceipt() {
  const p = pendingReceipt; if (!p) return;
  const kalemler = []; let learned = 0, added = 0; const dogrulanan = [];
  p.lines.filter((l) => l.on).forEach((l) => {
    kalemler.push({ ad: l.ad, ingId: l.ingId, g: l.g, tutar: l.tutar });
    if (l.ingId && l.g > 0) {
      FS.addToPantry(S, l.ingId, l.g, p.tarih); added++;
      if (p.market !== 'diger' && l.tutar > 0) {
        const perKg = l.tutar / l.g * 1000; const ref = FS.unitPrice(l.ingId, D.MARKETS.map((m) => m.id)) * 1000;
        if (perKg > ref * 0.4 && perKg < ref * 2.5) { S.fiyatlar[l.ingId] = S.fiyatlar[l.ingId] || {}; S.fiyatlar[l.ingId][p.market] = Math.round(perKg * 100) / 100; S.fiyatKaynak.push({ ing: l.ingId, m: p.market, perKg: Math.round(perKg * 100) / 100, t: p.tarih }); learned++; dogrulanan.push({ ingId: l.ingId, g: l.g, tutar: l.tutar }); }
      }
    }
  });
  S.fisler.push({ id: 'f' + Date.now(), market: p.market, tarih: p.tarih, toplam: Math.round(kalemler.reduce((s, k) => s + k.tutar, 0) * 100) / 100, kalemler, ai: p.ai, ocr: p.ocr, ornek: p.ornek });
  pendingReceipt = null; save(); closeSheet(); render();
  toast(added + ' ürün kilere eklendi · ' + learned + ' fiyat güncellendi · liste yeniden hesaplandı');
  // ortak havuz: yalnızca gerçek fişler (örnek fiş değil), bilinen market ve doğrulanan fiyatlar
  if (!p.ornek && MK[p.market] && dogrulanan.length && window.FSHAVUZ && FSHAVUZ.acik()) {
    const hv = FSHAVUZ.durum(S);
    if (hv.onay === true) { FSHAVUZ.kuyrugaEkle(S, p.market, p.tarih, dogrulanan); save(); havuzSync(true); }
    else if (hv.onay === null) { havuzBekleyen = { market: p.market, tarih: p.tarih, kalemler: dogrulanan }; setTimeout(sHavuzOnay, 900); }
  }
}

// ---------- ortak fiyat havuzu ----------
function sHavuzOnay() {
  const n = havuzBekleyen ? havuzBekleyen.kalemler.length : 0;
  let h = shead('Fiyatları paylaşalım mı?', 'Ortak fiyat havuzu');
  h += '<p class="small">' + (n ? 'Bu fişteki ' + n + ' ürünün fiyatını' : 'Okuttuğun fişlerdeki fiyatları') + ' ortak havuza gönderirsen herkesin menüsü ve listesi tahmini değil, gerçek kasa fiyatlarıyla hesaplanır. Ortak fiyatları görmek için paylaşman gerekmez.</p>';
  h += '<div class="card" style="margin-top:12px"><h3>Gönderilenler</h3><p class="small" style="margin-top:6px">Market (ör. BİM), ürün türü (ör. yumurta), gram, tutar, fiş tarihi ve bu telefona özel rastgele bir kod. Kod adınla ya da numaranla bağlantılı değil; aynı fişin iki kez sayılmaması için var.</p></div>';
  h += '<div class="card" style="margin-top:10px"><h3>Gönderilmeyenler</h3><p class="small" style="margin-top:6px">Fişin fotoğrafı ve metni, adın, konumun, kart bilgin, kilon, sağlık ve profil bilgilerin.</p></div>';
  h += '<p class="tiny mute" style="margin-top:10px">İstediğin zaman Ayarlar’dan kapatabilirsin. Gönderilen fiyatlar 180 gün sonra silinir. Ayrıntılar <a href="gizlilik.html" target="_blank" rel="noopener" style="color:var(--green)">gizlilik politikasında</a>.</p>';
  h += '<div class="btns"><button class="btn" data-act="havuzevet">Paylaş</button><button class="btn line" data-act="havuzhayir">Şimdi değil</button></div>';
  openSheet(h);
}
function havuzSync(zorla) {
  if (!window.FSHAVUZ || !FSHAVUZ.acik() || !S || !S.onboarded) return;
  FSHAVUZ.durum(S);
  FSHAVUZ.gonder(S).then((r) => { if (r.n) save(); return FSHAVUZ.cek(S, zorla || r.n > 0); })
    .then((ok) => { if (ok) { save(); if ($('#sheet').hidden) render(); } }).catch(() => { /* sonra yeniden denenir */ });
}
// Market Fiyatı (TÜBİTAK) verisi: GitHub'daki günlük iş fiyatlar.json'u yazar; burada okunur
let resmiSon = 0;
function resmiYukle(sessiz) {
  if (!S || window.claude || !/^https?:$/.test(location.protocol) || Date.now() - resmiSon < 30 * 60 * 1000) return Promise.resolve(false);
  resmiSon = Date.now();
  return fetch('fiyatlar.json', { cache: 'no-cache' }).then((r) => (r.ok ? r.json() : null)).then((j) => {
    if (!j || !j.fiyat || typeof j.fiyat !== 'object' || !/^\d{4}-\d\d-\d\d$/.test(j.guncelleme || '')) return false;
    if (S.resmi && S.resmi.guncelleme === j.guncelleme && S.resmi.konum === String(j.konum || '').slice(0, 40)) return false;
    const f = {};
    for (const id in j.fiyat) {
      if (!ING[id] || !j.fiyat[id] || typeof j.fiyat[id] !== 'object') continue;
      for (const m in j.fiyat[id]) { if (!MK[m]) continue; const v = j.fiyat[id][m]; const kg = Number(v && v.kg); if (kg > 0 && kg < 100000) (f[id] = f[id] || {})[m] = { kg: Math.round(kg * 100) / 100, urun: String((v && v.urun) || '').slice(0, 80) }; }
    }
    S.resmi = { kaynak: String(j.kaynak || 'Market Fiyatı').slice(0, 120), guncelleme: j.guncelleme, konum: String(j.konum || '').slice(0, 40), fiyat: f };
    save(); if (!sessiz && $('#sheet').hidden) render();
    return true;
  }).catch(() => false);
}
function kaynakEtiket(src) {
  if (src.tip === 'resmi') return 'Market Fiyatı · ' + shortDate(src.son) + (src.urun ? ' · ' + src.urun : '');
  if (src.tip === 'fis') return 'senin fişin';
  if (src.tip === 'havuz') return 'ortak havuz · ' + src.fis + ' fiş';
  return 'tahmini';
}

// ---------- kiler ----------
function sPantryEdit(id) {
  const x = S.kiler[id]; const g = ING[id];
  openSheet(shead(esc(g.ad), x && x.skt ? 'Son tüketim tahmini ' + esc(shortDate(x.skt)) : '') + '<label class="f"><span>Miktar (gram / ml)</span><input class="in" id="pg" type="number" inputmode="numeric" min="0" step="10" value="' + Math.round(x ? x.g : 0) + '"></label><div class="btns"><button class="btn" data-act="psave" data-v="' + id + '">Kaydet</button><button class="btn line" data-act="pdel" data-v="' + id + '">Kilerden çıkar</button></div>');
}
function sPantryAdd() {
  const opts = D.INGREDIENTS.slice().sort((a, b) => a.ad.localeCompare(b.ad, 'tr')).map((g) => '<option value="' + g.id + '">' + esc(g.ad) + '</option>').join('');
  openSheet(shead('Kilere ekle') + '<label class="f"><span>Ürün</span><select class="in" id="pid">' + opts + '</select></label><label class="f"><span>Miktar (gram / ml)</span><input class="in" id="pg" type="number" inputmode="numeric" min="0" step="10" value="500"></label><div class="btns"><button class="btn" data-act="padd2">Ekle</button></div>');
}
function sCook() {
  const list = FS.cookable(S, 0.6).filter((r) => !r.s.includes('S') || r.s.length > 1).slice(0, 10);
  let h = shead('Evdekilerle ne pişer?', 'Kilerinle en az %60’ı karşılanan tarifler');
  if (!list.length) h += '<div class="empty">Kilerin şu an tarif çıkaracak kadar dolu değil.</div>';
  list.forEach((r) => { h += '<div class="opt" style="cursor:default"><div class="between"><b>' + esc(r.ad) + '</b><span class="num">%' + n0(r.cover * 100) + '</span></div><span>' + (r.missing.length ? 'Eksik: ' + esc(r.missing.join(', ')) : 'Hepsi kilerde') + ' · ' + r.d + ' dk</span></div>'; });
  if (window.claude && window.claude.use) h += '<div class="card wheat" style="margin-top:12px"><h3>Claude’a sor</h3><p class="small" style="margin-top:4px">Kilerindekilerle, kataloğumuzda olmayan yeni bir tarif fikri iste.</p><button class="btn sm" style="margin-top:10px" data-act="cookai">Tarif fikri iste</button><div id="aiout"></div></div>';
  openSheet(h);
}
async function cookAI() {
  const out = $('#aiout'); if (!out) return;
  const sample = await getSample();
  if (!sample) { out.innerHTML = '<p class="small mute" style="margin-top:8px">Bu görünümde yapay zekâ kapalı. claude.ai üzerinden açınca çalışır.</p>'; return; }
  out.innerHTML = '<p class="small mute" style="margin-top:8px">Düşünüyor…</p>';
  const items = Object.entries(S.kiler).filter(([id]) => ING[id] && ING[id].r !== 'baharat').map(([id, x]) => ING[id].ad + ' ' + Math.round(x.g) + ' g').join(', ');
  const prompt = 'Türk ev mutfağı için, şu kiler malzemeleriyle yapılabilecek, sağlıklı ve ekonomik TEK bir tarif öner: ' + items + '. Tuz ve temel baharatlar var say. Kişi hedefi günlük ' + FS.targets(S.profil).kcal + ' kcal. YALNIZCA JSON döndür: {"ad":"","dakika":sayı,"porsiyon":sayı,"kcalPorsiyon":sayı,"malzemeler":["miktar + malzeme"],"adimlar":["kısa adım"]}';
  try {
    const res = await sample(prompt, { modelTier: 'quick', onText: () => {} });
    const t = res.text || ''; const j = JSON.parse(t.slice(t.indexOf('{'), t.lastIndexOf('}') + 1));
    out.innerHTML = '<h3 style="margin-top:12px">' + esc(j.ad) + '</h3><p class="small mute">' + esc(j.dakika) + ' dk · ' + esc(j.porsiyon) + ' porsiyon · porsiyonu yaklaşık ' + esc(j.kcalPorsiyon) + ' kcal</p><ul class="small">' + (j.malzemeler || []).map((x) => '<li>' + esc(x) + '</li>').join('') + '</ul><ol class="stepsl small">' + (j.adimlar || []).map((x) => '<li>' + esc(x) + '</li>').join('') + '</ol><p class="tiny mute">Yapay zekâ önerisidir; kalori değeri kabadır.</p>';
  } catch (err) { out.innerHTML = '<p class="small mute" style="margin-top:8px">' + (err && err.code === 'rate_limited' ? 'Çok fazla istek; biraz sonra dene.' : 'Öneri alınamadı.') + '</p>'; }
}

// ---------- ayarlar ----------
function sSettings() {
  const p = S.profil, t = S.tercih;
  const sel = (id, opts, v) => '<select class="in" id="' + id + '">' + opts.map(([k, l]) => '<option value="' + k + '"' + (String(k) === String(v) ? ' selected' : '') + '>' + esc(l) + '</option>').join('') + '</select>';
  let h = shead('Profil ve ayarlar');
  h += '<h3>Sen</h3><div class="grid2"><label class="f"><span>Adın</span><input class="in" id="s_ad" value="' + esc(p.ad) + '"></label><label class="f"><span>Cinsiyet</span>' + sel('s_cins', [['k', 'Kadın'], ['e', 'Erkek']], p.cinsiyet) + '</label></div>';
  h += '<div class="grid3"><label class="f"><span>Yaş</span><input class="in" id="s_yas" type="number" inputmode="numeric" value="' + p.yas + '"></label><label class="f"><span>Boy (cm)</span><input class="in" id="s_boy" type="number" inputmode="numeric" value="' + p.boy + '"></label><label class="f"><span>Kilo (kg)</span><input class="in" id="s_kilo" type="number" inputmode="decimal" step="0.1" value="' + p.kilo + '"></label></div>';
  h += '<div class="grid2"><label class="f"><span>Hareket</span>' + sel('s_akt', FS.ACT.map((a) => [a.v, a.ad]), p.aktivite) + '</label><label class="f"><span>Hedef</span>' + sel('s_hedef', [['ver', 'Kilo vermek'], ['koru', 'Kilomu korumak'], ['al', 'Kas yapmak']], p.hedef) + '</label></div>';
  h += '<div class="grid2"><label class="f"><span>Mod</span>' + sel('s_mod', [['butce', 'Bütçe'], ['dengeli', 'Dengeli'], ['sporcu', 'Sporcu']], p.mod) + '</label><label class="f"><span>Hedef kilo</span><input class="in" id="s_hk" type="number" inputmode="decimal" step="0.5" value="' + (p.hedefKilo || '') + '"></label></div>';
  h += '<label class="toggle"><span>Hamileyim ya da emziriyorum</span><input type="checkbox" id="s_geb"' + (p.gebelik ? ' checked' : '') + '></label><label class="toggle"><span>Kronik bir sağlık durumum var (diyabet, böbrek, kalp vb.)</span><input type="checkbox" id="s_kr"' + (p.kronik ? ' checked' : '') + '></label>';
  h += '<h3 style="margin-top:18px">Hane</h3><div id="s_hane">' + (S.hane || []).slice(1).map((m, i) => memberRow(m, i + 1)).join('') + '</div><button class="btn sm ghost" data-act="maddset" style="margin-top:8px">Kişi ekle</button>';
  h += '<h3 style="margin-top:18px">Bütçe ve marketler</h3><label class="f"><span>Haftalık mutfak bütçesi: <b id="s_bv">' + tl0(S.butce) + '</b></span><input type="range" id="s_butce" min="400" max="20000" step="50" value="' + S.butce + '"></label>';
  h += '<label class="f"><span>Bütçeyi neye göre tutalım?</span>' + sel('s_btip', [['kasa', 'Bu hafta kasada ödeyeceğim'], ['ortalama', 'Uzun vadede haftalık ortalama']], S.butceTipi) + '</label>';
  h += '<div class="chips" id="s_mk">' + D.MARKETS.map((m) => '<button class="chip" data-act="mk" data-v="' + m.id + '" aria-pressed="' + S.marketler.includes(m.id) + '">' + esc(m.ad) + '</button>').join('') + '</div>';
  h += '<h3 style="margin-top:18px">Tercihler</h3><div class="grid2"><label class="f"><span>Beslenme</span>' + sel('s_diyet', [['hepsi', 'Her şeyi yerim'], ['vejetaryen', 'Vejetaryen'], ['vegan', 'Vegan']], t.diyet) + '</label><label class="f"><span>Pişirme yağı</span>' + sel('s_yag', [['aycicek', 'Ayçiçek (ucuz)'], ['zeytin', 'Hep zeytinyağı']], t.pisirmeYagi) + '</label></div>';
  h += '<label class="toggle"><span>Balık yemem</span><input type="checkbox" id="s_bal"' + (t.balikYok ? ' checked' : '') + '></label><label class="toggle"><span>Kırmızı et yemem</span><input type="checkbox" id="s_kir"' + (t.kirmiziYok ? ' checked' : '') + '></label>';
  h += '<div class="grid3"><label class="f"><span>Çay (bardak/gün)</span><input class="in" id="s_cay" type="number" min="0" max="20" value="' + (t.cay || 0) + '"></label><label class="f"><span>Bardak başı şeker</span><input class="in" id="s_sek" type="number" min="0" max="5" value="' + (t.seker || 0) + '"></label><label class="f"><span>İçme suyu</span>' + sel('s_su', [['musluk', 'Arıtma'], ['pet', '5 L pet'], ['damacana', 'Damacana']], t.su) + '</label></div>';
  h += '<label class="f"><span>Hafta içi en fazla pişirme süresi</span>' + sel('s_dk', [[0, 'Sınır yok'], [20, '20 dakika'], [30, '30 dakika'], [45, '45 dakika']], t.maxDakika || 0) + '</label>';
  SD = JSON.parse(JSON.stringify({ ogunler: t.ogunler || {}, ogleTip: t.ogleTip || 'sicak', araTip: t.araTip || 'farketmez', ekipman: t.ekipman || { firin: true, airfryer: false, blender: true, duduklu: true }, stil: t.stil || {}, sevmem: t.sevmem || [], istemem: t.istemem || [], diyet: t.diyet, balikYok: t.balikYok, kirmiziYok: t.kirmiziYok, alerji: t.alerji || [] }));
  h += '<h3 style="margin-top:18px">Öğünler</h3>' + ogunHTML(SD, 'st', fullRep().target);
  h += '<h3 style="margin-top:18px">Mutfağında neler var?</h3>' + mutfakHTML(SD, 'st');
  h += '<h3 style="margin-top:18px">Tarz tercihlerin</h3><p class="tiny mute" style="margin-top:4px">Dokundukça değişir: ♥ severim, ✕ daha az, boş fark etmez.</p><div class="chips" style="margin-top:8px">' + stilKartlari(SD).map((x) => stilChip(x, +(SD.stil[x.id] || 0), 'st')).join('') + '</div>';
  h += sevmemHTML(SD, 'st');
  if (SD.istemem.length) h += '<h3 style="margin-top:18px">Gizlediğin tarifler</h3>' + SD.istemem.filter((id) => REC[id]).map((id) => '<div class="ing"><i style="background:var(--line)"></i><span>' + esc(REC[id].ad) + '</span><button class="link" data-act="gizgerial" data-v="' + id + '">Geri al</button></div>').join('');
  h += '<div class="btns"><button class="btn block" data-act="setsave">Kaydet ve menüyü yenile</button></div>';
  h += '<h3 style="margin-top:22px">Antrenman</h3><p class="small mute" style="margin-top:6px">' + (spOn() ? esc(YER_AD[spN().yer]) + ' · haftada ' + spN().gunler.length + ' gün · ' + spN().sure + ' dk' : 'Antrenman planı kapalı.') + '</p><div class="btns"><button class="btn line sm" data-act="spayar">Antrenman ayarları</button></div>';
  if (window.FSHAVUZ && FSHAVUZ.acik()) {
    const o = FSHAVUZ.ozet(S);
    h += '<h3 style="margin-top:22px">Ortak fiyat havuzu</h3><p class="small mute" style="margin-top:6px">' + (o.fiyat ? 'Havuzda ' + o.fiyat + ' ürün-market fiyatı var (' + o.fis + ' fiş)' + (o.cekildi ? ', son güncelleme ' + esc(new Date(o.cekildi).toLocaleString('tr-TR', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' })) : '') + '.' : 'Havuzda henüz fiyat yok.') + ' ' + (o.onay === true ? 'Fişlerindeki fiyatlar paylaşılıyor; şimdiye kadar ' + o.gonderilen + ' fiyat gönderdin' + (o.bekleyen ? ', ' + o.bekleyen + ' tanesi internet bekliyor' : '') + '.' : 'Fişlerindeki fiyatlar paylaşılmıyor.') + '</p>';
    h += '<div class="btns"><button class="btn line sm" data-act="' + (o.onay === true ? 'havuzkapat' : 'havuzac') + '">' + (o.onay === true ? 'Paylaşımı kapat' : 'Fiyatlarımı paylaş') + '</button><button class="btn line sm" data-act="havuzcek">Fiyatları şimdi güncelle</button></div>';
    if (S.havuz && S.havuz.cihaz) h += '<p class="tiny mute" style="margin-top:6px">Telefon kodun: ' + esc(S.havuz.cihaz.slice(0, 8)) + '. Gönderdiğin fiyatların silinmesini istersen bu kodla bize yaz.</p>';
  }
  h += '<h3 style="margin-top:22px">Veri ve gizlilik</h3><p class="small mute" style="margin-top:6px">Kilo, boy ve sağlık bilgilerin KVKK’ya göre özel nitelikli kişisel veridir. FitSepet bunları yalnızca bu telefonda saklar; hesap yok. Fiş fotoğrafı da telefonda okunur. Bunlar hiçbir sunucuya gitmez. Dışarı çıkabilen tek şeyler: uygulama hata verirse teknik hata raporu, izin verirsen anonim kullanım istatistiği ve (açtıysan) fişlerindeki ürün fiyatları; hiçbirinde adın, ölçülerin ya da sağlık bilgin yoktur. Telefon değiştirirken yedeği indirip yeni telefonda geri yükle.</p>';
  if (window.FSIZ && FSIZ.canli) {
    const iz = FSIZ.izin();
    h += '<label class="toggle"><span>Hata raporlarını gönder<br><span class="tiny mute">Uygulama hata verirse teknik ayrıntı (hangi ekranda, hangi satırda) bize gelir; kişisel bilgi gelmez.</span></span><input type="checkbox" data-izin="hata"' + (iz.hata ? ' checked' : '') + '></label>';
    h += '<label class="toggle"><span>Anonim kullanım istatistiği<br><span class="tiny mute">Hangi ekranların kullanıldığı; adın, kilon, sağlık, bütçe ve fiş bilgilerin gönderilmez.</span></span><input type="checkbox" data-izin="istatistik"' + (iz.istatistik ? ' checked' : '') + '></label>';
  }
  h += '<div class="btns"><button class="btn line sm" data-act="backup">Yedeği indir</button><label class="btn line sm" for="restoreFile">Yedekten geri yükle<input id="restoreFile" class="sr" type="file" accept="application/json,.json"></label><button class="btn line sm" data-act="demo">Örnek profili yükle</button><button class="btn tomato sm" data-act="wipe">Tüm verimi sil</button></div>';
  h += '<p class="tiny mute" style="margin-top:14px">FitSepet · sürüm ' + SURUM + ' (' + SURUM_TARIH + ') · <a href="gizlilik.html" target="_blank" rel="noopener" style="color:var(--green)">Gizlilik politikası</a></p>';
  openSheet(h);
}
function memberRow(m, i) {
  return '<div class="card plain" data-mem="' + i + '" style="padding:10px 12px"><div class="grid3"><label class="f" style="margin:4px 0"><span>Ad</span><input class="in" data-m="ad" value="' + esc(m.ad || '') + '"></label><label class="f" style="margin:4px 0"><span>Yaş</span><input class="in" data-m="yas" type="number" value="' + (m.yas || 30) + '"></label><label class="f" style="margin:4px 0"><span>Cinsiyet</span><select class="in" data-m="cinsiyet"><option value="k"' + (m.cinsiyet === 'k' ? ' selected' : '') + '>Kadın</option><option value="e"' + (m.cinsiyet === 'e' ? ' selected' : '') + '>Erkek</option></select></label></div><div class="grid3"><label class="f" style="margin:4px 0"><span>Boy</span><input class="in" data-m="boy" type="number" value="' + (m.boy || 165) + '"></label><label class="f" style="margin:4px 0"><span>Kilo</span><input class="in" data-m="kilo" type="number" value="' + (m.kilo || 65) + '"></label><label class="f" style="margin:4px 0"><span>Hedef</span><select class="in" data-m="hedef"><option value="koru">Koru</option><option value="ver"' + (m.hedef === 'ver' ? ' selected' : '') + '>Ver</option><option value="al"' + (m.hedef === 'al' ? ' selected' : '') + '>Kas</option></select></label></div><button class="link" data-act="mdel" data-v="' + i + '">Çıkar</button></div>';
}
function readMembers(root) {
  return [...root.querySelectorAll('[data-mem]')].map((el) => {
    const g = (k) => el.querySelector('[data-m="' + k + '"]').value; const yas = +g('yas') || 30;
    return { ad: g('ad') || 'Üye', yas, cinsiyet: g('cinsiyet'), boy: +g('boy') || 165, kilo: +g('kilo') || 65, hedef: g('hedef'), aktivite: 1.375, cocuk: yas < 18 };
  });
}
function saveSettings() {
  const v = (id) => $('#' + id).value, c = (id) => $('#' + id).checked;
  const p = S.profil;
  Object.assign(p, { ad: v('s_ad') || p.ad, cinsiyet: v('s_cins'), yas: +v('s_yas') || p.yas, boy: +v('s_boy') || p.boy, kilo: +v('s_kilo') || p.kilo, aktivite: +v('s_akt'), hedef: v('s_hedef'), mod: v('s_mod'), hedefKilo: +v('s_hk') || null, gebelik: c('s_geb'), kronik: c('s_kr') });
  if (p.yas < 18) { toast('FitSepet 18 yaş ve üstü içindir.'); return; }
  S.hane = [p, ...readMembers($('#s_hane'))];
  S.butce = +v('s_butce'); S.butceTipi = v('s_btip');
  Object.assign(S.tercih, { diyet: v('s_diyet'), pisirmeYagi: v('s_yag'), balikYok: c('s_bal'), kirmiziYok: c('s_kir'), cay: +v('s_cay') || 0, seker: +v('s_sek') || 0, su: v('s_su'), maxDakika: +v('s_dk') || 0 });
  if (SD) Object.assign(S.tercih, { ogunler: SD.ogunler, ogleTip: SD.ogleTip, araTip: SD.araTip, ekipman: SD.ekipman, stil: SD.stil, sevmem: SD.sevmem, istemem: SD.istemem });
  const mk = [...document.querySelectorAll('#s_mk .chip[aria-pressed=true]')].map((b) => b.dataset.v);
  S.marketler = mk.length ? mk : ['bim', 'a101'];
  S.ornek = false; closeSheet(); save(); genPlan(() => render(), { keepLocks: false });
}

// ---------- kilo ----------
function sWeight() { openSheet(shead('Tartıldım') + '<label class="f"><span>Bugünkü kilon (kg)</span><input class="in" id="wkg" type="number" inputmode="decimal" step="0.1" value="' + S.profil.kilo + '"></label><div class="btns"><button class="btn" data-act="wsave">Kaydet</button></div><p class="tiny mute" style="margin-top:8px">Haftada bir, sabah aç karnına tartılmak en tutarlı sonucu verir.</p>'); }

// ---------- diyetisyen ----------
function dietText(not) {
  const R = fullRep(); const p = S.profil; const t = S.tercih;
  let x = 'FitSepet planım\n\n' + (p.ad || '') + ', ' + p.yas + ' yaş, ' + p.boy + ' cm, ' + n1(p.kilo) + ' kg\n';
  x += 'Günlük hedef: ' + n0(R.target) + ' kcal, ' + n0(R.ptarget) + ' g protein\n';
  x += 'Beslenme: ' + ({ hepsi: 'her şey', vejetaryen: 'vejetaryen', vegan: 'vegan' }[t.diyet] || t.diyet) + (t.alerji && t.alerji.length ? ' · alerji: ' + t.alerji.join(', ') : '') + '\n';
  x += 'Haftalık mutfak bütçesi: ' + tl0(S.butce) + '\n';
  if (not) x += '\nNotum: ' + not + '\n';
  R.days.forEach((d) => {
    x += '\n' + FS.DAY_SHORT[d.date.getDay()] + ' ' + d.date.getDate() + ' · ' + n0(d.meals.reduce((s, m) => s + m.kcal, 0)) + ' kcal\n';
    d.meals.forEach((m) => { x += '- ' + m.slotAd + ': ' + m.ad + ' (' + n0(m.kcal) + ' kcal, ' + n0(m.p) + ' g protein) — ' + m.ing.map((i) => ING[i.id].ad + ' ' + FS.qty(i.id, i.g)).join(', ') + '\n'; });
  });
  return x + '\nMiktarlar tek kişilik porsiyondur. Besin değerleri yaklaşıktır.';
}
function sDiet() {
  const R = fullRep();
  let h = shead('Diyetisyeninle paylaş', 'Plan özetini sen gönderirsin');
  h += '<p class="small">Hedeflerin, tercihlerin ve 7 günlük menün gramajlarıyla bir metne dönüşür; WhatsApp, e-posta ya da istediğin uygulamayla diyetisyenine gönderirsin. FitSepet bu bilgileri kimseye kendisi göndermez.</p>';
  h += '<div class="card" style="margin-top:12px"><h3>Metinde olacaklar</h3><div class="kv" style="margin-top:8px"><span>Kişi</span><span>' + esc(S.profil.ad) + ', ' + S.profil.yas + '</span><span>Hedef</span><span>' + n0(R.target) + ' kcal · ' + n0(R.ptarget) + ' g protein</span><span>Menü</span><span>7 gün, ' + R.days.reduce((s, d) => s + d.meals.length, 0) + ' öğün</span><span>Bütçe</span><span>' + tl0(S.butce) + '/hafta</span></div></div>';
  h += '<label class="f"><span>Diyetisyene notun (isteğe bağlı)</span><textarea class="in" id="dnot" rows="3" placeholder="Örn. akşamları geç yiyorum, laktoza hassasım"></textarea></label><div class="btns"><button class="btn" data-act="diyetok">Paylaş</button><button class="btn line" data-act="diyetkopya">Kopyala</button></div>';
  openSheet(h);
}

// ---------- antrenman ----------
let sporGun = null; let spDraft = null; let PL = null;
const YER_AD = { salon: 'Spor salonu', ev: 'Evde', karma: 'Karma' };
const IC_DUMBBELL = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M3 9v6M6 7v10M18 7v10M21 9v6M6 12h12"/></svg>';
function spOn() { return !!(S && S.spor && S.spor.aktif); }
// Antrenman günlerinde menüye eklenecek kalori: kilo verirken yakılanın yarısı, korurken dörtte üçü, kas yaparken tamamı
function syncEk() {
  if (!S || !S.baslangic) return false;
  const eski = JSON.stringify(S.antrenmanEk || null); let v = null;
  if (spOn() && window.FSEX) {
    const pay = { ver: 0.5, koru: 0.75, al: 1 }[S.profil.hedef] || 0.75; v = [];
    for (let d = 0; d < 7; d++) { const t = iso(FS.addDays(parseISO(S.baslangic), d)); const s = FSEX.session(spN(), S.profil, t); v.push(s ? Math.round(s.kcal * pay / 10) * 10 : 0); }
    if (v.every((x) => !x)) v = null;
  }
  S.antrenmanEk = v; return JSON.stringify(v) !== eski;
}
function spN() { return FSEX.norm(S.spor); }
function mondayOf(isoS) { const d = parseISO(isoS); d.setDate(d.getDate() - ((d.getDay() + 6) % 7)); return iso(d); }
function spDone(t) { return ((S.spor && S.spor.kayit) || []).find((k) => k.t === t); }
function fxBox(id, cls, off) { return '<div class="' + (cls || 'exfx') + '" data-fx="' + id + '"' + (off ? ' data-off="' + off + '"' : '') + ' aria-hidden="' + (cls === 'exfx' ? 'true' : 'false') + '"></div>'; }
function exRow(it, tarih, i) {
  const e = FSEX.EXI[it.ex]; const ds = it.destek && FSEX.DESTEK[it.destek]; const vg = it.vurgu && FSEX.HEDEF_BOLGE[it.vurgu];
  const rozet = ds ? '<span class="tag sky">' + esc(ds.kisa) + '</span>' : vg ? '<span class="tag g">Hedef: ' + esc(vg.ad) + '</span>' : '';
  return '<div class="exrow' + (ds ? ' destek' : '') + '">' + fxBox(it.ex, 'exfx', i * 370) + '<button class="open" data-act="ex" data-v="' + it.ex + '" data-s="' + it.slot + '" data-d="' + tarih + '"><div class="nm">' + esc(e.ad) + '</div><div class="meta">' + esc(FSEX.dozMetni(it)) + (it.din ? ' · ' + it.din + ' sn dinlenme' : '') + '</div><div class="kas">' + rozet + '<span>' + esc(FSEX.kasMetni(e)) + '</span></div></button>' +
    (tarih ? '<button class="iconbtn" data-act="exswap" data-s="' + it.slot + '" data-d="' + tarih + '" aria-label="' + esc(e.ad) + ' hareketini değiştir">' + IC.swap + '</button>' : '') + '</div>';
}
function sporKurKart() {
  return '<div class="card"><h3>Spor nerede?</h3><p class="small mute" style="margin-top:6px">Seçimine göre haftalık antrenman planı ve animasyonlu hareketler hazırlanır. Sonra istediğin zaman değiştirebilirsin.</p>' +
    [['salon', 'Spor salonunda', 'Makine ve serbest ağırlıklarla'], ['ev', 'Evde', 'Ekipmansız; dambılın varsa onunla'], ['karma', 'İkisi de (karma)', 'Bazı günler salon, bazı günler ev']].map(([k, l, a]) => '<button class="opt" data-act="spkur" data-v="' + k + '"><b>' + esc(l) + '</b><span>' + esc(a) + '</span></button>').join('') + '</div>';
}
function vSpor() {
  if (!spOn()) return headerHTML('Antrenman', 'Salonda, evde ya da ikisi birden') + sporKurKart();
  const sp = spN(); const today = todayISO(); if (!sporGun) sporGun = today;
  const week = FSEX.hafta(sp, S.profil, mondayOf(today));
  if (!week.some((d) => d.tarih === sporGun)) sporGun = today;
  const plan = week.filter((d) => d.s).length, yap = week.filter((d) => d.s && spDone(d.tarih)).length;
  let h = headerHTML('Antrenman', esc(YER_AD[sp.yer]) + ' · haftada ' + sp.gunler.length + ' gün · ' + sp.sure + ' dk');
  h += '<div class="scroller" role="group" aria-label="Antrenman günleri">';
  week.forEach((d) => {
    const dn = spDone(d.tarih); const lab = d.s ? (dn ? '✓' : d.s.yer === 'salon' ? 'Salon' : 'Ev') : 'Dinlen';
    h += '<button class="daychip' + (d.tarih === today ? ' today' : '') + (d.s ? '' : ' rest') + '" data-act="spgun" data-v="' + d.tarih + '" aria-pressed="' + (d.tarih === sporGun) + '">' + esc(FSEX.GUN[d.gun]) + '<b>' + parseISO(d.tarih).getDate() + '</b><i>' + lab + '</i></button>';
  });
  h += '</div>';
  const day = week.find((d) => d.tarih === sporGun); const s = day.s; const dn = spDone(sporGun);
  const gunAd = FS.DAY_NAMES[parseISO(sporGun).getDay()];
  if (s) {
    h += '<div class="card green"><div class="mute small">' + esc(sporGun === today ? 'Bugün' : shortDate(sporGun) + ' ' + gunAd) + '</div><h2 style="margin-top:4px">' + esc(s.ad) + '</h2>' +
      '<div class="stats"><div class="stat"><b>' + s.dk + ' dk</b><span>süre</span></div><div class="stat"><b>~' + s.kcal + '</b><span>kcal</span></div><div class="stat"><b>' + s.bolum.reduce((t, b) => t + b.items.length, 0) + '</b><span>hareket</span></div></div>' +
      '<div class="seg segdark" role="group" aria-label="Bu gün nerede" style="margin-top:12px">' + [['salon', 'Salonda'], ['ev', 'Evde']].map(([k, l]) => '<button data-act="spyer" data-v="' + k + '" data-d="' + sporGun + '" aria-pressed="' + (s.yer === k) + '">' + l + '</button>').join('') + '</div>' +
      (dn ? '<p class="small" style="margin-top:10px">Tamamlandı · ' + dn.dk + ' dk · yaklaşık ' + dn.kcal + ' kcal</p>' : '') +
      '<button class="btn block light" style="margin-top:12px" data-act="spbasla" data-d="' + sporGun + '">' + (dn ? 'Yeniden yap' : 'Antrenmanı başlat') + '</button></div>';
    s.notlar.forEach((n) => { h += '<div class="warn">' + esc(n) + '</div>'; });
    h += bolgeKart(s, sp);
    s.bolum.forEach((b) => {
      h += '<div class="section"><h2' + (b.id === 'destek' ? ' class="skyh"' : '') + '>' + esc(b.ad) + '</h2><span class="small mute">' + Math.round(b.items.reduce((t, x) => t + FSEX.itemSaniye(x), 0) / 60) + ' dk</span></div>';
      if (b.id === 'destek') s.destekNot.forEach((d) => { h += '<div class="infob"><p>' + esc(d.not) + '</p><details><summary>Ne zaman doktora gitmeli?</summary><p>' + esc(d.uyari) + '</p></details></div>'; });
      h += '<div class="card plain" style="padding:2px 12px">';
      b.items.forEach((it, i) => { h += exRow(it, sporGun, i); });
      h += '</div>';
    });
  } else {
    h += '<div class="card"><div class="mute small">' + esc(sporGun === today ? 'Bugün' : shortDate(sporGun) + ' ' + gunAd) + '</div><h2 style="margin-top:4px">Dinlenme günü</h2><p class="small" style="margin-top:6px">Kaslar dinlenirken güçlenir. İstersen 20–30 dakika tempolu yürüyüş ve birkaç dakika esneme yap.</p></div>';
    h += '<div class="card plain" style="padding:2px 12px">' + [{ ex: 'yuruyus', set: 1, dk: 25, slot: 'r0' }, { ex: 'hamstring', set: 1, sn: 30, slot: 'r1' }, { ex: 'cocukpozu', set: 1, sn: 30, slot: 'r2' }].map((it, i) => exRow(it, null, i)).join('') + '</div>';
  }
  h += '<div class="card" style="margin-top:14px"><div class="between"><h3>Bu hafta</h3><span class="num">' + yap + ' / ' + plan + ' antrenman</span></div><div class="meter" style="margin-top:10px"><i style="width:' + (plan ? Math.min(100, yap / plan * 100) : 0) + '%"></i></div>' +
    '<div class="btns"><button class="btn line sm" data-act="spayar">Antrenman ayarları</button><button class="btn line sm" data-act="lib">Tüm hareketler</button>' + (sp.yer !== 'ev' ? '<button class="btn line sm" data-act="spalet">Salondaki aletler</button>' : '') + '</div></div>';
  h += haftaBolgeKart(week, sp);
  h += '<p class="tiny mute" style="margin:4px 2px 12px">Göğüs ağrısı, baş dönmesi, nefes darlığı ya da keskin bir ağrı olursa hemen dur. Kalp, tansiyon, ameliyat sonrası gibi durumlarda başlamadan önce doktoruna danış.</p>';
  return h;
}
const BM_LEG = '<div class="bmleg"><span><i class="bm-p"></i>Ana çalışan</span><span><i class="bm-s"></i>Yardımcı</span></div>';
// günün antrenmanında çalışan bölgeler + seçili hedef bölgeler
function bolgeKart(s, sp) {
  const ad = (a) => a.map((b) => FSEX.BOLGE[b]).join(', ');
  let h = '<div class="card plain bmcard"><div class="between"><h3>Çalışan bölgeler</h3><button class="link" data-act="spbolge">Hedef bölge</button></div>' +
    '<div class="bmrow">' + FSEX.bodyMap({ p: s.bolge.p, s: s.bolge.s, cls: 'sm', aria: 'Bugün çalışan bölgeler: ' + ad(s.bolge.p) }) + '</div>' + BM_LEG +
    '<p class="small" style="margin-top:8px"><b>Ana:</b> ' + esc(ad(s.bolge.p) || 'Kardiyo') + (s.bolge.s.length ? '<br><span class="mute"><b>Yardımcı:</b> ' + esc(ad(s.bolge.s)) + '</span>' : '') + '</p>';
  if (sp.hedefBolge.length) h += '<p class="tiny mute" style="margin-top:8px">Hedef bölgelerin: ' + esc(sp.hedefBolge.map((k) => FSEX.HEDEF_BOLGE[k].ad).join(', ')) + (s.vurgu.length ? '. Bugün bunlar için ' + s.vurgu.length + ' ek hareket var (yeşil "Hedef" etiketli).' : '. Bugünkü antrenman tipine uymadığı için ek hareket yok; uygun günlerde eklenir.') + '</p>';
  return h + '</div>';
}
function haftaBolgeKart(week, sp) {
  const H = FSEX.bolgeHacim(week.map((d) => d.s)); const lv = {}; Object.keys(H.set).forEach((b) => { lv[b] = FSEX.lvOf(H.set[b]); });
  const sirali = Object.keys(FSEX.BOLGE).map((b) => [b, H.set[b] || 0]).sort((a, c) => c[1] - a[1]);
  const max = Math.max(1, sirali[0][1]);
  let h = '<div class="card plain bmcard"><h3>Haftalık bölge dağılımı</h3><p class="tiny mute" style="margin-top:4px">Ana çalışan kas 1 set, yardımcı kas yarım set sayılır. Bir kas için haftada 10 set ve üstü yüksek sayılır.</p>' +
    '<div class="bmrow">' + FSEX.bodyMap({ lv, aria: 'Bu hafta bölgelere düşen set sayısı' }) + '</div>' +
    '<div class="bmleg"><span><i class="bm-l1"></i>Az</span><span><i class="bm-l2"></i>Orta</span><span><i class="bm-l3"></i>Çok</span><span><i class="bm-l4"></i>10+ set</span></div>';
  h += '<details style="margin-top:10px"><summary class="small">Bölge bölge set sayıları</summary><div class="setlist">' + sirali.map(([b, n]) => '<div class="setrow"><span>' + esc(FSEX.BOLGE[b]) + '</span><div class="meter"><i style="width:' + Math.round(n / max * 100) + '%"></i></div><b class="num">' + (Math.round(n * 2) / 2).toString().replace('.', ',') + '</b></div>').join('') + '</div></details>';
  if (H.kardiyoDk) h += '<p class="small" style="margin-top:8px">Kardiyo: bu hafta yaklaşık <b>' + H.kardiyoDk + ' dk</b></p>';
  if (sp.hedefBolge.length) h += '<div class="note" style="margin-top:10px"><b>Hedef bölgelerin:</b> ' + esc(sp.hedefBolge.map((k) => FSEX.HEDEF_BOLGE[k].ad).join(', ')) + '. Yağ belirli bir bölgeden eritilemez; kalori açığıyla tüm vücuttan azalır. Bu bölgelerin kaslarına ek hareket eklendi; yağ azaldıkça o bölge daha sıkı görünür.</div>';
  return h + '</div>';
}
function todaySporCard() {
  if (!S.spor) return S.sporKapat ? '' : '<div class="card"><div class="between"><h3>Antrenman planı ekle</h3><button class="link" data-act="spkapat">Kapat</button></div><p class="small" style="margin-top:6px">Spor salonunda, evde ya da karma; hedefine göre haftalık plan ve animasyonlu hareketler.</p><div class="btns"><button class="btn sm" data-act="tab" data-v="spor">Planımı kur</button></div></div>';
  if (!spOn()) return '';
  const t = todayISO(); const s = FSEX.session(spN(), S.profil, t); const dn = spDone(t);
  if (!s) return '<div class="card plain"><div class="between"><h3>Bugün dinlenme günü</h3><button class="link" data-act="tab" data-v="spor">Plan</button></div><p class="small mute" style="margin-top:4px">20–30 dakika tempolu yürüyüş iyi gelir.</p></div>';
  return '<div class="card"><div class="row" style="align-items:center;gap:12px">' + fxBox(s.bolum[1] && s.bolum[1].items[0] ? s.bolum[1].items[0].ex : 'squat', 'exfx lg') + '<div class="grow"><div class="slot small" style="color:var(--green);font-weight:600">Bugünün antrenmanı · ' + (s.yer === 'salon' ? 'Salonda' : 'Evde') + '</div><h3 style="margin-top:2px">' + esc(s.ad) + '</h3><div class="small mute">' + s.dk + ' dk · yaklaşık ' + s.kcal + ' kcal' + (S.antrenmanEk && S.antrenmanEk[todayIdx()] ? ' · menüne +' + S.antrenmanEk[todayIdx()] + ' kcal eklendi' : '') + '</div></div></div>' +
    (dn ? '<p class="small" style="margin-top:8px">Tamamladın ✓ ' + dn.dk + ' dk</p>' : '<div class="btns"><button class="btn sm" data-act="spbasla" data-d="' + t + '">Başla</button><button class="btn line sm" data-act="tab" data-v="spor">Hareketleri gör</button></div>') + '</div>';
}
function sEx(id, slot, tarih, kutuphane) {
  const e = FSEX.EXI[id]; if (!e) return; if (!kutuphane) LIB = null;
  let h = shead(esc(e.ad), esc(FSEX.kasMetni(e)) + ' · ' + (e.yer.length > 1 ? 'Salon ya da ev' : e.yer[0] === 'salon' ? 'Spor salonu' : 'Ev'));
  h += '<div class="fxbig' + (slot && slot[0] === 'd' ? ' destek' : '') + '">' + fxBox(id, 'exfx xl') + '<button class="iconbtn fxplay" data-act="fxtoggle" aria-label="Animasyonu durdur ya da başlat"><svg viewBox="0 0 24 24" fill="currentColor"><path d="M7 5h3v14H7zM14 5h3v14h-3z"/></svg></button></div>';
  const ek = { dambil: 'Dambıl', sandalye: 'Sağlam sandalye', duvar: 'Duvar', basamak: 'Basamak', mat: 'Mat', ip: 'Atlama ipi', masa: 'Sağlam masa' };
  const tags = e.ekip.map((x) => ek[x]).filter(Boolean).concat(e.mak ? ['Makine'] : []).concat(e.props.some((p) => p.startsWith('halter')) || e.id === 'hipthrust' ? ['Halter'] : []).concat(e.tek ? ['Tek taraf'] : []);
  h += '<div class="chips" style="gap:6px;margin-top:10px">' + FSEX.destekOf(id).map((k) => '<span class="tag sky">' + esc(FSEX.DESTEK[k].kisa) + ' önerilir</span>').join('') + tags.map((t) => '<span class="tag">' + esc(t) + '</span>').join('') + '<span class="tag ' + (e.etki === 'yuksek' ? 't' : 'g') + '">' + (e.etki === 'yuksek' ? 'Zıplamalı' : e.etki === 'orta' ? 'Orta etki' : 'Düşük etki') + '</span>' + (e.sev > 1 ? '<span class="tag w">' + (e.sev === 3 ? 'İleri' : 'Orta') + ' seviye</span>' : '') + '</div>';
  if (e.kb.length || e.ki.length) {
    h += '<h3 style="margin-top:14px">Çalıştırdığı bölgeler</h3><div class="bmrow">' + FSEX.bodyMap({ p: e.kb, s: e.ki, cls: 'sm', aria: e.ad + ': ' + FSEX.kasMetni(e, true) }) + '</div>' + BM_LEG +
      '<p class="small" style="margin-top:6px"><b>Ana:</b> ' + esc(e.kb.map((b) => FSEX.BOLGE[b]).join(', ') || '—') + (e.ki.length ? '<br><span class="mute"><b>Yardımcı:</b> ' + esc(e.ki.map((b) => FSEX.BOLGE[b]).join(', ')) + '</span>' : '') + '</p>';
  }
  h += '<h3 style="margin-top:14px">Nasıl yapılır</h3><ol class="steps2">' + e.nasil.map((x) => '<li>' + esc(x) + '</li>').join('') + '</ol>';
  h += '<div class="note"><b>Sık hata:</b> ' + esc(e.hata) + '</div>';
  if (e.stres.length) h += '<p class="tiny mute">' + esc(e.stres.map((x) => ({ diz: 'diz', bel: 'bel', omuz: 'omuz' })[x]).join(', ')) + ' bölgesine yük bindirir; ağrı hissedersen dur ve değiştir.</p>';
  if (slot && tarih) h += '<div class="btns"><button class="btn line" data-act="exswap" data-s="' + slot + '" data-d="' + tarih + '">Bu hareketi değiştir</button></div>';
  h += yokBolum(e, slot, tarih);
  if (!slot && LIB) h += '<div class="btns"><button class="btn line" data-act="lib">Tüm hareketlere dön</button></div>';
  openSheet(h);
}
// "Salonunda bu makine yoksa": aynı bölgeyi çalıştıran makine, serbest ağırlık ve vücut ağırlığı seçenekleri
function yokBolum(e, slot, tarih) {
  if (!e.alet || !e.yer.includes('salon')) return '';
  const A = FSEX.ALET.find((a) => a.id === e.alet); if (!A) return '';
  const sp = spN(); const yer = slot && tarih ? ((FSEX.session(sp, S.profil, tarih) || {}).yer || 'salon') : 'salon';
  if (yer !== 'salon') return '';
  const grup = {}; FSEX.yerine(e.id, sp, S.profil, 'salon').forEach((x) => { const t = FSEX.turOf(x); (grup[t] = grup[t] || []).push(x); });
  const yok = sp.salonYok.includes(e.alet); const adK = A.ad.toLocaleLowerCase('tr');
  let h = '<h3 style="margin-top:18px">Salonunda ' + esc(adK) + ' yoksa</h3><p class="small mute" style="margin-top:2px">Aynı bölgeyi çalıştıran seçenekler' + (slot && tarih ? '. Dokunduğun hareket bugünkü planına geçer.' : '.') + '</p>';
  ['makine', 'serbest', 'vucut'].forEach((t) => {
    if (!grup[t]) return;
    h += '<div class="grplbl">' + FSEX.TUR_AD[t] + '</div><div class="card plain" style="padding:2px 12px">' + grup[t].slice(0, 3).map((x, i) => '<div class="exrow">' + fxBox(x.id, 'exfx', i * 300) + '<button class="open" ' + (slot && tarih ? 'data-act="expick" data-v="' + x.id + '" data-s="' + slot + '" data-d="' + tarih + '"' : 'data-act="libex" data-v="' + x.id + '"') + '><div class="nm">' + esc(x.ad) + '</div><div class="meta">' + esc(FSEX.kasMetni(x)) + '</div></button></div>').join('') + '</div>';
  });
  h += '<div class="btns"><button class="btn line sm" data-act="' + (yok ? 'aletvar' : 'aletyok') + '" data-v="' + e.alet + '">' + (yok ? 'Salonumda ' + esc(adK) + ' var' : 'Salonumda ' + esc(adK) + ' yok, planıma koyma') + '</button></div>';
  return h;
}
function sExSwap(slot, tarih) {
  const sp = spN(); const alts = FSEX.alternatives(sp, S.profil, tarih, slot);
  let h = shead('Hareketi değiştir', 'Aynı bölgeyi çalıştıran, bu güne uygun seçenekler');
  if (!alts.length) h += '<p class="small mute">Bu gün ve ayarlarla başka uygun hareket yok.</p>';
  const grup = {}; alts.forEach((id) => { const t = FSEX.turOf(FSEX.EXI[id]); (grup[t] = grup[t] || []).push(id); });
  h += ['makine', 'serbest', 'vucut'].filter((t) => grup[t]).map((t) => '<div class="grplbl">' + FSEX.TUR_AD[t] + '</div><div class="card plain" style="padding:2px 12px">' + grup[t].map((id, i) => { const e = FSEX.EXI[id]; return '<div class="exrow">' + fxBox(id, 'exfx', i * 300) + '<button class="open" data-act="expick" data-v="' + id + '" data-s="' + slot + '" data-d="' + tarih + '"><div class="nm">' + esc(e.ad) + '</div><div class="meta">' + esc(FSEX.kasMetni(e)) + '</div></button></div>'; }).join('') + '</div>').join('');
  if (S.spor.degis && S.spor.degis[tarih] && S.spor.degis[tarih][slot]) h += '<div class="btns"><button class="btn line sm" data-act="expick" data-v="" data-s="' + slot + '" data-d="' + tarih + '">Önerilen harekete dön</button></div>';
  openSheet(h);
}
// hareket kütüphanesi: bölgeye ve yere göre süz
let LIB = null;
function sLib() {
  LIB = LIB || { g: 'hepsi', y: 'hepsi' };
  const G = FSEX.BOLGE_GRUP.find((x) => x.id === LIB.g); const yerOk = (e) => LIB.y === 'hepsi' || e.yer.includes(LIB.y);
  let liste;
  if (LIB.g === 'destek') liste = FSEX.EX.filter((e) => FSEX.destekOf(e.id).length && yerOk(e));
  else if (LIB.g === 'makine') liste = FSEX.EX.filter((e) => e.mak && yerOk(e));
  else liste = FSEX.EX.filter((e) => e.kalip !== 'isinma' && yerOk(e) && (!G || (G.id === 'kardiyo' ? e.kardiyo : !e.kardiyo && e.kb.some((b) => G.b.includes(b)))))
    .sort((a, c) => (G && G.id !== 'kardiyo' ? (G.b.includes(c.kb[0]) ? 1 : 0) - (G.b.includes(a.kb[0]) ? 1 : 0) : 0));
  let h = shead('Tüm hareketler', FSEX.EX.length + ' hareket · bölgeye göre süz');
  h += '<div class="seg" role="group" aria-label="Nerede">' + [['hepsi', 'Hepsi'], ['salon', 'Salon'], ['ev', 'Ev']].map(([k, l]) => '<button data-act="liby" data-v="' + k + '" aria-pressed="' + (LIB.y === k) + '">' + l + '</button>').join('') + '</div>';
  h += '<div class="chips" style="margin-top:10px">' + [['hepsi', 'Tümü']].concat(FSEX.BOLGE_GRUP.map((x) => [x.id, x.ad])).concat([['makine', 'Makineler'], ['destek', 'Bel, diz, omuz için']]).map(([k, l]) => '<button class="chip" data-act="libg" data-v="' + k + '" aria-pressed="' + (LIB.g === k) + '">' + esc(l) + '</button>').join('') + '</div>';
  if (G && G.b.length) h += '<div class="bmrow" style="margin-top:10px">' + FSEX.bodyMap({ p: G.b, cls: 'xs', aria: G.ad }) + '</div>';
  h += '<p class="small mute" style="margin-top:10px">' + liste.length + ' hareket</p><div class="card plain" style="padding:2px 12px">' + liste.map((e, i) => { const ds = FSEX.destekOf(e.id); return '<div class="exrow' + (LIB.g === 'destek' ? ' destek' : '') + '">' + fxBox(e.id, 'exfx', (i % 6) * 300) + '<button class="open" data-act="libex" data-v="' + e.id + '"><div class="nm">' + esc(e.ad) + '</div><div class="meta">' + esc(FSEX.kasMetni(e)) + '</div><div class="kas">' + (e.mak ? '<span class="tag">Makine</span>' : '') + ds.map((k) => '<span class="tag sky">' + esc(FSEX.DESTEK[k].kisa) + '</span>').join('') + '<span>' + (e.yer.length > 1 ? 'Salon ya da ev' : e.yer[0] === 'salon' ? 'Salon' : 'Ev') + '</span></div></button></div>'; }).join('') + '</div>';
  const acik = !$('#sheet').hidden && $('#sheetBody').dataset.lib === '1'; const sc = acik ? $('#sheet .panel').scrollTop : 0;
  openSheet(h); $('#sheetBody').dataset.lib = '1'; if (acik) $('#sheet .panel').scrollTop = sc;
}
// hedef bölge ve rahatsızlık seçicileri (ayarlar ve kurulum ortak)
const RAHATSIZLIK = [['bel', 'Bel', 'ağrı, bel boşluğu, fıtık'], ['diz', 'Diz', ''], ['omuz', 'Omuz', '']];
function hedefChips(sec, act) {
  return '<div class="chips">' + Object.keys(FSEX.HEDEF_BOLGE).map((k) => '<button class="chip" data-act="' + act + '" data-v="' + k + '" aria-pressed="' + sec.includes(k) + '">' + esc(FSEX.HEDEF_BOLGE[k].ad) + '</button>').join('') + '</div>' +
    '<p class="tiny mute" style="margin-top:6px">En fazla 3 bölge. Yağ belirli bir bölgeden eritilemez, kalori açığıyla tüm vücuttan azalır. Seçtiğin bölgelerin kaslarına ek hareket eklenir; yağ azaldıkça o bölge daha sıkı görünür.</p>';
}
function sakatChips(sec, act) {
  return '<div class="chips">' + RAHATSIZLIK.map(([k, l, a]) => '<button class="chip" data-act="' + act + '" data-v="' + k + '" aria-pressed="' + sec.includes(k) + '">' + l + (a ? ' <span class="chipalt">(' + a + ')</span>' : '') + '</button>').join('') + '</div>' +
    '<p class="tiny mute" style="margin-top:6px">Seçtiğin bölgeyi zorlayan hareketler plana konmaz; yerine o bölgeyi destekleyen hareketler mavi renkte ayrı bir bölüm olarak eklenir. Bunlar tedavinin yerini tutmaz; tanılı bir rahatsızlığın varsa önce doktoruna ya da fizyoterapistine danış.</p>';
}
let ALET_ACIK = false;
function sSpor() {
  if (!spDraft) spDraft = JSON.parse(JSON.stringify(spN()));
  const d = spDraft; const G = FSEX.GUN; const ord = [1, 2, 3, 4, 5, 6, 0];
  const seg = (f, opts, v) => '<div class="seg" role="group">' + opts.map(([k, l]) => '<button data-act="spd" data-f="' + f + '" data-v="' + k + '" aria-pressed="' + (String(v) === String(k)) + '">' + esc(l) + '</button>').join('') + '</div>';
  let h = shead('Antrenman ayarları', 'Değişiklik bu haftadan itibaren geçerli');
  h += '<label class="f"><span>Nerede?</span>' + seg('yer', [['salon', 'Salonda'], ['ev', 'Evde'], ['karma', 'Karma']], d.yer) + '</label>';
  h += '<label class="f"><span>Hangi günler? (' + d.gunler.length + ' gün)</span></label><div class="chips">' + ord.map((g) => '<button class="chip" data-act="spdgun" data-v="' + g + '" aria-pressed="' + d.gunler.includes(g) + '">' + G[g] + '</button>').join('') + '</div>';
  if (d.yer === 'karma') h += '<label class="f" style="margin-top:12px"><span>Salona gittiğin günler</span></label><div class="chips">' + d.gunler.map((g) => '<button class="chip" data-act="spdsalon" data-v="' + g + '" aria-pressed="' + (d.salonGunleri || []).includes(g) + '">' + G[g] + '</button>').join('') + '</div><p class="tiny mute" style="margin-top:6px">Seçmediğin antrenman günleri evde yapılır. Bir günü tek seferlik değiştirmek için o günün kartındaki Salonda/Evde düğmesini kullan.</p>';
  h += '<label class="f" style="margin-top:12px"><span>Bir antrenman ne kadar sürsün?</span>' + seg('sure', [[20, '20 dk'], [30, '30 dk'], [45, '45 dk'], [60, '60 dk']], d.sure) + '</label>';
  h += '<label class="f"><span>Seviyen</span>' + seg('seviye', [[1, 'Yeni'], [2, 'Orta'], [3, 'İleri']], d.seviye) + '</label>';
  if (d.yer !== 'salon') h += '<label class="toggle"><span>Evde dambılım var</span><input type="checkbox" data-spx="dambil"' + ((d.evEkipman || []).includes('dambil') ? ' checked' : '') + '></label>';
  if (d.yer !== 'salon') h += '<label class="toggle"><span>Evde atlama ipim var</span><input type="checkbox" data-spx="ip"' + ((d.evEkipman || []).includes('ip') ? ' checked' : '') + '></label>';
  if (d.yer !== 'ev') {
    const yok = d.salonYok || [];
    h += '<details class="aletbox" id="aletsec"' + (ALET_ACIK ? ' open' : '') + '><summary><span>Salonunda neler var?</span><span class="small mute">' + (yok.length ? yok.length + ' alet yok' : 'Hepsi var') + '</span></summary>' +
      '<p class="tiny mute" style="margin-top:6px">Salonunda olmayanların işaretini kaldır. Plan onların yerine aynı bölgeyi çalıştıran makine, serbest ağırlık ya da vücut ağırlığı hareketlerini koyar.</p>' +
      [['mak', 'Makineler'], ['serbest', 'Serbest ağırlık ve barlar'], ['kardiyo', 'Kardiyo aletleri']].map(([g, l]) => '<div class="grplbl">' + l + '</div><div class="chips">' + FSEX.ALET.filter((a) => a.g === g).map((a) => '<button class="chip" data-act="spdalet" data-v="' + a.id + '" aria-pressed="' + !yok.includes(a.id) + '">' + esc(a.ad) + '</button>').join('') + '</div>').join('') + '</details>';
  }
  if (d.yer !== 'ev') h += '<label class="toggle"><span>Salonda makineleri öncele<br><span class="tiny mute">Kapalıysa önce halter ve dambıl hareketleri gelir</span></span><input type="checkbox" data-spx="makine"' + (d.makine !== false ? ' checked' : '') + '></label>';
  h += '<label class="f" id="hbsec" style="margin-top:12px"><span>Nereden incelmek, sıkılaşmak istiyorsun?</span></label>' + hedefChips(d.hedefBolge || [], 'spdhb');
  h += '<label class="f" style="margin-top:14px"><span>Ağrın ya da rahatsızlığın var mı?</span></label>' + sakatChips(d.sakat || [], 'spdsakat');
  h += '<label class="toggle"><span>Antrenman planı açık</span><input type="checkbox" data-spx="aktif"' + (d.aktif ? ' checked' : '') + '></label>';
  if (d.gunler.length < 2 || d.gunler.length > 6) h += '<div class="warn">Haftada 2 ile 6 gün arasında seç.</div>';
  h += '<div class="btns"><button class="btn" data-act="spkaydet"' + (d.gunler.length < 2 || d.gunler.length > 6 ? ' disabled' : '') + '>Kaydet</button><button class="btn line" data-act="close">Vazgeç</button></div>';
  const sc = $('#sheet .panel') ? $('#sheet .panel').scrollTop : 0; const wasOpen = !$('#sheet').hidden;
  openSheet(h); if (wasOpen) $('#sheet .panel').scrollTop = sc;
}

// --- oynatıcı ---
function plBuild(tarih) {
  const s = FSEX.session(spN(), S.profil, tarih); if (!s) return null;
  const steps = []; const all = s.bolum.flatMap((b) => b.items.map((it) => ({ it, bolum: b.ad })));
  all.forEach((x, k) => {
    for (let i = 1; i <= x.it.set; i++) {
      steps.push({ tip: 'is', it: x.it, bolum: x.bolum, set: i });
      const last = i === x.it.set; const sonHareket = k === all.length - 1;
      if (!last && x.it.din) steps.push({ tip: 'din', sn: x.it.din, sonraki: { it: x.it, set: i + 1 } });
      else if (last && !sonHareket) steps.push({ tip: 'din', sn: x.bolum === 'Isınma' || x.bolum === 'Esneme' ? 10 : 20, sonraki: { it: all[k + 1].it, set: 1 }, gecis: true });
    }
  });
  return { tarih, s, steps, i: 0, t0: Date.now(), kalan: null, calisiyor: false, kayit: {}, wl: null, done: new Set() };
}
function plOpen(tarih) {
  PL = plBuild(tarih); if (!PL) return;
  olay('antrenman_basladi', { yer: PL.s.yer });
  closeSheet();
  try { if (navigator.wakeLock) navigator.wakeLock.request('screen').then((w) => { if (PL) PL.wl = w; }).catch(() => {}); } catch (e) { /* desteklenmiyor */ }
  plDraw();
}
function plClose(kaydet) {
  if (!PL) return;
  clearInterval(PL.iv); try { if (PL.wl) PL.wl.release(); } catch (e) { /* */ }
  if (kaydet) {
    const yapilan = PL.done.size; const top = PL.steps.filter((x) => x.tip === 'is').length;
    olay('antrenman_bitti', { yer: PL.s.yer, tamamlanan_yuzde: Math.round(yapilan / Math.max(1, top) * 10) * 10 });
    const dk = Math.max(1, Math.round((Date.now() - PL.t0) / 60000)); const kcal = Math.round(PL.s.kcal * (yapilan / Math.max(1, top)));
    S.spor.kayit = (S.spor.kayit || []).filter((k) => k.t !== PL.tarih); S.spor.kayit.push({ t: PL.tarih, ad: PL.s.ad, yer: PL.s.yer, dk, kcal, set: yapilan });
    if (S.spor.kayit.length > 200) S.spor.kayit = S.spor.kayit.slice(-200);
    S.spor.son = S.spor.son || {}; Object.assign(S.spor.son, PL.kayit);
    save(); toast('Antrenman kaydedildi · ' + dk + ' dk · yaklaşık ' + kcal + ' kcal');
  }
  PL = null; $('#full').hidden = true; $('#full').innerHTML = ''; $('#full').classList.remove('player'); render();
}
function fmtSn(x) { x = Math.max(0, Math.ceil(x)); return Math.floor(x / 60) + ':' + String(x % 60).padStart(2, '0'); }
function plTick() {
  if (!PL || !PL.calisiyor) return;
  PL.kalan -= 0.25; const el = $('#plt'); if (el) el.textContent = fmtSn(PL.kalan);
  const st = PL.steps[PL.i]; const tot = st.tip === 'din' ? st.sn : (st.it.dk ? st.it.dk * 60 : st.it.sn);
  const ring = $('#plring'); if (ring && tot) ring.style.setProperty('--p', Math.max(0, PL.kalan / tot));
  if (PL.kalan <= 0) { PL.calisiyor = false; clearInterval(PL.iv); try { navigator.vibrate && navigator.vibrate(st.tip === 'din' ? [120, 80, 120] : 300); } catch (e) { /* */ } plNext(); }
}
function plStartTimer(sn) { clearInterval(PL.iv); PL.kalan = sn; PL.calisiyor = true; PL.iv = setInterval(plTick, 250); }
function plNext() { if (!PL) return; clearInterval(PL.iv); PL.calisiyor = false; PL.kalan = null; if (PL.steps[PL.i] && PL.steps[PL.i].tip === 'is') PL.done.add(PL.i); PL.i++; plDraw(); }
function plDraw() {
  const F = $('#full'); F.hidden = false; F.classList.add('player');
  const n = PL.steps.length; const st = PL.steps[PL.i];
  const isSay = PL.done.size, isTop = PL.steps.filter((x) => x.tip === 'is').length;
  let h = '<div class="plhead"><button class="iconbtn" data-act="plkapat" aria-label="Antrenmanı kapat">' + IC.x + '</button><div class="grow"><div class="small mute">' + esc(PL.s.ad) + ' · ' + (PL.s.yer === 'salon' ? 'Salonda' : 'Evde') + '</div><div class="meter" style="margin-top:6px"><i style="width:' + (Math.min(1, isSay / isTop) * 100) + '%"></i></div></div><span class="small num">' + isSay + '/' + isTop + '</span></div>';
  if (!st) {
    const dk = Math.max(1, Math.round((Date.now() - PL.t0) / 60000));
    const tam = isSay >= isTop; const kcal = Math.round(PL.s.kcal * isSay / Math.max(1, isTop));
    h += '<div class="plbody" style="text-align:center"><div class="plbadge">' + (tam ? IC.check : IC_DUMBBELL) + '</div><h1 style="margin-top:14px">' + (tam ? 'Antrenman bitti' : 'Burada bitirelim mi?') + '</h1><p class="mute" style="margin-top:8px">' + dk + ' dakika · ' + isSay + '/' + isTop + ' set · yaklaşık ' + kcal + ' kcal</p><p class="small mute" style="margin-top:12px">' + (tam ? 'Bol su iç; bugünün menüsündeki protein hedefi toparlanmana yardım eder.' : 'Yaptığın kadarını kaydedebilir ya da kaydetmeden çıkabilirsin.') + '</p></div>' +
      '<div class="onb-foot" style="flex-direction:column"><button class="btn block" data-act="plbitir">Kaydet ve bitir</button>' + (tam ? '' : '<button class="btn ghost block" data-act="plvazgec">Kaydetmeden çık</button>') + '</div>';
    F.innerHTML = h; return;
  }
  if (st.tip === 'din') {
    const nx = st.sonraki; const e = FSEX.EXI[nx.it.ex];
    if (PL.kalan == null) setTimeout(() => plStartTimer(st.sn), 0);
    h += '<div class="plbody"><div class="mute small" style="text-align:center">' + (st.gecis ? 'Sıradaki harekete hazırlan' : 'Dinlen') + '</div><div class="plring" id="plring" style="--p:1"><span id="plt">' + fmtSn(PL.kalan == null ? st.sn : PL.kalan) + '</span></div>' +
      '<div class="card plain" style="margin-top:18px"><div class="exrow" style="border:0">' + fxBox(nx.it.ex, 'exfx') + '<div class="grow"><div class="small mute">Sıradaki · Set ' + nx.set + '/' + nx.it.set + '</div><div class="nm">' + esc(e.ad) + '</div><div class="meta">' + esc(FSEX.dozMetni(nx.it)) + '</div></div></div></div></div>' +
      '<div class="onb-foot"><button class="btn ghost" data-act="plek">+15 sn</button><button class="btn" data-act="plsonraki">Atla</button></div>';
    F.innerHTML = h; FSEX.mountAll(F); return;
  }
  const it = st.it; const e = FSEX.EXI[it.ex]; const zamanli = !!(it.sn || it.dk); const tot = it.dk ? it.dk * 60 : it.sn;
  const agir = e.tip === 'tekrar' && (e.agir === true || (e.agir !== false && (e.mak || e.props.some((p) => p.startsWith('dambil') || p.startsWith('halter')))));
  const son = (S.spor.son || {})[it.ex] || {};
  h += '<div class="plbody"><div class="small" style="color:var(' + (it.destek ? '--sky' : '--green') + ');font-weight:600">' + esc(st.bolum) + (it.set > 1 ? ' · Set ' + st.set + '/' + it.set : '') + '</div><h1 style="margin-top:4px">' + esc(e.ad) + '</h1>' +
    '<div class="fxbig' + (it.destek ? ' destek' : '') + '">' + fxBox(it.ex, 'exfx xl') + '</div>' +
    (zamanli ? '<div class="plring" id="plring" style="--p:' + (PL.kalan == null ? 1 : PL.kalan / tot) + '"><span id="plt">' + fmtSn(PL.kalan == null ? tot : PL.kalan) + '</span></div>' : '<div class="pltarget">' + esc(String(it.tekrar)) + '<span>tekrar</span></div>') +
    (agir ? '<div class="grid2" style="margin-top:10px"><label class="f"><span>Ağırlık (kg)</span><input class="in" type="number" inputmode="decimal" step="0.5" min="0" data-plk="kg" value="' + (son.kg || '') + '" placeholder="isteğe bağlı"></label><label class="f"><span>Yaptığın tekrar</span><input class="in" type="number" inputmode="numeric" min="0" data-plk="tekrar" value="' + (son.tekrar || '') + '" placeholder="isteğe bağlı"></label></div>' + (son.kg ? '<p class="tiny mute">Geçen sefer ' + n1(son.kg) + ' kg × ' + (son.tekrar || '?') + '. Tekrar aralığının üstüne çıkarsan ağırlığı biraz artır.</p>' : '') : '') +
    '<ul class="cues">' + e.nasil.map((x) => '<li>' + esc(x) + '</li>').join('') + '</ul></div>' +
    '<div class="onb-foot"><button class="btn ghost" data-act="plgeri"' + (PL.i === 0 ? ' disabled' : '') + '>Geri</button>' +
    (zamanli ? (PL.calisiyor ? '<button class="btn" data-act="pldur">Duraklat</button>' : '<button class="btn" data-act="plbaslat">' + (PL.kalan != null && PL.kalan < tot ? 'Devam et' : 'Başlat') + '</button>') + '<button class="btn line" data-act="plsonraki">Bitti</button>' : '<button class="btn" data-act="plsonraki">Seti tamamladım</button>') + '</div>';
  F.innerHTML = h; FSEX.mountAll(F);
}

// ---------- onboarding ----------
function startOnboarding() {
  OB = { step: 0, p: { ad: '', cinsiyet: 'k', yas: 30, boy: 165, kilo: 70, aktivite: 1.375, hedef: 'ver', mod: 'dengeli', hedefKilo: null, gebelik: false, kronik: false }, hane: [],
    t: { ogunler: {}, ogleTip: 'sicak', araTip: 'farketmez', ekipman: { firin: true, airfryer: false, blender: true, duduklu: true }, stil: {}, istemem: [], diyet: 'hepsi', balikYok: false, kirmiziYok: false, alerji: [], sevmem: [], cay: 4, seker: 1, su: 'musluk', pisirmeYagi: 'aycicek', maxDakika: 0 }, kart: 0,
    butce: 1500, butceTipi: 'kasa', marketler: ['bim', 'a101', 'sok', 'migros'], strateji: 'iki', temel: true, minB: null,
    spor: { yer: 'ev', gun: 3, sure: 30, seviye: 1, dambil: false, sakat: [], hb: [] } };
  drawOB();
}
const OB_SIRA = ['hos', 'profil', 'hedef', 'hane', 'tercih', 'ogun', 'tarz', 'mutfak', 'spor', 'butce'];
const OB_STEPS = OB_SIRA.length;
const obAd = () => OB_SIRA[OB.step];
function drawOB() {
  const F = $('#full'); F.hidden = false; const o = OB, p = o.p;
  const bar = '<div class="steps">' + Array.from({ length: OB_STEPS - 1 }, (_, i) => '<i class="' + (i < o.step ? 'on' : '') + '"></i>').join('') + '</div>';
  const seg = (field, opts, v, scope) => '<div class="seg" role="group">' + opts.map(([k, l]) => '<button data-act="obset" data-f="' + field + '" data-sc="' + (scope || 'p') + '" data-v="' + k + '" aria-pressed="' + (String(v) === String(k)) + '">' + esc(l) + '</button>').join('') + '</div>';
  let h = '';
  if (obAd() === 'hos') {
    h = '<div style="margin:auto 0;text-align:left"><div class="brand"><svg width="40" height="40" viewBox="0 0 64 64" aria-hidden="true"><use href="#logo"/></svg><span>Fit<b>Sepet</b></span></div>' +
      '<div style="width:220px;margin:26px auto 18px">' + plateSVG([{ c: '#e3402b', w: 3 }, { c: '#5f9e43', w: 2.4 }, { c: '#f4c03f', w: 2 }, { c: '#dd7736', w: 1.8 }, { c: '#efc39d', w: 2.2 }, { c: '#c69853', w: 1.6 }], { seed: 4 }) + '</div>' +
      '<h1>Diyetini cüzdanına göre yaz.</h1><p class="mute" style="margin-top:10px">Hedefine göre haftalık menü, gram gram alışveriş listesi, 7 markette fiyat karşılaştırması, fişten kiler ve harcama takibi.</p></div>' +
      '<div class="onb-foot" style="flex-direction:column"><button class="btn block" data-act="obnext">Kendi planımı kur</button><button class="btn ghost block" data-act="obdemo">Örnek profille gez</button>' + (window.FSIZ && FSIZ.canli ? '<label class="toggle" style="margin-top:6px;font-size:13.5px"><span>Anonim kullanım istatistiği göndererek uygulamanın gelişmesine yardım et<br><span class="tiny mute">Ad, ölçü, sağlık, bütçe ya da fiş bilgisi gönderilmez.</span></span><input type="checkbox" data-izin="istatistik"' + (FSIZ.izin().istatistik ? ' checked' : '') + '></label>' : '') + '<p class="tiny mute" style="text-align:center;margin-top:6px">18 yaş ve üstü içindir. Tıbbi beslenme tedavisi yerine geçmez.</p></div>';
  } else if (obAd() === 'profil') {
    h = bar + '<h1>Seni tanıyalım</h1><p class="mute" style="margin-top:6px">Günlük enerji ihtiyacını bunlardan hesaplıyoruz.</p>' +
      '<label class="f"><span>Adın</span><input class="in" data-ob="ad" value="' + esc(p.ad) + '" autocomplete="given-name"></label><label class="f"><span>Cinsiyet</span>' + seg('cinsiyet', [['k', 'Kadın'], ['e', 'Erkek']], p.cinsiyet) + '</label>' +
      '<div class="grid3"><label class="f"><span>Yaş</span><input class="in" data-ob="yas" type="number" inputmode="numeric" value="' + p.yas + '"></label><label class="f"><span>Boy (cm)</span><input class="in" data-ob="boy" type="number" inputmode="numeric" value="' + p.boy + '"></label><label class="f"><span>Kilo (kg)</span><input class="in" data-ob="kilo" type="number" inputmode="decimal" step="0.1" value="' + p.kilo + '"></label></div>' +
      (p.yas < 18 ? '<div class="warn">FitSepet 18 yaş ve üstü içindir. Büyüme döneminde beslenme planı için ailen ve doktorunla konuşmanı öneririz.</div>' : '') +
      '<label class="toggle"><span>Hamileyim ya da emziriyorum</span><input type="checkbox" data-obc="gebelik"' + (p.gebelik ? ' checked' : '') + '></label><label class="toggle"><span>Kronik bir sağlık durumum var</span><input type="checkbox" data-obc="kronik"' + (p.kronik ? ' checked' : '') + '></label>';
  } else if (obAd() === 'hedef') {
    const T = FS.targets(p);
    h = bar + '<h1>Hedefin ne?</h1>' + '<div style="margin-top:12px">' + seg('hedef', [['ver', 'Kilo ver'], ['koru', 'Koru'], ['al', 'Kas yap']], p.hedef) + '</div>' +
      '<div class="result"><div class="mute small">Günlük hedefin</div><div class="big">' + n0(T.kcal) + ' kcal</div><div class="small" style="margin-top:6px">' + n0(T.protein) + ' g protein · ' + n1(T.su) + ' L su' + (T.haftalikDegisim ? ' · haftada yaklaşık ' + n1(Math.abs(T.haftalikDegisim)) + ' kg' + (T.haftalikDegisim < 0 ? ' kayıp' : ' artış') : '') + '</div></div>' +
      T.uyarilar.map((u) => '<div class="warn">' + esc(u) + '</div>').join('') +
      '<h3 style="margin-top:16px">Ne kadar hareketlisin?</h3>' + FS.ACT.map((a) => '<button class="opt" data-act="obset" data-f="aktivite" data-sc="p" data-v="' + a.v + '" aria-pressed="' + (p.aktivite === a.v) + '"><b>' + esc(a.ad) + '</b><span>' + esc(a.ac) + '</span></button>').join('') +
      '<h3 style="margin-top:16px">Menü nasıl olsun?</h3>' + [['butce', 'Bütçe', 'En ucuz besleyici menü; bakliyat ve mevsim sebzesi ağırlıklı'], ['dengeli', 'Dengeli', 'Fiyat, çeşit ve lezzet dengesi'], ['sporcu', 'Sporcu', 'Yüksek protein; tavuk, yumurta, süzme yoğurt öne çıkar']].map(([k, l, a]) => '<button class="opt" data-act="obset" data-f="mod" data-sc="p" data-v="' + k + '" aria-pressed="' + (p.mod === k) + '"><b>' + l + '</b><span>' + a + '</span></button>').join('') +
      '';
  } else if (obAd() === 'hane') {
    h = bar + '<h1>Kimler için pişiriyorsun?</h1><p class="mute" style="margin-top:6px">Herkes aynı yemeği yer; porsiyonlar kişiye göre ayarlanır. Çocuklara kalori kısıtlaması uygulanmaz.</p>' +
      '<div class="card plain" style="margin-top:14px"><b>' + esc(p.ad || 'Sen') + '</b><span class="mute small"> · ' + n0(FS.targets(p).kcal) + ' kcal</span></div><div id="ob_hane">' + o.hane.map((m, i) => memberRow(m, i + 1)).join('') + '</div>' +
      '<div class="btns"><button class="btn ghost" data-act="obadd" data-v="y">Yetişkin ekle</button><button class="btn ghost" data-act="obadd" data-v="c">Çocuk ekle</button></div>';
  } else if (obAd() === 'tercih') {
    const t = o.t; const chip = (f, v, l, on) => '<button class="chip" data-act="obtog" data-f="' + f + '" data-v="' + v + '" aria-pressed="' + on + '">' + esc(l) + '</button>';
    h = bar + '<h1>Neleri yersin?</h1><div style="margin-top:12px">' + seg('diyet', [['hepsi', 'Her şey'], ['vejetaryen', 'Vejetaryen'], ['vegan', 'Vegan']], t.diyet, 't') + '</div>' +
      '<label class="toggle"><span>Balık yemem</span><input type="checkbox" data-obt="balikYok"' + (t.balikYok ? ' checked' : '') + '></label><label class="toggle"><span>Kırmızı et yemem</span><input type="checkbox" data-obt="kirmiziYok"' + (t.kirmiziYok ? ' checked' : '') + '></label>' +
      '<h3 style="margin-top:14px">Alerjin var mı?</h3><div class="chips" style="margin-top:8px">' + [['sut', 'Süt'], ['yumurta', 'Yumurta'], ['gluten', 'Gluten'], ['kuruyemis', 'Kuruyemiş, fıstık'], ['balik', 'Balık'], ['kabuklu', 'Karides, kabuklu'], ['susam', 'Susam']].map(([k, l]) => chip('alerji', k, l, t.alerji.includes(k))).join('') + '</div>' +
      sevmemHTML(t, 'ob') +
      '<div class="grid2" style="margin-top:12px"><label class="f"><span>Günde kaç bardak çay?</span><input class="in" data-obn="cay" type="number" min="0" max="20" value="' + t.cay + '"></label><label class="f"><span>Bardak başı şeker (küp)</span><input class="in" data-obn="seker" type="number" min="0" max="5" value="' + t.seker + '"></label></div>' +
      (t.cay * t.seker > 0 ? '<div class="note">Çaydaki şeker günde ' + n0(t.cay * t.seker * 3 * 3.87) + ' kcal ediyor; menü bunu hesaba katar.</div>' : '');
  } else if (obAd() === 'ogun') {
    h = bar + '<h1>Hangi öğünleri planlayalım?</h1><p class="mute" style="margin-top:6px">Günlük kaloriyi seçtiğin öğünlere bölüyoruz; öğün azaldıkça porsiyonlar büyür.</p>' + ogunHTML(o.t, 'ob', FS.targets(p).kcal);
  } else if (obAd() === 'tarz') {
    h = bar + tarzAdimHTML();
  } else if (obAd() === 'mutfak') {
    h = bar + '<h1>Mutfağında neler var?</h1><p class="mute" style="margin-top:6px">Ocak ve tencere, tava her mutfakta var sayılır. Olmayan aletin tarifleri menüne girmez.</p>' + mutfakHTML(o.t, 'ob');
  } else if (obAd() === 'spor') {
    const sp = o.spor; const segS = (f, opts, v) => '<div class="seg" role="group">' + opts.map(([k, l]) => '<button data-act="obsp" data-f="' + f + '" data-v="' + k + '" aria-pressed="' + (String(v) === String(k)) + '">' + esc(l) + '</button>').join('') + '</div>';
    h = bar + '<h1>Spor nerede?</h1><p class="mute" style="margin-top:6px">Antrenman planın buna göre hazırlanır. Sonra Antrenman sekmesinden istediğin zaman değiştirebilirsin.</p>' +
      [['salon', 'Spor salonunda', 'Makine ve serbest ağırlıklarla'], ['ev', 'Evde', 'Ekipmansız; dambılın varsa onunla'], ['karma', 'İkisi de (karma)', 'Bazı günler salon, bazı günler ev'], ['yok', 'Şimdilik spor yok', 'Sadece beslenme planı']].map(([k, l, a]) => '<button class="opt" data-act="obsp" data-f="yer" data-v="' + k + '" aria-pressed="' + (sp.yer === k) + '"><b>' + esc(l) + '</b><span>' + esc(a) + '</span></button>').join('');
    if (sp.yer !== 'yok') {
      h += '<label class="f" style="margin-top:8px"><span>Haftada kaç gün?</span>' + segS('gun', [[2, '2'], [3, '3'], [4, '4'], [5, '5'], [6, '6']], sp.gun) + '</label>' +
        '<label class="f"><span>Seviyen</span>' + segS('seviye', [[1, 'Yeni başlıyorum'], [2, 'Orta'], [3, 'İleri']], sp.seviye) + '</label>' +
        '<label class="f"><span>Bir antrenman ne kadar sürsün?</span>' + segS('sure', [[20, '20 dk'], [30, '30 dk'], [45, '45 dk'], [60, '60 dk']], sp.sure) + '</label>' +
        (sp.yer !== 'salon' ? '<label class="toggle"><span>Evde dambılım var</span><input type="checkbox" data-obs="dambil"' + (sp.dambil ? ' checked' : '') + '></label>' : '') +
        '<h3 style="margin-top:14px">Nereden incelmek, sıkılaşmak istiyorsun?</h3><div style="margin-top:8px">' + hedefChips(sp.hb, 'obsphb') + '</div>' +
        '<h3 style="margin-top:14px">Ağrın ya da rahatsızlığın var mı?</h3><div style="margin-top:8px">' + sakatChips(sp.sakat, 'obspsakat') + '</div>' +
        (sp.yer === 'karma' ? '<p class="tiny mute" style="margin-top:10px">Karma planda ilk ve son antrenman günü salonda, diğerleri evde olur. Salon günlerini sonra değiştirebilirsin.</p>' : '');
    }
  } else if (obAd() === 'butce') {
    h = bar + '<h1>Bütçe ve marketler</h1>' +
      '<label class="f"><span>Haftalık mutfak bütçesi: <b class="num" id="ob_bv">' + tl0(o.butce) + '</b>' + (o.hane.length ? ' (hane toplamı)' : '') + '</span><input type="range" data-obr="butce" min="400" max="20000" step="50" value="' + o.butce + '"></label>' +
      '<div class="note" id="ob_min">' + (o.minB ? 'Bu hedef ve tercihlerle besleyici bir haftanın kasaya en düşük maliyeti yaklaşık <b>' + tl0(o.minB.cash) + '</b> (kilere kalanlar düşülünce ' + tl0(o.minB.effective) + ').' : 'En düşük gerçekçi bütçe hesaplanıyor…') + '</div>' +
      '<label class="f"><span>Bütçeyi neye göre tutalım?</span>' + seg('butceTipi', [['kasa', 'Bu hafta kasada'], ['ortalama', 'Haftalık ortalama']], o.butceTipi, 'o') + '</label>' +
      '<h3 style="margin-top:14px">Gidebildiğin marketler</h3><div class="chips" style="margin-top:8px">' + D.MARKETS.map((m) => '<button class="chip" data-act="obtog" data-f="marketler" data-v="' + m.id + '" aria-pressed="' + o.marketler.includes(m.id) + '">' + esc(m.ad) + '</button>').join('') + '</div>' +
      '<label class="f" style="margin-top:14px"><span>Alışveriş tarzın</span>' + seg('strateji', [['tek', 'Tek market'], ['iki', 'En fazla 2'], ['hepsi', 'Her yerden']], o.strateji, 'o') + '</label>' +
      '<label class="f"><span>İçme suyu</span>' + seg('su', [['musluk', 'Arıtma'], ['pet', 'Pet'], ['damacana', 'Damacana']], o.t.su, 't') + '</label>' +
      '<label class="toggle"><span>Pişirmede ayçiçek yağı kullan (salatalarda zeytinyağı kalır)</span><input type="checkbox" data-obx="yag"' + (o.t.pisirmeYagi === 'aycicek' ? ' checked' : '') + '></label>' +
      '<label class="toggle"><span>Evde tuz, baharat, salça, yağ, şeker, çay, un, pirinç, bulgur var</span><input type="checkbox" data-obx="temel"' + (o.temel ? ' checked' : '') + '></label>' +
      '<p class="tiny mute" style="margin-top:10px">Kilo, boy ve sağlık bilgilerin bu tarayıcıda saklanır. Devam ederek bu bilgilerin menünü hesaplamak için kullanılmasına onay vermiş olursun.</p>';
    if (!o.minB) setTimeout(() => { try { o.minB = FS.minBudget(obState()); } catch (e) { o.minB = null; } const el = $('#ob_min'); if (el && o.minB) el.innerHTML = 'Bu hedef ve tercihlerle besleyici bir haftanın kasaya en düşük maliyeti yaklaşık <b>' + tl0(o.minB.cash) + '</b> (kilere kalanlar düşülünce ' + tl0(o.minB.effective) + ').'; }, 60);
  }
  if (o.step > 0) h += '<div class="onb-foot"><button class="btn ghost" data-act="obback">Geri</button><button class="btn" data-act="obnext"' + (obAd() === 'profil' && (p.yas < 18 || !p.boy || !p.kilo) ? ' disabled' : '') + '>' + (o.step === OB_STEPS - 1 ? 'Menümü oluştur' : 'Devam') + '</button></div>';
  F.innerHTML = h; F.scrollTop = 0;
  if (obAd() === 'tarz') kartKaydir($('#swk'));
}
function obSpor(sp) {
  if (!sp || sp.yer === 'yok') return { aktif: false, yer: 'ev', gunler: [1, 3, 5] };
  const g = FSEX.DEF_GUN[sp.gun] || FSEX.DEF_GUN[3];
  return FSEX.norm({ aktif: true, yer: sp.yer, gunler: g.slice(), salonGunleri: sp.yer === 'karma' ? [g[0], g[g.length - 1]] : [], sure: sp.sure, seviye: sp.seviye, evEkipman: sp.dambil ? ['dambil'] : [], sakat: sp.sakat.slice(), hedefBolge: (sp.hb || []).slice() });
}
function obState() {
  const o = OB; const t = todayISO();
  const kiler = o.temel ? staples(t).k : {};
  const p = { ...o.p, ad: o.p.ad || 'Sen' };
  return { v: 1, onboarded: true, profil: p, hane: [p, ...o.hane], butce: o.butce, butceTipi: o.butceTipi, marketler: o.marketler.length ? o.marketler : ['bim', 'a101'], strateji: o.strateji,
    tercih: { ...o.t }, kiler, baslangic: t, tamam: {}, su: {}, liste: {}, fiyatlar: {}, fiyatKaynak: [], fisler: [], disari: [], kilo: [{ t, kg: p.kilo }], diyetisyen: null,
    spor: obSpor(o.spor) };
}
// ---------- öğün, mutfak, tarz ve istemediklerin (kurulum ve ayarlar ortak) ----------
let SD = null; // ayarlar taslağı (S.tercih kopyası)
const TT = (sc) => (sc === 'ob' ? OB.t : SD);
function ogunHTML(t, sc, kcal) {
  const o = t.ogunler || {}; const on = (k) => o[k] !== false;
  const s2 = o.S2 === true || (o.S2 == null && on('S') && kcal >= 2300);
  const tg = (k, l, a, chk, dis) => '<label class="toggle"><span>' + l + (a ? '<br><span class="tiny mute">' + a + '</span>' : '') + '</span><input type="checkbox" data-tt="ogunler.' + k + '" data-sc="' + sc + '"' + (chk ? ' checked' : '') + (dis ? ' disabled' : '') + '></label>';
  const sg = (k, opts, v) => '<div class="seg" role="group" style="margin:2px 0 10px">' + opts.map(([x, l]) => '<button data-act="ttsec" data-k="' + k + '" data-sc="' + sc + '" data-v="' + x + '" aria-pressed="' + (v === x) + '">' + l + '</button>').join('') + '</div>';
  let h = '<div style="margin-top:12px">';
  h += tg('K', 'Kahvaltı', '', on('K'));
  h += tg('O', 'Öğle yemeği', '', on('O'));
  if (sc !== 'ob' || on('O')) h += sg('ogleTip', [['sicak', 'Sıcak yemek'], ['soguk', 'Soğuk, yanımda götürürüm']], t.ogleTip || 'sicak');
  h += tg('A', 'Akşam yemeği', 'Her zaman planlanır', true, true);
  h += tg('Y', 'Akşamın yanına çorba ya da salata', '', on('Y'));
  h += tg('S', 'Ara öğün', '', on('S'));
  if (sc !== 'ob' || on('S')) h += sg('araTip', [['tatli', 'Tatlı'], ['tuzlu', 'Tuzlu'], ['farketmez', 'Fark etmez']], t.araTip || 'farketmez');
  h += tg('S2', 'İkinci ara öğün', 'Günlük kalorin yüksekse işine yarar', s2);
  return h + '</div>';
}
function mutfakHTML(t, sc) {
  const e = t.ekipman || {};
  const tg = (k, l, a) => '<label class="toggle"><span>' + l + (a ? '<br><span class="tiny mute">' + a + '</span>' : '') + '</span><input type="checkbox" data-tt="ekipman.' + k + '" data-sc="' + sc + '"' + (e[k] !== false && !(k === 'airfryer' && !e[k]) ? ' checked' : '') + '></label>';
  let h = '<div style="margin-top:12px">' + tg('firin', 'Fırın', '') + tg('airfryer', 'Airfryer', 'Fırın yoksa fırın yemeklerinin çoğunu bununla yaparsın') + tg('blender', 'Blender ya da el blenderı', 'Smoothie için gerekir; çorbalar onsuz da olur') + tg('duduklu', 'Düdüklü tencere', 'Yoksa nohut gibi bakliyatlar daha uzun pişer') + '</div>';
  h += '<p class="note" id="mutfakNot_' + sc + '">' + mutfakNot(e) + '</p>';
  return h;
}
function mutfakNot(e) {
  const nF = FS.FIRIN_GEREK.size, nA = [...FS.FIRIN_GEREK].filter((x) => FS.AIRFRYER_OLUR.has(x)).length;
  if (e.firin === false && !e.airfryer) return 'Fırın isteyen ' + nF + ' tarif menüne girmez.';
  if (e.firin === false && e.airfryer) return 'Fırın tariflerinden ' + nA + ' tanesini airfryer’da yaparsın, kalan ' + (nF - nA) + ' tarif menüne girmez.';
  return 'Tüm tarifler menüne girebilir.';
}
function sevmemAdaylari() {
  const say = {};
  for (const r of D.RECIPES) for (const [id, g] of r.m) { const x = ING[id]; if (!x || x.r === 'baharat' || x.r === 'yag' || g < 15 || ['tuz', 'su', 'seker', 'un', 'kuru_sogan', 'sogan', 'sarimsak', 'salca', 'limon'].includes(id)) continue; say[id] = (say[id] || 0) + 1; }
  return Object.keys(say).sort((a, b) => ING[a].ad.localeCompare(ING[b].ad, 'tr'));
}
function sevmemHTML(t, sc) {
  const sel = t.sevmem || [];
  return '<h3 style="margin-top:14px">Hiç görmek istemediğin bir şey var mı?</h3><p class="small mute" style="margin-top:4px">Seçtiklerin menüne hiç girmez.</p>' +
    '<input class="in" type="search" data-sevara="1" placeholder="Malzeme ara" aria-label="Malzeme ara" style="margin:8px 0">' +
    '<div class="chips sevlist">' + sevmemAdaylari().map((id) => '<button class="chip" data-act="ttcok" data-k="sevmem" data-sc="' + sc + '" data-v="' + id + '" data-ad="' + esc(ING[id].ad.toLocaleLowerCase('tr-TR')) + '" aria-pressed="' + sel.includes(id) + '">' + esc(ING[id].ad.replace(/ \(.*\)/, '')) + '</button>').join('') + '</div>';
}
function stilKartlari(t) {
  return FS.STIL.filter((x) => FS.D.RECIPES.filter((r) => x.has(r) && FS.eligible(r, t)).length >= 2);
}
function stilChip(x, v, sc) {
  return '<button class="chip stil' + (v > 0 ? ' sev' : v < 0 ? ' az' : '') + '" data-act="ttstil" data-sc="' + sc + '" data-v="' + x.id + '" aria-label="' + esc(x.ad) + ': ' + (v > 0 ? 'severim' : v < 0 ? 'daha az' : 'fark etmez') + '">' + (v > 0 ? '♥ ' : v < 0 ? '✕ ' : '') + esc(x.ad) + '</button>';
}
function tarzAdimHTML() {
  const t = OB.t; const K = stilKartlari(t); const i = OB.kart || 0; t.stil = t.stil || {};
  let h = '<h1>Nasıl bir hafta istersin?</h1><p class="mute" style="margin-top:6px">Sevdiğini sağa, daha az istediğini sola kaydır. Hiçbiri tamamen çıkmaz, sadece daha az ya da daha sık gelir.</p>';
  if (i < K.length) {
    const x = K[i]; const r = FS.REC[x.ornek] && FS.eligible(FS.REC[x.ornek], t) ? FS.REC[x.ornek] : FS.D.RECIPES.find((y) => x.has(y) && FS.eligible(y, t));
    h += '<div class="swwrap"><div class="swcard" id="swk" data-v="' + x.id + '"><div class="swplate">' + platedMeal({ id: r.id, ing: r.m.map(([id, g]) => ({ id, g })) }) + '</div><div class="swsay">' + (i + 1) + ' / ' + K.length + '</div><h2>' + esc(x.ad) + '</h2><p class="mute">' + esc(x.ac) + '</p><span class="swlbl sev" aria-hidden="true">Severim</span><span class="swlbl az" aria-hidden="true">Daha az</span></div></div>';
    h += '<div class="swbtns"><button class="swb az" data-act="obkart" data-v="-1" aria-label="Daha az">✕</button><button class="swb gec" data-act="obkart" data-v="0">Fark etmez</button><button class="swb sev" data-act="obkart" data-v="1" aria-label="Severim">♥</button></div>';
  } else {
    const sev = K.filter((x) => t.stil[x.id] > 0), az = K.filter((x) => t.stil[x.id] < 0);
    h += '<div class="card" style="margin-top:14px"><h3>Tercihlerin</h3><p class="tiny mute" style="margin-top:4px">Bunlar kural değil; menüde neyin daha sık geleceğini belirler. Dokunarak değiştirebilirsin.</p><div class="chips" style="margin-top:10px">' + (sev.length ? sev.map((x) => stilChip(x, 1, 'ob')).join('') : '<span class="small mute">Özellikle sevdiğin bir tarz seçmedin</span>') + '</div>' +
      (az.length ? '<div class="tiny mute" style="margin-top:12px;font-weight:700;letter-spacing:.04em">DAHA AZ</div><div class="chips" style="margin-top:6px">' + az.map((x) => stilChip(x, -1, 'ob')).join('') + '</div>' : '') +
      '<div class="btns" style="margin-top:12px"><button class="btn line sm" data-act="obkartsifir">Tekrar kaydır</button><button class="btn line sm" data-act="obkartgeri">Geri al</button></div></div>';
  }
  return h;
}
// kart kaydırma (dokunma ve fare)
function kartKaydir(el) {
  if (!el) return; let x0 = null, dx = 0;
  el.addEventListener('pointerdown', (e) => { x0 = e.clientX; dx = 0; el.setPointerCapture(e.pointerId); el.style.transition = 'none'; });
  el.addEventListener('pointermove', (e) => { if (x0 == null) return; dx = e.clientX - x0; el.style.transform = 'translateX(' + dx + 'px) rotate(' + dx / 18 + 'deg)'; el.classList.toggle('sagda', dx > 40); el.classList.toggle('solda', dx < -40); });
  const bit = () => { if (x0 == null) return; x0 = null; el.style.transition = ''; if (Math.abs(dx) > 90) { el.style.transform = 'translateX(' + (dx > 0 ? 600 : -600) + 'px) rotate(' + (dx > 0 ? 20 : -20) + 'deg)'; setTimeout(() => kartOy(dx > 0 ? 1 : -1), 160); } else { el.style.transform = ''; el.classList.remove('sagda', 'solda'); } };
  el.addEventListener('pointerup', bit); el.addEventListener('pointercancel', bit);
}
function kartOy(v) {
  const K = stilKartlari(OB.t); const x = K[OB.kart || 0]; if (!x) return;
  OB.t.stil = OB.t.stil || {}; if (v) OB.t.stil[x.id] = v; else delete OB.t.stil[x.id];
  OB.kart = (OB.kart || 0) + 1; drawOB();
}
function haftanHazirlaniyor(st, sure) {
  const F = $('#full'); const T = FS.targets(st.profil); const sl = FS.slotsFor(T.kcal, st.tercih); const e = st.tercih.ekipman || {};
  const mut = ['Ocak'].concat(e.firin !== false ? ['Fırın'] : [], e.airfryer ? ['Airfryer'] : [], e.blender !== false ? ['Blender'] : [], e.duduklu !== false ? ['Düdüklü'] : []).join(', ');
  const satir = (i, l, v) => '<div class="hzrow" style="animation-delay:' + (0.15 + i * 0.22) + 's"><span class="hzok" aria-hidden="true">' + IC.check + '</span><span>' + l + '</span><b>' + v + '</b></div>';
  F.innerHTML = '<div style="margin:auto 0;text-align:center"><div class="brand" style="justify-content:center"><svg width="36" height="36" viewBox="0 0 64 64" aria-hidden="true"><use href="#logo"/></svg><span>Fit<b>Sepet</b></span></div><h1 style="margin-top:18px">Haftan hazırlanıyor</h1><p class="mute" style="margin-top:6px">Hedeflerin, yemek tercihlerin ve bütçen bir araya getiriliyor.</p>' +
    '<div class="card hzcard" style="margin-top:18px;text-align:left">' +
    satir(0, 'Hedef', ({ ver: 'Kilo vermek', koru: 'Kilonu korumak', al: 'Kas kazanmak' })[st.profil.hedef] || '') + satir(1, 'Kalori', n0(T.kcal) + ' kcal') + satir(2, 'Protein alt sınırı', n0(T.protein) + ' g') +
    satir(3, 'Öğünler', (7 * sl.length) + ' öğün') + satir(4, 'Mutfak', esc(mut)) + satir(5, 'Bütçe', tl0(st.butce)) + '</div><div class="meter" style="margin-top:16px"><i id="hzBar" style="width:2%"></i></div></div>';
  F.hidden = false; const bar = $('#hzBar'); if (bar) setTimeout(() => { bar.style.transition = 'width ' + (sure / 1000) + 's linear'; bar.style.width = '100%'; }, 30);
}
// ---------- mutfak aletleri (sonradan ekleme / çıkarma) ----------
const EKIPMAN_AD = { firin: 'Fırın', airfryer: 'Airfryer', blender: 'Blender', duduklu: 'Düdüklü tencere' };
const ekipmanOf = (t) => Object.assign({ firin: true, airfryer: false, blender: true, duduklu: true }, (t && t.ekipman) || {});
function mutfakKart() {
  const e = ekipmanOf(S.tercih); const var_ = Object.keys(EKIPMAN_AD).filter((k) => e[k]), yok = Object.keys(EKIPMAN_AD).filter((k) => !e[k]);
  return '<div class="section"><h2>Mutfak aletlerin</h2><span><button class="link" data-act="mutfak">Değiştir</button></span></div><div class="card plain" style="padding:12px 14px"><p class="small">Ocak' + var_.map((k) => ', ' + EKIPMAN_AD[k]).join('') + '</p>' +
    (yok.length ? '<p class="tiny mute" style="margin-top:4px">Yok: ' + yok.map((k) => EKIPMAN_AD[k]).join(', ') + '. Yeni aldıysan ekle, o tarifler de menüne gelsin.</p>' : '') + '</div>';
}
function sMutfak() {
  SD = { ekipman: ekipmanOf(S.tercih) };
  openSheet(shead('Mutfak aletlerin', 'Ocak ve tencere, tava her mutfakta var sayılır') + mutfakHTML(SD, 'st') + '<div class="btns"><button class="btn block" data-act="mutfakkaydet">Kaydet</button></div>');
}
// Bugünden itibaren, yenmemiş ve test'e uyan öğünleri en uygun alternatifle değiştirir; değişen öğün sayısını döndürür
function plandanCikar(test) {
  const ti = Math.max(0, todayIdx()); let n = 0, ilk = null;
  for (let dd = ti; dd < 7; dd++) for (const ss of Object.keys(S.plan.days[dd])) {
    const ri = S.plan.days[dd][ss]; if (!ri || !test(ri) || S.tamam[dd + ss]) continue;
    let alts = []; try { alts = FS.alternatives(S, S.plan, dd, ss, 1); } catch (er) { alts = []; } if (!alts.length) continue;
    S.plan.days[dd][ss] = alts[0].id; if (S.plan.locks) delete S.plan.locks[dd + ss]; ilk = ilk || alts[0].id; n++;
  }
  return { n, ilk };
}
function finishOB() {
  olay('kurulum_bitti', { antrenman: !!(OB && OB.spor) }); S = obState(); OB = null; save();
  const t0 = Date.now(); haftanHazirlaniyor(S, 1900);
  genPlan(() => { setTimeout(() => { $('#full').hidden = true; go('bugun'); }, Math.max(0, 1900 - (Date.now() - t0))); }, { sessiz: true });
}

// ---------- olaylar ----------
document.addEventListener('click', (e) => {
  const b = e.target.closest('[data-act],[data-tab]');
  if (!b) { if (e.target.id === 'sheet') closeSheet(); return; }
  if (b.dataset.tab) { go(b.dataset.tab); return; }
  const a = b.dataset.act, d = +b.dataset.d, s = b.dataset.s, v = b.dataset.v;
  switch (a) {
    case 'tab': closeSheet(); go(v); break;
    case 'izinver': case 'izinred': if (window.FSIZ) FSIZ.ayarla('istatistik', a === 'izinver'); if (a === 'izinver') olay('istatistik_izni'); render(); toast(a === 'izinver' ? 'Teşekkürler, yardımın için' : 'Tamam, istatistik gönderilmeyecek'); break;
    case 'close': closeSheet(); break;
    case 'settings': sSettings(); break;
    case 'meal': sRecipe(d, s); break;
    case 'done': {
      const k = d + s; const R = fullRep(); const m = R.days[d].meals.find((x) => x.slot === s);
      if (S.tamam[k]) delete S.tamam[k]; else { S.tamam[k] = true; const used = FS.consume(S, m, R.H); if (used.length) toast(m.ad + ': ' + used.length + ' malzeme kilerden düşüldü'); }
      save(); if (!$('#sheet').hidden) sRecipe(d, s); render(); break;
    }
    case 'mutfak': sMutfak(); break;
    case 'mutfakkaydet': {
      const once = ekipmanOf(S.tercih), sonra = Object.assign({}, once, SD.ekipman);
      const eklenen = Object.keys(EKIPMAN_AD).filter((k) => !once[k] && sonra[k]), cikan = Object.keys(EKIPMAN_AD).filter((k) => once[k] && !sonra[k]);
      if (!eklenen.length && !cikan.length) { closeSheet(); break; }
      const yeniTarif = D.RECIPES.filter((r) => FS.eligible(r, Object.assign({}, S.tercih, { ekipman: sonra })) && !FS.eligible(r, S.tercih)).length;
      S.tercih.ekipman = sonra; olay('mutfak_degisti', { eklenen: eklenen.length, cikan: cikan.length });
      const deg = plandanCikar((ri) => !FS.ekipmanUygun(REC[ri], S.tercih));
      save(); render();
      let h = shead('Mutfak güncellendi');
      if (eklenen.length) h += '<p><b>' + eklenen.map((k) => EKIPMAN_AD[k]).join(', ') + '</b> eklendi.' + (yeniTarif ? ' Artık ' + yeniTarif + ' tarif daha menüne gelebilir.' : '') + '</p>';
      if (cikan.length) h += '<p style="margin-top:8px"><b>' + cikan.map((k) => EKIPMAN_AD[k]).join(', ') + '</b> çıkarıldı.' + (deg.n ? ' Bu aleti isteyen ' + deg.n + ' öğün, kalan günlerde en uygun yemekle değiştirildi.' : ' Kalan günlerde onu isteyen yemek yoktu.') + '</p>';
      if (yeniTarif) h += '<p class="small mute" style="margin-top:10px">Şu anki menün geçerli. Yeni tariflerin de gelmesi için kalan günleri yeniden düzenleyebilirsin; yediğin ve kilitlediğin öğünler değişmez.</p><div class="btns"><button class="btn" data-act="regenkalan">Kalan günleri yenile</button><button class="btn ghost" data-act="close">Şimdilik kalsın</button></div>';
      else h += '<div class="btns"><button class="btn" data-act="close">Tamam</button></div>';
      openSheet(h); break;
    }
    case 'regenkalan': closeSheet(); genPlan(() => { render(); toast('Kalan günler yeni tariflerle düzenlendi'); }, { keepLocks: true, gecmisiKoru: true }); break;
    case 'obkart': kartOy(+v); break;
    case 'obkartsifir': OB.t.stil = {}; OB.kart = 0; drawOB(); break;
    case 'obkartgeri': { const K = stilKartlari(OB.t); OB.kart = Math.max(0, (OB.kart || K.length) - 1); if (K[OB.kart]) delete OB.t.stil[K[OB.kart].id]; drawOB(); break; }
    case 'ttsec': { const T = TT(b.dataset.sc); T[b.dataset.k] = v; b.parentElement.querySelectorAll('button').forEach((c) => c.setAttribute('aria-pressed', String(c === b))); break; }
    case 'ttcok': { const T = TT(b.dataset.sc); const k = b.dataset.k; const arr = T[k] = T[k] || []; const i = arr.indexOf(v); if (i >= 0) arr.splice(i, 1); else arr.push(v); b.setAttribute('aria-pressed', String(i < 0)); if (b.dataset.sc === 'ob') OB.minB = null; break; }
    case 'ttstil': { const T = TT(b.dataset.sc); T.stil = T.stil || {}; const cur = +T.stil[v] || 0; const nx = cur === 0 ? 1 : cur === 1 ? -1 : 0; if (nx) T.stil[v] = nx; else delete T.stil[v]; const x = FS.STIL.find((y) => y.id === v); b.outerHTML = stilChip(x, nx, b.dataset.sc); break; }
    case 'gizgerial': { SD.istemem = (SD.istemem || []).filter((x) => x !== v); const row = b.closest('.ing'); if (row) row.remove(); toast('Tekrar önerilebilir; kaydedince geçerli olur'); break; }
    case 'adim': { const on = b.getAttribute('aria-pressed') !== 'true'; b.setAttribute('aria-pressed', String(on)); break; }
    case 'ikitutar': openSheet(shead('Neden iki tutar?') + '<p>Market ürünleri paketle satılır. Tarif 200 g nohut istiyorsa sen 1 kg’lık paketi alırsın.</p><p style="margin-top:10px"><b>Toplam</b>, kasada ödeyeceğin tutardır. <b>Bu hafta yiyeceklerin</b>, o paketlerden bu hafta menünde kullanılacak kısmın değeridir.</p><p style="margin-top:10px">Aradaki fark kilerine girer: bakliyat, makarna, yağ gibi dayanıklı ürünler sonraki haftalarda kullanılır, FitSepet onları bir daha almanı istemez. Bu yüzden bu hafta ödediğinin bir kısmı aslında sonraki haftaların alışverişidir.</p>'); break;
    case 'istemem': {
      const ri = S.plan.days[d][s]; const r = REC[ri]; if (!r) break;
      S.tercih.istemem = S.tercih.istemem || []; if (!S.tercih.istemem.includes(ri)) S.tercih.istemem.push(ri);
      const { n, ilk: yeni } = plandanCikar((x) => x === ri);
      save(); closeSheet(); render(); olay('tarif_gizlendi');
      toast(r.ad + ' bir daha önerilmeyecek' + (yeni ? '; yerine ' + REC[yeni].ad + ' geldi' + (n > 1 ? ' (' + n + ' öğün)' : '') : '')); break;
    }
    case 'disekle': sDisari(d, s || '', null); break;
    case 'disedit': { const x = (S.disari || []).find((e) => e.id === v); if (!x) break; const di = daysBetween(S.baslangic, x.tarih); if (di >= 0 && di < 7) sDisari(di, x.slot, v); break; }
    case 'disslot': { b.parentElement.querySelectorAll('.chip').forEach((c) => c.setAttribute('aria-pressed', String(c === b))); break; }
    case 'dishazir': {
      const p = DISARI_HAZIR.find((x) => x.id === v); if (!p) break;
      b.parentElement.querySelectorAll('.chip').forEach((c) => c.setAttribute('aria-pressed', String(c === b)));
      const pf = (PORSIYON[$('#dpor').value] || PORSIYON.n).f;
      $('#dad').value = p.ad; $('#dkcal').value = Math.round(p.k * pf / 5) * 5; $('#dp').value = Math.round(p.p * pf); $('#dhazir').value = p.id;
      const f = S.disariFiyat && S.disariFiyat[p.id]; if (f && !$('#dtl').value) $('#dtl').value = f;
      break;
    }
    case 'dispor': {
      const eski = (PORSIYON[$('#dpor').value] || PORSIYON.n).f, yeni = (PORSIYON[v] || PORSIYON.n).f;
      b.parentElement.querySelectorAll('.chip').forEach((c) => c.setAttribute('aria-pressed', String(c === b))); $('#dpor').value = v;
      const hp = DISARI_HAZIR.find((x) => x.id === $('#dhazir').value);
      if (hp && hp.ad === $('#dad').value.trim()) { $('#dkcal').value = Math.round(hp.k * yeni / 5) * 5; $('#dp').value = Math.round(hp.p * yeni); }
      else { const kc = +$('#dkcal').value, pr = +$('#dp').value; if (kc) $('#dkcal').value = Math.round(kc / eski * yeni / 5) * 5; if (pr) $('#dp').value = Math.round(pr / eski * yeni); }
      break;
    }
    case 'dissave': {
      const ad = $('#dad').value.trim(); if (!ad) { toast('Ne yediğini yaz ya da listeden seç'); $('#dad').focus(); break; }
      const sel = $('#dslot .chip[aria-pressed="true"]'); const slot = sel ? sel.dataset.v : '';
      const kcal = Math.max(0, Math.round(+$('#dkcal').value || 0)), pr = Math.max(0, Math.round(+$('#dp').value || 0));
      const tlv = Math.max(0, Math.round((+String($('#dtl').value).replace(',', '.') || 0) * 100) / 100);
      const hz = $('#dhazir').value; const hp = DISARI_HAZIR.find((x) => x.id === hz); const tarih = dayISO(d);
      S.disari = (S.disari || []).filter((e) => e.id !== v && !(slot && e.tarih === tarih && e.slot === slot));
      S.disari.push({ id: v || 'd' + Date.now(), tarih, slot, ad, kcal, p: pr, tl: tlv, h: hp && hp.ad === ad ? hz : '', por: PORSIYON[$('#dpor').value] ? $('#dpor').value : 'n' });
      if (hp && hp.ad === ad && tlv) { S.disariFiyat = S.disariFiyat || {}; S.disariFiyat[hz] = tlv; }
      if (slot) delete S.tamam[d + slot];
      save(); closeSheet(); render(); toast(v ? 'Güncellendi' : 'Dışarıda yediğin eklendi'); olay('disarida_yedi', { hazir: !!(hp && hp.ad === ad), ogun: slot ? 'ogun' : 'ekstra' }); break;
    }
    case 'dissil': { S.disari = (S.disari || []).filter((e) => e.id !== v); save(); if (!$('#sheet').hidden) closeSheet(); render(); toast('Kayıt silindi'); break; }
    case 'lock': { S.plan.locks = S.plan.locks || {}; if (S.plan.locks[d + s]) delete S.plan.locks[d + s]; else S.plan.locks[d + s] = true; save(); sRecipe(d, s); render(); break; }
    case 'swap': sSwap(d, s); break;
    case 'altpick': { S.plan.days[d][s] = v; S.plan.locks = S.plan.locks || {}; S.plan.locks[d + s] = true; delete S.tamam[d + s]; save(); closeSheet(); render(); toast(REC[v].ad + ' eklendi ve kilitlendi'); break; }
    case 'day': menuDay = +v; render(); break;
    case 'regen': genPlan(() => render(), { keepLocks: true }); break;
    case 'cheaper': S.butce = Math.max(400, Math.round(Math.min(S.butce, fullRep().total) * 0.9 / 50) * 50); save(); genPlan(() => { render(); toast('Bütçe ' + tl0(S.butce) + ' olarak güncellendi'); }, { keepLocks: true }); break;
    case 'unlock': S.plan.locks = {}; save(); render(); break;
    case 'newweek': S.baslangic = todayISO(); S.tamam = {}; S.liste = {}; save(); genPlan(() => render()); break;
    case 'water': { const k = todayISO(); const cur = S.su[k] || 0; S.su[k] = +v === cur ? +v - 1 : +v; save(); render(); break; }
    case 'strat': S.strateji = v; save(); render(); break;
    case 'item': sItem(v); break;
    case 'lcheck': if (S.liste[v]) delete S.liste[v]; else S.liste[v] = true; save(); render(); break;
    case 'addbought': {
      const R = restRep(); const got = R.list.filter((x) => S.liste[x.id]); const by = {};
      got.forEach((x) => { FS.addToPantry(S, x.id, x.pick.bought, todayISO()); (by[x.pick.m] = by[x.pick.m] || []).push({ ad: x.ad, ingId: x.id, g: x.pick.bought, tutar: Math.round(x.pick.cost * 100) / 100 }); });
      Object.entries(by).forEach(([m, k]) => S.fisler.push({ id: 'l' + Date.now() + m, market: m, tarih: todayISO(), toplam: Math.round(k.reduce((t, y) => t + y.tutar, 0) * 100) / 100, kalemler: k, liste: true }));
      S.liste = {}; save(); render(); toast(got.length + ' ürün kilere eklendi, harcama yazıldı'); break;
    }
    case 'install': if (installEvt) { installEvt.prompt(); installEvt.userChoice.finally(() => { installEvt = null; render(); }); } break;
    case 'instclose': S.kurulumKapat = true; save(); render(); break;
    case 'backup': {
      const data = JSON.stringify({ app: 'fitsepet', surum: SURUM, tarih: new Date().toISOString(), S }, null, 1);
      try {
        const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([data], { type: 'application/json' })); a.download = 'fitsepet-yedek-' + todayISO() + '.json';
        document.body.appendChild(a); a.click(); setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 1500); toast('Yedek dosyası indirildi');
      } catch (x) { navigator.clipboard.writeText(data).then(() => toast('Yedek panoya kopyalandı'), () => toast('Yedek alınamadı')); }
      break;
    }
    case 'sharelist': {
      const R = restRep(); let t = 'FitSepet alışveriş listesi (' + R.chosen.map((m) => MK[m].ad).join(' + ') + ')\n'; let aisle = null;
      R.list.forEach((x) => { if (x.r !== aisle) { aisle = x.r; t += '\n' + D.AISLES.find((y) => y.id === aisle).ad + '\n'; } t += '- ' + x.ad + ': ' + x.pick.parts.map((p) => p.label === 'tartılı' ? FS.gram(p.g) : p.n + ' × ' + p.label).join(' + ') + ' (' + MK[x.pick.m].ad + ', ' + tl(x.pick.cost) + ')\n'; });
      t += '\nToplam: ' + tl(R.total);
      olay('paylasildi', { tur: 'liste' }); if (navigator.share) navigator.share({ title: 'Alışveriş listesi', text: t }).catch(() => {}); else navigator.clipboard.writeText(t).then(() => toast('Liste panoya kopyalandı'), () => toast('Paylaşılamadı'));
      break;
    }
    case 'copylist': {
      const R = restRep(); let t = 'FitSepet alışveriş listesi (' + R.chosen.map((m) => MK[m].ad).join(' + ') + ')\n'; let aisle = null;
      R.list.forEach((x) => { if (x.r !== aisle) { aisle = x.r; t += '\n' + D.AISLES.find((y) => y.id === aisle).ad + '\n'; } t += '- ' + x.ad + ': ' + x.pick.parts.map((p) => p.label === 'tartılı' ? FS.gram(p.g) : p.n + ' × ' + p.label).join(' + ') + ' (' + MK[x.pick.m].ad + ', ' + tl(x.pick.cost) + ')\n'; });
      t += '\nToplam: ' + tl(R.total);
      navigator.clipboard.writeText(t).then(() => toast('Liste panoya kopyalandı'), () => toast('Kopyalanamadı; bu görünüm panoya izin vermiyor'));
      break;
    }
    case 'rcdemo': { const j = JSON.parse(JSON.stringify(RC_DEMO)); j.tarih = todayISO(); j.toplam = j.kalemler.reduce((t, k) => t + k.tutar, 0); j.ornek = true; reviewReceipt(j); break; }
    case 'rcok': confirmReceipt(); break;
    case 'rcopen': {
      const f = S.fisler.find((x) => x.id === v); if (!f) break;
      let h = shead(esc(MK[f.market] ? MK[f.market].ad : f.market), esc(shortDate(f.tarih)) + (f.ornek ? ' · örnek' : '')) + '<div class="receipt" style="margin-top:0">';
      f.kalemler.forEach((k) => { h += '<div class="rl"><span>' + esc(k.ad) + (k.g ? ' · ' + esc(FS.gram(k.g)) : '') + (k.ingId ? '' : ' · gıda dışı') + '</span><span>' + tl(k.tutar) + '</span></div>'; });
      h += '<hr><div class="rl tot"><span>TOPLAM</span><span>' + tl(f.toplam) + '</span></div></div><button class="btn line sm" data-act="rcdel" data-v="' + esc(f.id) + '">Fişi sil</button>'; openSheet(h); break;
    }
    case 'rcdel': S.fisler = S.fisler.filter((x) => x.id !== v); save(); closeSheet(); render(); break;
    case 'pedit': sPantryEdit(v); break;
    case 'psave': { const g = +$('#pg').value; if (g > 0) S.kiler[v].g = g; else delete S.kiler[v]; save(); closeSheet(); render(); break; }
    case 'pdel': delete S.kiler[v]; save(); closeSheet(); render(); break;
    case 'padd': sPantryAdd(); break;
    case 'padd2': { const id = $('#pid').value, g = +$('#pg').value; if (g > 0) FS.addToPantry(S, id, g, todayISO()); save(); closeSheet(); render(); toast(ING[id].ad + ' kilere eklendi'); break; }
    case 'cook': sCook(); break;
    case 'cookai': cookAI(); break;
    case 'wadd': sWeight(); break;
    case 'wsave': { const kg = +$('#wkg').value; if (kg > 25 && kg < 300) { S.kilo = (S.kilo || []).filter((x) => x.t !== todayISO()); S.kilo.push({ t: todayISO(), kg }); S.profil.kilo = kg; save(); closeSheet(); render(); toast('Kaydedildi. Hedeflerin yeni kilona göre güncellendi.'); } break; }
    case 'diyet': sDiet(); break;
    case 'spkur': S.spor = FSEX.norm({ aktif: true, yer: v, gunler: [1, 3, 5], salonGunleri: v === 'karma' ? [1, 5] : [], sure: 30, seviye: 1 }); delete S.sporKapat; syncEk(); save(); render(); spDraft = null; sSpor(); break;
    case 'spkapat': S.sporKapat = true; save(); render(); break;
    case 'spgun': sporGun = v; render(); break;
    case 'spyer': { const t = b.dataset.d; S.spor.yerGun = S.spor.yerGun || {}; const sp0 = FSEX.norm(Object.assign({}, S.spor, { yerGun: {} })); const def = (FSEX.session(sp0, S.profil, t) || {}).yer; if (v === def) delete S.spor.yerGun[t]; else S.spor.yerGun[t] = v; if (S.spor.degis) delete S.spor.degis[t]; syncEk(); save(); render(); toast(v === 'salon' ? 'Bu gün salon antrenmanı' : 'Bu gün ev antrenmanı'); break; }
    case 'spbasla': plOpen(b.dataset.d); break;
    case 'spayar': spDraft = null; if (!S.spor) S.spor = FSEX.norm({ aktif: true }); sSpor(); break;
    case 'spd': { const f = b.dataset.f; spDraft[f] = f === 'sure' || f === 'seviye' ? +v : v; if (f === 'yer' && v === 'karma' && !(spDraft.salonGunleri || []).length) spDraft.salonGunleri = [spDraft.gunler[0], spDraft.gunler[spDraft.gunler.length - 1]].filter((x, i, a) => a.indexOf(x) === i); sSpor(); break; }
    case 'spdgun': { const g = +v; const i = spDraft.gunler.indexOf(g); if (i >= 0) { spDraft.gunler.splice(i, 1); spDraft.salonGunleri = (spDraft.salonGunleri || []).filter((x) => x !== g); } else spDraft.gunler.push(g); spDraft.gunler.sort((a, c) => ((a + 6) % 7) - ((c + 6) % 7)); sSpor(); break; }
    case 'spdsalon': { const g = +v; spDraft.salonGunleri = spDraft.salonGunleri || []; const i = spDraft.salonGunleri.indexOf(g); if (i >= 0) spDraft.salonGunleri.splice(i, 1); else spDraft.salonGunleri.push(g); sSpor(); break; }
    case 'spdhb': { const a2 = spDraft.hedefBolge = spDraft.hedefBolge || []; const i = a2.indexOf(v); if (i >= 0) a2.splice(i, 1); else if (a2.length >= 3) { toast('En fazla 3 bölge seçebilirsin'); break; } else a2.push(v); sSpor(); break; }
    case 'spbolge': spDraft = null; sSpor(); setTimeout(() => { const el = $('#hbsec'); if (el) el.scrollIntoView({ block: 'start' }); }, 30); break;
    case 'lib': sLib(); break;
    case 'libg': LIB.g = v; sLib(); break;
    case 'liby': LIB.y = v; sLib(); break;
    case 'libex': $('#sheetBody').dataset.lib = ''; sEx(v, null, null, true); break;
    case 'spdalet': { const sc = $('#sheet .panel').scrollTop; const a2 = spDraft.salonYok = spDraft.salonYok || []; const i = a2.indexOf(v); if (i >= 0) a2.splice(i, 1); else a2.push(v); ALET_ACIK = true; sSpor(); $('#sheet .panel').scrollTop = sc; break; }
    case 'spalet': spDraft = null; ALET_ACIK = true; sSpor(); setTimeout(() => { const el = $('#aletsec'); if (el) el.scrollIntoView({ block: 'start' }); }, 30); break;
    case 'aletyok': case 'aletvar': { olay(a === 'aletyok' ? 'alet_yok' : 'alet_var', { alet: v }); S.spor = S.spor || FSEX.defaults(); const a2 = S.spor.salonYok = (S.spor.salonYok || []).filter((x) => x !== v); if (a === 'aletyok') a2.push(v); syncEk(); save(); closeSheet(); render(); const A = FSEX.ALET.find((x) => x.id === v); toast(a === 'aletyok' ? A.ad + ' planından çıkarıldı, yerine benzerleri geldi' : A.ad + ' yeniden planda'); break; }
    case 'spdsakat': { spDraft.sakat = spDraft.sakat || []; const i = spDraft.sakat.indexOf(v); if (i >= 0) spDraft.sakat.splice(i, 1); else spDraft.sakat.push(v); sSpor(); break; }
    case 'spkaydet': { const eskiYer = S.spor && S.spor.yer; S.spor = FSEX.norm(spDraft); S.spor.degis = {}; if (eskiYer !== S.spor.yer) S.spor.yerGun = {}; } syncEk(); spDraft = null; delete S.sporKapat; save(); closeSheet(); sporGun = null; render(); toast('Antrenman planın güncellendi'); break;
    case 'ex': sEx(v, s, b.dataset.d); break;
    case 'exswap': sExSwap(s, b.dataset.d); break;
    case 'expick': { olay('hareket_degisti', { kendi_secimi: !!v }); const t = b.dataset.d; S.spor.degis = S.spor.degis || {}; S.spor.degis[t] = S.spor.degis[t] || {}; if (v) S.spor.degis[t][s] = v; else delete S.spor.degis[t][s]; syncEk(); save(); closeSheet(); render(); toast(v ? FSEX.EXI[v].ad + ' eklendi' : 'Önerilen harekete dönüldü'); break; }
    case 'fxtoggle': { const host = b.parentElement.querySelector('[data-fx]'); FSEX.toggle(host); break; }
    case 'plkapat': if (!PL) break; if (PL.i === 0 || PL.i >= PL.steps.length) plClose(false); else { clearInterval(PL.iv); PL.calisiyor = false; PL.erken = true; PL.i = PL.steps.length; plDraw(); } break;
    case 'plbitir': plClose(true); break;
    case 'plvazgec': plClose(false); break;
    case 'plsonraki': { if (!PL) break; const st = PL.steps[PL.i]; const kg = $('[data-plk="kg"]'), tk = $('[data-plk="tekrar"]'); if (st && st.tip === 'is' && kg && (+kg.value > 0 || (tk && +tk.value > 0))) PL.kayit[st.it.ex] = { kg: +kg.value || 0, tekrar: tk ? +tk.value || 0 : 0 }; plNext(); break; }
    case 'plgeri': if (!PL) break; clearInterval(PL.iv); PL.calisiyor = false; PL.kalan = null; PL.i = Math.max(0, PL.i - 1); while (PL.i > 0 && PL.steps[PL.i].tip === 'din') PL.i--; PL.done.delete(PL.i); plDraw(); break;
    case 'plbaslat': { if (!PL) break; const st = PL.steps[PL.i]; const tot = st.it.dk ? st.it.dk * 60 : st.it.sn; if (PL.kalan != null && PL.kalan > 0 && PL.kalan < tot) { PL.calisiyor = true; clearInterval(PL.iv); PL.iv = setInterval(plTick, 250); } else plStartTimer(tot); plDraw(); break; }
    case 'pldur': if (!PL) break; PL.calisiyor = false; clearInterval(PL.iv); plDraw(); break;
    case 'plek': if (!PL) break; PL.kalan += 15; { const el = $('#plt'); if (el) el.textContent = fmtSn(PL.kalan); } break;
    case 'havuzevet': { const hv = FSHAVUZ.durum(S); hv.onay = true; let n = 0; if (havuzBekleyen) { n = FSHAVUZ.kuyrugaEkle(S, havuzBekleyen.market, havuzBekleyen.tarih, havuzBekleyen.kalemler); havuzBekleyen = null; } save(); closeSheet(); toast(n ? 'Teşekkürler, ' + n + ' fiyat ortak havuza gidiyor' : 'Fiyat paylaşımı açıldı'); havuzSync(true); break; }
    case 'havuzhayir': { FSHAVUZ.durum(S).onay = false; havuzBekleyen = null; save(); closeSheet(); toast('Fiyatların yalnızca bu telefonda kalacak'); break; }
    case 'havuzac': { havuzBekleyen = null; sHavuzOnay(); break; }
    case 'havuzkapat': { const hv = FSHAVUZ.durum(S); hv.onay = false; hv.kuyruk = []; save(); toast('Fiyat paylaşımı kapatıldı'); sSettings(); break; }
    case 'havuzcek': { if (navigator.onLine === false) { toast('İnternet yok'); break; } toast('Fiyatlar güncelleniyor…'); FSHAVUZ.gonder(S).then(() => FSHAVUZ.cek(S, true)).then((ok) => { save(); toast(ok ? 'Ortak fiyatlar güncellendi' : 'Şu an güncellenemedi, sonra tekrar dene'); if (!$('#sheet').hidden) sSettings(); render(); }); break; }
    case 'diyetok': { olay('paylasildi', { tur: 'plan' }); const t = dietText($('#dnot').value.trim().slice(0, 500)); if (navigator.share) navigator.share({ title: 'FitSepet planım', text: t }).catch(() => {}); else navigator.clipboard.writeText(t).then(() => toast('Plan panoya kopyalandı'), () => toast('Paylaşılamadı')); break; }
    case 'diyetkopya': { const t = dietText($('#dnot').value.trim().slice(0, 500)); navigator.clipboard.writeText(t).then(() => toast('Plan panoya kopyalandı'), () => toast('Kopyalanamadı')); break; }
    case 'export': { navigator.clipboard.writeText(JSON.stringify(S, null, 1)).then(() => toast('Verin JSON olarak panoya kopyalandı'), () => toast('Kopyalanamadı')); break; }
    case 'demo': closeSheet(); S = demoState(); save(); genPlan(() => { S.tamam['0K'] = true; save(); go('bugun'); }); break;
    case 'wipe': try { localStorage.removeItem(KEY); } catch (x) { /* yok */ } S = null; closeSheet(); render(); startOnboarding(); break;
    case 'setsave': saveSettings(); break;
    case 'mk': b.setAttribute('aria-pressed', b.getAttribute('aria-pressed') !== 'true'); break;
    case 'maddset': { const box = $('#s_hane'); const i = box.children.length + 1; box.insertAdjacentHTML('beforeend', memberRow({ ad: '', yas: 30, cinsiyet: 'k', boy: 165, kilo: 65, hedef: 'koru' }, i)); break; }
    case 'mdel': { const el = b.closest('[data-mem]'); if (el) el.remove(); break; }
    // onboarding
    case 'obnext': olay('kurulum_adim', { adim: OB.step + 1 }); if (obAd() === 'hane') OB.hane = readMembers($('#ob_hane')); if (OB.step >= OB_STEPS - 1) finishOB(); else { OB.step++; if (obAd() === 'butce') OB.minB = null; drawOB(); } break;
    case 'obsp': { const f = b.dataset.f; OB.spor[f] = ['gun', 'sure', 'seviye'].includes(f) ? +v : v; drawOB(); break; }
    case 'obsphb': { const a2 = OB.spor.hb = OB.spor.hb || []; const i = a2.indexOf(v); if (i >= 0) a2.splice(i, 1); else if (a2.length >= 3) { toast('En fazla 3 bölge seçebilirsin'); break; } else a2.push(v); drawOB(); break; }
    case 'obspsakat': { const a2 = OB.spor.sakat; const i = a2.indexOf(v); if (i >= 0) a2.splice(i, 1); else a2.push(v); drawOB(); break; }
    case 'obback': if (obAd() === 'hane') OB.hane = readMembers($('#ob_hane')); OB.step = Math.max(0, OB.step - 1); drawOB(); break;
    case 'obdemo': $('#full').hidden = true; OB = null; S = demoState(); save(); genPlan(() => { S.tamam['0K'] = true; save(); go('bugun'); }); break;
    case 'obset': { const sc = b.dataset.sc, f = b.dataset.f; const val = f === 'aktivite' ? +v : v; if (sc === 'p') OB.p[f] = val; else if (sc === 't') OB.t[f] = val; else OB[f] = val; if (f === 'butceTipi' || f === 'strateji') OB.minB = null; drawOB(); break; }
    case 'obtog': { const f = b.dataset.f; const arr = f === 'marketler' ? OB.marketler : OB.t[f]; const i = arr.indexOf(v); if (i >= 0) arr.splice(i, 1); else arr.push(v); OB.minB = null; drawOB(); break; }
    case 'obadd': { OB.hane = readMembers($('#ob_hane')); OB.hane.push(v === 'c' ? { ad: 'Çocuk', yas: 8, cinsiyet: 'k', boy: 128, kilo: 26, hedef: 'koru', cocuk: true } : { ad: 'Eşim', yas: 32, cinsiyet: OB.p.cinsiyet === 'k' ? 'e' : 'k', boy: 172, kilo: 72, hedef: 'koru', aktivite: 1.375 }); OB.butce = Math.round(OB.butce * 1.0 + (v === 'c' ? 700 : 1100)); drawOB(); break; }
  }
});
document.addEventListener('input', (e) => {
  if (e.target.dataset.sevara) { const q = e.target.value.trim().toLocaleLowerCase('tr-TR'); e.target.parentElement.querySelectorAll('.sevlist .chip').forEach((c) => { c.hidden = !!q && !c.dataset.ad.includes(q); }); }
  if (e.target.id === 'dad') { // yemeğin adı hazır seçenekten farklılaşınca seçili çipi kaldır
    const hp = DISARI_HAZIR.find((x) => x.id === $('#dhazir').value);
    if (hp && hp.ad !== e.target.value.trim()) { $('#dhazir').value = ''; document.querySelectorAll('[data-act=dishazir][aria-pressed=true]').forEach((c) => c.setAttribute('aria-pressed', 'false')); }
  }
  const t = e.target;
  if (t.dataset.ob) { const f = t.dataset.ob; OB.p[f] = f === 'ad' ? t.value : +t.value; if (f !== 'ad') { clearTimeout(drawOB._t); drawOB._t = setTimeout(() => { const pos = t.dataset.ob; drawOB(); const el = document.querySelector('[data-ob="' + pos + '"]'); if (el) { el.focus(); const L = el.value.length; try { el.setSelectionRange(L, L); } catch (x) { /* sayı alanı */ } } }, 700); } }
  if (t.dataset.obn) { OB.t[t.dataset.obn] = Math.max(0, +t.value || 0); }
  if (t.dataset.obr) { OB.butce = +t.value; const el = $('#ob_bv'); if (el) el.textContent = tl0(OB.butce); }
  if (t.id === 's_butce') { $('#s_bv').textContent = tl0(+t.value); }
  if (t.dataset.rc && pendingReceipt) { const i = +t.dataset.i; const l = pendingReceipt.lines[i]; if (t.dataset.rc === 'g') l.g = Math.max(0, +t.value || 0); }
});
document.addEventListener('change', (e) => {
  const t = e.target;
  if (t.dataset.obc) { OB.p[t.dataset.obc] = t.checked; }
  if (t.dataset.tt) {
    const T = TT(t.dataset.sc); const [grp, k] = t.dataset.tt.split('.'); T[grp] = T[grp] || {};
    if (grp === 'ogunler' && !t.checked && ((k === 'K' && T.ogunler.O === false) || (k === 'O' && T.ogunler.K === false))) { t.checked = true; toast('Kahvaltı ve öğleden en az biri kalmalı'); return; }
    T[grp][k] = t.checked;
    if (grp === 'ekipman') { const nt = $('#mutfakNot_' + t.dataset.sc); if (nt) nt.textContent = mutfakNot(T.ekipman); }
    if (t.dataset.sc === 'ob') { OB.minB = null; if (grp === 'ogunler') drawOB(); }
  }
  if (t.dataset.obt) { OB.t[t.dataset.obt] = t.checked; OB.minB = null; }
  if (t.dataset.obx === 'yag') OB.t.pisirmeYagi = t.checked ? 'aycicek' : 'zeytin';
  if (t.dataset.obx === 'temel') { OB.temel = t.checked; OB.minB = null; }
  if (t.dataset.izin && window.FSIZ) { FSIZ.ayarla(t.dataset.izin, t.checked); toast(t.checked ? 'Açıldı' : 'Kapatıldı'); }
  if (t.dataset.spx && spDraft) { if (t.dataset.spx === 'aktif') spDraft.aktif = t.checked; else if (t.dataset.spx === 'makine') spDraft.makine = t.checked; else { spDraft.evEkipman = (spDraft.evEkipman || []).filter((x) => x !== t.dataset.spx); if (t.checked) spDraft.evEkipman.push(t.dataset.spx); } }
  if (t.dataset.obs && OB) { OB.spor.dambil = t.checked; }
  if (t.dataset.obn && obAd() === 'tercih') drawOB();
  if (t.dataset.rc && pendingReceipt) { const l = pendingReceipt.lines[+t.dataset.i]; if (t.dataset.rc === 'on') l.on = t.checked; if (t.dataset.rc === 'ing') l.ingId = t.value || null; if (t.dataset.rc === 't') l.tutar = Math.max(0, +t.value || 0); if (t.dataset.rc === 'g') l.g = Math.max(0, +t.value || 0); const y = $('#sheet .panel').scrollTop; drawReview(); $('#sheet .panel').scrollTop = y; }
});
document.addEventListener('change', (e) => {
  const t = e.target; if (t.id !== 'restoreFile' || !t.files || !t.files[0]) return;
  const rd = new FileReader();
  rd.onload = () => {
    try { const j = JSON.parse(rd.result); const st = j && j.app === 'fitsepet' ? j.S : j; if (!st || !st.profil || !st.plan) throw new Error('x'); S = st; save(); closeSheet(); start({ S }); toast('Yedek geri yüklendi'); }
    catch (x) { toast('Bu dosya bir FitSepet yedeği değil'); }
  };
  rd.readAsText(t.files[0]);
});
document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && !$('#sheet').hidden) closeSheet(); });
window.addEventListener('hashchange', () => { const h = location.hash.slice(1); if (['bugun', 'menu', 'spor', 'liste', 'kiler', 'butce'].includes(h) && h !== tab && S && S.plan) go(h); });

// ---------- açılış ----------
function start(data) {
  S = (data && data.S) || load();
  const h = location.hash.slice(1); if (['bugun', 'menu', 'spor', 'liste', 'kiler', 'butce'].includes(h)) tab = h;
  if (window.claude && window.claude.hot && window.claude.hot.snapshot) { try { window.claude.hot.snapshot(() => ({ S })); } catch (e) { /* yok */ } }
  if (!S || !S.onboarded) { startOnboarding(); return; }
  ['tamam', 'su', 'liste', 'fiyatlar', 'kiler'].forEach((k) => { if (!S[k] || typeof S[k] !== 'object') S[k] = {}; });
  ['fiyatKaynak', 'fisler', 'kilo'].forEach((k) => { if (!Array.isArray(S[k])) S[k] = []; });
  S.tercih = S.tercih || {}; S.hane = S.hane && S.hane.length ? S.hane : [S.profil]; S.hane[0] = S.profil;
  if (window.FSHAVUZ) FSHAVUZ.durum(S);
  if (!S.plan) { genPlan(() => render()); return; }
  if (syncEk()) save();
  ver++; render(); setTimeout(havuzSync, 1500); setTimeout(() => resmiYukle(false), 300);
}
window.addEventListener('online', () => havuzSync());
window.addEventListener('beforeinstallprompt', (e) => { e.preventDefault(); installEvt = e; if (S && S.plan && tab === 'bugun') render(); });
if ('serviceWorker' in navigator && window.self === window.top && (location.protocol === 'https:' || location.hostname === 'localhost' || location.hostname === '127.0.0.1')) {
  navigator.serviceWorker.register('sw.js').then((reg) => {
    reg.addEventListener('updatefound', () => { const w = reg.installing; if (w) w.addEventListener('statechange', () => { if (w.state === 'installed' && navigator.serviceWorker.controller) toast('Yeni sürüm hazır; uygulamayı kapatıp açınca gelir'); }); });
  }).catch(() => { /* çerçeve içinde ya da desteklenmiyor */ });
}
const hot = window.claude && window.claude.hot;
if (hot && hot.ready) hot.ready(start); else start(hot && hot.data ? hot.data : {});
}
