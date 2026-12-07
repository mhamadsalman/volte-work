/* 34-home.js - home internet. The visitor picks a kind (MAX, LUX, QFiber, Wi-Max) and a speed: the photographed room gets brighter.
   The light is a picture of "more speed, more of the home online" (light level = the plan's speed step, 1..8); every number is Orbit's own.
   ALL THE COPY AND EVERY PRICE IS IN THIS ONE BLOCK (sources: orbit.com/mobile-broadband-plans, /qfiber, /wimax; see _reports\facts-34-home.md). */
(function (W) {
  'use strict';
  var DATA = {
    tiersLabel: 'Speed in Mbps',
    pre: 'Prepaid', post: 'Postpaid',
    app: { ios: '#', android: '#' },
    fams: {
      max: {
        kick: '4G+ broadband · MAX plans', start: 2,
        note: 'Buy it in the Orbit app or at your nearest customer care centre.',
        acts: [['app-ios', 'Get it in the Orbit app'], ['app-android', 'Google Play'], ['#', 'On orbit.com']],
        tiers: [
          { s: '3', lv: 2, data: '150GB', pre: '1,500' }, { s: '4', lv: 3, data: '250GB', pre: '1,900' }, { s: '5', lv: 4, data: '600GB', pre: '2,280' },
          { s: '6', lv: 5, data: '700GB', pre: '2,755' }, { s: '7', lv: 6, data: '800GB', pre: '3,325' }, { s: '8', lv: 7, data: '900GB', pre: '4,275' },
          { s: '10', lv: 8, data: '1TB', pre: '5,200' }
        ],
        chips: ['{data} of data', 'Valid for 30 days']
      },
      lux: {
        kick: '4G+ broadband · LUX plans', start: 3,
        note: 'Prepaid or postpaid. Buy it in the Orbit app or at your nearest customer care centre.',
        acts: [['app-ios', 'Get it in the Orbit app'], ['app-android', 'Google Play'], ['#', 'On orbit.com']],
        tiers: [
          { s: '2', lv: 1, pre: '3,800', post: '4,000' }, { s: '3', lv: 2, pre: '4,560', post: '4,800' }, { s: '4', lv: 3, pre: '5,510', post: '5,800' },
          { s: '5', lv: 4, pre: '6,650', post: '7,000' }, { s: '6', lv: 5, pre: '8,550', post: '9,000' },
          { s: '∞', word: 'Unlimited', say: 'Unlimited speed', lv: 8, pre: '10,500', post: '11,000' }
        ],
        chips: ['Unlimited data', 'Valid for 30 days']
      },
      fiber: {
        kick: 'QFiber · fibre to the home', lv: 8,
        big: '10 to 150', unit: 'Mbps',
        line: 'Pure fibre-optic cable. Plans from 10 to 150 Mbps.',
        chips: ['Free site survey', 'First month on Orbit: 30 days of 20Mbps'],
        prices: [['Installation from', '5,000']],
        note: 'For homes, SMEs and corporate offices. Call the QFiber line and Orbit surveys your place at no cost.',
        acts: [['tel:145', 'Call 145'], ['#contact', ''], ['#', 'On orbit.com']]
      },
      wimax: {
        kick: 'Wi-Max · long-distance broadband', lv: 6,
        word: 'Long distance.',
        line: 'High-speed internet that reaches over long distances.',
        chips: ['A larger bandwidth', '4G+ internet speeds'],
        note: 'Pay for it in the Orbit app. For more, call customer care.',
        acts: [['tel:111', 'Call 111'], ['app-ios', 'Orbit app'], ['#', 'On orbit.com']]
      }
    }
  };

  var d = document, sec = d.getElementById('home'), QC = W.QC;
  if (!sec || !QC) return;
  var $ = function (s) { return sec.querySelector(s); };
  var $$ = function (s) { return Array.prototype.slice.call(sec.querySelectorAll(s)); };

  if (W.QSound && W.QSound.define) {
    W.QSound.define('hm-on', function (k, t, o) { var n = Math.max(1, Math.min(4, (o && o.n) || 1)), f = [659.25, 783.99, 987.77, 1318.5]; for (var i = 0; i < n; i++) k.bell(t + i * .09, f[i], .13, .7, -.3 + i * .2); });
    W.QSound.define('hm-off', function (k, t) { k.osc(t, 'sine', 520, 330, .18, .01, .11, .22); });
    W.QSound.define('hm-link', function (k, t) { k.noise(t, .5, 'bandpass', 700, 4200, 1.2, .07, .2); k.bell(t + .42, 1174.66, .13, .9, .2); });
  }

  QC.ready(function () {
    var scene = $('.hm-scene'), tabs = $$('.hm-tab'), tiersBox = $('.hm-tiers'), kick = $('.hm-kick'), big = $('.hm-big'), rows = $('.hm-rows'), prices = $('.hm-prices'), note = $('.hm-note'), acts = $('.hm-acts');
    if (!scene || !tabs.length) return;
    var fam = 'max', idx = DATA.fams.max.start, level = 0, awake = false, memo = {};

    function setLevel(n) { var prev = level; level = n; scene.style.setProperty('--hm-l', (n / 8).toFixed(3)); scene.style.setProperty('--hm-d', (.6 * (1 - n / 8) * (1 - n / 8)).toFixed(3)); return n - prev; }   // the room's light: 0 (dusk) .. 1 (every lamp on)
    function esc(s) { return String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;'); }
    function act(a, first) {
      var href = a[0] === 'app-ios' ? DATA.app.ios : a[0] === 'app-android' ? DATA.app.android : a[0];
      return '<a class="' + (first ? 'btn btn-primary' : 'hm-lnk') + '" href="' + href + '"' + (href.indexOf('http') === 0 ? ' rel="noopener"' : '') + '>' + esc(a[1]) + '</a>';
    }
    function swap(el) { el.classList.remove('hm-swap'); void el.offsetWidth; el.classList.add('hm-swap'); }
    function tierButtons() {
      var f = DATA.fams[fam], h = '';
      if (!f.tiers) { tiersBox.innerHTML = '<p class="hm-tiers-facts">' + esc(f.line) + '</p>'; return; }
      h = '<p class="hm-tiers-l">' + esc(DATA.tiersLabel) + '</p><div class="hm-tiers-r">';
      for (var i = 0; i < f.tiers.length; i++) h += '<button class="hm-tier' + (i === idx ? ' hm-sel' : i < idx ? ' hm-under' : '') + '" type="button" data-i="' + i + '" data-quiet aria-pressed="' + (i === idx) + '" aria-label="' + esc(f.tiers[i].say || (f.tiers[i].s + ' Mbps')) + '">' + esc(f.tiers[i].s) + '</button>';
      tiersBox.innerHTML = h + '</div>';
    }
    function panel() {
      var f = DATA.fams[fam], t = f.tiers ? f.tiers[idx] : null, i, h;
      kick.textContent = f.kick;
      var word = t ? t.word : f.word;
      big.classList.toggle('hm-word', !!word); big.classList.toggle('hm-range', !word && !t); big.parentNode.classList.toggle('hm-stack', !t);
      big.innerHTML = word ? esc(word) : esc(t ? t.s : f.big) + '<small>' + esc(f.unit || 'Mbps') + '</small>';
      for (h = '', i = 0; i < f.chips.length; i++) h += '<li>' + esc(f.chips[i].replace('{data}', t && t.data || '')) + '</li>';
      rows.innerHTML = h;
      var pr = t ? [[DATA.pre, t.pre]].concat(t.post ? [[DATA.post, t.post]] : []) : (f.prices || []);
      for (h = '', i = 0; i < pr.length; i++) h += '<span class="hm-pr hm-pr-' + (i + 1) + '"><i>' + esc(pr[i][0]) + '</i><span class="price"><small>D</small>' + esc(pr[i][1]) + '</span></span>';
      prices.innerHTML = h;
      note.textContent = f.note;
      for (h = '', i = 0; i < f.acts.length; i++) h += act(f.acts[i], i === 0);
      acts.innerHTML = h;
    }
    function show(sound) {
      var f = DATA.fams[fam], lv = f.tiers ? f.tiers[idx].lv : f.lv;
      panel();
      if (!awake) return;                                   // the room wakes the first time it is seen
      var diff = setLevel(lv);
      if (sound === 'fam' && (fam === 'fiber' || fam === 'wimax')) QC.sfx('hm-link');
      else if (sound) QC.sfx(diff >= 0 ? 'hm-on' : 'hm-off', { n: Math.max(1, Math.min(4, diff)) });
    }

    for (var i = 0; i < tabs.length; i++) (function (b) {
      b.addEventListener('click', function () {
        var f = b.getAttribute('data-fam'); if (f === fam) return;
        if (DATA.fams[fam].tiers) memo[fam] = idx;
        fam = f; idx = DATA.fams[f].tiers ? (memo[f] != null ? memo[f] : DATA.fams[f].start) : 0;
        for (var j = 0; j < tabs.length; j++) { var on = tabs[j] === b; tabs[j].classList.toggle('hm-sel', on); tabs[j].setAttribute('aria-selected', on ? 'true' : 'false'); }
        tierButtons(); show('fam'); swap(big); swap(prices);
        if (QC.measure) QC.measure();
      });
    })(tabs[i]);
    tiersBox.addEventListener('click', function (ev) {
      var b = ev.target.closest ? ev.target.closest('.hm-tier') : null; if (!b) return;
      var n = +b.getAttribute('data-i'); if (n === idx) return;
      idx = n;
      var all = tiersBox.querySelectorAll('.hm-tier');
      for (var j = 0; j < all.length; j++) { all[j].classList.toggle('hm-sel', j === idx); all[j].classList.toggle('hm-under', j < idx); all[j].setAttribute('aria-pressed', j === idx ? 'true' : 'false'); }
      show('tier'); swap(big); swap(prices);
    });

    tierButtons(); show();
    if (QC.still || QC.reduced) { awake = true; setLevel(DATA.fams[fam].tiers[idx].lv); }
    else QC.inview($('.hm-shot'), function (v) { if (v && !awake) { awake = true; show('tier'); } }, '0px 0px -30% 0px');

    /* THE SITE TELLS YOU WHAT TO DO (law 45, Afford): the speed dots step once by themselves (the number, the price and the room's light change), then a
       ghost fingertip taps the next one; the four kinds get one sweep. The first touch on the pane ends it. */
    if (W.Afford && !QC.still) {
      var hFrom = idx, tierBtn = function (i) { return tiersBox.querySelector('.hm-tier[data-i="' + i + '"]'); };
      W.Afford.demo(tiersBox, {
        id: 'hm-tiers', touch: $('.hm-pick'), when: function () { return awake && !!tierBtn(0); },
        steps: [function () { hFrom = idx; var b = tierBtn(idx + 1) || tierBtn(idx - 1); if (b) b.click(); }, function () { var b = tierBtn(hFrom); if (b) b.click(); }], stepGap: 1250, hintDelay: 400,
        hint: 'tap', loops: 2, label: 'Tap a speed', labelAt: [.77, -.07],
        path: function (t, host) { var b = tierBtn(hFrom + 1) || tierBtn(hFrom - 1) || host, r = host.getBoundingClientRect(), q = b.getBoundingClientRect(); return { x: q.left - r.left + q.width / 2, y: q.top - r.top + q.height / 2 }; }
      });
      W.Afford.tap(tabs, { id: 'hm-tabs', ghost: false, gap: 170 });
    }

    /* depth: the room drifts slowly, the near lights faster (transform only, through the engine) */
    var photo = $('.hm-photo'), bokeh = $('.hm-bokeh');
    if (photo && bokeh && !QC.reduced && !QC.still) QC.through(scene, function (p) {
      var y = p - .5;
      photo.style.transform = 'translate3d(0,' + (y * 44).toFixed(1) + 'px,0)';
      bokeh.style.transform = 'translate3d(0,' + (y * -70).toFixed(1) + 'px,0)';
    });
  });
})(window);
