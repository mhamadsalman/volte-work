/* 62-tariffs.js - the Pre-paid / Post-paid switch, the day bars and the caller's drift. All the copy and the rates are in parts/62-tariffs.html. */
(function (W) {
  'use strict';
  var QC = W.QC, d = document; if (!QC) return;
  if (W.QSound && W.QSound.define) {
    W.QSound.define('tf-flip', function (k, t) { k.noise(t, .03, 'bandpass', 1500, 2600, 1.6, .09, .004); k.osc(t + .012, 'sine', 560, 700, .06, .005, .08, .1); });
  }
  QC.ready(function () {
    var sec = d.getElementById('tariffs'); if (!sec) return;
    var sw = d.getElementById('tf-switch'), tabs = sec.querySelectorAll('.tf-tab'), panels = sec.querySelectorAll('.tf-panel');
    function show(key, quiet) {
      for (var i = 0; i < tabs.length; i++) {
        var on = tabs[i].getAttribute('data-tf') === key;
        tabs[i].setAttribute('aria-selected', on ? 'true' : 'false'); tabs[i].tabIndex = on ? 0 : -1;
        if (on) sw.style.setProperty('--tf-i', i);
      }
      for (var j = 0; j < panels.length; j++) panels[j].classList.toggle('tf-on', panels[j].id === 'tf-' + key);
      QC.measure();                                         // the page changed height: every scene below re-measures
      if (!quiet) QC.sfx('tf-flip');
    }
    for (var i = 0; i < tabs.length; i++) (function (b) { b.addEventListener('click', function () { show(b.getAttribute('data-tf')); }); })(tabs[i]);
    if (W.Afford && !QC.still) W.Afford.tap(tabs, { id: 'tf-tabs', ghost: false, gap: 200 });   // law 45: the two tabs read as buttons
    sw.addEventListener('keydown', function (e) {
      if (e.key !== 'ArrowRight' && e.key !== 'ArrowLeft') return;
      e.preventDefault();
      var cur = sec.querySelector('.tf-tab[aria-selected="true"]'), nx = cur === tabs[0] ? tabs[1] : tabs[0];
      show(nx.getAttribute('data-tf')); nx.focus();
    });
    /* depth: the caller drifts inside his circle (transform only) */
    var shot = sec.querySelector('.tf-shot'), pic = shot && shot.querySelector('img');
    if (pic && !QC.reduced) QC.through(shot, function (p) { pic.style.transform = 'translate3d(0,' + ((p - .5) * 30).toFixed(1) + 'px,0)'; });
    /* the day bars fill once, when they are seen */
    var hours = sec.querySelector('.tf-hours');
    if (hours) {
      if (QC.still || QC.reduced) hours.classList.add('tf-seen');
      else QC.inview(hours, function (v) { if (v) hours.classList.add('tf-seen'); }, '0px 0px -12% 0px');
    }
  });
})(window);
