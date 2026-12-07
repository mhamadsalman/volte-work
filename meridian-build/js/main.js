/* main.js - page behaviour. The 3D tower loads when it comes near; if WebGL or the CDN fails, the poster shows and the page still works. */
import { createAudio } from './audio.js';
const CO = window.CO || {};
/* sound (law 13, 2026-12-04): no intro page, no button. The engine is a global the head script THE FIRST SWIPE
   (tools/first-swipe-unlock.js, inline in <head>) finds as window.SND: the first swipe on the hero starts the sound. */
const HAS_STAGE = !!document.querySelector('#build .stage');
const audio = HAS_STAGE ? createAudio() : null;
if (audio) window.SND = { ac: audio.ac, start: audio.start, wants: () => true };
const $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)];
const KEY = 'site-brand-v1';
if (location.hash.includes('clean')) document.documentElement.classList.add('clean');
document.documentElement.classList.add('fx');            // round 12: the draw-in states exist only when this script runs

/* ---------- brand (preview tool: tap the logo 3 times) ---------- */
function loadBrand() { try { return JSON.parse(localStorage.getItem(KEY) || 'null'); } catch (e) { return null; } }
function saveBrand(b) { try { localStorage.setItem(KEY, JSON.stringify(b)); } catch (e) {} }
let build3d = null;
function applyBrand(b) {
  if (!b || !b.name) return;
  const short = b.short || b.name.replace(/\b(group|company|limited|ltd|co\.?|construction)\b/gi, '').trim() || b.name;
  $$('[data-co="name"]').forEach(e => { e.textContent = b.name; });
  $$('[data-co="short"]').forEach(e => { e.textContent = short; });
  $$('[data-co="initial"]').forEach(e => { e.textContent = short.charAt(0).toUpperCase(); });
  if (b.phone) {
    $$('[data-co="phone"]').forEach(e => { e.textContent = b.phone; });
    const digits = b.phone.replace(/\D/g, '');
    $$('a[data-tel]').forEach(a => { a.href = 'tel:+' + digits; });
    CO.whatsapp = digits; updateWa();
  }
  document.title = document.title.replace(CO.name, b.name);
  CO.name = b.name; CO.short = short;
  if (build3d) build3d.setName(b.name);
}
const dlg = $('#brand');
function openBrand() {
  if (!dlg) return;
  const b = loadBrand() || {}; $('#bn', dlg).value = b.name || CO.name || ''; $('#bp', dlg).value = b.phone || '';
  if (dlg.showModal) dlg.showModal(); else dlg.setAttribute('open', '');
}
if (dlg) {
  $('#bsave', dlg).addEventListener('click', () => { const b = { name: $('#bn', dlg).value.trim(), phone: $('#bp', dlg).value.trim() };
    if (b.name) { saveBrand(b); applyBrand(b); } dlg.close ? dlg.close() : dlg.removeAttribute('open'); });
  $('#breset', dlg).addEventListener('click', () => { try { localStorage.removeItem(KEY); } catch (e) {} location.reload(); });
}
let taps = 0, tapT = 0;
$$('.logo').forEach(l => l.addEventListener('click', e => {
  const now = Date.now(); taps = now - tapT < 650 ? taps + 1 : 1; tapT = now;
  if (taps >= 3) { e.preventDefault(); taps = 0; openBrand(); }
}));
applyBrand(loadBrand());

/* ---------- nav ---------- */
const nav = $('.nav'), hero = $('#build'), boss = $('#boss');
function onScroll() {
  const past = !hero || hero.getBoundingClientRect().bottom < 90;
  nav.classList.toggle('solid', past);
  document.body.classList.toggle('past-hero', past);
}
addEventListener('scroll', onScroll, { passive: true }); onScroll();
const burger = $('.burger');
if (burger) burger.addEventListener('click', () => { const o = nav.classList.toggle('open'); burger.setAttribute('aria-expanded', o); });
$$('.nav nav a').forEach(a => a.addEventListener('click', () => nav.classList.remove('open')));

/* ---------- reveal + counters ---------- */
const io = new IntersectionObserver(es => es.forEach(e => {
  if (!e.isIntersecting) return; e.target.classList.add('seen'); io.unobserve(e.target);
  if (e.target.matches('[data-count]')) count(e.target);
}), { threshold: 0.18 });
$$('.reveal').forEach(el => io.observe(el));   // numbers stay as written: no count-up
function count(el) {
  const end = parseFloat(el.dataset.count), dec = (el.dataset.count.split('.')[1] || '').length, t0 = performance.now(), dur = 1400;
  const step = now => { const t = Math.min(1, (now - t0) / dur), v = end * (1 - Math.pow(1 - t, 3));
    el.firstChild.nodeValue = v.toFixed(dec); if (t < 1) requestAnimationFrame(step); };
  requestAnimationFrame(step);
}

/* ---------- film cut 1 (look move 4): every project arrives as its blueprint; a drawing line wipes the real photo in ----------
   GPU-cheap: the photo's clip-path + the line layer's transform only. After the wipe the knob rests near the edge: drag to compare. */
const reduceMotion = matchMedia('(prefers-reduced-motion: reduce)').matches;
let sfx = () => {};                                   // set by the hero's sound engine below
const easeIO = t => t < .5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2, easeO = t => 1 - Math.pow(1 - t, 3);
const REST = 32;                                      // the knob rests clear of the Blueprint tag
/* round 12 (his words 12-05: «I was trying to scroll down and when I tap, the slide comes up»): ONLY the round handle drags the
   slider - a 64 px grip that rides the knob. A tap anywhere does nothing; any vertical swipe on the card scrolls the page
   (touch-action: pan-y); the grip itself starts a drag only after a clear sideways move (10 px, and 1.3x more sideways than down). */
