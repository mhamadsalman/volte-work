/* NINE demo A - the stage behind the page: photoreal renders of the glass court (a looping film for the opening, one picture
   per stop after it), the live light on the five courts, and the serve. No WebGL: nothing here is placed from the raw
   scroll number - an IntersectionObserver names the stop, CSS cross-fades the pictures. */
(function (W) {
  'use strict';
  var D = document, root = D.documentElement, M = Math;
  var API = W.NINEScene = { ready: false, failed: false, courts: [0, 0, 0, 0, 0] };
  var stage = D.getElementById('stage'), hv = D.getElementById('hv'), hvn = D.getElementById('hvn'), cv = D.getElementById('fx');
  if (!stage || !hv || !hvn || !cv) return;
  var cx = cv.getContext('2d'), lays = [].slice.call(stage.querySelectorAll('.lay'));
  var STILL = /still/.test(location.hash), VT = !!W.__vt;
  var COVK = 2, SERVEK = -1, port = true, Wd = 1, Hd = 1, dpr = 1, active = 0, inited = false, tGone = 0, tPause = 0;
  /* where the five courts sit in the picture "from the sky": the two ends of each court, 0..1 from the left / from the bottom */
  var PROJ = /*PROJ*/{"P":[[[0.8319,0.5863],[0.8554,0.3872]],[[0.4975,0.3631],[0.048,0.3757]],[[0.5214,0.5887],[0.1343,0.598]],[[0.5351,0.7182],[0.184,0.7258]],[[0.5464,0.8255],[0.2252,0.8319]]],"L":[[[0.3996,0.2617],[0.1369,0.2617]],[[0.1595,0.5215],[0.2142,0.7542]],[[0.4083,0.5215],[0.4231,0.7542]],[[0.5917,0.5215],[0.5769,0.7542]],[[0.7751,0.5215],[0.7308,0.7542]]]}/*PROJ*/;

  function isPort() { return W.innerWidth / M.max(1, W.innerHeight) < 1; }
  function night() { return root.classList.contains('night'); }
  function src(n, vid, nt) { return 'img/' + n + (port ? '-p' : '-l') + (nt ? '-n' : '') + (vid ? '.mp4' : '.webp'); }
  /* one stop = one camera, two pictures (day .d, night .n): the one the clock asks for is loaded, the other only when the look is switched */
  function load(i) {
    var lay = lays[i]; if (!lay || i === 0) return;
    var nt = night() || (lay.getAttribute('data-n') === 'cov' && !root.classList.contains('dry')) || i === lays.length - 1, el = lay.querySelector(nt ? '.n' : '.d'), s = src(lay.getAttribute('data-n'), 0, nt);   // his word: the rain stop is always night
    if (el.getAttribute('data-s') === s) return;
    el.setAttribute('data-s', s); el.classList.remove('ok');
    if (STILL) el.decoding = 'sync';
    el.onload = function () {                                          // show it only once it is decoded: no half-drawn picture in a cross-fade
      var ok = function () { if (el.getAttribute('data-s') === s) { el.classList.add('ok'); lay.classList.add('got'); if (i === 1) cleared(); } };
      if (!STILL && el.decode) el.decode().then(ok, ok); else ok();
    };
    el.src = s;
  }
  function cur() { return night() ? hvn : hv; }
  function playHero() {
    var want = active === 0 && !D.hidden && !root.classList.contains('open') && !STILL, v = cur(), o = v === hv ? hvn : hv;
    clearTimeout(tPause);
    if (want) { var p = v.play(); if (p && p.catch) p.catch(function () { /* blocked: the still stays */ }); }
    tPause = setTimeout(function () { try { if (!want) v.pause(); o.pause(); } catch (e) { /* */ } }, want ? 1400 : 800);
  }
  function setActive(n) {
    if (n === active && inited) return;
    var old = active; active = n; inited = true;
    lays.forEach(function (el, k) { el.classList.toggle('lit', k <= n); if (k === n || k === n - 1 || k === old) el.classList.remove('gone'); });
    clearTimeout(tGone);
    tGone = setTimeout(function () { lays.forEach(function (el, k) { el.classList.toggle('gone', k < n - 1 || k > n); }); }, 950);
    load(n); load(n + 1); load(n - 1);
    playHero(); kick();
    D.dispatchEvent(new CustomEvent('nine:stop', { detail: { n: n } }));
    root.classList.toggle('endnight', n === lays.length - 1);
  }

  /* ---------- the opening: the frosted first frame lets go when the film has its first picture ---------- */
  function cleared() {
    if (API.ready) return; API.ready = true;
    root.classList.add('gl-on'); D.dispatchEvent(new Event('nine:ready'));
    setTimeout(function () { D.dispatchEvent(new CustomEvent('nine:pop', { detail: { first: true } })); root.classList.add('is-clear'); }, STILL ? 0 : 380);
    var i = 1; (function next() { if (i < lays.length) { load(i++); setTimeout(next, 500); } })();      // the other pictures, one by one, after the hero
  }
  function gotFilm(v) { v.classList.add('ok'); lays[0].classList.add('got'); cleared(); }
  var stillEl = null;
  function still() {                                                   // autoplay blocked or slow: the film's first frame as a picture
    if (cur().classList.contains('ok') || stillEl) return;
    stillEl = new Image(); stillEl.className = 'ok'; stillEl.alt = '';
    stillEl.onload = function () { lays[0].classList.add('got'); cleared(); };
    lays[0].insertBefore(stillEl, hv); stillEl.src = src('hero', 0, night());
  }
  function film(v) {
    var s = src('hero', 1, v === hvn);
    v.muted = true; if (v.getAttribute('data-s') !== s) { v.setAttribute('data-s', s); v.classList.remove('ok'); v.src = s; }
    if (!v._w) { v._w = 1;
      v.addEventListener('playing', function () { gotFilm(v); if (stillEl && stillEl.parentNode) { var e = stillEl; setTimeout(function () { if (e.parentNode) e.parentNode.removeChild(e); }, 1300); } });
      v.addEventListener('loadeddata', function () { if (VT || STILL || v.readyState >= 2) gotFilm(v); }); }
    if (v.readyState >= 2) gotFilm(v);
  }
  function startFilm() {   // round 3: his «I don't want this in the intro» - no glass film; the intro is the aerial (stop 1)
    port = isPort(); load(1);
    setTimeout(function () { if (!API.ready) cleared(); }, 4000);
    D.addEventListener('pointerdown', function () { if (active === 0 && cur().paused) playHero(); }, { passive: true });
  }
  /* the look is switched (by the clock or the sun / moon button): the same cameras, the other light */
  API.setMode = function () {
    load(active); load(active + 1); load(active - 1); kick();
    var i = 1; (function next() { if (i < lays.length) { load(i++); setTimeout(next, 350); } })();
  };

  /* ---------- the light: rallies on the taken courts (stop 1), the serve anywhere ---------- */
  var spr = D.createElement('canvas'); spr.width = spr.height = 64;
  (function () { var c = spr.getContext('2d'), g = c.createRadialGradient(32, 32, 0, 32, 32, 32); g.addColorStop(0, 'rgba(255,255,236,1)'); g.addColorStop(0.16, 'rgba(238,255,140,.95)'); g.addColorStop(0.45, 'rgba(221,242,74,.28)'); g.addColorStop(1, 'rgba(221,242,74,0)'); c.fillStyle = g; c.fillRect(0, 0, 64, 64); })();
  var flights = [], rings = [], pops = 0, rallyA = 0, lastT = 0, running = false, clock = 0, prevPh = [0, 0, 0, 0, 0], todS = 0, todT = 0;
  function size() {
    var p = isPort(), r = stage.getBoundingClientRect();
    Wd = M.max(1, r.width); Hd = M.max(1, r.height); dpr = M.min(2, W.devicePixelRatio || 1);
    cv.width = M.round(Wd * dpr); cv.height = M.round(Hd * dpr);
    if (p !== port) { port = p; [hv, hvn].forEach(function (v) { if (v.getAttribute('data-s')) film(v); }); lays.forEach(function (el, k) { if (k) { [].forEach.call(el.children, function (c) { c.removeAttribute('data-s'); }); if (el.classList.contains('got')) load(k); } }); playHero(); }
  }
  function mapPt(u, v) {
    var ar = port ? 9 / 16 : 16 / 9, iw, ih;
    if (Wd / Hd > ar) { iw = Wd; ih = Wd / ar; } else { ih = Hd; iw = Hd * ar; }
    return [(u - 0.5) * iw + Wd / 2, (0.5 - v) * ih + Hd / 2];
  }
  function dot(x, y, s, a) { cx.globalAlpha = a; cx.drawImage(spr, x - s / 2, y - s / 2, s, s); }
  function draw(now) {
    running = false;
    var dt = M.min(0.05, M.max(0.001, (now - lastT) / 1000)); lastT = now; clock += dt;
    cx.setTransform(dpr, 0, 0, dpr, 0, 0); cx.clearRect(0, 0, Wd, Hd);
    var busyAny = false, P = PROJ[port ? 'P' : 'L'] || [];
    rallyA += ((active === 1 && API.ready ? 1 : 0) - rallyA) * M.min(1, dt * 4);
    if (rallyA > 0.01 && P.length === 5) {
      cx.globalCompositeOperation = 'lighter';
      for (var i = 0; i < 5; i++) {
        if (!API.courts[i] || i === 1 || i === 4) continue; busyAny = true;   // courts 2 and 5 play under their roofs: no light drawn on the fabric
        var a = mapPt(P[i][0][0], P[i][0][1]), b = mapPt(P[i][1][0], P[i][1][1]), len = M.hypot(b[0] - a[0], b[1] - a[1]);
        var ph = (clock * (0.62 + i * 0.07) + i * 0.37) % 2, sz = M.max(9, len * 0.2);
        for (var k = 0; k < 7; k++) {
          var q = ph - k * 0.035; if (q < 0) q += 2; var s = q < 1 ? q : 2 - q;
          dot(a[0] + (b[0] - a[0]) * s, a[1] + (b[1] - a[1]) * s - M.sin(M.PI * s) * len * 0.16, sz * (1 - k * 0.11), rallyA * (k ? 0.5 * (1 - k / 7) : 1));
        }
        if (M.floor(ph) !== M.floor(prevPh[i]) && active === 1) D.dispatchEvent(new CustomEvent('nine:pop', { detail: { far: true, court: i, x: (i - 2) * 2 } }));
        prevPh[i] = ph;
      }
    }
    cx.globalCompositeOperation = 'lighter';
    for (var f = flights.length - 1; f >= 0; f--) {
      var F = flights[f], t = (clock - F.t0) / F.dur;
      if (t >= 1) {
        flights.splice(f, 1);
        if (F.hit) { rings.push({ x: F.x1, y: F.y1, t0: clock }); pops++; D.dispatchEvent(new CustomEvent('nine:pop', { detail: { glass: 1, n: pops, x: (F.x1 / Wd - 0.5) * 9 } }));
          flights.push({ x0: F.x1, y0: F.y1, x1: F.x1 + (F.x1 - F.x0) * 0.22, y1: M.min(Hd * 0.97, F.y1 + Hd * 0.3), t0: clock, dur: 0.55, hit: 0, fall: 1 }); }
        else if (F.fall) D.dispatchEvent(new CustomEvent('nine:pop', { detail: { glass: 0, n: pops, x: (F.x1 / Wd - 0.5) * 9 } }));
        continue;
      }
      for (var j = 0; j < 9; j++) {
        var tt = t - j * 0.03; if (tt < 0) break;
        var e = F.fall ? tt * tt : 1 - (1 - tt) * (1 - tt);
        var x = F.x0 + (F.x1 - F.x0) * (F.fall ? tt : e), y = F.y0 + (F.y1 - F.y0) * e - (F.fall ? 0 : M.sin(M.PI * tt) * 26);
        dot(x, y, (F.fall ? 26 : 22 + 26 * (1 - tt)) * (1 - j * 0.09), (F.fall ? 1 - t : 1) * (j ? 0.55 * (1 - j / 9) : 1));
      }
    }
    cx.globalCompositeOperation = 'source-over';
    for (var r = rings.length - 1; r >= 0; r--) {
      var R = rings[r], u = (clock - R.t0) / 0.95; if (u >= 1) { rings.splice(r, 1); continue; }
      for (var n = 0; n < 3; n++) {
        var uu = u - n * 0.13; if (uu <= 0) continue; var ee = 1 - M.pow(1 - uu, 3), rad = 8 + ee * (70 + n * 16);
        cx.globalAlpha = (1 - uu) * (n ? 0.55 : 0.95); cx.lineWidth = n ? 1.4 : 2.2; cx.strokeStyle = n === 1 ? '#E4F56A' : '#ffffff';
        cx.beginPath(); cx.ellipse(R.x, R.y, rad, rad * 0.86, 0, 0, 6.2832); cx.stroke();
      }
      if (u < 0.25) dot(R.x, R.y, 90 * (1 - u * 2), 1 - u * 4);
    }
    cx.globalAlpha = 1;
    var wet = drawRain(dt);
    if (wet || busyAny && rallyA > 0.01 || flights.length || rings.length || M.abs((active === 1 ? 1 : 0) - rallyA) > 0.01) kick();
  }
  /* ---------- the rain at the covered court: it falls on the roof and the lawn, never under the roof ---------- */
  var COV = /*COV*/{"P":[[-0.0474,0.623],[0.4416,0.7328],[1.2669,0.5811],[0.7869,0.5481],[0.1442,0.7133],[0.9957,0.5895]],"L":[[0.1996,0.6933],[0.4556,0.8904],[0.8819,0.6171],[0.635,0.5626],[0.2985,0.8482],[0.742,0.6299]]}/*COV*/;
  var rainOn = false, rainA = 0, drops = [], spl = [], hull = null;
  function roof() {                                                    // the roof's outline on screen: for each x, where a drop meets the fabric
    var pts = (COV[port ? 'P' : 'L'] || []).map(function (p) { return mapPt(p[0], p[1]); });
    if (pts.length < 3) return null;
    return function (x) {
      var top = 1e9, bot = -1e9, hit = false;
      for (var i = 0; i < pts.length; i++) for (var j = i + 1; j < pts.length; j++) {
        var a = pts[i], b = pts[j]; if ((a[0] - x) * (b[0] - x) > 0 || a[0] === b[0]) continue;
        var y = a[1] + (b[1] - a[1]) * (x - a[0]) / (b[0] - a[0]); hit = true; if (y < top) top = y; if (y > bot) bot = y;
      }
      return hit ? top : null;
    };
  }
  function newDrop(d, first) {
    d.x = M.random() * (Wd + 160) - 110; d.v = (15 + M.random() * 10) * (Hd / 800); d.l = 13 + M.random() * 17; d.y = first ? M.random() * Hd : -20 - M.random() * 90;
    var lx = d.x + 0.16 * Hd * 0.7, ry = hull ? hull(lx) : null;
    d.s = ry !== null && ry > 0 ? ry + M.random() * 6 : Hd * (0.74 + M.random() * 0.26); d.r = ry !== null && ry > 0;
    return d;
  }
  function drawRain(dt) {
    var want = rainOn && active === COVK ? 1 : 0;
    rainA += (want - rainA) * M.min(1, dt * (want ? 6 : 2.2));                 // in fast, out slow
    if (rainA < 0.01 && !want) { drops.length = 0; spl.length = 0; rainA = 0; return false; }
    if (!hull) hull = roof();
    var n = M.round(rainA * M.min(380, Wd * 0.34)), k = dt * 60, nt = night();
    while (drops.length < n) drops.push(newDrop({}, true));
    if (drops.length > n) drops.length = n;
    cx.globalCompositeOperation = 'source-over';
    cx.strokeStyle = nt ? 'rgba(226,238,255,.5)' : 'rgba(236,244,252,.62)'; cx.lineWidth = 1.15; cx.globalAlpha = 1; cx.beginPath();
    for (var i = 0; i < drops.length; i++) {
      var d = drops[i]; d.y += d.v * k; d.x += d.v * k * 0.16;
      if (d.y >= d.s) { if (spl.length < 240) spl.push({ x: d.x, y: d.s, t: 0, r: d.r }); newDrop(d); continue; }
      cx.moveTo(d.x, d.y); cx.lineTo(d.x - d.l * 0.16, d.y - d.l);
    }
    cx.stroke();
    cx.strokeStyle = nt ? 'rgba(232,242,255,.6)' : 'rgba(244,249,255,.75)'; cx.lineWidth = 1;
    for (var s = spl.length - 1; s >= 0; s--) {
      var o = spl[s]; o.t += k; if (o.t >= 9) { spl.splice(s, 1); continue; }
      var r = o.t * (o.r ? 0.6 : 0.95); cx.globalAlpha = M.max(0, 1 - o.t / 9) * (o.r ? 0.8 : 1);
      cx.beginPath(); cx.ellipse(o.x, o.y, r * 1.7, r * 0.45, 0, 0, 6.2832); cx.stroke();
    }
    cx.globalAlpha = 1;
    return true;
  }
  API.rain = function (v) { rainOn = !!v; root.classList.toggle('rain', rainOn); kick(); };
  API.raining = function () { return rainOn; };
  function kick() { if (!running && !D.hidden) { running = true; requestAnimationFrame(function (n) { if (!lastT || n - lastT > 200) lastT = n - 16; draw(n); }); } }

  /* ---------- the page's hooks (the same names the page already uses) ---------- */
  API.setCourts = function (a) { for (var i = 0; i < 5; i++) API.courts[i] = a[i] ? 1 : 0; kick(); };
  API.play = function () { /* the court is a film now: nothing to switch */ };
  API.serve = function (nx, ny) {
    var x1 = nx * Wd, y1 = M.min(ny * W.innerHeight, Hd);
    flights.push({ x0: Wd * (0.5 + (0.5 - nx) * 0.5), y0: M.min(Hd, W.innerHeight) * 0.96, x1: x1, y1: y1, t0: clock, dur: 0.44, hit: 1 }); kick(); return true;
  };
  API.inCourt = function () { return active === SERVEK; };
  API.u = function () { return active; };

  /* ---------- wiring ---------- */
  function wire() {
    port = isPort(); size();
    var secs = [].slice.call(D.querySelectorAll('main [data-k], footer[data-k]'));
    if ('IntersectionObserver' in W) {
      var io = new IntersectionObserver(function (es) { es.forEach(function (en) { if (en.isIntersecting) setActive(+en.target.getAttribute('data-k')); }); }, { rootMargin: '-46% 0px -54% 0px', threshold: 0 });
      secs.forEach(function (el) { io.observe(el); });
    } else {
      W.addEventListener('scroll', function () { var y = W.innerHeight * 0.46; for (var i = 0; i < secs.length; i++) { var r = secs[i].getBoundingClientRect(); if (r.top <= y && r.bottom > y) { setActive(+secs[i].getAttribute('data-k')); break; } } }, { passive: true });
    }
    setActive(1); startFilm();
    W.addEventListener('resize', function () { size(); hull = null; kick(); });
    W.addEventListener('orientationchange', function () { setTimeout(size, 250); });
    D.addEventListener('visibilitychange', function () { playHero(); kick(); });
    if ('MutationObserver' in W) new MutationObserver(playHero).observe(root, { attributes: true, attributeFilter: ['class'] });
  }
  wire();
})(window);
