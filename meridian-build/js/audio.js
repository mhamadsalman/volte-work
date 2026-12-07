/*  audio.js - the sound of the build, made in the browser (no files, nothing to license, ~0 KB to download).
    THE WEBSITE SOUND STANDARD = law 13 THE MERIDIAN STANDARD: a whole visit about -38 to -41 LUFS (never over -32), peak <= -10 dBFS.
    The place's own sounds only: a quiet wind/site bed that follows the scroll, the crane's motor, steel set down on each
    finished floor, glass placed, then evening: crickets, the city's hum, and one soft warm tone when the lights come on.
    Starts on the first touch anywhere, no button (browsers block sound before one).
    Video: if window.__vt exists (tools/smooth.py's clock) every call is logged to window.__sndlog with the page time and
    window.__renderSound(events, seconds) renders the same soundtrack offline -> Promise<AudioBuffer>.
    API: createAudio() -> { on, muted, start(), toggle(), mute(bool), update(p, vel), event(type, arg) }                      */

/*  ROUND 15 (12-05) SMART AUDIO DESIGN (LIBRARY smart-sound-design, his words «smart audio design please - read the new system»):
    - the beds (wind, site, evening hum, crickets) are the page's "music": they run through SmartSound (js/smart-sound.js) - they breathe
      (a slow 9 dB dip after 40 s), change mood per section with a 2-3 s filter crossfade (Day = airier, Night = warmer, reading = lower),
      fade to near silence after 60 s idle and on a hidden tab, and dip 2 dB under every one-shot. No pulse on MERIDIAN: the build is the pulse.
    - the soft seams get NO sound of their own: the mood crossfade IS the transition (the system: filter shifts, never new loud sounds).
    - every one-shot goes through ONE spacer (cue()): at most 2 ring at once, a key cue waits up to 0.5 s for room (never dropped),
      a small tick is dropped instead, a repeat within 0.4 s plays at half level, noise cues vary +-2 semitones, tonal ones only +-1.5 dB.
    - MERIDIAN sound map (cue -> moment): hello (first touch) · stage (Foundation, Structure) · slab / glass / lift / lights (the hero build) ·
      develop (B owner reveal: light sweep + shimmer + a warm glint as the frame closes) · tick + tally (Who we are count-up + its landing
      notes) · paper (each project card's blueprint wipe) · roll (each MERIDIAN year: a soft odometer roll) · step (How we work chimes) ·
      lift + lights (the tower finale) · turn (finger turns the tower).                                                                */
/*  ROUND 16 (12-05) THE SMOOTH START + SMART = FEW (his words, iPhone: «the sound isn't working smoothly even when I first scroll»
    · «plus the sound of the cricket is annoying - this is the smart audio design !!!!»). The rough start had four causes, all fixed here:
    1. The whole engine (13 s of noise made sample by sample in JS + ~25 nodes) was built INSIDE the touchend that starts the glide:
       the main thread froze for the first frames, the page jerked and the audio thread started late. Now the noise is made in idle
       time at load (cached per sample rate) and the engine is built silently at touchSTART (first-swipe-unlock calls ac()).
    2. Cues fired while the context was still 'suspended' (its clock frozen at 0): the glide crosses the hero, so stage / slab /
       glass / lift were all scheduled at t=0 and rang TOGETHER the instant it resumed, on top of a loud 'hello'. Now nothing is
       scheduled until the context RUNS; the start is a 1.8 s ramp from silence (no hello one-shot), and no cue may sound in the
       first 1.6 s after it (the hero's build cues of the glide are dropped, never queued).
    3. Busy and shrill cues: the 4.4/4.7 kHz crickets on a 28 Hz square gate (a buzz that clicks), a glass tink and a steel strike on
       every floor, a 3 kHz tick on every number step, the 5-7 kHz sparkles. All cut. What is left is warm air, a soft metal ring,
       paper and light.
    4. Scroll path: one cue per 300 ms at most, each scheduled 60 ms ahead on the audio clock and built in a macrotask after the
       frame (never inside the scroll/rAF frame); the bed follows the scroll 4 times a second, not 12.                           */