$$('.bb').forEach(bb => {
  let drag = false, armed = null, raf = 0;
  const grip = $('.grip', bb);
  const put = v => bb.style.setProperty('--x', v + '%');
  const set = x => { const r = bb.getBoundingClientRect(); put(Math.max(0, Math.min(100, (x - r.left) / r.width * 100))); };
  put(reduceMotion ? REST : 100);
  if (grip) {
    grip.addEventListener('pointerdown', e => { armed = { id: e.pointerId, x: e.clientX, y: e.clientY }; });
    grip.addEventListener('pointermove', e => {
      if (drag) { set(e.clientX); return; }
      if (!armed || armed.id !== e.pointerId) return;
      const dx = Math.abs(e.clientX - armed.x), dy = Math.abs(e.clientY - armed.y);
      if (dy > 10 && dy >= dx) { armed = null; return; }                       // a vertical swipe: the page's
      if (dx > 10 && dx > dy * 1.3) {                                          // a clear sideways drag: the slider's
        drag = true; cancelAnimationFrame(raf); bb.classList.remove('wiping'); bb.classList.add('dragging');
        try { grip.setPointerCapture(e.pointerId); } catch (x) {}
        set(e.clientX);
      }
    });
    const end = () => { drag = false; armed = null; bb.classList.remove('dragging'); };
    grip.addEventListener('pointerup', end); grip.addEventListener('pointercancel', end); grip.addEventListener('lostpointercapture', end);
  }
  if (reduceMotion) return;
  const wipe = new IntersectionObserver(es => { if (!es[0].isIntersecting) return; wipe.disconnect(); if (drag) return;
    bb.classList.add('wiping'); sfx('paper');   // round 15: a blueprint sheet drawn across
    const t0 = performance.now(), A = 1500, B = 650;
    const go = now => { if (drag) return; const ms = now - t0;
      if (ms < A) put(100 - 100 * easeIO(ms / A));
      else { if (bb.classList.contains('wiping')) bb.classList.remove('wiping'); put(REST * easeO(Math.min(1, (ms - A) / B))); }
      if (ms < A + B) raf = requestAnimationFrame(go); };
    raf = requestAnimationFrame(go); }, { threshold: 0.45 });
  wipe.observe(bb);
});

/* ---------- film cut 2 (look move 4): between the big sections the new section rises with a slanted floor line that levels out ----------
   A wedge in the last section's colour sits on the new section's top edge and folds flat (transform: scaleY) as it scrolls in. */
const cuts = [];
if (!reduceMotion) {
  [['.statement', 1], ['.services', -1], ['.projects', 1], ['.why', 1], ['.contact', -1]].forEach(([sel, dir]) => {
    const sec = $(sel), prev = sec && sec.previousElementSibling; if (!sec || !prev || sec.querySelector(':scope > .seam')) return;   // a soft seam owns that edge
    let col = getComputedStyle(prev).backgroundColor;
    if (prev.id === 'build') col = '#050f1d';
    const pts = dir > 0 ? '0,0 100,0 100,10' : '0,0 100,0 0,10', line = dir > 0 ? '0,0 100,10' : '0,10 100,0';
    const d = document.createElement('div'); d.className = 'cut'; d.setAttribute('aria-hidden', 'true');
    d.innerHTML = `<svg viewBox="0 0 100 10" preserveAspectRatio="none"><polygon points="${pts}" fill="${col}"/><polyline points="${line}" fill="none" stroke="#d4af37" stroke-width="2" vector-effect="non-scaling-stroke"/></svg>`;
    sec.prepend(d); cuts.push({ sec, d, last: -1 });
  });
  let cutRaf = 0;
  const cutTick = () => { cutRaf = 0; const vh = innerHeight;
    const tops = cuts.map(c => c.sec.getBoundingClientRect().top);                    // read all, then write
    cuts.forEach((c, i) => { const t = Math.max(0, Math.min(1, (vh - tops[i]) / (vh * 0.6))), k = Math.round((1 - easeO(t)) * 1000) / 1000;
      if (k !== c.last) { c.last = k; c.d.style.transform = `scaleY(${k})`; } }); };
  const onCut = () => { if (!cutRaf) cutRaf = requestAnimationFrame(cutTick); };
  addEventListener('scroll', onCut, { passive: true }); addEventListener('resize', onCut); cutTick();
}

/* ---------- hero text fades out before it slides under the HUD bar (no text on text; works on every browser) ---------- */
let hudRaf = 0;
function hudClear() {
  hudRaf = 0;
  const hud = $('.cine .hud'), hb = hud ? hud.getBoundingClientRect().bottom : 0;
  const st = hud ? hud.closest('.stage').getBoundingClientRect().top : 0;   // the stage unpins at the end: the HUD fades before it slides under the menu
  if (hud) hud.style.opacity = st >= 0 ? '' : String(Math.max(0, 1 + st / 24));
  const th = $('.turn-hint'); if (th && hud) th.style.opacity = st >= 0 ? '' : String(Math.max(0, 1 + st / 24));   // round 15: «Drag to turn» never slides under the logo
  const els = $$('.hero-copy, .stagecard');
  const tops = els.map(el => el.closest('.cine') ? el.getBoundingClientRect().top : null);   // read all first
  els.forEach((el, i) => { const t = tops[i];                                                    // then write
    el.style.opacity = t === null || t >= hb + 60 ? '' : String(Math.max(0, Math.min(1, (t - hb) / 60))); });
}
const onHud = () => { if (!hudRaf) hudRaf = requestAnimationFrame(hudClear); };
addEventListener('scroll', onHud, { passive: true }); addEventListener('resize', onHud); hudClear();

