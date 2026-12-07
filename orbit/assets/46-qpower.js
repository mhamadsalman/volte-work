/* 46-qpower.js - QPower: THE POWER CUT (prefix qp-).
   Once per visit, when the phone of the stage is well on screen (and again from the wall switch): the page goes dark with a flicker,
   the site's sound dies, only the phone glows and buys Cash Power (*363#), then the lamps come back one after the other.
   The copy lives in parts/46-qpower.html (data-idle / data-cut hold the two states of the phone's lock screen).
   Never stuck: the scroll is never locked; a tap on the dark, scrolling away, a hidden tab, a resize or the watchdog bring the
   lights back at once. Reduced motion / #still: no cut, the finished lit state (the switch then only dims the room). */
(function () {
  'use strict';
  if (window.QSound && QSound.define) {
    QSound.define('qp-switch', function (k, t) { k.noise(t, .02, 'bandpass', 2200, 1500, 2.5, .3, .001); k.osc(t, 'sine', 240, 150, .04, .001, .22, .06); });
    QSound.define('qp-cut', function (k, t) {
      k.osc(t, 'sine', 150, 42, .22, .003, .34, .3); k.noise(t, .05, 'lowpass', 700, 200, .8, .2, .002);
      k.osc(t + .02, 'triangle', 420, 60, .3, .01, .08, .22);
      k.noise(t + .07, .03, 'bandpass', 3200, 2600, 4, .1, .002); k.noise(t + .16, .035, 'bandpass', 2800, 2200, 4, .08, .002);
    });
    QSound.define('qp-on', function (k, t) {
      for (var i = 0; i < 3; i++) { var tt = t + .02 + i * .32; k.noise(tt, .014, 'bandpass', 1900, 1400, 3, .3, .001, (i - 1) * .3); k.osc(tt, 'sine', 180, 120, .03, .001, .2, .05, (i - 1) * .3); }
      k.osc(t, 'sine', 50, 100, .9, .75, .16, .22); k.osc(t, 'triangle', 100, 200, .9, .75, .05, .2);
      k.bell(t + 1.0, 880, .1, 1.2, 0);
    });
  }
    if (window.QSound && QSound.define) QSound.define('qp-dial', function (k, t) { k.osc(t, 'sine', 941, 941, .07, .004, .1, .05); k.osc(t, 'sine', 1209, 1209, .07, .004, .08, .05); k.osc(t + .1, 'sine', 697, 697, .07, .004, .1, .05); k.osc(t + .1, 'sine', 1477, 1477, .07, .004, .08, .05); });
  if (!window.QC) return;
  QC.ready(function () {
    var d = document, root = d.documentElement, sec = d.getElementById('qpower'); if (!sec) return;
    var numA = sec.querySelector('.qp-num'); if (numA) numA.addEventListener('click', function () { QC.sfx('qp-dial'); });
    /* depth: the picture of the room drifts behind the lamps and the phone (transform only; it is a sibling of the phone, never its ancestor) */
    var pic = sec.querySelector('.qp-pic'), stg = sec.querySelector('.qp-stage');
    if (pic && stg && !QC.reduced) QC.through(stg, function (p) { pic.style.transform = 'translate3d(0,' + ((p - .5) * 36).toFixed(1) + 'px,0)'; });
    var stage = sec.querySelector('.qp-stage'), phone = sec.querySelector('.qp-phone'), dark = sec.querySelector('.qp-dark'), toast = sec.querySelector('.qp-toast');
    var sw = sec.querySelector('.qp-switch'), codeEl = sec.querySelector('.qp-code'), lines = sec.querySelectorAll('.qp-log li'), dial = sec.querySelector('.qp-dial');
    var swaps = sec.querySelectorAll('[data-idle][data-cut]');
    if (!stage || !phone || !dark || !sw || !codeEl) return;
    var CODE = codeEl.getAttribute('data-code') || codeEl.textContent;
    var calm = QC.reduced || QC.still;
    var busy = false, played = false, ducked = false, timers = [], y0 = 0, run = 0, tailT = 0, toastT = 0;

    function swap(which) { for (var i = 0; i < swaps.length; i++) swaps[i].textContent = swaps[i].getAttribute(which); }
    function at(ms, fn) { var id = run; timers.push(setTimeout(function () { if (id === run && busy) fn(); }, ms)); }
    function clearTimers() { for (var i = 0; i < timers.length; i++) clearTimeout(timers[i]); timers = []; }
    function duck(lv, sec2) { try { if (window.QSound && QSound.duck) QSound.duck(lv, sec2); } catch (e) { /* */ } ducked = lv < 1; }
    function setDark(v) { dark.style.opacity = String(v); }
    /* an ancestor that isolates the stage (a transform, a z-index, will-change ...) would trap the phone under the fixed dark layer */
    function isolated() {
      for (var n = stage; n && n !== root; n = n.parentElement) {
        var c = getComputedStyle(n), wc = c.willChange || '';
        if (c.transform !== 'none' || c.opacity !== '1' || (c.filter && c.filter !== 'none') || c.isolation === 'isolate' || (c.perspective && c.perspective !== 'none') ||
          (c.position !== 'static' && c.zIndex !== 'auto') || c.position === 'fixed' || c.position === 'sticky' || /transform|opacity|filter/.test(wc) ||
          (c.contain && /paint|layout|strict|content/.test(c.contain)) || (c.mixBlendMode && c.mixBlendMode !== 'normal') || (c.clipPath && c.clipPath !== 'none')) return true;
      }
      return false;
    }
    function showAll() {                                         // the finished state of the phone
      stage.setAttribute('data-view', 'ussd'); codeEl.textContent = CODE; dial.classList.remove('qp-typing');
      for (var i = 0; i < lines.length; i++) lines[i].classList.add('qp-in');
      swap('data-cut');
    }
    function lightsOn(fast) {                                    // every way out ends here
      run++; clearTimers(); clearTimeout(tailT);
      showAll();
      stage.classList.remove('qp-idle');
      stage.classList.add('qp-awake', 'qp-b1', 'qp-b2', 'qp-b3');
      dark.classList.remove('qp-dark-back'); dark.classList.remove('qp-dark-on'); dark.style.opacity = '';
      if (ducked) duck(1, fast ? .3 : .8);
      if (fast) { clearTimeout(toastT); toast.classList.remove('qp-toast-on'); }
      sw.setAttribute('aria-pressed', 'false');
      busy = false;
      tailT = setTimeout(function () { if (!busy) stage.classList.remove('qp-cutting', 'qp-awake', 'qp-b1', 'qp-b2', 'qp-b3'); }, fast ? 320 : 60);
    }
    function cut(manual) {
      if (busy || calm || d.hidden || root.classList.contains('menu-open')) return;
      busy = true; played = true; run++; clearTimers(); clearTimeout(tailT); clearTimeout(toastT);
      toast.classList.remove('qp-toast-on');
      var local = isolated();
      stage.classList.toggle('qp-local', local);
      if (local && dark.parentNode !== stage) stage.insertBefore(dark, stage.children[1] || null);
      if (!local && dark.parentNode !== sec) sec.appendChild(dark);
      y0 = QC.y();
      stage.classList.remove('qp-cutting', 'qp-awake', 'qp-b1', 'qp-b2', 'qp-b3');
      dark.classList.remove('qp-dark-back'); dark.classList.remove('qp-o1'); dark.classList.remove('qp-o2'); dark.classList.add('qp-dark-on');
      QC.sfx('qp-cut');
      /* a tube dying: two flickers, then black */
      setDark(.84);
      at(70, function () { setDark(.16); });
      at(150, function () { setDark(.93); });
      at(225, function () { setDark(.42); });
      at(200, function () { duck(0, .25); });
      at(310, function () { setDark(1); });
      at(620, function () { dark.classList.add('qp-o1'); });            // a human voice in the dark: the line, a beat, the small joke
      at(1650, function () { dark.classList.add('qp-o2'); });
      at(400, function () {                                      // under full black: lift the lamps and the phone above the dark, lamps off, screen off
        stage.classList.add('qp-cutting'); stage.classList.remove('qp-idle');
        stage.setAttribute('data-view', 'lock'); swap('data-cut'); codeEl.textContent = '';
        for (var i = 0; i < lines.length; i++) lines[i].classList.remove('qp-in');
      });
      at(700, function () { stage.classList.add('qp-awake'); });                       // the screen wakes: "Cash Power finished."
      at(1500, function () { stage.setAttribute('data-view', 'ussd'); dial.classList.add('qp-typing'); });
      for (var i = 0; i < CODE.length; i++) (function (n) { at(1720 + n * 125, function () { codeEl.textContent = CODE.slice(0, n + 1); }); })(i);
      var t = 1720 + CODE.length * 125 + 220;
      at(t, function () { dial.classList.remove('qp-typing'); });
      for (var k = 0; k < lines.length; k++) (function (n) { at(t + n * 430, function () { lines[n].classList.add('qp-in'); }); })(k);
      t += (lines.length - 1) * 430 + 700;
      /* the lights come back, one after the other, warm */
      at(t, function () { dark.classList.add('qp-dark-back'); duck(1, .8); QC.sfx('qp-on'); stage.classList.add('qp-b1'); setDark(.74); });
      at(t + 320, function () { stage.classList.add('qp-b2'); setDark(.44); toast.classList.add('qp-toast-on'); });
      at(t + 640, function () { stage.classList.add('qp-b3'); setDark(0); });
      at(t + 900, function () { lightsOn(false); });
      toastT = setTimeout(function () { toast.classList.remove('qp-toast-on'); }, t + 4300);
      var id = run; setTimeout(function () { if (busy && id === run) lightsOn(true); }, t + 2600);   // the watchdog of this run
    }

    if (calm) {                                                   // no cut: the lit, finished room; the switch only dims it
      stage.classList.add('qp-calm'); showAll(); stage.classList.remove('qp-idle');
      sw.addEventListener('click', function () { var off = !stage.classList.contains('qp-off'); stage.classList.toggle('qp-off', off); sw.setAttribute('aria-pressed', String(off)); });
      return;
    }
    swap('data-idle');
    sw.addEventListener('click', function () {
      if (busy) { lightsOn(true); return; }
      QC.sfx('qp-switch'); sw.setAttribute('aria-pressed', 'true');
      setTimeout(function () { cut(true); }, 150);
    });
    dark.addEventListener('click', function () { if (busy) lightsOn(true); });

    /* the first time by itself: the phone ~70% on screen (between the header and the phone bar) and still there 450 ms later */
    var well = false, dwell = 0;
    if ('IntersectionObserver' in window) {
      new IntersectionObserver(function (es) {
        var e = es[es.length - 1]; well = e.isIntersecting && e.intersectionRatio >= .7;
        if (busy && (!e.isIntersecting || e.intersectionRatio < .22)) lightsOn(true);            // scrolled away: lights back at once
        clearTimeout(dwell);
        if (well && !played && !busy) dwell = setTimeout(function () { if (well && !played) cut(false); }, 450);
      }, { rootMargin: '-64px 0px -70px 0px', threshold: [0, .22, .7, 1] }).observe(phone);
    }
    QC.frame(function (y) { if (busy && Math.abs(y - y0) > QC.vh() * .8) lightsOn(true); });
    d.addEventListener('visibilitychange', function () { if (d.hidden && busy) lightsOn(true); });
    window.addEventListener('pagehide', function () { if (busy) lightsOn(true); });
    window.addEventListener('resize', function () { if (busy && !QC.touch) lightsOn(true); });
    window.addEventListener('orientationchange', function () { if (busy) lightsOn(true); });
    d.addEventListener('keydown', function (e) { if (busy && e.key === 'Escape') lightsOn(true); });
  });
})();
