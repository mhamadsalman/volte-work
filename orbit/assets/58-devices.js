/* 58-devices.js - the product stage (two lit cut-outs, one at a time, turning a little with the finger and the scroll), the eSIM photograph's
   drift, the roaming count. All the copy and the facts are in parts/58-devices.html. */
(function (W) {
  'use strict';
  var QC = W.QC, d = document; if (!QC) return;
  if (W.QSound && W.QSound.define) {
    W.QSound.define('dv-pick', function (k, t) { k.osc(t, 'sine', 420, 640, .07, .004, .1, .1); k.noise(t, .02, 'bandpass', 2400, 1800, 1.8, .06, .002); });
    W.QSound.define('dv-set', function (k, t) { k.osc(t + .16, 'sine', 150, 96, .12, .004, .12, .2); });   // the product lands on the floor
  }
  QC.ready(function () {
    var sec = d.getElementById('devices'); if (!sec) return;
    var all = function (s) { return Array.prototype.slice.call(sec.querySelectorAll(s)); };

    /* TIGHT 1207: Router · eSIM · Roaming as three tabs on one screen (a sliding thumb, arrow keys, law 45 sweep) */
    var tabs = all('.dv-tab'), panes = all('.dv-panel'), tl = sec.querySelector('.dv-tabs');
    function tab(key, quiet) {
      tabs.forEach(function (b, i) { var on = b.getAttribute('data-dvt') === key; b.setAttribute('aria-selected', on ? 'true' : 'false'); b.tabIndex = on ? 0 : -1; if (on && tl) tl.style.setProperty('--dv-i', i); });
      panes.forEach(function (p) { p.classList.toggle('dv-on', p.id === 'dv-p-' + key); });
      if (key === 'roam' && cnt && !cntDone && !QC.still && !QC.reduced) { cntDone = true; QC.count(cnt, 230, { dur: 1200 }); }
      QC.measure(); if (!quiet) QC.sfx('dv-pick');
    }
    var cnt = d.getElementById('dv-count'), cntDone = false;
    tabs.forEach(function (b) { b.addEventListener('click', function () { tab(b.getAttribute('data-dvt')); }); });
    if (tl) tl.addEventListener('keydown', function (e) {
      if (e.key !== 'ArrowRight' && e.key !== 'ArrowLeft') return; e.preventDefault();
      var i = tabs.indexOf(d.activeElement); if (i < 0) i = 0; var n = tabs[(i + (e.key === 'ArrowRight' ? 1 : tabs.length - 1)) % tabs.length];
      tab(n.getAttribute('data-dvt')); n.focus();
    });
    if (W.Afford && !QC.still && tabs.length) W.Afford.tap(tabs, { id: 'dv-tabs', ghost: false, gap: 200 });

    /* the picker: one product and one card at a time (the cards share one grid cell, so the page never changes height) */
    var picks = all('.dv-pick'), swaps = all('.dv-obj,.dv-card');
    function show(key, quiet) {
      var i;
      for (i = 0; i < picks.length; i++) { var on = picks[i].getAttribute('data-dv') === key; picks[i].classList.toggle('dv-on', on); picks[i].setAttribute('aria-pressed', on ? 'true' : 'false'); }
      for (i = 0; i < swaps.length; i++) swaps[i].classList.toggle('dv-on', swaps[i].getAttribute('data-dv') === key);
      if (!quiet) { QC.sfx('dv-pick'); QC.sfx('dv-set'); }
    }
    picks.forEach(function (b) { b.addEventListener('click', function () { if (!b.classList.contains('dv-on')) show(b.getAttribute('data-dv')); }); });
    if (W.Afford && !QC.still) W.Afford.tap(picks, { id: 'dv-picks', ghost: false, gap: 190 });

    /* the turn: a few degrees from the scroll (through the engine) plus a few from the finger or the mouse over the stage. Transform only. */
    var floor = sec.querySelector('.dv-floor'), turn = sec.querySelector('.dv-turn'), pool = sec.querySelector('.dv-pool'), show1 = sec.querySelector('.dv-show');
    var sy = 0, fx = 0;
    function place() { turn.style.transform = 'perspective(900px) rotateY(' + (sy + fx).toFixed(2) + 'deg)'; }
    if (floor && turn && !QC.reduced && !QC.still) {
      QC.through(show1, function (p) {
        sy = (p - .5) * -16; place();
        if (pool) pool.style.transform = 'translate3d(' + ((p - .5) * 26).toFixed(1) + 'px,0,0)';
      });
      var w = 0, x0 = 0;
      floor.addEventListener('pointerenter', function () { var r = floor.getBoundingClientRect(); w = r.width; x0 = r.left; });
      floor.addEventListener('pointerdown', function () { var r = floor.getBoundingClientRect(); w = r.width; x0 = r.left; });
      floor.addEventListener('pointermove', function (e) { if (!w) return; fx = ((e.clientX - x0) / w - .5) * 22; place(); });
      var rest = function () { fx = 0; turn.style.transition = 'transform .8s cubic-bezier(.16,1,.3,1)'; place(); setTimeout(function () { turn.style.transition = ''; }, 820); };
      floor.addEventListener('pointerleave', rest); floor.addEventListener('pointercancel', rest); floor.addEventListener('pointerup', function (e) { if (e.pointerType !== 'mouse') rest(); });
      /* law 45 (Afford): the product turns by itself once (so it reads as a thing, not a photo), then a ghost fingertip drags across the floor and it follows */
      if (W.Afford) W.Afford.demo(floor, {
        id: 'dv-turn', duration: 2000, play: function (p, k) { fx = Math.sin(k * Math.PI * 2) * 11; place(); },
        hint: 'drag', loops: 2, travel: 1100, label: 'Drag to turn', labelAt: [.5, .84], onEnd: rest,
        path: function (t, host) { var r = host.getBoundingClientRect(), f = .28 + .44 * t; fx = (f - .5) * 22; place(); return { x: f * r.width, y: .6 * r.height }; }
      });
    }

    /* the eSIM photograph drifts behind its pane */
    var esim = sec.querySelector('.dv-esim'), eimg = sec.querySelector('.dv-esim-img'), ring = sec.querySelector('.dv-ring');
    if (esim && eimg && !QC.reduced && !QC.still) QC.through(esim, function (p) { eimg.style.transform = 'translate3d(0,' + ((p - .5) * 40).toFixed(1) + 'px,0)'; });
    if (ring && !QC.reduced && !QC.still) QC.through(ring.parentNode, function (p) { ring.style.transform = 'translate3d(0,' + ((p - .5) * -60).toFixed(1) + 'px,0)'; });

    /* 230: Orbit's own number, counted once when it is seen */
    var n = null;                                           // 1207: counted when the Roaming tab opens (above)
    if (n && !QC.still && !QC.reduced) {
      var done = false;
      QC.inview(n, function (v) { if (v && !done) { done = true; QC.count(n, 230, { dur: 1500 }); } }, '0px 0px -12% 0px');
    }
  });
})(window);