/* ---------- quote form -> WhatsApp ---------- */
const form = $('#quote'), waSend = $('#wa-send');
function updateWa() {
  if (!form || !waSend) return;
  const v = id => (form.querySelector('#' + id) || {}).value || '';
  const lines = [`Hello ${CO.short || CO.name}, I would like a quote.`];
  if (v('q-name')) lines.push(`Name: ${v('q-name')}`);
  if (v('q-type')) lines.push(`Project: ${v('q-type')}`);
  if (v('q-where')) lines.push(`Location: ${v('q-where')}`);
  if (v('q-when')) lines.push(`Start: ${v('q-when')}`);
  if (v('q-msg')) lines.push(v('q-msg'));
  waSend.href = `#contact'\n'))}`;
}
if (form) { form.addEventListener('input', updateWa); form.addEventListener('submit', e => { e.preventDefault(); waSend.click(); }); updateWa(); }

/* ---------- the hero: the real-time 3D tower that builds itself as you scroll, with its sound ---------- */
const stage = $('.stage'), sceneCanvas = $('#scene');
if (hero && stage && sceneCanvas) {
  const floorEl = $('.hud .floor'), barEl = $('.hud .bar i'), pctEl = $('.hud .pct'), bpBtn = $('.bp-btn');
  const flash = $('.flash', stage), dimH = $('#dim-h'), dimW = $('#dim-w');
  const rg = (v, a, b) => Math.min(1, Math.max(0, (v - a) / (b - a)));
  const fallback = () => { hero.classList.add('no3d'); };
  const gl2 = (() => { try { return !!document.createElement('canvas').getContext('webgl2'); } catch (e) { return false; } })();
  let lastP = -1, lastT = performance.now(), lastFloor = -1, lastGlass = -1, lastLift = -9, lightsArmed = true, ready = false;
  let lastHud = '', lastBuilt = -1, lastCat = 0;
  // sound: no cover. sound-unlock.js unlocks inside the first touchend / click / key (the head script holds the first swipe)
  const oldGesture = () => {                                   // fallback when sound-unlock.js failed to load
    const evs = ['pointerdown', 'pointerup', 'touchend', 'click', 'keydown'];
    const go = () => { if (!audio || audio.on) return; audio.start(); if (audio.on) evs.forEach(ev => removeEventListener(ev, go, true)); };
    evs.forEach(ev => addEventListener(ev, go, { capture: true, passive: true }));
  };
  if (window.__vt) audio.start();
  else if (window.SoundUnlock) SoundUnlock({ context: audio.ac, start: audio.start, isOn: () => true, cover: null });
  else oldGesture();
  sfx = (type, arg) => { if (audio) audio.event(type, arg); };
  const load3d = () => import('./build3d.js').then(m => {
    build3d = m.initBuild({ canvas: sceneCanvas, section: hero, name: CO.name, since: CO.founded,
      onTurn(what, vel) { if (what === 'start') sfx('turn'); },
      onFrame(info, cam, project) {
        const p = info.p, now = performance.now(), dt = Math.max(0.001, (now - lastT) / 1000);
        const vel = lastP < 0 ? 0 : (p - lastP) / dt; lastP = p; lastT = now;
        if (!ready) { ready = true; hero.classList.add('ready'); }
        const hud = p < .08 ? 'Site prep' : p < .2 ? 'Foundation' : info.built >= 100 ? 'Handover' : `Floor ${String(info.floor).padStart(2, '0')} / ${info.floors}`;
        if (hud !== lastHud) { floorEl.textContent = hud; lastHud = hud; }
        // round 15: each build stage gets its own soft stamp (Foundation, then the structure rises); Handover has the lights
        const cat = p < .08 ? 0 : p < .2 ? 1 : info.built >= 100 ? 3 : 2;
        if (cat > lastCat && cat < 3) sfx('stage', cat); lastCat = cat;
        if (info.built !== lastBuilt) { barEl.style.width = info.built + '%'; pctEl.textContent = info.built + '% built'; lastBuilt = info.built; }
        if (build3d && build3d.blueprint && dimH && dimW) {          // dimension tags pinned to the drawing
          const d = build3d.dims;
          let q = project(d.W / 2 + 1.6, d.TOP * 0.55, d.D / 2 + 1.6); dimH.style.transform = `translate(${q[0] | 0}px,${q[1] | 0}px)`; dimH.style.visibility = q[2] ? '' : 'hidden';
          q = project(0, 0.4, d.D / 2 + 3); dimW.style.transform = `translate(${q[0] | 0}px,${q[1] | 0}px)`; dimW.style.visibility = q[2] ? '' : 'hidden';
        }
        // sound: the bed follows the build; events come from the build itself
        const glassF = Math.floor(rg(p, .44, .82) * info.floors), sp = rg(p, .2, .62), lift = Math.floor(sp * info.floors - 0.4);
        if (audio) {
          audio.update(p, vel);
          // round 16: no steel strike per floor, no glass tink per pane (busy, shrill) - the stages, the lift and the lights carry the build
          if (lastLift > -9 && lift > lastLift && sp > 0 && sp < 1) audio.event('lift', lift);
          if (lightsArmed && p >= .9) { audio.event('lights', 1); lightsArmed = false; }
          else if (!lightsArmed && p < .85) lightsArmed = true;
        }
        lastFloor = info.floor; lastGlass = glassF; lastLift = lift;
      } });
    if (!build3d) { fallback(); return; }
    if (CO.sign || CO.name) build3d.setName(CO.sign || CO.name);
    const b = loadBrand(); if (b && b.name) build3d.setName(b.name);
    if (dimH) dimH.textContent = `H ${build3d.dims.TOP.toFixed(1)} m`;
    if (dimW) dimW.textContent = `W ${build3d.dims.W.toFixed(1)} m`;
    const syncBp = () => { const on = build3d.blueprint; hero.classList.toggle('bp', on); if (bpBtn) bpBtn.setAttribute('aria-pressed', on ? 'true' : 'false'); };
    syncBp(); addEventListener('hashchange', syncBp);
    if (bpBtn) bpBtn.addEventListener('click', () => {
      if (flash) flash.classList.add('on');
      setTimeout(() => { build3d.setBlueprint(!build3d.blueprint); syncBp(); if (flash) flash.classList.remove('on'); }, 170);
    });
  }).catch(fallback);
  // the 3D tower is the first screen again (round 8): it loads at once
  if (!gl2) fallback(); else load3d();
}

