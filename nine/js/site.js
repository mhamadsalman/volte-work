/* NINE - the page: live courts from the club's own book (nine-book /slots: 5 courts, 60 min slots 07:00-17:00, 90 min slots 17:00-00:30,
   14 days ahead). NEVER fake availability (2026-12-06): until the book answers the board says «Reading the live court book…»; if it
   cannot be reached it says so and offers WhatsApp. The made-up sample grid survives only behind the internal #still render hash.
   Also: the booking sheet (WhatsApp fallback), the reveals, the serve, and the sound cues. */
(function (W) {
  'use strict';
  var D = document, root = D.documentElement, M = Math;
  var $ = function (id) { return D.getElementById(id); };
  var WA = '';
  var STILL = /still/.test(location.hash);
  function snd(n, o) { if (W.NINESound) W.NINESound.fx(n, o); }
  function scene() { return W.NINEScene && W.NINEScene.ready ? W.NINEScene : null; }

  /* ---------- the sample grid ---------- */
  var SLOTS = [];
  for (var h = 7; h < 17; h++) SLOTS.push({ a: h * 60, b: h * 60 + 60 });
  [1020, 1110, 1200, 1290, 1380].forEach(function (a) { SLOTS.push({ a: a, b: a + 90, eve: 1 }); });
  function hm(m) { m = m % 1440; var hh = M.floor(m / 60), mm = m % 60; return (hh < 10 ? '0' : '') + hh + ':' + (mm < 10 ? '0' : '') + mm; }
  function rnd(a, b, c) { var x = M.sin(a * 127.1 + b * 311.7 + c * 74.7 + 4.1) * 43758.5453; return x - M.floor(x); }
  function gmt() { var n = new Date(); return { d: new Date(Date.UTC(n.getUTCFullYear(), n.getUTCMonth(), n.getUTCDate())), m: n.getUTCHours() * 60 + n.getUTCMinutes() }; }
  var NOW = gmt(), DAYN = M.floor(NOW.d.getTime() / 864e5);
  var LIVE = {}, LIVEB = {}, COVERED = [0, 1, 0, 0, 1], API = /[?&]api=local/.test(location.search) ? 'http://127.0.0.1:' + ((/[?&]port=(\d+)/.exec(location.search) || [0, 8795])[1]) : '#', LIVE_URL = API + '/slots', BOOK_URL = API + '/book', OWN = false, liveAt = '';
  /* court prices (the owner, 2026-12-05): from the live board (desk-editable), else the same rule here. Pay at the club. */
  var LIVEP = {};
  function priceOf(day, c, si) {
    var d = iso(day), t = hm(SLOTS[si].a), lp = LIVEP[d] && LIVEP[d][c] && LIVEP[d][c][t];
    if (lp) return typeof lp === 'object' ? lp : { d: lp };
    var a = SLOTS[si].a, cv = COVERED[c];   /* the owner, final 2026-12-06: covered 2000/3500/2500 · open 1250/2500/1500 */
    var r = a >= 1290 ? { d: cv ? 2500 : 1500, offer: 'Offer', was: cv ? 3500 : 2500 } : { d: a >= 1020 ? (cv ? 3500 : 2500) : cv ? 2000 : 1250 };
    if (new Date((DAYN + day) * 864e5).getUTCDay() === 3) r = { d: r.d - 500, offer: 'Wednesday deal', was: r.d };   /* the Wednesday deal (owner, 2026-12-07) - the live board is the truth */
    return r;
  }
  function money(p) { return 'D' + p.d; }
  function moneyH(p) { return p.offer === 'Wednesday deal' && p.was ? '<s>D' + p.was + '</s> D' + p.d : 'D' + p.d; }   /* the Wednesday deal: the old price struck through, then the new one */
  function wasT(p) { return p.offer === 'Wednesday deal' && p.was ? ' (was D' + p.was + ')' : ''; }
  W.NINEPrice = function (date, court, start) { var day = Math.round((Date.parse(date + 'T00:00:00Z') / 864e5) - DAYN), si = -1; SLOTS.forEach(function (s, k) { if (hm(s.a) === start) si = k; }); return si < 0 ? null : priceOf(day, court - 1, si); };
  function iso(day) { return new Date((DAYN + day) * 864e5).toISOString().slice(0, 10); }
  function busy(day, court, si) {                                   // true = taken
    var L = LIVE[iso(day)]; if (L) return !L[court] || L[court].indexOf(hm(SLOTS[si].a)) < 0;
    if (!STILL) return true;                                        // no live book = nothing is shown as free (never fake availability)
    var s = SLOTS[si], hr = s.a / 60, p = hr < 9 ? 0.5 : hr < 16 ? 0.2 : hr < 17 ? 0.45 : hr < 18 ? 0.62 : hr < 21.4 ? 0.74 : hr < 23 ? 0.55 : 0.32;
    var wd = new Date((DAYN + day) * 864e5).getUTCDay(); if (wd === 5 || wd === 6) p = M.min(0.9, p + 0.12);
    return rnd(DAYN + day, court, si) < p;
  }
  function freeCount(day, si) { var n = 0; for (var c = 0; c < 5; c++) if (!busy(day, c, si)) n++; return n; }
  function past(day, si) { return day === 0 && SLOTS[si].a <= NOW.m; }
  var WD = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'], MO = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  function dayName(day, long) { var d = new Date((DAYN + day) * 864e5); if (!long && day === 0) return 'Today'; if (!long && day === 1) return 'Tomorrow'; return WD[d.getUTCDay()] + ' ' + d.getUTCDate() + ' ' + MO[d.getUTCMonth()]; }

  // the prime slot: the next evening slot that still has a court
  var sel = { day: 0, si: 12, court: -1 }, prime = { day: 0, si: 12 }, touched = false;
  function pickPrime() {
    for (var day = 0; day < 3; day++) for (var si = 10; si < 15; si++) if (!past(day, si) && freeCount(day, si) >= 1 && (si >= 12 || day > 0 || NOW.m > 1110)) { prime.day = day; prime.si = si; if (!touched) { sel.day = day; sel.si = si; } return; }
  }
  pickPrime();
  var LST = STILL ? 'ok' : 'load';                                  // the board's state: load | ok | fail
  function liveFail() { if (LST === 'ok') return; LST = 'fail'; paint(); }   // a later refresh failing keeps the last real board
  /* the club's real grid: one request for 14 days; blocked or slow = the sample stays and the page says so */
  function goLive() {
    if (!W.fetch || STILL) return;
    var ctl = W.AbortController ? new AbortController() : null, to = setTimeout(function () { if (ctl) ctl.abort(); }, 9000);
    fetch(LIVE_URL + '?date=' + iso(0) + '&days=14', ctl ? { signal: ctl.signal } : {}).then(function (r) { return r.json(); }).then(function (j) {
      clearTimeout(to); var days = j && (j.days || (j.courts ? [j] : null)); if (!days || !days.length) return liveFail();
      days.forEach(function (d) { if (d && d.courts && d.courts.length === 5) { LIVE[d.date] = d.courts.map(function (c) { return c.free || []; }); LIVEB[d.date] = d.courts.map(function (c) { return c.busy || []; }); d.courts.forEach(function (c, i) { if (c.covered === true || c.covered === false) COVERED[i] = c.covered ? 1 : 0; }); if (d.courts[0].price) LIVEP[d.date] = d.courts.map(function (c) { return c.price; }); } });
      if (!LIVE[iso(0)]) return liveFail();
      LST = 'ok'; OWN = /^nine/.test(days[0].source || ''); liveAt = hm(gmt().m); NOW = gmt(); pickPrime(); sel.court = -1; paint(true); hero();
      var n = $('liveNote'); if (n) n.innerHTML = '<i class="lv"></i>Live court book · read at ' + liveAt + (OWN ? ' · book here, no app needed' : '');
    }).catch(function () { clearTimeout(to); liveFail(); });
  }

  var elDays = $('days'), elTiles = $('tiles'), elHrs = $('hrs');
  /* court-first (the owner, 2026-12-06 «matchpoint fast»): day -> court -> that court's hours -> the sheet */
  function build() {
    var i, b;
    for (i = 0; i < 14; i++) { b = D.createElement('button'); b.className = 'chip'; b.type = 'button'; b.setAttribute('data-d', i); b.setAttribute('data-quiet', ''); b.textContent = dayName(i); elDays.appendChild(b); }
    for (i = 0; i < 5; i++) {
      b = D.createElement('button'); b.className = 'ct'; b.type = 'button'; b.setAttribute('data-c', i); b.setAttribute('data-quiet', '');
      b.innerHTML = '<span class="pl">' + (COVERED[i] ? '<span class="rf">Covered</span>' : '') + '<span class="n">' + (i + 1) + '</span></span><span class="st"></span>'; elTiles.appendChild(b);
    }
  }
  function evAt(day, court, si) {                                  // the event holding this court at this time (live book only), or null
    var B = LIVEB[iso(day)], t = hm(SLOTS[si].a); if (!B || !B[court]) return null;
    for (var i = 0; i < B[court].length; i++) if (B[court][i].from === t && B[court][i].by === 'event') return B[court][i];
    return null;
  }
  /* the events of the club (events.js reads /events): a slot that overlaps an event on a court the event lists = that event */
  function tmin(t) { var p = String(t).split(':'); return +p[0] * 60 + +p[1]; }
  function evFor(day, court, si) {
    var L = W.NINEEvents ? W.NINEEvents.list() : [], d = iso(day), s = SLOTS[si];
    for (var i = 0; i < L.length; i++) { var e = L[i]; if (e.date !== d) continue; if ((e.courts || [1, 2, 3, 4, 5]).indexOf(court + 1) < 0) continue; if (tmin(e.start) < s.b && tmin(e.end) > s.a) return e; }
    return null;
  }
  function evKind(e) { return W.NINEEvents ? W.NINEEvents.kind(e) : 'social'; }
  var EVN = { social: 'Social Tuesday', ladies: "Ladies' Afternoon", americano: 'Americano Night' };
  /* one look per state: p passed (over, today), e event, b taken, f free */
  function cell(day, court, si) { if (past(day, si)) return { s: 'p' }; var e = evFor(day, court, si); if (e) return { s: 'e', e: e, k: evKind(e) }; return { s: busy(day, court, si) ? 'b' : 'f' }; }
  function nextFree(day, court, si) { for (var k = si + 1; k < 15; k++) if (!busy(day, court, k)) return k; return -1; }
  function freeHrs(day, c) { var n = 0; for (var k = 0; k < 15; k++) if (cell(day, c, k).s === 'f') n++; return n; }
  function firstCourt(day) { for (var c = 0; c < 5; c++) if (freeHrs(day, c)) return c; return 0; }
  function paint(scroll) {
    var state = [];
    [].forEach.call(elDays.children, function (b) { b.setAttribute('aria-pressed', String(+b.getAttribute('data-d') === sel.day)); });
    if (LST !== 'ok') {                                             // honest board: no live book, no courts shown free
      [].forEach.call(elTiles.children, function (b) { b.className = 'ct'; b.setAttribute('aria-pressed', 'false'); b.querySelector('.st').innerHTML = LST === 'load' ? '…' : '–'; });
      elHrs.innerHTML = LST === 'load' ? '<p class="hr0">Reading the live court book…</p>'
        : '<div class="hrg"><p class="hr0">Couldn’t load the live courts right now - book on WhatsApp and the desk confirms your court.</p><a class="btn btn-g" href="#contact' + WA + '?text=' + encodeURIComponent('Hello NINE PADEL CLUB, I would like to book a padel court on ' + dayName(sel.day, 1) + '. My name is ') + '" target="_blank" rel="noopener">Book on WhatsApp</a></div>';
      if (W.NINEScene && W.NINEScene.setCourts) W.NINEScene.setCourts([1, 1, 1, 1, 1]);
      return;
    }
    [].forEach.call(elDays.children, function (b) { b.setAttribute('aria-pressed', String(+b.getAttribute('data-d') === sel.day)); });
    if (sel.court < 0) sel.court = firstCourt(sel.day);
    [].forEach.call(elTiles.children, function (b, c) {
      var n = freeHrs(sel.day, c); state.push(n ? 0 : 1);
      b.className = 'ct ' + (n ? 'free' : 'busy') + (sel.court === c ? ' sel' : '');
      b.setAttribute('aria-pressed', String(sel.court === c));
      b.querySelector('.st').innerHTML = n ? n + (n === 1 ? ' slot' : ' slots') + '<small>free</small>' : 'Full<small>this day</small>';
      b.setAttribute('aria-label', 'Court ' + (c + 1) + (COVERED[c] ? ', covered' : ', open air') + ', ' + (n ? n + ' free times' : 'full') + ' on ' + dayName(sel.day, 1));
    });
    var c = sel.court, h = '';
    for (var k = 0; k < 15; k++) {
      var x = cell(sel.day, c, k), s = SLOTS[k], p = priceOf(sel.day, c, k);
      if (x.s === 'p') continue;
      if (k === 10 && h) h += '<span class="sep"></span>';
      var lab = '<b>' + hm(s.a) + '</b><small>' + (s.b - s.a) + ' min</small>';
      if (x.s === 'f') h += '<button class="hr f' + (p.offer ? ' of' : '') + (p.offer === 'Wednesday deal' ? ' wd' : '') + '" type="button" data-s="' + k + '" aria-label="Book court ' + (c + 1) + ' at ' + hm(s.a) + ', ' + (s.b - s.a) + ' minutes, ' + money(p) + wasT(p) + (p.offer === 'Wednesday deal' ? ', Wednesday deal' : '') + '">' + lab + '<i>' + moneyH(p) + '</i></button>';
      else if (x.s === 'e') h += '<button class="hr e k-' + x.k + '" type="button" data-s="' + k + '" aria-label="' + x.e.title + ' at ' + hm(s.a) + ' - tap to join">' + lab + '<i>' + { social: 'Social', ladies: 'Ladies', americano: 'Americano' }[x.k] + '</i></button>';
      else h += '<button class="hr t" type="button" disabled aria-label="' + hm(s.a) + ' taken">' + lab + '<i>Taken</i></button>';
    }
    elHrs.innerHTML = '<p class="hrh">Court ' + (c + 1) + (COVERED[c] ? ' · covered' : '') + '' + dayName(sel.day, 1) + '</p><div class="hrg">' + (h || '<p class="hr0">No times left this day. Try the next day.</p>') + '</div>';
    if (W.NINEScene && W.NINEScene.setCourts) W.NINEScene.setCourts(state);
    if (scroll) { var od = elDays.querySelector('[aria-pressed=true]'); if (od && elDays.scrollWidth > elDays.clientWidth) { var rd = elDays.getBoundingClientRect(), ro = od.getBoundingClientRect(); elDays.scrollTo({ left: elDays.scrollLeft + ro.left - rd.left - elDays.clientWidth / 2 + ro.width / 2, behavior: touched ? 'smooth' : 'auto' }); } }
  }
  function yourTime() {}
  function hero() {
    hlive();
    if (!$('heroFree')) return;
    var n = freeCount(prime.day, prime.si), s = SLOTS[prime.si];
    $('heroFree').textContent = n + (n === 1 ? ' court free' : ' courts free');
    $('heroAt').textContent = 'at ' + hm(s.a) + (prime.day === 0 ? ' tonight' : prime.day === 1 ? ' tomorrow' : ' ' + dayName(prime.day));
  }

  /* the hero live line (2026-12-07): courts with a free slot from 17:00 tonight (after 23:00: tomorrow) - live book only, never a fake number */
  function hlive() {
    var el = $('hLive'), t = $('hLiveT'); if (!el || !t) return;
    if (LST !== 'ok') { el.hidden = true; return; }
    var day = NOW.m >= 1380 ? 1 : 0, n = 0, c, k;
    if (!LIVE[iso(day)]) { el.hidden = true; return; }
    for (c = 0; c < 5; c++) for (k = 10; k < 15; k++) if (cell(day, c, k).s === 'f') { n++; break; }
    var w = day ? 'tomorrow' : 'tonight';
    t.innerHTML = n ? '<b>' + n + (n === 1 ? ' court' : ' courts') + ' free ' + w + '</b><span class="go">Book</span>' : (day ? 'Tomorrow night is full · see the board' : 'Tonight is full · see tomorrow');
    el.setAttribute('aria-label', t.textContent);
    el.hidden = false;
  }

  /* ---------- the WhatsApp sheet ---------- */
  var lastFocus = null;
  function sheet(court) {
    var s = SLOTS[sel.si], msg, t, w;
    if (court >= 0) {
      t = 'Court ' + (court + 1) + (COVERED[court] ? ' · covered' : ''); w = dayName(sel.day, 1) + '' + hm(s.a) + ' to ' + hm(s.b) + '' + money(priceOf(sel.day, court, sel.si)) + wasT(priceOf(sel.day, court, sel.si)) + (priceOf(sel.day, court, sel.si).offer ? '' + priceOf(sel.day, court, sel.si).offer : '');
      msg = 'Hello NINE PADEL CLUB, I would like to book Court ' + (court + 1) + ' on ' + dayName(sel.day, 1) + ', ' + hm(s.a) + ' to ' + hm(s.b) + '. My name is ';
    } else { t = 'Say hello'; w = 'NINE PADEL CLUB'; msg = 'Hello NINE PADEL CLUB, I would like to play padel. Which courts are free today?'; }
    $('shT').textContent = t; $('shW').textContent = w; $('shM').textContent = msg + (court >= 0 ? '…' : '');
    $('shGo').href = '#contact' + WA + '?text=' + encodeURIComponent(msg);
    var own = OWN && court >= 0, sh = $('sheet'); sh.classList.toggle('own', own); sh.classList.remove('done', 'mn');
    $('mine').hidden = true; $('shM').hidden = false; $('shW').hidden = false; D.querySelector('#sheet > .eye').lastChild.textContent = 'Your booking';
    $('shF').hidden = !own; $('shOk').hidden = true; $('shE').textContent = ''; $('shB').disabled = false; $('shB').textContent = 'Book Court ' + (court + 1) + ' now';
    $('shNote').textContent = own ? 'Or ask the desk on WhatsApp: .' : 'Opens WhatsApp with this message to . The desk confirms your court.';
    try { $('shN').value = $('shN').value || localStorage.getItem('ninen') || ''; $('shP').value = $('shP').value || localStorage.getItem('ninep') || ''; } catch (e) { /* */ }
    sheet.court = court;
    lastFocus = D.activeElement; root.classList.add('open'); snd('ding');
  }
  /* our own booking: straight into the club's book (nine-book worker), the slot turns busy for everyone at once */
  function bookNow(e) {
    e.preventDefault();
    var c = sheet.court, s = SLOTS[sel.si], name = $('shN').value.trim(), ph = $('shP').value.trim(), err = $('shE'), b = $('shB');
    if (name.length < 2) { err.textContent = 'Write your name.'; $('shN').focus(); return; }
    if (ph.replace(/\D/g, '').length < 7) { err.textContent = 'Write a number the desk can reach on WhatsApp.'; $('shP').focus(); return; }
    try { localStorage.setItem('ninen', name); localStorage.setItem('ninep', ph); } catch (x) { /* */ }
    err.textContent = ''; b.disabled = true; b.textContent = 'Booking…';
    var day = sel.day, si = sel.si, d = iso(day);
    fetch(BOOK_URL, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ date: d, court: c + 1, start: hm(s.a), name: name, phone: ph, t: W.NINEClub ? W.NINEClub.t() : '' }) })
      .then(function (r) { return r.json(); }).then(function (j) {
        if (!j.ok) { err.textContent = j.error || 'Could not book - try again.'; b.disabled = !!j.taken; b.textContent = 'Book Court ' + (c + 1) + ' now'; if (j.taken) goLive(); return; }
        if (LIVE[d] && LIVE[d][c]) LIVE[d][c] = LIVE[d][c].filter(function (t) { return t !== hm(s.a); });
        $('shOkT').textContent = 'Court ' + (c + 1) + '' + dayName(day, 1) + '' + hm(s.a) + ' to ' + hm(s.b) + '' + money(j.price ? { d: j.price } : priceOf(day, c, si)) + (j.offer === 'Wednesday deal' ? ' (Wednesday deal)' : '') + ' at the club · booking code ' + j.code;
        if (W.NINEMine) W.NINEMine.add({ code: j.code, phone: ph, kind: 'court', date: d, start: hm(s.a), end: hm(s.b), title: 'Court ' + (c + 1), price: j.price || priceOf(day, c, si).d });
        $('shOk').hidden = false; $('sheet').classList.add('done'); $('shNote').textContent = 'Show the code at the desk. Can’t come? Cancel in My bookings up to 6 hours before the start.';
        snd('booked'); paint(); hero(); if (W.NINEClub) W.NINEClub.refresh();
      }).catch(function () { err.textContent = 'No connection - book on WhatsApp below.'; b.disabled = false; b.textContent = 'Book Court ' + (c + 1) + ' now'; });
  }
  function closeSheet() { root.classList.remove('open'); if (lastFocus && lastFocus.focus) try { lastFocus.focus({ preventScroll: true }); } catch (e) { /* */ } }

  /* ---------- wiring ---------- */
  function wire() {
    /* the events heading follows the calendar (no hard-coded month): the months the next 14 days touch, club time */
    (function () { var LM = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'], m0 = new Date(DAYN * 864e5).getUTCMonth(), m1 = new Date((DAYN + 13) * 864e5).getUTCMonth(), t = LM[m0] + (m1 !== m0 ? ' and ' + LM[m1] : '') + ' events', e1 = $('evMo'), e2 = $('evH'); if (e1) e1.textContent = t; if (e2) e2.textContent = t + '.'; })();
    build(); paint(true); hero(); goLive(); setInterval(goLive, 180000); W.NINERefresh = goLive;
    elDays.addEventListener('click', function (e) { var b = e.target.closest('.chip'); if (!b) return; touched = true; sel.day = +b.getAttribute('data-d'); if (sel.court >= 0 && !freeHrs(sel.day, sel.court)) sel.court = -1; snd('tick'); paint(true); });
    elTiles.addEventListener('click', function (e) {
      var b = e.target.closest('.ct'); if (!b) return; touched = true; sel.court = +b.getAttribute('data-c'); snd('pop', { v: 0.5, f: 1.25 }); paint();
    });
    elHrs.addEventListener('click', function (e) {
      var b = e.target.closest('.hr'); if (!b || b.disabled) return; var k = +b.getAttribute('data-s'), x = cell(sel.day, sel.court, k);
      if (x.s === 'e' && W.NINEEvents) { snd('tick'); W.NINEEvents.open(x.e); return; }
      if (x.s !== 'f') return;
      sel.si = k; snd('tick'); sheet(sel.court);
    });
    D.addEventListener('nine:events', function () { paint(); });
    W.addEventListener('resize', function () { yourTime(); }, { passive: true });
    W.addEventListener('load', function () { yourTime(); });
    $('dockWa').addEventListener('click', function () { sheet(-1); });
    $('shX').addEventListener('click', closeSheet); $('veil').addEventListener('click', closeSheet);
    D.addEventListener('keydown', function (e) { if (e.key === 'Escape') closeSheet(); });
    $('shF').addEventListener('submit', bookNow);
    /* light by day, night from sunset to sunrise in The strip; the sun / moon button previews the other look (memory only) */
    var MD = W.NINEMode || { auto: true, night: false, isNight: function () { return false; } }, modeT = $('modeT'), meta = D.querySelector('meta[name=theme-color]');
    function label() { modeT.textContent = MD.night ? 'Night' : 'Day'; $('mode').setAttribute('aria-pressed', String(MD.night)); if (meta) meta.setAttribute('content', MD.night ? '#070D0C' : '#FBFDFB'); }
    function setMode(n, user) {
      if (n === MD.night) return; MD.night = n;
      var go = function () { root.classList.toggle('night', n); label(); tilesM(); if (W.NINEScene && W.NINEScene.setMode) W.NINEScene.setMode(); };
      if (D.startViewTransition && !STILL && user) D.startViewTransition(go); else go();
      if (user) snd(n ? 'day' : 'clear');
    }
    function tilesM() { [].forEach.call(D.querySelectorAll('img[data-m]'), function (im) { var s = 'img/' + im.getAttribute('data-m') + (MD.night ? '-n' : '') + '.webp'; if (im.getAttribute('src') !== s) im.src = s; }); }
    label(); tilesM();
    $('mode').addEventListener('click', function () { MD.auto = false; setMode(!MD.night, true); });
    function clock() { NOW = gmt();  if (MD.auto) setMode(MD.isNight(), false); }
    clock(); setInterval(clock, 20000);
    /* the rain: it starts by itself the first time the covered court is on screen; one tap brings the sun back */
    var wx = $('wx'), wxSeen = false, wxUser = false;
    function rain(v) {
      var s = W.NINEScene; if (!s || !s.rain) return; s.rain(v); rainSnd();
      wx.setAttribute('aria-pressed', String(v)); $('wxt').textContent = v ? 'Stop the rain' : 'Make it rain';
      $('wxs').textContent = v ? 'Dry under the roof. Courts 2 and 5 are covered: the rainy season comes, the games go on.' : 'Courts 2 and 5 have a roof: shade at midday, dry in the rain.';
      snd(v ? 'whoosh' : 'clear');
    }
    /* the rain is heard only while it shows: raining AND the covered court on screen */
    var covOn = false;
    function rainSnd() { if (W.NINESound && W.NINESound.rain) W.NINESound.rain(covOn && !!(W.NINEScene && W.NINEScene.raining && W.NINEScene.raining())); }
    if ('IntersectionObserver' in W) new IntersectionObserver(function (es) { es.forEach(function (en) { covOn = en.isIntersecting; rainSnd(); }); }, { threshold: 0.25 }).observe(wx.closest('section'));
    /* his note r4-2: «Stop the rain» = the sun comes out - the whole page cross-fades to the day look; the rain stop is night only while it rains */
    function dry(v) {
      var go = function () { root.classList.toggle('dry', v); if (v && MD.night) { MD.auto = false; MD.night = false; root.classList.remove('night'); label(); tilesM(); } if (W.NINEScene && W.NINEScene.setMode) W.NINEScene.setMode(); };
      if (!v) { go(); return; }
      var im = new Image(); im.src = 'img/cov-' + (W.innerWidth < W.innerHeight ? 'p' : 'l') + '.webp';   // the day picture of the rain stop, decoded before the fade
      var run = function () { if (D.startViewTransition && !STILL) D.startViewTransition(go); else go(); };
      var t = setTimeout(run, 700); (im.decode ? im.decode() : Promise.resolve()).then(function () { clearTimeout(t); run(); }, function () { clearTimeout(t); run(); });
    }
    wx.addEventListener('click', function () { wxUser = true; var v = !(W.NINEScene && W.NINEScene.raining()); rain(v); dry(!v); });
    D.addEventListener('nine:stop', function (e) { if (e.detail.n === 3 && !wxSeen && !wxUser) { wxSeen = true; rain(true); } });   // at once: a fast swipe must still catch it
    if ('IntersectionObserver' in W) new IntersectionObserver(function (es) { es.forEach(function (en) { if (en.isIntersecting && !wxSeen && !wxUser) { wxSeen = true; rain(true); } }); }, { rootMargin: '0px 0px 30% 0px' }).observe(wx.closest('section'));
    var pin = wx.closest('.pin'); function pinH() { if (pin) pin.parentNode.style.setProperty('--pinh', pin.offsetHeight + 'px'); } pinH(); W.addEventListener('resize', pinH, { passive: true });
    if (STILL && /rain/.test(location.hash)) setTimeout(function () { rain(true); }, 50);

    // panes slide in: early and short
    var lastW = -9;
    if ('IntersectionObserver' in W && !STILL) {
      var io = new IntersectionObserver(function (es) {
        es.forEach(function (en) {
          if (!en.isIntersecting) return; en.target.classList.add('seen'); io.unobserve(en.target);
          var t = performance.now() / 1000; if (en.target.classList.contains('pane') && t - lastW > 1.2) { lastW = t; snd('whoosh'); }
        });
      }, { rootMargin: '0px 0px -6% 0px', threshold: 0.02 });
      [].forEach.call(D.querySelectorAll('.rv'), function (el) { io.observe(el); });
    } else [].forEach.call(D.querySelectorAll('.rv'), function (el) { el.classList.add('seen'); });

    // your serve: a tap in the court sends the light
    var pops = 0, elPops = $('pops'), sv = $('serve');
    if (sv) sv.addEventListener('click', function (e) {
      var s = scene(); if (!s) return; s.play(true);
      s.serve(e.clientX / W.innerWidth, e.clientY / W.innerHeight); snd('serve');
    });
    D.addEventListener('nine:pop', function (e) {
      var d = e.detail || {}, s = scene(), u = s ? s.u() : 0;
      if (d.first) { snd('pop', { v: 0.5 }); return; }
      if (d.far) { var t = performance.now() / 1000; if (t - farT < 0.9 || u > 1.7 || root.classList.contains('open')) return; farT = t; snd('pop', { v: u < 0.5 ? (d.court === 2 ? 0.34 : 0.14) : 0.2, f: 0.94 + d.court * 0.05, p: (d.court - 2) * 0.35 }); return; }
      var p = M.max(-0.8, M.min(0.8, (d.x || 0) / 5));
      if (d.glass === 1) { snd('pop', { v: 0.42, f: 1 + M.min(6, d.n) * 0.05, p: p }); if (s && s.inCourt() && elPops) { pops++; elPops.textContent = pops; } }
      else if (d.glass === 2) snd('mesh', { v: 0.5, p: p }); else snd('floor', { v: 0.35, p: p });
    });
    var farT = -9;
    // the first touch gets its own moment: a serve of light across the court in front of you
    D.addEventListener('nine:sound', function () { var s = scene(); if (s && s.u() < 0.35 && root.classList.contains('is-clear')) { s.serve(0.5, 0.4); snd('serve'); } });

    (function tick() { var s = scene(); if (s) s.play(s.inCourt()); requestAnimationFrame(tick); })();
    var sc = false; function onS() { var v = (W.scrollY || 0) > 70; if (v !== sc) { sc = v; root.classList.toggle('scrolled', v); } }
    W.addEventListener('scroll', onS, { passive: true }); onS();
    // an anchor tap closes the sheet first
    $('dockBook').addEventListener('click', closeSheet);
  }
  if (D.readyState === 'loading') D.addEventListener('DOMContentLoaded', wire); else wire();
})(window);
/* the club's own walk-in film (Instagram, first 6 s, looped): loads near the screen, plays only on screen */
(function () {
  var v = document.getElementById('igv'); if (!v) return;
  var got = false;
  function load() { if (got) return; got = true; [].forEach.call(v.querySelectorAll('source'), function (s) { s.src = s.getAttribute('data-src'); }); v.load(); }
  if (!('IntersectionObserver' in window)) { load(); v.play && v.play().catch(function () {}); return; }
  new IntersectionObserver(function (es) { es.forEach(function (en) { if (en.isIntersecting) load(); }); }, { rootMargin: '120% 0px 120% 0px' }).observe(v);
  new IntersectionObserver(function (es) { es.forEach(function (en) { if (en.isIntersecting) { load(); var p = v.play(); if (p && p.catch) p.catch(function () {}); } else v.pause(); }); }, { threshold: 0.15 }).observe(v);
})();
/* the hanging tags swing again on a tap */
document.addEventListener('click', function (e) { var t = e.target.closest && e.target.closest('.tag'); if (!t) return; t.classList.remove('swing'); void t.offsetWidth; t.classList.add('swing'); });
