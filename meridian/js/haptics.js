/* haptics.js - a soft vibration on key taps (Android). Plain script, no build. Master copy: Websites\tools\haptics.js
   (copy it into the site as js/haptics.js; LIBRARY page: haptic-touch). Model: Meridian Mix 1205d / White 1205z.

   WHAT IT DOES
   - navigator.vibrate where it exists (Android Chrome, Samsung Internet). iPhone Safari has no vibrate: every call is a silent no-op.
   - Patterns: Haptics.tap() 8 ms (buttons, FAQ, nav) · Haptics.cta() 12 ms (the main call, WhatsApp, submit) · Haptics.ok() [10,40,10]
     (a success: the form sent). Each returns true when it buzzed.
   - Never on scroll: bind() listens to click (a scroll never fires one), never to touchstart/pointerdown.
   - Off with prefers-reduced-motion. At most one buzz every 120 ms (ok() may follow a cta() of the same press: it waits out the gap).
   - Only after the first-swipe unlock: nothing until the page has had a real user activation and <html> no longer has fs-on.
   - Pair it with the tap sounds: bind() with the SAME selectors the sound engine uses for its taps (sound on pointerdown, the buzz
     on the click of the same press).

   THE HOOK (after the page's own script, or at the end of <body>):
      <script src="js/haptics.js"></script>
      Haptics.bind({cta: '.btn.cu,.wa,.callf', tap: '.btn,.ask,summary,.nav a,.mnav a', skip: '[type=submit]'});
      // in the form's submit handler: valid -> Haptics.ok(); invalid -> Haptics.tap()
   API (stable, shared with other sites): Haptics.tap() · Haptics.cta() · Haptics.ok() · Haptics.bind({cta,tap,skip}) · Haptics.can
*/
(function () {
  'use strict';
  if (window.Haptics) return;
  var can = typeof navigator.vibrate === 'function';
  var RM = window.matchMedia ? matchMedia('(prefers-reduced-motion: reduce)') : {matches: false};
  var last = -1e9, held = 0;
  function unlocked() {
    var ua = navigator.userActivation;
    if (ua && !ua.hasBeenActive) return false;
    return !document.documentElement.classList.contains('fs-on');
  }
  function buzz(p, wait) {
    if (!can || RM.matches || !unlocked()) return false;
    var now = performance.now(), gap = now - last;
    if (gap < 120) {
      if (!wait) return false;
      clearTimeout(held); held = setTimeout(function () { buzz(p, false); }, 120 - gap + 1); return false;
    }
    last = now;
    try { return !!navigator.vibrate(p); } catch (e) { return false; }
  }
  var H = {
    can: can,
    tap: function () { return buzz(8); },
    cta: function () { return buzz(12); },
    ok: function () { return buzz([10, 40, 10], true); },
    bind: function (o) {
      o = o || {};
      document.addEventListener('click', function (e) {
        var el = e.target && e.target.closest ? e.target : null;
        if (!el) return;
        if (o.skip && el.closest(o.skip)) return;
        if (o.cta && el.closest(o.cta)) H.cta();
        else if (o.tap && el.closest(o.tap)) H.tap();
      }, true);
    }
  };
  window.Haptics = H;
})();