/* ---------- round 8: the owner's reveal on the 2nd screen - his photo rises over the 3D like a curtain (native scroll), then the
   frame opens, the photo settles from 1.12 to 1, the gold frame draws, the words rise and his signature writes itself (time-based,
   transform/clip only - never scroll maths, so an iPhone glide cannot make it stutter) ---------- */
/* round 11 (12-05): the owner's lobby. The panel rises over the 3D; when it is mostly on screen the floor plaque counts up to his
   28 years, a soft ding, the brass lift doors glide apart on his portrait, a light sweeps the frame, the words rise and his signature
   writes itself. All time-based (classes + CSS transitions), never scroll maths. */
/* round 12 (his words 12-05: «I don't like how it was closed ... it took so long»): A = the same doors, the whole open lands in about
   one second with a crisp brass ding + slide; B (company.json owner_reveal "b") = no doors: he develops from his blueprint under a
   gold light while the brass frame draws itself. Both start as the panel arrives (threshold 0.3), so nobody waits on a closed frame. */
if (boss) {
  const num = $('.bx-n', boss), YEARS_AT = +(num && num.textContent) || 28, B = boss.classList.contains('rv-b');
  const open = () => {
    boss.classList.add('counting'); const t0 = performance.now(), D = 700;
    if (num) num.textContent = '01';
    const step = now => { const k = Math.min(1, (now - t0) / D), v = Math.max(1, Math.round(YEARS_AT * (1 - Math.pow(1 - k, 2))));
      if (num) num.textContent = String(v).padStart(2, '0'); if (k < 1) requestAnimationFrame(step); else boss.classList.remove('counting'); };
    requestAnimationFrame(step);
    boss.classList.add('opened');
    if (B) { sfx('develop'); setTimeout(() => boss.classList.add('lit'), 1300); }
    else sfx('liftding');
  };
  const bo = new IntersectionObserver(es => es.forEach(e => { if (e.isIntersecting) { bo.disconnect(); open(); } }), { threshold: 0.3 });
  if (reduceMotion || location.hash.includes('still')) boss.classList.add('opened', 'now', 'lit'); else bo.observe(boss);
}

/* ---------- round 8: sliding words (LIBRARY sliding-words, Lumen 1204c): two rows the scroll slides opposite ways ---------- */
{
  const rows = $$('[data-kt] .kt-row').map(row => ({ row, inner: row.firstElementChild, dir: +row.dataset.dir, range: 0, box: row.closest('[data-kt]'), last: '' }));
  const measure = () => rows.forEach(r => { r.range = Math.max(0, r.inner.scrollWidth - r.row.clientWidth); });
  const live = new Set(); let ktRaf = 0;
  const tick = () => { ktRaf = 0; const vh = innerHeight;
    rows.forEach(r => { if (!live.has(r.box) && r.last) return; const b = r.box.getBoundingClientRect();
      const q = reduceMotion ? .35 : Math.min(1, Math.max(0, (vh - b.top) / (vh + b.height)));
      const x = Math.round((r.dir < 0 ? -q * r.range : -(1 - q) * r.range)), t = `translate3d(${x}px,0,0)`;
      if (t !== r.last) { r.last = t; r.inner.style.transform = t; } }); };
  if (rows.length) {
    const kio = new IntersectionObserver(es => es.forEach(e => { if (e.isIntersecting) live.add(e.target); else live.delete(e.target); }));
    new Set(rows.map(r => r.box)).forEach(b => kio.observe(b));
    measure(); tick();
    if (document.fonts && document.fonts.ready) document.fonts.ready.then(() => { measure(); tick(); });
    addEventListener('resize', () => { measure(); tick(); });
    if (!reduceMotion) addEventListener('scroll', () => { if (!ktRaf) ktRaf = requestAnimationFrame(tick); }, { passive: true });
  }
}

/* ================= round 9: the end lifted to the level of the top =================
   Scroll positions come from AfScroll (js/afscroll.js, LIBRARY phone-flick-afscroll): on an iPhone glide it carries the position
   forward between the phone's late reports, so nothing moves in pieces. Pins are CSS sticky. */
const AF = window.AfScroll || { touch: false, get: () => scrollY, ahead: () => 0, on: () => {} };
const clamp01 = v => Math.max(0, Math.min(1, v));
const STILL = location.hash.includes('still');
function frameLoop(fn) {                       // fn(now) on every scroll frame (and every glide frame on touch)
  let raf = 0; const go = now => { raf = 0; fn(now); };
  const kick = () => { if (!raf) raf = requestAnimationFrame(go); };
  addEventListener('scroll', kick, { passive: true }); addEventListener('resize', kick); AF.on((y, now) => fn(now)); kick();
  return kick;
}

