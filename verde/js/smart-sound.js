/* smart-sound.js - a site's sound that LIVES, never basic. Plain script, no build. Master copy: Websites\tools\smart-sound.js
   (copy it into the site as js/smart-sound.js; LIBRARY page: smart-sound-design). Model: Meridian /sound/ build 1205k.

   WHAT IT DOES (engine-agnostic: the site keeps its own sounds, this file only shapes their behaviour)
   1. A living pulse: one every 2 s, easing to one every 3 s after 12 s (over ~6 s); back toward 2 s while the visitor scrolls
      fast (smoothed scroll speed), then relaxes. Every beat varies +-3 % in time and +-1 dB in level. You get each beat time
      (onBeat) to sync visuals, plus period() and phase(now).
   2. Music that breathes: a slow 9 dB dip 40 s after the last swell; it swells back on a new section (after 8 s down) or 20 s
      later. Only slow moves (setTargetAtTime, tau 2.5-4 s): never pumping, never clicks.
   3. Section moods (2-3 s crossfades, IntersectionObserver on the screen's middle line): fwd / def / mat / lab / read change
      the music and pulse levels, the pulse low-pass and the music tone filter.
   4. Reading mode: in a 'read' section, after 3 s with no scroll: music -6 dB, pulse -4 dB.
   5. Taps: tap(t) gives a +-2 semitone rate and +-1.5 dB gain, half level for a repeat within 400 ms, null when 2 taps still
      ring or the last came under 60 ms ago (never stack); every tap ducks the music 2 dB for 300 ms.
   6. Idle: 60 s without input -> music -30 dB, pulse -14 dB at one beat every 3 s, over ~8 s; the next input brings it back
      in ~2 s. Hidden tab: all buses fade out in ~0.25 s and fade back in on return (the site may still suspend its context).

   THE HOOK - the site routes its music and pulse into two GainNodes and lets this file connect them onward:
      const ss = SmartSound({
        ctx,                                   // the site's ONE AudioContext (or an OfflineAudioContext with live:false)
        music: musicBus, musicOut: n => n.connect(master),   // GainNode the pad/music goes INTO + where the shaped music goes
        pulse: pulseBus, pulseOut: n => n.connect(master),   // the same for the signature pulse (heartbeat, drop, chime)
        fx: fxBus, fxOut: n => n.connect(master),            // optional: tap/one-shot bus (only faded for a hidden tab)
        firePulse: (t, k) => playBeat(t, k),   // play ONE pulse at ctx time t with gain multiplier k (+-1 dB already in k)
        onBeat: perfMs => {},                  // optional: performance.now() time of each beat, for visuals
        musicTone: padFilter.frequency,        // optional: the music's own low-pass frequency (moods move it around its value)
        sections: [{el: heroEl, mood: 'fwd'}, {el: faqEl, mood: 'read'}],   // moods: fwd def mat lab read
        readingEls: [formEl]                   // optional: more elements that count as 'read'
      });
      ss.start();                              // when the sound starts (inside the first touch); ss.stop() when it stops
      const v = ss.tap(ctx.currentTime);       // on every tap sound: if (v) play it at freq*v.rate, level*v.gain
   Options: idleAfter (60 s) · rnd (a random() function; give a seeded one for renders) · live (true: listeners, timers,
            observers; false for OfflineAudioContext renders) · moods (override the table) · scrollY (()=>number).
   Offline proof render: SmartSound({..., ctx: offlineCtx, live:false}).simulate(sec, script, {onTap:(t,kind,v)=>...})
      script = [[t,'sec',mood], [t,'scroll',pxPerSec,durSec], [t,'tap',kind], [t,'input']]; returns {beats, music, mood}.
   Returns {start, stop, tap, duck(t), period, phase, mood, simulate, state}. duck(t) = the 2 dB / 300 ms music dip for a
   one-shot that is not a tap (a chime on a reveal).
*/
(function () {
  'use strict';
  var MOODS = {
    fwd:  {hb: 0,  mus: 0,  tone: 1,     hlp: 5000},   // urgent: the pulse forward
    def:  {hb: -2, mus: 0,  tone: 1,     hlp: 5000},
    mat:  {hb: -5, mus: 1,  tone: 1.52,  hlp: 2600},   // warm: the pulse softer, the music tone opens
    lab:  {hb: -7, mus: -1, tone: 0.656, hlp: 650},    // airy/clinical: the pulse recedes behind a filter
    read: {hb: -2, mus: 0,  tone: 0.92,  hlp: 5000}    // reading mode on top after 3 s still
  };
  function db(x) { return Math.pow(10, x / 20); }
  function clamp(x, a, b) { return x < a ? a : x > b ? b : x; }
  function ease(x) { x = clamp(x, 0, 1); return x * x * (3 - 2 * x); }

  function SmartSound(o) {
    var c = o.ctx, live = o.live !== false, rnd = o.rnd || Math.random, M = o.moods || MOODS;
    var toneBase = o.musicTone ? o.musicTone.value : 0;
    function g() { return c.createGain(); }
    // music: music -> mood -> breath -> idle -> duck -> vis -> out
    var mMood = g(), mBreath = g(), mIdle = g(), mDuck = g(), mVis = g();
    o.music.connect(mMood); mMood.connect(mBreath); mBreath.connect(mIdle); mIdle.connect(mDuck); mDuck.connect(mVis); o.musicOut(mVis);
    // pulse: pulse -> mood -> idle -> low-pass -> vis -> out
    var hMood = g(), hIdle = g(), hLp = c.createBiquadFilter(), hVis = g();
    hLp.type = 'lowpass'; hLp.frequency.value = 5000; hLp.Q.value = 0.5;
    o.pulse.connect(hMood); hMood.connect(hIdle); hIdle.connect(hLp); hLp.connect(hVis); o.pulseOut(hVis);
    var fVis = null;
    if (o.fx && o.fxOut) { fVis = g(); o.fx.connect(fVis); o.fxOut(fVis); }

    var S = {idleAfter: o.idleAfter || 60, lastIn: 0, lastScroll: -1e9, v: 0, mood: 'fwd', iv: 2, breath: 0, breathAt: 0,
             idle: false, reading: false, ap: {}};
    var taps = [], lastTap = -1;

    function direct(t, dt) {
      var base = 2 + ease((t - 12) / 6), fast = clamp((S.v - 700) / 1500, 0, 1);
      S.idle = t - S.lastIn > S.idleAfter;
      var tgt = S.idle ? 3 : base + (2 - base) * fast;
      S.iv += (tgt - S.iv) * (1 - Math.exp(-dt / (tgt < S.iv ? 0.9 : 3)));
      if (!S.breath && t - S.breathAt >= 40) { S.breath = 1; S.breathAt = t; }
      else if (S.breath && t - S.breathAt >= 20) { S.breath = 0; S.breathAt = t; }
      S.reading = S.mood === 'read' && t - S.lastScroll > 3;
    }
    function enter(t, m) {
      if (!M[m] || m === S.mood) return;
      S.mood = m;
      if (S.breath && t - S.breathAt >= 8) { S.breath = 0; S.breathAt = t; }
    }
    function setT(key, param, v, t, tau) {
      if (S.ap[key] !== undefined && Math.abs(S.ap[key] - v) < 1e-4) return;
      S.ap[key] = v; param.setTargetAtTime(v, t, tau);
    }
    function apply(t) {
      var m = M[S.mood];
      setT('mm', mMood.gain, db(m.mus + (S.reading ? -6 : 0)), t, 0.8);
      setT('mb', mBreath.gain, db(S.breath ? -9 : 0), t, S.breath ? 4 : 2.5);
      setT('mi', mIdle.gain, S.idle ? db(-30) : 1, t, S.idle ? 2.6 : 0.6);
      setT('hm', hMood.gain, db(m.hb + (S.reading ? -4 : 0)), t, 0.8);
      setT('hi', hIdle.gain, S.idle ? db(-14) : 1, t, S.idle ? 2.6 : 0.6);
      setT('hl', hLp.frequency, m.hlp, t, 0.8);
      if (o.musicTone) setT('pl', o.musicTone, toneBase * m.tone, t, 0.8);
    }
    function musDb() { return S.idle ? -30 : M[S.mood].mus + (S.reading ? -6 : 0) + (S.breath ? -9 : 0); }
    function beatGain() { return db((rnd() * 2 - 1) * 1); }
    function nextIv() { return S.iv * (1 + (rnd() * 2 - 1) * 0.03); }
    function duck(t) { mDuck.gain.setTargetAtTime(db(-2), t, 0.03); mDuck.gain.setTargetAtTime(1, t + 0.3, 0.08); }
    /* a tap: variation + the no-stack rule; ducks the music. ring = how long this tap sounds (s) */
    function tap(t, ring) {
      if (t - lastTap < 0.06) return null;
      taps = taps.filter(function (e) { return e > t; });
      if (taps.length >= 2) return null;
      var rep = t - lastTap < 0.4; lastTap = t; taps.push(t + (ring || 0.5));
      var rate = Math.pow(2, (rnd() * 4 - 2) / 12), gain = db(rnd() * 3 - 1.5) * (rep ? 0.5 : 1);
      duck(t);
      return {rate: rate, gain: gain};
    }

    // ---- live: timers, scroll speed, input, sections, hidden tab ----
    var t0 = 0, on = false, timer = 0, lastTick = 0, lastY = -1, nextBeat = 0, beats = [], curMood = 'fwd';
    var sy = o.scrollY || function () { return window.scrollY || 0; };
    function tick() {
      if (!on || c.state !== 'running') return;
      var now = c.currentTime, t = now - t0, dt = lastTick ? clamp(now - lastTick, 0.01, 0.5) : 0.15; lastTick = now;
      var y = sy();
      if (lastY >= 0) { var d = Math.abs(y - lastY); S.v += (d / dt - S.v) * (1 - Math.exp(-dt / 0.5)); if (d > 2) { S.lastScroll = t; S.lastIn = t; } }
      lastY = y;
      direct(t, dt); apply(now);
      if (nextBeat < now + 0.03) nextBeat = now + 0.1;
      while (nextBeat < now + 0.6) {
        o.firePulse(nextBeat, beatGain());
        var pt = performance.now() + (nextBeat - now) * 1000; beats.push(pt); if (beats.length > 6) beats.shift();
        if (o.onBeat) o.onBeat(pt);
        nextBeat += nextIv();
      }
    }
    if (live) {
      var input = function () { if (on) S.lastIn = c.currentTime - t0; };
      ['pointerdown', 'touchstart', 'keydown', 'wheel'].forEach(function (n) { addEventListener(n, input, {passive: true, capture: true}); });
      if (window.IntersectionObserver) {
        var list = (o.sections || []).slice();
        (o.readingEls || []).forEach(function (el) { list.push({el: el, mood: 'read'}); });
        var io = new IntersectionObserver(function (es) {
          es.forEach(function (e) {
            if (!e.isIntersecting) return;
            for (var i = 0; i < list.length; i++) if (list[i].el === e.target) { curMood = list[i].mood; if (on) enter(c.currentTime - t0, curMood); }
          });
        }, {rootMargin: '-48% 0px -48% 0px'});
        list.forEach(function (s) { if (s.el) io.observe(s.el); });
      }
      document.addEventListener('visibilitychange', function () {
        var t = c.currentTime, v = document.hidden ? 0 : 1, tau = document.hidden ? 0.08 : 0.4;
        [mVis, hVis, fVis].forEach(function (n) { if (n) n.gain.setTargetAtTime(v, t, tau); });
      });
    }
    function start() {
      if (on) return; on = true;
      if (!t0) { t0 = c.currentTime; S.mood = curMood; nextBeat = c.currentTime + 0.6; }
      tick(); timer = setInterval(tick, 150);
    }
    function stop() { on = false; clearInterval(timer); }
    function period() { return S.iv; }
    function phase(now) {
      if (!on || !beats.length) return null;
      var last = -1e9; for (var i = 0; i < beats.length; i++) if (beats[i] <= now && beats[i] > last) last = beats[i];
      return last < 0 ? null : ((now - last) / (S.iv * 1000)) % 1;
    }

    // ---- offline: the same director on a scripted timeline (for the proof render) ----
    function simulate(sec, script, so) {
      so = so || {};
      var ev = script.slice().sort(function (a, b) { return a[0] - b[0]; }), log = {beats: [], music: [], mood: []};
      var nb = 0.6, ei = 0, scrollV = 0, scrollEnd = -1, dt = 0.05;
      for (var t = 0; t < sec; t += dt) {
        while (ei < ev.length && ev[ei][0] <= t + 1e-9) {
          var e = ev[ei++];
          if (e[1] === 'sec') enter(t, e[2]);
          else if (e[1] === 'scroll') { scrollV = e[2]; scrollEnd = t + (e[3] || 1); }
          else if (e[1] === 'tap') { S.lastIn = t; var v = tap(t); if (v && so.onTap) so.onTap(t, e[2] || 1, v); }
          else S.lastIn = t;
        }
        var inst = t < scrollEnd ? scrollV : 0;
        if (inst) { S.lastScroll = t; S.lastIn = t; }
        S.v += (inst - S.v) * (1 - Math.exp(-dt / 0.5));
        direct(t, dt); apply(t);
        while (nb < t + dt) { var k = beatGain(); if (!so.noPulse) o.firePulse(nb, k); log.beats.push(+nb.toFixed(3)); nb += nextIv(); }
        if (Math.abs(t - Math.round(t)) < dt / 2) { log.music.push([Math.round(t), musDb()]); log.mood.push(S.mood + (S.reading ? '+read' : '') + (S.idle ? '+idle' : '')); }
      }
      return log;
    }

    return {start: start, stop: stop, tap: tap, duck: duck, period: period, phase: phase, simulate: simulate,
            mood: function () { return S.mood; }, state: function () { return S; }};
  }
  SmartSound.moods = MOODS;
  window.SmartSound = SmartSound;
})();
