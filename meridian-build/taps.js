/* taps.js - the tap counter: how many people visited a client's site and tapped WhatsApp, Call, Directions, Book.
   His words: «we bring back ROI». AI made the look cheap for everyone; the proven result is what stays sellable, and the
   monthly care fee promises "one line every month - how many people visited and tapped WhatsApp" (PRICING.md).

   USE (never by hand - the install command writes the tag and copies this file next to the page):
     python tools\proof.py install <site folder> --site <client-id>       one <script> before </body>, idempotent
   The tag it writes:  <script src="taps.js" data-site="azure" data-endpoint="https://taps.<sub>.workers.dev/t" defer></script>
   Custom buttons that open WhatsApp from a script (no <a href>):  window.taps && taps('whatsapp')   (call|directions|book)
   A link the auto-detect misses or gets wrong:  <a data-taps="book" ...>   ·   data-taps="no" = never counted

   WHAT IT COUNTS (one event each, nothing else):
     visit   a page load that did not come from the same site (an arrival)  ·  page   any other page load on the site
     whatsapp  wa.me / api.whatsapp.com / whatsapp:      call  tel:
     directions  google maps / goo.gl/maps / maps.app.goo.gl / apple maps / waze / geo: / OSM directions
     book   booking.com / airbnb / calendly / opentable / a link or button whose words say Book or Reserve
   PRIVACY: no cookies, no localStorage, no ids, no IP or user agent kept (the backend stores only site + day + kind + a
   count); the path is not even sent. Do Not Track and Global Privacy Control = nothing is sent. Bots / headless = nothing.
   SAFE: every line is inside try/catch; a blocked network (the claude.ai artifact viewer, an ad blocker, no data) fails
   silently - the page never breaks, never waits. file:// and localhost send nothing unless the tag has data-dev.
   Backend: tools\taps-worker\ (a free Cloudflare Worker + D1 on his own Cloudflare login). LIBRARY: tap-counter-proof. */
(function (W, D) {
  'use strict';
  try {
    if (W.taps) return;
    var me = D.currentScript || D.querySelector('script[data-site][src*="taps"]');
    if (!me) return;
    var SITE = (me.getAttribute('data-site') || '').toLowerCase();
    var END = me.getAttribute('data-endpoint') || '';
    var DEV = me.hasAttribute('data-dev');
    var N = W.navigator || {};
    var off = !SITE || !END ||
      N.doNotTrack === '1' || W.doNotTrack === '1' || N.msDoNotTrack === '1' || N.globalPrivacyControl === true ||
      (!DEV && (N.webdriver || /bot|crawl|spider|slurp|headless|lighthouse|preview/i.test(N.userAgent || ''))) ||
      (!DEV && (location.protocol === 'file:' || /^(localhost|127\.0\.0\.1|\[::1\])$|\.localhost$|\.test$/.test(location.hostname)));
    var sent = {};
    function send(kind) {
      try {
        if (off) return;
        var now = Date.now();
        if (sent[kind] && now - sent[kind] < 1500) return;     // a double tap is one tap
        sent[kind] = now;
        var body = JSON.stringify({ s: SITE, k: kind });       // text/plain: no CORS preflight, nothing to wait for
        if (N.sendBeacon && N.sendBeacon(END, body)) return;
        if (W.fetch) W.fetch(END, { method: 'POST', body: body, mode: 'no-cors', keepalive: true, credentials: 'omit' })['catch'](function () {});
      } catch (e) { }
    }
    var KINDS = { whatsapp: 1, call: 1, directions: 1, book: 1 };
    W.taps = function (kind) { if (KINDS[kind]) send(kind); };

    function kindOf(el) {
      var t = el.getAttribute('data-taps');
      if (t) return KINDS[t] ? t : '';
      var h = (el.getAttribute('href') || '').trim().toLowerCase();
      if (h) {
        if (/^(https?:)?\/\/(wa\.me|api\.whatsapp\.com|web\.whatsapp\.com|chat\.whatsapp\.com)\b|^whatsapp:/.test(h)) return 'whatsapp';
        if (/^tel:/.test(h)) return 'call';
        if (/^geo:|^maps:|(google\.[a-z.]+\/maps|maps\.google\.|goo\.gl\/maps|maps\.app\.goo\.gl|maps\.apple\.com|waze\.com|openstreetmap\.org\/directions|bing\.com\/maps)/.test(h)) return 'directions';
        if (/(booking\.com|airbnb\.|calendly\.com|opentable\.|sevenrooms\.com|resdiary\.|fresha\.com|setmore\.com|matchpoint\.com\.es)|[\/#?&](book|booking|reserve|reservation)s?\b/.test(h)) return 'book';
      }
      var w = (el.textContent || el.getAttribute('aria-label') || '').replace(/\s+/g, ' ').trim();
      if (w.length && w.length < 40 && /^(book|reserve|réserver|reserver)\b|\b(book now|book a|book your|reserve a|reserve your)\b/i.test(w)) return 'book';
      return '';
    }
    D.addEventListener('click', function (ev) {
      try {
        var el = ev.target && ev.target.closest && ev.target.closest('a[href],button,[data-taps],[role="button"]');
        if (!el || el.getAttribute('data-taps') === 'no') return;
        var k = kindOf(el);
        if (k) send(k);
      } catch (e) { }
    }, true);

    var arrived = true;                                        // an arrival = not referred by this same site
    try { var r = D.referrer; if (r && new URL(r).host === location.host) arrived = false; } catch (e) { }
    send(arrived ? 'visit' : 'page');
  } catch (e) { }
})(window, document);