/* --- the projects stack: the card underneath sinks and dims as the next one slides over it --- */
{
  const cards = $$('.prj-stack .prj'), inner = cards.map(c => $('.prj-card', c));
  if (cards.length > 1 && !reduceMotion) {
    let D = 1; const last = cards.map(() => -1);
    const measure = () => { D = cards[0].offsetHeight + parseFloat(getComputedStyle(cards[0]).marginBottom || 0); };
    measure(); addEventListener('resize', measure);
    frameLoop(now => {
      const a = AF.ahead(now), tops = cards.map(c => c.getBoundingClientRect().top - a);        // read all, then write
      for (let i = 0; i < cards.length - 1; i++) {
        const k = Math.round(clamp01(1 - (tops[i + 1] - tops[i] - 14) / (D - 14)) * 1000) / 1000;
        if (k === last[i]) continue; last[i] = k;
        inner[i].style.transform = `scale(${(1 - k * 0.06).toFixed(4)})`; inner[i].style.setProperty('--k', (k * 0.6).toFixed(3));
      }
    });
  }
}

/* --- the MERIDIAN years PLAY BY THEMSELVES (round 11, his words 12-05: «they think the website ended early»): when the stage pins,
   1998 -> 2004 -> 2024 -> 2026 -> Today roll on a story-style timer (one chapter every 1.8 s); scrolling can still push it on.
   The change itself stays time-based (odometer, crossfade, rail), so an iPhone glide cannot make it stutter. --- */
{
  const yrs = $('#years');
  if (yrs) {
    const chs = $$('.yr-ch', yrs), phs = $$('.yr-phs > *', yrs), strips = $$('.strip', yrs), fill = $('.yr-fill', yrs), of = $('.yr-of b', yrs);
    const ticks = $$('.yr-rail li:not(.yr-fill):not(.yr-next)', yrs), next = $('.yr-next', yrs), sr = $('.yr-year .sr', yrs), n = chs.length;
    const years = ticks.map(t => t.textContent.trim()).map((y, i, a) => /^\d{4}$/.test(y) ? y : a[i - 1]);
    const FIRST = 1100, STEP = 3300;      // round 12: ~3.3 s a year, so people read it
    let cur = -1, top = 0, h = 1, auto = false, timer = 0, sIdx = 0;
    const measure = () => { const r = yrs.getBoundingClientRect(); top = r.top + scrollY; h = Math.max(1, yrs.offsetHeight - innerHeight); };
    const runTimer = ms => {                      // the thin gold line that fills toward the next year = "it moves on by itself"
      if (!next) return; next.classList.remove('run');
      if (!auto || cur >= n - 1) return;
      next.style.setProperty('--a', (cur / (n - 1)).toFixed(4)); next.style.setProperty('--w', (1 / (n - 1)).toFixed(4)); next.style.setProperty('--d', ms + 'ms');
      void next.offsetWidth; next.classList.add('run');
    };
    const arm = ms => { clearTimeout(timer); if (!auto || cur >= n - 1) { yrs.classList.toggle('playing', false); runTimer(0); return; }
      yrs.classList.add('playing'); runTimer(ms); timer = setTimeout(() => show(cur + 1), ms); };
    const show = i => {
      i = Math.max(0, Math.min(n - 1, i)); if (i === cur) return; const first = cur < 0; cur = i;
      chs.forEach((c, k) => c.classList.toggle('on', k === i)); phs.forEach((p, k) => p.classList.toggle('on', k === i));
      ticks.forEach((t, k) => { t.classList.toggle('past', k <= i); t.classList.toggle('now', k === i); });
      fill.style.transform = `scaleX(${i / (n - 1)})`; of.textContent = String(i + 1).padStart(2, '0');
      const y = years[i]; sr.textContent = y; [...y].forEach((d, k) => { if (strips[k]) strips[k].style.transform = `translateY(${-d}em)`; });
      if (!first) sfx('roll', i);           // round 15: each year rolls in with a soft odometer roll
      yrs.classList.toggle('yr-done', i >= n - 1);
      if (auto) arm(STEP);
      if (auto && i >= n - 1) release(2900);
    };
    /* round 12 (his words 12-05: «after, scroll down automatically»): when Today is reached the stage lets go by itself - a gentle
       glide down to How we work - unless the visitor is touching or has just moved the page. Any touch, wheel or key stops it. */
    let relT = 0, released = false, glide = 0, touching = false, lastIn = 0;
    const stopGlide = () => { if (glide) { cancelAnimationFrame(glide); glide = 0; } };
    addEventListener('touchstart', () => { touching = true; lastIn = performance.now(); stopGlide(); }, { passive: true });
    addEventListener('touchend', e => { touching = !!(e.touches && e.touches.length); lastIn = performance.now(); }, { passive: true });
    addEventListener('touchcancel', () => { touching = false; }, { passive: true });
    ['wheel', 'keydown', 'mousedown'].forEach(ev => addEventListener(ev, () => { lastIn = performance.now(); stopGlide(); }, { passive: true }));
    function release(ms) {
      clearTimeout(relT); if (released || reduceMotion) return;
      relT = setTimeout(() => {
        const y = scrollY, vh = innerHeight;
        if (y < top - vh * 0.2 || y > top + h + 4) return;                         // he already moved on (or back): nothing to do
        if (touching || performance.now() - lastIn < 1200) { release(700); return; }
        released = true; yrs.classList.add('releasing');
        const y0 = y, y1 = top + yrs.offsetHeight, D = 1700, t0 = performance.now();
        const ez = t => t < .5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
        const go = now => { const k = Math.min(1, (now - t0) / D), v = Math.round(y0 + (y1 - y0) * ez(k));
          try { scrollTo({ top: v, left: 0, behavior: 'instant' }); } catch (x) { scrollTo(0, v); }
          glide = k < 1 ? requestAnimationFrame(go) : 0; if (k >= 1) yrs.classList.remove('releasing'); };
        glide = requestAnimationFrame(go);
      }, ms);
    }
    measure(); addEventListener('resize', measure); addEventListener('load', measure);
    const m = location.hash.match(/yr=(\d)/);
    if (m) { show(+m[1]); yrs.classList.add('pinned'); }
    else {
      show(0);
      frameLoop(now => {
        const y = AF.get(now), vh = innerHeight, p = clamp01((y - top) / h);
        sIdx = Math.min(n - 1, Math.floor(p * n * 0.999 + 0.0001));
        if (!auto && y >= top - vh * 0.12 && y < top + h + vh * 0.5 && cur < n - 1 && !reduceMotion) { auto = true; arm(FIRST); }
        if (y < top - vh) {                       // left above: the next visit plays it again from 1998
          if (auto || cur > 0) { auto = false; clearTimeout(timer); clearTimeout(relT); released = false; yrs.classList.remove('playing'); runTimer(0); show(0); }
          return;
        }
        if (sIdx > cur) show(sIdx);
      });
    }
  }
}

