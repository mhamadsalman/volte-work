/* NINE food (2026-12-06): Tamo's kitchen.
   - the salad bowls spin only while on screen (the real photos, a slow turn in the kraft bowl)
   - dish films load when near, play only while on screen, pause (never rewind) off screen
   - today's special by the weekday in The coast (GMT): Sunday = breakfast, Saturday = shawarma night
   - «Ask on WhatsApp» opens the site's own WhatsApp sheet with the message written. No prices anywhere. */
(function (W, D) {
  'use strict';
  var WA = '', root = D.documentElement;
  function $(id) { return D.getElementById(id); }
  var sec = $('food'); if (!sec) return;
  var IO = 'IntersectionObserver' in W;

  /* the bowls: spin while seen */
  [$('fdBowls'), $('fdPz')].forEach(function (bowls) {
    if (!bowls) return;
    if (IO) new IntersectionObserver(function (es) { es.forEach(function (en) { bowls.classList.toggle('fdspin-on', en.isIntersecting); }); }, { threshold: 0.05 }).observe(bowls);
    else bowls.classList.add('fdspin-on');
  });

  /* the dish films */
  var vids = [].slice.call(sec.querySelectorAll('video'));
  function load(v) { if (v._ld) return; v._ld = 1; [].forEach.call(v.querySelectorAll('source[data-src]'), function (s) { s.src = s.getAttribute('data-src'); }); v.load(); }
  function play(v) { load(v); var p = v.play(); if (p && p.catch) p.catch(function () { /* autoplay refused: the poster stays */ }); }
  if (IO) {
    var near = new IntersectionObserver(function (es) { es.forEach(function (en) { if (en.isIntersecting) load(en.target); }); }, { rootMargin: '600px 0px' });
    var vis = new IntersectionObserver(function (es) { es.forEach(function (en) { if (en.isIntersecting) play(en.target); else if (!en.target.paused) en.target.pause(); }); }, { threshold: 0.15 });
    vids.forEach(function (v) { near.observe(v); vis.observe(v); });
  } else vids.forEach(play);

  /* today's special - The coast runs on GMT all year */
  var day = new Date().getUTCDay(), h = new Date().getUTCHours();
  var now = $('fdNow');
  [].forEach.call(sec.querySelectorAll('.spc'), function (c) {
    var d = +c.getAttribute('data-day');
    if (d === day) c.classList.add('today');
    if (d === day && c.parentNode.firstElementChild !== c) c.parentNode.insertBefore(c, c.parentNode.firstElementChild);   // today's special first
  });
  if (now) now.innerHTML = day === 0 ? (h < 13 ? 'Today: <b>Sunday breakfast</b>' : 'Today: <b>Sunday</b> · Tamo\'s salad') : day === 6 ? 'Tonight: <b>shawarma night</b>' : 'Today: <b>Tamo\'s salad</b> · ask her';

  /* order / ask: the site's own WhatsApp sheet */
  function ask(item) {
    var msg = item ? 'Hello NINE PADEL CLUB, I would like to ask about ' + item + '. Is it on today?' : 'Hello NINE PADEL CLUB, what is Tamo making today? Which salad and which desserts?';
    var sh = $('sheet'); if (!sh || !$('shGo')) { W.open('#contact' + WA + '?text=' + encodeURIComponent(msg), '_blank'); return; }
    sh.classList.remove('own', 'done', 'mn');
    var eye = D.querySelector('#sheet > .eye'); if (eye && eye.lastChild) eye.lastChild.textContent = 'Food at Nine';
    $('shT').textContent = item ? item.charAt(0).toUpperCase() + item.slice(1) : 'What\'s on today?';
    $('shW').textContent = 'Tamo\'s kitchen · Nine Café'; $('shW').hidden = false;
    $('shM').textContent = msg; $('shM').hidden = false;
    ['shF', 'shOk', 'mine'].forEach(function (id) { if ($(id)) $(id).hidden = true; });
    $('shGo').href = '#contact' + WA + '?text=' + encodeURIComponent(msg);
    if ($('shNote')) $('shNote').textContent = 'Opens WhatsApp with this message to . Or order at the counter.';
    root.classList.add('open');
    if (W.NINESound && W.NINESound.fx) W.NINESound.fx('ding');
  }
  sec.addEventListener('click', function (e) { var b = e.target.closest('.fdo'); if (b) ask(b.getAttribute('data-o')); });
})(window, document);
