/* AfSound - the Lumen concept's sound design. Pure Web Audio, synthesized in code: nothing to download, nothing licensed.
   THE WEBSITE SOUND STANDARD (BUILD-BRIEF "Sound on websites", 2026-12-03): felt, not heard - the page plays at -32 LUFS
   integrated (+-2), no peak above -10 dBFS, set by ONE constant (LIVE_GAIN). No music, no ambient bed: only small
   one-shots per moment - a whisper as sections arrive, soft taps, a chime when the 87 number completes, a bell when a
   money arc lands on Harbor, Amie's chat bubbles, a calm swell at the footer. Starts on the first tap of the
   first touch anywhere on the page (no visible button; browsers allow sound only after a touch). No ConvolverNode (a short filtered echo instead), light on phones.
   Video: when tools/smooth.py's clock (window.__vt) is present, every call is logged to window.__sndlog with the page time
   and window.__renderSound(events, seconds) renders the same soundtrack offline -> Promise<AudioBuffer>. */
(function (W) {
  'use strict';
  var M = Math;
  var mtof = function (m) { return 440 * M.pow(2, (m - 69) / 12); };
  function rng(s) { var a = s >>> 0; return function () { a = a + 0x6D2B79F5 | 0; var t = M.imul(a ^ a >>> 15, 1 | a); t = t + M.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
  // website level: felt, not heard (-32 LUFS on the page; smooth.py prints PAGE SOUND LEVEL ... PASS/FIX and the factor to apply here)
  var LIVE_GAIN = 0.22;

  // the noise samples are made before the first touch (idle time), so the touch handler only wires nodes
  var NZ = {};
  function noiseData(R) {
    var n = M.round(R * 2); if (NZ[n]) return NZ[n];
    var d = new Float32Array(n), rr = rng(3); for (var i = 0; i < n; i++) d[i] = rr() * 2 - 1; return (NZ[n] = d);
  }
  function Engine(ctx) {
    var R = ctx.sampleRate, E = {}, r = rng(17);
    var NOISE = ctx.createBuffer(1, M.round(R * 2), R); NOISE.getChannelData(0).set(noiseData(R));
    var comp = ctx.createDynamicsCompressor(); comp.threshold.value = -20; comp.ratio.value = 3; comp.attack.value = 0.005; comp.release.value = 0.3;
    var master = ctx.createGain(); master.gain.value = 0; comp.connect(master); master.connect(ctx.destination);
    // space without a convolver: a short filtered feedback echo
    var dl = ctx.createDelay(0.6); dl.delayTime.value = 0.13; var fb = ctx.createGain(); fb.gain.value = 0.3; var lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 2600;
    dl.connect(lp); lp.connect(fb); fb.connect(dl); var wet = ctx.createGain(); wet.gain.value = 0.32; lp.connect(wet); wet.connect(comp);
    var sfx = ctx.createGain(); sfx.gain.value = 1; sfx.connect(comp); var send = ctx.createGain(); send.gain.value = 0.4; sfx.connect(send); send.connect(dl);
    function pan(node, p) { if (!ctx.createStereoPanner) return node; var s = ctx.createStereoPanner(); s.pan.value = p; node.connect(s); return s; }
    function env(g, t, a, peak, d) { g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(peak, t + a); g.gain.setTargetAtTime(0, t + a, d / 4); }
    function osc(t, type, f0, f1, fd, a, peak, d, p) {
      var o = ctx.createOscillator(); o.type = type; o.frequency.setValueAtTime(f0, t); if (f1 !== f0) o.frequency.exponentialRampToValueAtTime(f1, t + fd);
      var g = ctx.createGain(); env(g, t, a, peak, d); o.connect(g); pan(g, p || 0).connect(sfx);
      o.start(t); o.stop(t + a + d * 1.6 + 0.05);
    }
    function noise(t, dur, type, f0, f1, q, peak, a, p) {
      var s = ctx.createBufferSource(); s.buffer = NOISE; s.loop = true;
      var bq = ctx.createBiquadFilter(); bq.type = type; bq.Q.value = q; bq.frequency.setValueAtTime(f0, t); bq.frequency.exponentialRampToValueAtTime(f1, t + dur);
      var g = ctx.createGain(); env(g, t, a, peak, M.max(0.01, dur - a));
      s.connect(bq); bq.connect(g); pan(g, p || 0).connect(sfx); s.start(t, r() * 1.5); s.stop(t + dur + 0.5);
    }
    function bell(t, f, v, d, p) {                          // a soft glass bell: a few inharmonic partials
      [[1, 1], [2.76, 0.3], [5.4, 0.1]].forEach(function (h, i) { osc(t, 'sine', f * h[0], f * h[0], 0, 0.003, v * h[1], d / (1 + i * 0.8), p); });
    }
    var FX = {
      hello: function (t) { noise(t, 0.8, 'bandpass', 300, 2000, 1.1, 0.22, 0.1, 0); bell(t + 0.12, 1046.5, 0.3, 1.6, -0.1); bell(t + 0.24, 1568, 0.22, 1.8, 0.15); },
      tap: function (t) { osc(t, 'sine', 920, 620, 0.06, 0.002, 0.32, 0.09); noise(t, 0.018, 'highpass', 4200, 4200, 0.7, 0.06, 0.001); },
      tick: function (t) { noise(t, 0.016, 'bandpass', 2800, 2500, 2.2, 0.24, 0.001); osc(t, 'sine', 1800, 1800, 0, 0.001, 0.06, 0.03); },
      whoosh: function (t) { noise(t, 0.9, 'bandpass', 260, 1700, 1.2, 0.2, 0.5, -0.2); noise(t + 0.08, 0.8, 'bandpass', 380, 2300, 1.6, 0.1, 0.45, 0.25); },
      chime: function (t) { bell(t, 1318.5, 0.3, 2.2, -0.15); bell(t + 0.14, 1975.5, 0.26, 2.6, 0.15); bell(t + 0.3, 2637, 0.1, 2.4, 0); },
      land: function (t) { bell(t, 1568, 0.14, 1.3, -0.3); osc(t, 'sine', 196, 150, 0.4, 0.01, 0.12, 0.5); },
      msg: function (t) { osc(t, 'sine', 560, 900, 0.07, 0.003, 0.3, 0.12, 0.15); osc(t + 0.05, 'sine', 1350, 1350, 0, 0.002, 0.07, 0.12, 0.15); },
      sent: function (t) { osc(t, 'sine', 980, 640, 0.06, 0.002, 0.22, 0.08, -0.15); noise(t, 0.05, 'bandpass', 1800, 3600, 1, 0.05, 0.01, -0.15); },
      done: function (t) { bell(t, 1046.5, 0.24, 2, -0.2); bell(t + 0.12, 1318.5, 0.24, 2.2, 0); bell(t + 0.24, 1568, 0.26, 2.8, 0.2); },
      typing: function (t) { for (var i = 0; i < 3; i++) noise(t + i * 0.13, 0.02, 'bandpass', 3000, 2800, 3, 0.05, 0.002, 0.2); },
      swell: function (t) { noise(t, 2.6, 'bandpass', 180, 1200, 0.9, 0.16, 2.2, 0); bell(t + 1.6, 784, 0.16, 3.5, -0.3); bell(t + 1.9, 1174.7, 0.12, 3.5, 0.3); }
    };
    E.fx = function (name, t) { if (FX[name]) FX[name](t); };
    E.begin = function (t) { master.gain.setValueAtTime(0, t); master.gain.linearRampToValueAtTime(LIVE_GAIN, t + 0.04); };   // short fade-in: no click, no gap
    E.mute = function (m, t) { master.gain.cancelScheduledValues(t); master.gain.setTargetAtTime(m ? 0 : LIVE_GAIN, t, 0.12); };
    return E;
  }

  var S = { on: false, muted: false, scene: 'main' };
  var logMode = !!W.__vt, ctx = null, eng = null, begun = false, listening = false;
  // tools\sound-unlock.js present (loaded before this file): IT owns every gesture, resume and interruption; this file
  // keeps its own listeners only as the fallback when that file failed to load
  var UNL = !!W.SoundUnlock && !logMode;
  if (logMode) W.__sndlog = [];
  function now() { return logMode ? performance.now() / 1000 : (ctx ? ctx.currentTime + 0.02 : 0); }
  function log(cmd, arg) { W.__sndlog.push({ t: now(), cmd: cmd, arg: arg }); }
  // THE UNLOCK: every gesture kind, document level, capture, passive. Phones: a scroll is no gesture, but the touchend of a
  // short swipe, a tap, a click or a key is - whichever comes first unlocks. The listeners stay until the context RUNS
  // (a touchstart that turns into a scroll may be refused), then go away. No retry loop: only real gestures retry.
  var EV = ['pointerdown', 'touchstart', 'touchend', 'pointerup', 'click', 'keydown'], LO = { capture: true, passive: true };
  function listen(on) {
    if (UNL || on === listening) return; listening = on;
    EV.forEach(function (e) { (on ? document.addEventListener : document.removeEventListener).call(document, e, gesture, LO); });
  }
  function silentTick() {                                     // iOS: one silent sample inside the gesture opens the output
    try { var o = ctx.createBufferSource(); o.buffer = ctx.createBuffer(1, 1, ctx.sampleRate); o.connect(ctx.destination); o.start(0); } catch (e) { /* */ }
  }
  function running() { return ctx && ctx.state === 'running'; }
  function settle() { if (running()) { listen(false); if (S.debug.perfRunning == null) S.debug.perfRunning = performance.now(); if (!begun) beginNow(); } }
  function beginNow() {                                        // first sound: scheduled right at the clock, heard within ~20-40 ms
    begun = true; var t = ctx.currentTime + 0.005; eng.begin(t); eng.fx('hello', t);
    S.debug.firstAt = t; S.debug.ctxAtBegin = ctx.currentTime; S.debug.perfAtBegin = performance.now();
  }
  function gesture(ev) {
    if (S.debug.gestureAt == null) { S.debug.gestureAt = performance.now(); S.debug.gestureType = ev && ev.type; }
    if (logMode) { listen(false); S.start(); return; }
    if (S.muted && S.on) return;
    if (!ctx) { S.start(); return; }
    if (!running()) { silentTick(); try { var pr = ctx.resume(); if (pr && pr.then) pr.then(settle, function () { /* */ }); } catch (e) { /* */ } }
    settle();
  }
  S.debug = {};
  function build() {                                           // the ONE AudioContext + graph; made inside the first gesture
    if (ctx || logMode) return ctx;
    var AC = W.AudioContext || W.webkitAudioContext; if (!AC) return null;
    try { if (navigator.audioSession) navigator.audioSession.type = 'playback'; } catch (e) { /* */ }
    try { ctx = new AC({ latencyHint: 'interactive' }); } catch (e) { try { ctx = new AC(); } catch (e2) { return null; } }
    eng = Engine(ctx);
    S.debug.ctx = ctx;
    ctx.onstatechange = function () {
      if (running()) settle();
      else if (!document.hidden && !S.muted && ctx.state !== 'closed') listen(true);   // iOS interruption (call, Siri): the next touch brings it back
    };
    return ctx;
  }
  S.ac = function () { return build(); };
  S.wants = function () { return !S.muted; };
  S.start = function () {                                      // safe to call twice, from any gesture handler (site.js included)
    if (S.on) { if (S.muted) S.mute(false); else if (ctx && !running()) gesture({ type: 'start' }); return; }
    S.on = true; S.muted = false; S.ui();
    if (logMode) { begun = true; log('begin'); log('fx', 'hello'); return; }
    if (!build()) return;
    silentTick();
    try { if (!running()) { var pr = ctx.resume(); if (pr && pr.then) pr.then(settle, function () { /* */ }); } } catch (e) { /* */ }
    // scheduled at once on the new clock: a refused gesture leaves the clock frozen at 0, so the hello still sounds the
    // instant a later gesture lets it run - never late, never twice
    beginNow();
    settle();
  };
  document.addEventListener('visibilitychange', function () {
    if (!ctx) return;
    if (document.hidden) { if (ctx.state === 'running') ctx.suspend(); }
    else if (!S.muted) { var pr = ctx.resume(); if (pr && pr.then) pr.then(settle, function () { listen(true); }); listen(!running()); }
  });
  S.mute = function (m) {
    S.muted = m; S.ui();
    if (logMode) { log('mute', m); return; }
    if (!eng) return; if (!m && !running()) { ctx.resume(); listen(true); } eng.mute(m, ctx.currentTime);
  };
  S.toggle = function () { if (!S.on) S.start(); else S.mute(!S.muted); };
  S.fx = function (name) {
    if (!S.on || S.muted) return;
    if (logMode) { log('fx', name); return; }
    if (eng && begun) eng.fx(name, now());
  };
  S.setScene = function (name) { S.scene = name; };
  S.render = function (events, seconds, rate) {
    rate = rate || 48000; var oc = new OfflineAudioContext(2, M.ceil(seconds * rate), rate), e = Engine(oc);
    events.forEach(function (ev) {
      if (ev.cmd === 'begin') e.begin(ev.t);
      else if (ev.cmd === 'mute') e.mute(ev.arg, ev.t);
      else if (ev.cmd === 'fx') e.fx(ev.arg, ev.t);
    });
    return oc.startRendering();
  };
  // ---- the toggle in the header
  var btns = [];
  S.ui = function () {
    var live = S.on && !S.muted;
    document.documentElement.classList.toggle('snd-on', live); document.documentElement.classList.toggle('snd-heard', S.on);
    btns.forEach(function (b) { b.setAttribute('aria-pressed', String(live)); b.setAttribute('aria-label', live ? 'Turn sound off' : 'Turn sound on'); var t = b.querySelector('.snd-t'); if (t) t.textContent = live ? 'Sound on' : S.on ? 'Sound off' : 'Tap for sound'; });
  };
  function wire() {
    if (UNL) {                                                 // the opening screen catches the first touch (index.html: #intro + window.__suEnter)
      var cv = document.getElementById('intro'), CATCH = !!(cv && document.documentElement.classList.contains('su-on'));
      W.SoundUnlock({ context: S.ac, start: S.start, isOn: S.wants, cover: CATCH ? cv : null,
        onEnter: CATCH ? function () {
          if (W.__suEnter) W.__suEnter();                      // intro.js: fires 'su:enter', the exit glide, the hero entrance
          else { document.documentElement.classList.remove('hx-wait'); cv.style.transition = 'opacity .5s ease'; cv.style.opacity = '0'; }
        } : null });
    }
    // no visible button (his call 2026-12-03): sound arms itself on the first touch anywhere and plays from then on
    S.ui();
    // soft taps on buttons, links and choices
    document.addEventListener('click', function (e) {
      var el = e.target.closest && e.target.closest('button, .btn, a, [role="button"], input[type="range"]');
      if (!el || !begun) return; S.fx('tap');
    }, true);
    // a whisper of air as each section arrives (never more than one every 1.6 s)
    if ('IntersectionObserver' in W) {
      var lastW = -9;
      var io = new IntersectionObserver(function (ents) {
        ents.forEach(function (en) {
          if (!en.isIntersecting) return;
          var t = performance.now() / 1000; if (t - lastW < 1.6) return; lastW = t; S.fx('whoosh');
        });
      }, { rootMargin: '-30% 0px -30% 0px' });
      Array.prototype.forEach.call(document.querySelectorAll('main > section'), function (s) { io.observe(s); });
      var ftr = document.querySelector('.ftr');
      if (ftr) new IntersectionObserver(function (ents) {
        var en = ents[0];
        if (en.isIntersecting && S.scene !== 'footer') { S.setScene('footer'); S.fx('swell'); }
        else if (!en.isIntersecting && S.scene === 'footer') S.setScene('main');
      }, { threshold: 0.25 }).observe(ftr);
    }
  }
  listen(true);                                                // armed at once, before DOMContentLoaded: the very first touch counts
  (W.requestIdleCallback || function (f) { setTimeout(f, 200); })(function () { noiseData(48000); noiseData(44100); });
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', wire); else wire();
  W.AfSound = S;
  W.__renderSound = S.render;
})(window);
