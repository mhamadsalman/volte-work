/* NINE NEWS LINE (2026-12-06): the club's comedy ticker. A thin line slides across the top for ~30 s, hides, and comes back every few
   minutes while the page is open (and on every new visit). The lines are written ONLY by the owner and his brother on the desk
   (/staff > News) - nothing is written here: no active line (or no /news on the worker yet) = no ticker at all.
   Tap it = gone for this visit (sessionStorage). prefers-reduced-motion = no sliding, one line at a time, still. */
(function (W) {
  'use strict';
  var D = W.document, API = (/[?&]api=local/.test(location.search) ? 'http://127.0.0.1:' + ((/[?&]port=(\d+)/.exec(location.search) || [0, 8795])[1]) : '#');
  var LBL = { winners: 'Winners', fun: 'Breaking', offer: 'Offer', notice: 'Notice', news: '' };
  var SHOW = 30000, EVERY = 4 * 60000, FIRST = 3500, SPEED = 55, OFF = 'ninenewsoff';
  var RM = W.matchMedia && W.matchMedia('(prefers-reduced-motion: reduce)').matches;
  var el = null, hideT = 0, rotT = 0, last = 0, busy = false;
  function off() { try { return sessionStorage.getItem(OFF) === '1'; } catch (e) { return false; } }
  function lines() {
    var ctl = W.AbortController ? new AbortController() : null, to = setTimeout(function () { if (ctl) ctl.abort(); }, 8000);
    return fetch(API + '/news', ctl ? { signal: ctl.signal } : {}).then(function (r) { clearTimeout(to); return r.ok ? r.json() : null; })
      .then(function (j) { return j && j.lines ? j.lines.map(function (l) { var t = String(l.text || '').trim(); return t ? { t: t, k: LBL[l.kind] || '' } : null; }).filter(Boolean) : []; })
      .catch(function () { clearTimeout(to); return []; });
  }
  function build() {
    el = D.createElement('div'); el.className = 'tkr'; el.id = 'tkr'; el.setAttribute('role', 'region'); el.setAttribute('aria-label', 'Nine news'); el.hidden = true;
    el.innerHTML = '<span class="tkb" aria-hidden="true">Nine News</span><div class="tkv"><div class="tkt"></div></div><button type="button" class="tkx" data-quiet aria-label="Hide the news line for this visit">&times;</button>';
    el.addEventListener('click', function () { try { sessionStorage.setItem(OFF, '1'); } catch (e) { /* */ } hide(); });
    D.body.appendChild(el);
  }
  function seg(x) { var s = D.createElement('span'); if (x.k) { var b = D.createElement('b'); b.className = 'tkk'; b.textContent = x.k; s.appendChild(b); s.appendChild(D.createTextNode(' ')); } s.appendChild(D.createTextNode(x.t)); return s; }
  function fill(L) {
    var t = el.querySelector('.tkt'); t.textContent = ''; t.style.animation = 'none'; clearInterval(rotT);
    if (RM) {                                                                   // still: one line at a time
      var i = 0; t.appendChild(seg(L[0]));
      if (L.length > 1) rotT = setInterval(function () { i = (i + 1) % L.length; t.textContent = ''; t.appendChild(seg(L[i])); }, 7000);
      return;
    }
    var run = function () { L.forEach(function (x) { t.appendChild(seg(x)); }); };
    run(); var w = t.scrollWidth, vw = el.querySelector('.tkv').clientWidth || W.innerWidth;
    var reps = 1; while (w * reps < vw && reps < 8) { run(); reps++; }        // one copy is at least a screen wide
    run(); for (var k = 1; k < reps; k++) run();                                // the second copy: the loop never shows a seam
    void t.offsetWidth; t.style.animation = 'tkr ' + Math.max(12, (w * reps) / SPEED).toFixed(1) + 's linear infinite';
  }
  function show() {
    if (busy || off() || D.hidden) return; busy = true;
    lines().then(function (L) {
      busy = false; if (!L.length || off()) return;
      if (!el) build(); last = Date.now();
      el.hidden = false; fill(L);
      requestAnimationFrame(function () { el.classList.add('on'); D.documentElement.classList.add('tk'); });
      clearTimeout(hideT); hideT = setTimeout(hide, SHOW);
    });
  }
  function hide() {
    clearTimeout(hideT); clearInterval(rotT); if (!el) return;
    el.classList.remove('on'); D.documentElement.classList.remove('tk');
    setTimeout(function () { if (!el.classList.contains('on')) { el.hidden = true; el.querySelector('.tkt').style.animation = 'none'; } }, 450);
  }
  function tick() { if (!D.hidden && !off() && Date.now() - last >= EVERY && !(el && el.classList.contains('on'))) show(); }
  function start() {
    if (!W.fetch || off()) return;
    setTimeout(show, FIRST);
    setInterval(tick, 20000);
    D.addEventListener('visibilitychange', function () { if (D.hidden) hide(); else tick(); });
  }
  if (D.readyState === 'loading') D.addEventListener('DOMContentLoaded', start); else start();
})(window);
