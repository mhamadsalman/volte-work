/* NINE demo A - the padel events v2 (2026-12-05, the owner's words: «the lady afternoon put the color in pink ... A bubble came out ...
   They enter their name and that's it. On Americano, put American flag ... they can reserve automatically when someone cancel.»)
   - squares: one coloured tile per event in the next 14 days (nine-book /events): Ladies pink, Americano with the flag, Social court blue
   - tap a tile = an in-page bubble: what it is, who is in (initials), price, «Your name» (+ level on Americano), Reserve my place
   - full = waiting list; the worker moves the first waiting player in the moment someone cancels
   - My bookings (the sheet): every code saved on this phone with «You're in» / «Waiting list #2» and Cancel
   - round 3 (same day, the owner: «people need to see who's in ... who are the teams ... thin font, not bold» · «only book three courts.
     Number one, two, and three» · «put the logo of Americano ... the American flag will be like lazy»): one thin line in the bubble
     «8 of 12 playing · see who ›» opens in place to the names (first name + initial), Social by group, Americano teams court by court
     (made on the desk, any event) or players by level; every event on courts 1-3; the Americano mark = a padel ball in red, white and blue
   - no API (the claude.ai sandbox blocks fetch): the same squares from a static copy of the weekly templates; Reserve says
     «Booking opens on the live site». Never a WhatsApp join. */
