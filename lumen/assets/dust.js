/* AfDust - the site's signature: the footer's calm particle language everywhere it matters.
   Sparks rise off the lumen logo in the header (they flow out of the letters themselves), and a thin thread of dust
   drifts up from the bottom of the hero and at a few section joins. No bursts, ever.
   ONE engine: one requestAnimationFrame loop drives every layer; a layer off screen is skipped, and the loop sleeps when
   none is visible. Each layer sits BEHIND the text it accompanies (never over it). Reduced motion: nothing moves. */
(function (W) {
  'use strict';
  var d = document, M = Math;
  var reduce = W.matchMedia && W.matchMedia('(prefers-reduced-motion: reduce)').matches;
  if (reduce || /[?&]dust=0/.test(location.search)) return;   // ?dust=0 : a test switch
  var coarse = !!(W.matchMedia && W.matchMedia('(hover: none), (pointer: coarse)').matches) || /Android|iPhone|iPad/i.test(navigator.userAgent);
  var DPR = M.min(W.devicePixelRatio || 1, (W.matchMedia && W.matchMedia('(pointer: coarse)').matches) ? 1.25 : 1.75);
  // palettes: 'light' on white / pastel ground (brand colours, normal blend), 'band' on the purple bands (warm light, additive)
  var PAL = {
    light: { cols: ['144,44,142', '160,23,117', '243,129,48', '196,96,190', '243,129,48'], blend: 'source-over', core: false, amax: .8 },
    logo: { cols: ['144,44,142', '160,23,117', '243,129,48', '200,90,190'], blend: 'source-over' },
    band: { cols: ['255,236,250', '255,196,241', '255,178,112', '232,190,255'], blend: 'lighter', core: true, amax: .95 }
  };
  var SPR = {};
  function sprite(c, core) {
    var k = c + (core ? 'c' : ''); if (SPR[k]) return SPR[k];
    var s = d.createElement('canvas'); s.width = s.height = 48; var g = s.getContext('2d');
    var r = g.createRadialGradient(24, 24, 0, 24, 24, 24);
    if (core) { r.addColorStop(0, 'rgba(255,255,255,1)'); r.addColorStop(.2, 'rgba(' + c + ',.95)'); }
    else { r.addColorStop(0, 'rgba(' + c + ',1)'); r.addColorStop(.22, 'rgba(' + c + ',.85)'); }
    r.addColorStop(.5, 'rgba(' + c + ',.22)'); r.addColorStop(1, 'rgba(' + c + ',0)');
    g.fillStyle = r; g.fillRect(0, 0, 48, 48); return (SPR[k] = s);
  }
  // the footer's own spark sprite (same stops), in brand colours so it reads on the light header
  var CR = {};
  function crisp(c) {
    if (CR[c]) return CR[c];
    var s = d.createElement('canvas'); s.width = s.height = 64; var g = s.getContext('2d'), r = g.createRadialGradient(32, 32, 0, 32, 32, 32);
    r.addColorStop(0, 'rgba(' + c + ',1)'); r.addColorStop(.18, 'rgba(' + c + ',.95)'); r.addColorStop(.45, 'rgba(' + c + ',.28)'); r.addColorStop(1, 'rgba(' + c + ',0)');
    g.fillStyle = r; g.fillRect(0, 0, 64, 64); return (CR[c] = s);
  }
  var CW = {};
  function crispW(c) {                                       // the footer sprite exactly: a white core, the colour, a short soft edge
    if (CW[c]) return CW[c];
    var s = d.createElement('canvas'); s.width = s.height = 64; var g = s.getContext('2d'), r = g.createRadialGradient(32, 32, 0, 32, 32, 32);
    r.addColorStop(0, 'rgba(255,255,255,1)'); r.addColorStop(.18, 'rgba(' + c + ',.95)'); r.addColorStop(.45, 'rgba(' + c + ',.28)'); r.addColorStop(1, 'rgba(' + c + ',0)');
    g.fillStyle = r; g.fillRect(0, 0, 64, 64); return (CW[c] = s);
  }
  var FCOLS = ['232,190,255', '222,232,255', '255,178,112', '255,196,241'];
  var layers = [], raf = 0, last = 0, T = 0;
  function Layer(cv, o) {
    var L = this; L.cv = cv; L.ctx = cv.getContext('2d'); L.o = o; L.P = []; L.vis = false; L.W = 1; L.H = 1; L.pts = null; L.acc = 0;
    L.pal = PAL[o.pal || 'light'];
    // the hero's thread fades out toward its top. On touch screens the same fade is drawn into the particles: a CSS mask over a
    // live canvas is one more off-screen pass on the phone's GPU, every frame
    if (coarse && cv.classList.contains('hx-dust')) { L.fadeTop = .35; cv.style.webkitMaskImage = 'none'; cv.style.maskImage = 'none'; }
    L.resize = function () {
      var r = cv.getBoundingClientRect(); L.W = M.max(1, r.width); L.H = M.max(1, r.height);
      cv.width = M.round(L.W * DPR); cv.height = M.round(L.H * DPR); L.pts = null;
    };
    L.resize();
    if ('ResizeObserver' in W) new ResizeObserver(L.resize).observe(cv); else W.addEventListener('resize', L.resize);
    if ('IntersectionObserver' in W) new IntersectionObserver(function (e) { L.vis = e[0].isIntersecting; if (L.vis) { if (!L.warm) { L.warm = 1; L.prewarm(); } wake(); } }, { rootMargin: '60px 0px' }).observe(cv);
    else L.vis = true;
  }
  // the logo's own pixels become the spawn points, so the sparks rise out of the letters
  Layer.prototype.logoPts = function () {
    var L = this, img = L.o.img(); if (!img) return null;
    var cr = L.cv.getBoundingClientRect(), ir = img.getBoundingClientRect();
    if (!ir.width) return null;
    var ox = ir.left - cr.left, oy = ir.top - cr.top, w = M.round(ir.width), h = M.round(ir.height), pts = [];
    try {
      var c = d.createElement('canvas'); c.width = w; c.height = h; var g = c.getContext('2d'); g.drawImage(img, 0, 0, w, h);
      var px = g.getImageData(0, 0, w, h).data;
      for (var y = 0; y < h; y += 2) for (var x = 0; x < w; x += 2) if (px[(y * w + x) * 4 + 3] > 140) pts.push([ox + x, oy + y]);
    } catch (e) { pts = []; }
    if (pts.length < 20) { pts = []; for (var i = 0; i < 300; i++) pts.push([ox + M.random() * w, oy + h * (.25 + M.random() * .6)]); }
    return pts;
  };
  Layer.prototype.spawn = function () {
    var L = this, o = L.o, col = (M.random() * L.pal.cols.length) | 0;
    if (o.mode === 'logo') {
      if (!L.pts) L.pts = L.logoPts(); if (!L.pts || !L.pts.length) return;
      var p = L.pts[(M.random() * L.pts.length) | 0];
      L.P.push({ x: p[0], y: p[1], vx: (M.random() - .5) * 14, vy: -12 - M.random() * 22, life: 1.3 + M.random() * 1.1, t: 0, s: 1.4 + M.random() * 2.2, col: col, tw: M.random() * 6.28 });
    } else if (o.crisp) {                                     // the footer's dust and sparks, rising from the bottom of a band
      var spark = M.random() < .3;
      L.P.push({ x: M.random() * L.W, y: L.H + 6, vx: (M.random() - .5) * (spark ? 40 : 20), vy: spark ? -40 - M.random() * 60 : -24 - M.random() * 40, life: spark ? 2.4 + M.random() * 2 : 5 + M.random() * 5, t: 0, s: spark ? 3 + M.random() * 5 : 2 + M.random() * 4, col: (M.random() * 4) | 0, tw: M.random() * 6.28, fc: 1 });
    } else {                                                  // rise: from the bottom edge, drifting up through the layer
      L.P.push({ x: M.random() * L.W, y: L.H + 4, vx: (M.random() - .5) * 8, vy: -(o.speed || 26) * (.6 + M.random() * .8), life: o.life || 6, t: 0, s: (o.size || 1) * (.8 + M.random() * 1.8), col: col, tw: M.random() * 6.28 });
    }
  };
  Layer.prototype.step = function (dt, draw) {
    var L = this, o = L.o, rate = o.mode === 'logo' ? (o.rate || 16) : (o.rate || 8) * L.W / 390;
    L.acc += rate * dt; while (L.acc >= 1) { L.acc -= 1; if (L.P.length < (o.max || 160)) L.spawn(); }
    var ctx = L.ctx;
    if (draw) { ctx.setTransform(DPR, 0, 0, DPR, 0, 0); ctx.clearRect(0, 0, L.W, L.H); ctx.globalCompositeOperation = L.pal.blend; }
    for (var i = L.P.length - 1; i >= 0; i--) {
      var p = L.P[i]; p.t += dt;
      if (p.t >= p.life || p.y < -10) { L.P.splice(i, 1); continue; }
      if (o.mode === 'logo') {                                 // the footer's motion, scaled to the small logo
        var dr = M.pow(.12, dt); p.vx *= dr; p.vy = p.vy * dr - 3 * dt; p.x += p.vx * dt + M.sin(T * 1.6 + p.tw) * 4 * dt; p.y += p.vy * dt;
        if (!draw) continue;
        var fl = p.t / p.life, al = (fl < .08 ? fl / .08 : 1 - (fl - .08) / .92) * (.7 + .3 * M.sin(T * 7 + p.tw));
        ctx.globalAlpha = M.max(0, al); var ss = p.s * (1.15 - fl * .4);
        ctx.drawImage(crisp(L.pal.cols[p.col]), p.x - ss, p.y - ss, ss * 2, ss * 2);
        continue;
      }
      if (p.fc) {
        var dq = M.pow(.12, dt); p.vx *= dq; p.vy = p.vy * dq - 6 * dt; if (p.vy > -14) p.vy = -14;
        p.x += p.vx * dt + M.sin(T * 1.6 + p.tw) * 8 * dt; p.y += p.vy * dt;
        if (!draw) continue;
        var fq = p.t / p.life, aq = (fq < .08 ? fq / .08 : 1 - (fq - .08) / .92) * (.7 + .3 * M.sin(T * 7 + p.tw)) * M.min(1, (p.y / L.H) * 1.8);
        ctx.globalAlpha = M.max(0, aq); var sq = p.s * (1.15 - fq * .4);
        ctx.drawImage(crispW(FCOLS[p.col]), p.x - sq, p.y - sq, sq * 2, sq * 2);
        continue;
      }
      p.vx *= M.pow(.5, dt); p.x += p.vx * dt + M.sin(T * 1.3 + p.tw) * 5 * dt; p.y += p.vy * dt;
      if (!draw) continue;
      var f = p.t / p.life, a = (f < .12 ? f / .12 : 1 - (f - .12) / .88) * (.7 + .3 * M.sin(T * 5 + p.tw));
      if (o.mode !== 'logo') a *= M.min(1, (p.y / L.H) * 1.6);   // the thread thins out as it rises
      if (L.fadeTop) a *= M.max(0, M.min(1, p.y / (L.H * L.fadeTop)));
      ctx.globalAlpha = M.max(0, a) * L.pal.amax * (o.alpha || 1);
      var s = p.s * 4 * (1.1 - f * .35);
      ctx.drawImage(sprite(L.pal.cols[p.col], L.pal.core), p.x - s / 2, p.y - s / 2, s, s);
    }
    if (draw) { ctx.globalAlpha = 1; ctx.globalCompositeOperation = 'source-over'; }
  };
  Layer.prototype.prewarm = function () { for (var k = 0; k < 75; k++) this.step(1 / 30, false); };
  function frame(now) {
    raf = 0; var dt = M.min(.05, last ? (now - last) / 1000 : .016); last = now; T += dt;
    var any = false;
    for (var i = 0; i < layers.length; i++) { var L = layers[i]; if (!L.vis) continue; any = true; L.step(dt, true); }
    if (any) raf = requestAnimationFrame(frame); else last = 0;
  }
  function wake() { if (!raf) raf = requestAnimationFrame(frame); }
  var API = {
    add: function (cv, o) { if (!cv || !cv.getContext) return null; var L = new Layer(cv, o || {}); layers.push(L); return L; },
    relayout: function () { layers.forEach(function (L) { L.pts = null; }); }
  };
  W.AfDust = API;
  function boot() {
    // 1) the header logo: sparks rise out of the letters
    var brand = d.querySelector('.hdr .brand');
    if (brand) {
      var c = d.createElement('canvas'); c.className = 'brand-fx'; c.setAttribute('aria-hidden', 'true'); brand.insertBefore(c, brand.firstChild);
      API.add(c, { mode: 'logo', pal: 'logo', rate: 13, max: 40, img: function () { var a = brand.querySelectorAll('img'); for (var i = 0; i < a.length; i++) if (a[i].offsetWidth) return a[i]; return null; } });
      W.addEventListener('load', API.relayout);
      if (d.fonts && d.fonts.ready) d.fonts.ready.then(API.relayout);
    }
    // 2) every other layer is declared in the page: <canvas data-dust="rise|seam" data-pal="light|band">
    Array.prototype.forEach.call(d.querySelectorAll('canvas[data-dust]'), function (cv) {
      var kind = cv.getAttribute('data-dust');
      API.add(cv, kind === 'seam'
        ? { mode: 'rise', pal: cv.getAttribute('data-pal') || 'light', rate: 5, speed: 22, life: 4.2, size: .8, max: 70, alpha: .85 }
        : { mode: 'rise', pal: cv.getAttribute('data-pal') || 'light', rate: +(cv.getAttribute('data-rate') || 9), speed: 30, life: 6.5, size: 1, max: 140, crisp: cv.hasAttribute('data-crisp') });
    });
  }
  if (d.readyState === 'loading') d.addEventListener('DOMContentLoaded', boot); else boot();
})(window);
