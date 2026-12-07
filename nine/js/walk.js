/* NINE round 3 - «a walk from your hotel», as a race: three padel balls walk the real OSRM foot routes from the Main avenue Beach
   Hotel, the Palma Rima and The strip Beach Club at walking pace (1 min = 0.16 s), bouncing like a ball dribbled down the road;
   each lands on the NINE court, hits the back glass (the glass flashes, the glass sound, «off the glass» counts) and rests.
   Starts by itself when the map is on screen, once; «Race them again» replays. Only transforms on small SVG groups. */
(function (W) {
  'use strict';
  var D = document, M = Math, fig = D.getElementById('walk'); if (!fig) return;
  var svg = fig.querySelector('svg'); if (!svg) return;
  var NS = 'http://www.w3.org/2000/svg', fx = D.getElementById('wfx'), cnt = D.getElementById('wpops'), go = D.getElementById('wgo');
  var court = svg.querySelector('.wct'), tr = court.getAttribute('transform').match(/[-\d.]+/g).map(Number), CX = tr[0], CY = tr[1], CW = 64, CH = 32;
  var MINS = [17, 10, 21], PACE = 0.16, raf = 0, t0 = 0, hits = 0, running = false;
  var RM = W.matchMedia && W.matchMedia('(prefers-reduced-motion: reduce)').matches, STILL = /still/.test(location.hash);
  function snd(n, o) { if (W.NINESound) W.NINESound.fx(n, o); }
  var B = [0, 1, 2].map(function (i) {
    var path = D.getElementById('wk' + i), g = D.getElementById('wb' + i);
    var L = path.getTotalLength(), end = path.getPointAtLength(L), fromLeft = path.getPointAtLength(L * 0.9).x < end.x;
    var glassX = fromLeft ? CX + CW - 1.6 : CX + 1.6;                     // it flies on to the far glass wall
    var restX = fromLeft ? CX + CW * (0.62 + i * 0.05) : CX + CW * (0.38 - i * 0.05), restY = CY + CH * (0.3 + i * 0.2);
    return { path: path, g: g, sh: g.querySelector('.wbs'), up: g.querySelector('.wbu'), L: L, end: end, gx: glassX, gy: CY + CH * (0.28 + i * 0.22),
      rx: restX, ry: restY, wall: D.getElementById(fromLeft ? 'wgR' : 'wgL'), dur: MINS[i] * PACE, hops: M.round(L / 15),
      min: svg.querySelector('.wh[data-i="' + i + '"] .wmin'), state: 0 };
  });
  function place(b, x, y, h) {
    b.g.setAttribute('transform', 'translate(' + x.toFixed(2) + ' ' + y.toFixed(2) + ')');
    b.up.setAttribute('transform', 'translate(0 ' + (-h).toFixed(2) + ')');
    var k = M.max(0.45, 1 - h / 18); b.sh.setAttribute('transform', 'scale(' + k.toFixed(3) + ')'); b.sh.style.opacity = k;
  }
  function ring(x, y) {
    var c = D.createElementNS(NS, 'circle'); c.setAttribute('class', 'wring'); c.setAttribute('cx', x); c.setAttribute('cy', y); c.setAttribute('r', 2); fx.appendChild(c);
    var s = performance.now();
    (function f(n) { var u = M.min(1, (n - s) / 650); c.setAttribute('r', (2 + u * 13).toFixed(2)); c.style.opacity = 1 - u; if (u < 1) requestAnimationFrame(f); else c.remove(); })(s);
  }
  function flash(el) { el.classList.remove('hit'); void el.getBBox(); el.classList.add('hit'); }
  function ease(u) { return u < 0.5 ? 2 * u * u : 1 - M.pow(-2 * u + 2, 2) / 2; }
  /* the camera: when the first ball reaches NINE the map leans in on the court (viewBox), the glass hits play big, then it pulls back */
  var VB = svg.getAttribute('viewBox').split(' ').map(Number), FW = VB[2], FH = VB[3], ZW = 150, ZH = ZW * FH / FW;
  var zx = M.max(0, M.min(FW - ZW, CX + CW / 2 - ZW / 2)), zy = M.max(0, M.min(FH - ZH, CY + CH / 2 - ZH / 2 + 8));
  function cam(t) {
    var a = B[0].dur - 0.35, b = a + 0.7, c = B[2].dur + 0.24 + 1.05 + 0.5, d = c + 0.9, k;
    if (t <= a || t >= d) k = 0; else if (t < b) k = ease((t - a) / (b - a)); else if (t <= c) k = 1; else k = 1 - ease((t - c) / (d - c));
    svg.setAttribute('viewBox', (zx * k).toFixed(2) + ' ' + (zy * k).toFixed(2) + ' ' + (FW + (ZW - FW) * k).toFixed(2) + ' ' + (FH + (ZH - FH) * k).toFixed(2));
    return t < d;
  }
  function frame(now) {
    var t = (now - t0) / 1000, live = cam(t);
    B.forEach(function (b, i) {
      var st = i * 0.12, u = (t - st) / b.dur;
      if (u < 0) { b.g.classList.remove('on'); return; }
      b.g.classList.add('on');
      if (u < 1) {                                                          // the walk: along the route at a steady pace, dribbled
        live = true; var w = 0.08 + 0.92 * u, p = b.path.getPointAtLength(b.L * w), hop = M.abs(M.sin(M.PI * b.hops * u));
        place(b, p.x, p.y, 2 + hop * 6.5); b.path.style.strokeDashoffset = (1 - w).toFixed(4);
        b.min.textContent = M.round(MINS[i] * u); return;
      }
      b.min.textContent = MINS[i]; b.path.style.strokeDashoffset = 0;
      var v = (t - st - b.dur) / 1.05;                                      // on court: bounce on the floor, the glass, then rest
      if (v < 1) {
        live = true;
        if (v < 0.42) { var a = v / 0.42, x = b.end.x + (b.gx - b.end.x) * a, y = b.end.y + (b.gy - b.end.y) * a; place(b, x, y, 4 * 10 * a * (1 - a) + 1.5); if (b.state < 1) { b.state = 1; snd('floor', { v: 0.3 }); } }
        else { var c = (v - 0.42) / 0.58, e = ease(c), x2 = b.gx + (b.rx - b.gx) * e, y2 = b.gy + (b.ry - b.gy) * e; place(b, x2, y2, M.abs(M.sin(M.PI * 2 * c)) * 6 * (1 - c));
          if (b.state < 2) { b.state = 2; hits++; cnt.textContent = hits; flash(b.wall); ring(b.gx, b.gy - 2); snd('pop', { v: 0.45, f: 1 + i * 0.06 }); } }
        return;
      }
      if (b.state < 3) { b.state = 3; place(b, b.rx, b.ry, 0); }
    });
    if (live) raf = requestAnimationFrame(frame); else { running = false; fig.classList.add('done'); }
  }
  function reset() { hits = 0; cnt.textContent = 0; B.forEach(function (b) { b.state = 0; b.g.classList.remove('on'); b.path.style.strokeDashoffset = 1; b.min.textContent = 0; }); }
  function end() { svg.setAttribute('viewBox', VB.join(' ')); hits = 3; cnt.textContent = 3; B.forEach(function (b, i) { b.state = 3; b.g.classList.add('on'); b.path.style.strokeDashoffset = 0; b.min.textContent = MINS[i]; place(b, b.rx, b.ry, 0); }); fig.classList.add('done'); }
  function run() { if (running) return; if (RM || STILL) { end(); return; } running = true; fig.classList.remove('done'); reset(); cancelAnimationFrame(raf); t0 = performance.now(); raf = requestAnimationFrame(frame); }
  reset();
  if (RM || STILL) end();
  else if ('IntersectionObserver' in W) {
    var io = new IntersectionObserver(function (es) { es.forEach(function (en) { if (en.isIntersecting) { io.disconnect(); setTimeout(run, 250); } }); }, { threshold: 0.3 });
    io.observe(svg);
  } else end();
  go.addEventListener('click', run);
})(window);
