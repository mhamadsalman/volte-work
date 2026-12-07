/* sound.js - Orbit's sound as a RECIPE on the ONE shared engine (assets/site-sound-mix.js = Websites\tools\site-sound-mix.js; LIBRARY: site-sound-mix).
   Since 1205e the hand-made engine is gone. This file is (1) the recipe: master level, the bus table, the scenes, the interactions, the mixer's paste;
   (2) QSound, the small adapter the section files already use, so every sound and every moment stays where it was:
       QSound.define(name, fn)   fn(k, t, o): k.osc / k.noise / k.bell / k.ctx / k.out / k.rnd  (the same kit as before; peaks .05-.35)
       QSound.play(name, opts)   opts.pan -1..1, opts.gain 0..1.5, opts.rate pitch factor (+ anything the sound reads itself, e.g. o.f, o.n)
       QSound.duck(level, sec)   fades everything (the power cut, the live radio)
       QSound.toggle() / mute(bool) / on / muted   the header button
   Every sound goes through the engine's buses, ducking, rate limiter, limiter + guard, phone-speaker shaping, the ?mix=1 mixer and sound_mix.py.
   VOLUMES LIVE IN ONE PLACE: `gain` (master dB) + `bus` (dB per bus) + DB (dB per sound) + `mix` (the paste from ?mix=1).
   THE CHECK: python Websites\tools\sound_mix.py clients\orbit-concept\site\index.html  -> SOUND MIX PASS.
   The sound starts on the visitor's first swipe (the inline first-swipe script, window.__fsEngine = 'SND', + sound-unlock.js): the air fades in
   (the smooth start) and Orbit's hello plays: the hello and the hero's rising air and bloom are FIRST-TOUCH CUES (unlock: true), so they pass the
   engine's first-second calm and the master rises to full in ~250 ms under them. No ConvolverNode. */
