/* AzureSound - The Azure, The strip. Pure Web Audio.
   Live: AzureSound.init() in the visitor's tap (init({audio:false}) skips recordings), then start('day'|'night').
   Offline: AzureSound.renderTimeline(events, seconds, sampleRate) -> Promise<AudioBuffer>.
   audio/day.m4a, night.m4a, waves.m4a are used only with init({audio:'audio/'}); by default everything is synthesised.
   WEBSITE SOUND STANDARD (BUILD-BRIEF "Sound on websites", 2026-12-03): the page plays at -32 LUFS integrated (this page: -36, the owner's note), peak <= -10 dBFS,
   set by LIVE_GAIN alone; no background music (the place's own sounds + small one-shots); no ConvolverNode (light on phones).
   Video: when window.__vt exists (tools/smooth.py's clock) every call is logged to window.__sndlog with the page time and
   window.__renderSound(events, seconds) renders the same soundtrack offline. */
(function (W) {
'use strict';
const { sin, cos, pow, exp, sqrt, abs, floor, round, min, max, PI, tanh, sign, imul } = Math;

// the page's level: felt, not heard. The owner asked for it lower (2026-12-04): -36 LUFS on this page, 4 dB under the
// -32 house standard (0.2 x 10^(-4/20) = 0.126); the one master gain, never per sound
const LIVE_GAIN = 0.098;
const LEVELS = { master: 2.45, music: 0.1, wind: 0.18, birds: 0.17, water: 0.3,
  waves: 0.29, files: 1, reverb: 0.8, drop: 0.12, tick: 0.054, gen: 0.16, relay: 0.2, match: 0.22, boom: 0.42 };

// kora: F pentatonic, thumb (bass) and index (treble) lines interlocking; 4 bars, 2 variants, an answer phrase
const SCALE = [41, 43, 45, 48, 50, 53, 55, 57, 60, 62, 65, 67, 69, 72, 74, 77, 79];
const pat = s => { const a = new Array(16).fill(0); s.split(' ').forEach(x => { const p = x.split(':').map(Number); a[p[0]] = [p[1], p[2] / 10]; }); return a; };
const BASS = ['0:41:9 3:48:6 6:53:6 8:45:7 11:48:5 14:53:5', '0:50:8 3:45:5 6:50:6 8:41:7 11:45:5 14:50:5',
  '0:48:8 3:43:5 6:48:6 8:43:7 11:50:5 14:55:5', '0:43:8 3:50:5 6:55:5 8:48:7 11:43:5 14:48:6'].map(pat);
const TRA = ['2:69:6 4:72:5 7:69:4 10:67:5 12:65:5 15:67:4', '2:69:6 4:74:5 7:69:4 10:65:5 12:62:4 15:65:4',
  '2:67:6 4:72:5 7:74:4 10:72:5 12:67:5 15:69:4', '2:67:6 4:74:5 7:72:4 10:69:5 12:67:5 15:65:4'].map(pat);
const TRB = ['2:72:6 4:69:5 7:72:4 10:69:5 12:67:5 15:69:4', '2:74:6 4:69:5 7:65:4 10:69:5 12:74:5 15:72:4',
  '2:72:6 4:67:5 7:72:4 10:74:5 12:72:5 15:67:4', '2:74:6 4:72:5 7:69:4 10:67:5 12:65:5 15:67:4'].map(pat);
const ANS = ['2:72:5 4:74:6 7:77:6 12:74:5 15:72:4', '2:77:5 4:74:5 7:72:5 10:74:4 12:72:4 15:69:4'].map(pat);

const clamp = (x, a, b) => max(a, min(b, x));
const shape = fn => { const a = new Float32Array(64); for (let i = 0; i < 64; i++) a[i] = fn(i / 63); return a; };
const CH = shape(x => pow(sin(PI * pow(x, 0.6)), 1.4));
const SO = shape(x => pow(sin(PI * x), 1.6));
const PL = shape(x => (x < 0.025 ? x / 0.025 : exp(-(x - 0.025) * 6)) * (1 - x));
const sc = (s, a) => s.map(v => v * a);
const CLIP = (() => { const n = 2049, c = new Float32Array(n), K = 0.55, C = 0.79;
  for (let i = 0; i < n; i++) { const x = i / (n - 1) * 4 - 2, a = abs(x); c[i] = sign(x) * (a < K ? a : K + (C - K) * tanh((a - K) / (C - K))); }
  return c; })();

function rng(s) { let a = s >>> 0; return () => { a = a + 0x6D2B79F5 | 0; let t = imul(a ^ a >>> 15, 1 | a); t = t + imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }

// AudioParam that knows its value at any time: ramps interrupt without a jump, live and pre-scheduled offline
class Sm {
  constructor(p, v) { this.p = p; this.k = [[0, v]]; if (p) { p.value = v; p.setValueAtTime(v, 0); } }
  at(t) {
    const k = this.k; let i = k.length - 1;
    if (t >= k[i][0]) return k[i][1];
    while (i > 0 && k[i - 1][0] > t) i--;
    if (i === 0) return k[0][1];
    const a = k[i - 1], b = k[i]; return b[0] === a[0] ? b[1] : a[1] + (b[1] - a[1]) * (t - a[0]) / (b[0] - a[0]);
  }
  to(v, t, d, sh) {
    const k = this.k, p = this.p;
    if (abs(v - k[k.length - 1][1]) < 1e-5 * (1 + abs(v))) return;
    const c = this.at(t);
    while (k.length > 1 && k[k.length - 1][0] > t) k.pop();
    while (k.length > 2 && k[1][0] < t - 1) k.shift();
    k.push([t, c]);
    if (p) { p.cancelScheduledValues(t); p.linearRampToValueAtTime(c, t); }
    d = max(d, 0.004);
    const n = sh ? (d > 0.6 ? 12 : 3) : 1;
    for (let i = 1; i <= n; i++) {
      const x = i / n, tt = t + d * x;
      const y = sh === 'exp' ? c * pow(v / c, x) : sh === 'eq' ? (v > c ? c + (v - c) * sin(x * 1.5708) : v + (c - v) * cos(x * 1.5708)) : c + (v - c) * x;
      k.push([tt, y]); if (p) p.linearRampToValueAtTime(y, tt);
    }
  }
}

// ---- buffers
function noiseBuf(ctx, R, secs, brown) {
  const sr = ctx.sampleRate, n = floor(secs * sr), X = floor(0.3 * sr), b = ctx.createBuffer(2, n, sr), t = new Float32Array(n + X);
  for (let c = 0; c < 2; c++) {
    let b0 = 0, b1 = 0, b2 = 0, b3 = 0, b4 = 0, b5 = 0, b6 = 0, m = 0, mean = 0;
    for (let i = 0; i < n + X; i++) {
      const w = R() * 2 - 1;
      if (brown) { m = (m + 0.02 * w) / 1.02; t[i] = m * 3.5; } else {
        b0 = 0.99886 * b0 + w * 0.0555179; b1 = 0.99332 * b1 + w * 0.0750759; b2 = 0.969 * b2 + w * 0.153852; b3 = 0.8665 * b3 + w * 0.3104856;
        b4 = 0.55 * b4 + w * 0.5329522; b5 = -0.7616 * b5 - w * 0.016898; t[i] = (b0 + b1 + b2 + b3 + b4 + b5 + b6 + w * 0.5362) * 0.11; b6 = w * 0.115926; }
    }
    const d = b.getChannelData(c);
    for (let i = 0; i < n; i++) { if (i < X) { const a = i / X * 1.5708; d[i] = t[i] * sin(a) + t[n + i] * cos(a); } else d[i] = t[i]; mean += d[i]; }
    mean /= n; for (let i = 0; i < n; i++) d[i] -= mean;
  }
  return b;
}
const lowRate = ctx => { try { ctx.createBuffer(1, 1, 8000); return 8000; } catch (e) { return 22050; } };
function modBuf(ctx, R, secs, pps) { // slow periodic random curve
  const m = round(secs * pps), sr = lowRate(ctx), n = round(m / pps * sr), b = ctx.createBuffer(1, n, sr), d = b.getChannelData(0), p = [];
  for (let i = 0; i < m; i++) p.push(R() * 2 - 1);
  for (let i = 0; i < n; i++) {
    const x = i / sr * pps, j = floor(x), f = x - j, a = p[(j + m - 1) % m], q = p[j % m], c = p[(j + 1) % m], e = p[(j + 2) % m];
    d[i] = q + 0.5 * f * (c - a + f * (2 * a - 5 * q + 4 * c - e + f * (3 * (q - c) + e - a)));
  }
  return b;
}
function pulseBuf(ctx, R, o) {
  const sr = lowRate(ctx), n = round(o.secs * sr), b = ctx.createBuffer(1, n, sr), d = b.getChannelData(0), w = round(o.w * sr);
  for (let t = R() * o.every; t < o.secs - 0.3 - (o.n + 1) / o.rate; t += o.every * (0.85 + R() * 0.3)) {
    const a = 0.55 + R() * 0.45, np = o.n + (R() * 2 | 0);
    for (let p = 0; p < np; p++) {
      const s = round((t + p / o.rate) * sr), e = np > 8 ? sqrt(sin(PI * (p + 0.5) / np)) : 1;
      for (let i = 0; i < w; i++) d[s + i] = a * e * pow(sin(PI * i / w), 2);
    }
  }
  return b;
}
function loopBuf(ctx, b, rms) { // seamless loop, levelled
  const X = min(floor(b.sampleRate * 1.5), b.length >> 2), n = b.length - X, nc = b.numberOfChannels, o = ctx.createBuffer(nc, n, b.sampleRate);
  let e = 0;
  for (let c = 0; c < nc; c++) {
    const s = b.getChannelData(c), d = o.getChannelData(c); d.set(s.subarray(0, n));
    for (let i = 0; i < X; i++) { const a = i / X * 1.5708; d[i] = s[i] * sin(a) + s[n + i] * cos(a); }
    for (let i = 0; i < n; i++) e += d[i] * d[i];
  }
  const g = rms / sqrt(e / (n * nc) + 1e-12);
  for (let c = 0; c < nc; c++) { const d = o.getChannelData(c); for (let i = 0; i < n; i++) d[i] *= g; }
  return o;
}
function pluck(sr, f, R) { // Karplus-Strong string
  const t60 = 3.3 * pow(87 / f, 0.42), n = floor(min(4.2, t60 * 1.1 + 0.1) * sr), out = new Float32Array(n);
  const S = 0.4, D = sr / f - S; let N = floor(D), fr = D - N; if (fr < 0.2) { N--; fr += 1; }
  const C = (1 - fr) / (1 + fr), buf = new Float32Array(N), P = max(2, round(N * 0.13)), ex = new Float32Array(N);
  let lp = 0, mean = 0;
  for (let i = 0; i < N; i++) { lp += 0.6 * (R() * 2 - 1 - lp); ex[i] = lp; }
  for (let i = 0; i < N; i++) { buf[i] = ex[i] - ex[(i + P) % N]; mean += buf[i] / N; }
  for (let i = 0; i < N; i++) buf[i] -= mean;
  const rho = pow(10, -3 / (t60 * f)), m = min(n, floor(0.3 * sr));
  let x1 = 0, a1 = 0, y1 = 0, j = 0, e = 0;
  for (let i = 0; i < n; i++) {
    const x = buf[j], lf = (1 - S) * x + S * x1; x1 = x;
    const ap = C * (lf - y1) + a1; a1 = lf; y1 = ap;
    buf[j] = rho * ap; out[i] = x; if (++j === N) j = 0;
    if (i < m) e += x * x;
  }
  const g = 0.22 / sqrt(e / m + 1e-12), fd = floor(0.1 * sr);
  for (let i = 0; i < n; i++) out[i] *= g * (i > n - fd ? (n - i) / fd : 1);
  return out;
}
const KSC = {};
function ksBank(ctx) {
  const sr = ctx.sampleRate; if (KSC[sr]) return KSC[sr];
  const R = rng(11), bank = {};
  SCALE.forEach(m => { const d = pluck(sr, 440 * pow(2, (m - 69) / 12), R), b = ctx.createBuffer(1, d.length, sr); b.getChannelData(0).set(d); bank[m] = b; });
  return (KSC[sr] = bank);
}

// one engine per context, live or offline
function Engine(ctx, opt) {
  opt = opt || {};
  const R = rng(opt.seed != null ? opt.seed : Math.random() * 4294967296);
  const L = Object.assign({}, LEVELS, (W.AzureSound || {}).levels, opt.levels);
  const T = t => (t != null ? t : ctx.currentTime + 0.012);
  const G = (v, to) => { const g = ctx.createGain(); g.gain.value = v; if (to) g.connect(to); return g; };
  const F = (ty, f, q, to) => { const b = ctx.createBiquadFilter(); b.type = ty; b.frequency.value = f; if (q != null) b.Q.value = q; if (to) b.connect(to); return b; };
  const Pn = (p, to) => { const s = ctx.createStereoPanner(); s.pan.value = clamp(p, -1, 1); if (to) s.connect(to); return s; };
  const loop = (b, to, rate) => { const s = ctx.createBufferSource(); s.buffer = b; s.loop = true; s.playbackRate.value = rate || 1; s.connect(to); s.start(0, R() * b.duration); return s; };
  let live = [], NT = false;
  const track = (s, e) => { if (!NT) live.push([s, e]); };
  const S = { mode: 'day', depth: 0, scene: 'garden', started: false, files: {}, has: {}, cut: -1 };

  // content (power-gated) + reverb + sfx -> highpass -> compressor -> soft limiter -> mute
  const lvlG = G(0, ctx.destination), out = G(1, lvlG), clip = ctx.createWaveShaper(); clip.curve = CLIP; clip.oversample = '4x'; clip.connect(out);
  const comp = ctx.createDynamicsCompressor();
  comp.threshold.value = -18; comp.knee.value = 12; comp.ratio.value = 2.5; comp.attack.value = 0.01; comp.release.value = 0.3;
  comp.connect(G(0.5, clip));
  const master = G(L.master, F('highpass', 35, -3, comp)), dry = G(1, master), sfx = G(1);
  const dl = ctx.createDelay(0.5); dl.delayTime.value = 0.093; const dlF = F('lowpass', 2400, 0), dlB = G(0.36);
  dl.connect(dlF); dlF.connect(dlB); dlB.connect(dl);
  const revIn = G(0.6, dl), revG = G(1, G(L.reverb * 0.55, master)); dlF.connect(revG);

  const ambIn = G(1), ambF = F('lowpass', 18000, 0), ambL = G(1), ambOut = G(1), aSt = G(0, ambOut);
  ambIn.connect(ambF); ambF.connect(ambL); ambL.connect(aSt);
  const musIn = G(1), mLP = F('lowpass', 3500, -1), warm = F('peaking', 250, 0.8), mL = G(1), mSt = G(0);
  warm.gain.value = 3; musIn.connect(F('highpass', 75, -3, mLP)); mLP.connect(warm); warm.connect(mL); mL.connect(mSt);
  const musOut = G(1); mSt.connect(musOut);
  // SMART SOUND (law 13, tools\smart-sound.js): the kora breathes (a slow 9 dB dip after 40 s, back on a new section),
  // each section has its mood, prices/FAQ read quieter after 3 s still, 60 s idle fades to a near-silent bed, taps vary and never stack.
  // The place's sound (wind, water, birds, sea) rides the 'pulse' bus with no beat: moods and idle shape it. Offline renders skip it.
  const musTo = n => { n.connect(G(L.music, dry)); n.connect(G(L.music * 0.6, revIn)); }, ambTo = n => { n.connect(dry); n.connect(G(0.2, revIn)); };
  const SSF = W.SmartSound && !(W.OfflineAudioContext && ctx instanceof W.OfflineAudioContext) && typeof document !== 'undefined';
  const QS = s => document.querySelector(s);
  const ss = SSF ? W.SmartSound({ ctx, music: musOut, musicOut: musTo, pulse: ambOut, pulseOut: ambTo, fx: sfx, fxOut: n => n.connect(master),
    firePulse: () => {}, musicTone: mLP.frequency,
    moods: { fwd: { hb: 0, mus: 0, tone: 1, hlp: 9000 },        // the hero: the pool, full air
             map: { hb: -3, mus: 0, tone: 1.1, hlp: 6000 },     // the sunset dial: the kora a touch brighter
             garden: { hb: 0, mus: -1, tone: 1, hlp: 9000 },    // her place: the garden leads
             room: { hb: -6, mus: -1, tone: 0.8, hlp: 1200 },   // the apartments: the outside behind the glass
             night: { hb: -1, mus: -3, tone: 0.75, hlp: 4500 }, // the generator night: hushed
             read: { hb: -3, mus: -2, tone: 0.9, hlp: 5000 } }, // prices, FAQ: reading mode on top after 3 s still
    sections: [['#hero', 'fwd'], ['#where', 'map'], ['#place', 'garden'], ['#space', 'room'], ['#dark', 'night'], ['#stay', 'read'], ['#faq', 'read']]
      .map(a => ({ el: QS(a[0]), mood: a[1] })).filter(a => a.el) }) : null;
  if (!ss) { musTo(musOut); ambTo(ambOut); sfx.connect(master); }
  const bassB = Pn(-0.18, musIn), trebB = Pn(0.22, G(0.85, musIn));

  const dayB = G(1, ambIn), nightB = G(0, ambIn), birdB = G(0.55, dayB);
  const sDay = G(1, birdB), fDay = G(0, birdB), sNight = G(1, nightB), fNight = G(0, nightB);
  const beachB = G(0, ambIn), sWave = G(1, F('highpass', 45, -3, beachB)), fWave = G(0, beachB);
  const windG = G(1, ambIn), windF = F('bandpass', 1700, 0.55, windG);
  const waterG = G(0.4, ambIn), waterF = F('lowpass', 1200, 0, waterG), waterIn = G(L.water, waterF);

  const P = { day: new Sm(dayB.gain, 1), night: new Sm(nightB.gain, 0), birds: new Sm(birdB.gain, 0.55),
    sDay: new Sm(sDay.gain, 1), fDay: new Sm(fDay.gain, 0), sNight: new Sm(sNight.gain, 1), fNight: new Sm(fNight.gain, 0),
    sWave: new Sm(sWave.gain, 1), fWave: new Sm(fWave.gain, 0), beach: new Sm(beachB.gain, 0),
    wind: new Sm(windG.gain, 1), windF: new Sm(windF.frequency, 1700), water: new Sm(waterG.gain, 0.4), waterF: new Sm(waterF.frequency, 1200),
    ambF: new Sm(ambF.frequency, 18000), amb: new Sm(ambL.gain, 1), mus: new Sm(mL.gain, 1), musF: new Sm(mLP.frequency, 3500), tempo: new Sm(null, 80) };
  const lvl = new Sm(lvlG.gain, 0), aStart = new Sm(aSt.gain, 0), mStart = new Sm(mSt.gain, 0), power = new Sm(dry.gain, 1), rpow = new Sm(revG.gain, 1), mute = new Sm(out.gain, 1);

  const pink = noiseBuf(ctx, R, 8.3, 0), brown = noiseBuf(ctx, R, 6.1, 1), mod = modBuf(ctx, R, 60, 0.45), KS = ksBank(ctx), TUNE = {};
  SCALE.forEach(m => { TUNE[m] = (R() * 2 - 1) * 3; });
  const re = new Float32Array(32), im = new Float32Array(32); for (let k = 1; k < 32; k++) re[k] = pow(k, -0.5);
  const PULSE = ctx.createPeriodicWave(re, im);

  // palm wind: airy band, low whoosh, papery rustle, all on slow gusts
  const w1 = G(L.wind * 0.55, windF); loop(pink, w1); loop(mod, G(L.wind * 0.45, w1.gain));
  const w2 = G(L.wind * 0.5, F('highpass', 150, -3, F('lowpass', 450, 0, windG))); loop(pink, w2, 0.83); loop(mod, G(L.wind * 0.4, w2.gain), 0.71);
  const ru = G(0, F('highpass', 2600, -3, F('lowpass', 7500, 0, windG))); loop(pink, ru, 1.09);
  const fl = F('lowpass', 14, 0); loop(pink, fl, 0.003); fl.connect(G(L.wind * 2.2, ru.gain)); loop(mod, G(L.wind * 0.12, ru.gain), 1.3);
  // pool water body
  const wb = G(0.4, F('bandpass', 430, 0.9, waterIn)); loop(brown, wb, 1.4); loop(mod, G(0.35, wb.gain), 4.3);
  // sea: swell body, foam wash, surf bed
  const waveG = G(0.12, sWave), waveLP = F('lowpass', 280, -1, waveG); loop(brown, G(L.waves * 1.6, waveLP));
  const washG = G(0, sWave); loop(pink, G(L.waves * 1.3, F('bandpass', 2400, 0.5, washG)), 0.9);
  loop(brown, G(L.waves * 0.45, F('lowpass', 200, -3, sWave)), 0.77);
  // night: no night bugs - the night is the slower kora, soft air and the pool

  function tone(to, t, d, f0, f1, a, sh, o) {
    o = o || {};
    const c = ctx.createOscillator(), g = G(0, to);
    if (o.type) c.type = o.type;
    c.frequency.setValueAtTime(f0, t); if (f1 !== f0) c.frequency.exponentialRampToValueAtTime(f1, t + (o.pd || d));
    if (o.fm) { const m = ctx.createOscillator(); m.frequency.value = o.fm; m.connect(G(o.fmd, c.frequency)); m.start(t); m.stop(t + d); track(m, t + d); }
    g.gain.setValueCurveAtTime(sc(sh, a), t, d);
    c.connect(g); c.start(t); c.stop(t + d + 0.005); track(c, t + d);
  }
  function hit(to, t, d, f, a) {
    const s = ctx.createBufferSource(), g = G(0, to); s.buffer = pink; s.connect(F('bandpass', f, 0.9, g));
    g.gain.setValueCurveAtTime(sc(PL, a), t, d); s.start(t, R() * 5); s.stop(t + d + 0.005); track(s, t + d);
  }
  function note(t, m, v, bus) {
    const b = KS[m]; if (!b) return;
    const s = ctx.createBufferSource(); s.buffer = b; s.playbackRate.value = pow(2, (TUNE[m] + (R() * 2 - 1) * 3) / 1200);
    s.connect(F('lowpass', 1100 + 5200 * v * v, -2, G(pow(v, 1.3), bus))); s.start(t); track(s, t + b.duration);
  }

  // garden birds on fixed branches [kind, pan, pitch, level]: 0 bulbul, 1 robin-chat, 2 laughing dove, 3 sunbird
  const BIRDS = [[0, -0.55, 1900, 0.5], [1, 0.65, 2350, 0.4], [2, 0.3, 505, 0.55], [3, -0.2, 5200, 0.18], [0, 0.2, 2250, 0.3], [1, -0.8, 2050, 0.25]];
  function phrase(t, b) {
    const o = G(b[3] * L.birds); o.connect(F('lowpass', b[0] === 3 ? 7000 : b[0] === 2 ? 1400 : 5000, -1, Pn(b[1] + (R() - 0.5) * 0.15, sDay)));
    let tt = t, f = b[2] * (0.92 + R() * 0.16);
    if (b[0] === 0) for (let i = 3 + (R() * 4 | 0); i--;) {
      const d = 0.07 + R() * 0.1, f1 = clamp(f * (0.78 + R() * 0.5), 1200, 3600);
      tone(o, tt, d, f, f1, 0.6 + R() * 0.4, CH, { fm: 30 + R() * 30, fmd: f * 0.025 }); tt += d + 0.03 + R() * 0.07; f = clamp(f1 * (0.9 + R() * 0.25), 1200, 3400);
    } else if (b[0] === 1) for (let i = 2 + (R() * 3 | 0); i--;) {
      const d = 0.2 + R() * 0.25, f1 = f * (R() < 0.5 ? 1.2 + R() * 0.2 : 0.72 + R() * 0.12);
      tone(o, tt, d, f, f1, 0.7 + R() * 0.3, SO, { fm: 5 + R() * 3, fmd: f * 0.012 }); tt += d + 0.08 + R() * 0.16; f = b[2] * (0.85 + R() * 0.35);
    } else if (b[0] === 2) {
      const At = [0, 0.34, 0.58, 1.0, 1.32], D = [0.22, 0.19, 0.34, 0.22, 0.3], M = [1, 1.04, 1.13, 1.03, 0.97];
      for (let i = 0; i < 5; i++) tone(o, t + At[i], D[i], f * M[i], f * M[i] * 1.04, 0.8, SO, { type: 'triangle', fm: 6, fmd: 5 });
      tt = t + 1.7;
    } else for (let i = 5 + (R() * 7 | 0); i--;) {
      const d = 0.025 + R() * 0.03; tone(o, tt, d, f * (0.9 + R() * 0.2), f * (0.62 + R() * 0.2), 0.5 + R() * 0.5, CH); tt += d + 0.035 + R() * 0.05;
    }
    return tt - t;
  }
  function birds(t) {
    if (S.mode !== 'day' || S.has.day) return 2;
    const b = BIRDS[R() * BIRDS.length | 0]; let len = phrase(t, b);
    if (b[0] === 2 && R() < 0.6) len += 1 + phrase(t + len + 1, b);
    else if (R() < 0.3) len += 0.4 + phrase(t + len + 0.4, BIRDS[R() * BIRDS.length | 0]);
    return len + 1.6 + R() * 5;
  }
  function lap(t) {
    const d = 0.25 + R() * 0.45, s = ctx.createBufferSource(), g = G(0, waterIn); s.buffer = pink;
    s.connect(F('bandpass', 280 + R() * 520, 1.4 + R() * 1.6, g)); g.gain.setValueCurveAtTime(sc(SO, 0.5 + R() * 0.5), t, d);
    s.start(t, R() * 5); s.stop(t + d + 0.01); track(s, t + d);
    if (R() < 0.5) for (let k = 1 + (R() * 2 | 0); k--;) { const fb = 520 + R() * 900; tone(waterIn, t + R() * d * 0.7, 0.05 + R() * 0.03, fb, fb * (1.4 + R() * 0.4), 0.06 + R() * 0.06, PL); }
    return 0.45 + R() * 1.1;
  }
  function wave(t) { // one 8-10 s swell
    const per = 8 + R() * 2, rise = 2.8 + R() * 1.2, a = 0.7 + R() * 0.35, n = 96, B = new Float32Array(n), Q = new Float32Array(n), Wa = new Float32Array(n);
    for (let i = 0; i < n; i++) {
      const x = i / (n - 1) * per, u = x < rise ? pow(x / rise, 2.2) : exp(-(x - rise) / 1.5), y = x - rise - 0.1;
      B[i] = 0.12 + (a - 0.12) * u; Q[i] = 280 + 1400 * u; Wa[i] = y > 0 ? a * (1 - exp(-y / 0.12)) * exp(-y / 1.7) : 0;
    }
    waveG.gain.setValueCurveAtTime(B, t, per); waveLP.frequency.setValueCurveAtTime(Q, t, per); washG.gain.setValueCurveAtTime(Wa, t, per);
    return per + 0.003;
  }
  const gens = [{ next: 0, fn: birds }, { next: 0, fn: lap }, { next: 0, fn: wave }];

  const M = { next: 0, step: 0, bar: 0, cyc: 0 };
  function step(t, sd) {
    const s = M.step, b = M.bar, c = M.cyc, night = S.mode === 'night', sw = (s & 1) ? sd * 0.1 : 0, hu = () => (R() + R() - 1) * 0.007;
    const bn = BASS[b][s];
    if (bn && !(night && (s === 3 || s === 11) && R() < 0.5) && !(s && R() < 0.05)) note(t + sw + hu(), bn[0], bn[1] * (0.88 + R() * 0.24), bassB);
    if (c === 0 && b === 0) return; // first bar: thumb alone
    const tn = ((c % 4 === 3 && b >= 2) ? ANS[b - 2] : (c % 2 ? TRB : TRA)[b])[s];
    if (!tn || R() < (night ? (s === 2 ? 0 : 0.35) : 0.06)) return;
    const v = tn[1] * (0.85 + R() * 0.3), tt = t + sw + hu();
    if (R() < (night ? 0.04 : 0.1)) { const up = SCALE[SCALE.indexOf(tn[0]) + 1]; if (up) note(tt - 0.055, up, v * 0.4, trebB); }
    note(tt, tn[0], v, trebB);
  }

  function upd(t, d, lin) {
    const n = S.mode === 'night', h = S.has, b = S.scene === 'beach', r = S.scene === 'room', x = S.depth;
    const V = { day: n ? 0 : 1, night: n ? 1 : 0, sDay: h.day ? 0 : 1, fDay: h.day ? 1 : 0, sNight: h.night ? 0 : 1, fNight: h.night ? 1 : 0,
      sWave: h.waves ? 0 : 1, fWave: h.waves ? 1 : 0, birds: (0.55 + 0.45 * x) * (b ? 0.3 : 1), beach: b ? 1 : 0,
      wind: n ? (h.night ? 0 : 0.7) : (h.day ? 0 : 1), windF: n ? 900 : 1700, water: (0.4 + 0.6 * x) * (n ? 0.7 : 1) * (b ? 0.2 : 1),
      waterF: 1200 + 3800 * x, ambF: r ? 900 : 18000, amb: r ? 0.8 : 1, mus: n ? 0.75 : 1, musF: n ? 2300 : 3500, tempo: n ? 64 : 80 };
    for (const k in V) P[k].to(V[k], t, d, /F$/.test(k) ? 'exp' : (lin || k === 'tempo') ? 0 : 'eq');
  }
  function attach(k, t) {
    if (S.has[k]) return; S.has[k] = true;
    const s = ctx.createBufferSource(); s.buffer = S.files[k]; s.loop = true;
    s.connect(G(L.files, k === 'day' ? fDay : k === 'night' ? fNight : fWave)); s.start(t, R() * s.buffer.duration * 0.9);
  }
  const base = opt.audio || '';
  const load = k => (!base || typeof fetch === 'undefined') ? Promise.resolve() :
    fetch(base + k + '.m4a').then(r => { if (!r.ok) throw 0; return r.arrayBuffer(); })
      .then(ab => new Promise((ok, no) => ctx.decodeAudioData(ab, ok, no)))
      .then(b => { S.files[k] = loopBuf(ctx, b, k === 'day' ? 0.035 : k === 'night' ? 0.025 : 0.028); if (S.started) { attach(k, T()); upd(T(), 2.5); } }).catch(() => {});
  const loading = Promise.all(['day', 'night', 'waves'].map(load));

  function relay(t) { const o = G(L.relay, sfx); hit(o, t, 0.01, 2600, 0.9); tone(o, t, 0.06, 150, 90, 0.5, PL); hit(o, t + 0.022, 0.008, 3400, 0.35); }
  function generator(t, dest) { // diesel: crank, coughs, catch (~1.05 s), 50 Hz hum
    const a = L.gen, ge = G(0, F('highpass', 55, -3, dest || sfx)), end = t + 4.9, g0 = ge.gain;
    g0.setValueAtTime(0, t); g0.linearRampToValueAtTime(1, t + 0.05); g0.setValueAtTime(1, t + 3); g0.linearRampToValueAtTime(0, t + 4.8);
    const fire = ctx.createOscillator(), ff = fire.frequency; fire.setPeriodicWave(PULSE);
    ff.setValueAtTime(5.2, t); ff.setValueAtTime(5.2, t + 0.62); ff.linearRampToValueAtTime(8, t + 0.95); ff.exponentialRampToValueAtTime(31, t + 1.4); ff.exponentialRampToValueAtTime(25, t + 2);
    const eg = G(0, F('lowpass', 320, 2, ge)), g1 = eg.gain; fire.connect(eg);
    g1.setValueAtTime(0, t); g1.linearRampToValueAtTime(0.3 * a, t + 0.1); g1.setValueAtTime(0.3 * a, t + 0.6); g1.linearRampToValueAtTime(0.9 * a, t + 1.05); g1.linearRampToValueAtTime(0.5 * a, t + 2);
    const ns = ctx.createBufferSource(), cl = G(0, F('bandpass', 1300, 0.9, ge)); ns.buffer = pink; ns.loop = true; ns.connect(cl); fire.connect(G(0.05 * a, cl.gain));
    const st = ctx.createOscillator(), sg = G(0, F('bandpass', 420, 1.2, ge)); st.type = 'sawtooth'; st.connect(sg);
    st.frequency.setValueAtTime(95, t); st.frequency.linearRampToValueAtTime(150, t + 0.35);
    sg.gain.setValueAtTime(0, t); sg.gain.linearRampToValueAtTime(0.1 * a, t + 0.08); sg.gain.setValueAtTime(0.1 * a, t + 0.6); sg.gain.linearRampToValueAtTime(0, t + 0.85);
    const hm = ctx.createOscillator(), hw = G(1, ge), hg = G(0, F('lowpass', 420, 0, hw)); hm.type = 'sawtooth'; hm.frequency.value = 50; hm.connect(hg);
    hg.gain.setValueAtTime(0, t + 0.9); hg.gain.linearRampToValueAtTime(0.45 * a, t + 1.7);
    const w1 = ctx.createOscillator(), w2 = ctx.createOscillator(); w1.frequency.value = 0.37; w2.frequency.value = 0.53;
    w1.connect(G(10, hm.detune)); w2.connect(G(0.15, hw.gain));
    [[0.62, 0.9], [0.8, 0.6], [0.97, 0.45]].forEach(c => { tone(ge, t + c[0], 0.2, 95, 55, c[1] * a, PL); hit(ge, t + c[0], 0.12, 300, c[1] * a * 1.5); });
    [fire, ns, st, hm, w1, w2].forEach(o => { o.start(t); o.stop(end); });
  }

  const E = { ctx, state: S, music: false, ready: opt.offline ? Promise.race([loading, new Promise(r => setTimeout(r, 8000))]) : loading };
  E.start = (m, t) => {
    t = T(t); if (S.started) return E.setMode(m, t);
    S.started = true; S.mode = m === 'night' ? 'night' : 'day';
    for (const k in S.files) attach(k, t);
    upd(t, 0.02); lvl.to(LIVE_GAIN, t, 1.8, 'eq'); if (ss) ss.start(); aStart.to(1, t, 2.5, 'eq'); mStart.to(1, t, 2.5, 'eq');
    Object.assign(M, { next: t + 0.9, step: 0, bar: 0, cyc: 0 });
    gens[0].next = t + 0.8 + R() * 1.2; gens[1].next = t + 0.2; gens[2].next = t + R();
  };
  E.setMode = (m, t) => { S.mode = m === 'night' ? 'night' : 'day'; upd(T(t), 2); };
  E.setDepth = (x, t, d) => { S.depth = clamp(+x || 0, 0, 1); upd(T(t), d != null ? d : 0.35, 1); };
  E.setScene = (n, t) => { S.scene = n === 'beach' || n === 'room' ? n : 'garden'; upd(T(t), 2.5); };
  E.mute = (b, t) => mute.to(b ? 0 : 1, T(t), 0.3, 'eq');
  E.drop = (p, t) => {
    t = T(t); const q = ss ? ss.tap(t, 0.2) : { rate: 1, gain: 1 }; if (!q) return; NT = true;
    const v = (0.93 + R() * 0.14) * q.rate, a = L.drop * q.gain, o = Pn(clamp(+p || 0, -1, 1) * 0.85, sfx); o.connect(G(0.55, revIn));
    hit(o, t, 0.005, 3200, 0.16 * a);
    tone(o, t + 0.002, 0.15, 640 * v, 1700 * v, 0.6 * a, PL, { pd: 0.045 });
    tone(o, t + 0.009, 0.08, 1300 * v, 2600 * v, 0.16 * a, PL, { pd: 0.03 });
    tone(o, t, 0.18, 210 * v, 140 * v, 0.28 * a, PL);
    NT = false;
  };
  E.tick = t => {
    t = T(t); const q = ss ? ss.tap(t, 0.06) : { rate: 1, gain: 1 }; if (!q) return; NT = true; const o = G(L.tick * q.gain, sfx); o.connect(G(0.15, revIn));
    tone(o, t, 0.05, 1480, 1400, 0.7, PL); tone(o, t, 0.03, 3950, 3800, 0.15, PL); hit(o, t, 0.006, 5200, 0.25); NT = false;
  };
  const whoosh = (t, d, up, a) => { const s = ctx.createBufferSource(), g = G(0, sfx), b = F('bandpass', up ? 380 : 2400, 1.1, g); s.buffer = pink; s.connect(b);
    b.frequency.setValueAtTime(up ? 380 : 2400, t); b.frequency.exponentialRampToValueAtTime(up ? 2400 : 420, t + d);
    g.gain.setValueCurveAtTime(sc(SO, a), t, d); s.start(t, R() * 5); s.stop(t + d + 0.01); track(s, t + d); };
  E.hello = t => { t = T(t); if (ss) ss.duck(t); NT = true; whoosh(t, 0.9, true, 0.22); const o = G(0.5, sfx); o.connect(G(0.3, revIn));
    tone(o, t + 0.72, 0.5, 110, 46, 0.5, PL); hit(o, t + 0.72, 0.12, 420, 0.25); NT = false; };
  E.moment = (i, t) => { t = T(t); if (ss) ss.duck(t); NT = true; i = (+i || 0) % 5; whoosh(t, 0.55, i % 2 === 0, 0.12);
    const f = [880, 988, 1175, 1319, 1047][i], o = G(0.09, sfx); o.connect(G(0.4, revIn));
    tone(o, t + 0.4, 0.6, f, f, 0.7, PL); tone(o, t + 0.4, 0.25, f * 3, f * 3, 0.08, PL); NT = false; };
  // the power-cut comedy (4-5 s): clunk + silence, a match for the candle, the generator cranks, catches -> BOOM, everything back
  function match(o, t) { hit(o, t, 0.09, 3400, 0.9); hit(o, t + 0.05, 0.07, 2200, 0.6);
    const s = ctx.createBufferSource(), g = G(0, F('lowpass', 900, 0, o)); s.buffer = pink; s.connect(g);
    g.gain.setValueAtTime(0, t + 0.08); g.gain.linearRampToValueAtTime(0.35, t + 0.2); g.gain.linearRampToValueAtTime(0.12, t + 0.7); g.gain.linearRampToValueAtTime(0, t + 1.6);
    s.start(t, R() * 5); s.stop(t + 1.65); }
  function boomFx(o, t) { const a = L.boom;
    tone(o, t, 0.7, 92, 38, 1.0 * a, PL); hit(o, t, 0.35, 260, 1.2 * a); hit(o, t + 0.01, 0.12, 1800, 0.35 * a);
    tone(o, t + 0.06, 0.55, 880, 880, 0.10 * a, PL); tone(o, t + 0.09, 0.5, 1320, 1320, 0.07 * a, PL); }
  E.powerCut = t => {
    t = T(t); if (t < S.cut) return S.cut - t;
    const back = t + 4.8; S.cut = back + 1.9;
    const cg = G(1, sfx); S.cg = cg;
    NT = true; relay(t); match(G(L.match, cg), t + 1.2); generator(t + 3.75, cg); boomFx(G(1, cg), back); NT = false;
    power.to(0, t, 0.012); rpow.to(0, t, 0.012);
    live.forEach(v => { if (v[1] > t) try { v[0].stop(t + 0.016); } catch (e) {} });
    live = [];
    Object.assign(M, { next: back, step: 0, bar: 0, cyc: M.cyc + 1 });
    gens.forEach(g => { g.next = max(g.next, back + 0.1 + R() * 0.4); });
    power.to(1, back, 0.5, 'eq'); rpow.to(1, back, 0.5, 'eq');
    return S.cut - t;
  };
  E.skip = t => { // tap during the dark: straight to the BOOM
    t = T(t); const cg = S.cg; if (!cg || t >= S.cut - 1.9) return; S.cg = null;
    cg.gain.cancelScheduledValues(t); cg.gain.setValueAtTime(1, t); cg.gain.linearRampToValueAtTime(0, t + 0.04);
    NT = true; boomFx(G(1, sfx), t + 0.02); NT = false;
    power.to(1, t + 0.02, 0.5, 'eq'); rpow.to(1, t + 0.02, 0.5, 'eq'); S.cut = t + 1.5;
    gens.forEach(g => { g.next = t + 0.15 + R() * 0.4; });
  };
  E.pump = (h, n0) => {
    if (!S.started) return;
    if (n0 == null) n0 = ctx.currentTime;
    gens.forEach(g => {
      if (g.next < n0 - 0.05) g.next = n0 + 0.02;
      for (let k = 0; g.next < h && k < 50; k++) { let d = 1; try { d = g.fn(g.next); } catch (e) {} g.next += max(0.05, d); }
    });
    while (M.next < h) {
      const sd = 15 / P.tempo.at(M.next);
      if (E.music && M.next >= n0 - 0.05) try { step(M.next, sd); } catch (e) {}
      if (++M.step === 16) { M.step = 0; if (++M.bar === 4) { M.bar = 0; M.cyc++; } }
      M.next += sd;
    }
    if (live.length > 64) live = live.filter(v => v[1] > n0);
  };
  E.cmd = e => {
    const t = +e.t || 0, a = e.arg;
    switch (String(e.cmd).toLowerCase()) {
      case 'start': E.start(a, t); break;
      case 'mode': case 'setmode': E.setMode(a, t); break;
      case 'depth': case 'setdepth': E.setDepth(a, t, e.dur != null ? +e.dur : 2); break;
      case 'scene': case 'setscene': E.setScene(a, t); break;
      case 'drop': E.drop(a, t); break;
      case 'powercut': E.powerCut(t); break;
      case 'skip': E.skip(t); break;
      case 'tick': E.tick(t); break;
      case 'mute': E.mute(a !== false && a !== 0, t); break;
      case 'hello': E.hello(t); break;
      case 'moment': E.moment(a, t); break;
    }
  };
  return E;
}

// offline: the timeline is scheduled ahead on the same engine
function renderTimeline(events, seconds, rate, opts) {
  rate = rate || 48000; seconds = +seconds || 30;
  const OAC = W.OfflineAudioContext || W.webkitOfflineAudioContext, ctx = new OAC(2, Math.ceil(seconds * rate), rate);
  const e = Engine(ctx, Object.assign({ offline: true, seed: 20261203 }, opts));
  return e.ready.then(() => {
    const ev = (events || []).slice().sort((a, b) => a.t - b.t); let i = 0;
    for (let t = 0; t < seconds; t += 0.05) {
      while (i < ev.length && ev[i].t < t + 0.05) e.cmd(ev[i++]);
      e.pump(t + 0.2, t);
    }
    return ctx.startRendering();
  });
}

// live API; on smooth.py's clock (window.__vt) every call is logged instead of played
let rt = null, eng = null, muted = false, on = false;
const logMode = !!W.__vt; if (logMode) W.__sndlog = [];
const lg = (cmd, arg) => { if (on) W.__sndlog.push(arg === undefined ? { t: performance.now() / 1000, cmd } : { t: performance.now() / 1000, cmd, arg }); };
const OS = {
  levels: Object.assign({}, LEVELS), gain: LIVE_GAIN,
  get muted() { return muted; },
  get context() { return rt; },
  ac() { OS.init(); return rt; },
  init(o) {
    if (logMode) return OS;
    if (rt) { if (rt.state !== 'running') rt.resume(); return OS; }
    const AC = W.AudioContext || W.webkitAudioContext; if (!AC) return OS;
    try { if (navigator.audioSession) navigator.audioSession.type = 'playback'; } catch (e) {}
    try { rt = new AC({ latencyHint: 'playback' }); } catch (e) { rt = new AC(); }
    const s = rt.createBufferSource(); s.buffer = rt.createBuffer(1, 1, rt.sampleRate); s.connect(rt.destination); s.start(0);
    if (rt.state !== 'running') rt.resume();
    eng = Engine(rt, o);
    setInterval(() => { if (rt.state === 'running') eng.pump(rt.currentTime + 0.45); }, 90);
    const wake = () => { if (!document.hidden && rt.state !== 'running' && !muted) rt.resume(); };
    document.addEventListener('visibilitychange', () => { if (document.hidden) rt.suspend(); else wake(); });
    return OS;
  },
  start(m) { if (logMode) { if (!on) { on = true; lg('start', m || 'day'); } return; } OS.init(); if (eng && !on) { on = true; eng.start(m || 'day'); } },
  setMode(m) { if (logMode) return lg('mode', m); if (eng) eng.setMode(m); },
  setDepth(x) { if (logMode) return; if (eng) eng.setDepth(x); },
  setScene(n) { if (logMode) return lg('scene', n); if (eng) eng.setScene(n); },
  drop(p) { if (logMode) return lg('drop', +(+p || 0).toFixed(2)); if (eng) eng.drop(p); },
  tick() { if (logMode) return lg('tick'); if (eng) eng.tick(); },
  hello() { if (logMode) return lg('hello'); if (eng) eng.hello(); },
  moment(i) { if (logMode) return lg('moment', i); if (eng) eng.moment(i); },
  skip() { if (logMode) return lg('skip'); if (eng) eng.skip(); },
  powerCut() { if (logMode) { lg('powercut'); return new Promise(r => setTimeout(r, 6700)); } if (!eng) return Promise.resolve(); const d = eng.powerCut(); return new Promise(r => setTimeout(r, d * 1000)); },
  mute(b) { muted = !!b; if (logMode) return lg('mute', muted); if (eng) eng.mute(muted); },
  renderTimeline
};
W.__renderSound = (events, seconds) => renderTimeline(events, seconds, 48000);
W.AzureSound = OS;
})(typeof window !== 'undefined' ? window : globalThis);
