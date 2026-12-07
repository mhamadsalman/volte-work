/* core.js - QC: the one engine every section of the Orbit concept uses. No library (no GSAP, no Lenis).
   Loaded after afscroll.js, before every section script (all are `defer`, so order in the page = run order).

   THE FLICK LAW: on a phone nothing is placed from window.scrollY or getBoundingClientRect inside a frame.
   Everything that FOLLOWS the scroll goes through QC.pin / QC.through / QC.frame, which read AfScroll (the page's real
   position on every frame, eased 70 ms on touch, 110 ms on desktop so a wheel step glides). Pins are CSS sticky on every
   device: the browser's own compositor holds them, a script never switches anything to fixed.

   THE API
   QC.touch / QC.reduced / QC.still      booleans (touch screen · prefers-reduced-motion · #still in the URL = no entrances)
   QC.vh()                               the viewport height, steady while a phone's toolbar slides
   QC.ready(fn)                          run fn when the page and this engine are ready (safe to call any time)
   QC.pin(section, render)               a pinned scene. Markup:  <section class="pin" style="--pin:2.5"> <div class="pin-stage">..</div> </section>
                                         (base.css: the section is 100lvh + --pin x 100svh tall, the stage sticks to the top).
                                         render(p, section) gets p = 0..1 across the pin, on every frame the page moves, never twice for one p.
   QC.play(section, opts, render)        NO HALF STATES (law 7g): a pinned set-piece that one swipe ENTERS and a CLOCK finishes. Same markup as QC.pin.
                                         opts {enter:.05, leave:.015, duration:2000, back:900}: when the scroll passes `enter` (a share of the pin) the scene
                                         plays forward to 1 in `duration` ms wherever the finger stopped; back above `leave` it plays back to 0 in `back` ms.
                                         A swipe that travels through the whole pin pushes it ahead of the clock, so it is on its end frame before it leaves.
                                         Nothing scrolls by script: the page scrolls natively and the pin is CSS sticky (keep --pin near 1). render(p, el) as QC.pin.
   QC.through(el, render)                render(p, el): p = 0 when el's top meets the screen's bottom, 1 when its bottom leaves the top (parallax, scrub).
   QC.frame(fn)                          fn(y, now, dt) on every frame while the page moves (y = the eased real position).
   QC.loop(el, fn)                       fn(now, dt) on every frame while el is on screen and the tab is visible (canvas / time animation). Returns {stop()}.
   QC.inview(el, fn, margin)             fn(true|false) when el enters / leaves the screen. margin like '0px 0px -12% 0px'.
   QC.reveal(scope)                      wires [data-rv] inside scope (default: document). base.css animates .rv-in. Called once by itself at ready.
   QC.count(el, to, opts)                counts el's text up to `to` (opts: dur ms, dec decimals, pre, suf, sep). Honest numbers only.
   QC.sfx(name, opts)                    plays a named effect when the sound is on (QSound.play). Never throws.
   QC.clamp / QC.lerp / QC.ease.{out,inOut,expo} / QC.map(v, a, b)   small maths
   QC.measure()                          re-measure every scene (call after you change the page's height). */