import './smart-sound.js';

// website level: felt, not heard. The ONE master gain for the page (set by smooth.py's PAGE SOUND LEVEL check).
const LIVE_GAIN = 1.4;   // round 16: x1.46 after the busy cues went (smooth.py measured -43.0 LUFS at 0.96)
const RAMP = 1.8, QUIET = 1.6, GAP = 0.3, AHEAD = 0.06;   // round 16: start ramp (s), no cue in the first QUIET s, one cue per GAP s, look-ahead

const M = Math;
function rng(s) { let a = s >>> 0; return () => { a = a + 0x6D2B79F5 | 0; let t = M.imul(a ^ a >>> 15, 1 | a); t = t + M.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
const clamp = v => M.min(1, M.max(0, v));

// round 16: the noise is made ONCE per sample rate, in idle time at load - never inside the first touch
const NOISE = {};
function noiseData(R, secs, color, seed) {
  const key = R + color + secs + '/' + seed; if (NOISE[key]) return NOISE[key];
  const n = M.round(R * secs), d = new Float32Array(n), rr = rng(seed);
    let b0 = 0, b1 = 0, b2 = 0, l = 0, i;
    for (i = 0; i < n; i++) { const w = rr() * 2 - 1;
      if (color === 'brown') { l = (l + 0.02 * w) / 1.02; d[i] = l * 3.5; }
      else if (color === 'pink') { b0 = 0.997 * b0 + w * 0.029591; b1 = 0.985 * b1 + w * 0.032534; b2 = 0.95 * b2 + w * 0.048056; d[i] = (b0 + b1 + b2 + w * 0.0555) * 0.9; }
      else d[i] = w; }
    const f = M.round(R * 0.05); for (i = 0; i < f; i++) { const k = i / f; d[n - f + i] = d[n - f + i] * (1 - k) + d[i] * k; }   // seamless loop
    return (NOISE[key] = d);
}
const NOISES = [[4, 'pink', 3], [4, 'brown', 5], [2, 'white', 9]];
function warmNoise(R) { NOISES.forEach(a => noiseData(R, a[0], a[1], a[2])); }

function Engine(ctx, live) {
  const R = ctx.sampleRate, r = rng(23), E = {};
  function nbuf(secs, color, seed) { const d = noiseData(R, secs, color, seed), b = ctx.createBuffer(1, d.length, R); b.getChannelData(0).set(d); return b; }
  const PINK = nbuf(4, 'pink', 3), BROWN = nbuf(4, 'brown', 5), WHITE = nbuf(2, 'white', 9);

  // chain: buses -> compressor -> master (LIVE_GAIN) -> out. Space = a short filtered feedback delay (no convolver: light on phones)
  const comp = ctx.createDynamicsCompressor(); comp.threshold.value = -18; comp.ratio.value = 3; comp.attack.value = 0.006; comp.release.value = 0.3;
  const master = ctx.createGain(); master.gain.value = 0; comp.connect(master); master.connect(ctx.destination);
  const dl = ctx.createDelay(0.6); dl.delayTime.value = 0.14; const fb = ctx.createGain(); fb.gain.value = 0.3;
  const dlf = ctx.createBiquadFilter(); dlf.type = 'lowpass'; dlf.frequency.value = 2000;
  dl.connect(dlf); dlf.connect(fb); fb.connect(dl); const wet = ctx.createGain(); wet.gain.value = 0.32; dlf.connect(wet); wet.connect(comp);
  function bus(v, send, to) { const g = ctx.createGain(); g.gain.value = v; g.connect(to || comp); if (send) { const s = ctx.createGain(); s.gain.value = send; g.connect(s); s.connect(dl); } return g; }
  // round 15: the beds go through one tone filter into SmartSound (mood / breath / idle / duck); the one-shots through fxIn
  const toneLP = ctx.createBiquadFilter(); toneLP.type = 'lowpass'; toneLP.frequency.value = 5200; toneLP.Q.value = 0.5;
  // law 13 THE MERIDIAN STANDARD (12-05): the beds are the music - they sit ~10 dB under the one-shots, the effects lead
  const BEDS = 0.32, bed = bus(BEDS, 0, toneLP), eve = bus(BEDS, 0.25, toneLP), fxIn = ctx.createGain();
  { const s = ctx.createGain(); s.gain.value = 0.4; fxIn.connect(s); s.connect(dl); }
  const pulse = ctx.createGain(); pulse.gain.value = 0;                 // MERIDIAN has no pulse: the build is the pulse
  const SS = window.SmartSound, ss = SS ? SS({ ctx, live, rnd: rng(41), music: toneLP, musicOut: n => n.connect(comp),
    pulse, pulseOut: n => n.connect(comp), fx: fxIn, fxOut: n => n.connect(comp), firePulse: () => {}, musicTone: toneLP.frequency,
    moods: MOODS, sections: live ? sections() : [] }) : null;
  if (!ss) { toneLP.connect(comp); fxIn.connect(comp); }
  E.ss = ss;
  let O = fxIn, RT = 1;                                                // the current one-shot's own output and its rate (spacer)

  function pan(node, p) { if (!p || !ctx.createStereoPanner) return node; const s = ctx.createStereoPanner(); s.pan.value = p; node.connect(s); return s; }
  function loop(buf, to, type, f, q) {
    const s = ctx.createBufferSource(); s.buffer = buf; s.loop = true; const bq = ctx.createBiquadFilter(); bq.type = type; bq.frequency.value = f; bq.Q.value = q;
    const g = ctx.createGain(); g.gain.value = 0; s.connect(bq); bq.connect(g); g.connect(to); s.start(0, r() * 2); return { g, bq };
  }
  function lfo(param, rate, depth, type) { const o = ctx.createOscillator(); if (type) o.type = type; o.frequency.value = rate; const g = ctx.createGain(); g.gain.value = depth; o.connect(g); g.connect(param); o.start(0); }

  // ---- the beds (loop buffers, levels set by the scroll)
  const wind = loop(PINK, bed, 'bandpass', 820, 0.7); lfo(wind.bq.frequency, 0.09, 300);   // round 15: centred where a phone speaker plays                // wind that answers the scroll
  const rumble = loop(BROWN, bed, 'lowpass', 140, 0.6);                                                    // the site far away
  const hum = loop(BROWN, eve, 'lowpass', 640, 0.6);  // round 15: up from 260 Hz, so the evening reaches a phone speaker                                                       // the city's evening hum
  // round 16: NO crickets, no insects, no chirps (his words: «the sound of the cricket is annoying»). The evening is the warm hum alone.

  // ---- one-shots
  function tone(to, freq, t0, dur, vol, type = 'sine', glideTo = 0, att = 0.02, p = 0) {
    const o = ctx.createOscillator(), g = ctx.createGain(); o.type = type; o.frequency.setValueAtTime(freq, t0);
    if (glideTo) o.frequency.exponentialRampToValueAtTime(glideTo, t0 + dur);
    g.gain.setValueAtTime(0.0001, t0); g.gain.exponentialRampToValueAtTime(vol, t0 + M.min(att, dur / 2)); g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    o.connect(g); pan(g, p).connect(to); o.start(t0); o.stop(t0 + dur + 0.05); return g;
  }
  function noise(to, t0, dur, type, f0, f1, q, vol, att) {
    const s = ctx.createBufferSource(); s.buffer = WHITE; s.loop = true;
    const bq = ctx.createBiquadFilter(); bq.type = type; bq.Q.value = q; bq.frequency.setValueAtTime(f0 * RT, t0); bq.frequency.exponentialRampToValueAtTime(f1 * RT, t0 + dur);
    const g = ctx.createGain(); g.gain.setValueAtTime(0, t0); g.gain.linearRampToValueAtTime(vol, t0 + att); g.gain.setTargetAtTime(0, t0 + att, (dur - att) / 4);
    s.connect(bq); bq.connect(g); g.connect(to); s.start(t0, r() * 1.5); s.stop(t0 + dur + 0.5);
  }
  // round 16: the lift is warm low air rising (no sawtooth motor buzz)
  E.lift = t => { noise(O, t, 2.4, 'bandpass', 320, 760, 0.9, 0.03, 0.9); tone(O, 110, t, 2.4, 0.016, 'sine', 147, 0.8); };
  E.lights = t => {                          // the lights come on: a soft relay click, then one warm tone that blooms and fades
    noise(O, t, 0.06, 'lowpass', 900, 300, 0.8, 0.028, 0.004);
    tone(O, 146.83, t + 0.05, 4.2, 0.045, 'sine', 0, 0.7); tone(O, 293.66, t + 0.05, 3.2, 0.012, 'triangle', 0, 0.8);
    // round 15: the same bloom in the band a phone plays (a warm D-major glow, 587 / 880 / 1175 Hz)
    tone(O, 587.33, t + 0.12, 3.0, 0.012, 'sine', 0, 0.6); tone(O, 880, t + 0.2, 2.6, 0.007, 'sine', 0, 0.7); tone(O, 1174.66, t + 0.3, 2.0, 0.004, 'sine', 0, 0.8);
  };
  E.turn = t => {                            // the finger turns the tower: a low airy swing
    noise(O, t, 1.0, 'bandpass', 260, 700, 0.9, 0.05, 0.25);
  };
  // round 11 (12-05): How we work - each step reached gets a soft warm chime, one note higher per step (D major pentatonic)
  const STEP_HZ = [587.33, 659.25, 739.99, 880.0, 987.77];
  E.step = (t, i) => { const f = STEP_HZ[M.max(0, M.min(4, i | 0))], p = ((i | 0) - 2) * 0.15;
    tone(O, f, t, 1.7, 0.024, 'sine', 0, 0.012, p); tone(O, f * 2, t, 0.9, 0.005, 'sine', 0, 0.008, p); };   // round 16: no 5-7 kHz sparkle
  // round 12 (12-05): A - the doors open in about one second: a crisp brass lift ding (a bell: inharmonic partials, a quick decay),
  // the slide (a short airy brass glide that rises as the doors part) and a soft felt stop when they land
  E.liftding = t => { const B = 1174.66;
    [[1, 0.032, 1.1], [2.76, 0.009, 0.5], [5.4, 0.004, 0.25], [0.5, 0.012, 1.3]].forEach(([k, v, d]) => tone(O, B * k, t, d, v, 'sine', 0, 0.002));
    tone(O, B * 0.75, t + 0.16, 1.2, 0.022, 'sine', 0, 0.003); tone(O, B * 0.75 * 2.76, t + 0.16, 0.4, 0.005, 'sine', 0, 0.002);
    noise(O, t + 0.12, 0.8, 'bandpass', 520, 2300, 1.1, 0.03, 0.22);
    noise(O, t + 0.86, 0.12, 'lowpass', 700, 240, 0.7, 0.03, 0.004); tone(O, 88, t + 0.86, 0.22, 0.03, 'sine', 52, 0.004); };
  // B - he develops from the blueprint: a soft paper-light sweep that rises with the gold edge, and one warm glint when it lands
  // round 15 (his pick, B is live): the light sweep rises with the gold edge, a soft shimmer of glass partials glints across the photo
  // as it develops, and one warm glint lands when the brass frame closes (main.js adds .lit at +1.3 s)
  E.develop = t => { noise(O, t, 1.25, 'bandpass', 700, 3600, 1.2, 0.026, 0.55);
    [1567.98, 2093, 2637.02].forEach((f, k) => tone(O, f, t + 0.45 + k * 0.14, 1.0, 0.0024, 'sine', 0, 0.03, (k - 1) * 0.2));   // round 16: 3 low partials, no 3.5-4.2 kHz
    tone(O, 1318.51, t + 1.3, 1.1, 0.012, 'sine', 0, 0.004, 0.15); tone(O, 1975.53, t + 1.36, 0.8, 0.005, 'sine', 0, 0.003, -0.15); };
  // round 15: the build's stages (Foundation, Structure): a soft drafting stamp - a felt knock and a short wooden tone
  // round 16: Foundation = the felt knock; Structure = a soft steel ring (a struck beam far away: inharmonic partials, a slow decay)
  E.stage = (t, i) => {
    if (i > 1) { [[1, 0.014, 1.6], [2.76, 0.003, 0.7], [5.4, 0.001, 0.35]].forEach(([k, v, d]) => tone(O, 392 * k, t, d, v, 'sine', 0, 0.008)); return; }
    noise(O, t, 0.09, 'bandpass', 1400, 700, 0.9, 0.026, 0.003); tone(O, 440, t + 0.005, 0.32, 0.014, 'triangle', 431, 0.004); };
  // round 16: the year turns with ONE soft detent (no five-click roll: busy)
  E.roll = t => { noise(O, t, 0.08, 'lowpass', 1100, 450, 0.8, 0.016, 0.004); tone(O, 392, t, 0.3, 0.01, 'triangle', 380, 0.006); };
  // round 16: one soft sheet of paper, no 5-6.5 kHz hiss, no pencil click
  E.paper = t => { noise(O, t, 1.0, 'bandpass', 1100, 2600, 0.8, 0.018, 0.4); };
  // the four numbers land: one soft tick each, a little higher every time
  E.tally = (t, i) => { const f = [987.77, 1108.73, 1318.51, 1479.98][M.max(0, M.min(3, i | 0))];
    tone(O, f, t, 0.5, 0.012, 'sine', 0, 0.003); tone(O, f * 2.01, t, 0.18, 0.003, 'sine', 0, 0.002); };
  // round 16: no 'hello' one-shot - the 1.8 s ramp of the bed IS the welcome (a burst on the first touch was part of the rough start)

  // the bed follows the build and the light (p = the hero's progress 0..1, vel = its speed per second)
  E.bed = (t, p, vel) => {
    const build = clamp((p - 0.08) / 0.8), dusk = clamp((p - 0.86) / 0.14), site = (p > 0.06 && p < 0.86) ? 1 : 0;
    wind.g.gain.setTargetAtTime(0.05 + M.min(0.12, M.abs(vel) * 2.5) * (1 - dusk * 0.6), t, 0.25);
    rumble.g.gain.setTargetAtTime(site * 0.12 * (1 - build * 0.5), t, 0.8);
    hum.g.gain.setTargetAtTime(dusk * 0.06, t, 1.2);
  };
  // round 16: the start is a 1.8 s ramp from silence - the bed fades in, no one-shot on top (the first 1.6 s take no cue at all)
  E.begin = t => { master.gain.cancelScheduledValues(t); master.gain.setValueAtTime(0, t); master.gain.linearRampToValueAtTime(LIVE_GAIN, t + RAMP); E.bed(t, 0, 0); };
  // one cue through the spacer's gain k and rate r; the beds dip 2 dB under it (SmartSound duck)
  E.play = (type, t, arg, k, r) => { if (!E[type]) return; const g = ctx.createGain(); g.gain.value = k; g.connect(fxIn);
    O = g; RT = r || 1; try { E[type](t, arg); } finally { O = fxIn; RT = 1; }
    if (ss) ss.duck(t); if (live) setTimeout(() => { try { g.disconnect(); } catch (x) {} }, (M.max(0, t - ctx.currentTime) + 6) * 1000); };
  E.mute = (m, t) => { master.gain.cancelScheduledValues(t); master.gain.setTargetAtTime(m ? 0 : LIVE_GAIN, t, 0.12); };
  return E;
}

// round 16: the live cue map - stage, lift, lights, develop, tally, paper, roll, step, turn (liftding = the unused A reveal).
// slab, glass and tick are gone (one per floor / per number = busy); scan, ding, doors were never wired.
const W = window, EVENTS = ['lift', 'lights', 'turn', 'step', 'liftding', 'develop', 'tally', 'stage', 'roll', 'paper'];
// round 15: how long each cue rings (s), which are small (dropped when there is no room) and which are tonal (no pitch variation)
const RING = { stage: 0.6, lift: 2.6, lights: 3, turn: 1, step: 1.2, liftding: 1.3, develop: 2.3, tally: 0.5, roll: 0.3, paper: 1.0 };
const SOLO = { lift: 12 }, MINOR = { turn: 1, roll: 1 }, TONAL = { step: 1, tally: 1, liftding: 1, lights: 1, develop: 1, stage: 1, roll: 1 };
// the section moods (SmartSound): Day = airier (the tone filter opens), Night = warmer and a little lower, reading = lower
function MOODS_() { return { fwd: { hb: 0, mus: 0, tone: 1, hlp: 5000 }, day: { hb: 0, mus: 0, tone: 1.35, hlp: 5000 },
  night: { hb: 0, mus: -1.5, tone: 0.8, hlp: 5000 }, read: { hb: 0, mus: -1, tone: 0.92, hlp: 5000 } }; }
const MOODS = MOODS_();
function sections() { const q = s => document.querySelector(s), out = [];
  [['#build', 'fwd'], ['#who', 'day'], ['.kt-band', 'night'], ['#services', 'day'], ['#projects', 'night'], ['#years', 'night'],
   ['#process', 'day'], ['#why', 'night'], ['#about', 'read'], ['#faq', 'read'], ['#finale', 'night'], ['#contact', 'read']]
    .forEach(([s, m]) => { const el = q(s); if (el) out.push({ el, mood: m }); });
  return out; }
const logMode = !!W.__vt;
if (logMode) W.__sndlog = [];

function render(events, seconds, rate) {
  rate = rate || 48000; const oc = new OfflineAudioContext(2, M.ceil(seconds * rate), rate), e = Engine(oc, false);
  events.forEach(ev => {
    if (ev.cmd === 'begin') e.begin(ev.t);
    else if (ev.cmd === 'bed') e.bed(ev.t, ev.arg[0], ev.arg[1]);
    else if (ev.cmd === 'mute') e.mute(ev.arg, ev.t);
    else if (EVENTS.indexOf(ev.cmd) >= 0) e.play(ev.cmd, ev.t, ev.arg, ev.k == null ? 1 : ev.k, ev.r || 1);
  });
  return oc.startRendering();
}
W.__renderSound = render;

// round 16: the noise is ready before anyone touches (idle time at load), for both usual phone rates
(W.requestIdleCallback || (f => setTimeout(f, 300)))(() => { if (!logMode) { warmNoise(48000); warmNoise(44100); } });

export function createAudio() {
  let ctx = null, eng = null, on = false, live = false, muted = false, lastBed = -9, lastKey = '', t0 = 0, pend = [];
  const AC = W.AudioContext || W.webkitAudioContext;
  const now = () => logMode ? performance.now() / 1000 : (ctx ? ctx.currentTime + AHEAD : 0);
  const log = (cmd, arg) => W.__sndlog.push(arg === undefined ? { t: now(), cmd } : { t: now(), cmd, arg });
  /* THE SPACER (round 15 + 16, LIBRARY smart-sound-design): nothing in the first QUIET s after the start (dropped, never queued: the
     glide's hero cues are stale by then); one cue per GAP s - a key cue waits up to 0.5 s for its slot, a small one is dropped; never
     more than 2 ring; a SOLO cue sounds once per its window; a repeat within 0.4 s plays at half level; noise cues vary +-2 semitones,
     tonal cues only +-1.5 dB in level. */
  let ringing = [], lastOf = {}, lastAny = -9, vr = rng(77);
  function cue(type, tq) {
    let t = tq; if (t < t0 + QUIET) return null;
    ringing = ringing.filter(e => e > t);
    if (SOLO[type] && t - (lastOf[type] || -99) < SOLO[type]) return null;
    if (t - lastAny < GAP) { if (MINOR[type] || lastAny + GAP - t > 0.5) return null; t = lastAny + GAP; }
    if (ringing.length >= 2) {
      if (MINOR[type]) return null;
      const free = ringing.slice().sort((a, b) => a - b)[ringing.length - 2];
      if (free - tq > 0.5) return null;
      t = M.max(t, free + 0.02); ringing = ringing.filter(e => e > t);
    }
    let k = M.pow(10, (vr() * 3 - 1.5) / 20); if (ringing.length >= 2) k *= 0.6;
    if (t - (lastOf[type] || -9) < 0.4) k *= 0.5;
    const r = TONAL[type] ? 1 : M.pow(2, (vr() * 4 - 2) / 12);
    lastOf[type] = t; lastAny = t; ringing.push(t + (RING[type] || 0.6));
    return { t, k: M.round(k * 1000) / 1000, r: M.round(r * 1000) / 1000 };
  }
  /* the cue's nodes are built in a macrotask AFTER the frame that asked for it (never inside a scroll / rAF frame); its time was
     fixed on the audio clock when it was asked, AHEAD s in front, so the delay never moves it */
  let flushT = 0;
  function flush() { flushT = 0; const q = pend; pend = []; q.forEach(c => { try { eng.play(c.type, M.max(c.t, ctx.currentTime + 0.01), c.arg, c.k, c.r); } catch (e) {} }); }

  function ac() {                            // the ONE AudioContext + the engine, built silently at the first touchSTART (first-swipe-unlock)
    if (!ctx && AC && !logMode) { try { ctx = new AC({ latencyHint: 'playback' }); } catch (e) { ctx = new AC(); } }
    if (ctx && !eng) { warmNoise(ctx.sampleRate); eng = Engine(ctx, true); }   // master at 0: nothing sounds until begin()
    return ctx;
  }
  function begin() {                         // only once the context RUNS: a clock frozen at 0 would stack every early cue at the start
    if (live || !ctx || ctx.state !== 'running') return;
    live = true; t0 = ctx.currentTime + 0.03; eng.begin(t0); if (eng.ss) eng.ss.start();
  }
  function start() {                         // call inside a tap
    if (on) return on;
    if (logMode) { on = live = true; t0 = performance.now() / 1000; log('begin'); return on; }
    if (!AC) return false;
    on = true;
    try { if (navigator.audioSession) navigator.audioSession.type = 'playback'; } catch (e) {}
    ac();
    ctx.addEventListener('statechange', begin);
    if (ctx.state !== 'running' && ctx.resume) { try { const pr = ctx.resume(); if (pr && pr.then) pr.then(begin, () => {}); } catch (e) {} }
    try { const o = ctx.createBufferSource(); o.buffer = ctx.createBuffer(1, 1, ctx.sampleRate); o.connect(ctx.destination); o.start(0); } catch (e) {}   // iOS unlock
    begin();
    document.addEventListener('visibilitychange', () => { if (!ctx) return; if (document.hidden) ctx.suspend(); else if (!muted) ctx.resume(); });
    return on;
  }
  function mute(m) {
    if (!on) return; muted = !!m;
    if (logMode) { log('mute', muted); return; }
    if (!muted && ctx.state === 'suspended') ctx.resume();
    if (live) eng.mute(muted, ctx.currentTime);
  }
  return {
    get on() { return on; },
    get muted() { return muted; },
    start, mute, ac,
    async toggle() { if (!on) return start(); mute(!muted); return !muted; },
    update(p, vel) {                         // every frame; sent 4 times a second at most, only when it changed
      if (!live) return;
      const t = now(); if (t - lastBed < 0.25) return;
      const a = [M.round(p * 100) / 100, M.round(vel * 100) / 100], k = a.join();
      if (k === lastKey) return; lastKey = k; lastBed = t;
      if (logMode) log('bed', a); else eng.bed(t, a[0], a[1]);
    },
    event(type, arg) {
      if (!live || muted || EVENTS.indexOf(type) < 0) return;
      const c = cue(type, now()); if (!c) return;
      if (logMode) { W.__sndlog.push({ t: c.t, cmd: type, arg, k: c.k, r: c.r }); return; }
      pend.push({ type, arg, t: c.t, k: c.k, r: c.r }); if (!flushT) flushT = setTimeout(flush, 0);
    }
  };
}
