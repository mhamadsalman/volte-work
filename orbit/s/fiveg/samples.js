/* samples.js - Orbit 5G samples: three living first screens (G1 tunnel, G2 sun core, G3 aurora) and three speed dials (D1, D2, D3).
   2D canvas only, DPR <= 2, every scene paused off-screen, one still frame under reduced motion.
   The dial: runs 0 -> 100 by itself when it enters the view; every tap steps to the next 5G Rocket plan 10 -> 25 -> 50 -> 100.
   The pill = the time a 1 GB film takes at that speed (1 GB = 8,000 megabits; time = 8,000 / Mbps), the same honest maths as the site. */
(function () {
  'use strict';
  var W = window, D = document, TAU = Math.PI * 2, PI = Math.PI;
  var RM = W.matchMedia && W.matchMedia('(prefers-reduced-motion: reduce)').matches;
  var errs = W.__errs = [];
  W.addEventListener('error', function (e) { errs.push(String(e.message || e)); });
  var hash = location.hash.slice(1), Q = {};
  hash.split('&').forEach(function (p) { var kv = p.split('='); if (kv[0]) Q[kv[0]] = kv[1] === undefined ? '1' : kv[1]; });
  if (Q.only) {   // #only=G2 shows one block alone (check.mjs shoots them this way)
   D.body.setAttribute('data-only', Q.only); var on = D.getElementById(Q.only); if (on) on.classList.add('on'); }

  function clamp(v, a, b) { return v < a ? a : v > b ? b : v; }
  function spr(stops, n) {
    n = n || 64; var c = D.createElement('canvas'); c.width = c.height = n;
    var x = c.getContext('2d'), g = x.createRadialGradient(n / 2, n / 2, 0, n / 2, n / 2, n / 2);
    for (var i = 0; i < stops.length; i++) g.addColorStop(stops[i][0], stops[i][1]);
    x.fillStyle = g; x.fillRect(0, 0, n, n); return c;
  }
  // a lamp: white-hot core, coloured halo
  function lamp(r, g, b) {
    var r2 = Math.round((r + 255) / 2), g2 = Math.round((g + 255) / 2), b2 = Math.round((b + 255) / 2);
    return spr([[0, 'rgba(255,255,255,1)'], [.14, 'rgba(255,252,244,1)'], [.28, 'rgba(' + r2 + ',' + g2 + ',' + b2 + ',.95)'], [.5, 'rgba(' + r + ',' + g + ',' + b + ',.5)'], [1, 'rgba(' + r + ',' + g + ',' + b + ',0)']]);
  }
  var ORANGE = lamp(250, 133, 30), SUN = lamp(255, 203, 0), BLUE = lamp(40, 140, 255), WHITE = lamp(255, 226, 170);
  var BOKEH_O = spr([[0, 'rgba(255,160,60,.5)'], [.62, 'rgba(255,150,50,.5)'], [.8, 'rgba(255,200,120,.75)'], [.92, 'rgba(255,150,50,.25)'], [1, 'rgba(255,150,50,0)']], 96);
  var BOKEH_B = spr([[0, 'rgba(70,140,255,.5)'], [.62, 'rgba(60,130,255,.5)'], [.8, 'rgba(150,200,255,.75)'], [.92, 'rgba(60,130,255,.25)'], [1, 'rgba(60,130,255,0)']], 96);
  var RAMP = []; // blue -> orange lamps for the aurora
  (function () { for (var i = 0; i < 8; i++) { var u = i / 7; RAMP.push(lamp(Math.round(40 + 215 * u), Math.round(140 - 5 * u), Math.round(255 - 225 * u))); } })();
  function L(ctx, s, x, y, r, a) { if (a <= .004) return; ctx.globalAlpha = a > 1 ? 1 : a; ctx.drawImage(s, x - r, y - r, r * 2, r * 2); }

  // one living canvas: sized to its box, runs only while on screen
  function scene(cv, draw, pad) {
    var ctx = cv.getContext('2d'), w = 0, h = 0, dpr = 1, vis = false, raf = 0, last = 0;
    function size() {
      dpr = Math.min(W.devicePixelRatio || 1, 2);
      w = cv.clientWidth; h = cv.clientHeight; if (!w) return;
      cv.width = Math.round(w * dpr); cv.height = Math.round(h * dpr);
    }
    function frame(now) {
      raf = 0; if (!vis) return; if (!w) { size(); if (!w) { raf = requestAnimationFrame(frame); return; } }
      var dt = last ? Math.min(.05, (now - last) / 1000) : .016; last = now;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0); ctx.clearRect(0, 0, w, h);
      ctx.globalCompositeOperation = 'lighter';
      var keep = draw(ctx, w, h, RM ? 3.2 : now / 1000, RM ? 0 : dt);
      ctx.globalAlpha = 1; ctx.globalCompositeOperation = 'source-over';
      if (!RM || keep) raf = requestAnimationFrame(frame);
    }
    function kick() { if (vis && !raf) { last = 0; raf = requestAnimationFrame(frame); } }
    size();
    W.addEventListener('resize', function () { size(); kick(); });
    if ('IntersectionObserver' in W) new IntersectionObserver(function (es) { vis = es[es.length - 1].isIntersecting; kick(); }, { rootMargin: '60px' }).observe(cv);
    else { vis = true; kick(); }
    return { kick: kick };
  }
  function rnd(seed) { var s = seed; return function () { s = (s * 16807) % 2147483647; return s / 2147483647; }; }

  /* ---------- G1: the signal tunnel. Beads stream toward the viewer along spokes, far ones sharp and small, near ones big soft bokeh ---------- */
  (function () {
    var cv = D.querySelector('#G1 canvas'); if (!cv) return;
    var R = rnd(7), beads = [], SP = 30;
    for (var i = 0; i < 460; i++) beads.push({ a: (Math.floor(R() * SP) + (R() - .5) * .22) / SP * TAU, r: .22 + Math.pow(R(), .8) * 1.25, z: R(), k: R(), ph: R() * TAU });
    scene(cv, function (ctx, w, h, t, dt) {
      var cx = w * .56, cy = h * .56, F = Math.max(w, h) * .42, zf = .34;
      for (var i = 0; i < beads.length; i++) {
        var b = beads[i];
        b.z -= dt * .05 * (.55 + b.k * .9);
        if (b.z < .035) { b.z = 1; }
        var z = b.z, ang = b.a + t * .025, rad = b.r * F * .2 / z;
        var x = cx + Math.cos(ang) * rad, y = cy + Math.sin(ang) * rad * .86;
        if (x < -90 || x > w + 90 || y < -90 || y > h + 90) continue;
        var blue = b.k > .72, far = clamp((1 - z) * 6, 0, 1) * (y < h * .5 ? .3 + .7 * clamp((y - h * .36) / (h * .14), 0, 1) : 1), tw = .75 + .25 * Math.sin(t * 2.2 + b.ph);
        var coc = Math.abs(1 / z - 1 / zf);
        if (z < .15) L(ctx, blue ? BOKEH_B : BOKEH_O, x, y, 9 + coc * 4.6, clamp(.34 - coc * .012, .1, .34) * (y < h * .5 ? .35 : 1));
        else {
          var sharp = clamp(1 - coc * .22, .35, 1);
          L(ctx, blue ? BLUE : (b.k < .12 ? SUN : ORANGE), x, y, (5 / Math.pow(z, .95)) * (1.5 - sharp * .5), far * tw * (.6 + .4 * sharp));
        }
      }
    });
  })();

  /* ---------- G2: the sun core. Light rays turn slowly, 5G waves of lamps pulse out from behind her ---------- */
  (function () {
    var cv = D.querySelector('#G2 canvas'); if (!cv) return;
    var R = rnd(11), rays = [], K = 9;
    for (var i = 0; i < 18; i++) rays.push({ a: (i + R() * .7) / 18 * TAU, w: .028 + R() * .05, ph: R() * TAU, s: .5 + R() });
    var CORE = spr([[0, 'rgba(255,255,255,1)'], [.12, 'rgba(255,246,200,1)'], [.3, 'rgba(255,203,0,.8)'], [.55, 'rgba(255,133,0,.35)'], [1, 'rgba(242,101,41,0)']], 128);
    scene(cv, function (ctx, w, h, t) {
      var cx = w * .55, cy = h * .66, Rm = h * .78, i;
      var g = ctx.createRadialGradient(cx, cy, 0, cx, cy, Rm);
      g.addColorStop(0, 'rgba(255,236,170,1)'); g.addColorStop(.3, 'rgba(255,170,40,.6)'); g.addColorStop(.7, 'rgba(255,120,20,.16)'); g.addColorStop(1, 'rgba(255,120,20,0)');
      ctx.fillStyle = g;
      for (i = 0; i < rays.length; i++) {
        var r = rays[i], a = r.a + t * .045, al = .1 + .1 * Math.sin(t * .7 * r.s + r.ph);
        ctx.globalAlpha = clamp(al, 0, 1); ctx.beginPath(); ctx.moveTo(cx, cy);
        ctx.lineTo(cx + Math.cos(a - r.w) * Rm, cy + Math.sin(a - r.w) * Rm); ctx.lineTo(cx + Math.cos(a + r.w) * Rm, cy + Math.sin(a + r.w) * Rm); ctx.closePath(); ctx.fill();
      }
      L(ctx, CORE, cx, cy, 190 * (1 + .05 * Math.sin(t * 1.4)), .95);
      for (var k = 0; k < K; k++) {
        var p = (t * .085 + k / K) % 1, rad = 46 + p * Rm * .92, n = Math.floor(TAU * rad / 15), rot = (k % 2 ? 1 : -1) * t * .035 + k * 1.3;
        var al2 = Math.pow(Math.sin(p * PI), .7) * (1 - p * .35), front = k % 3 === 0, sz = (front ? 6.2 : 4.4) + p * 3;
        var s = p < .28 ? SUN : (p < .6 ? WHITE : ORANGE);
        for (i = 0; i < n; i++) { var an = rot + i / n * TAU, yy = cy + Math.sin(an) * rad; if (yy < -10 || yy > h + 10) continue; L(ctx, s, cx + Math.cos(an) * rad, yy, sz, al2 * (front ? 1 : .7) * (yy < h * .46 ? .22 + .78 * clamp((yy - h * .3) / (h * .16), 0, 1) : 1)); }
      }
    });
  })();

  /* ---------- G3: the aurora. Ribbons of lamps twist and flow, blue turning to orange, signal pulses running along them ---------- */
  (function () {
    var cv = D.querySelector('#G3 canvas'); if (!cv) return;
    var RB = [{ y: .46, A: .045, ph: 0, th: 44, sp: .8 }, { y: .57, A: .07, ph: 2.1, th: 74, sp: -1 }, { y: .7, A: .06, ph: 4.2, th: 60, sp: 1.15 }, { y: .83, A: .045, ph: 1.2, th: 46, sp: -.7 }];
    var N = 66, M = 7;
    scene(cv, function (ctx, w, h, t) {
      for (var q = 0; q < RB.length; q++) {
        var rb = RB[q];
        for (var i = 0; i < N; i++) {
          var u = i / (N - 1), x = (u * 1.3 - .15) * w;
          var yc = h * (rb.y + rb.A * Math.sin(u * 3.1 + t * .32 * rb.sp + rb.ph) + rb.A * .5 * Math.sin(u * 7.3 - t * .21 + rb.ph * 2));
          var tw = u * 4.4 + t * .42 * rb.sp + rb.ph, ct = Math.cos(tw), st = Math.sin(tw);
          var c = .5 + .5 * Math.sin(u * 2.7 - t * .22 + rb.ph * 1.7), S = RAMP[Math.round(c * 7)];
          var pk = Math.pow(Math.max(0, Math.sin(u * 8.5 - t * 1.5 * rb.sp + rb.ph)), 8);
          for (var j = 0; j < M; j++) {
            var v = j / (M - 1) - .5, depth = v * st;
            L(ctx, S, x + v * rb.th * .5 * ct, yc + v * rb.th * 2 * ct, (5 + depth * 4.2) * (1 + pk * 1.1), (.3 + (depth + .5) * .55 + pk * .6));
          }
        }
      }
    });
  })();

  /* ---------- the speed dials ---------- */
  var STOPS = [10, 25, 50, 100], PRICE = { 10: '2,500', 25: '4,000', 50: '7,000', 100: '12,000' }, MEGABITS = 8000;
  var A0 = PI * .75, SW = PI * 1.5, PAD = 30;
  var FONT = { 0: '01110100011000110001100011000101110', 1: '00100011000010000100001000010001110', 2: '01110100010000100010001000100011111', 3: '11110000010000101110000010000111110', 4: '00010001100101010010111110001000010',
    5: '11111100001111000001000011000101110', 6: '00110010001000011110100011000101110', 7: '11111000010001000100010000100001000', 8: '01110100011000101110100011000101110', 9: '01110100011000101111000010001001100' };
  function mmss(s) { s = Math.round(s); var m = Math.floor(s / 60), r = s - m * 60; return m + ':' + (r < 10 ? '0' : '') + r; }
  function back(u, c) { u = u - 1; return 1 + (c + 1) * u * u * u + c * u * u; }
  function dot(ctx, x, y, r, a) { ctx.globalAlpha = a; ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.arc(x, y, r, 0, TAU); ctx.fill(); }
  function mixO(f) { // deep orange -> flame -> sun
    var a = f < .5 ? [242, 101, 41] : [255, 133, 0], b = f < .5 ? [255, 133, 0] : [255, 203, 0], u = f < .5 ? f * 2 : (f - .5) * 2;
    return 'rgb(' + Math.round(a[0] + (b[0] - a[0]) * u) + ',' + Math.round(a[1] + (b[1] - a[1]) * u) + ',' + Math.round(a[2] + (b[2] - a[2]) * u) + ')';
  }

  function dial(el) {
    var kind = +el.getAttribute('data-kind'), card = el.parentNode, cv = el.querySelector('canvas');
    var numEl = el.querySelector('.num'), tmEl = el.querySelector('.tm'), pv = card.querySelector('.pv'), pp = card.querySelector('.pp'), chips = card.querySelectorAll('.stops span');
    var st = { val: 0, from: 0, target: 0, t0: -1, dur: 1, c: 1.1, idx: 3, orb: 0, entered: false, shown: -1, shownT: '', sparks: [] };
    function setPlan(i) {
      st.idx = i; var v = STOPS[i]; pv.textContent = v; pp.textContent = PRICE[v];
      for (var k = 0; k < chips.length; k++) chips[k].classList.toggle('on', k === i);
      el.setAttribute('aria-label', '5G Rocket ' + v + ' Mbps, D' + PRICE[v] + '. A 1 GB film in ' + mmss(MEGABITS / v) + '. Tap for the next plan');
    }
    function run(to, dur, c) { st.from = st.val; st.target = to; st.t0 = performance.now(); st.dur = dur; st.c = c; if (RM) { st.val = to; st.t0 = -1; } sc.kick(); }
    function show() {
      var n = Math.round(clamp(st.val, 0, Math.max(st.target, st.from)));
      if (n !== st.shown) { st.shown = n; numEl.textContent = n; }
      var tm = mmss(MEGABITS / clamp(st.val, 10, 100)); if (st.t0 < 0) tm = mmss(MEGABITS / (st.target || 100));
      if (tm !== st.shownT) { st.shownT = tm; tmEl.textContent = tm; }
    }
    el.addEventListener('click', function () {
      if (!st.entered) { st.entered = true; }
      setPlan((st.idx + 1) % 4); run(STOPS[st.idx], 1050, 1.5);
    });
    var sc = scene(cv, function (ctx, w, h, t, dt) {
      if (st.t0 >= 0) {
        var u = (performance.now() - st.t0) / st.dur;
        if (u >= 1) { st.val = st.target; st.t0 = -1; } else if (u > 0) st.val = Math.max(0, st.from + (st.target - st.from) * (st.c < 0 ? (u < .5 ? 4 * u * u * u : 1 - Math.pow(-2 * u + 2, 3) / 2) * (1 + .03 * Math.sin(u * PI)) : back(u, st.c)));
      }
      show();
      st.orb += dt * (.3 + st.val / 100 * 2.7);
      var S = w - PAD * 2; ctx.translate(PAD, PAD);
      (kind === 1 ? d1 : kind === 2 ? d2 : d3)(ctx, S, t, dt, st);
      return st.t0 >= 0;
    });
    function enter() { if (st.entered) return; st.entered = true; setPlan(3); run(100, 2600, -1); if (!RM) st.t0 += 250; }   // a visible climb: slow in, fast through the middle, soft landing
    if ('IntersectionObserver' in W) { var io = new IntersectionObserver(function (es) { if (es[es.length - 1].isIntersecting) { io.disconnect(); enter(); } }, { threshold: .55 }); io.observe(el); }
    else enter();
    show();
  }

  function headPos(S, R, f) { var a = A0 + SW * f; return [S / 2 + Math.cos(a) * R, S / 2 + Math.sin(a) * R, a]; }
  function needle(ctx, S, R, f, len) {
    var p = headPos(S, R, f), a = p[2], nx = S / 2 + Math.cos(a) * (R - len), ny = S / 2 + Math.sin(a) * (R - len);
    var g = ctx.createLinearGradient(nx, ny, p[0], p[1]); g.addColorStop(0, 'rgba(255,243,220,0)'); g.addColorStop(1, 'rgba(255,250,240,.95)');
    ctx.globalAlpha = 1; ctx.strokeStyle = g; ctx.lineWidth = S * .009; ctx.lineCap = 'round'; ctx.beginPath(); ctx.moveTo(nx, ny); ctx.lineTo(p[0], p[1]); ctx.stroke();
  }
  // the light behind the glass pill + beads that swing through behind it (so the blur has something alive to bend)
  function behindPill(ctx, S, t, st, s1, s2) {
    var cx = S / 2, py = S * .725;
    L(ctx, s1, cx + Math.sin(t * .9) * S * .1, py + 4, S * .15 * (1 + .08 * Math.sin(t * 2)), .7);
    L(ctx, s2, cx - Math.sin(t * .9) * S * .12, py - 2, S * .1, .5);
    for (var i = 0; i < 2; i++) for (var j = 0; j < 9; j++) {
      var a = st.orb * .7 + i * PI - j * .075, low = Math.pow(Math.max(0, Math.sin(a)), 2.2);
      L(ctx, ORANGE, cx + Math.cos(a) * S * .235, S / 2 + Math.sin(a) * S * .235, S * (.036 - j * .0028), low * (1 - j / 9));
    }
  }

  // D1: an arc of 81 lamps, a blade of light, comets orbiting outside (their speed = the Mbps)
  function d1(ctx, S, t, dt, st) {
    var cx = S / 2, cy = S / 2, R = S * .4, N = 81, r1 = S * .0105, head = clamp(st.val / 100, 0, 1.03), i, j;
    behindPill(ctx, S, t, st, ORANGE, BLUE);
    for (i = 0; i < N; i++) {
      var f = i / (N - 1), ang = A0 + SW * f, x = cx + Math.cos(ang) * R, y = cy + Math.sin(ang) * R;
      var isStop = i === 8 || i === 20 || i === 40 || i === 80, lit = st.val > .5 && f <= head + 1e-6;
      if (lit) L(ctx, f > .8 ? SUN : ORANGE, x, y, r1 * (isStop ? 5.2 : 2.9) * (1 + .1 * Math.sin(t * 3.2 - i * .35)), 1);
      else { ctx.globalCompositeOperation = 'source-over'; dot(ctx, x, y, r1 * (isStop ? 1.55 : 1), isStop ? .5 : .17); ctx.globalCompositeOperation = 'lighter'; }
    }
    if (st.val > .5) { var p = headPos(S, R, Math.min(head, 1.02)); needle(ctx, S, R, Math.min(head, 1.02), S * .1); L(ctx, SUN, p[0], p[1], S * .085, .8); L(ctx, WHITE, p[0], p[1], r1 * 8, 1); }
    var tail = .035 + st.val / 100 * .03;
    for (i = 0; i < 3; i++) for (j = 0; j < 18; j++) {
      var a = st.orb + i * TAU / 3 - j * tail;
      L(ctx, j === 0 ? WHITE : ORANGE, cx + Math.cos(a) * S * .468, cy + Math.sin(a) * S * .468, j === 0 ? r1 * 5.4 : r1 * (3.8 - j * .16), j === 0 ? 1 : (1 - j / 18) * .75);
    }
  }

  // D2: a solid arc of light with ticks, a chaser ring of beads, and the number itself made of lit beads
  function d2(ctx, S, t, dt, st) {
    var cx = S / 2, cy = S / 2, R = S * .395, r1 = S * .0105, head = clamp(st.val / 100, 0, 1.02), i;
    behindPill(ctx, S, t, st, ORANGE, BLUE);
    ctx.globalCompositeOperation = 'source-over'; ctx.lineCap = 'round';
    ctx.globalAlpha = 1; ctx.strokeStyle = 'rgba(255,255,255,.08)'; ctx.lineWidth = S * .032; ctx.beginPath(); ctx.arc(cx, cy, R, A0, A0 + SW); ctx.stroke();
    for (i = 0; i <= 50; i++) {
      var f = i / 50, a = A0 + SW * f, big = i === 5 || i === 25 || i === 50 || (i === 12 || i === 13), lit = st.val > .5 && f <= head;
      var ra = R + S * .034, rb = ra + S * (i % 5 === 0 ? .03 : .016);
      ctx.strokeStyle = lit ? 'rgba(255,190,90,.95)' : 'rgba(255,255,255,.22)'; ctx.lineWidth = i % 5 === 0 ? 2 : 1.2;
      ctx.beginPath(); ctx.moveTo(cx + Math.cos(a) * ra, cy + Math.sin(a) * ra); ctx.lineTo(cx + Math.cos(a) * rb, cy + Math.sin(a) * rb); ctx.stroke();
    }
    if (st.val > .5) {
      var g;
      if (ctx.createConicGradient) { g = ctx.createConicGradient(A0 - .25, cx, cy); g.addColorStop(0, '#F2541B'); g.addColorStop(.3, '#FF8500'); g.addColorStop(.62, '#FFCB00'); g.addColorStop(.8, '#FFF3C4'); g.addColorStop(1, '#F2541B'); }
      else { g = ctx.createLinearGradient(cx - R, cy, cx + R, cy); g.addColorStop(0, '#F2541B'); g.addColorStop(1, '#FFCB00'); }
      ctx.shadowColor = 'rgba(255,133,0,.95)'; ctx.shadowBlur = 22; ctx.strokeStyle = g; ctx.lineWidth = S * .032;
      ctx.beginPath(); ctx.arc(cx, cy, R, A0, A0 + SW * head); ctx.stroke(); ctx.shadowBlur = 0;
      ctx.strokeStyle = 'rgba(255,252,240,.85)'; ctx.lineWidth = S * .007; ctx.beginPath(); ctx.arc(cx, cy, R, A0, A0 + SW * head); ctx.stroke();
    }
    ctx.font = '700 ' + Math.round(S * .034) + 'px Figtree, sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    for (i = 0; i < 4; i++) { var fa = A0 + SW * STOPS[i] / 100, rl = R - S * .07; if (i === 3 && st.val > 88) continue; ctx.fillStyle = st.val + .5 >= STOPS[i] ? 'rgba(255,217,160,1)' : 'rgba(170,195,225,.6)'; ctx.fillText(STOPS[i], cx + Math.cos(fa) * rl + (i === 3 ? S * .028 : 0), cy + Math.sin(fa) * rl - (i === 3 ? S * .03 : 0)); }
    ctx.globalCompositeOperation = 'lighter';
    if (st.val > .5) { var p = headPos(S, R, head); L(ctx, SUN, p[0], p[1], S * .09, .85); L(ctx, WHITE, p[0], p[1], r1 * 9, 1); }
    for (i = 0; i < 44; i++) { var an = i / 44 * TAU, b = Math.pow(Math.max(0, Math.cos(an * 2 - st.orb * 1.6)), 6); L(ctx, b > .5 ? WHITE : ORANGE, cx + Math.cos(an) * S * .478, cy + Math.sin(an) * S * .478, r1 * (2.3 + b * 3.4), .22 + b * .78); }
    // the number in beads (5 x 7 lamps a digit)
    var s = String(Math.round(clamp(st.val, 0, Math.max(st.target, st.from)))), pch = S * .0318, gap = pch * 1.5, tw = s.length * 5 * pch + (s.length - 1) * gap - pch;
    var x0 = cx - tw / 2, y0 = cy - S * .08 - 3 * pch;
    for (var d = 0; d < s.length; d++) {
      var m = FONT[s.charAt(d)], dx = x0 + d * (5 * pch + gap);
      for (var q = 0; q < 35; q++) {
        var bx = dx + (q % 5) * pch, by = y0 + Math.floor(q / 5) * pch;
        if (m.charAt(q) === '1') { L(ctx, ORANGE, bx, by, pch * 1.25, .55); L(ctx, WHITE, bx, by, pch * .92 * (1 + .05 * Math.sin(t * 4 + q)), 1); }
        else { ctx.globalCompositeOperation = 'source-over'; dot(ctx, bx, by, pch * .15, .1); ctx.globalCompositeOperation = 'lighter'; }
      }
    }
  }

  // D3: a ring of bars that breathe like a live meter, sparks thrown from the head, a counter-turning inner ring
  function d3(ctx, S, t, dt, st) {
    var cx = S / 2, cy = S / 2, N = 64, head = clamp(st.val / 100, 0, 1.02), i, r1 = S * .0105;
    behindPill(ctx, S, t, st, SUN, ORANGE);
    ctx.lineCap = 'round';
    for (var pass = 0; pass < 2; pass++) for (i = 0; i < N; i++) {
      var f = i / (N - 1), a = A0 + SW * f, lit = st.val > .5 && f <= head, ri = S * .352, ro = S * (lit ? .418 + .012 * Math.sin(t * 4.5 + i * .55) : .392);
      if (pass === 0 && !lit) { ctx.globalCompositeOperation = 'source-over'; ctx.globalAlpha = 1; ctx.strokeStyle = 'rgba(255,255,255,.13)'; ctx.lineWidth = S * .013; }
      else if (pass === 0) { ctx.globalCompositeOperation = 'lighter'; ctx.globalAlpha = .28; ctx.strokeStyle = mixO(f); ctx.lineWidth = S * .04; }
      else if (lit) { ctx.globalCompositeOperation = 'lighter'; ctx.globalAlpha = 1; ctx.strokeStyle = mixO(f); ctx.lineWidth = S * .015; }
      else continue;
      ctx.beginPath(); ctx.moveTo(cx + Math.cos(a) * ri, cy + Math.sin(a) * ri); ctx.lineTo(cx + Math.cos(a) * ro, cy + Math.sin(a) * ro); ctx.stroke();
    }
    ctx.globalCompositeOperation = 'lighter';
    for (i = 0; i < 56; i++) { var an = i / 56 * TAU, b = Math.pow(Math.max(0, Math.cos(an * 1.5 + st.orb * 1.2)), 5); L(ctx, ORANGE, cx + Math.cos(an) * S * .318, cy + Math.sin(an) * S * .318, r1 * (1.5 + b * 2.4), .14 + b * .6); }
    var p = headPos(S, S * .4, head);
    if (st.val > .5) {
      L(ctx, SUN, p[0], p[1], S * .11, .9); L(ctx, WHITE, p[0], p[1], r1 * 10, 1);
      if (dt > 0) { st.acc = (st.acc || 0) + dt * (6 + st.val * .45); while (st.acc > 1 && st.sparks.length < 90) { st.acc -= 1; var ja = p[2] + PI / 2 + (Math.random() - .5) * 1.1, sp = S * (.12 + Math.random() * .3); st.sparks.push({ x: p[0], y: p[1], vx: Math.cos(ja) * sp + Math.cos(p[2]) * S * .05, vy: Math.sin(ja) * sp + Math.sin(p[2]) * S * .05, l: 1, d: .9 + Math.random() * 1.2 }); } if (st.acc > 1) st.acc = 0; }
    }
    for (i = st.sparks.length - 1; i >= 0; i--) { var k = st.sparks[i]; k.l -= dt * k.d; if (k.l <= 0) { st.sparks.splice(i, 1); continue; } k.x += k.vx * dt; k.y += k.vy * dt; k.vx *= 1 - dt * 1.2; k.vy *= 1 - dt * 1.2; L(ctx, k.l > .6 ? WHITE : ORANGE, k.x, k.y, r1 * (1.5 + k.l * 2.8), k.l); }
    for (i = 0; i < 2; i++) for (var j = 0; j < 14; j++) { var oa = st.orb + i * PI - j * .05; L(ctx, j === 0 ? WHITE : SUN, cx + Math.cos(oa) * S * .47, cy + Math.sin(oa) * S * .47, j === 0 ? r1 * 5 : r1 * (3.6 - j * .18), j === 0 ? 1 : (1 - j / 14) * .7); }
  }

  Array.prototype.forEach.call(D.querySelectorAll('.dial'), dial);

})();
