/* NINE Sport Center - the sound as DATA on the ONE shared engine (Websites\tools\site-sound-mix.js; LIBRARY: site-sound-mix).
   The owner, 2026-12-05: «lower the noise sound, make smart audio design». So:
   - no constant hiss: the old court air (a 620 Hz breath + a 5.2 kHz hiss, always on) is gone; a very soft warm air sits only
     on the hero and the club pictures, far under the old bed, and nothing at all on the booking board and the reading parts;
   - rain is heard only while the rain shows (the covered court on screen and raining), soft;
   - the ball off the glass, the ticks, the whooshes: quiet, rate-limited by the engine;
   - ONE pleasant confirmation, only on a real booking or reservation ('booked'); opening a sheet is a soft air, never a chime;
   - the engine does the rest: smooth start, idle fade (60 s), reading mode, hidden tab, quiet mode, the mute button (#sndB).
   Tune on the phone with ?mix=1, paste "Copy settings" into mix: {}. Check: python tools\sound_mix.py clients\nine\demos\a5\index.html
   The page keeps calling NINESound.fx(name, {v, f, p}) - the facade at the end maps it onto the engine. */
(function () {
  var BELL = SiteSound.BELL;
  var GLASS = [[1, 1, 1], [1.575, .6, .7], [2.39, .2, .45]];

  var SND = SiteSound({
    name: 'nine',
    gain: -12,
    phone: {hp: 160, presence: 3, on: 'touch'},
    bus: {amb: 0, music: 0, ui: -2, accent: 0},
    duck: {db: -6, hold: .35, release: .8},
    space: {time: .071, fb: .3, lp: 2600, wet: .3, send: {amb: .1, ui: .3, accent: .35}},
    unlock: false,                     /* the facade below calls SoundUnlock with its own start (the first touch's serve) */
    sceneAttr: 'data-sound-scene',
    idle: {after: 60, amb: -14},
    layers: {
      /* court air: a warm, slow breath in the band a phone plays - no hiss, nothing above ~1.4 kHz */
      air:  {bus: 'amb', bed: {n: 'pink', type: 'bandpass', f: 640, q: .7, v: .045, lfo: [[.09, .018], [.23, .009]]}},
      /* the rain on the roof of courts 2 and 5: soft, heard only while it rains on screen (the page sets level('rain')) */
      rain: {bus: 'amb', group: 'rain', level: 0, bed: [
               {n: 'pink', type: 'bandpass', f: 1500, q: .5, v: .1, lfo: [[.17, .025]]},
               {n: 'pink', type: 'bandpass', f: 520, q: .7, v: .07, lfo: [[.11, .02]]}]},
      drops: {bus: 'amb', group: 'rain', level: 0, events: {every: [.05, .16],
               voice: {n: 'white', type: 'bandpass', f: [1400, 3200], to: [1000, 2200], q: 1.2, dur: [.008, .02], v: [.04, .1], a: .001, pan: [-.8, .8]}}}
    },
    scenes: {
      /* the hero: the rally on the 3D court (glass .42, floor .35, from site.js) and the far balls (.14-.34) + the air */
      court: {layers: {air: 1}, demo: [[1.8, 'pop', {gain: .42}], [2.5, 'floor', {gain: .35}], [3.2, 'pop', {gain: .42, rate: 1.05}], [4.1, 'pop', {gain: .25}], [5, 'whoosh'], [6, 'pop', {gain: .42}], [6.7, 'floor', {gain: .35}], [7.4, 'pop', {gain: .42, rate: 1.1}], [8.4, 'pop', {gain: .25}], [9.5, 'pop', {gain: .42}], [10.2, 'floor', {gain: .35}], [10.9, 'pop', {gain: .42, rate: 1.05}]]},
      book:  {layers: {air: 0}, demo: [[1.5, 'tick'], [2.5, 'tick'], [3.5, 'open'], [6, 'booked'], [9, 'tick']]},
      rain:  {layers: {air: .5, rain: 1, drops: 1}, levels: [['rain', 1]], demo: [[2, 'whoosh'], [6, 'tap']]},
      club:  {layers: {air: .7}, demo: [[1.5, 'whoosh'], [3, 'pop', {gain: .5}], [4.2, 'pop', {gain: .4, rate: 1.06}], [5.5, 'floor'], [7, 'tap'], [8.5, 'pop', {gain: .5}], [10, 'tap']]},
      /* where + the questions: the same air as the club, and reading mode (beds dip after 3 s still); the FAQ opens with a tap */
      read:  {layers: {air: .7}, read: true, demo: [[1.5, 'whoosh'], [3, 'tap'], [4.4, 'tap'], [5.8, 'tap'], [7.2, 'tap'], [8.6, 'tap'], [10, 'tap'], [11.2, 'tap']]}
    },
    sounds: {
      /* the signature: a padel ball off tempered glass - the soft thock, the slap, the pane ringing (all under 4 kHz) */
      pop:    {bus: 'ui', db: 4, gap: .03, ring: .12, v: [{o: 'sine', f: 205, to: 118, fd: .055, a: .002, v: .3, d: .1},
                                                   {n: 'white', type: 'bandpass', f: 1900, to: 1500, q: 1.1, v: .3, a: .001, dur: .035},
                                                   {o: 'sine', f: 2140, at: .004, a: .002, v: .05, d: .32, h: GLASS}]},
      floor:  {bus: 'ui', v: [{o: 'sine', f: 150, to: 92, fd: .05, a: .003, v: .2, d: .09}, {n: 'white', type: 'lowpass', f: 900, to: 500, q: .7, v: .1, a: .002, dur: .03}]},
      mesh:   {bus: 'ui', v: {n: 'white', type: 'bandpass', f: 3200, to: 2800, q: 4, v: .05, a: .001, dur: .03, x: 3, sp: .021}},
      serve:  {bus: 'ui', ring: .3, v: {n: 'pink', type: 'bandpass', f: 520, to: 2200, q: 1.4, v: .12, a: .09, dur: .2}},
      whoosh: {bus: 'ui', ring: .6, v: [{n: 'pink', type: 'bandpass', f: 300, to: 1400, q: 1.1, v: .09, a: .4, dur: .8, pan: -.15},
                                        {n: 'pink', type: 'bandpass', f: 520, to: 1900, q: 1.5, v: .04, a: .38, dur: .7, at: .06, pan: .2}]},
      tick:   {bus: 'ui', v: [{n: 'white', type: 'bandpass', f: 2600, to: 2300, q: 2.2, v: .05, a: .001, dur: .014}, {o: 'sine', f: 1700, a: .001, v: .02, d: .03}]},
      tap:    {bus: 'ui', db: 2, v: [{o: 'sine', f: 880, to: 620, fd: .06, a: .002, v: .11, d: .09}, {n: 'white', type: 'bandpass', f: 1600, q: 1.5, v: .05, a: .001, dur: .02}]},
      open:   {bus: 'ui', ring: .3, v: {n: 'pink', type: 'bandpass', f: 380, to: 1800, q: 1.1, v: .07, a: .16, dur: .3}},
      /* THE confirmation - a booking or a reservation went through: two warm bell notes rising, a soft fifth on top */
      booked: {bus: 'accent', ring: 1.4, v: [{o: 'sine', f: 1046.5, a: .004, v: .055, d: 1.1, h: BELL},
                                             {o: 'sine', f: 1568, at: .14, a: .004, v: .05, d: 1.4, h: BELL},
                                             {o: 'sine', f: 2093, at: .3, a: .004, v: .022, d: 1.2, h: BELL}]},
      /* the winner card (the club): a soft chime, three quiet bells - only there */
      win:    {bus: 'accent', ring: 1.2, v: [{o: 'sine', f: 1318.5, a: .006, v: .032, d: 1.2, h: BELL},
                                         {o: 'sine', f: 1760, at: .12, a: .006, v: .026, d: 1.3, h: BELL},
                                         {o: 'sine', f: 2637, at: .26, a: .006, v: .012, d: 1.1, h: BELL}]},
      /* the cancel / the sun back: one soft bell, no hiss */
      clear:  {bus: 'ui', ring: 1, v: [{n: 'pink', type: 'bandpass', f: 1800, to: 2600, q: .8, v: .03, a: .4, dur: 1}, {o: 'sine', f: 1568, at: .1, a: .003, v: .05, d: 1.4, h: BELL}]},
      day:    {bus: 'ui', ring: 1.5, v: [{n: 'pink', type: 'bandpass', f: 200, to: 1100, q: .9, v: .06, a: 1.2, dur: 1.8}, {o: 'sine', f: 784, at: 1, a: .003, v: .05, d: 1.8, h: BELL}]}
    },
    /* the plain buttons and links get the soft tap; the board, the courts, the chips sound from the page (data-quiet) */
    interactions: [{sel: 'button:not([data-quiet]), .btn:not([data-quiet]), a:not([data-quiet])', on: 'tap', sound: 'tap'}],
    /* THE PASTE - the mixer's "Copy settings" JSON goes here (levels in dB on top of the recipe) */
    mix: {}
  });

  /* the facade: the page's NINESound calls (fx name + {v: level, f: pitch, p: pan}) mapped onto the engine */
  var MAP = {ding: 'open'};
  var S = {engine: SND, ac: SND.ac, wants: SND.wants};
  Object.defineProperty(S, 'on', {get: function () { return SND.on; }});
  Object.defineProperty(S, 'muted', {get: function () { return !!SND.muted; }});
  S.start = function () { var was = SND.on; SND.start(); if (!was && SND.on) document.dispatchEvent(new Event('nine:sound')); };
  S.fx = function (n, o) {
    n = MAP[n] || n; var k = {};
    if (o) { if (o.v != null) k.gain = o.v; if (o.f) k.rate = o.f; if (o.p) k.pan = o.p; }
    SND.play(n, k);
  };
  S.rain = function (v) { SND.level('rain', v ? 1 : 0); };
  S.mute = function (m) { SND.mute(m); try { localStorage.setItem('nine-mute', m ? '1' : '0'); } catch (e) { /* */ } };
  window.NINESound = S;

  function wire() {
    if (window.SoundUnlock) window.SoundUnlock({context: S.ac, start: S.start, isOn: S.wants, cover: null});
    var b = document.getElementById('sndB'), m = false;
    try { m = localStorage.getItem('nine-mute') === '1'; } catch (e) { /* */ }
    function show() { if (!b) return; b.setAttribute('aria-pressed', String(m)); b.setAttribute('aria-label', m ? 'Sound off - tap to turn it on' : 'Sound on - tap to mute'); b.classList.toggle('off', m); }
    if (m) SND.mute(true);
    show();
    if (b) b.addEventListener('click', function () { m = !m; if (!m && !SND.on) S.start(); S.mute(m); show(); });
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', wire); else wire();
})();
