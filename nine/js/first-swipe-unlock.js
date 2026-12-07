/* first-swipe-unlock.js - sound on phones with NO opening screen: the visitor's first swipe on the first screen starts it.
   Master copy: Websites\tools\first-swipe-unlock.js. Lifted from the Lumen variant B head script
   (clients\lumen-concept\site-b\index.html), the one Mhamad chose on his iPhone 2026-12-04. LIBRARY: phone-sound-unlock.

   WHY. No phone plays sound before a touch, and a swipe that SCROLLS is not a touch the browser accepts. So until the first
   touch has ended, the PAGE holds the finger (touch-action:none on the first screen + a non-passive touchmove) and moves
   itself under it. The touchend is then a real gesture: sound-unlock.js unlocks the audio inside it, and the page glides on
   with the phone's own momentum curve, in the same direction, as if the swipe had simply scrolled. A tap unlocks without
   scrolling. From the second gesture on, scrolling is the browser's own. No words, no button, no chevron, no cover.

   WIRE IT (4 steps)
   1. It must run before the first touch and before the deferred scripts: paste this file INLINE in a <script> in <head>
      (as Lumen does), or load it there with a plain <script src="..."> - never defer, never async, never at the end.
   2. One style line in <head>, with YOUR first-screen selectors (the hero and anything fixed over it, e.g. the header):
         <style>.fs-on .hero,.fs-on .header{touch-action:none}</style>
      The script puts the class fs-on on <html> while it is armed and takes it off after the first touch.
   3. The sound engine is a global object with ac() = its ONE AudioContext getter (may create it; it is built silently while
      the finger lands, so the lift has nothing heavy left). Its name defaults to AfSound; another name:
         <script>window.__fsEngine='SND'</script>   before this script.
   4. tools\sound-unlock.js is loaded before the engine, and the engine calls it with NO cover:
         SoundUnlock({context:ENGINE.ac, start:ENGINE.start, isOn:ENGINE.wants, cover:null});
      sound-unlock.js listens for every touchend / click / key on the page and unlocks inside it. No intro element, no
      intro.js / intro.css, no su-on class, no hint line.
   Nothing on the page may wait for an "enter" event: with no cover the hero entrance plays from page load.

   IT STANDS ASIDE (the page stays a plain page) when: there is no Web Audio; a tool drives the page (window.__vt =
   smooth.py's clock); the URL has #still or #intro-delay; the sound engine never arrived (checked 60 ms after
   DOMContentLoaded). Desktop: the first click or key is the unlock; the wheel just scrolls.

   CHECK. Phone emulation with touch: one swipe on the first screen -> the page followed the finger and kept gliding,
   navigator.userActivation.hasBeenActive is true, SoundUnlock.instance.state() shows ctx 'running' and started true,
   <html> no longer has fs-on, the next swipe scrolls natively. A tap: sound on, scrollY unchanged, and the tapped button
   still gets its click. The real test: an iPhone with the silent switch on. */