(function (W) {
  'use strict';
  var D = document, root = D.documentElement;
  var $ = function (id) { return D.getElementById(id); };
  var API = (/[?&]api=local/.test(location.search) ? 'http://127.0.0.1:' + ((/[?&]port=(\d+)/.exec(location.search) || [0, 8795])[1]) : '#'), KEY = 'ninemine';
  var STILL = /still/.test(location.hash), LIVE = false, EVS = [], cur = null, level = '', lastFocus = null, whoOn = false;
  var WD = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'], MO = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  var LV = { beginner: 'Beginner', intermediate: 'Intermediate', advanced: 'Advanced' }, LS = { beginner: 'Beg', intermediate: 'Int', advanced: 'Adv' }, RK = { advanced: 0, intermediate: 1, beginner: 2 };
  /* the weekly templates (static copy of the worker's table - the live site reads the real one) */
  var TPL = [
    { tpl: 'soc1', kind: 'social', title: 'Social Tuesday · Group 1', wd: 2, start: '17:00', end: '18:30', cap: 20, price: '$9', courts: [1, 2, 3] },
    { tpl: 'soc2', kind: 'social', title: 'Social Tuesday · Group 2', wd: 2, start: '18:30', end: '20:00', cap: 20, price: '$9', courts: [1, 2, 3] },
    { tpl: 'amw', kind: 'americano', title: 'Wednesday Night Americano', wd: 3, start: '20:00', end: '21:30', cap: 12, price: '$15', levels: 1, courts: [1, 2, 3] },
    { tpl: 'lad', kind: 'ladies', title: "Ladies' Afternoon", wd: 5, start: '17:00', end: '18:30', cap: 12, price: '$9', courts: [1, 2, 3] },
    { tpl: 'ame', kind: 'americano', title: 'Americano Night', wd: 6, start: '20:00', end: '21:30', cap: 12, price: '$15', levels: 1, courts: [1, 2, 3] }
  ];
  var KIND = {
    ladies: { name: "Ladies' Afternoon", eye: 'Ladies tournament', lines: ['A ladies-only padel tournament every Friday.', 'Relaxed games, partners change, every level welcome.', 'Come alone or bring a friend - you get mixed in.'] },
    americano: { name: 'Americano Night', eye: 'Americano tournament', lines: ['Short games, and a new partner every round.', 'Every point you win is yours - they add up all night.', 'The top score wins. Pick your level so the games are fair.'] },
    social: { name: 'Social Tuesday', eye: 'Social padel', lines: ['Social padel on courts 1, 2 and 3.', 'Groups rotate court every round, so you meet everyone.', 'Come solo or with a friend - all levels.'] }
  };
  var MARK = {
    ladies: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><circle cx="12" cy="9" r="5.2"/><path d="M12 14.2V21M8.8 18h6.4"/></svg>',
    americano: '<svg class="amk" viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="10.4" fill="#C6F03A"/><path d="M6.1 3.45A10.4 10.4 0 0 0 6.1 20.55Q12.6 12 6.1 3.45Z" fill="#24357F"/><path d="M17.9 3.45A10.4 10.4 0 0 1 17.9 20.55Q11.4 12 17.9 3.45Z" fill="#D0283A"/><path d="M20.6 6.6Q16.6 12 20.6 17.4" fill="none" stroke="#fff" stroke-width="1.5" stroke-linecap="round"/><path d="M6.1 3.45Q12.6 12 6.1 20.55M17.9 3.45Q11.4 12 17.9 20.55" fill="none" stroke="#fff" stroke-width="1.6"/><path fill="#fff" d="M5.30 6.35L5.76 7.46L6.96 7.56L6.05 8.34L6.33 9.52L5.30 8.89L4.27 9.52L4.55 8.34L3.64 7.56L4.84 7.46ZM7.00 10.35L7.46 11.46L8.66 11.56L7.75 12.34L8.03 13.52L7.00 12.89L5.97 13.52L6.25 12.34L5.34 11.56L6.54 11.46ZM5.30 14.35L5.76 15.46L6.96 15.56L6.05 16.34L6.33 17.52L5.30 16.89L4.27 17.52L4.55 16.34L3.64 15.56L4.84 15.46Z"/><circle cx="12" cy="12" r="10.7" fill="none" stroke="#0B0F12" stroke-opacity=".35" stroke-width=".6"/></svg>',
    social: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="8" cy="8" r="2.6"/><circle cx="16" cy="8" r="2.6"/><path d="M3.5 17c.6-2.6 2.3-4 4.5-4s3.9 1.4 4.5 4M11.5 17c.6-2.6 2.3-4 4.5-4s3.9 1.4 4.5 4"/><path d="M5 21h14M17 19.5l2 1.5-2 1.5"/></svg>'
  };
  function snd(n, o) { if (W.NINESound) W.NINESound.fx(n, o); }
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return '&#' + c.charCodeAt(0) + ';'; }); }
  function today() { return new Date().toISOString().slice(0, 10); }
  function addDays(d, n) { return new Date(Date.parse(d + 'T00:00:00Z') + n * 864e5).toISOString().slice(0, 10); }
  function nowMin() { var n = new Date(); return n.getUTCHours() * 60 + n.getUTCMinutes(); }
  function toMin(t) { var p = String(t).split(':'); return +p[0] * 60 + +p[1]; }
  function dl(d) { var x = new Date(d + 'T00:00:00Z'); return (d === today() ? 'Today' : d === addDays(today(), 1) ? 'Tomorrow' : WD[x.getUTCDay()]) + ' ' + x.getUTCDate() + ' ' + MO[x.getUTCMonth()]; }
  function timeout(ms) { var c = W.AbortController ? new AbortController() : null; if (c) setTimeout(function () { c.abort(); }, ms); return c ? { signal: c.signal } : {}; }
  function post(path, body) { return fetch(API + path, Object.assign({ method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) }, timeout(12000))).then(function (r) { return r.json(); }); }
  function kindOf(e) { return KIND[e.kind] ? e.kind : /lad/i.test(e.title) ? 'ladies' : /americ/i.test(e.title) ? 'americano' : 'social'; }
  function left(e) { var n = e.cap - e.taken; return n <= 0 ? 'Full' : n + (n === 1 ? ' place left' : ' places left'); }

  /* ---------- my bookings: saved on this phone ---------- */
  var Mine = {
    all: function () { var a = []; try { a = JSON.parse(localStorage.getItem(KEY) || '[]') || []; } catch (e) { a = []; } var t = today(); return a.filter(function (x) { return x && x.code && x.date >= t; }); },
    save: function (a) { try { localStorage.setItem(KEY, JSON.stringify(a)); } catch (e) { /* private mode */ } btns(); },
    add: function (o) { var a = Mine.all().filter(function (x) { return x.code !== o.code; }); o.at = new Date().toISOString(); a.push(o); a.sort(function (x, y) { return (x.date + x.start) < (y.date + y.start) ? -1 : 1; }); Mine.save(a); },
    drop: function (code) { Mine.save(Mine.all().filter(function (x) { return x.code !== code; })); }
  };
  W.NINEMine = Mine;
  /* the court board reads the same events (its grid paints them in their colours) and opens the same bubble on a tap */
  W.NINEEvents = { list: function () { return list(); }, open: function (e) { openBub(e); }, kind: function (e) { return kindOf(e); }, mark: function (k) { return MARK[k] || ''; } };
  function btns() { var n = Mine.all().length; [].forEach.call(D.querySelectorAll('[data-mine]'), function (b) { b.hidden = !n; b.textContent = 'My bookings' + (n ? ' (' + n + ')' : ''); }); }

  /* ---------- the squares ---------- */
  function weekly() {
    var out = [], t = today();
    for (var i = 0; i <= 14; i++) {
      var d = addDays(t, i), wd = new Date(d + 'T00:00:00Z').getUTCDay();
      TPL.forEach(function (p) { if (p.wd === wd) out.push({ id: p.tpl + '-' + d, tpl: p.tpl, kind: p.kind, title: p.title, date: d, start: p.start, end: p.end, cap: p.cap, price: p.price, levels: p.levels || 0, courts: p.courts, taken: 0, wait: 0, ini: [], full: false }); });
    }
    return out.filter(function (e) { return e.date > t || toMin(e.start) > nowMin(); });
  }
  function list() { var last = addDays(today(), 14); return LIVE ? EVS.filter(function (e) { return e.date <= last; }) : weekly(); }
  function render() {
    var el = $('evs'); if (!el) return;
    var L = list(), h = '';
    L.forEach(function (e, i) {
      var k = kindOf(e), full = LIVE && e.full, nm = e.title.replace(/ · /, '<br><small>').replace(/(<small>.*)$/, '$1</small>');
      h += '<button type="button" class="esq k-' + k + (full ? ' full' : '') + '" data-ev="' + i + '" aria-label="' + esc(e.title + ', ' + dl(e.date) + ' ' + e.start + ', ' + e.price + ', ' + (LIVE ? left(e) : e.cap + ' places')) + '">' +
        '<span class="mk">' + MARK[k] + '</span><span class="dt">' + esc(dl(e.date)) + '</span>' +
        '<span class="nm">' + nm + '</span>' +
        '<span class="tm">' + esc(e.start) + '–' + esc(e.end) + '' + esc(e.price) + '</span>' +
        '<span class="lf">' + (LIVE ? (full ? 'Full · join the waiting list' : left(e)) : e.cap + ' places') + '</span>' +
        '<span class="go">' + (full ? 'Waiting list' : 'Reserve now') + '</span></button>';
    });
    if (!L.length) h = '<p class="quiet">No events in the next two weeks yet.</p>';
    el.innerHTML = h; el._list = L;
    $('evNote').textContent = LIVE ? 'Tap a square, write your name. Pay at the club.' : 'Sample squares. On the live site you reserve here with your name, and the places update by themselves.';
    D.dispatchEvent(new Event('nine:events'));
    if (cur && LIVE && !$('evBub').hidden) { var n = EVS.filter(function (x) { return x.id === cur.id; })[0]; if (n) { cur = n; people(); } }
  }
  function load() {
    if (!W.fetch || STILL) { render(); return Promise.resolve(); }
    return fetch(API + '/events?days=15', timeout(9000)).then(function (r) { return r.json(); }).then(function (j) {
      if (!j || !j.events) throw 0;
      /* the courts rule (events = courts 1-3) also holds while an older booking worker still sends its old court lists */
      EVS = j.events.map(function (e) { return e.who ? e : Object.assign({}, e, { courts: [1, 2, 3] }); }); LIVE = true; render();
    }).catch(function () { if (!LIVE) render(); });
  }

  /* ---------- the bubble ---------- */
  /* who's playing: one thin line, a tap opens the names in place (first name + initial - the worker never sends more) */
  function names(e) { return e.who ? e.who : (e.ini || []).map(function (x) { return { n: x }; }); }
  function nmList(w, lv) {
    if (!w.length) return '<p class="wq">Nobody yet - be the first in.</p>';
    if (lv) w = w.slice().sort(function (a, b) { return (RK[a.l] == null ? 1 : RK[a.l]) - (RK[b.l] == null ? 1 : RK[b.l]); });
    return '<ul class="wn">' + w.map(function (p) { return '<li>' + esc(p.n) + (p.t ? '<i class="tb t-' + esc(p.t) + '" title="' + esc(p.t) + ' member"></i>' : '') + (lv && p.l ? '<i class="lv l-' + esc(p.l.charAt(0)) + '">' + (LS[p.l] || '') + '</i>' : '') + '</li>'; }).join('') + '</ul>';
  }
  function team(t) { return t.map(function (n) { return n ? esc(n) : '<em>open place</em>'; }).join(' &amp; '); }
  function whoBody(e) {
    var k = kindOf(e), h = '';
    if (k === 'social' && !(e.teams && e.teams.length)) {
      var sib = EVS.filter(function (x) { return x.date === e.date && kindOf(x) === 'social'; }).sort(function (a, b) { return a.start < b.start ? -1 : 1; });
      if (sib.length < 2) sib = [e];
      sib.forEach(function (g) {
        var gn = sib.length > 1 ? (g.title.split('')[1] || g.title) : 'Playing';
        h += '<p class="wh' + (g.id === e.id ? ' me' : '') + '">' + esc(gn) + '' + esc(g.start) + '<em>' + g.taken + ' of ' + g.cap + (g.id === e.id && sib.length > 1 ? ' · this one' : '') + '</em></p>' + nmList(names(g), false);
      });
      return h;
    }
    if (e.teams && e.teams.length) {
      h += '<p class="wh">Teams · first round<em>partners change every round</em></p>';
      e.teams.forEach(function (m) { h += '<div class="wt"><b>Court ' + m.c + '</b><span>' + team(m.a) + '</span><span><i>vs</i> ' + team(m.b) + '</span></div>'; });
      if (e.bench && e.bench.length) h += '<p class="wb">Next in: ' + e.bench.map(esc).join(', ') + '</p>';
      return h;
    }
    return '<p class="wh">' + (e.levels ? 'Players by level' : 'Playing') + '<em>' + e.taken + ' of ' + e.cap + '</em></p>' + nmList(names(e), !!e.levels);
  }
  function people() {
    var e = cur, el = $('ebPpl');
    if (!LIVE) { el.className = 'who'; el.innerHTML = '<p class="wl q">' + e.cap + ' places · names show here on the live site</p>'; return; }
    if (!e.taken && !(kindOf(e) === 'social' && EVS.some(function (x) { return x.date === e.date && kindOf(x) === 'social' && x.taken; }))) {
      el.className = 'who'; el.innerHTML = '<p class="wl q"><span class="f">Be the first in</span>' + e.cap + ' places</p>'; return;
    }
    var teams = e.teams && e.teams.length;
    el.className = 'who' + (whoOn ? ' on' : '');
    el.innerHTML = '<button type="button" class="wl" aria-expanded="' + whoOn + '" aria-controls="ebWp"><span>' + e.taken + ' of ' + e.cap + ' playing' + (e.wait ? '' + e.wait + ' waiting' : '') +
      '</span><span class="sw">' + (teams ? 'see the teams' : 'see who') + '<svg viewBox="0 0 12 12" aria-hidden="true"><path d="M4 2.5 7.5 6 4 9.5" fill="none" stroke="currentColor" stroke-width="1.4" stroke-linecap="round" stroke-linejoin="round"/></svg></span></button>' +
      '<div class="wp" id="ebWp" role="region" aria-label="Who is playing"><div><div class="wpi">' + whoBody(e) + '</div></div></div>';
  }
  function whoTap(ev) {
    var b = ev.target.closest('.wl'); if (!b || b.tagName !== 'BUTTON') return;
    whoOn = !whoOn; $('ebPpl').classList.toggle('on', whoOn); b.setAttribute('aria-expanded', String(whoOn)); snd('tick');
  }
  function openBub(e) {
    cur = e; level = ''; whoOn = false; var k = kindOf(e), K = KIND[k], b = $('evBub'), full = LIVE && e.full;
    b.className = 'ebub k-' + k + (full ? ' full' : '');
    $('ebMk').innerHTML = MARK[k]; $('ebEye').textContent = K.eye; $('ebT').textContent = e.title; $('ebW').textContent = dl(e.date) + '' + e.start + ' to ' + e.end;
    $('ebX').innerHTML = K.lines.map(function (l) { return '<li>' + esc(l) + '</li>'; }).join('');
    $('ebPr').textContent = e.price + ' a player · pay at the club';
    people();
    $('ebL').hidden = !e.levels; [].forEach.call($('ebL').children, function (x) { x.setAttribute('aria-checked', 'false'); });
    $('ebF').hidden = false; $('ebOk').hidden = true; $('ebE').textContent = '';
    try { $('ebN').value = $('ebN').value || localStorage.getItem('ninen') || ''; } catch (x) { /* */ }
    var B = $('ebB'); B.disabled = !LIVE; B.textContent = !LIVE ? 'Booking opens on the live site' : full ? 'Join the waiting list' : 'Reserve my place';
    $('ebFull').hidden = !full;
    lastFocus = D.activeElement; $('evWrap').hidden = false; root.classList.add('evopen');
    requestAnimationFrame(function () { $('evWrap').classList.add('on'); b.focus({ preventScroll: true }); });
    snd('ding');
  }
  function closeBub() {
    if ($('evWrap').hidden) return;
    $('evWrap').classList.remove('on'); root.classList.remove('evopen');
    setTimeout(function () { $('evWrap').hidden = true; }, 220);
    if (lastFocus && lastFocus.focus) try { lastFocus.focus({ preventScroll: true }); } catch (x) { /* */ }
  }
  function trap(ev) {
    if ($('evWrap').hidden) return;
    if (ev.key === 'Escape') { ev.preventDefault(); closeBub(); return; }
    if (ev.key !== 'Tab') return;
    var f = [].filter.call($('evBub').querySelectorAll('button,input,[tabindex="0"]'), function (x) { return !x.disabled && x.offsetParent !== null; });
    if (!f.length) return;
    var a = f[0], z = f[f.length - 1];
    if (ev.shiftKey && (D.activeElement === a || D.activeElement === $('evBub'))) { ev.preventDefault(); z.focus(); }
    else if (!ev.shiftKey && D.activeElement === z) { ev.preventDefault(); a.focus(); }
  }
  function submit(ev) {
    ev.preventDefault(); if (!cur || !LIVE) return;
    var name = $('ebN').value.trim().replace(/\s+/g, ' '), err = $('ebE'), b = $('ebB'), e = cur, full = e.full;
    if (name.length < 2) { err.textContent = 'Write your name.'; $('ebN').focus(); return; }
    if (e.levels && !level) { err.textContent = 'Tap your level.'; return; }
    try { localStorage.setItem('ninen', name); } catch (x) { /* */ }
    err.textContent = ''; b.disabled = true; b.textContent = 'One moment…';
    post('/events/join', { event: e.id, name: name, level: level, wait: !!full, t: W.NINEClub ? W.NINEClub.t() : '' }).then(function (j) {
      if (!j.ok) {
        err.textContent = j.error || 'Could not reserve - try again.'; b.disabled = false;
        if (j.full) { e.full = true; $('evBub').classList.add('full'); $('ebFull').hidden = false; b.textContent = 'Join the waiting list'; load(); } else b.textContent = full ? 'Join the waiting list' : 'Reserve my place';
        return;
      }
      Mine.add({ code: j.code, name: name, kind: 'event', date: e.date, start: e.start, end: e.end, title: e.title, level: level });
      $('ebOkT').textContent = j.status === 'in' ? 'You’re in, ' + name + '. Pay at the club.' : 'You’re on the waiting list, ' + name + ' - #' + j.pos + '.';
      $('ebOkS').textContent = j.status === 'in' ? e.title + '' + dl(e.date) + '' + e.start + (level ? '' + LV[level] : '') + ' · code ' + j.code : 'If someone cancels, you are in by yourself. Check My bookings. Code ' + j.code + '.';
      $('ebOkS').textContent += ' Cancel up to 6 hours before the start.';
      $('ebF').hidden = true; $('ebOk').hidden = false; $('ebOk').focus({ preventScroll: true });
      snd('booked'); load(); if (W.NINEClub) W.NINEClub.refresh();
    }).catch(function () { err.textContent = 'No connection - try again in a moment.'; b.disabled = false; b.textContent = full ? 'Join the waiting list' : 'Reserve my place'; });
  }

  /* ---------- My bookings (the sheet) ---------- */
  function openSheet() {
    var sh = $('sheet'); sh.classList.remove('own', 'done'); sh.classList.add('mn');
    $('shF').hidden = true; $('shOk').hidden = true; $('mine').hidden = false; $('shM').hidden = true; $('shW').hidden = true;
    D.querySelector('#sheet > .eye').lastChild.textContent = 'Booked on this phone';
    root.classList.add('open'); snd('ding');
  }
  function stLine(x) { return x.st === 'wait' ? '<em class="w">Waiting list #' + x.pos + '</em>' : x.st === 'in' ? '<em>' + (x.kind === 'event' ? 'You’re in' : 'Booked') + '</em>' : x.st === 'cancelled' ? '<em class="c">Cancelled</em>' : ''; }
  /* 6-hour rule (the owner, 2026-12-06): no cancel less than 6 h before the start, club time (GMT); the desk still can */
  function closeAt(x) { return Date.parse(x.date + 'T' + x.start + ':00Z') - 6 * 36e5; }
  function closeTxt(x) { var c = new Date(closeAt(x)); return dl(c.toISOString().slice(0, 10)) + ' ' + c.toISOString().slice(11, 16); }
  function drawMine(st) {
    var a = Mine.all(), h = '';
    a.forEach(function (x) {
      if (st && st[x.code]) { x.st = st[x.code].status; x.pos = st[x.code].pos; }
      h += '<div class="mi" data-code="' + esc(x.code) + '"><div><b>' + esc(x.title) + '</b>' + stLine(x) + '<small>' + esc(dl(x.date)) + '' + esc(x.start) + ' to ' + esc(x.end) + (x.kind === 'court' && (x.price || (st && st[x.code] && st[x.code].price)) ? ' · D' + (x.price || st[x.code].price) + ' at the club' : '') + (x.level ? '' + esc(LV[x.level] || x.level) : '') + '</small><small>Code ' + esc(x.code) + (x.name ? '' + esc(x.name) : '') + '</small>' + (x.st === 'cancelled' ? '' : '<small class="cx6">' + (Date.now() >= closeAt(x) ? 'Cancel closed 6 h before (' + esc(closeTxt(x)) + ') - call the desk' : 'Cancel closes 6 h before: ' + esc(closeTxt(x))) + '</small>') + '</div>' + (x.st === 'cancelled' ? '' : Date.now() >= closeAt(x) ? '<button type="button" disabled aria-disabled="true" class="cxoff">Cancel</button>' : '<button type="button" data-cx>Cancel</button>') + '</div>';
    });
    $('mine').innerHTML = h || '<p class="empty">Nothing booked on this phone.</p>';
  }
  function mine() {
    drawMine(); $('shT').textContent = 'My bookings';
    $('shNote').textContent = 'Saved on this phone only. Booked on another phone? Ask at the desk: .';
    openSheet();
    var codes = Mine.all().map(function (x) { return x.code; });
    if (codes.length && W.fetch && !STILL) fetch(API + '/mine?codes=' + codes.join(','), timeout(9000)).then(function (r) { return r.json(); }).then(function (j) {
      var st = {}; (j.items || []).forEach(function (i) { st[i.code] = i; }); if ($('mine').querySelector('.ask')) return; drawMine(st);
    }).catch(function () { /* offline: the list stays */ });
  }
  function mineClick(e) {
    var it = e.target.closest('.mi'); if (!it) return; var code = it.getAttribute('data-code');
    if (e.target.hasAttribute('data-cx')) {
      if (it.querySelector('.ask')) return;
      var ask = D.createElement('div'); ask.className = 'ask'; ask.innerHTML = '<span>Cancel this booking?</span><button type="button" class="y" data-yes>Yes, cancel</button><button type="button" data-keep>Keep</button>';
      it.appendChild(ask); e.target.hidden = true; return;
    }
    if (e.target.hasAttribute('data-keep')) { it.querySelector('.ask').remove(); it.querySelector('[data-cx]').hidden = false; return; }
    if (e.target.hasAttribute('data-yes')) {
      var x = Mine.all().filter(function (m) { return m.code === code; })[0]; if (!x) return;
      var sp = it.querySelector('.ask span'); e.target.disabled = true; sp.textContent = 'Cancelling…';
      post('/cancel', x.kind === 'court' ? { code: x.code, phone: x.phone } : { code: x.code, name: x.name, phone: x.phone }).then(function (j) {
        if (j.ok || /already cancelled/.test(j.error || '')) {
          Mine.drop(code); it.classList.add('gone'); it.querySelector('.ask').innerHTML = '<span>Cancelled. The ' + (x.kind === 'event' ? 'place' : 'court') + ' is free again.</span>';
          snd('clear'); load(); if (W.NINERefresh) W.NINERefresh();
        } else { sp.textContent = j.error || 'Could not cancel.'; e.target.disabled = false; }
      }).catch(function () { sp.textContent = 'No connection - try again in a moment.'; e.target.disabled = false; });
    }
  }

  function wire() {
    if (!$('evs')) return;
    btns(); render(); load(); setInterval(load, 120000);
    $('evs').addEventListener('click', function (e) { var b = e.target.closest('[data-ev]'); if (!b) return; var ev = ($('evs')._list || [])[+b.getAttribute('data-ev')]; if (ev) openBub(ev); });
    $('ebL').addEventListener('click', function (e) { var b = e.target.closest('[data-l]'); if (!b) return; level = b.getAttribute('data-l'); [].forEach.call(this.children, function (x) { x.setAttribute('aria-checked', String(x === b)); }); $('ebE').textContent = ''; snd('tick'); });
    $('ebF').addEventListener('submit', submit);
    $('ebPpl').addEventListener('click', whoTap);
    $('ebC').addEventListener('click', closeBub); $('ebDone').addEventListener('click', closeBub);
    $('evWrap').addEventListener('click', function (e) { if (e.target === this) closeBub(); });
    D.addEventListener('keydown', trap, true);
    $('mine').addEventListener('click', mineClick);
    D.addEventListener('click', function (e) { if (e.target.closest && e.target.closest('[data-mine]')) mine(); });
  }
  if (D.readyState === 'loading') D.addEventListener('DOMContentLoaded', wire); else wire();
})(window);