/* --- the finale: the 45 m tower draws itself up (transform only), the words land, the beacon lights. Round 11: once the stage pins
   it PLAYS BY ITSELF over 4.5 s; scrolling can still drive it faster. --- */
{
  const fin = $('#finale');
  if (fin) {
    const built = $('.fn-built', fin), gold = $('.fn-gold', fin), dim = $('.fn-dim', fin), dimB = $('.fn-dim b', fin), glow = $('.fn-glow', fin), tw = $('.fn-tower', fin);
    const words = $$('.fw', fin).map(w => ({ w, at: +w.dataset.at }));
    const AUTO = 4500, ez = t => t < .5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2;
    let top = 0, h = 1, H = 1, s = 0, scrollT = 0, lastT = 0, raf = 0, lifted = false, lit = false, lastR = -1, autoT0 = -1;
    const measure = () => { const r = fin.getBoundingClientRect(); top = r.top + scrollY; h = Math.max(1, fin.offsetHeight - innerHeight); H = tw.offsetHeight; };
    const draw = p => {
      const r = Math.round(clamp01(p / 0.7) * 1000) / 1000;
      if (r !== lastR) { lastR = r;
        built.style.transform = `translate3d(0,${((1 - r) * 100).toFixed(2)}%,0)`; gold.style.transform = `translate3d(0,${((r - 1) * 100).toFixed(2)}%,0)`;
        dim.style.transform = `translate3d(0,${((1 - r) * (H * 0.98) + H * 0.016).toFixed(1)}px,0)`; dimB.textContent = (r * 45).toFixed(1);
        glow.style.opacity = r.toFixed(3); }
      words.forEach(o => o.w.classList.toggle('on', p >= o.at));
      fin.classList.toggle('last', p >= 0.8); fin.classList.toggle('done', r >= 1);
      if (!lifted && r > 0.02) { lifted = true; sfx('lift'); } else if (r <= 0) lifted = false;
      if (!lit && r >= 1) { lit = true; sfx('lights'); } else if (r < 0.9) lit = false;
    };
    const target = now => Math.max(scrollT, autoT0 < 0 ? 0 : ez(clamp01((now - autoT0) / AUTO)));
    const ease = now => { raf = 0; const dt = lastT ? Math.min(100, now - lastT) : 16; lastT = now; const tgt = target(now);
      s += (tgt - s) * (1 - Math.exp(-dt / 70)); if (Math.abs(tgt - s) < 0.0005) s = tgt; draw(s);
      const autoRunning = autoT0 >= 0 && now - autoT0 < AUTO;
      fin.classList.toggle('playing', autoRunning && s < 0.999);
      if (s !== tgt || autoRunning) raf = requestAnimationFrame(ease); else lastT = 0; };
    measure(); addEventListener('resize', measure); addEventListener('load', measure);
    const m = location.hash.match(/fn=([\d.]+)/);
    if (m) { s = scrollT = +m[1]; draw(s); }
    else if (reduceMotion) draw(1);
    else frameLoop(now => {
      const y = AF.get(now), vh = innerHeight; scrollT = clamp01((y - top) / h);
      if (autoT0 < 0 && y >= top - vh * 0.08 && y < top + h + vh) autoT0 = now;
      else if (autoT0 >= 0 && y < top - vh) autoT0 = -1;                 // left above: it plays again next time
      if (!raf) raf = requestAnimationFrame(ease);
    });
  }
}

