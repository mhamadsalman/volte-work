var MONTHS3 = ['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec'];
/* NINE PLAYER CLUB (2026-12-05, the owner: «keep the loyalty of our customers so they stay coming to NINE, not to our competitors»)
   - My NINE (header button, My bookings, the club section): join with phone + password + name (2026-12-06; the old worker = the 4-digit PIN form,
     switched by /club/home auth:'pw'), «Welcome back» when the number is known (/club/known), level, points, loyalty badge, rewards,
     bookings and places, MatchPoint «That's me», partner posts, invite a friend
   - the club section: season ranking (level-band filter, your row lit), champions, player of the month, looking for a partner,
     who's going, recent results, wall of fame
   - the winner card: once per visitor per win, small, at the bottom, never over the booking; the soft chime only there
   API: nine-book /club/* (book\club.js). Token in localStorage 'nineclub', sent in the body (t). */
(function (W) {
  'use strict';
  var D = W.document, API = (/[?&]api=local/.test(location.search) ? 'http://127.0.0.1:' + ((/[?&]port=(\d+)/.exec(location.search) || [0, 8795])[1]) : '#');
  var KEY = 'nineclub', SEEN = 'ninewins', HOME = null, ME = null, BAND = 'all', PER = 'season', VIEW = 'join', LV = { beginner: 'Beginner', intermediate: 'Intermediate', advanced: 'Advanced', any: 'Any level' };
  var PW = false, KT = 0, KN = '';                                            // PW: the worker takes passwords · KT/KN: the «Welcome back» lookup
  var TN = { bronze: 'Bronze', silver: 'Silver', gold: 'Gold', platinum: 'Platinum' };
  var WD = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'], MO = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  function $(id) { return D.getElementById(id); }
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return '&#' + c.charCodeAt(0) + ';'; }); }
  function snd(n, o) { if (W.NINESound) W.NINESound.fx(n, o); }
  function today() { return new Date().toISOString().slice(0, 10); }
  function addDays(d, n) { return new Date(Date.parse(d + 'T00:00:00Z') + n * 864e5).toISOString().slice(0, 10); }
  function dl(d) { var x = new Date(d + 'T00:00:00Z'); return (d === today() ? 'Today' : d === addDays(today(), 1) ? 'Tomorrow' : WD[x.getUTCDay()]) + ' ' + x.getUTCDate() + ' ' + MO[x.getUTCMonth()]; }
  function yr(d) { return String(d || '').slice(0, 4); }
  function mon(d) { var m = /^(\d{4})-(\d\d)/.exec(String(d || '')); return m ? 'JanFebMarAprMayJunJulAugSepOctNovDec'.substr((+m[2] - 1) * 3, 3) + ' ' + m[1] : ''; }   // «Mar 2025» (MatchPoint Reg. date)
  function store() { try { return JSON.parse(localStorage.getItem(KEY) || 'null'); } catch (e) { return null; } }
  function tok() { var s = store(); return s && s.t || ''; }
  function setStore(o) { try { if (o) localStorage.setItem(KEY, JSON.stringify(o)); else localStorage.removeItem(KEY); } catch (e) { /* private mode */ } }
  function timeout(ms) { var c = W.AbortController ? new AbortController() : null; if (c) setTimeout(function () { c.abort(); }, ms); return c ? { signal: c.signal } : {}; }
  function post(path, body) { return fetch(API + path, Object.assign({ method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body || {}) }, timeout(15000))).then(function (r) { return r.json(); }); }
  function pic(id) { return API + '/club/photo/' + id; }
  function ini(n) { return String(n || '').split(' ').filter(Boolean).slice(0, 2).map(function (w) { return w.charAt(0).toUpperCase(); }).join(''); }
  function av(n, ph, cls) { return '<span class="cav' + (cls ? ' ' + cls : '') + '"' + (ph ? ' style="background-image:url(' + pic(ph) + ')"' : '') + ' aria-hidden="true">' + (ph ? '' : esc(ini(n))) + '</span>'; }
  function tb(t) { return t ? '<i class="tb t-' + esc(t) + '" title="' + esc(TN[t] || t) + ' member"></i>' : ''; }
  function codes() { try { return (JSON.parse(localStorage.getItem('ninemine') || '[]') || []).map(function (x) { return x.code; }); } catch (e) { return []; } }
  function refCode() { var m = /[?&]ref=([A-Z0-9]{5})/i.exec(location.search); if (m) try { localStorage.setItem('nineref', m[1].toUpperCase()); } catch (e) { /* */ } try { return localStorage.getItem('nineref') || ''; } catch (e) { return ''; } }
  function shrink(file, max, q) {
    return new Promise(function (ok, no) {
      var i = new Image(); i.onload = function () {
        var s = Math.min(i.width, i.height), c = D.createElement('canvas'), z = Math.min(max, s); c.width = c.height = z;
        c.getContext('2d').drawImage(i, (i.width - s) / 2, (i.height - s) / 2, s, s, 0, 0, z, z);
        var d = c.toDataURL('image/webp', q); if (d.indexOf('data:image/webp') !== 0) d = c.toDataURL('image/jpeg', q); ok(d);
      }; i.onerror = no; i.src = URL.createObjectURL(file);
    });
  }

  /* ---------- the club section ---------- */
  function band(r) { return BAND === 'all' || r.band === BAND; }
  /* the public milestone road follows the desk's live milestones (club/home rewards, kind 'milestone'); the HTML line is the fallback */
  function road() {
    var el = $('nineRoad'), ms = ((HOME && HOME.rewards) || []).filter(function (r) { return r.kind === 'milestone' && +r.val > 0; }).sort(function (a, b) { return a.val - b.val; });
    if (!el || !ms.length) return;
    el.innerHTML = '<b>The milestone road</b> <span>Every 10 games = 1 free game</span>' + ms.map(function (r) { return '<span>' + esc(String(+r.val)) + ' games = ' + esc(r.title) + '</span>'; }).join('');
  }
  function drawBoard() {
    var el = $('clTop'); if (!el || !HOME) return;
    var src = PER === 'month' && HOME.month ? HOME.month.board : HOME.board, rows = src.filter(band), me = ME && ME.id, h = '', top = rows.slice(0, 10), mine = -1;
    rows.forEach(function (r, i) { if (r.id === me) mine = i; });
    function row(r, i) { return '<li class="' + (r.id === me ? 'me' : '') + '"><span class="rk">' + (i + 1) + '</span>' + av(r.n, r.ph) + '<span class="nm">' + esc(r.n) + tb(r.tier) + champ(r.id) + (r.id === me ? '<small>you</small>' : '') + '</span><span class="lvn">' + r.lv.toFixed(1) + '</span><b>' + r.pts + '</b></li>'; }
    top.forEach(function (r, i) { h += row(r, i); });
    if (mine >= 10) h += '<li class="gap" aria-hidden="true">··</li>' + row(rows[mine], mine);
    el.innerHTML = h; el.hidden = !h;
    var s = $('clSeason'); if (s) s.textContent = PER === 'month' && HOME.month ? HOME.month.name + ' · Player of the month race' : HOME.season.name + ' · since ' + dl(HOME.season.start).replace(/^\w+ /, '');
  }
  function champ(id) { return HOME && HOME.potm && HOME.potm.id === id ? '<i class="chm" title="Player of the month">Champion</i>' : ''; }
  function chBlock(c) {
    if (!c) return '';
    return '<div class="cbk chl"><h3>Challenge of the month <small>' + esc(c.month) + '</small></h3><p class="chT">' + esc(c.title) + '</p><p class="cq">' + esc(c.note || '') + '</p>' +
      (c.board.length ? '<ol class="mini">' + c.board.map(function (r, i) { return '<li' + (ME && r.id === ME.id ? ' class="me"' : '') + '><span class="rk">' + (i + 1) + '</span>' + av(r.n, r.ph) + '<span class="nm">' + esc(r.n) + '</span><b>' + r.score + '</b><small>' + esc(c.unit || '') + '</small></li>'; }).join('') + '</ol>' : '') + '<p class="cq">Winner announced ' + (function () { var d = new Date(), e = new Date(d.getFullYear(), d.getMonth() + 1, 0); return e.getDate() + ' ' + MONTHS3[e.getMonth()]; })() + '.</p></div>';
  }
  function smBlock(sm) {
    if (!sm || !sm.nominees.length) return '';
    var mine = ME && ME.smash ? ME.smash.mine : null;
    return '<div class="cbk"><h3>Smash of the month <small>' + esc(sm.month) + ' · your vote</small></h3>' + (sm.note ? '<p class="cq">' + esc(sm.note) + '</p>' : '') + '<ul class="vt">' + sm.nominees.map(function (n) {
      return '<li>' + av(n.n, n.ph) + '<span class="nm">' + esc(n.n) + '</span><small>' + n.votes + (n.votes === 1 ? ' vote' : ' votes') + '</small><button type="button" class="pin' + (mine === n.id ? ' on' : '') + '" data-vote="' + esc(n.id) + '">' + (mine === n.id ? 'Your vote' : 'Vote') + '</button></li>';
    }).join('') + '</ul></div>';
  }
  function drawSide() {
    var el = $('clSide'); if (!el || !HOME) return;
    var h = '', H = HOME;
    if (H.champions.length) {
      h += '<div class="cbk"><h3>Champions</h3><div class="champs" role="list">' + H.champions.map(function (w) {
        return '<figure class="chp" role="listitem">' + (w.photo ? '<img src="' + pic(w.photo) + '" alt="' + esc(w.title + ': ' + w.names.join(', ')) + '" loading="lazy" width="320" height="320">' : '<span class="cup" aria-hidden="true">' + CUP + '</span>') + '<figcaption><b>' + esc(w.title) + '</b>' + esc(w.names.join(' & ')) + '<small>' + esc(dl(w.date)) + '</small></figcaption></figure>';
      }).join('') + '</div></div>';
    }
    if (H.potm) h += '<div class="cbk potm"><h3>Player of the month <small>' + esc(H.potm.month || '') + '</small></h3><div class="pm">' + av(H.potm.n, H.potm.ph, 'big') + '<div><b>' + esc(H.potm.n) + tb(H.potm.tier) + '</b><span>' + esc(H.potm.note || 'Level ' + H.potm.lv.toFixed(1)) + '</span></div></div></div>';
    var chq = $('clChal'), chh = chBlock((ME && ME.challenge) || H.challenge); if (chq) chq.innerHTML = chh; else h += chh;
    h += smBlock((ME && ME.smash) || H.smash);
    var ph = '';
    var mp = (ME && ME.posts) || H.posts;
    ph += '<div class="cbk"><h3>Looking for a partner <button type="button" class="cadd" data-nine="post">+ Post</button></h3>';
    ph += mp.length ? '<ul class="lfp">' + mp.slice(0, 5).map(function (p) {
      var full = p.n >= p.need, act = p.mine ? '<span class="pmine">' + (p.names.length ? esc(p.names.join(', ')) + ' in' : 'Your post') + '</span>' : p.in ? '<button type="button" class="pin on" data-out="' + p.id + '">You’re in</button>' : full ? '<span class="pmine">Full</span>' : '<button type="button" class="pin" data-in="' + p.id + '">I’m in</button>';
      return '<li><div><b>' + esc(p.by) + '</b>' + esc(dl(p.date)) + ' ' + esc(p.time) + '<small>' + esc(LV[p.level] || 'Any level') + ' · needs ' + p.need + (p.n ? '' + p.n + ' in' : '') + (p.note ? '' + esc(p.note) : '') + '</small></div>' + act + '</li>';
    }).join('') + '</ul>' : '<p class="cq">Nobody posted yet. Post a day and a time - players at your level tap «I’m in».</p>';
    ph += '</div>';
    var pq = $('clPartner'); if (pq) pq.innerHTML = ph; else h += ph;
    var evs = (W.NINEEvents && W.NINEEvents.list() || []).filter(function (e) { return e.who && e.who.length; }).slice(0, 3);
    if (evs.length) h += '<div class="cbk"><h3>Who’s going</h3><ul class="wg">' + evs.map(function (e) {
      return '<li><b>' + esc(String(e.title).split('')[0]) + '</b> <small>' + esc(dl(e.date)) + ' ' + esc(e.start) + '</small><span>' + e.who.slice(0, 8).map(function (w) { return esc(w.n) + tb(w.t) + (H.potm && H.potm.n === w.n ? ' <i class="chm">Champion</i>' : ''); }).join(', ') + (e.who.length > 8 ? ' +' + (e.who.length - 8) : '') + '</span></li>';
    }).join('') + '</ul></div>';
    if (H.results.length) h += '<div class="cbk"><h3>Recent results</h3><ul class="rs">' + H.results.slice(0, 4).map(function (r) {
      return '<li><small>' + esc(dl(r.date)) + '' + esc(r.title) + '</small>' + (r.kind === 'match' ? '<b>' + esc(r.a.join(' & ')) + '</b> beat ' + esc(r.b.join(' & ')) + (r.score ? ' <span class="sc">' + esc(r.score) + '</span>' : '') : r.top.map(function (n, i) { return '<span class="pd p' + (i + 1) + '">' + (i + 1) + '</span>' + esc(n); }).join(' ')) + '</li>';
    }).join('') + '</ul></div>';
    if (H.fame.length) h += '<div class="cbk"><h3>Wall of fame</h3><p class="fame">' + H.fame.map(function (f) { return '<span>' + tb('platinum') + esc(f.n) + '<small>' + (f.y ? f.y + ' yrs' : '') + '</small></span>'; }).join('') + '</p></div>';
    el.innerHTML = h;
  }
  var CUP = '<svg viewBox="0 0 48 48" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M15 8h18v9a9 9 0 0 1-18 0z"/><path d="M15 11H9a6 6 0 0 0 7 7M33 11h6a6 6 0 0 1-7 7M24 26v7M17 40h14M19 33h10l1 7H18z"/></svg>';
  function home() {
    return fetch(API + '/club/home', timeout(12000)).then(function (r) { return r.json(); }).then(function (j) {
      if (!j || !j.ok) { off(); return; } D.documentElement.classList.remove('noclub'); HOME = j; PW = j.auth === 'pw'; road(); drawBoard(); drawSide(); heroBadge(); winCard();
    }).catch(function () { var el = $('clTop'); if (el && !HOME) el.innerHTML = '<li class="empty">The ranking shows on the live site.</li>'; });
  }
  function off() {                                                            // the club API is not there yet: the club stays out of sight, never broken
    if (!HOME && !tok()) D.documentElement.classList.add('noclub');
  }

  /* ---------- Player of the month on the front: a badge in the hero card + the pop-up once per visitor per month ---------- */
  function heroBadge() {
    var p = HOME && HOME.potm, hi = D.querySelector('.hero-in'); if (!hi) return;
    var b = $('potmB'); if (!p) { if (b) b.remove(); return; }
    if (!b) { b = D.createElement('a'); b.id = 'potmB'; b.className = 'potmb fade d3'; b.href = '#club'; b.setAttribute('data-quiet', ''); hi.appendChild(b); }
    b.innerHTML = av(p.n, p.ph) + '<span><small>Player of the month' + esc(p.month) + '</small>' + esc(p.n) + ' <i class="chm">Champion</i></span>';
  }
  /* ---------- the winner card: once per visitor per win ---------- */
  function winCard() {
    var seen = []; try { seen = JSON.parse(localStorage.getItem(SEEN) || '[]') || []; } catch (e) { /* */ }
    var w = HOME && HOME.pop; if (w && seen.indexOf(w.id) >= 0) w = null;
    var pm = HOME && HOME.potm; if (!w && pm && seen.indexOf(pm.key) < 0) w = { id: pm.key, title: 'Player of the month' + pm.month, names: [pm.n], photo: pm.ph, eye: 'Champion' };
    if (!w || $('ninewin')) return;
    setTimeout(function () {
      if ($('ninewin') || D.documentElement.classList.contains('evopen') || D.documentElement.classList.contains('nineopen')) return;
      try { seen.push(w.id); localStorage.setItem(SEEN, JSON.stringify(seen.slice(-30))); } catch (e) { /* */ }
      var c = D.createElement('aside'); c.id = 'ninewin'; c.className = 'ninewin'; c.setAttribute('aria-label', w.title); c.setAttribute('role', 'status');
      var bits = ''; for (var i = 0; i < 14; i++) bits += '<i style="--x:' + (Math.round(Math.random() * 100)) + '%;--d:' + (Math.random() * .5).toFixed(2) + 's;--r:' + Math.round(Math.random() * 360) + 'deg" class="c' + (i % 3) + '"></i>';
      c.innerHTML = '<div class="cf" aria-hidden="true">' + bits + '</div>' + (w.photo ? '<img src="' + pic(w.photo) + '" alt="" width="84" height="84">' : '<span class="cup" aria-hidden="true">' + CUP + '</span>') +
        '<div><p class="eye"><i></i>' + esc(w.eye || 'Champions') + '</p><b>' + esc(w.title) + '</b><span>' + esc(w.names.join(' & ')) + '</span><a href="#club" data-quiet>See the ranking</a></div><button type="button" class="x" aria-label="Close" data-quiet>×</button>';
      D.body.appendChild(c);
      requestAnimationFrame(function () { c.classList.add('on'); });
      snd('win');
      function bye() { c.classList.remove('on'); setTimeout(function () { if (c.parentNode) c.parentNode.removeChild(c); }, 400); }
      c.querySelector('.x').addEventListener('click', bye); c.querySelector('a').addEventListener('click', bye);
      setTimeout(bye, 14000);
    }, 3200);
  }

  /* ---------- My NINE (the panel) ---------- */
  function open(view) {
    var wr = $('nineWrap'); if (!wr) return;
    if (view) VIEW = view;
    if (D.documentElement.classList.contains('open') && $('shX')) $('shX').click();   // from My bookings: the sheet steps aside
    var wc = $('ninewin'); if (wc) wc.parentNode.removeChild(wc);
    if (tok() && VIEW !== 'post') VIEW = 'me';
    if (VIEW === 'post' && !tok()) { VIEW = 'join'; NOTE = 'Join the club (or sign in) to post and to play with others.'; }
    draw(); wr.hidden = false; D.documentElement.classList.add('nineopen');
    requestAnimationFrame(function () { wr.classList.add('on'); });
    snd('ding'); var f = $('nineBody').querySelector('input,button'); setTimeout(function () { try { $('nineP').focus({ preventScroll: true }); } catch (e) { /* */ } }, 60);
    if (tok()) refresh();
    else if (!HOME) home().then(function () { var q = $('ninePin'); if (PW && !tok() && !wr.hidden && q && !q.value && q.maxLength === 4) draw(); });
  }
  function close() { var wr = $('nineWrap'); wr.classList.remove('on'); D.documentElement.classList.remove('nineopen'); setTimeout(function () { wr.hidden = true; }, 220); NOTE = ''; }
  var NOTE = '';
  function head() {
    var h = $('nineHead');
    if (ME) {
      h.innerHTML = '<button type="button" class="phb" id="ninePh" aria-label="Change your photo" data-quiet>' + av(ME.name, ME.photo, 'big') + '<span class="cam" aria-hidden="true">+</span></button>' +
        '<p class="eye">My club</p><h3 id="nineT">' + esc(ME.name) + '</h3><p class="mt"><span class="tier t-' + ME.tier + '">' + tb(ME.tier) + TN[ME.tier] + '</span> At Nine since ' + (mon(ME.member_since) || yr(ME.member_since)) + (ME.years ? '' + ME.years + (ME.years === 1 ? ' year' : ' years') : '') + '</p>' + (mpLine(ME.hist) ? '<p class="mt">' + esc(mpLine(ME.hist)) + '</p>' : '');
    } else h.innerHTML = '<p class="eye">The Nine Club</p><h3 id="nineT">Play, climb, <em>get rewarded.</em></h3><p class="mt">Points for every court and every event. A badge for every year with us. Rewards at the café and on court.</p>';
  }
  function draw() {
    head(); var b = $('nineBody'), h = '';
    if (!tok()) {
      var join = VIEW !== 'in';
      h += '<div class="seg" role="tablist"><button type="button" role="tab" aria-selected="' + join + '" data-v="join">First time? Create account</button><button type="button" role="tab" aria-selected="' + !join + '" data-v="in">Log in</button></div>';
      if (NOTE) h += '<p class="cnote">' + esc(NOTE) + '</p>';
      var n = '', p = ''; try { n = localStorage.getItem('ninen') || ''; p = localStorage.getItem('ninep') || ''; } catch (e) { /* */ }
      if (join) h += '<form class="ebf" id="nineF" data-f="join" novalidate><p class="cnote wb" id="nineWb" aria-live="polite" hidden></p><input id="nineN" autocomplete="name" placeholder="Your name" maxlength="60" aria-label="Your name" value="' + esc(n) + '"><input id="nineP" type="tel" inputmode="tel" autocomplete="tel" placeholder="Your WhatsApp number" maxlength="24" aria-label="Your WhatsApp number" value="' + esc(p) + '">' +
        '<p class="lab">Your level</p><div class="lvls" role="radiogroup" aria-label="Your level"><button type="button" role="radio" aria-checked="false" data-l="beginner">Beginner</button><button type="button" role="radio" aria-checked="false" data-l="intermediate">Intermediate</button><button type="button" role="radio" aria-checked="false" data-l="advanced">Advanced</button></div>' +
        (PW ? '<input id="ninePin" type="password" maxlength="128" autocomplete="new-password" placeholder="Pick a password (6 or more characters)" aria-label="Pick a password, 6 or more characters">'
          : '<input id="ninePin" type="password" inputmode="numeric" pattern="[0-9]*" maxlength="4" autocomplete="new-password" placeholder="Pick a 4-digit PIN" aria-label="Pick a 4-digit PIN">') +
        '<details class="more"><summary>Photo and invite code (optional)</summary><label class="file">Your photo<input id="nineFi" type="file" accept="image/*"></label><input id="nineR" placeholder="A friend’s invite code" maxlength="5" aria-label="A friend’s invite code" value="' + esc(refCode()) + '"></details>' +
        '<button class="btn btn-g" id="nineB2" type="submit">Create my account</button><p class="err" id="nineE" aria-live="polite"></p><p class="fine">Played here before? Join with the same number: your bookings and years come with you.</p></form>';
      else h += '<form class="ebf" id="nineF" data-f="in" novalidate><input id="nineP" type="tel" inputmode="tel" autocomplete="tel" placeholder="Your WhatsApp number" maxlength="24" aria-label="Your WhatsApp number" value="' + esc(p) + '">' + (PW ? '<input id="ninePin" type="password" maxlength="128" autocomplete="current-password" placeholder="Your password (or your old 4-digit PIN)" aria-label="Your password, or your old 4-digit PIN">'
        : '<input id="ninePin" type="password" inputmode="numeric" pattern="[0-9]*" maxlength="4" autocomplete="current-password" placeholder="Your 4-digit PIN" aria-label="Your 4-digit PIN">') + '<button class="btn btn-g" id="nineB2" type="submit">Sign in</button><p class="err" id="nineE" aria-live="polite"></p><p class="fine">Forgot your ' + (PW ? 'password' : 'PIN') + '? Ask at the desk: .</p></form>';
      b.innerHTML = h; KN = ''; if (join) knownCheck(); return;
    }
    if (!ME) { b.innerHTML = '<p class="cq">Loading your club card…</p>'; return; }
    var M = ME;
    h += '<div class="stats"><div><small>Level</small><b>' + M.level.toFixed(1) + '</b><span>' + esc(LV[M.band]) + '</span></div><div><small>Points</small><b>' + M.pts + '</b><span>' + (M.rank ? '#' + M.rank + ' of ' + M.players : esc(M.season.name)) + '</span></div><div><small>Visits</small><b>' + M.visits + '</b><span>with Nine</span></div></div>';
    if (M.next) { var a = Date.parse(M.member_since), z = Date.parse(M.next.at), pc = Math.max(4, Math.min(100, Math.round((Date.now() - a) / (z - a) * 100))); h += '<div class="nt"><span>' + TN[M.next.tier] + ' on ' + esc(dl(M.next.at).replace(/^\w+ /, '')) + ' ' + M.next.at.slice(0, 4) + (M.next.tier === 'platinum' ? ' · or at 100 visits' : '') + '</span><i><u style="width:' + pc + '%"></u></i></div>'; }
    else h += '<div class="nt"><span>Platinum - the top of the club. Thank you.</span></div>';
    if (M.mp && M.mp.status === 'asked') h += '<div class="cbox">MatchPoint: <b>' + esc(M.mp.name) + '</b>' + M.mp.points + ' pts - the desk checks it, then the points come over.</div>';
    else if (M.mp && M.mp.status === 'done') h += '<div class="cbox ok">MatchPoint points added: ' + M.mp.points + '.</div>';
    else if (M.mpCands && M.mpCands.length) h += '<div class="cbox"><b>Is this you on MatchPoint?</b> Your ranking comes with you.' + M.mpCands.map(function (c) { return '<div class="mpc"><span>' + esc(c.name) + '' + c.points + ' pts</span><button type="button" class="btn btn-w" data-mp="' + esc(c.id) + '">That’s me</button></div>'; }).join('') + '</div>';
    var C = M.card, stp = '';
    for (var k = 0; k < C.of; k++) stp += '<i class="' + (k < C.stamps ? 'on' : k < C.stamps + C.pending ? 'pe' : '') + '">' + (k === C.of - 1 ? 'FREE' : k + 1) + '</i>';
    h += '<div class="gcard"><div class="gch"><b>The Nine card</b><span>Every 10 games you book = 1 free game, forever</span></div><div class="stamps" aria-label="' + C.stamps + ' of 10 stamps">' + stp + '</div><p class="gnl">' + esc(C.line) + '</p><p class="fine">A stamp for every game you play - booked or joined with the link. Your free share = a quarter of the court price. Booked ones show light until played. ' + (C.cards ? 'Cards filled: ' + C.cards + '. ' : '') + 'Played games: ' + C.played + '.</p></div>';
    var free = M.vouchers.filter(function (v) { return !v.used; });
    if (free.length) h += '<div class="cbox ok"><b>Your rewards - show the code at the desk</b>' + free.map(function (v) { return '<div class="vch"><span>' + esc(v.title) + '</span><b class="code">' + esc(v.code) + '</b></div>'; }).join('') + '</div>';
    var road = M.rewards.filter(function (r) { return r.kind === 'milestone'; });
    if (road.length) h += '<h4>The milestone road</h4><ol class="road">' + road.map(function (r) { return '<li class="' + (r.done ? 'done' : '') + '"><span class="ms">' + r.need + '</span><div><b>' + esc(r.title) + '</b><small>' + (r.done ? 'Reached - your code is above' : r.have + ' of ' + r.need + ' games played') + '</small><i><u style="width:' + Math.round(r.have / r.need * 100) + '%"></u></i></div></li>'; }).join('') + '</ol>';

    var up = M.items.filter(function (x) { return x.date >= today() && x.status !== 'cancelled'; });
    /* Cancel from any phone (2026-12-06): the server checks the token owns it; 6-hour rule, club time (GMT) */
    h += '<h4>Coming up</h4>' + (up.length ? '<ul class="up">' + up.slice(0, 6).map(function (x) { var cl = Date.parse(x.date + 'T' + x.start + ':00Z') - 6 * 36e5, ok = Date.now() < cl; return '<li class="upl"><div><b>' + esc(x.title) + '</b><small>' + esc(dl(x.date)) + '' + esc(x.start) + (x.status === 'wait' ? ' · waiting list' : '') + ' · code ' + esc(x.code) + '</small>' + '<small>' + (ok ? 'Cancel closes 6 h before' : 'Cancel closed 6 h before - call the desk') + '</small>' + '</div>' + (ok ? '<button type="button" class="upx" data-upx="' + esc(x.code) + '">Cancel</button>' : '') + '</li>'; }).join('') + '</ul>' : '<p class="cq">Nothing booked. <a href="#courts" data-close>Book a court</a> (+3) or <a href="#events" data-close>take an event place</a> (+10).</p>');
    h += '<h4 id="ninePostH">Find a partner</h4>' + postForm();
    var mine = M.posts.filter(function (p) { return p.mine || p.in; });
    if (mine.length) h += '<ul class="lfp">' + mine.map(function (p) { return '<li><div><b>' + (p.mine ? 'Your post' : esc(p.by)) + '</b>' + esc(dl(p.date)) + ' ' + esc(p.time) + '<small>' + (p.names.length ? esc(p.names.join(', ')) + (p.mine ? ' in - see you on court' : '') : 'Nobody in yet') + '</small></div>' + (p.mine ? '<button type="button" class="pin" data-close-post="' + p.id + '">Close</button>' : '<button type="button" class="pin on" data-out="' + p.id + '">Leave</button>') + '</li>'; }).join('') + '</ul>';
    var link = location.origin + location.pathname + '?ref=' + M.invite;
    h += '<div class="cbox inv"><b>Bring a friend: +15 points</b> when they join with your code <b class="code">' + esc(M.invite) + '</b> and play.<a class="btn btn-w" target="_blank" rel="noopener" href="#contact' + encodeURIComponent('Join me at NINE PADEL CLUB - padel : ' + link) + '">Send on WhatsApp</a></div>';
    h += '<details class="more"><summary>How my points add up</summary><ul class="why">' + M.why.map(function (w) { return '<li><span>' + esc(w.k) + (w.n != null ? '' + w.n : '') + '</span><b>' + w.p + '</b></li>'; }).join('') + '</ul><p class="fine">Court booked +3 · event place +10 · match won +5 · Americano podium +30 / +20 / +10 · friend +15. The level (1.0 to 7.0) moves with the results the desk enters.</p></details>';
    h += '<input id="nineFi" type="file" accept="image/*" hidden><button type="button" class="out" id="nineOut">Sign out</button><p class="err" id="nineE" aria-live="polite"></p>'
      + '<button type="button" class="del" id="nineDel">Delete my account</button>'
      + '<div class="delbox" id="nineDelBox" hidden><p><b>Delete your Nine account?</b> This removes your login, your name, phone number, email, photo, points, level, vouchers and rewards for good. It cannot be undone. Past bookings stay in the club books without your name.</p>'
      + '<button type="button" class="delyes" id="nineDelYes">Yes, delete my account</button><button type="button" class="out" id="nineDelNo">Keep my account</button></div>';
    b.innerHTML = h;
  }
  function postForm() {
    var o = '', t = today();
    for (var i = 0; i < 14; i++) { var d = addDays(t, i); o += '<option value="' + d + '">' + dl(d) + '</option>'; }
    var tm = ['07:00', '08:00', '09:00', '10:00', '11:00', '12:00', '13:00', '14:00', '15:00', '16:00', '17:00', '18:30', '20:00', '21:30', '23:00'].map(function (x) { return '<option' + (x === '18:30' ? ' selected' : '') + '>' + x + '</option>'; }).join('');
    return '<form class="pf" id="ninePost" novalidate><select name="date" aria-label="Day">' + o + '</select><select name="time" aria-label="Time">' + tm + '</select><select name="level" aria-label="Level"><option value="' + (ME ? ME.band : 'any') + '">' + (ME ? LV[ME.band] : 'Any level') + '</option><option value="any">Any level</option></select><select name="need" aria-label="Players needed"><option value="1">Need 1</option><option value="2">Need 2</option><option value="3">Need 3</option></select><input name="note" maxlength="120" placeholder="A word (optional): court 4, friendly…" aria-label="Note"><button class="btn btn-g" type="submit">Post it</button></form>';
  }
  function setMe(m) { ME = m; if (m) { var s = store() || {}; s.id = m.id; s.name = m.name; setStore(s); try { localStorage.setItem('ninen', m.name); } catch (e) { /* */ } } hdr(); drawBoard(); drawSide(); }
  function refresh() {
    if (!tok()) return Promise.resolve();
    return post('/club/me', { t: tok() }).then(function (j) {
      if (j.out) { setStore(null); ME = null; hdr(); if (!$('nineWrap').hidden) draw(); return; }
      if (j.ok) { setMe(j.me); if (!$('nineWrap').hidden) draw(); var ok = $('shOk'); if (ok && !ok.hidden && j.me.card) { var n = ok.querySelector('.nudge'); if (!n) { n = D.createElement('span'); n.className = 'nudge'; ok.appendChild(n); } n.textContent = 'Nine card: ' + j.me.card.line + '.'; } }
      return home();
    }).catch(function () { /* offline */ });
  }
  function hdr() {
    var b = $('nineBtn'); if (!b) return;
    var s = store(); b.classList.toggle('in', !!(s && s.t));
    b.innerHTML = s && s.t && ((ME && ME.name) || s.name) ? av((ME && ME.name) || s.name, ME && ME.photo, 'sm') + '<span>My club</span>' : '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" aria-hidden="true"><circle cx="12" cy="8.5" r="3.6"/><path d="M5 19.5c1-3.4 3.7-5.2 7-5.2s6 1.8 7 5.2"/></svg><span>My club</span>';
    var g = D.querySelectorAll('[data-nine="join"]'); [].forEach.call(g, function (x) { x.textContent = s && s.t ? 'My club' : 'Log in'; });
  }
  function err(t) { var e = $('nineE'); if (e) e.textContent = t || ''; }
  var LEVEL = '';
  function submit(e) {
    var f = e.target; if (!f || f.tagName !== 'FORM') return; e.preventDefault();
    if (f.id === 'ninePost') return postIt(f);
    var join = f.getAttribute('data-f') === 'join', ph = $('nineP').value.trim(), pin = $('ninePin').value.trim(), btn = $('nineB2');
    if (join && $('nineN').value.trim().length < 2) { err('Write your name.'); $('nineN').focus(); return; }
    if (ph.replace(/\D/g, '').length < 7) { err('Write your WhatsApp number.'); $('nineP').focus(); return; }
    if (join && !LEVEL) { err('Tap your level.'); return; }
    if (PW ? (join ? pin.length < 6 : !pin) : !/^\d{4}$/.test(pin)) { err(PW ? (join ? 'Pick a password of 6 characters or more.' : 'Write your password.') : join ? 'Pick a 4-digit PIN.' : 'Your PIN has 4 digits.'); $('ninePin').focus(); return; }
    err(''); btn.disabled = true; btn.textContent = 'One moment…';
    var fi = $('nineFi') && $('nineFi').files && $('nineFi').files[0];
    (join && fi ? shrink(fi, 256, 0.8) : Promise.resolve(null)).then(function (photo) {
      var body = join ? { name: $('nineN').value.trim(), phone: ph, level: LEVEL, photo: photo, ref: ($('nineR').value || '').trim(), codes: codes() } : { phone: ph, codes: codes() };
      body[PW ? 'password' : 'pin'] = PW ? $('ninePin').value : pin;
      return post(join ? '/club/signup' : '/club/signin', body);
    }).then(function (j) {
      btn.disabled = false; btn.textContent = join ? 'Create my account' : 'Log in';
      if (!j.ok) { err(j.error || 'Could not do that - try again.'); if (j.exists) { VIEW = 'in'; NOTE = j.error; draw(); } else if (j.none) { VIEW = 'join'; NOTE = j.error; draw(); } return; }
      try { localStorage.setItem('ninep', ph); } catch (x) { /* */ }
      setStore({ t: j.t }); NOTE = ''; VIEW = 'me'; setMe(j.me); draw(); snd('booked'); home();
      if (j.welcomeBack) err('Welcome back - your years with Nine are on your card.');
    }).catch(function () { btn.disabled = false; btn.textContent = join ? 'Create my account' : 'Log in'; err('No connection - try again in a moment.'); });
  }
  /* MatchPoint history (import 2026-12-07): «214 games at NINE since 2025 · Intermediate» - shown only, the card stamps count new-system games */
  function mpLine(m) {
    if (!m) return '';
    var b = [];
    if (m.mpGames) b.push(m.mpGames + (m.mpGames === 1 ? ' game' : ' games') + ' at Nine' + (m.mpFirstYear ? ' since ' + m.mpFirstYear : ''));
    if (m.mpLevel) b.push(m.mpLevel);
    return b.join('');
  }
  /* «WELCOME BACK»: the number is known (an old customer, MatchPoint, past bookings) - say so and fill in what NINE knows */
  function knownCheck() {
    clearTimeout(KT); var p = $('nineP'), w = $('nineWb'); if (!PW || !p || !w) return;
    var d = p.value.replace(/\D/g, '').slice(-7); if (d.length < 7) { w.hidden = true; KN = ''; return; }
    if (d === KN) return;
    KT = setTimeout(function () {
      KN = d;
      post('/club/known', { phone: p.value }).then(function (j) {
        var w2 = $('nineWb'), p2 = $('nineP'); if (!w2 || !p2 || p2.value.replace(/\D/g, '').slice(-7) !== d) return;
        if (!j || !j.known) { w2.hidden = true; return; }
        if (j.account) { w2.innerHTML = 'This number already has a club account. <button type="button" class="lnk" data-v="in">Log in</button>'; w2.hidden = false; return; }
        var y = new Date().getUTCFullYear(), bits = [];
        if (j.sinceDate && j.sinceDate < new Date().toISOString().slice(0, 10)) bits.push('At Nine since ' + mon(j.sinceDate)); else if (!j.sinceDate && j.since && j.since < y) bits.push('At Nine since ' + j.since);
        var mpl = mpLine(j);
        if (j.band && !j.mpLevel) bits.push(LV[j.band]);
        if (j.points) bits.push(j.points + ' ranking points');
        if (j.visits) bits.push(j.visits + (j.visits === 1 ? ' booking' : ' bookings'));
        w2.innerHTML = '<b>Welcome back' + (j.name ? ', ' + esc(j.name.split(' ')[0]) : '') + (mpl ? ' - ' + esc(mpl) : ' - you’re not new here') + '.</b>' + (bits.length ? '<small>' + esc(bits.join('')) + '. Join and it all comes with you.</small>' : '<small>Join and your history comes with you.</small>');
        w2.hidden = false;
        var n = $('nineN'); if (n && !n.value.trim() && j.name) n.value = j.name;
        if (j.band && !LEVEL) { var lb = $('nineBody').querySelector('[data-l="' + j.band + '"]'); if (lb) { LEVEL = j.band; [].forEach.call(lb.parentNode.children, function (c) { c.setAttribute('aria-checked', String(c === lb)); }); } }
      }).catch(function () { KN = ''; });
    }, 450);
  }
  function postIt(f) {
    var o = { t: tok() }; new FormData(f).forEach(function (v, k) { o[k] = v; });
    var b = f.querySelector('button'); b.disabled = true;
    post('/club/post', o).then(function (j) { b.disabled = false; if (!j.ok) { err(j.error); return; } setMe(j.me); draw(); snd('booked'); home(); }).catch(function () { b.disabled = false; err('No connection - try again.'); });
  }
  function act(path, body) {
    return post(path, Object.assign({ t: tok() }, body)).then(function (j) {
      if (j.out) { setStore(null); ME = null; open('in'); return; }
      if (!j.ok) { err(j.error); if (!$('nineWrap').hidden) return; NOTE = j.error; open(); return; }
      setMe(j.me); if (!$('nineWrap').hidden) draw(); home();
    });
  }
  function click(e) {
    var t = e.target, x;
    if ((x = t.closest('[data-nine]'))) { e.preventDefault(); var v = x.getAttribute('data-nine'); open(v === 'post' ? 'post' : tok() ? null : 'in'); if (v === 'post' && tok()) setTimeout(function () { var h = $('ninePostH'); if (h) h.scrollIntoView({ block: 'start', behavior: 'smooth' }); }, 120); return; }
    if ((x = t.closest('[data-in]'))) { if (!tok()) { NOTE = 'Join the club (or sign in) to play with others.'; open('join'); return; } act('/club/post/in', { id: x.getAttribute('data-in') }).then(function () { snd('booked'); }); return; }
    if ((x = t.closest('[data-out]'))) { act('/club/post/out', { id: x.getAttribute('data-out') }); return; }
    if ((x = t.closest('[data-close-post]'))) { act('/club/post/close', { id: x.getAttribute('data-close-post') }); return; }
    if ((x = t.closest('[data-vote]'))) { if (!tok()) { NOTE = 'Join the club (or sign in) to vote.'; open('join'); return; } act('/club/vote', { id: x.getAttribute('data-vote') }).then(function () { snd('tick'); }); return; }
    if ((x = t.closest('[data-per]'))) { PER = x.getAttribute('data-per'); [].forEach.call(x.parentNode.children, function (c) { c.setAttribute('aria-pressed', String(c === x)); }); snd('tick'); drawBoard(); return; }
    if ((x = t.closest('[data-band]'))) { BAND = x.getAttribute('data-band'); [].forEach.call(x.parentNode.children, function (c) { c.setAttribute('aria-pressed', String(c === x)); }); snd('tick'); drawBoard(); return; }
  }
  function panelClick(e) {
    var t = e.target, x;
    if (t === $('nineWrap') || t.closest('#nineX')) { close(); return; }
    if ((x = t.closest('[data-upx]'))) {
      if (x.getAttribute('data-sure') !== '1') { x.setAttribute('data-sure', '1'); x.textContent = 'Yes, cancel'; return; }
      x.disabled = true; x.textContent = 'Cancelling…';
      post('/cancel', { code: x.getAttribute('data-upx'), t: tok() }).then(function (j) {
        if (!j.ok) { x.disabled = false; x.removeAttribute('data-sure'); x.textContent = 'Cancel'; err(j.error || 'Could not cancel - call the desk.'); return; }
        snd('tick'); if (W.NINERefresh) W.NINERefresh(); return refresh();
      }).catch(function () { x.disabled = false; x.removeAttribute('data-sure'); x.textContent = 'Cancel'; err('No connection - try again.'); });
      return;
    }
    if ((x = t.closest('[data-v]'))) { VIEW = x.getAttribute('data-v'); NOTE = ''; LEVEL = ''; draw(); snd('tick'); return; }
    if ((x = t.closest('[data-l]'))) { LEVEL = x.getAttribute('data-l'); [].forEach.call(x.parentNode.children, function (c) { c.setAttribute('aria-checked', String(c === x)); }); err(''); snd('tick'); return; }
    if ((x = t.closest('[data-mp]'))) { x.disabled = true; act('/club/mp/claim', { id: x.getAttribute('data-mp') }); return; }
    if (t.closest('[data-close]')) { close(); return; }
    if (t.closest('#nineDel')) { var bx = $('nineDelBox'); if (bx) { bx.hidden = false; bx.scrollIntoView({ block: 'nearest' }); } return; }
    if (t.closest('#nineDelNo')) { var bn = $('nineDelBox'); if (bn) bn.hidden = true; return; }
    if ((x = t.closest('#nineDelYes'))) {          // 2026-12-07 Apple 5.1.1(v): in-app account deletion
      x.disabled = true; x.textContent = 'Deleting...';
      post('/club/delete', { t: tok() }).then(function (j) {
        if (!j.ok) { x.disabled = false; x.textContent = 'Yes, delete my account'; err(j.error || 'Could not delete - call the desk.'); return; }
        setStore(null); ME = null; try { ['ninen', 'ninep', 'ninemine', 'nineref'].forEach(function (k) { localStorage.removeItem(k); }); } catch (e2) { /* */ }
        hdr(); VIEW = 'in'; draw(); drawBoard(); drawSide(); err('Your account is deleted.');
      }).catch(function () { x.disabled = false; x.textContent = 'Yes, delete my account'; err('No connection - try again.'); });
      return;
    }
    if (t.closest('#nineOut')) { setStore(null); ME = null; hdr(); VIEW = 'in'; draw(); drawBoard(); drawSide(); return; }
    if (t.closest('#ninePh')) { var fi = $('nineFi'); if (fi) fi.click(); return; }
  }
  function photoPick(e) {
    if (e.target.id !== 'nineFi' || !tok() || !e.target.files[0]) return;
    shrink(e.target.files[0], 256, 0.8).then(function (d) { return act('/club/me/save', { photo: d }); }).catch(function () { err('That picture did not load - try another one.'); });
  }
  function trap(e) {
    var wr = $('nineWrap'); if (!wr || wr.hidden) return;
    if (e.key === 'Escape') { close(); return; }
    if (e.key !== 'Tab') return;
    var f = [].filter.call(wr.querySelectorAll('button,input,select,a[href],summary'), function (n) { return n.offsetParent !== null && !n.disabled; });
    if (!f.length) return; var a = f[0], z = f[f.length - 1];
    if (e.shiftKey && D.activeElement === a) { e.preventDefault(); z.focus(); } else if (!e.shiftKey && D.activeElement === z) { e.preventDefault(); a.focus(); }
  }

  function wire() {
    W.NINEClub = { t: tok, refresh: refresh, open: open };
    if ($('nineWrap')) {
      $('nineWrap').addEventListener('click', panelClick); $('nineWrap').addEventListener('submit', submit);
      $('nineWrap').addEventListener('input', function (e) { if (e.target.id === 'nineP') knownCheck(); }); $('nineWrap').addEventListener('change', photoPick);
      D.addEventListener('keydown', trap, true);
    }
    D.addEventListener('click', click);
    hdr(); refCode();
    var go = function () { home(); if (tok()) refresh(); };
    if ('IntersectionObserver' in W && $('club')) {                         // the section loads when it comes near (the first frame stays light)
      var io = new IntersectionObserver(function (es) { if (es[0].isIntersecting) { io.disconnect(); go(); } }, { rootMargin: '900px 0px' }); io.observe($('club'));
      setTimeout(function () { if (!HOME) { io.disconnect(); go(); } }, 6000);   // the winner card and My NINE need it even without a scroll
    } else go();
    if (/[?&#]nine=me/.test(location.href)) setTimeout(function () { open(); }, 400);
    setInterval(function () { if (!D.hidden) home(); }, 180000);
  }
  if (D.readyState === 'loading') D.addEventListener('DOMContentLoaded', wire); else wire();
})(window);
