/* Offline demo runtime for «متابعة المنسقين – القرية».
   Same window.claude.use(...) API as runtime.js (Supabase) and claude.ai, but backed by an in-memory
   store saved to localStorage, seeded with the real 271 branches plus generated demo activity.
   For local development and walkthrough recordings only: no network, no accounts, fake people.
   Switch user with ?as=admin | ali | mahmoud | rubel | abdullah | saeed | yousef  (or the bar at the top).
   ?reset=1 throws away local changes and re-seeds. */
(function () {
  'use strict';
  var Q = new URLSearchParams(location.search);
  var KEY = 'demoDB.v1';
  if (Q.get('reset')) { try { localStorage.removeItem(KEY); } catch (e) {} }
  if (Q.get('as')) { try { localStorage.setItem('demoAs', Q.get('as')); } catch (e) {} }
  if (Q.get('lang')) { try { localStorage.setItem('lang', Q.get('lang')); } catch (e) {} }
  window.APP_STANDALONE = true;
  var AS = 'admin'; try { AS = localStorage.getItem('demoAs') || 'admin'; } catch (e) {}

  /* ---------- people ---------- */
  var PEOPLE = {
    admin: { uid: 'u-admin', admin: true, p: { name: 'مدير قسم البيض', phone: '0500000001', empNo: 'A-001', city: 'الرياض', username: 'admin' } },
    saeed: { uid: 'u-saeed', role: 'supervisor', code: 'S01', p: { name: 'سعيد العتيبي', phone: '0500000010', empNo: '10010', city: 'الرياض', username: 'saeed' } },
    ali: { uid: 'u-ali', role: 'merch', code: 'M01', rep: 'علي جمال', sup: 'u-saeed', p: { name: 'علي جمال حسن', phone: '0500000011', empNo: '10011', city: 'الرياض', username: 'ali' } },
    mahmoud: { uid: 'u-mahmoud', role: 'merch', code: 'M02', rep: 'محمود', sup: 'u-saeed', p: { name: 'محمود عبدالرحمن', phone: '0500000012', empNo: '10012', city: 'الرياض', username: 'mahmoud' } },
    rubel: { uid: 'u-rubel', role: 'merch', code: 'M03', rep: 'روبيل', p: { name: 'روبيل حسين', phone: '0500000013', empNo: '10013', city: 'الرياض', username: 'rubel' } },
    abdullah: { uid: 'u-abdullah', role: 'merch', code: 'M04', rep: 'عبدالله', p: { name: 'عبدالله سالم', phone: '0500000014', empNo: '10014', city: 'الرياض', username: 'abdullah' } },
    yousef: { uid: 'u-yousef', pending: true, p: { name: 'يوسف أحمد خان', phone: '0500000015', empNo: '10015', city: 'الرياض', username: 'yousef' } }
  };
  var ME = PEOPLE[AS] || PEOPLE.admin;
  window.APP_DEMO = { as: AS, people: PEOPLE };

  /* ---------- deterministic random ---------- */
  var seed = 20261201;
  function rnd() { seed |= 0; seed = seed + 0x6D2B79F5 | 0; var t = Math.imul(seed ^ seed >>> 15, 1 | seed); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }
  var pick = function (a) { return a[Math.floor(rnd() * a.length)]; };
  var ri = function (a, b) { return a + Math.floor(rnd() * (b - a + 1)); };
  var pad = function (n) { return String(n).padStart(2, '0'); };
  var dstr = function (d) { return d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate()); };
  var addDays = function (s, n) { var d = new Date(s + 'T12:00:00'); d.setDate(d.getDate() + n); return dstr(d); };
  var wd = function (s) { return new Date(s + 'T12:00:00').getDay(); };
  var ts = function (date, hm) { return new Date(date + 'T' + hm + ':00').getTime(); };
  var hmAdd = function (hm, m) { var t = +hm.slice(0, 2) * 60 + +hm.slice(3) + m; return pad(Math.floor(t / 60)) + ':' + pad(t % 60); };

  /* ---------- generated photos (SVG) ---------- */
  var IMG = {};
  function shelfSvg(n, after) {
    var s = 'data:image/svg+xml;utf8,';
    var rows = '', cols = ['#F2EDD9', '#E8D8B0', '#FBF8F0'];
    for (var r = 0; r < 4; r++) {
      rows += '<rect x="20" y="' + (40 + r * 90) + '" width="560" height="10" fill="#8a8a8a"/>';
      for (var c = 0; c < 7; c++) {
        var gap = !after && ((n + r * 3 + c) % 5 === 0);
        if (gap) continue;
        var ours = (c + r + n) % 3 !== 0;
        var x = 30 + c * 78, y = (40 + r * 90) - 62;
        rows += '<rect x="' + x + '" y="' + y + '" width="70" height="60" rx="4" fill="' + (ours ? '#AC1F23' : pick(['#3b6ea5', '#5a8f3c', '#c47a1c'])) + '"/>' +
          '<ellipse cx="' + (x + 22) + '" cy="' + (y + 30) + '" rx="9" ry="12" fill="' + pick(cols) + '"/><ellipse cx="' + (x + 48) + '" cy="' + (y + 30) + '" rx="9" ry="12" fill="' + pick(cols) + '"/>' +
          (ours ? '<rect x="' + (x + 8) + '" y="' + (y + 46) + '" width="54" height="9" rx="2" fill="#E7B13A"/>' : '');
      }
    }
    var svg = '<svg xmlns="http://www.w3.org/2000/svg" width="600" height="400" viewBox="0 0 600 400"><rect width="600" height="400" fill="#dfe3e6"/>' + rows +
      '<rect x="0" y="370" width="600" height="30" fill="#00000088"/><text x="300" y="391" font-family="sans-serif" font-size="16" fill="#fff" text-anchor="middle">DEMO shelf photo · ' + (after ? 'after' : 'before') + ' #' + n + '</text></svg>';
    return s + encodeURIComponent(svg);
  }
  function selfieSvg(n) {
    var svg = '<svg xmlns="http://www.w3.org/2000/svg" width="300" height="400" viewBox="0 0 300 400"><rect width="300" height="400" fill="#cfd8dc"/>' +
      '<circle cx="150" cy="130" r="62" fill="#c99b77"/><rect x="60" y="210" width="180" height="190" rx="60" fill="#AC1F23"/>' +
      '<rect x="130" y="250" width="40" height="26" rx="3" fill="#F2EDD9"/><text x="150" y="385" font-family="sans-serif" font-size="15" fill="#fff" text-anchor="middle">DEMO selfie #' + n + '</text></svg>';
    return 'data:image/svg+xml;utf8,' + encodeURIComponent(svg);
  }
  function imgUrl(id) {
    if (IMG[id]) return IMG[id];
    var m = /^demo\/(shelf|after|selfie|po)-(\d+)/.exec(id || '');
    if (m) return m[1] === 'selfie' ? selfieSvg(+m[2]) : shelfSvg(+m[2], m[1] === 'after');
    return shelfSvg(1, true);
  }
  window.APP_IMG = imgUrl;
  window.APP_SIGNOUT = function () { try { localStorage.removeItem('demoAs'); } catch (e) {} location.search = '?as=admin'; return Promise.resolve(); };

  /* ---------- seed ---------- */
  function build() {
    var db = {}; var put = function (c, id, d) { (db[c] = db[c] || {})[id] = d; };
    var SEED = window.DEMO_SEED || { branches: {}, regions: {} };
    var today = dstr(new Date());
    var start = addDays(today, -16);
    var repUid = {}; Object.keys(PEOPLE).forEach(function (k) { if (PEOPLE[k].rep) repUid[PEOPLE[k].rep] = PEOPLE[k].uid; });

    Object.keys(SEED.regions).forEach(function (id) { var r = JSON.parse(JSON.stringify(SEED.regions[id])); if (id === 'east' || id === 'north') { r.supervisorUid = 'u-saeed'; } put('regions', id, r); });
    var byRep = {};
    Object.keys(SEED.branches).sort().forEach(function (id, i) {
      var b = JSON.parse(JSON.stringify(SEED.branches[id]));
      var u = repUid[b.repName] || '';
      b.merchUid = u;
      byRep[u] = byRep[u] || [];
      // six scheduled branches per working day per coordinator, the rest unscheduled
      var k = byRep[u].length; byRep[u].push(id);
      b.visitDays = k < 30 ? [[6, 0, 1, 2, 3, 4][k % 6]] : [];
      put('branches', id, b);
    });

    Object.keys(PEOPLE).forEach(function (k) {
      var x = PEOPLE[k];
      put('profiles', x.uid, Object.assign({ createdAt: ts(start, '09:00') }, x.p));
      if (x.admin) return;
      if (x.pending) { put('roles', x.uid, { approved: false }); return; }
      put('roles', x.uid, { approved: true, role: x.role, code: x.code, supervisorUid: x.sup || '', approvedAt: ts(start, '10:00') });
    });
    db.roles['u-rubel'].shift = { shiftStart: '08:00', shiftEnd: '16:00', grace: 10, workDays: [6, 0, 1, 2, 3, 4] };

    put('settings', 'hr', { startDate: start, bonus: 500, challengeV: 2, challengePts: 5, challengeDays: 2, challengeReward: 'قسيمة 50 ريال لكل 4 فوزات' });
    put('settings', 'access', { openBranches: true });
    put('settings', 'backup', { lastAt: Date.now() - 2 * 864e5, by: 'u-admin', counts: { branches: 271, reports: 52, pos: 13 } });
    put('settings', 'app', { version: 25, at: Date.now(), by: 'u-admin' });

    put('trucks', 'tk1', { plate: 'ر ق ب 1234', type: 'مبردة 5 طن', capacity: 600, driverUid: 'u-rubel', driver: PEOPLE.rubel.p.name, phone: PEOPLE.rubel.p.phone, active: true });
    put('trucks', 'tk2', { plate: 'ر ق ب 5678', type: 'مبردة 3 طن', capacity: 350, driverUid: 'u-abdullah', driver: PEOPLE.abdullah.p.name, phone: PEOPLE.abdullah.p.phone, active: true });

    var prods = ['p30w', 'p15w', 'p6w', 'p30b', 'p6b'];
    var ourPrice = { p30w: 21.95, p15w: 12.5, p6w: 6.25, p30b: 26.95, p6b: 7.5 };
    var issues = ['نفاد المنتج من الرف', 'سعر خاطئ على الرف', 'منافس أخذ مساحتنا', 'بضاعة في المستودع لم تُنزّل', 'كسر أو تلف', 'منتج منتهي أو قريب الانتهاء'];
    var comps = [['الوطنية', 'بيض أبيض 30', 'p30w', 19.95], ['الذهبية', 'بيض أبيض 30', 'p30w', 18.5], ['العلامة الخاصة للسوق', 'بيض أبيض 30', 'p30w', 16.99], ['الوطنية', 'بيض بني 30', 'p30b', 24.95], ['ريف', 'بيض أبيض 15', 'p15w', 11.75]];
    var photoN = 1;
    var reps = ['ali', 'mahmoud', 'rubel', 'abdullah'];
    var rid = 0;

    for (var d = start; d <= today; d = addDays(d, 1)) {
      var w = wd(d); if (w === 5) continue; // Friday off
      reps.forEach(function (k, ki) {
        var x = PEOPLE[k], uid = x.uid, isT = d === today;
        if (!isT && rnd() < 0.06) return; // an absent day now and then
        if (isT && k === 'abdullah') return; // has not started today
        var mine = byRep[uid] || [];
        var planned = mine.filter(function (id) { return (db.branches[id].visitDays || []).indexOf(w) >= 0; });
        var shiftStart = k === 'rubel' ? '08:00' : '07:00';
        var late = (k === 'mahmoud' && rnd() < 0.35) || rnd() < 0.08;
        var inHm = hmAdd(shiftStart, late ? ri(18, 45) : ri(-12, 9));
        var rep = { uid: uid, date: d, visits: [], challenges: '', challengeTags: [], status: 'submitted', start: inHm, end: '', updatedAt: ts(d, '15:10') };
        rep.shiftIn = { t: ts(d, inHm), hm: inHm, photo: 'demo/selfie-' + (photoN++), fresh: true, loc: { lat: 24.75 + rnd() * 0.08, lng: 46.68 + rnd() * 0.12, acc: ri(5, 30) } };
        var nVis = isT ? (k === 'ali' ? 2 : k === 'rubel' ? 3 : 1) : Math.max(1, planned.length - (rnd() < 0.3 ? 1 : 0));
        var list = planned.slice(0, nVis); if (list.length < nVis) list = list.concat(mine.slice(30, 30 + nVis - list.length));
        var t = hmAdd(inHm, 20);
        list.forEach(function (bid, vi) {
          var v = { id: 'v' + (++rid), branchId: bid, at: t, out: hmAdd(t, ri(25, 50)), before: ['demo/shelf-' + (photoN++)], after: ['demo/after-' + (photoN++)],
            internal: {}, shelf: {}, damaged: {}, face: {}, prices: {}, oos: [], expiry: addDays(d, ri(8, 20)), facings: '', share: String(ri(25, 55)), issues: [], issueNote: '',
            promo: { active: false, type: '', price: '', from: '', to: '', note: '' }, comp: [], notes: '' };
          prods.forEach(function (p) { v.internal[p] = ri(2, 30); v.shelf[p] = ri(3, 18); if (rnd() < 0.15) v.damaged[p] = ri(1, 3); });
          if (vi === 0) prods.forEach(function (p) { v.prices[p] = ourPrice[p]; });
          if (rnd() < 0.12) { v.oos = ['p6b']; v.shelf.p6b = 0; }
          if (rnd() < 0.09) { v.issues = [pick(issues)]; v.issueNote = 'تم إبلاغ مسؤول القسم في الفرع.'; }
          if (rnd() < 0.15) v.promo = { active: true, type: 'تخفيض سعر', price: '19.95', from: addDays(d, -2), to: addDays(d, 5), note: 'نشرة الفرع' };
          if (rnd() < 0.4) { var c = pick(comps); v.comp = [{ id: 'c' + rid, brand: c[0], desc: c[1], vs: c[2], price: c[3], promo: false, promoPrice: '' }]; }
          if (rnd() < 0.35) {
            var sc = ri(58, 95);
            v.ai = { summary: 'الرف مرتب ومنتجاتنا ظاهرة في مستوى النظر.', summaryEn: sc < 70 ? 'Gaps on the second shelf; a competitor took two of our facings. Our white 30 is priced correctly.' : 'Shelf is tidy and our cartons sit at eye level. Prices are visible and correct; no expired stock seen.',
              actionsEn: sc < 70 ? ['Refill the gaps from the back store', 'Ask the section head to return our two facings'] : ['Keep the current layout', 'Check brown 6 stock next visit'],
              actions: ['حافظ على الترتيب الحالي'], condition: sc >= 85 ? 'ممتاز' : sc >= 70 ? 'جيد' : 'متوسط', score: sc, photos: 2, at: ts(d, t), applied: true, products: [], competitors: [], issues: [] };
          }
          rep.visits.push(v); t = hmAdd(v.out, ri(15, 35));
        });
        if (isT) { rep.status = 'draft'; }
        else {
          var outHm = hmAdd(k === 'rubel' ? '16:00' : '15:00', rnd() < 0.1 ? -ri(20, 40) : ri(0, 12));
          rep.shiftOut = { t: ts(d, outHm), hm: outHm, photo: 'demo/selfie-' + (photoN++), fresh: true, loc: { lat: 24.75, lng: 46.7, acc: 12 } };
          rep.end = outHm; rep.submittedAt = ts(d, outHm);
          if (rnd() < 0.25) { rep.challengeTags = ['تأخر الشاحنة']; rep.challenges = 'الشاحنة وصلت متأخرة ساعة.'; }
        }
        put('reports', d + '_' + uid, rep);
        if (!isT && rnd() < 0.7) put('reviews', d + '_' + uid, { uid: uid, date: d, uniform: rnd() < 0.9 ? { ok: true } : { ok: false, fails: ['البطاقة الوظيفية ظاهرة'], note: '' }, by: 'u-saeed', at: ts(d, '12:00') });
      });
    }
    // a returned report and a few follow-ups
    var yd = addDays(today, -1); if (wd(yd) === 5) yd = addDays(yd, -1);
    var rk = yd + '_u-mahmoud'; if (db.reports[rk]) { db.reports[rk].status = 'returned'; db.reports[rk].returnNote = 'صورة الرف بعد الترتيب ناقصة في زيارة العثيم'; }
    Object.keys(db.reports).slice(-40).forEach(function (id, i) {
      var r = db.reports[id]; (r.visits || []).forEach(function (v) { if ((v.issues || []).length && i % 3 === 0) put('followups', id + '__' + v.id, { status: i % 2 ? 'progress' : 'closed', note: 'تواصلنا مع مدير الفرع', date: r.date, repId: id, visitId: v.id, branchId: v.branchId, uid: r.uid, by: 'u-admin', at: ts(r.date, '16:00') }); });
    });

    // purchase orders
    var poN = 4100;
    var mkPO = function (k, ddays, status, extra) {
      var uid = PEOPLE[k].uid, bid = pick(byRep[uid].slice(0, 30)); var dd = addDays(today, ddays);
      var items = { p30w: ri(20, 60), p15w: ri(5, 20), p30b: ri(5, 15) };
      var po = Object.assign({ number: 'PO-' + (poN++), branchId: bid, orderDate: addDays(dd, -1), deliveryDate: dd, status: status, items: items, received: {}, notes: '', photos: [],
        createdAt: ts(addDays(dd, -1), '10:00'), createdBy: uid, byRep: true, updatedAt: ts(addDays(dd, -1), '10:00'), updatedBy: uid }, extra || {});
      if (status === 'delivered' || status === 'partial') { po.received = { p30w: items.p30w - (status === 'partial' ? 4 : 0), p15w: items.p15w, p30b: items.p30b }; if (status === 'partial') po.recvNote = '4 كراتين مكسورة'; }
      put('pos', 'po' + poN, po); return 'po' + poN;
    };
    for (var i = 1; i <= 8; i++) mkPO(reps[i % 4], -i, i % 3 ? 'delivered' : 'partial');
    mkPO('ali', 1, 'pending', { submittedAt: Date.now() - 3600e3, notes: 'الفرع عنده عرض نهاية الأسبوع' });
    mkPO('mahmoud', 1, 'pending', { submittedAt: Date.now() - 1800e3 });
    var poA = mkPO('rubel', 0, 'onroute'), poB = mkPO('ali', 0, 'loading');
    mkPO('abdullah', 2, 'returned', { returnNote: 'الكمية كبيرة على هذا الفرع، راجعها' });

    // trips today: the driver is a coordinator
    var stopsA = byRep['u-rubel'].slice(0, 4).map(function (b, j) { return { branchId: b, eta: hmAdd('08:30', j * 50), status: j < 2 ? 'unloaded' : j === 2 ? 'arrived' : 'pending', at: j < 3 ? ts(today, hmAdd('08:40', j * 50)) : undefined, by: j < 3 ? 'u-rubel' : undefined }; });
    stopsA[0].branchId = db.pos[poA].branchId;
    put('trips', 'trip1', { date: today, truckId: 'tk1', driverUid: 'u-rubel', driver: PEOPLE.rubel.p.name, phone: PEOPLE.rubel.p.phone, status: 'onroute', depart: '07:45', stops: JSON.parse(JSON.stringify(stopsA)), notes: 'البداية من مستودع السلي', createdBy: 'u-admin', updatedAt: Date.now() });
    db.pos[poA].tripId = 'trip1';
    var stopsB = byRep['u-ali'].slice(0, 3).map(function (b, j) { return { branchId: b, eta: hmAdd('11:00', j * 45), status: 'pending' }; });
    stopsB[0].branchId = db.pos[poB].branchId;
    put('trips', 'trip2', { date: today, truckId: 'tk2', driverUid: 'u-abdullah', driver: PEOPLE.abdullah.p.name, phone: PEOPLE.abdullah.p.phone, status: 'loading', depart: '10:30', stops: stopsB, notes: '', createdBy: 'u-admin', updatedAt: Date.now() });
    db.pos[poB].tripId = 'trip2';

    // price challenge, current cycle (PW_EPOCH 2026-11-29, 2-day cycles)
    var EP = '2026-11-29'; var nd = Math.round((new Date(today + 'T12:00:00') - new Date(EP + 'T12:00:00')) / 864e5); var cyc = addDays(EP, Math.floor(nd / 2) * 2);
    var ck = { 'بنده': 'panda', 'العثيم': 'othaim', 'التميمي': 'tamimi' };
    var pw = function (chain, k, cycle, hm, rows) {
      var uid = PEOPLE[k].uid; var bid = (byRep[uid] || []).filter(function (b) { return db.branches[b].chain === chain; })[0] || byRep[uid][0];
      put('pricewatch', cycle + '_' + ck[chain], { date: cycle, cycle: cycle, cycleDays: 2, chain: chain, uid: uid, branchId: bid, photos: ['demo/shelf-' + (photoN++)], rows: rows, points: 5, at: ts(cycle, hm), hm: hm, demo: false });
    };
    pw('بنده', 'ali', cyc, '08:12', [{ id: 'r1', brand: 'القرية', desc: 'بيض أبيض 30', vs: 'p30w', price: 22.99 }, { id: 'r2', brand: 'الوطنية', desc: 'بيض أبيض 30', vs: 'p30w', price: 19.95, promo: true, promoPrice: 18.5 }, { id: 'r3', brand: 'العلامة الخاصة للسوق', desc: 'بيض أبيض 30', vs: 'p30w', price: 16.99 }]);
    pw('العثيم', 'mahmoud', cyc, '07:55', [{ id: 'r1', brand: 'القرية', desc: 'بيض أبيض 30', vs: 'p30w', price: 21.5 }, { id: 'r2', brand: 'الذهبية', desc: 'بيض أبيض 30', vs: 'p30w', price: 18.75 }]);
    pw('التميمي', 'rubel', addDays(cyc, -2), '09:40', [{ id: 'r1', brand: 'الوطنية', desc: 'بيض بني 30', vs: 'p30b', price: 24.5 }]);

    // notifications and manager notes
    var tv = db.reports[today + '_u-ali'];
    if (tv) put('notifs', 'n1', { to: 'u-ali', from: 'u-admin', kind: 'visit', msg: 'صورة الرف بعد الترتيب غير واضحة، صوّرها مرة ثانية', ref: { date: today, visitId: tv.visits[0].id, label: 'زيارة' }, status: 'open', date: today, at: Date.now() - 900e3 });
    put('notifs', 'n2', { to: 'u-mahmoud', from: 'u-admin', kind: 'report', msg: 'صورة الرف بعد الترتيب ناقصة في زيارة العثيم', ref: { date: yd }, status: 'open', date: yd, at: Date.now() - 20 * 3600e3 });
    put('empnotes', 'e1', { uid: 'u-ali', kind: 'good', text: 'التزم بالجدول كامل هذا الأسبوع وفاز بتحدي بنده', photos: [], by: 'u-admin', at: Date.now() - 2 * 864e5, date: addDays(today, -2) });
    put('empnotes', 'e2', { uid: 'u-mahmoud', kind: 'warn', text: 'تأخر ثلاث مرات هذا الأسبوع عن بداية الدوام', photos: [], by: 'u-admin', at: Date.now() - 864e5, date: addDays(today, -1) });
    return db;
  }

  var DB;
  try { DB = JSON.parse(localStorage.getItem(KEY) || 'null'); } catch (e) {}
  if (!DB || DB._day !== dstr(new Date())) { DB = build(); DB._day = dstr(new Date()); }
  var save = function () { try { localStorage.setItem(KEY, JSON.stringify(DB)); } catch (e) {} };
  save();

  /* ---------- db API (same shape as runtime.js) ---------- */
  var clone = function (o) { return o == null ? o : JSON.parse(JSON.stringify(o)); };
  var listeners = {};
  function notify(col) { setTimeout(function () { (listeners[col] || []).slice().forEach(function (f) { f(); }); }, 30); }
  function listen(col, f) { (listeners[col] = listeners[col] || []).push(f); return function () { listeners[col] = (listeners[col] || []).filter(function (x) { return x !== f; }); }; }
  var snapDoc = function (id, data) { return { id: id, exists: data != null, data: function () { return clone(data) || undefined; }, metadata: { fromCache: false, hasPendingWrites: false } }; };
  var rid = function () { return Math.random().toString(36).slice(2, 10) + Date.now().toString(36).slice(-4); };
  var wait = function () { return new Promise(function (r) { setTimeout(r, 40); }); };
  function canWrite(col, id, data) {
    if (ME.admin) return true;
    if (ME.pending) return col === 'profiles' && id === ME.uid;
    if (['branches', 'regions', 'trucks', 'settings', 'roles', 'empnotes'].indexOf(col) >= 0) return false;
    if (col === 'reviews') return ME.role === 'supervisor';
    return true;
  }
  function docRef(path) {
    var parts = path.split('/'), col = parts[0], id = parts[1];
    if (parts.length !== 2 || !col || !id) throw new TypeError('document path must have 2 segments: ' + path);
    var ref = {
      id: id, path: path,
      get: async function () { await wait(); return snapDoc(id, (DB[col] || {})[id]); },
      set: async function (data) { await wait(); if (!canWrite(col, id, data)) throw { code: 'invalid_argument', message: 'RLS (demo)' }; (DB[col] = DB[col] || {})[id] = clone(data); save(); notify(col); },
      update: async function (patch) { await wait(); if (!canWrite(col, id, patch)) throw { code: 'invalid_argument', message: 'RLS (demo)' }; var c = (DB[col] = DB[col] || {}); c[id] = Object.assign({}, c[id] || {}, clone(patch)); save(); notify(col); },
      delete: async function () { await wait(); if (!ME.admin && ['reports', 'pos', 'trips', 'notifs', 'followups'].indexOf(col) < 0) throw { code: 'invalid_argument' }; delete (DB[col] || {})[id]; save(); notify(col); },
      onSnapshot: function (next) { var dead = false; var run = function () { ref.get().then(function (s) { if (!dead) next(s); }); }; var off = listen(col, run); run(); return function () { dead = true; off(); }; },
      collection: function () { throw new TypeError('sub-collections are not used in this app'); }
    };
    return ref;
  }
  var cmp = { '==': function (a, b) { return String(a) === String(b); }, '!=': function (a, b) { return String(a) !== String(b); }, '<': function (a, b) { return a < b; }, '<=': function (a, b) { return a <= b; }, '>': function (a, b) { return a > b; }, '>=': function (a, b) { return a >= b; },
    'in': function (a, b) { return b.map(String).indexOf(String(a)) >= 0; }, 'not-in': function (a, b) { return b.map(String).indexOf(String(a)) < 0; } };
  /* what this user may read: mirrors supabase/4_privacy_challenge.sql + 5 + 6 + 7 in launch mode (all branches open) */
  function readable(col, d) {
    if (ME.admin) return true;
    if (ME.pending) return col === 'profiles' || col === 'roles' || col === 'settings';
    if (col === 'empnotes') return false;
    if (ME.role === 'merch') {
      if (col === 'reports' || col === 'followups' || col === 'reviews') return d.uid === ME.uid;
      if (col === 'notifs') return d.to === ME.uid;
    }
    return true;
  }
  function query(col, w, o, l) {
    var run = async function () {
      await wait();
      var rows = Object.keys(DB[col] || {}).map(function (id) { return [id, DB[col][id]]; }).filter(function (x) {
        return readable(col, x[1]) && w.every(function (c) { return cmp[c[1]](x[1][c[0]], c[2]); });
      });
      if (o) rows.sort(function (a, b) { var x = a[1][o[0]], y = b[1][o[0]]; var r = x < y ? -1 : x > y ? 1 : 0; return o[1] === 'desc' ? -r : r; });
      if (l) rows = rows.slice(0, l);
      var docs = rows.map(function (x) { return snapDoc(x[0], x[1]); });
      return { docs: docs, size: docs.length, empty: !docs.length, metadata: { fromCache: false, hasPendingWrites: false }, docChanges: function () { return []; } };
    };
    return {
      path: col,
      where: function (f, op, v) { return query(col, w.concat([[f, op, v]]), o, l); },
      orderBy: function (f, d) { return query(col, w, [f, d || 'asc'], l); },
      limit: function (n) { return query(col, w, o, n); },
      get: run,
      onSnapshot: function (next) { var dead = false; var go = function () { run().then(function (s) { if (!dead) next(s); }); }; var off = listen(col, go); go(); return function () { dead = true; off(); }; },
      doc: function (id) { return docRef(col + '/' + (id || rid())); },
      add: async function (data) { var d = docRef(col + '/' + rid()); await d.set(data); return d; }
    };
  }
  var db = { doc: docRef, collection: function (c) { return query(c, [], null, 0); } };
  var isAdmin = async function () { return !!ME.admin; };
  var user = { id: async function () { return ME.uid; }, canEdit: isAdmin, isOwner: isAdmin, can: async function () { return true; },
    me: async function () { return { id: ME.uid, name: ME.p.name, isOwner: !!ME.admin, canEdit: !!ME.admin }; },
    profiles: async function () { return {}; }, name: async function () { return ME.p.name; }, search: async function () { return []; } };
  var assets = {
    upload: async function (blob, opt) { await wait(); var id = ME.uid + '/' + Date.now() + '-' + rid() + '.jpg'; IMG[id] = URL.createObjectURL(blob); return { id: id, url: IMG[id], sizeBytes: blob.size, contentType: (opt && opt.contentType) || blob.type }; },
    delete: async function () {}, list: async function () { return { assets: [], usage: {} }; }
  };
  var downloads = { save: async function (req) { console.log('[demo] download', req.filename); return { status: 'saved' }; } };
  var sample = async function (input, opts) {
    var text = 'Overall: 3 of 4 coordinators are in the field; one has not started his shift.\n' +
      'Needs action today: approve two pending purchase orders (Ali, Mahmoud); Abdullah has no shift-start photo yet; one returned report is still open.\n' +
      'Prices: Panda white-30 sells at 22.99 against 16.99 for the store brand; watch the gap.\n' +
      'Team: Ali completed his schedule and won the Panda challenge; Mahmoud was late three times this week.';
    for (var i = 0; i < text.length; i += 40) { await new Promise(function (r) { setTimeout(r, 25); }); if (opts && opts.onText) opts.onText({ text: text.slice(0, i + 40), delta: '' }); }
    return { text: text, truncated: false, modelTierApplied: 'default' };
  };
  sample.json = async function (input, opts) {
    await new Promise(function (r) { setTimeout(r, 1500); });
    return { summary: 'الرف مرتب بعد الترتيب، وفيه فراغ في البيض البني 6.', summaryEn: 'After merchandising the shelf is tidy; there is a gap in brown 6. Our white 30 shows 21.95; a competitor sells 19.95 on promotion.',
      actionsEn: ['Refill brown 6 from the back store', 'Report the competitor promotion'], actions: ['عبّ البني 6 من المستودع'], condition: 'جيد', score: 82, sharePct: 40, ourFacings: 12,
      products: [{ id: 'p30w', cartons: 8, price: 21.95 }, { id: 'p6b', cartons: 0, oos: true }], competitors: [{ brand: 'الوطنية', desc: 'بيض أبيض 30', price: 19.95, promo: true }], issues: ['نفاد المنتج من الرف'], photos: 2, at: Date.now() };
  };
  sample.limits = async function () { return { maxPromptBytes: 262144, images: { maxCount: 4, maxInputBytes: 5 * 1024 * 1024, mediaTypes: ['image/jpeg', 'image/png', 'image/webp'] } }; };
  var ns = { db: db, user: user, assets: assets, downloads: downloads, sample: sample };
  window.APP_USERNAME = ME.p.username;
  window.claude = { use: function (name) { return Promise.resolve(ns[name] || null); } };
})();