(function (W) {
  'use strict';
  if (W.QSound || !W.SiteSound) return;
  var M = Math, d = document;

  /* ---- which bus each sound lives on: 'ui' = small touch sounds (rate-limited, never louder than the accents), everything else = 'accent' ---- */
  var UI = { tap: 1, tick: 1, pop: 1, 'bd-tick': 1, 'px-tick': 1, 'fg-stop': 1, 'dv-pick': 1, 'tf-flip': 1, 'qp-switch': 1, 'st-off': 1, 'hm-off': 1, 'qm-nope': 1, 'qm-dial': 1, 'qp-dial': 1, 'hp-key': 1, 'sh-fold': 1, 'hm-pick': 1, 'dv-turn': 1, 'fg-pick': 1, 'fg-down': 1 };
  /* ---- THE LEVEL TABLE (dB per sound, on top of its bus) ---- */
  var DB = { whoosh: -3, 'hero-dive': 0, 'hero-bloom': 0, 'hero-land': -3, 'bd-tick': -1, 'px-tick': 0, 'fg-stop': -1, 'fi-bell': -2, 'qp-cut': 1, 'px-conf': -2, 'hp-ring': -1, 'fg-up': -3, 'fg-down': -2 };
  /* how long each rings (s): a short tick must not hold the ui bus's two voices */
  var RING = { hello: 2, tick: .05, 'bd-tick': .05, 'px-tick': .06, 'fg-stop': .08, tap: .12, pop: .15, 'dv-pick': .12, 'tf-flip': .1, 'qp-switch': .08,
               whoosh: .9, 'hero-dive': 1.4, 'hero-bloom': 2.2, chime: 2, swell: 3, 'fi-bell': 1.2, 'px-chime': 1.2, 'fg-done': 1.2, 'qp-on': 1.6, 'fg-up': .34, 'fg-down': .1 };
  /* the first-touch cues: the unlock gesture's own sounds (they pass the first-second calm; the engine's header) */
  var FIRST = { hello: 1, 'hero-dive': 1, 'hero-bloom': 1 };
  /* sounds that carry their own pitch step (a rising run of digits, the dial): the engine's random pitch stays off */
  var OWN = { 'bd-tick': 1, 'px-tick': 1, 'fg-stop': 1, 'fg-up': 1, 'fg-down': 1 };

  var SND = W.SiteSound({
    name: 'orbit',
    gain: -17,                                              // master dB
    bus: { amb: -6, music: 0, ui: -2, accent: 0 },           // THE ONE TABLE (dB per bus)
    phone: { hp: 150, presence: 2.5, on: 'touch' },         // a phone speaker plays almost nothing under 150 Hz
    duck: { db: -6, hold: 0.35, release: 0.8 },             // the air dips under every accent
    space: { time: 0.14, fb: 0.28, lp: 2400, wet: 0.3, send: { amb: 0.1, ui: 0.3, accent: 0.38, music: 0.3 } },   // the short echo Orbit always had
    hello: 'hello',                                         // Orbit's first-touch hello (a first-touch cue: see FIRST)
    calm: 1.0,                                              // no other cue in the first second
    cueGap: 0.16, maxUi: 3,                                 // a typed number and a turning dial keep their run of ticks
    layers: {
      air: { bus: 'amb', bed: { n: 'pink', type: 'bandpass', f: 880, q: 0.55, v: 0.5, lfo: [[0.05, 0.16], [0.13, 0.08]] } }   // warm air: the welcome that fades in on the first swipe
    },
    scenes: {
      hero:    { el: '#top', layers: { air: 1 }, demo: [[1.6, 'hero-dive'], [3.4, 'hero-bloom'], [8, 'whoosh']] },
      app:     { el: '#doors', layers: { air: 0.8 }, demo: [[1.5, 'whoosh'], [4, 'st-on'], [7, 'tap'], [9, 'st-off']] },
      bundles: { el: '#bundles', layers: { air: 0.8 }, demo: [[1.5, 'whoosh'], [3.5, 'bd-tick'], [3.8, 'bd-tick', { rate: 1.05 }], [4.1, 'bd-tick', { rate: 1.1 }], [4.4, 'bd-tick', { rate: 1.15 }], [6.5, 'bd-fam'], [9, 'tap']] },
      fiveg:   { el: '#fiveg', layers: { air: 0.9 }, demo: [[1.5, 'whoosh'], [3.5, 'fg-go'], [4.0, 'fg-stop'], [4.3, 'fg-stop', { rate: 1.12 }], [4.6, 'fg-stop', { rate: 1.24 }], [5.2, 'fg-done'], [9, 'tap']] },
      home:    { el: '#home', layers: { air: 0.8 }, demo: [[1.5, 'whoosh'], [4, 'hm-on', { arg: { n: 3 } }], [6.5, 'hm-off'], [8.5, 'hm-link']] },
      prefix:  { el: '#prefix', layers: { air: 0.9 }, demo: [[1.5, 'whoosh'], [3.2, 'px-conf'], [5, 'px-tick'], [5.2, 'px-tick', { rate: 1.06 }], [5.4, 'px-tick', { rate: 1.12 }], [5.6, 'px-tick', { rate: 1.18 }], [5.8, 'px-tick', { rate: 1.24 }], [6.3, 'px-chime']] },
      qpower:  { el: '#qpower', layers: { air: 0.8 }, demo: [[1.5, 'whoosh'], [3.5, 'qp-switch'], [4.2, 'qp-cut'], [7.5, 'qp-on']] },
      orbitpay:  { el: '#orbitpay', layers: { air: 0.8 }, demo: [[1.5, 'whoosh'], [4, 'qm-coin'], [6.5, 'qm-nope'], [9, 'tap']] },
      devices: { el: '#devices, #tariffs', layers: { air: 0.85 }, read: true, demo: [[1.5, 'whoosh'], [4, 'dv-pick'], [6.5, 'tf-flip'], [9, 'tap']] },
      firsts:  { el: '#firsts', layers: { air: 1 }, demo: [[1.5, 'whoosh'], [3.4, 'fi-bell', { arg: { f: 659.3 } }], [6, 'fi-bell', { arg: { f: 740 } }], [8.6, 'fi-bell', { arg: { f: 880 } }]] },
      shops:   { el: '#shops', layers: { air: 0.7 }, read: true, demo: [[1.5, 'whoosh'], [3.5, 'sh-ink'], [6, 'sh-pin'], [8.5, 'sh-pin']] },
      help:    { el: 'body > footer', layers: { air: 0.7 }, read: true, demo: [[1.5, 'whoosh'], [4, 'hp-ring'], [8, 'tap']] }
    },
    sounds: {},
    interactions: [
      { sel: 'button:not([data-quiet]):not([data-snd]), .btn:not([data-quiet]), a:not([data-quiet]), [role="button"]:not([data-quiet])', on: 'tap', sound: 'tap' },
      { sel: 'main > section:not([data-quiet])', on: 'enter', sound: 'whoosh', gap: 1.8 }       // a breath of air as each section arrives (never the hero)
    ],
    mix: {}                                                 // THE PASTE: "Copy settings" from ?mix=1 goes here
  });
  W.SND = SND;

  /* ---- the kit the section files write their sounds with (unchanged since the first build) ---- */
  function kit(K, o) {
    var ctx = K.ctx, out = K.out, rate = K.rate || 1, basePan = (o && o.pan) || 0, r = K.rnd || M.random, NOISE = K.noise('white');
    function pan(node, p) { p = M.max(-1, M.min(1, (p || 0) + basePan)); if (!ctx.createStereoPanner || !p) return node; var s = ctx.createStereoPanner(); s.pan.value = p; node.connect(s); return s; }
    function env(g, t, a, peak, dc) { g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(peak, t + a); g.gain.setTargetAtTime(0, t + a, dc / 4); }
    function osc(t, type, f0, f1, fd, a, peak, dc, p) {
      var os = ctx.createOscillator(); os.type = type; os.frequency.setValueAtTime(f0 * rate, t); if (f1 !== f0) os.frequency.exponentialRampToValueAtTime(M.max(1, f1 * rate), t + fd);
      var g = ctx.createGain(); env(g, t, a, peak, dc); os.connect(g); pan(g, p).connect(out);
      os.start(t); os.stop(t + a + dc * 1.6 + 0.05);
    }
    function noise(t, dur, type, f0, f1, q, peak, a, p) {
      var s = ctx.createBufferSource(); s.buffer = NOISE; s.loop = true;
      var bq = ctx.createBiquadFilter(); bq.type = type; bq.Q.value = q; bq.frequency.setValueAtTime(f0, t); bq.frequency.exponentialRampToValueAtTime(M.max(1, f1), t + dur);
      var g = ctx.createGain(); env(g, t, a, peak, M.max(0.01, dur - a));
      s.connect(bq); bq.connect(g); pan(g, p).connect(out); s.start(t, r() * 1.5); s.stop(t + dur + 0.5);
    }
    function bell(t, f, v, dc, p) { [[1, 1], [2.76, 0.3], [5.4, 0.1]].forEach(function (h, i) { osc(t, 'sine', f * h[0], f * h[0], 0, 0.003, v * h[1], dc / (1 + i * 0.8), p); }); }
    return { ctx: ctx, out: out, osc: osc, noise: noise, bell: bell, rnd: r };
  }

  var S = { muted: false };
  Object.defineProperty(S, 'on', { get: function () { return !!SND.on; } });
  try { if (W.localStorage && localStorage.getItem('qc-mute') === '1') { S.muted = true; SND.muted = true; } } catch (e) { /* */ }
  S.define = function (name, fn) {
    if (typeof fn !== 'function') return;
    var o = { bus: UI[name] ? 'ui' : 'accent', db: DB[name] || 0 };
    if (RING[name]) o.ring = RING[name];
    if (OWN[name]) o.jit = false;
    if (FIRST[name]) o.unlock = true;
    if (UI[name] && RING[name] && RING[name] < 0.1) o.gap = 0.024;
    SND.define(name, function (t, K, arg) { fn(kit(K, arg), t, arg || {}); }, o);
  };
  S.play = function (name, o) {
    var k = { arg: o || {} };
    if (o && o.rate != null) k.rate = o.rate;
    if (o && o.gain != null) k.gain = o.gain;
    SND.play(name, k);
  };
  S.fx = S.play;
  S.duck = function (lv, sec) {                                // everything fades (the power cut, the live radio); the mute stays the mute
    var e = SND.engine, c = SND.ctx; if (!e || !c) return;
    e.fadeTo(S.muted ? 0 : M.max(0, M.min(1, lv)), c.currentTime, M.max(0.01, (sec == null ? 0.3 : sec) / 3));
  };
  S.ac = function () { return SND.ac(); };
  S.wants = function () { return SND.wants(); };
  S.start = function () { SND.start(); S.ui(); };
  S.mute = function (m) {
    S.muted = !!m;
    try { localStorage.setItem('qc-mute', m ? '1' : '0'); } catch (e) { /* */ }
    SND.mute(!!m); S.ui();
  };
  S.toggle = function () { if (!SND.on) { S.muted = false; SND.muted = false; try { localStorage.setItem('qc-mute', '0'); } catch (e) { /* */ } SND.start(); S.ui(); } else S.mute(!S.muted); };
  /* ---- the small button in the header: <button class="snd" data-snd> ---- */
  S.ui = function () {
    var live = S.on && !S.muted, root = d.documentElement;
    root.classList.toggle('snd-on', live); root.classList.toggle('snd-off', S.muted);
    var bs = d.querySelectorAll('[data-snd]');
    for (var i = 0; i < bs.length; i++) { bs[i].setAttribute('aria-pressed', String(!S.muted)); bs[i].setAttribute('aria-label', S.muted ? 'Turn sound on' : 'Turn sound off'); }
  };
  // the first swipe starts it (sound-unlock.js calls the engine): the header button follows
  var seen = false;
  function follow() { if (seen) return; setTimeout(function () { if (!seen && SND.on) { seen = true; S.ui(); } }, 80); }
  ['touchend', 'pointerup', 'click', 'keydown'].forEach(function (n) { d.addEventListener(n, follow, { capture: true, passive: true }); });

  /* ---- the built-in effects (warm, round, small: Orbit's orange in sound) ---- */
  S.define('hello', function (k, t) { k.noise(t, 1.0, 'bandpass', 220, 1800, 1.1, 0.2, 0.16, 0); k.bell(t + 0.16, 880, 0.26, 1.8, -0.12); k.bell(t + 0.3, 1318.5, 0.2, 2.1, 0.16); k.osc(t, 'sine', 110, 165, 0.7, 0.2, 0.12, 0.9); });
  S.define('tap', function (k, t) { k.osc(t, 'sine', 880, 600, 0.06, 0.002, 0.3, 0.09); k.noise(t, 0.018, 'highpass', 4200, 4200, 0.7, 0.05, 0.001); });
  S.define('tick', function (k, t) { k.noise(t, 0.016, 'bandpass', 2700, 2400, 2.2, 0.22, 0.001); k.osc(t, 'sine', 1700, 1700, 0, 0.001, 0.06, 0.03); });
  S.define('pop', function (k, t) { k.osc(t, 'sine', 420, 760, 0.07, 0.003, 0.3, 0.12); });
  S.define('whoosh', function (k, t) { k.noise(t, 0.9, 'bandpass', 240, 1600, 1.2, 0.17, 0.5, -0.2); k.noise(t + 0.08, 0.8, 'bandpass', 360, 2200, 1.6, 0.08, 0.45, 0.25); });
  S.define('chime', function (k, t) { k.bell(t, 1174.7, 0.28, 2.2, -0.15); k.bell(t + 0.14, 1760, 0.24, 2.6, 0.15); k.bell(t + 0.3, 2349.3, 0.09, 2.4, 0); });
  S.define('rise', function (k, t) { k.noise(t, 1.3, 'bandpass', 200, 2600, 1.4, 0.2, 1.0, 0); k.osc(t, 'sine', 146.8, 293.7, 1.2, 0.5, 0.14, 0.7); });
  S.define('drop', function (k, t) { k.osc(t, 'sine', 320, 70, 0.5, 0.004, 0.3, 0.6); k.noise(t, 0.5, 'lowpass', 900, 120, 0.8, 0.14, 0.01); });
  S.define('swell', function (k, t) { k.noise(t, 2.6, 'bandpass', 180, 1100, 0.9, 0.15, 2.2, 0); k.bell(t + 1.6, 587.3, 0.16, 3.5, -0.3); k.bell(t + 1.9, 880, 0.12, 3.5, 0.3); });

  function wire() {
    S.ui();
    d.addEventListener('click', function (e) {
      var b = e.target.closest && e.target.closest('[data-snd]');
      if (b) { S.toggle(); if (!S.muted) S.play('pop'); }
    }, true);
  }
  if (d.readyState === 'loading') d.addEventListener('DOMContentLoaded', wire); else wire();
  W.QSound = S;
})(window);