(function (W) {
  'use strict';
  if (W.QC) return;
  var d = document, root = d.documentElement, M = Math, AF = W.AfScroll;
  var touch = !!(AF ? AF.touch : (W.matchMedia && W.matchMedia('(hover: none), (pointer: coarse)').matches));
  var reduced = !!(W.matchMedia && W.matchMedia('(prefers-reduced-motion: reduce)').matches);
  var still = /#still/.test(location.hash);
  var clamp = function (v, a, b) { return v < a ? a : v > b ? b : v; };
  root.classList.add(touch ? 'is-touch' : 'is-mouse'); if (still) root.classList.add('is-still');

  /* the viewport height: a phone's toolbar slides while the page scrolls and innerHeight changes with it; scenes use the
     height read at rest, renewed only when the width changes (a rotation, a desktop resize) */
  var vw = W.innerWidth, vhv = W.innerHeight;
  function vh() { return vhv; }

  /* ---- the frame clock: runs only while the page moves or settles ---- */
  var subs = [], scenes = [], raf = 0, last = 0, ey = W.scrollY || 0, scT = -1e9, forced = true;
  var TAU = touch ? 70 : 110;
  if (AF && AF.on) AF.on(function () { });                 // keeps AfScroll's own clock alive so its blend resets at rest
  function real(now) { return AF && touch ? AF.get(now) : (W.scrollY || 0); }
  function tick(now) {
    raf = 0;
    var dt = last ? M.min(100, now - last) : 16.7; last = now;
    var ty = real(now);
    if (reduced || forced || M.abs(ty - ey) > 2600) ey = ty; else { ey += (ty - ey) * (1 - M.exp(-dt / TAU)); if (M.abs(ty - ey) < 0.08) ey = ty; }
    for (var i = 0; i < scenes.length; i++) drawScene(scenes[i], ey, forced);
    for (var j = 0; j < subs.length; j++) { try { subs[j](ey, now, dt); } catch (e) { /* */ } }
    forced = false;
    if (ey !== ty || now - scT < 650) raf = W.requestAnimationFrame(tick); else last = 0;
  }
  function wake() { if (!raf) raf = W.requestAnimationFrame(tick); }
  W.addEventListener('scroll', function () { scT = performance.now(); wake(); }, { passive: true });

  /* ---- scenes: measured at rest, drawn from the eased position ---- */
  function pageTop(el) { var y = 0; while (el) { y += el.offsetTop; el = el.offsetParent; } return y; }
  function measureScene(s) {
    var h = s.el.offsetHeight, top = pageTop(s.el), H = vh();
    if (s.kind === 'pin') { var st = s.stage ? s.stage.offsetHeight : H; s.a = top; s.b = top + M.max(1, h - st); }
    else { s.a = top - H; s.b = top + h; }
  }
  function drawScene(s, y, force) {
    var p = clamp((y - s.a) / ((s.b - s.a) || 1), 0, 1);
    if (!force && p === s.p) return;
    s.p = p; try { s.render(p, s.el); } catch (e) { /* */ }
  }
  var mT = 0;
  function measure() { for (var i = 0; i < scenes.length; i++) measureScene(scenes[i]); forced = true; wake(); }
  function measureSoon() { clearTimeout(mT); mT = setTimeout(measure, 120); }
  function addScene(kind, el, render) {
    if (!el) return null;
    var s = { kind: kind, el: el, render: render, p: -1, a: 0, b: 1, stage: kind === 'pin' ? el.querySelector('.pin-stage') : null };
    scenes.push(s); measureScene(s); drawScene(s, ey, true); wake();
    return s;
  }
  W.addEventListener('resize', function () {
    if (W.innerWidth !== vw || !touch) { vw = W.innerWidth; vhv = W.innerHeight; }   // a toolbar sliding is not a resize
    measureSoon();
  });
  W.addEventListener('load', measure);
  W.addEventListener('orientationchange', function () { setTimeout(function () { vw = W.innerWidth; vhv = W.innerHeight; measure(); }, 300); });
  if (d.fonts && d.fonts.ready) d.fonts.ready.then(measureSoon);
  if (W.ResizeObserver) { try { new ResizeObserver(measureSoon).observe(d.body || root); } catch (e) { /* */ } }

  /* ---- a set-piece on a clock: entered by the scroll, finished by time (law 7g: no half states) ---- */
  var plays = [];
  function play(el, o, render) {
    if (!el) return null;
    o = o || {};
    var enter = o.enter == null ? 0.05 : o.enter, leave = o.leave == null ? 0.015 : o.leave, dur = o.duration || 2000, back = o.back || 900;
    var kind = o.kind === 'through' ? 'through' : 'pin';     // 'through': the thresholds count how far the scene has come into sight (0 = its top at the screen's foot)
    var st = { v: 0, tgt: 0, clock: 0, pin: 0, el: el }, id = 0, lt = 0;
    function draw() { try { render(st.v, el); } catch (e) { /* */ } }
    function step(now) {
      id = 0; var dt = lt ? M.min(64, now - lt) : 16.7; lt = now;
      if (st.tgt > 0) {                                             // forward: the clock, or the scroll if it is further on
        st.clock = M.min(1, st.clock + dt / dur);
        var goal = kind === 'pin' ? M.max(st.clock, st.pin) : st.clock;
        st.v += (goal - st.v) * (1 - M.exp(-dt / 70)); if (goal - st.v < 0.0015) st.v = goal;
        st.clock = M.max(st.clock, st.v);
      } else { st.clock = st.v = M.max(0, st.v - dt / back); }
      draw();
      if (st.v !== st.tgt) id = W.requestAnimationFrame(step); else lt = 0;
    }
    function go(t) {
      st.tgt = t;
      if (reduced || still) { st.v = st.clock = t; draw(); return; }
      if (st.v !== t && !id) id = W.requestAnimationFrame(step);
    }
    addScene(kind, el, function (p) { st.pin = p; if (p >= enter) go(1); else if (p <= leave) go(0); else if (st.tgt > 0) go(1); });
    draw(); plays.push(st);
    return st;
  }

  /* ---- pictures are decoded ahead, at rest, one by one: a picture never decodes inside a scroll frame ---- */
  function predecode() {
    var imgs = Array.prototype.slice.call(d.querySelectorAll('main img, footer img')), i = 0;
    function next() {
      if (i >= imgs.length) return;
      var im = imgs[i++]; im.loading = 'eager';
      var done = function () { setTimeout(next, 60); };
      if (im.decode) im.decode().then(done, done); else done();
    }
    setTimeout(next, 900);
  }
  if (d.readyState === 'complete') predecode(); else W.addEventListener('load', predecode);

  /* ---- on-screen watching ---- */
  function inview(el, fn, margin) {
    if (!el) return null;
    if (!('IntersectionObserver' in W)) { fn(true); return null; }
    var io = new IntersectionObserver(function (es) { for (var i = 0; i < es.length; i++) fn(es[i].isIntersecting, es[i]); }, { rootMargin: margin || '0px', threshold: 0 });
    io.observe(el); return io;
  }
  function loop(el, fn) {
    var on = false, vis = !d.hidden, id = 0, lt = 0, dead = false;
    function f(now) { id = 0; if (!on || !vis || dead) { lt = 0; return; } var dt = lt ? M.min(100, now - lt) : 16.7; lt = now; try { fn(now, dt); } catch (e) { /* */ } id = W.requestAnimationFrame(f); }
    function go() { if (on && vis && !dead && !id) id = W.requestAnimationFrame(f); }
    inview(el, function (v) { on = v; go(); }, '120px 0px');
    d.addEventListener('visibilitychange', function () { vis = !d.hidden; go(); });
    return { stop: function () { dead = true; } };
  }

  /* ---- reveals: [data-rv] gets .rv-in once it is on screen (base.css holds the motion; data-rv-d="120" = delay ms) ---- */
  function reveal(scope) {
    var els = (scope || d).querySelectorAll('[data-rv]:not(.rv-set)');
    if (!els.length) return;
    var show = function (el) { var dl = +el.getAttribute('data-rv-d') || 0; if (dl) el.style.transitionDelay = dl + 'ms'; el.classList.add('rv-in'); };
    if (still || reduced || !('IntersectionObserver' in W)) { for (var i = 0; i < els.length; i++) { els[i].classList.add('rv-set'); show(els[i]); } return; }
    var io = new IntersectionObserver(function (es) {
      for (var i = 0; i < es.length; i++) if (es[i].isIntersecting) { show(es[i].target); io.unobserve(es[i].target); }
    }, { rootMargin: '0px 0px -10% 0px', threshold: 0.01 });
    for (var k = 0; k < els.length; k++) { els[k].classList.add('rv-set'); io.observe(els[k]); }
  }

  /* ---- off-screen sections pause their CSS animations and videos (base.css: .offscr) ---- */
  function offscreen() {
    if (!('IntersectionObserver' in W)) return;
    var io = new IntersectionObserver(function (es) {
      for (var i = 0; i < es.length; i++) {
        var el = es[i].target, v = es[i].isIntersecting; el.classList.toggle('offscr', !v);
        var vids = el.querySelectorAll('video[data-auto]');
        for (var k = 0; k < vids.length; k++) { try { if (v) { var pr = vids[k].play(); if (pr && pr.catch) pr.catch(function () { }); } else vids[k].pause(); } catch (e) { /* */ } }
      }
    }, { rootMargin: '320px 0px', threshold: 0 });
    var secs = d.querySelectorAll('main > section, main > div.pin, body > footer');
    for (var i = 0; i < secs.length; i++) io.observe(secs[i]);
  }

  /* ---- a number that counts up (only ever to a true number) ---- */
  function count(el, to, o) {
    o = o || {}; var dur = o.dur || 1400, dec = o.dec || 0, pre = o.pre || '', suf = o.suf || '', sep = o.sep == null ? ',' : o.sep, t0 = 0;
    function fmt(v) { var s = v.toFixed(dec), a = s.split('.'); a[0] = a[0].replace(/\B(?=(\d{3})+(?!\d))/g, sep); return pre + a.join('.') + suf; }
    if (reduced || still) { el.textContent = fmt(to); return; }
    (function f(now) { if (!t0) t0 = now; var k = clamp((now - t0) / dur, 0, 1), e = 1 - M.pow(1 - k, 4); el.textContent = fmt(to * e); if (k < 1) W.requestAnimationFrame(f); })(performance.now());
  }

  /* ---- NO HARD CUTS: where two sections of different grounds meet, the upper one melts into the lower one's top colour (a tall painted feather at its foot)
     and the lower one starts in that same colour (a feather at its head). Paint only, placed once. base.css: .dl-melt ---- */
  var GROUND = [['fg-sec', '#02131F'], ['st', '#031624'], ['mq', '#031A2C'], ['ftr', '#021A2D'], ['t-night', '#021A2D'], ['t-ink', '#031624'],
    ['t-orange', '#FFB14E'], ['t-paper', '#FFFAF4'], ['t-white', '#FFFFFF'], ['t-blue', '#04304F']];
  function topColour(el) { for (var i = 0; i < GROUND.length; i++) if (el.classList.contains(GROUND[i][0])) return GROUND[i][1]; return null; }
  function feather(hex, up) {
    var n = parseInt(hex.slice(1), 16), c = function (a) { return 'rgba(' + (n >> 16) + ',' + ((n >> 8) & 255) + ',' + (n & 255) + ',' + a + ')'; };
    return 'linear-gradient(' + (up ? '0deg' : '180deg') + ',' + c(0) + ' 0%,' + c(0.16) + ' 30%,' + c(0.5) + ' 58%,' + c(0.86) + ' 84%,' + c(1) + ' 100%)';
  }
  function melt(host, cls, hex, up, first) {
    var m = d.createElement('i'); m.className = 'dl-melt ' + cls; m.setAttribute('aria-hidden', 'true'); m.style.background = feather(hex, up);
    if (first && host.firstChild) host.insertBefore(m, host.firstChild); else host.appendChild(m);
  }
  /* ---- LIGHT ON THE TYPE = ONE LOOK, "THE 7" (his words 2026-12-07: «this should be all the font and text» - assets/glow-a.css). One read pass at ready:
     .tg = a display title on any ground (+ .tg-plate = it stands on a light ground, so it gets a night plate · + .tg-s = under 34 px) ·
     .tgw = the title's own words, wrapped so each LINE carries the fill and the halo; its key word (.o) is lit the same, beside them ·
     .tg-n = a big number or price (24 px+) on a dark or orange ground · .tg-nc = its inner pieces (D, Mbps, a rolling span), see-through to its fill. ---- */
  function litType() {
        function ground(e) {                                             // what the word really stands on: a dark panel inside an orange section is night
      var n = e.parentNode, cs, m, re, t;
      while (n && n.nodeType === 1) {
        t = n.classList.contains('t-orange') ? 'orange' : n.classList.contains('t-paper') || n.classList.contains('t-white') ? 'paper' : n.classList.contains('t-night') || n.classList.contains('t-ink') || n.classList.contains('t-blue') ? 'dark' : '';
        if (t) return t;
        if (n.classList.contains('glass')) { n = n.parentNode; continue; }   // a glass pane is a sheen over its ground, not a ground
        cs = W.getComputedStyle(n); re = /rgba?\(([\d.]+), ([\d.]+), ([\d.]+)(?:, ([\d.]+))?\)/g;
        while ((m = re.exec(cs.backgroundColor + ' ' + cs.backgroundImage))) {
          if (m[4] !== undefined && +m[4] < 0.6) continue;
          return (0.2126 * m[1] + 0.7152 * m[2] + 0.0722 * m[3]) / 255 < 0.45 ? 'dark' : +m[1] > 200 && +m[3] < 150 && +m[2] < 215 ? 'orange' : 'paper';
        }
        n = n.parentNode;
      }
      return '';
    }
    // ONE LOOK = THE 7 (his words 2026-12-07: «this should be all the font and text»): every display title and every big number/price is lit the
    // same way on every ground (glow-a.css). A title on a light ground gets a night plate (.tg-plate) so the white can read; a number on a light
    // ground that is not on a dark card stays as its section set it (white cannot read there).
    var marks = [], wraps = [], i, k, e, cs, g;
    var T = d.querySelectorAll('.h-hero,.h1,.h2,.fi-title,.ftr-slogan');
    for (i = 0; i < T.length; i++) {
      e = T[i]; if (e.closest('.hero')) continue; cs = W.getComputedStyle(e); g = e.classList.contains('ftr-slogan') ? 'dark' : ground(e);
      if (parseFloat(cs.fontSize) < 22) continue;
      marks.push([e, 'tg' + (g === 'paper' ? ' tg-plate' : '') + (parseFloat(cs.fontSize) < 34 ? ' tg-s' : '')]); wraps.push(e);
    }
    function lightNums(root) {                                       // a section that re-renders its numbers (the home plans, the 5G plans) gets them lit again
      // 1207a: every display number carries the 7 - the 83 tool's digits, the QPower clock/code/steps, the 5G dial; a number on a light
      // ground gets a night chip (.tg-chip, a wrapper) so the white glow can read - never a plain dark or orange display number.
      var N = root.querySelectorAll('.price,.num,.fi-year,.px-d,.qp-clock,.qp-code,.fg-tm,.fg-plan b,#qpower .qp-steps strong,#qpower .qp-panel em'), j, q, x, xs, out = [], small;
      for (j = 0; j < N.length; j++) {
        x = N[j]; if (x.classList.contains('tg-n') || x.classList.contains('tg-nc')) continue; xs = W.getComputedStyle(x);
        small = x.matches('#qpower .qp-steps strong,#qpower .qp-panel em') ? 0 : x.matches('.px-d,.qp-clock,.qp-code,.fg-tm,.fg-plan b') ? 20 : 24;
        if (parseFloat(xs.fontSize) < small || x.closest('.tg-n') || x.closest('.hero') || x.closest('.tg')) continue;
        if (ground(x) === 'paper' && !(x.parentNode && x.parentNode.classList.contains('tg-chip'))) {
          var chip = d.createElement('span'); chip.className = 'tg-chip'; x.parentNode.insertBefore(chip, x); chip.appendChild(x);
        }
        out.push([x, 'tg-n']);
        if (!x.classList.contains('bd-price') && !x.classList.contains('fi-year')) { var kids = x.querySelectorAll('*'); for (q = 0; q < kids.length; q++) out.push([kids[q], 'tg-nc']); }
      }
      return out;
    }
    marks = marks.concat(lightNums(d));
    for (i = 0; i < marks.length; i++) { var cl = marks[i][1].split(' '); for (k = 0; k < cl.length; k++) marks[i][0].classList.add(cl[k]); }
    for (i = 0; i < wraps.length; i++) {                             // the title's own words (its direct text) become .tgw spans; the key word (.o) stays beside them
      var n = wraps[i].firstChild, nx, sp;
      while (n) { nx = n.nextSibling; if (n.nodeType === 3 && /\S/.test(n.nodeValue)) { sp = d.createElement('span'); sp.className = 'tgw'; wraps[i].insertBefore(sp, n); sp.appendChild(n); } n = nx; }
    }
    if (W.MutationObserver) {
      var pend = false, mo = new MutationObserver(function (recs) {   // only new ELEMENTS wake it: a counter ticking its text does not
        var el = false; for (var y = 0; y < recs.length && !el; y++) for (var w = 0; w < recs[y].addedNodes.length; w++) if (recs[y].addedNodes[w].nodeType === 1) { el = true; break; }
        if (!el || pend) return; pend = true;
        W.requestAnimationFrame(function () { pend = false; var L = lightNums(d); for (var z = 0; z < L.length; z++) L[z][0].classList.add(L[z][1]); });
      });
      mo.observe(d.querySelector('main') || d.body, { childList: true, subtree: true });
    }
  }
  function melts() {
    var list = Array.prototype.slice.call(d.querySelectorAll('main > section, body > footer'));
    for (var i = 0; i < list.length - 1; i++) {
      var a = list[i], b = list[i + 1], hex = topColour(b); if (!hex) continue;
      var stage = a.classList.contains('hero') ? a.querySelector('.pin-stage') : null;
      if (stage) { var safe = stage.querySelector('.pin-safe'), hm = d.createElement('i'), pxn = b.classList.contains('px-sec'); hm.className = 'dl-melt dl-melt-b dl-melt-in' + (pxn ? ' dl-melt-short' : ''); hm.style.background = feather(pxn ? '#04304F' : hex, false); stage.insertBefore(hm, safe); }   // the 83 section opens in the hero's own night (its head), so the stage only settles to that one colour
      else melt(a, 'dl-melt-b' + (a.classList.contains('qp') ? ' dl-melt-over' : ''), hex, false, false);
      var bst = b.querySelector('.pin-stage');                     // a pinned scene covers its section: its feather lives inside the stage
      melt(bst || b, 'dl-melt-t' + (b.classList.contains('qp') ? ' dl-melt-over' : ''), hex, true, true);
    }
  }

  var readyQ = [], isReady = false;
  function ready(fn) { if (isReady) { try { fn(); } catch (e) { W.console && console.error(e); } } else readyQ.push(fn); }
  function boot() {
    isReady = true; vw = W.innerWidth; vhv = W.innerHeight;
    reveal(); offscreen(); try { melts(); } catch (e) { /* the grounds stay as they are */ }
    try { litType(); } catch (e) { /* the type stays clean */ }
    for (var i = 0; i < readyQ.length; i++) { try { readyQ[i](); } catch (e) { W.console && console.error(e); } }
    readyQ = []; measure();
  }
  if (d.readyState === 'loading') d.addEventListener('DOMContentLoaded', boot); else setTimeout(boot, 0);

  W.QC = {
    touch: touch, reduced: reduced, still: still, vh: vh, ready: ready, measure: measure,
    pin: function (el, render) { return addScene('pin', el, render); },
    through: function (el, render) { return addScene('through', el, render); },
    play: play, plays: plays,
    frame: function (fn) { subs.push(fn); wake(); },
    loop: loop, inview: inview, reveal: reveal, count: count,
    y: function () { return ey; },
    sfx: function (name, o) { try { if (W.QSound && W.QSound.play) W.QSound.play(name, o); } catch (e) { /* */ } },
    clamp: clamp,
    lerp: function (a, b, t) { return a + (b - a) * t; },
    map: function (v, a, b) { return clamp((v - a) / ((b - a) || 1), 0, 1); },
    ease: {
      out: function (t) { return 1 - M.pow(1 - t, 3); },
      inOut: function (t) { return t < .5 ? 4 * t * t * t : 1 - M.pow(-2 * t + 2, 3) / 2; },
      expo: function (t) { return t >= 1 ? 1 : 1 - M.pow(2, -10 * t); }
    }
  };
})(window);
