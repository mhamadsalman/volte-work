/* NINE demo A - law 45, the site tells you what to do (tools\affordance.js): the idle first screen glides down a little to show
   the page goes on; the day row slides by itself once with a ghost fingertip so people see it moves sideways. */
(function (W) {
  'use strict';
  function go() {
    var A = W.Afford; if (!A) return;
    A.peek({ after: 2600, vh: 0.14, repeat: 6000, until: 'firstScroll' });
    var rail = document.getElementById('days');
    if (rail) A.demo(rail, { play: function (p) { rail.scrollLeft = p * 90; }, duration: 1600, hint: 'drag', from: [0.8, 0.5], to: [0.3, 0.5], label: 'Swipe for more days', loops: 1, id: 'days' });
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', go); else go();
})(window);