/* --- How we work (round 11, his words 12-05: «no glowiness when we arrive at each number ... no sound design»): each step lights up
   as it is reached - the gold line travels to it, the number blooms gold with a ring, its text comes up, a soft chime one note
   higher per step. A sequencer spaces them (0.52 s), so on a laptop, where all five arrive at once, they still light one by one. --- */
{
  const pr = $('.process .steps');
  if (pr) {
    const rail = $('.rail', pr), fillEl = $('.rail i', pr), head = $('.rail-head', pr), steps = $$('.step', pr), dots = steps.map(st => $('.dot', st)), n = steps.length;
    let C = [], horiz = false, lit = -1, want = -1, busy = 0, L = 1;
    const measure = () => {
      horiz = matchMedia('(min-width:1000px)').matches; const pb = pr.getBoundingClientRect();
      C = dots.map(d => { const r = d.getBoundingClientRect(); return { x: r.left + r.width / 2 - pb.left, y: r.top + r.height / 2 - pb.top, doc: r.top + r.height / 2 + scrollY }; });
      if (horiz) { L = Math.max(1, C[n - 1].x - C[0].x); Object.assign(rail.style, { left: C[0].x + 'px', top: (C[0].y - 1) + 'px', width: L + 'px', height: '' }); }
      else { L = Math.max(1, C[n - 1].y - C[0].y); Object.assign(rail.style, { left: (C[0].x - 1) + 'px', top: C[0].y + 'px', height: L + 'px', width: '' }); }
      level(lit);
    };
    const level = k => {
      const f = k < 0 ? 0 : (horiz ? C[k].x - C[0].x : C[k].y - C[0].y) / L;
      fillEl.style.transform = horiz ? `scaleX(${f.toFixed(4)})` : `scaleY(${f.toFixed(4)})`;
      head.style.transform = horiz ? `translate3d(${(f * L).toFixed(1)}px,0,0)` : `translate3d(0,${(f * L).toFixed(1)}px,0)`;
      pr.classList.toggle('going', k >= 0);
    };
    const pump = () => {
      if (busy) return;
      if (want < lit) { for (let k = lit; k > want; k--) steps[k].classList.remove('on'); lit = want; level(lit); return; }
      if (want > lit) {
        const k = lit + 1; lit = k; level(k);
        busy = setTimeout(() => { steps[k].classList.add('on'); sfx('step', k);
          busy = setTimeout(() => { busy = 0; pump(); }, 160); }, k === 0 ? 120 : 380);
      }
    };
    measure(); addEventListener('resize', measure); addEventListener('load', measure);
    if (document.fonts && document.fonts.ready) document.fonts.ready.then(measure);
    if (reduceMotion) { steps.forEach(st => st.classList.add('on')); lit = n - 1; level(lit); }
    else frameLoop(now => {
      if (!C.length) return; const line = AF.get(now) + innerHeight * 0.66;
      let w = -1; for (let k = 0; k < n; k++) if (C[k].doc < line) w = k;
      if (w < lit && C[lit] && C[lit].doc < line + 90) w = lit;              // a little hysteresis: no flicker at the edge
      if (w !== want) { want = w; pump(); }
    });
  }
}

/* --- keep-going cues (round 11, THE ORDINARY VISITOR): a thin gold progress line across the top, and a gold "Keep scrolling" chevron
   that rises whenever the visitor stops where he could think the site ended (a pinned stage, the first screen, any long pause). --- */
{
  const bar = $('.sprog i'), cue = $('.go-on');
  let maxS = 1, lastS = performance.now(), lastK = '';
  const mx = () => { maxS = Math.max(1, document.documentElement.scrollHeight - innerHeight); };
  mx(); addEventListener('resize', mx); addEventListener('load', mx); setInterval(mx, 2500);
  if (bar) frameLoop(now => { const k = clamp01(AF.get(now) / maxS).toFixed(4); if (k !== lastK) { lastK = k; bar.style.transform = `scaleX(${k})`; } });
  /* round 12 (the "Keep scrolling" pill sat on "See the project"): the pill's whole box + 14 px must be clear of every link and button */
  const TAPS = 'a,button,input,select,textarea,label,summary,.grip';
  const coversTap = el => {
    const r = el.getBoundingClientRect(), m = 14, H = innerHeight;
    const box = { l: innerWidth / 2 - r.width / 2 - m, r: innerWidth / 2 + r.width / 2 + m, t: (el.classList.contains('show') ? r.top : r.top - 14) - m, b: r.bottom + m };
    for (const a of document.querySelectorAll(TAPS)) {
      const q = a.getBoundingClientRect(); if (!q.width || q.bottom < H * 0.4 || q.top > H) continue;
      if (q.left < box.r && q.right > box.l && q.top < box.b && q.bottom > box.t && getComputedStyle(a).visibility !== 'hidden') return true;
    }
    return false;
  };
  if (cue) {
    const pins = ['#build', '#years', '#finale', '.prj-stack'].map(q => $(q)).filter(Boolean), contact = $('#contact') || $('footer.site');
    const hide = () => { lastS = performance.now(); cue.classList.remove('show'); };
    addEventListener('scroll', hide, { passive: true }); addEventListener('touchstart', hide, { passive: true });
    setInterval(() => {
      if (document.hidden) return;
      const vh = innerHeight, y = scrollY, idle = performance.now() - lastS;
      if (y > maxS - 4 || (contact && contact.getBoundingClientRect().top < vh * 0.6)) { cue.classList.remove('show'); return; }
      const pinnedEl = pins.find(p => { const r = p.getBoundingClientRect(); return r.top <= 2 && r.bottom > vh + 4; }), pinned = !!pinnedEl;
      if (pinnedEl && pinnedEl.classList.contains('playing')) { cue.classList.remove('show'); return; }   // it is moving by itself: no cue needed
      if (idle < (y < 40 ? 1500 : pinned ? 1300 : 3200)) return;
      if (coversTap(cue)) { cue.classList.remove('show'); return; }
      cue.classList.add('show');
    }, 300);
  }
}