(function (W) {
  var AC = W.AudioContext || W.webkitAudioContext;
  if (!AC || W.__vt || /#still|intro-delay/.test(location.hash)) return;
  var M = Math, D = document, d = D.documentElement, ENG = W.__fsEngine || 'AfSound';
  var armed = true, dead = false, pre = false, id = null, x0 = 0, y0 = 0, s0 = 0, slop = 0, moved = false, S = [], raf = 0, TAU = 500;
  var NP = { capture: true, passive: false }, P = { capture: true, passive: true };
  d.className += ' fs-on';
  function eng() { return W[ENG]; }
  function top() { return W.pageYOffset || d.scrollTop || 0; }
  function lim() { return M.max(0, d.scrollHeight - W.innerHeight); }
  /* every page move is instant: a site with html{scroll-behavior:smooth} would ease each one and lag behind the finger (Meridian, 2026-12-04) */
  function go(y) { try { W.scrollTo({ top: y, left: 0, behavior: 'instant' }); } catch (x) { W.scrollTo(0, y); } }
  function find(l, i) { for (var k = 0; k < l.length; k++) if (l[k].identifier === i) return l[k]; return null; }
  /* an event's own time when it is on the page clock (a late handler must not shorten the swipe), else now */
  function T(e) { var n = performance.now(), t = e.timeStamp; return t > 0 && n - t >= 0 && n - t < 400 ? t : n; }
  function halt() { if (raf) { cancelAnimationFrame(raf); raf = 0; } W.removeEventListener('touchstart', halt, P); W.removeEventListener('wheel', halt, P); W.removeEventListener('keydown', halt, P); }
  function release() {
    if (!armed) return; armed = false; d.classList.remove('fs-on');
    D.removeEventListener('touchstart', ts, P); D.removeEventListener('touchmove', tm, NP);
    D.removeEventListener('touchend', te, P); D.removeEventListener('touchcancel', te, P);
    W.removeEventListener('mousedown', desk, P); W.removeEventListener('keydown', desk, P);
  }
  function desk() { if (dead || eng()) release(); }
  function ts(e) {
    halt(); if (id !== null) return;
    /* a tool panel over the page (the ?mix=1 mixer, data-fs-skip) keeps its own touches: its sliders are never a page swipe */
    if (e.target && e.target.closest && e.target.closest('[data-fs-skip]')) return;
    var t = e.changedTouches[0]; id = t.identifier; x0 = t.clientX; y0 = t.clientY; s0 = top(); moved = false; S = [[T(e), y0]];
    /* the sound engine is built while the finger lands (silent, suspended), so the lift has nothing heavy left: resume and play */
    if (!pre && eng() && eng().ac) { pre = true; try { eng().ac(); } catch (x) { /* */ } }
  }
  function tm(e) {
    if (id === null) return; var t = find(e.touches, id); if (!t) return; var dy = y0 - t.clientY;
    /* inside a tap's own wobble nothing is cancelled (a cancelled touchmove costs the tap its click on an iPhone); past it, the finger is the page's */
    if (!moved) { if (M.abs(dy) < 8 && M.abs(x0 - t.clientX) < 8) return; moved = true; slop = M.max(-8, M.min(8, dy)); }
    if (e.cancelable) e.preventDefault();
    S.push([T(e), t.clientY]); if (S.length > 16) S.shift();
    go(M.max(0, M.min(lim(), s0 + dy - slop)));
  }
  function te(e) {
    if (id === null || !find(e.changedTouches, id)) return; id = null;
    var end = e.type === 'touchend', a = top(), mx = lim(), tE = T(e);
    /* the sound engine is in (or will never come): this touch was the unlock, the page is the browser's again */
    if (end && (dead || eng() || (W.SoundUnlock && W.SoundUnlock.instance))) release();
    if (!moved || !end) return;
    /* the finger's speed over its last 100 ms (px per ms, + = page goes down); a finger that rested before lifting gives none */
    var n = S.length, l = S[n - 1], i = n - 1, v = 0;
    if (tE - l[0] < 90) { while (i > 0 && l[0] - S[i - 1][0] <= 100) i--; if (l[0] - S[i][0] < 12) i = 0; var dt = l[0] - S[i][0]; if (dt > 0) v = (S[i][1] - l[1]) / dt; }
    v = M.max(-6, M.min(6, v)); if (M.abs(v) < .1) return;
    /* the glide: the speed dies off by e every 500 ms - the iPhone's own momentum - on the clock of the lift itself */
    W.addEventListener('touchstart', halt, P); W.addEventListener('wheel', halt, P); W.addEventListener('keydown', halt, P);
    raf = requestAnimationFrame(function f(now) {
      var k = M.exp(-M.max(0, now - tE) / TAU), y = a + v * TAU * (1 - k);
      if (y <= 0 || y >= mx) { go(y <= 0 ? 0 : mx); halt(); return; }
      go(y); if (M.abs(v) * k < .02) { halt(); return; }
      raf = requestAnimationFrame(f);
    });
  }
  D.addEventListener('touchstart', ts, P); D.addEventListener('touchmove', tm, NP); D.addEventListener('touchend', te, P); D.addEventListener('touchcancel', te, P);
  /* desktop: the first click or key is the unlock (sound-unlock.js); the wheel just scrolls */
  W.addEventListener('mousedown', desk, P); W.addEventListener('keydown', desk, P);
  /* the sound files never arrived: nothing to unlock, never hold the page */
  D.addEventListener('DOMContentLoaded', function () { setTimeout(function () { if (!eng()) { dead = true; if (id === null) release(); } }, 60); });
})(window);
