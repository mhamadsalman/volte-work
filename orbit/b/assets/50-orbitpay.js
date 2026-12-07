/* 50-orbitpay.js (TIGHT 1207) - the app + Orbitpay section: the app screen drifts a little in its pool of light (transform only).
   Everything else is in parts/50-orbitpay.html; the details open in the bottom sheet (86-sheet.js). The old script: _cut\1207\orig\50-orbitpay.js */
(function (W) {
  'use strict';
  var QC = W.QC, d = document; if (!QC) return;
  QC.ready(function () {
    var sec = d.getElementById('orbitpay'); if (!sec) return;
    var ph = sec.querySelector('.am-pool'), hero = sec.querySelector('.am-hero');
    if (ph && hero && !QC.reduced && !QC.still && QC.through) QC.through(hero, function (p) { ph.style.transform = 'translate3d(0,' + ((p - .5) * -24).toFixed(1) + 'px,0) translateX(-50%)'; });
  });
})(window);