/* --- the footer wordmark fills with gold when it comes in --- */
{
  const fw = $('.ft-word');
  if (fw) { const o = new IntersectionObserver(es => { if (es[0].isIntersecting) { fw.classList.add('seen'); o.disconnect(); } }, { threshold: 0.4 }); o.observe(fw); }
}

/* ================= round 12 (12-05): THE SIGNATURE LOOK everywhere - «our whole system is special; nothing should be basic» =================
   Blueprint Night («Who we are»): the lead rises line by line, the four numbers count up one after another, glow gold as they land and a
   drafting rule grows under each. Blueprint Day (facts, questions, every light section): dimension lines draw, rows draw in with a line. */
{
  const still = location.hash.includes('still');
  const watch = (els, fn, thr = 0.3) => { if (!els.length) return;
    if (still || reduceMotion || !('IntersectionObserver' in window)) { els.forEach(el => fn(el, true)); return; }
    const o = new IntersectionObserver(es => es.forEach(e => { if (e.isIntersecting) { o.unobserve(e.target); fn(e.target, false); } }), { threshold: thr });
    els.forEach(el => o.observe(el)); };

  // the lead, line by line: words wrapped once, grouped by the line they sit on (re-measured on resize)
  $$('.lead-lines').forEach(p => {
    // round 14: <b class="kw"> = a key word (navy bold + a gold underline that draws in after its line rises); punctuation that
    // touches a word rides inside that word's span (never alone at a line start); a key phrase keeps its spaces inside the underline
    const esc = t => t.replace(/&/g, '&amp;').replace(/</g, '&lt;');
    const parts = []; p.childNodes.forEach(nd => {
      const el = nd.nodeType === 1, k = el && nd.classList.contains('kw'), g = el && !k; let ki = 0;
      const toks = (nd.textContent || '').split(/(\s+)/).filter(Boolean);
      toks.forEach((t, i) => { const last = parts[parts.length - 1];
        if (/^\s+$/.test(t)) { if (k && i < toks.length - 1 && last && last.k) last.cont = 1; else parts.push({ sp: 1 }); return; }
        if (i === 0 && last && !last.sp) { last.tail = (last.tail || '') + t; return; }
        parts.push({ t, g, k, ki: k ? ki++ : 0 }); }); });
    p.innerHTML = parts.map(o => o.sp ? ' ' : '<span class="w' + (o.g ? ' g' : '') + (o.k ? ' k' + (o.cont ? ' cont' : '') + '" style="--ki:' + o.ki : '') + '">' +
      (o.k ? '<u>' + esc(o.t) + '</u>' + (o.cont ? ' ' : '') : esc(o.t)) + (o.tail ? esc(o.tail) : '') + '</span>').join('');
    const words = $$('.w', p);
    const lines = () => { let top = null, l = -1; words.forEach((w, j) => { const t = w.offsetTop; if (top === null || t > top + 4) { top = t; l++; if (j) words[j - 1].classList.add('eol'); } else if (j) words[j - 1].classList.remove('eol'); w.style.setProperty('--l', l); }); };
    lines(); addEventListener('resize', lines); if (document.fonts && document.fonts.ready) document.fonts.ready.then(lines);
  });
  watch($$('.lead-lines'), el => el.classList.add('seen'), 0.25);
  // round 14: a seam's top grid continues the grid of the section above (phase = that section's height), re-measured on resize
  const seamPhase = () => $$('.seam.gdt,.seam.gnt').forEach(sm => { const prev = sm.parentElement && sm.parentElement.previousElementSibling; if (!prev) return;   // round 15: the seam lives inside its section
    const ov = parseFloat(getComputedStyle(sm).getPropertyValue('--ov')) || 0, H = prev.offsetHeight;
    const m = (n, d) => ((n % d) + d) % d - d;
    sm.style.setProperty('--g96', m(-1 - H + ov, 96) + 'px'); sm.style.setProperty('--g16', m(-1 - H + ov, 16) + 'px'); });
  seamPhase(); addEventListener('resize', seamPhase); addEventListener('load', seamPhase); if (document.fonts && document.fonts.ready) document.fonts.ready.then(seamPhase);

  // the four numbers
  watch($$('.statement .stats'), (grid, now) => {
    grid.classList.add('seen');
    $$('.stat', grid).forEach((st, i) => {
      const n = $('.n', st), end = +n.dataset.count;
      if (now) { st.classList.add('landed'); return; }
      n.textContent = '0';
      setTimeout(() => {
        st.classList.add('counting'); const t0 = performance.now(), D = 1300;
        const tick = t => { const k = Math.max(0, Math.min(1, (t - t0) / D)), v = Math.round(end * (1 - Math.pow(1 - k, 3))); n.textContent = String(v);
          // round 16: no tick per number step (a 3 kHz rattle) - only the landing note
          if (k < 1) requestAnimationFrame(tick); else { st.classList.add('landed'); sfx('tally', i); } };
        requestAnimationFrame(tick);
      }, 250 + i * 260);
    });
  }, 0.3);

  // dimension lines draw
  watch($$('.dimln,.dimx'), el => el.classList.add('drawn'), 0.4);

  // rows draw in with a line, one after another (a little queue: rows that arrive together still draw one by one)
  const q = []; let qT = 0;
  const pump = () => { if (qT) return; const el = q.shift(); if (!el) return; el.classList.add('drawn'); qT = setTimeout(() => { qT = 0; pump(); }, 95); };
  watch($$('[data-rows] > div, .qa details'), (el, now) => { if (now) el.classList.add('drawn'); else { q.push(el); pump(); } }, 0.35);
}
