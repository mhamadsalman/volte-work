/* 86-sheet.js - THE BOTTOM SHEET (one component for every "rest in a sheet", TIGHT 1207). Page-wide (no part of its own).
   Markup, anywhere in a section:
     <button class="sheet-row" type="button" data-sheet="ID"><span>See all</span><i aria-hidden="true"></i></button>
     <div class="sheet" id="ID" role="dialog" aria-modal="true" aria-label="..." hidden>
       <div class="sheet-panel"><i class="sheet-grab" aria-hidden="true"></i>
         <header class="sheet-head"><h3 class="sheet-t">Title</h3><button class="sheet-x" type="button" aria-label="Close">...</button></header>
         <div class="sheet-body"> ... </div></div></div>
   Opens from its row; closes by a drag down (grab, head, or the body when it is scrolled to the top), a tap outside, Esc, or the x.
   Focus-trapped, the page scroll-locked, focus back on the row. On open the sheet moves to <body> (no transformed ancestor can trap a
   position:fixed); on close it goes back to its place, so section scripts that hold references to its insides keep working.
   window.QSheet.open(id) / .close() for scripts. */
(function (W) {
  'use strict';
  var d = document, root = d.documentElement, cur = null, opener = null, home = null, lockY = 0;
  var FOC = 'a[href],button:not([disabled]),input,select,textarea,[tabindex]:not([tabindex="-1"])';

  function lock(on) {
    if (on) { lockY = W.scrollY; root.classList.add('sheet-lock'); }
    else { root.classList.remove('sheet-lock'); }
  }
  function open(id, from) {
    var s = d.getElementById(id); if (!s || cur === s) return;
    if (cur) close(true);
    cur = s; opener = from || d.activeElement;
    home = d.createComment('sheet:' + id); s.parentNode.insertBefore(home, s); d.body.appendChild(s);
    s.hidden = false; lock(true); void s.offsetWidth; s.classList.add('sheet-open');
    if (opener && opener.setAttribute) opener.setAttribute('aria-expanded', 'true');
    var x = s.querySelector('.sheet-x'); setTimeout(function () { try { (x || s.querySelector(FOC) || s).focus({ preventScroll: true }); } catch (e) { /* */ } }, 60);
    if (W.QC && QC.sfx) try { QC.sfx('sheet-up'); } catch (e) { /* */ }
  }
  function close(now) {
    var s = cur; if (!s) return; cur = null;
    var panel = s.querySelector('.sheet-panel'); if (panel) { panel.style.transform = ''; panel.style.transition = ''; }
    s.classList.remove('sheet-open'); lock(false);
    if (opener && opener.setAttribute) opener.setAttribute('aria-expanded', 'false');
    var back = function () { s.hidden = true; if (home && home.parentNode) { home.parentNode.insertBefore(s, home); home.parentNode.removeChild(home); } home = null; };
    if (now) back(); else setTimeout(back, 320);
    try { if (opener && opener.focus) opener.focus({ preventScroll: true }); } catch (e) { /* */ }
    if (root.scrollTop !== lockY && Math.abs(W.scrollY - lockY) > 2) W.scrollTo(0, lockY);
  }

  d.addEventListener('click', function (e) {
    var row = e.target.closest && e.target.closest('[data-sheet]');
    if (row) { e.preventDefault(); open(row.getAttribute('data-sheet'), row); return; }
    if (!cur) return;
    var jump = e.target.closest && e.target.closest('a[href^="#"]');
    if (jump && cur.contains(jump)) { close(true); return; }      // a link to a section: the sheet gets out of the way, the page goes there
    if (e.target === cur || (e.target.closest && e.target.closest('.sheet-x'))) close();
  });
  d.addEventListener('keydown', function (e) {
    if (!cur) return;
    if (e.key === 'Escape') { e.preventDefault(); close(); return; }
    if (e.key !== 'Tab') return;
    var f = [].slice.call(cur.querySelectorAll(FOC)).filter(function (n) { return n.offsetParent !== null; });
    if (!f.length) { e.preventDefault(); return; }
    var a = f[0], z = f[f.length - 1];
    if (e.shiftKey && (d.activeElement === a || !cur.contains(d.activeElement))) { e.preventDefault(); z.focus(); }
    else if (!e.shiftKey && (d.activeElement === z || !cur.contains(d.activeElement))) { e.preventDefault(); a.focus(); }
  });

  /* the drag down: from the grab or the head always; from the body only when it is at its top and the finger moves down */
  var y0 = 0, t0 = 0, dy = 0, drag = false, panel = null;
  d.addEventListener('pointerdown', function (e) {
    if (!cur || e.button > 0) return;
    var p = e.target.closest && e.target.closest('.sheet-panel'); if (!p) return;
    var body = p.querySelector('.sheet-body'), inHead = !!e.target.closest('.sheet-grab,.sheet-head');
    if (!inHead && !(body && body.contains(e.target) && body.scrollTop <= 0)) return;
    if (e.target.closest('a,button:not(.sheet-x)') && !inHead) return;
    panel = p; y0 = e.clientY; t0 = performance.now(); dy = 0; drag = inHead ? 1 : 2;
  }, { passive: true });
  d.addEventListener('pointermove', function (e) {
    if (!drag || !panel) return;
    dy = Math.max(0, e.clientY - y0);
    if (drag === 2 && dy < 8) return;                            // a body touch becomes a drag only once it clearly moves down
    panel.style.transition = 'none'; panel.style.transform = 'translate3d(0,' + dy + 'px,0)';
  }, { passive: true });
  function up() {
    if (!drag || !panel) return;
    var v = dy / Math.max(1, performance.now() - t0), p = panel; drag = false; panel = null;
    if (dy > 110 || (dy > 40 && v > .55)) { p.style.transition = ''; close(); }
    else { p.style.transition = ''; p.style.transform = ''; }
  }
  d.addEventListener('pointerup', up); d.addEventListener('pointercancel', up);

  if (W.QSound && W.QSound.define) W.QSound.define('sheet-up', function (k, t) { k.noise(t, .05, 'bandpass', 900, 2200, 1.2, .05, .004); });
  W.QSheet = { open: open, close: function () { close(); }, current: function () { return cur; } };
})(window);
