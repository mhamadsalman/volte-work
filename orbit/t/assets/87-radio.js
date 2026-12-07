/* 54-stream.js - the stream moment (prefix st-): QRadio's real live stream behind one play button, and a disc of dots that listens.
   The stream URL is on .st-radio[data-stream] in parts/54-stream.html: QRadio's own public station on Zeno.FM (the player qradio.com embeds).
   The <audio> is created only on the visitor's tap (preload none), it stops when the section leaves the screen, and the page's own
   effects are ducked while it plays. The dots are drawn by time (not by the audio: the stream is another origin), in QC.loop. */
(function () {
  'use strict';
  if (window.QSound && QSound.define) {
    QSound.define('st-on', function (k, t) { k.noise(t, .34, 'bandpass', 600, 3400, 5, .14, .12); k.osc(t + .26, 'sine', 660, 880, .08, .01, .2, .25); });
    QSound.define('st-off', function (k, t) { k.osc(t, 'sine', 620, 392, .12, .004, .2, .2); });
  }
  if (!window.QC) return;
  QC.ready(function () {
    var d = document, sec = d.getElementById('radio') || d.getElementById('stream'); if (!sec) return;
    var radio = sec.querySelector('.st-radio'), btn = sec.querySelector('.st-play'), cv = sec.querySelector('.st-eq'), stateEl = sec.querySelector('.st-state');
    if (!radio || !btn || !cv || !stateEl) return;
    var URL_ = radio.getAttribute('data-stream'), audio = null, state = 'idle', loadT = 0, ducked = false;

    function duck(lv, s) { try { if (window.QSound && QSound.duck) QSound.duck(lv, s); } catch (e) { /* */ } ducked = lv < 1; }
    function set(s) {
      state = s; radio.setAttribute('data-state', s);
      stateEl.textContent = stateEl.getAttribute('data-' + s) || '';
      var on = s === 'play' || s === 'load';
      btn.setAttribute('aria-pressed', String(on)); btn.setAttribute('aria-label', btn.getAttribute(on ? 'data-label-stop' : 'data-label-play'));
    }
    function drop() {                                             // let go of the stream completely (a live stream must not keep loading)
      clearTimeout(loadT);
      var a = audio; audio = null;
      if (a) { try { a.pause(); a.removeAttribute('src'); a.load(); } catch (e) { /* */ } }
      if (ducked) duck(1, .6);
    }
    function stop(s) { drop(); set(s || 'idle'); }
    function play() {
      drop();
      var a; try { a = new Audio(); } catch (e) { set('err'); return; }
      audio = a; a.preload = 'none';
      a.addEventListener('playing', function () { if (a !== audio) return; clearTimeout(loadT); set('play'); duck(.12, .5); });
      a.addEventListener('waiting', function () {                 // the stream stalls: show it, and give up after 20 s
        if (a !== audio || state !== 'play') return; set('load'); if (ducked) duck(1, .6);
        clearTimeout(loadT); loadT = setTimeout(function () { if (a === audio && state === 'load') stop('err'); }, 20000);
      });
      a.addEventListener('error', function () { if (a === audio) stop('err'); });
      a.addEventListener('ended', function () { if (a === audio) stop('idle'); });
      a.addEventListener('pause', function () { if (a === audio && state !== 'idle') stop('idle'); });      // a call, the lock screen, another player
      set('load'); QC.sfx('st-on');
      a.src = URL_;
      var p; try { p = a.play(); } catch (e) { stop('err'); return; }
      if (p && p.catch) p.catch(function () { if (a === audio) stop('err'); });
      loadT = setTimeout(function () { if (a === audio && state === 'load') stop('err'); }, 15000);
    }
    btn.addEventListener('click', function () { if (state === 'play' || state === 'load') { stop('idle'); QC.sfx('st-off'); } else play(); });
    QC.inview(sec, function (v) { if (!v && state !== 'idle' && state !== 'err') stop('idle'); });
    window.addEventListener('pagehide', function () { if (audio) stop('idle'); });

    /* ---- the disc: spokes of dots, big at the centre, small at the edge (the Orbit orb), lit by level ---- */
    var ctx = cv.getContext('2d'); if (!ctx) return;
    var N = 64, K = 7, S = 0, RB = 56, dpr = 1, lev = [], seed = [], t0 = performance.now();
    for (var i = 0; i < N; i++) { lev.push(.15); seed.push((Math.sin(i * 12.9898) * 43758.5453) % 1); }
    function size() {
      var w = cv.clientWidth; if (!w) return;
      dpr = Math.min(window.devicePixelRatio || 1, QC.touch ? 1.5 : 2); S = w; RB = (btn.offsetWidth || 112) / 2;
      cv.width = Math.round(w * dpr); cv.height = Math.round(w * dpr);
    }
    function target(i, t) {
      var m = i < N / 2 ? i : N - i;                              // mirrored left / right: a spectrum, not noise
      if (state === 'play') {
        var beat = Math.pow(Math.max(0, Math.sin(t * 6.1)), 8) * (m < 9 ? .5 : .18);
        var a = .5 + .5 * Math.sin(t * 4.3 + m * .62 + seed[m] * 6), b = .5 + .5 * Math.sin(t * 2.1 - m * .31 + seed[(m * 7) % N] * 9), c = .5 + .5 * Math.sin(t * 9.4 + seed[(m * 3) % N] * 20);
        return Math.min(1, .2 + a * b * .74 + c * .16 + beat);
      }
      if (state === 'load') { var ang = (i / N - (t * .9) % 1 + 1) % 1; return .12 + .75 * Math.pow(1 - ang, 6); }
      return .13 + .07 * Math.sin(t * .9 + i * .39) + .04 * Math.sin(t * .5 - i * .2);
    }
    function draw(now, dt) {
      if (!S) { size(); if (!S) return; }
      var t = (now - t0) / 1000, c = S / 2, r0 = RB + 20, r1 = c - 6, step = (r1 - r0) / (K - 1), k = 1 - Math.exp(-dt / (state === 'play' ? 70 : 220));
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0); ctx.clearRect(0, 0, S, S);
      for (var pass = 0; pass < 3; pass++) {                      // 0 = unlit, 1 = lit orange, 2 = lit sun (three fills, no per-dot state change)
        ctx.fillStyle = pass === 0 ? 'rgba(255,255,255,.13)' : pass === 1 ? '#FA8D25' : '#FFCB00';
        ctx.beginPath();
        for (var i2 = 0; i2 < N; i2++) {
          if (pass === 0) lev[i2] += (target(i2, t) - lev[i2]) * k;
          var an = (i2 / N) * Math.PI * 2 - Math.PI / 2, cs = Math.cos(an), sn = Math.sin(an), lit = lev[i2] * K;
          for (var j = 0; j < K; j++) {
            var on = j < lit, hot = j < lit * .45;
            if ((pass === 0 && on) || (pass === 1 && (!on || hot)) || (pass === 2 && !hot)) continue;
            var rr = r0 + j * step, rad = 3.6 - j * .34;
            if (on && j + 1 > lit) rad *= .55 + .45 * (lit - j);                         // the tip dot grows in
            var x = c + cs * rr, y = c + sn * rr;
            ctx.moveTo(x + rad, y); ctx.arc(x, y, rad, 0, 6.2832);
          }
        }
        ctx.fill();
      }
    }
    size();
    if (QC.reduced) { draw(performance.now(), 16); }
    else QC.loop(cv, draw);
    var rT = 0; window.addEventListener('resize', function () { clearTimeout(rT); rT = setTimeout(function () { var w = cv.clientWidth; if (w && w !== S) { size(); if (QC.reduced) draw(performance.now(), 16); } }, 150); });
  });
})();
