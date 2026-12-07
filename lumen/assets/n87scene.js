/* THE 87 SCENE (2026-12-04) - see n87scene.css. One rAF per frame at most, only while on screen. */
(function () {
  'use strict';
  var d = document, w = window, el = d.getElementById('n87s');
  if (!el) return;
  if (w.matchMedia && w.matchMedia('(prefers-reduced-motion: reduce)').matches) { el.classList.add('lit'); return; }
  var q = function (s) { return el.querySelector(s); };
  var bg = q('.n87s-bg'), num = q('.n87s-num'), badge = q('.n87s-badge'), crew = q('.n87s-people'), cap = q('.n87s-cap');
  el.classList.add('n87s-js');
  var clamp = function (v) { return v < 0 ? 0 : v > 1 ? 1 : v; };
  var seg = function (p, a, b) { return clamp((p - a) / (b - a)); };
  var outC = function (t) { return 1 - Math.pow(1 - t, 3); };
  var back = function (t) { var c = 1.9; t = t - 1; return 1 + (c + 1) * t * t * t + c * t * t; };
  var fx = function (n) { try { if (w.AfSound && w.AfSound.on) w.AfSound.fx(n); } catch (e) { /* */ } };
  var mx = 0, my = 0, tx = 0, ty = 0, lit = false, whooshed = false, queued = false, live = true, first = true;
  function frame(now) {
    queued = false;
    var r = el.getBoundingClientRect(), vh = w.innerHeight || 800;
    // a phone reports its scroll position late while it glides: AfScroll says how far the page really is past it
    var p = clamp((vh - (r.top - (w.AfScroll ? w.AfScroll.ahead(now || performance.now()) : 0))) / (vh * 0.86));
    tx += (mx - tx) * 0.12; ty += (my - ty) * 0.12;
    var a = outC(seg(p, 0, 0.55)), rise = outC(seg(p, 0.12, 0.66)), pop = seg(p, 0.5, 0.8), slide = outC(seg(p, 0.42, 0.75)), capA = seg(p, 0.42, 0.52);
    bg.style.transform = 'translate3d(' + (tx * -6) + 'px,' + ((1 - a) * 4 + ty * -4) + '%,0) scale(' + (1.16 - 0.16 * a) + ')';
    crew.style.transform = 'translate3d(' + (tx * 10) + 'px,' + ((1 - a) * 16 + ty * 6) + '%,0)';
    num.style.transform = 'translate3d(' + (tx * 16) + 'px,' + ((1 - rise) * 118 + ty * 10) + '%,0) scale(' + (0.82 + 0.18 * rise) + ')';
    var b = pop > 0 ? back(pop) : 0;
    badge.style.transform = 'translate3d(' + (tx * 22) + 'px,' + (ty * 14) + 'px,0) rotate(' + ((1 - Math.min(b, 1)) * -10) + 'deg) scale(' + (0.3 + 0.7 * b) + ')';
    badge.style.opacity = clamp(pop * 3);
    cap.style.transform = 'translate3d(' + ((1 - slide) * -60) + '%,0,0)';
    cap.style.opacity = capA;
    if (!whooshed && p > 0.18 && p < 0.6) { whooshed = true; if (!first) fx('whoosh'); }
    if (!lit && rise > 0.97) { lit = true; el.classList.add('lit'); if (!first) setTimeout(function () { fx('chime'); }, 120); }
    first = false;
    if (live && (Math.abs(mx - tx) > 0.002 || Math.abs(my - ty) > 0.002)) kick();
  }
  function kick() { if (!queued) { queued = true; w.requestAnimationFrame(frame); } }
  if ('IntersectionObserver' in w) {
    new IntersectionObserver(function (es) { live = es[0].isIntersecting; if (live) kick(); }, { rootMargin: '120px 0px' }).observe(el);
  }
  w.addEventListener('scroll', function () { if (live) kick(); }, { passive: true });
  if (w.AfScroll) w.AfScroll.on(function () { if (live) kick(); });   // a frame on every frame the page moves
  w.addEventListener('resize', kick, { passive: true });
  if (w.matchMedia && w.matchMedia('(hover: hover) and (pointer: fine)').matches) {
    el.addEventListener('pointermove', function (e) {
      var r = el.getBoundingClientRect(); mx = (e.clientX - r.left) / r.width - 0.5; my = (e.clientY - r.top) / r.height - 0.5; kick();
    });
    el.addEventListener('pointerleave', function () { mx = 0; my = 0; kick(); });
  }
  // pre-decode every layer off the main thread before it scrolls in, so the first frames of the rise never wait on a decode
  var dec = function () { Array.prototype.forEach.call(el.querySelectorAll('img'), function (im) { if (im.decode) im.decode().catch(function () {}); }); };
  if (w.requestIdleCallback) w.requestIdleCallback(dec, { timeout: 2500 }); else setTimeout(dec, 1200);
  kick();
})();
