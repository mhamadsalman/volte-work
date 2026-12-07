/* 38-bundles.js - THE Q DIAL. A ring the thumb turns to pick a bundle (drag, flick, tap a stop, the two buttons, the arrow keys).
   The centre shows the price in dollars, what you get, the validity and Orbit's real USSD code as a tel: link.
   Only transform / opacity move (the lit arc is one SVG stroke on its own layer); the ring's centre is measured once per gesture. */
(function (W) {
  'use strict';
  var QC = W.QC, d = document, M = Math;
  if (!QC) return;

  /* =====================================================================================================================
     THE COPY AND THE FACTS - one block. Every number is Orbit's own (sources: _reports/facts-38-bundles.md).
     A family goes ON THE DIAL only when every bundle in it has a price, an allowance, a validity and a code.
     Sunu Bundle and Data Fiesta have no validity on orbit.com, so they are listed under the dial and in the full list.
     ===================================================================================================================== */
  var FAMILIES = [
    { key: 'ultimate', tab: 'All-in-one', name: 'Ultimate Bundle', kind: 'Data + minutes + SMS', code: '*343#', then: 'then choose 2',
      note: 'Data, off-net minutes and SMS in one bundle. Also in the Orbit app and at your nearest customer care center.',
      head: ['Price', 'Data', 'Mins (off-net)', 'SMS', 'Valid'],
      items: [
        { price: '75', data: '1GB', mins: '15 Mins', sms: '50 SMS', valid: '7 Days' },
        { price: '150', data: '3GB', mins: '20 Mins', sms: '50 SMS', valid: '14 Days' },
        { price: '250', data: '5GB', mins: '30 Mins', sms: '100 SMS', valid: '14 Days' },
        { price: '500', data: '10GB', mins: '60 Mins', sms: '100 SMS', valid: '21 Days' }
      ] },
    { key: 'unlimited', tab: 'Unlimited', name: 'Unlimited Bundle', kind: 'Unlimited speed and data', code: '*343#', then: 'then choose 3',
      note: 'Orbit: “not capped in speed or data”. You get the full speed of the 4G or 5G network.',
      head: ['Price', 'Data', 'Valid'],
      items: [
        { price: '500', data: 'Unlimited', say: 'Unlimited data', valid: '1 Day' },
        { price: '1,400', data: 'Unlimited', say: 'Unlimited data', valid: '3 Days' },
        { price: '3,300', data: 'Unlimited', say: 'Unlimited data', valid: '7 Days' }
      ] },
    { key: 'the border', tab: 'Roaming', name: 'The border Roaming Pack', kind: 'Your Orbit line in The border', code: '*343#', then: 'then choose 5',
      note: 'Stay connected whenever you’re in The border. The two biggest packs add minutes and SMS.',
      head: ['Price', 'Bundle', 'Valid'],
      items: [
        { price: '45', data: '100MB', valid: '3 Days' },
        { price: '95', data: '500MB', valid: '15 Days' },
        { price: '395', data: '2GB', valid: '15 Days' },
        { price: '995', data: '1GB', mins: '20 Mins', sms: '50 SMS', valid: '15 Days' },
        { price: '1,995', data: '3GB', mins: '30 Mins', sms: '75 SMS', valid: '30 Days' }
      ] },
    { key: 'sunu', name: 'Sunu Bundle', kind: 'Mobile data bundles', code: '*303#', then: 'then reply 1',
      items: [
        { price: '7.5', data: '20MB' }, { price: '9', data: '40MB' }, { price: '18', data: '80MB' }, { price: '24', data: '100MB' },
        { price: '30', data: '150MB' }, { price: '40', data: '200MB' }, { price: '48', data: '250MB' }, { price: '53', data: '300MB' },
        { price: '55', data: '500MB' }, { price: '60', data: '750MB' }, { price: '65', data: '1GB' }, { price: '75', data: '1.5GB' },
        { price: '150', data: '3GB' }, { price: '220', data: '4GB' }, { price: '250', data: '5GB' }, { price: '400', data: '8GB' },
        { price: '500', data: '10GB' }, { price: '650', data: '13GB' }, { price: '750', data: '15GB' }, { price: '1,250', data: '25GB' }
      ] },
    { key: 'fiesta', name: 'Data Fiesta', kind: 'Social media bundles', code: '*343#', then: 'then choose 1',
      foot: 'For Facebook, WhatsApp, Instagram, TikTok, Snapchat, Telegram and X.',
      items: [ { price: '10', data: '50MB' }, { price: '40', data: '400MB' }, { price: '100', data: '1.2GB' } ] }
  ];
  var COPY = {
    cur: 'D',                                             // Orbit writes dollars as D75, D1,400
    valid: 'Valid ',
    dial: 'Dial ',
    app: 'Or buy it in the Orbit app.',
    noValid: 'Validity is not listed on orbit.com.',
    to: ' to ',
    forD: ' for ',
    open: 'See every bundle', close: 'Hide the list',
    start: 1                                              // the stop each family opens on (the second one, so the arc is lit)
  };
  /* ===================================================================================================================== */

  function esc(s) { return String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;'); }
  function tel(code) { return 'tel:' + code.replace(/#/g, '%23'); }
  function gets(it, list) { var a = [list ? it.data : (it.say || it.data)]; if (it.mins) a.push(it.mins); if (it.sms) a.push(it.sms); return a.join(' + '); }
  function complete(f) { if (!f.code || !f.items.length) return false; for (var i = 0; i < f.items.length; i++) { var t = f.items[i]; if (!t.price || !t.data || !t.valid) return false; } return true; }
  var DIAL = FAMILIES.filter(complete), REST = FAMILIES.filter(function (f) { return !complete(f); });

  if (W.QSound && W.QSound.define) {
    W.QSound.define('bd-tick', function (k, t) { k.noise(t, .014, 'bandpass', 3000, 2200, 2.6, .2, .001); k.osc(t, 'sine', 1240, 900, .03, .002, .06, .05); });
    W.QSound.define('bd-fam', function (k, t) { k.osc(t, 'sine', 520, 600, .08, .008, .09, .13); k.osc(t + .075, 'sine', 780, 860, .08, .008, .07, .16); k.noise(t, .05, 'highpass', 5200, 7400, .7, .03, .01); });
  }

  QC.ready(function () {
    var sec = d.getElementById('bundles'); if (!sec || !DIAL.length) return;
    var $ = function (id) { return d.getElementById(id); };
    var dial = $('bd-dial'), band = $('bd-band'), lens = $('bd-lens'), tabs = $('bd-tabs');
    var arm = sec.querySelector('.bd-arm'), knob = sec.querySelector('.bd-knob'), bead = sec.querySelector('.bd-bead');
    var arc = sec.querySelector('.bd-arc'), glow = sec.querySelector('.bd-arc-glow'), arcSvg = sec.querySelector('.bd-svg-arc');
    var gTicks = sec.querySelector('.bd-ticks'), gStops = sec.querySelector('.bd-stops'), track = sec.querySelector('.bd-track');
    var eKick = $('bd-kicker'), eNum = $('bd-num'), eGets = $('bd-gets'), eValid = $('bd-valid'), eUssd = $('bd-ussd'), eCode = $('bd-code');
    var eHow = $('bd-how'), eNote = $('bd-note'), bPrev = $('bd-prev'), bNext = $('bd-next');
    var eSr = $('bd-sr'), srT = 0;
    var NS = 'http://www.w3.org/2000/svg';
    var canAnim = !!(lens.animate) && !QC.reduced;

    /* ---- geometry (viewBox 400): the dial runs 270 degrees, from half past seven round the top to half past four ---- */
    var A0 = -135, A1 = 135, R = 174, CIRC = 2 * M.PI * R, PITCH = (A1 - A0) / 360 * CIRC / 60, nDots = -1;
    function pt(a, r) { var t = a * M.PI / 180; return [200 + r * M.sin(t), 200 - r * M.cos(t)]; }
    (function () { var p0 = pt(A0, R), p1 = pt(A1, R); var dd = 'M' + p0[0].toFixed(2) + ' ' + p0[1].toFixed(2) + 'A' + R + ' ' + R + ' 0 1 1 ' + p1[0].toFixed(2) + ' ' + p1[1].toFixed(2); track.setAttribute('d', dd); arc.setAttribute('d', dd); glow.setAttribute('d', dd); })();
    var minor = [];
    (function () {
      for (var a = A0; a <= A1 + .01; a += 4.5) {
        var l = d.createElementNS(NS, 'line'), p = pt(a, 187.5), q = pt(a, 193.5);
        l.setAttribute('x1', p[0].toFixed(2)); l.setAttribute('y1', p[1].toFixed(2)); l.setAttribute('x2', q[0].toFixed(2)); l.setAttribute('y2', q[1].toFixed(2));
        gTicks.appendChild(l); minor.push({ a: a, el: l });
      }
    })();

    /* ---- state ---- */
    var fam = DIAL[0], n = fam.items.length, step = (A1 - A0) / M.max(1, n - 1);
    var ang = A0, vel = 0, tgt = 0, cur = -1, shown = A0, raf = 0, last = 0, drag = null, lastTick = 0, majors = [], stops = [];
    function angOf(i) { return A0 + i * step; }
    function clampI(i) { return i < 0 ? 0 : i > n - 1 ? n - 1 : i; }

    /* ---- the readout: numbers roll, they never jump ---- */
    function setLine(el, txt, dir, instant) {
      if (el._t === txt) return; el._t = txt;
      var old = el.lastElementChild, nu = d.createElement('span'); nu.className = 'bd-ri'; nu.textContent = txt;
      if (instant || !old || !canAnim) { el.textContent = ''; el.appendChild(nu); return; }
      while (el.children.length > 1) el.removeChild(el.firstElementChild);
      el.appendChild(nu);
      var a = old.animate([{ transform: 'translateY(0)', opacity: 1 }, { transform: 'translateY(' + (-dir * 100) + '%)', opacity: 0 }], { duration: 220, easing: 'cubic-bezier(.5,0,1,1)', fill: 'forwards' });
      a.onfinish = function () { if (old.parentNode) old.parentNode.removeChild(old); };
      nu.animate([{ transform: 'translateY(' + (dir * 100) + '%)', opacity: 0 }, { transform: 'translateY(0)', opacity: 1 }], { duration: 360, easing: 'cubic-bezier(.16,1,.3,1)' });
    }
    function setNum(txt, dir, instant) {
      var old = eNum._t || ''; if (old === txt) return; eNum._t = txt;
      var h = ''; for (var i = 0; i < txt.length; i++) h += '<span class="bd-c"><span class="bd-ci">' + esc(txt.charAt(i)) + '</span></span>';
      eNum.innerHTML = h;
      if (instant || !canAnim) return;
      var cells = eNum.children, m = cells.length, off = old.length - m;
      for (var j = 0; j < m; j++) {
        var oc = j + off >= 0 ? old.charAt(j + off) : '', nc = txt.charAt(j);
        if (oc === nc) continue;
        var cell = cells[j], dl = (m - 1 - j) * 26;
        if (oc) {
          var g = d.createElement('span'); g.className = 'bd-ci'; g.setAttribute('aria-hidden', 'true'); g.textContent = oc; cell.appendChild(g);
          g.animate([{ transform: 'translateY(0)' }, { transform: 'translateY(' + (-dir * 104) + '%)' }], { duration: 300, delay: dl, easing: 'cubic-bezier(.5,0,.7,.4)', fill: 'both' });
        }
        cell.firstChild.animate([{ transform: 'translateY(' + (dir * 104) + '%)' }, { transform: 'translateY(0)' }], { duration: 420, delay: dl, easing: 'cubic-bezier(.2,.9,.25,1.12)', fill: 'backwards' });
      }
    }
    function readout(dir, instant) {
      var it = fam.items[cur];
      setLine(eKick, fam.name, dir, instant);
      setNum(it.price, dir, instant);
      setLine(eGets, gets(it), dir, instant);
      setLine(eValid, COPY.valid + it.valid, dir, instant);
      eUssd.setAttribute('href', tel(fam.code)); eCode.textContent = fam.code;
      eUssd.setAttribute('aria-label', COPY.dial + fam.code + ', ' + fam.then + ': ' + fam.name + ' ' + COPY.cur + it.price);
      var how = COPY.dial + fam.code + ', ' + fam.then + '.';
      if (eHow._t !== how) { eHow._t = how; eHow.innerHTML = esc(how) + '<span>' + esc(COPY.app) + '</span>'; }
      var say = fam.name + ', ' + COPY.cur + it.price + ': ' + gets(it) + (it.mins && fam.key === 'ultimate' ? ' (off-net minutes)' : '') + ', ' + COPY.valid.toLowerCase() + it.valid + '. ' + how;
      band.setAttribute('aria-valuemax', n); band.setAttribute('aria-valuenow', cur + 1); band.setAttribute('aria-valuetext', say);
      clearTimeout(srT); srT = setTimeout(function () { eSr.textContent = say; }, 320);
      bPrev.disabled = cur <= 0; bNext.disabled = cur >= n - 1;
      var lim = angOf(cur) + .1, i;
      for (i = 0; i < minor.length; i++) minor[i].el.classList.toggle('bd-lit', minor[i].a <= lim);
      for (i = 0; i < majors.length; i++) { majors[i].classList.toggle('bd-lit', i <= cur); stops[i].classList.toggle('bd-lit', i <= cur); }
    }
    function pulse() {
      if (!canAnim) return;
      lens.animate([{ transform: 'scale(1)' }, { transform: 'scale(1.022)', offset: .35 }, { transform: 'scale(1)' }], { duration: 220, easing: 'cubic-bezier(.3,0,.3,1)' });
      bead.animate([{ transform: 'scale(1)' }, { transform: 'scale(1.16)', offset: .3 }, { transform: 'scale(1)' }], { duration: 240, easing: 'cubic-bezier(.3,0,.3,1)' });
    }

    /* ---- drawing: one angle drives the arm, the bead's counter-turn (its highlight stays put) and the lit arc ---- */
    function detent(a) {                                   // a soft notch at every stop: the ring feels like it clicks
      var x = (a - A0) / step, i = M.round(x), f = x - i, s = f < 0 ? -1 : 1;
      return A0 + (i + s * .5 * M.pow(2 * M.abs(f), 1.35)) * step;
    }
    function draw() {
      shown = drag ? detent(ang) : ang;
      arm.style.transform = 'rotate(' + shown.toFixed(3) + 'deg)'; sec.__bdAng = shown; sec.__bdA = [A0, A1];   // 1207b: the particle ring reads the angle
      knob.style.transform = 'rotate(' + (-shown).toFixed(3) + 'deg)';
      var len = M.max(0, (shown - A0) / 360 * CIRC), nd = M.floor(len / PITCH + 1.02);          // the lit arc is a row of light dots: one more lights as the orb passes it
      if (nd !== nDots) {
        nDots = nd; var da = '';
        for (var q9 = 0; q9 < nd; q9++) da += '0.1 ' + (PITCH - 0.1).toFixed(3) + ' ';
        da += '0 ' + (CIRC + 40).toFixed(2);
        arc.setAttribute('stroke-dasharray', da); glow.setAttribute('stroke-dasharray', da);
      }
      arcSvg.style.opacity = len < .6 ? 0 : 1;
      var i = clampI(M.round((shown - A0) / step));
      if (i !== cur) {
        var dir = i > cur ? 1 : -1, first = cur < 0; cur = i;
        readout(dir, first);
        if (!first) {
          var now = performance.now();
          if (now - lastTick > 26) { lastTick = now; QC.sfx('bd-tick', { rate: .92 + .3 * (n > 1 ? i / (n - 1) : 0), gain: .9 }); }
          sec.__bdLand = now; sec.__bdDir = dir;                    // 1207c: the particle ring bursts a little on every bundle it lands
          pulse();
        }
      }
    }
    function frame(now) {
      raf = 0;
      var dt = last ? M.min(.034, (now - last) / 1000) : .0167; last = now;
      if (!drag) {
        var goal = angOf(tgt);
        if (QC.reduced) { ang = goal; vel = 0; }
        else {
          var sub = 2, h = dt / sub;
          for (var s = 0; s < sub; s++) { vel += (-190 * (ang - goal) - 21 * vel) * h; ang += vel * h; }
          if (M.abs(ang - goal) < .04 && M.abs(vel) < .6) { ang = goal; vel = 0; }
        }
      }
      draw();
      if (drag || ang !== angOf(tgt)) raf = W.requestAnimationFrame(frame); else last = 0;
    }
    function wake() { if (!raf) raf = W.requestAnimationFrame(frame); }
    function go(i) { i = clampI(i); tgt = i; wake(); }

    /* ---- the stops of a family ---- */
    function buildStops() {
      gStops.textContent = ''; majors.forEach(function (m) { if (m.parentNode) m.parentNode.removeChild(m); }); majors = []; stops = [];
      for (var i = 0; i < n; i++) {
        var a = angOf(i), p = pt(a, 185), q = pt(a, 196.5), c = pt(a, R);
        var l = d.createElementNS(NS, 'line'); l.setAttribute('class', 'bd-major');
        l.setAttribute('x1', p[0].toFixed(2)); l.setAttribute('y1', p[1].toFixed(2)); l.setAttribute('x2', q[0].toFixed(2)); l.setAttribute('y2', q[1].toFixed(2));
        gTicks.appendChild(l); majors.push(l);
        var o = d.createElementNS(NS, 'circle'); o.setAttribute('cx', c[0].toFixed(2)); o.setAttribute('cy', c[1].toFixed(2)); o.setAttribute('r', 3.6);
        gStops.appendChild(o); stops.push(o);
      }
    }
    function setFamily(key, quiet) {
      var f = null, idx = 0; for (var i = 0; i < DIAL.length; i++) if (DIAL[i].key === key) { f = DIAL[i]; idx = i; }
      if (!f) return;
      var same = f === fam && cur >= 0;
      fam = f; n = f.items.length; step = (A1 - A0) / M.max(1, n - 1);
      tabs.style.setProperty('--bd-i', idx);
      var tb = tabs.querySelectorAll('.bd-tab'); for (var t = 0; t < tb.length; t++) { var on = tb[t].getAttribute('data-fam') === key; tb[t].setAttribute('aria-selected', on ? 'true' : 'false'); tb[t].tabIndex = on ? 0 : -1; }
      eNote.textContent = f.note || '';
      if (same) return;
      buildStops();
      var first = cur < 0; tgt = clampI(COPY.start);
      cur = clampI(M.round((ang - A0) / step));
      readout(1, first);                                   // the new family's numbers roll in at once, then the knob glides to its stop
      if (!quiet) QC.sfx('bd-fam');
      wake();
    }

    /* ---- the tabs ---- */
    (function () {
      tabs.style.gridTemplateColumns = 'repeat(' + DIAL.length + ',minmax(0,1fr))';
      var thumb = tabs.querySelector('.bd-tabs-thumb'); if (thumb) thumb.style.width = 'calc((100% - 10px) / ' + DIAL.length + ')';
      DIAL.forEach(function (f, i) {
        var b = d.createElement('button'); b.type = 'button'; b.className = 'bd-tab'; b.setAttribute('role', 'tab'); b.setAttribute('data-fam', f.key); b.setAttribute('data-quiet', '');
        b.setAttribute('aria-controls', 'bd-lens'); b.textContent = f.tab; b.setAttribute('aria-label', f.tab + ': ' + f.name);
        b.addEventListener('click', function () { setFamily(f.key); });
        tabs.appendChild(b);
      });
      tabs.addEventListener('keydown', function (e) {
        var k = e.key, i = DIAL.indexOf(fam);
        if (k === 'ArrowRight' || k === 'ArrowLeft') { e.preventDefault(); i = (i + (k === 'ArrowRight' ? 1 : DIAL.length - 1)) % DIAL.length; setFamily(DIAL[i].key); var b = tabs.querySelector('[data-fam="' + DIAL[i].key + '"]'); if (b) b.focus(); }
      });
    })();
    /* a link anywhere on the page can set the dial:  <a href="#bundles" data-bd-fam="the border"> */
    d.addEventListener('click', function (e) {
      var a = e.target && e.target.closest ? e.target.closest('a[data-bd-fam]') : null;
      if (a) setFamily(a.getAttribute('data-bd-fam'), true);
    });

    /* ---- turning it: a drag that starts on the ring. The centre is read ONCE, at pointerdown ---- */
    function pAng(g, e) { return M.atan2(e.clientY - g.cy, e.clientX - g.cx) * 180 / M.PI; }
    function rubber(a) { if (a < A0) return A0 - M.min(16, (A0 - a) * .28); if (a > A1) return A1 + M.min(16, (a - A1) * .28); return a; }
    function startDrag(e) {
      if (e.button || drag) return;
      var r = dial.getBoundingClientRect();
      var g = { id: e.pointerId, cx: r.left + r.width / 2, cy: r.top + r.height / 2, acc: 0, a0: ang, x0: e.clientX, y0: e.clientY, t0: e.timeStamp, moved: false, hist: [] };
      g.last = pAng(g, e); g.tap = g.last + 90; g.hist.push([e.timeStamp, ang]);
      ang = shown; g.a0 = ang; vel = 0; drag = g;
      try { band.setPointerCapture(e.pointerId); } catch (x) { /* a synthetic pointer */ }
      dial.classList.add('bd-grab');
      if (e.pointerType === 'mouse') e.preventDefault();
      wake();
    }
    /* the ring itself lets a vertical swipe scroll the page (touch-action:pan-y: a thumb resting on it must never trap the scroll);
       a sideways drag on it turns the dial, and the BEAD is the handle that turns in every direction (touch-action:none) */
    band.addEventListener('pointerdown', startDrag);
    if (knob) {
      knob.addEventListener('pointerdown', startDrag);
      knob.addEventListener('touchstart', function (e) { if (e.cancelable) e.preventDefault(); }, { passive: false });
    }
    band.addEventListener('pointermove', function (e) {
      var g = drag; if (!g || e.pointerId !== g.id) return;
      var a = pAng(g, e), dA = a - g.last; if (dA > 180) dA -= 360; else if (dA < -180) dA += 360;
      g.last = a; g.acc += dA;
      if (!g.moved && (M.abs(g.acc) > 2.5 || M.abs(e.clientX - g.x0) + M.abs(e.clientY - g.y0) > 9)) g.moved = true;
      ang = rubber(g.a0 + g.acc);
      g.hist.push([e.timeStamp, ang]); while (g.hist.length > 2 && e.timeStamp - g.hist[0][0] > 110) g.hist.shift();
      wake();
    });
    function endDrag(e) {
      var g = drag; if (!g || e.pointerId !== g.id) return;
      ang = shown; drag = null; dial.classList.remove('bd-grab');
      try { band.releasePointerCapture(e.pointerId); } catch (x) { /* */ }
      if (!g.moved && e.type === 'pointerup') {            // a tap on the ring: go to the stop nearest the thumb
        var ta = g.tap; while (ta > 180) ta -= 360; while (ta < -180) ta += 360;
        if (ta >= A0 - step / 2 && ta <= A1 + step / 2) go(M.round((ta - A0) / step));
        wake(); return;
      }
      var v = 0, hN = g.hist.length;
      if (hN > 1) { var a = g.hist[0], b = g.hist[hN - 1], dtm = b[0] - a[0]; if (dtm > 8) v = (b[1] - a[1]) / dtm * 1000; }
      if (e.type === 'pointercancel') v = 0;
      v = v > 1100 ? 1100 : v < -1100 ? -1100 : v;
      vel = v; tgt = clampI(M.round((ang + (M.abs(v) > 240 ? v * .13 : 0) - A0) / step));     // inertia: the ring coasts on, then settles in the nearest stop
      wake();
    }
    band.addEventListener('pointerup', endDrag); band.addEventListener('pointercancel', endDrag);
    band.addEventListener('contextmenu', function (e) { e.preventDefault(); });
    band.addEventListener('keydown', function (e) {
      var k = e.key, to = null;
      if (k === 'ArrowRight' || k === 'ArrowUp') to = tgt + 1; else if (k === 'ArrowLeft' || k === 'ArrowDown') to = tgt - 1;
      else if (k === 'Home') to = 0; else if (k === 'End') to = n - 1; else if (k === 'PageUp') to = tgt + 2; else if (k === 'PageDown') to = tgt - 2;
      if (to !== null) { e.preventDefault(); go(to); }
    });
    function nudge(b) { b.classList.remove('bd-nudge'); void b.offsetWidth; b.classList.add('bd-nudge'); }   // 1207c: the bare chevron answers the tap with a short push its way
    bPrev.addEventListener('click', function () { nudge(bPrev); go(tgt - 1); });
    bNext.addEventListener('click', function () { nudge(bNext); go(tgt + 1); });

    /* ---- under the dial: the two families without a published validity, and the whole list ---- */
    function dialBtn(f) { return '<a class="ussd" href="' + tel(f.code) + '" aria-label="' + esc(COPY.dial + f.code + ', ' + f.then) + '">' + esc(f.code) + '</a><span class="bd-then">' + esc(f.then) + '</span>'; }
    (function () {
      var also = $('bd-also'), h = '';
      REST.forEach(function (f) {
        var a = f.items[0], z = f.items[f.items.length - 1];
        h += '<div class="bd-also-c glass"><p class="bd-also-k">' + esc(f.kind) + '</p><p class="bd-also-n">' + esc(f.name) + '</p>' +
          '<p class="bd-also-l"><b>' + esc(a.data) + '</b>' + COPY.forD + '<b>' + COPY.cur + esc(a.price) + '</b>' + COPY.to + '<b>' + esc(z.data) + '</b>' + COPY.forD + '<b>' + COPY.cur + esc(z.price) + '</b></p>' +
          '<div class="bd-also-d">' + dialBtn(f) + '</div></div>';
      });
      also.innerHTML = h;
      var all = $('bd-all'), t = '';
      FAMILIES.forEach(function (f) {
        t += '<article class="bd-fam card"><div class="bd-fam-h"><h3>' + esc(f.name) + '</h3><p class="bd-fam-k">' + esc(f.kind) + '</p><div class="bd-fam-d">' + dialBtn(f) + '</div></div>';
        if (f.head) {
          t += '<table class="bd-tb' + (f.head.length === 3 ? ' bd-tb-3' : '') + '"><thead><tr>' + f.head.map(function (x) { return '<th scope="col">' + esc(x) + '</th>'; }).join('') + '</tr></thead><tbody>';
          f.items.forEach(function (it) {
            var cells = f.head.length === 5 ? [it.data, it.mins, it.sms, it.valid] : [gets(it, true), it.valid];
            t += '<tr><td>' + COPY.cur + esc(it.price) + '</td>' + cells.map(function (x) { return '<td>' + esc(x) + '</td>'; }).join('') + '</tr>';
          });
          t += '</tbody></table>';
        } else {
          t += '<ul class="bd-grid2">' + f.items.map(function (it) { return '<li><span>' + esc(it.data) + '</span><b>' + COPY.cur + esc(it.price) + '</b></li>'; }).join('') + '</ul>';
          t += '<p class="bd-fam-f">' + esc((f.foot ? f.foot + ' ' : '') + COPY.noValid) + '</p>';
        }
        t += '</article>';
      });
      all.innerHTML = t;
      var btn = $('bd-all-btn'), lab = btn.querySelector('.bd-all-t');
      all.hidden = false; void btn; void lab;                 // TIGHT 1207: the whole list lives in a bottom sheet (86-sheet.js opens it from the row)
    })();

    /* ---- start: the first stop, then the knob sweeps to its place the first time the dial is seen ---- */
    setFamily(DIAL[0].key, true);
    if (QC.still || QC.reduced) { ang = angOf(tgt); vel = 0; cur = -1; draw(); }
    else {
      tgt = 0; ang = A0; draw();
      var seen = false;
      QC.inview(dial, function (v) { if (v && !seen) { seen = true; setTimeout(function () { if (!drag && tgt === 0) go(COPY.start); }, 520); } }, '0px 0px -30% 0px');
    }

    /* THE SITE TELLS YOU WHAT TO DO (law 45, Afford): «people think they cannot move that ... they think this is a photo». On arrival the ring turns
       by itself to the next bundle and back (the price and the lines change as in real use), then a ghost fingertip presses the orb and drags it
       along the ring's own arc, there and back, the ring following it. The first touch on the dial ends it for good. The tabs get one sweep. */
    if (W.Afford && !QC.still) {
      var dFrom = 0, dTo = 0, gLoop = 0, gLast = 0, gMoved = false;
      W.Afford.demo(dial, {
        id: 'bd-dial', still: 1500, when: function () { return !drag && !raf; },
        steps: [function () { dFrom = tgt; dTo = tgt < n - 1 ? tgt + 1 : tgt - 1; go(dTo); }, function () { go(dFrom); }], stepGap: 1350, hintDelay: 450,
        hint: 'turn', loops: 2, travel: 1000, label: COPY.hint || 'Turn the ring', labelAt: [.5, .9],
        path: function (t, host) {
          if (t < gLast - .5) { gLoop++; gMoved = false; } gLast = t;
          var a = gLoop % 2 ? dTo : dFrom, b = gLoop % 2 ? dFrom : dTo;
          if (t > .03 && !gMoved) { gMoved = true; go(b); }
          var r = host.getBoundingClientRect(), p = pt(angOf(a) + (angOf(b) - angOf(a)) * t, R);
          return { x: p[0] / 400 * r.width, y: p[1] / 400 * r.height };
        }
      });
      W.Afford.tap(tabs.querySelectorAll('.bd-tab'), { id: 'bd-tabs', ghost: false, gap: 180, watch: tabs });
    }
  });
})(window);


/* 1207c - THE Q IS ALL FLYING PARTS (the owner, 1207: «the best animation we have ever made is the upgrade you did on the circle [the 5G dial] ... mimic
   this one also down on the other bubble, but with the orange background colours ... remove the edges, only the logo without the edge of a circle»).
   The whole ring - the dial's run, the rest of the circle and the Q's tail - is streams of lamp particles with trails (the last frame fades, never redrawn
   copies) and depth (near = bigger, brighter). On orange, orange lamps vanish: white-hot and cream lamps are added ('lighter'), a few deep-orange and
   navy-shadow sparks are laid over (source-over) so the ring has a dark side. The run up to the picked bundle is white-hot and dense; while the ring turns
   the particles stream its way and the trails stretch; every bundle it lands bursts a little. The handle is the Orbit logo alone: its dot-globe as small
   lamps (a slowly turning sphere of dots, a gentle pulse) - no ball, no rim. One square canvas sized from its width (TRUE CIRCLE), DPR <= 2, paused
   off-screen (QC.loop), one still soft frame under reduced motion / #still. */
(function (W) {
  'use strict';
  var d = document, sec = d.getElementById('bundles'), QC = W.QC; if (!sec || !QC) return;
  QC.ready(function () {
    var cv = sec.querySelector('.bd-pcv'), dial = sec.querySelector('.bd-dial'); if (!cv || !cv.getContext || !dial) return;
    var g = cv.getContext('2d'), S = 0, dpr = 1, calm = QC.reduced || QC.still, M = Math, RAD = M.PI / 180, i;
    function rnd(n) { var x = M.sin(n * 127.1 + 311.7) * 43758.5453; return x - M.floor(x); }
    function sprite(stops) { var c = d.createElement('canvas'); c.width = c.height = 96; var x = c.getContext('2d'), r = x.createRadialGradient(48, 48, 0, 48, 48, 48); stops.forEach(function (s) { r.addColorStop(s[0], s[1]); }); x.fillStyle = r; x.fillRect(0, 0, 96, 96); return c; }
    var HOT = sprite([[0, 'rgba(255,255,255,1)'], [.13, 'rgba(255,253,246,1)'], [.27, 'rgba(255,241,214,.8)'], [.5, 'rgba(255,224,178,.27)'], [.78, 'rgba(255,212,150,.06)'], [1, 'rgba(255,212,150,0)']]);
    var CREAM = sprite([[0, 'rgba(255,250,238,.95)'], [.22, 'rgba(255,238,210,.62)'], [.55, 'rgba(255,226,186,.16)'], [1, 'rgba(255,226,186,0)']]);
    var EMBER = sprite([[0, 'rgba(160,46,0,.7)'], [.3, 'rgba(160,46,0,.34)'], [1, 'rgba(160,46,0,0)']]);
    var SHADE = sprite([[0, 'rgba(3,22,36,.55)'], [.35, 'rgba(3,22,36,.24)'], [1, 'rgba(3,22,36,0)']]);
    function lamp(s, x, y, r, a) { if (a <= .01 || r <= .2) return; g.globalAlpha = a > 1 ? 1 : a; g.drawImage(s, x - r, y - r, r * 2, r * 2); }
    /* the ring: angles in the dial's degrees (0 = 12 o'clock, clockwise), the full circle */
    var N = 340, P = [];
    for (i = 0; i < N; i++) { var gs = (rnd(i + 7) + rnd(i + 8) + rnd(i + 9) - 1.5) / 1.5; P.push({ a: rnd(i + 5) * 360, z: rnd(i + 50), off: gs * (rnd(i + 91) > .72 ? .075 : .03), k: rnd(i + 130), dk: rnd(i + 170) > .95 ? (rnd(i + 171) > .55 ? 2 : 1) : 0, x: 0, y: 0, rel: 0 }); }
    var NT = 48, T = []; for (i = 0; i < NT; i++) T.push({ u: rnd(i + 300), z: rnd(i + 340), sd: (rnd(i + 380) + rnd(i + 381) - 1), k: rnd(i + 420) });   // the Q's tail
    var NG = 58, G = []; for (i = 0; i < NG; i++) { var gy = 1 - 2 * (i + .5) / NG, gr = M.sqrt(1 - gy * gy), th = i * 2.399963; G.push([M.cos(th) * gr, gy, M.sin(th) * gr]); }   // the logo's dot-globe
    var FLY = [], lt = 0, pAng = null, sv = 0, land = 0, landAt = -9;
    function size() { var w = cv.offsetWidth; if (!w) return; dpr = M.min(W.devicePixelRatio || 1, 2); S = w; cv.width = cv.height = M.round(S * dpr); }   // offsetWidth: the layout size, never the reveal's scale
    size(); W.addEventListener('resize', function () { size(); if (calm) draw(performance.now()); });
    function draw(now) {
      if (!S) { size(); if (!S) return; }
      var dt = calm ? 0 : (lt ? M.min(.05, (now - lt) / 1000) : .016); lt = now;
      var A = sec.__bdA || [-135, 135], a0 = A[0], a1 = A[1], ang = sec.__bdAng == null ? a0 : sec.__bdAng, run = M.max(0, ang - a0), t = now / 1000;
      if (pAng === null) pAng = ang;
      var vang = dt ? (ang - pAng) / dt : 0; pAng = ang; sv += (vang - sv) * M.min(1, dt * 9); var act = M.min(1, M.abs(sv) / 240);
      var k = dpr, c = S / 2 * k, R = S * .3625 * k, rd = S * .0062 * k, q, p;
      g.setTransform(1, 0, 0, 1, 0, 0); g.globalAlpha = 1;
      if (calm) g.clearRect(0, 0, cv.width, cv.height);
      else { g.globalCompositeOperation = 'destination-out'; g.fillStyle = 'rgba(0,0,0,' + M.min(1, dt * (12 - 4 * act)).toFixed(3) + ')'; g.fillRect(0, 0, cv.width, cv.height); }
      if (!calm && sec.__bdLand && sec.__bdLand !== land) {             // a bundle landed: a small burst from the handle
        land = sec.__bdLand; landAt = t; var dir = sec.__bdDir || 1;
        for (q = 0; q < 18 && FLY.length < 80; q++) FLY.push({ a: ang + (M.random() - .5) * 5, r: R * (1 + (M.random() - .5) * .05), va: dir * (25 + 95 * M.random()) * (M.random() < .22 ? -.4 : 1), vr: (M.random() < .6 ? 1 : -.65) * (.08 + .32 * M.random()) * R, life: 0, L: .45 + M.random() * .6, z: M.random() });
      }
      /* move every ring particle once; the dark sparks are laid first (source-over), the light on top ('lighter') */
      g.globalCompositeOperation = 'source-over';
      for (q = 0; q < N; q++) {
        p = P[q]; p.a += dt * ((9 + 15 * p.z) + sv * (.5 + .75 * p.z)); p.a = ((p.a % 360) + 360) % 360;
        p.rel = (((p.a - a0) % 360) + 360) % 360;
        var ca = (p.a - 90) * RAD, rr = R * (1 + p.off + M.sin(t * 1.5 + p.k * 30) * .005); p.x = c + M.cos(ca) * rr; p.y = c + M.sin(ca) * rr;
        if (p.dk === 1) lamp(EMBER, p.x, p.y, rd * (1.3 + 1.6 * p.z), .3 + .22 * p.z);
        else if (p.dk === 2) lamp(SHADE, p.x, p.y + rd * .8, rd * (1.5 + 2 * p.z), .26 + .2 * p.z);
      }
      g.globalCompositeOperation = 'lighter';
      var boost = (1 + .2 * act) * (calm ? 1.7 : 1);
      for (q = 0; q < N; q++) {
        p = P[q]; if (p.dk) continue;
        if (p.rel <= run + .6) lamp(HOT, p.x, p.y, rd * (.75 + 1.75 * p.z), (.17 + .46 * p.z) * boost);
        else if (p.k < .8) lamp(CREAM, p.x, p.y, rd * (.8 + 1.4 * p.z), (.16 + .28 * p.z) * boost * (p.rel > a1 - a0 ? .8 : 1));
      }
      /* the Q's tail: a short stream leaving the ring at half past four, where the dial ends */
      var tx = M.cos(45 * RAD), ty = M.sin(45 * RAD), full = .55 + .45 * M.min(1, run / (a1 - a0));
      for (q = 0; q < NT; q++) {
        p = T[q]; p.u += dt * (.2 + .24 * p.z) * (1 + act); if (p.u >= 1) p.u -= 1;
        var fd = p.u < .12 ? p.u / .12 : p.u > .78 ? (1 - p.u) / .22 : 1, tr = R * (.965 + .5 * p.u), lat = p.sd * R * .05 * (1 - .35 * p.u);
        lamp(p.k > .55 ? HOT : CREAM, c + tx * tr - ty * lat, c + ty * tr + tx * lat, rd * (.8 + 1.6 * p.z), (.18 + .46 * p.z) * fd * full * (calm ? 1.6 : 1));
      }
      /* flyers: they peel off the handle while the ring turns, and burst on a landing */
      if (!calm && act > .08 && FLY.length < 80 && M.random() < dt * 30 * act) FLY.push({ a: ang - (sv > 0 ? 1 : -1) * M.random() * 14, r: R * (1 + (M.random() - .5) * .05), va: sv * (.35 + .5 * M.random()), vr: (M.random() < .5 ? 1 : -.6) * (.04 + .16 * M.random()) * R, life: 0, L: .5 + M.random() * .6, z: M.random() });
      for (q = FLY.length - 1; q >= 0; q--) { var fl = FLY[q]; fl.life += dt; if (fl.life >= fl.L) { FLY.splice(q, 1); continue; } fl.a += fl.va * dt; fl.r += fl.vr * dt; var fk = 1 - fl.life / fl.L, fa = (fl.a - 90) * RAD; lamp(HOT, c + M.cos(fa) * fl.r, c + M.sin(fa) * fl.r, rd * (.7 + 1.4 * fl.z) * (.4 + .6 * fk), .8 * fk); }
      /* the handle: the logo's dot-globe as lamps, turning slowly, breathing; a landing makes it flash */
      var ha = (ang - 90) * RAD, gx = c + M.cos(ha) * R, gyy = c + M.sin(ha) * R, lf = M.max(0, 1 - (t - landAt) / .45);
      var gR = S / 1.2 * .064 * k * (calm ? 1 : 1 + .045 * M.sin(t * 2.6) + .1 * lf), yaw = calm ? .6 : t * .55, cy = M.cos(yaw), sy = M.sin(yaw), cx = M.cos(.38), sx = M.sin(.38);
      lamp(CREAM, gx, gyy, gR * 1.9, .12 + .1 * lf); g.globalCompositeOperation = 'source-over';   // the dots are laid, not added: each stays a lamp of its own, the centre never melts into a blob
      for (q = 0; q < NG; q++) {
        var v = G[q], x1 = v[0] * cy - v[2] * sy, z1 = v[0] * sy + v[2] * cy, y2 = v[1] * cx - z1 * sx, z2 = v[1] * sx + z1 * cx;
        if (z2 < -.2) continue;
        var fr = (z2 + .2) / 1.2;
        lamp(HOT, gx + x1 * gR, gyy + y2 * gR, rd * (.45 + .75 * fr), (.55 + .45 * fr));
      }
      g.globalCompositeOperation = 'source-over'; g.globalAlpha = 1;
    }
    sec.__bdDraw = draw;
    if (calm) { setTimeout(function () { size(); draw(performance.now()); }, 200); return; }
    QC.loop(dial, draw);
  });
})(window);
