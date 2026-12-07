/* NINE WEATHER ON THE DAY PICKER (2026-12-06): the next 7 days at the club (The strip, 13.45 / -16.68) from Open-Meteo (free, no key),
   called from the browser, kept 1 h in localStorage. Each day chip gets a small icon + the day's top temperature; under the chips one calm
   line for the picked day: the evening at the club. Only good news: no rain chances, no "bad day" - a wet day says the covered courts are
   ready. Any failure = nothing shows. */
(function (W) {
  'use strict';
  var D = W.document, KEY = 'ninewx', TTL = 36e5;
  var SRC = 'https://api.open-meteo.com/v1/forecast?latitude=13.45&longitude=-16.68&daily=weather_code,temperature_2m_max&hourly=temperature_2m&timezone=GMT&forecast_days=7';
  var WD = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
  var IC = {
    sun: '<svg viewBox="0 0 24 24" aria-hidden="true"><circle class="wsun" cx="12" cy="12" r="4.2"/><path class="wray" d="M12 2.8v2.4M12 18.8v2.4M2.8 12h2.4M18.8 12h2.4M5.5 5.5l1.7 1.7M16.8 16.8l1.7 1.7M5.5 18.5l1.7-1.7M16.8 7.2l1.7-1.7"/></svg>',
    part: '<svg viewBox="0 0 24 24" aria-hidden="true"><circle class="wsun" cx="9" cy="9" r="3.4"/><path class="wray" d="M9 2.6v1.8M2.6 9h1.8M4.5 4.5l1.3 1.3M13.5 4.5l-1.3 1.3"/><path class="wcl" d="M8.5 19.5h9a3.5 3.5 0 0 0 .3-7 5 5 0 0 0-9.4 1.4 2.8 2.8 0 0 0 .1 5.6z"/></svg>',
    cloud: '<svg viewBox="0 0 24 24" aria-hidden="true"><path class="wcl" d="M7 18.5h10.5a4 4 0 0 0 .3-8 5.6 5.6 0 0 0-10.7 1.7A3.2 3.2 0 0 0 7 18.5z"/></svg>',
    rain: '<svg viewBox="0 0 24 24" aria-hidden="true"><path class="wcl" d="M7 15h10.5a3.8 3.8 0 0 0 .3-7.6 5.4 5.4 0 0 0-10.3 1.6A3 3 0 0 0 7 15z"/><path class="wdr" d="M9 18l-.8 2M13 18l-.8 2M17 18l-.8 2"/></svg>'
  };
  function kind(c) { return c <= 1 ? 'sun' : c === 2 ? 'part' : (c >= 51 && c <= 67) || (c >= 80 && c <= 82) || c >= 95 ? 'rain' : 'cloud'; }
  function iso(i) { return new Date((Math.floor(Date.now() / 864e5) + i) * 864e5).toISOString().slice(0, 10); }
  function get() {
    try { var c = JSON.parse(localStorage.getItem(KEY) || 'null'); if (c && Date.now() - c.t < TTL && c.d && c.d.daily) return Promise.resolve(c.d); } catch (e) { /* */ }
    var ctl = W.AbortController ? new AbortController() : null, to = setTimeout(function () { if (ctl) ctl.abort(); }, 8000);
    return fetch(SRC, ctl ? { signal: ctl.signal } : {}).then(function (r) { clearTimeout(to); return r.ok ? r.json() : null; }).then(function (d) {
      if (d && d.daily && d.daily.time) { try { localStorage.setItem(KEY, JSON.stringify({ t: Date.now(), d: d })); } catch (e) { /* */ } return d; }
      return null;
    });
  }
  function days(d) {                                                          // date -> {k, max, eve}
    var o = {}, H = d.hourly || {}, ht = H.time || [], hv = H.temperature_2m || [];
    d.daily.time.forEach(function (t, i) {
      var c = d.daily.weather_code[i], mx = d.daily.temperature_2m_max[i], ev = null, at = ht.indexOf(t + 'T20:00');
      if (at >= 0 && hv[at] != null) ev = Math.round(hv[at]);
      if (c == null || mx == null) return;
      o[t] = { k: kind(c), max: Math.round(mx), eve: ev };
    });
    return o;
  }
  function note(w) {
    if (w.k === 'rain') return 'Covered courts 2 and 5 ready';
    if (w.eve == null) return w.k === 'sun' ? 'Sunny at the club' : 'Easy padel weather';
    if (w.max >= 34) return 'Evening ' + w.eve + '°, cooler under the floodlights';
    if (w.k === 'sun') return 'Clear evening, ' + w.eve + '° under the floodlights';
    return 'Mild evening, ' + w.eve + '° - easy padel weather';
  }
  function paint(W7) {
    var el = D.getElementById('days'); if (!el) return false;
    var chips = el.querySelectorAll('.chip[data-d]'); if (!chips.length) return false;
    [].forEach.call(chips, function (b) {
      var i = +b.getAttribute('data-d'), w = W7[iso(i)], s = b.querySelector('.wxc');
      if (!w) { if (s) s.remove(); return; }
      if (!s) { s = D.createElement('span'); s.className = 'wxc'; b.appendChild(s); }
      s.className = 'wxc w-' + w.k; s.innerHTML = IC[w.k] + '<span>' + w.max + '°</span>';
    });
    var n = D.getElementById('wxn');
    if (!n) { n = D.createElement('p'); n.id = 'wxn'; n.className = 'wxn'; n.setAttribute('aria-live', 'polite'); n.hidden = true; el.parentNode.insertBefore(n, el.nextSibling); }
    var line = function () {
      var p = el.querySelector('.chip[aria-pressed="true"]'), i = p ? +p.getAttribute('data-d') : 0, t = iso(i), w = W7[t];
      if (!w) { n.hidden = true; return; }
      var day = i === 0 ? 'Today' : i === 1 ? 'Tomorrow' : WD[new Date(t + 'T12:00:00Z').getUTCDay()];
      n.innerHTML = '<span class="wxc w-' + w.k + '">' + IC[w.k] + '</span><span><b>' + day + ' ' + w.max + '°</b>' + note(w) + '</span>';
      n.hidden = false;
    };
    line();
    if (W.MutationObserver) new MutationObserver(line).observe(el, { subtree: true, attributes: true, attributeFilter: ['aria-pressed'] });
    return true;
  }
  function start() {
    if (!W.fetch || !D.getElementById('days')) return;
    get().then(function (d) {
      if (!d) return; var W7 = days(d); if (!Object.keys(W7).length) return;
      var tries = 0; (function go() { if (!paint(W7) && ++tries < 20) setTimeout(go, 300); })();   // the chips are built by site.js
    }).catch(function () { /* silent */ });
  }
  if (D.readyState === 'loading') D.addEventListener('DOMContentLoaded', start); else start();
})(window);
