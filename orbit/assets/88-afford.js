/* 88-afford.js - THE SITE TELLS YOU WHAT TO DO, the page-wide part (law 45; the tool: assets/affordance.js = Websites\tools\affordance.js).
   The sections wire their own controls (20-hero: the nudge, the site opens itself, the landed peek · 32-bundles: the ring + its tabs ·
   34-home: the speed dots + the kinds · 58-devices: the turning product + its picker · 62-tariffs: the switch · 66-firsts (1207: no cards, a sheet) ·
   70-shops: the map dots, Directions, the area heads, the rows' pins). Here: every dial code that is a tel: link (*343#, *363#, 111 ...)
   gets ONE soft ring the first time it is seen, so it reads as a button a thumb can press and not as printed text. Modest: no ghost, no label. */
(function (W) {
  'use strict';
  var QC = W.QC, A = W.Afford, d = document;
  if (!QC || !A || QC.still) return;
  QC.ready(function () {
    var list = d.querySelectorAll('main a.ussd, main a[href^="tel:*"], main a.qp-num, main a.am-code, main a.sh-111, .doors a.dr'), seen = [];
    for (var i = 0; i < list.length; i++) {
      var a = list[i];
      if (seen.indexOf(a) >= 0 || a.closest('.sh-row') || a.closest('[hidden]') || a.closest('.sheet')) continue;   // TIGHT 1207: nothing inside a closed sheet
      seen.push(a);
      A.tap([a], { id: 'code-' + seen.length, ghost: false, share: .95, still: 500 });
    }
  });
})(window);
