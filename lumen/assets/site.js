/* Lumen Coast - luxury concept. Design concept, not the official Lumen website. */
(function () {
  'use strict';
  const d = document, root = d.documentElement;
  const $ = (s, c) => (c || d).querySelector(s);
  const $$ = (s, c) => Array.from((c || d).querySelectorAll(s));
  const mm = q => !!(window.matchMedia && window.matchMedia(q).matches);
  const reduce = mm('(prefers-reduced-motion: reduce)');
  const fine = mm('(hover: hover) and (pointer: fine)');
  const saveData = !!(navigator.connection && navigator.connection.saveData);
  const hasG = () => !!(window.gsap && !reduce);
  let lenis = null;
  if (mm('(hover: none), (pointer: coarse)') || /Android|iPhone|iPad/i.test(navigator.userAgent)) root.classList.add('is-touch');
  const scrubbers = []; // pinned scenes register a render that can be re-run from the plain scroll position
  // touch screens report their scroll position late while they glide (afscroll.js): there the pinned scenes are drawn on every
  // frame from AfScroll's position, never from the stepping number of a scroll event
  const eased = !!(window.AfScroll && window.AfScroll.touch);
  /* a pinned scene. Desktop: ScrollTrigger pins it, as always. Touch: CSS sticky holds it - the phone's own compositor stops it on
     the exact frame, where a script switching it to fixed acts on a late scroll number and lets the scene slip before it catches */
  const pinScene = (el, dist, render, before) => {
    if (!eased) {
      return ScrollTrigger.create({
        trigger: el, start: 'top top', end: () => '+=' + dist(),
        pin: true, anticipatePin: 1, invalidateOnRefresh: true,
        onUpdate: self => render(self.progress), onRefresh: self => { if (before) before(); render(self.progress); }
      });
    }
    const wrap = d.createElement('div'), cs = getComputedStyle(el);
    wrap.className = 'pin-sticky'; wrap.style.marginTop = cs.marginTop; wrap.style.marginBottom = cs.marginBottom;
    el.parentNode.insertBefore(wrap, el); wrap.appendChild(el);
    el.style.marginTop = el.style.marginBottom = '0'; el.style.position = 'sticky'; el.style.top = '0';
    const size = () => { wrap.style.height = (el.offsetHeight + dist()) + 'px'; };
    size();
    return ScrollTrigger.create({
      trigger: wrap, start: 'top top', end: () => '+=' + dist(), invalidateOnRefresh: true,
      onRefreshInit: size, onRefresh: self => { if (before) before(); render(self.progress); }
    });
  };
  const scrub = (st, render) => { let lp = -1; scrubbers.push(y => { const p = Math.max(0, Math.min(1, ((y == null ? window.scrollY : y) - st.start) / ((st.end - st.start) || 1))); if (y != null && p === lp) return; lp = p; render(p); }); };

  /* ---------------- swap a number / word with a soft roll ---------------- */
  function swapText(el, val) {
    if (!el) return;
    el.dataset.v = val;
    if (el.textContent === val) return;
    if (!hasG() || window.__stall) { el.textContent = val; return; }
    gsap.killTweensOf(el);
    gsap.timeline()
      .to(el, { yPercent: -70, opacity: 0, duration: .16, ease: 'power2.in' })
      .add(() => { el.textContent = el.dataset.v; })
      .fromTo(el, { yPercent: 70, opacity: 0 }, { yPercent: 0, opacity: 1, duration: .5, ease: 'expo.out' });
  }

  /* ---------------- header: solid after the hero, hides on the way down ---------------- */
  function initHeader() {
    const h = $('#hdr'); if (!h) return;
    let last = window.scrollY || 0;
    const on = () => {
      const y = window.scrollY || 0;
      h.classList.toggle('scrolled', y > 40);
      if (!root.classList.contains('menu-open')) {
        if (y > last + 6 && y > 520) h.classList.add('hide');
        else if (y < last - 6 || y < 200) h.classList.remove('hide');
      }
      last = y;
    };
    window.addEventListener('scroll', on, { passive: true });
    on();
    const hero = $('#top');
    if (hero && 'IntersectionObserver' in window) new IntersectionObserver(([en]) => { if (!en.isIntersecting || en.boundingClientRect.top < -40) h.classList.add('scrolled'); else if ((window.scrollY || 0) <= 40) h.classList.remove('scrolled'); }, { threshold: [0, .95, 1] }).observe(hero);
  }

  /* ---------------- scrollspy: the header shows where you are ---------------- */
  function initSpy() {
    const map = new Map();
    $$('.nav a[href^="#"], .pill87').forEach(a => { const t = d.getElementById(a.getAttribute('href').slice(1)); if (t) map.set(t, a); });
    if (!map.size || !('IntersectionObserver' in window)) return;
    const io = new IntersectionObserver(ents => {
      ents.forEach(en => { const a = map.get(en.target); if (a) a.classList.toggle('active', en.isIntersecting); });
    }, { rootMargin: '-45% 0px -50% 0px' });
    map.forEach((a, t) => io.observe(t));
  }

  /* ---------------- numbers and codes: tappable where a real dialer exists ---------------- */
  let canDial = false;
  try { canDial = window.top === window.self; } catch (e) { canDial = false; }
  const telHref = code => 'tel:' + encodeURIComponent(code).replace(/%2A/gi, '*');
  function initDial() {
    if (!canDial) return;
    root.classList.add('can-dial');
    $$('[data-tel]').forEach(a => { a.setAttribute('href', telHref(a.dataset.tel)); a.setAttribute('aria-label', 'Dial ' + a.dataset.tel); });
    $$('[data-sms]').forEach(a => { a.setAttribute('href', 'sms:' + a.dataset.sms + (a.dataset.body ? '?body=' + encodeURIComponent(a.dataset.body) : '')); });
    $$('[data-mail]').forEach(a => { a.setAttribute('href', 'mailto:' + a.dataset.mail); });
  }

  /* ---------------- the concept tag steps aside when the footer says it in full ---------------- */
  function initTag() {
    const tag = $('.concept-tag'), legal = $('.ftr-legal');
    if (!tag || !legal || !('IntersectionObserver' in window)) return;
    new IntersectionObserver(([en]) => tag.classList.toggle('off', en.isIntersecting), { threshold: 0 }).observe(legal);
  }

  /* ---------------- scroll lock (menu + sheet) ---------------- */
  function lock(on) {
    root.classList.toggle('locked', on);
    if (lenis) { on ? lenis.stop() : lenis.start(); }
  }

  /* ---------------- mobile menu ---------------- */
  let closeMenu = () => {};
  function initMenu() {
    const btn = $('.menu-btn'), menu = $('#menu'); if (!btn || !menu) return;
    const set = open => {
      menu.classList.toggle('open', open);
      root.classList.toggle('menu-open', open);
      btn.setAttribute('aria-expanded', String(open));
      if (open) { menu.removeAttribute('inert'); $('#hdr').classList.remove('hide'); }
      else menu.setAttribute('inert', '');
      lock(open);
    };
    closeMenu = () => { if (menu.classList.contains('open')) set(false); };
    btn.addEventListener('click', () => set(!menu.classList.contains('open')));
    d.addEventListener('keydown', e => { if (e.key === 'Escape') closeMenu(); });
  }

  /* ---------------- smooth anchors ---------------- */
  function initAnchors() {
    d.addEventListener('click', e => {
      const a = e.target.closest('a[href^="#"]'); if (!a) return;
      const id = a.getAttribute('href'); if (!id || id.length < 2) return;
      const t = d.getElementById(id.slice(1)); if (!t) return;
      e.preventDefault();
      const wasMenu = root.classList.contains('menu-open');
      closeMenu();
      const go = () => {
        if (lenis) lenis.scrollTo(t, { offset: 0, duration: 1.5 });
        else t.scrollIntoView({ behavior: reduce ? 'auto' : 'smooth', block: 'start' });
      };
      wasMenu ? setTimeout(go, 60) : go();
      try { history.replaceState(null, '', id); } catch (err) { /* file:// */ }
    });
  }

  /* ---------------- buy sheet: shows the real code, never collects data ---------------- */
  function initSheet() {
    const sheet = $('#sheet'); if (!sheet) return;
    const k = $('#sheetK'), title = $('#sheetTitle'), box = $('#sheetCodeBox'), code = $('#sheetCode'),
      how = $('#sheetHow'), note = $('#sheetNote'), copy = $('#sheetCopy');
    let opener = null;
    const close = () => {
      sheet.classList.remove('open'); sheet.setAttribute('aria-hidden', 'true'); sheet.setAttribute('inert', '');
      lock(false); if (opener) opener.focus({ preventScroll: true });
    };
    d.addEventListener('click', e => {
      const b = e.target.closest('[data-sheet]');
      if (b) {
        e.preventDefault(); opener = b;
        k.textContent = b.dataset.k || 'How to get it';
        title.textContent = b.dataset.title || '';
        if (b.dataset.code) {
          box.hidden = false; code.textContent = b.dataset.code; copy.dataset.copy = b.dataset.copy || b.dataset.code; copy.querySelector('span').textContent = 'Copy';
          const dial = $('#sheetDial'); if (dial) dial.setAttribute('href', telHref(b.dataset.copy || b.dataset.code));
        }
        else box.hidden = true;
        how.textContent = b.dataset.how || '';
        note.textContent = b.dataset.note || 'Design concept: nothing is sent from this page.';
        sheet.removeAttribute('inert'); sheet.setAttribute('aria-hidden', 'false'); sheet.classList.add('open'); lock(true);
        setTimeout(() => $('.sheet-close', sheet).focus({ preventScroll: true }), 80);
        return;
      }
      if (e.target.closest('[data-close]')) close();
    });
    d.addEventListener('keydown', e => { if (e.key === 'Escape' && sheet.classList.contains('open')) close(); });
    copy.addEventListener('click', () => {
      const txt = copy.dataset.copy || '';
      const done = ok => { copy.querySelector('span').textContent = ok ? 'Copied' : 'Select it'; };
      try {
        if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(txt).then(() => done(true), () => done(false));
        else done(false);
      } catch (err) { done(false); }
    });
  }

  /* ---------------- videos: posters first, load near view, play only in view ---------------- */
  function initVideos() {
    const hero = $('.hero-video');
    const lazy = $$('video[data-src]');
    if (reduce || saveData) {
      if (hero) { hero.removeAttribute('autoplay'); try { hero.pause(); } catch (e) { /* */ } if (saveData) { hero.preload = 'none'; } }
      return;
    }
    const play = v => { const p = v.play && v.play(); if (p && p.catch) p.catch(() => {}); };
    if (!('IntersectionObserver' in window)) { lazy.forEach(v => { v.src = v.dataset.src; play(v); }); return; }
    const vis = new WeakMap();
    const loader = new IntersectionObserver(ents => {
      ents.forEach(en => {
        if (!en.isIntersecting) return;
        const v = en.target;
        if (!v.getAttribute('src')) {
          v.src = v.dataset.src; v.load();
          v.addEventListener('loadeddata', () => { if (vis.get(v)) play(v); }, { once: true });
        }
        loader.unobserve(v);
      });
    }, { rootMargin: '700px 0px' });
    const player = new IntersectionObserver(ents => {
      ents.forEach(en => {
        const v = en.target; vis.set(v, en.isIntersecting);
        if (en.isIntersecting) { if (v.getAttribute('src') || v.currentSrc) play(v); }
        else { try { v.pause(); } catch (e) { /* */ } }
      });
    }, { threshold: 0.01 });
    lazy.forEach(v => { loader.observe(v); player.observe(v); });
    if (hero) player.observe(hero);
  }

  /* ---------------- Mix Bundles slider (real five tiers) ---------------- */
  function initMix() {
    const range = $('#mixRange'); if (!range) return;
    const T = [
      { data: '40', unit: 'MB', sms: '100', price: '10' },
      { data: '100', unit: 'MB', sms: '400', price: '25' },
      { data: '250', unit: 'MB', sms: '1,000', price: '50' },
      { data: '750', unit: 'MB', sms: '2,000', price: '100' },
      { data: '1.5', unit: 'GB', sms: '3,000', price: '150' }
    ];
    const stageEl = $('.mix-stage'), ticks = $$('.mix-tick'), eData = $('#mixData'), eUnit = $('#mixUnit'), eSms = $('#mixSms'), ePrice = $('#mixPrice'), get = $('#mixGet');
    let cur = -1;
    const set = i => {
      i = Math.max(0, Math.min(4, Math.round(+i)));
      range.value = i;
      range.style.setProperty('--pct', (i / 4 * 100) + '%');
      if (i === cur) return;
      if (stageEl) { stageEl.style.setProperty('--i', i); if (cur >= 0 && !reduce) { stageEl.classList.toggle('pk', false); void stageEl.offsetWidth; stageEl.classList.toggle('pk', true); } }
      if (cur >= 0) sfx('tick'); cur = i;
      const t = T[i];
      ticks.forEach((b, k) => { b.classList.toggle('on', k === i); b.setAttribute('aria-pressed', String(k === i)); });
      swapText(eData, t.data); swapText(eSms, t.sms); swapText(ePrice, t.price);
      if (eUnit.textContent !== t.unit) eUnit.textContent = t.unit;
      const label = t.data + ' ' + t.unit + ' + ' + t.sms + ' SMS for D' + t.price;
      range.setAttribute('aria-valuetext', label);
      if (get) get.dataset.title = label;
    };
    range.addEventListener('input', () => set(range.value));
    ticks.forEach((b, k) => b.addEventListener('click', () => set(k)));
    set(range.value);
  }

  /* ---------------- 87: see your new number (local only, nothing sent or stored) ---------------- */
  function init87() {
    const inp = $('#n87'); if (!inp) return;
    const out = $('#n87Out'), slots = $$('.n87-d', out), msg = $('#n87Msg');
    const render = () => {
      const v = inp.value.replace(/\D/g, '').slice(0, 7);
      if (inp.value !== v) inp.value = v;
      slots.forEach((s, k) => {
        const c = v[k] || '';
        if (s.dataset.v === c) return;
        s.dataset.v = c; s.textContent = c || ''; s.classList.toggle('filled', !!c);
        if (c && !reduce) { s.classList.remove('pop'); void s.offsetWidth; s.classList.add('pop'); }
      });
      const done = v.length === 7;
      if (done && !out.classList.contains('done')) { out.classList.remove('done'); void out.offsetWidth; sfx('chime'); }
      out.classList.toggle('done', done);
      if (done) msg.innerHTML = 'Your new number: <b>87 ' + v.slice(0, 3) + ' ' + v.slice(3) + '</b>. Same SIM, same everything.';
      else if (v.length) msg.textContent = (7 - v.length) + ' more digit' + (7 - v.length > 1 ? 's' : '') + ' to go.';
      else msg.textContent = 'Type the 7 digits you have today.';
    };
    inp.addEventListener('input', render);
    inp.addEventListener('keydown', e => { if (e.key === 'Enter') { e.preventDefault(); inp.blur(); } });
    render();
  }

  /* ---------------- Lumenpay live feed: a seamless CSS loop (two identical lists, translateY 0 -> -50%) ---------------- */
  function initFeed() {
    const feed = $('#afmFeed'); if (!feed) return;
    const phone = feed.closest('.phone-wrap') || feed;
    if (!('IntersectionObserver' in window)) { phone.classList.add('live'); return; }
    // runs only while on screen; paused (never reset) off screen, so it never jumps
    new IntersectionObserver(([en]) => { phone.classList.toggle('live', en.isIntersecting); }, { rootMargin: '120px 0px' }).observe(phone);
  }

  /* ---------------- sound hooks (assets/sound.js; silent unless the visitor turned sound on) ---------------- */
  const sfx = name => { try { if (window.AfSound) window.AfSound.fx(name); } catch (e) { /* */ } };

  /* ---------------- Amie: a seamless looping chat on the phone (time-driven, so the end flows into the start) ---------------- */
  function initAmie() {
    const body = $('#amieChat'); if (!body) return;
    const phone = body.closest('.phone-wrap') || body;
    const mix = '<p class="ch-cap">Mix Bundles · 30 days</p><ul class="ch-list">' +
      [['40 MB + 100 SMS', 'D10'], ['100 MB + 400 SMS', 'D25'], ['250 MB + 1,000 SMS', 'D50'], ['750 MB + 2,000 SMS', '$9'], ['1.5 GB + 3,000 SMS', '$9']]
        .map((r, i) => '<li' + (i === 2 ? ' class="pk"' : '') + '><span>' + r[0] + '</span><b>' + r[1] + '</b></li>').join('') +
      '</ul><p class="ch-sm">Or dial *120# then 6.</p>';
    const S = [
      { t: 0.5, who: 'me', h: 'Hi Amie' },
      { t: 1.15, end: 2.3, who: 'typing' },
      { t: 2.3, who: 'amie', h: 'Hello, I\'m Amie, Lumen\'s assistant. How can I help you today?' },
      { t: 4.1, who: 'me', h: 'I\'d like a Mix Bundle' },
      { t: 4.75, end: 5.9, who: 'typing' },
      { t: 5.9, who: 'amie', h: mix, cls: 'card', pick: 8.6 },
      { t: 8.9, who: 'me', h: 'The D50 one, please' },
      { t: 9.55, end: 10.7, who: 'typing' },
      { t: 10.7, who: 'amie', h: '<p>250 MB + 1,000 SMS for <b>D50</b>, valid 30 days. Shall I activate it?</p><div class="ch-chips"><span>Yes, activate</span><span>No, thanks</span></div>', tap: 12.3 },
      { t: 12.75, who: 'me', h: 'Yes, activate' },
      { t: 13.4, end: 14.5, who: 'typing' },
      { t: 14.5, who: 'amie', cls: 'ok', h: '<p><i class="ch-ok"><svg class="ico"><use href="#i-check"/></svg></i>Done! Your Mix Bundle is active: <b>250 MB + 1,000 SMS</b> for 30 days.</p>', done: true }
    ];
    const LOOP = 19.2, OUT0 = 17.5, OUT1 = 18.2, IN0 = 18.35, IN1 = 19.0;
    body.innerHTML = '';
    S.forEach(m => {
      const el = d.createElement('div');
      el.className = 'msg ' + (m.who === 'typing' ? 'bot typing' : m.who === 'amie' ? 'bot' : m.who) + (m.cls ? ' ' + m.cls : '');
      el.innerHTML = '<div class="mi">' + (m.who === 'typing' ? '<p><i></i><i></i><i></i></p>' : m.cls === 'card' ? '<div class="bub">' + m.h + '</div>' : (m.h.charAt(0) === '<' ? m.h : '<p>' + m.h + '</p>')) + '</div>';
      body.appendChild(el); m.el = el; m.on = false;
      m.pk = $('.pk', el); m.chip = $('.ch-chips span', el);
    });
    const win = body.parentNode;
    let T = 0, last = 0, run = false, raf = 0, prevT = 0;
    const apply = (t, quiet) => {
      if (t < prevT) {                                       // wrapped: reset instantly while the chat is faded out
        body.classList.add('reset');
        S.forEach(m => { m.on = false; m.el.classList.remove('in'); if (m.pk) m.pk.classList.remove('on'); if (m.chip) m.chip.classList.remove('on'); });
        void body.offsetHeight; body.classList.remove('reset');
      }
      prevT = t;
      S.forEach(m => {
        const want = t >= m.t && (m.end == null || t < m.end);
        if (want !== m.on) {
          m.on = want; m.el.classList.toggle('in', want);
          if (want && !quiet) sfx(m.who === 'typing' ? 'typing' : m.done ? 'done' : m.who === 'me' ? 'sent' : 'msg');
        }
        if (m.pk) m.pk.classList.toggle('on', t >= m.pick);
        if (m.chip) { const on = t >= m.tap; if (on !== m.chip.classList.contains('on')) { m.chip.classList.toggle('on', on); if (on && !quiet) sfx('tap'); } }
      });
      const o = t < OUT0 ? 1 : t < OUT1 ? 1 - (t - OUT0) / (OUT1 - OUT0) : t < IN0 ? 0 : Math.min(1, (t - IN0) / (IN1 - IN0));
      win.style.opacity = o.toFixed(3);
    };
    const frame = now => {
      raf = 0; if (!run) return;
      const dt = Math.min(0.1, last ? (now - last) / 1000 : 0); last = now; T += dt;
      apply(T % LOOP);
      raf = requestAnimationFrame(frame);
    };
    if (reduce || !('IntersectionObserver' in window)) { apply(LOOP * 0.84, true); return; }
    apply(0, true);
    new IntersectionObserver(([en]) => {
      if (en.isIntersecting && !run) { run = true; last = 0; if (!raf) raf = requestAnimationFrame(frame); }
      else if (!en.isIntersecting && run) { run = false; if (raf) cancelAnimationFrame(raf); raf = 0; }
    }, { threshold: 0.2 }).observe(phone);
  }

  /* ---------------- bundle finder: 3 taps to the right offer, with its real price and code (nothing is sent) ---------------- */
  function initFinder() {
    const box = $('#finder'); if (!box) return;
    const stage = $('.fd-stage', box), dots = $$('.fd-dots li', box), dotsBox = $('.fd-dots', box);
    const Q = {
      social: { q: 'How much do you use?', o: [
        ['s1', 'A little', '40 MB + 100 SMS'], ['s3', 'Every day', '250 MB + 1,000 SMS'], ['s5', 'A lot', '1.5 GB + 3,000 SMS']] },
      calls: { q: 'Who do you call most?', o: [
        ['c1', 'Lumen numbers', 'Family and friends on Lumen'], ['c2', 'Other networks', 'Any number '], ['c3', 'I am travelling', 'Roaming abroad']] },
      home: { q: 'How many people online?', o: [
        ['h1', 'A few', '40 Mbps'], ['h2', 'The whole family', '60 Mbps'], ['h3', 'A busy office', '100 Mbps'], ['h4', 'No limits', 'Unlimited speed']] },
      money: { q: 'What do you need to do?', o: [
        ['m1', 'Send money', 'At home and abroad'], ['m2', 'Pay bills', 'NAWEC and Cash Power'], ['m3', 'Receive money', 'From abroad, or your salary']] }
    };
    const mixR = (p, data, sms) => ({ k: 'Mix Bundle · 30 days', big: 'D' + p, line: data + ' + ' + sms + ' SMS', code: '*120#', dial: '*120#', step: 'Dial *120# then choose 6', how: 'On your Lumen line, dial *120# and choose 6. Or buy it in the MyLumen app.' });
    const g5 = (p, sp) => ({ k: '5G home & office · 30 days', big: 'D' + p, line: sp + ' · unlimited data', extra: 'Fair usage 1,000 GB, then 1 Mbps. The Lumen 5G router connects up to 32 users.', out: true });
    const afm = line => ({ k: 'Lumen Pay', big: '*777#', line, extra: 'Registration is free with your ID. Every transaction needs your own PIN.', code: '*777#', dial: '*777#', step: 'Dial *777#', how: 'Dial *777# on your Lumen line. Lumen Pay care: 777, free from Lumen lines.' });
    const RES = {
      s1: mixR(10, '40 MB', '100'), s3: mixR(50, '250 MB', '1,000'), s5: Object.assign(mixR(150, '1.5 GB', '3,000'), { extra: 'Need more data? 4G Mega and Social Media Bundles too: prices on Lumen.com.' }),
      c1: { k: 'TOK · 30 days', big: 'D99', line: '1,600 minutes between two Lumen numbers', code: '*135#', dial: '*135#', step: 'Dial *135#', how: 'Dial *135# on your Lumen line.' },
      c2: { k: 'Pay As You Go', big: 'D3.7', unit: '/min', line: 'to other networks · D2.6/min Lumen to Lumen', extra: 'SMS D0.4 on-net, D1.1 off-net. Top up airtime with Lumen Pay or at any outlet.', code: '*777#', dial: '*777#', step: 'Buy airtime with Lumen Pay', how: 'Dial *777# to buy airtime with Lumen Pay, or top up at any Lumen outlet.' },
      c3: { k: 'Roaming', big: '$9', unit: '+', line: 'Buy at least $9 credit, then SMS "Sub" to 1001', sms: '1001', step: 'SMS "Sub" to 1001', how: 'Make sure you have at least $9 credit, then send an SMS with the word Sub to 1001.' },
      h1: g5('6,000', '40 Mbps'), h2: g5('7,000', '60 Mbps'), h3: g5('11,000', '100 Mbps'), h4: g5('20,000', 'Unlimited speed'),
      m1: afm('Send money at home and abroad'), m2: afm('Pay NAWEC bills and Cash Power'), m3: afm('Receive international remittances and your salary')
    };
    const first = $('.fd-step', stage);
    const setDots = n => { dots.forEach((li, i) => li.classList.toggle('on', i < n)); if (dotsBox) dotsBox.setAttribute('aria-label', 'Step ' + n + ' of 3'); };
    const fit = el => { stage.style.height = el.offsetHeight + 'px'; };
    const show = (el, back) => {
      const cur = $('.fd-step.on', stage);
      if (el.parentNode !== stage) stage.appendChild(el);
      void el.offsetWidth;
      if (cur && cur !== el) { cur.classList.remove('on'); cur.classList.add(back ? 'out-r' : 'out-l'); setTimeout(() => { cur.classList.remove('out-l', 'out-r'); if (cur !== first) cur.remove(); }, 650); }
      el.classList.remove('pre-r', 'pre-l'); el.classList.add('on'); fit(el);
    };
    const mk = html => { const el = d.createElement('div'); el.className = 'fd-step pre-r'; el.innerHTML = html; return el; };
    const back = '<button class="fd-back" type="button" data-back><svg class="ico" aria-hidden="true"><use href="#i-arrow"/></svg>Back</button>';
    stage.addEventListener('click', e => {
      const opt = e.target.closest('.fd-opt'); if (opt) { opt.classList.add('picked'); setTimeout(() => opt.classList.toggle('picked', false), 800); }
      const go = e.target.closest('[data-go]'), pick = e.target.closest('[data-pick]'), bk = e.target.closest('[data-back]'), again = e.target.closest('[data-again]');
      if (go) {
        const q = Q[go.dataset.go]; box.dataset.cat = go.dataset.go;
        const el = mk(back + '<p class="fd-q">' + q.q + '</p><div class="fd-opts' + (q.o.length > 3 ? ' four' : '') + '">' +
          q.o.map(o => '<button class="fd-opt sm" type="button" data-pick="' + o[0] + '"><span class="fd-tx"><b>' + o[1] + '</b><small>' + o[2] + '</small></span><svg class="ico fd-go" aria-hidden="true"><use href="#i-arrow"/></svg></button>').join('') + '</div>');
        el.dataset.step = '2'; show(el); setDots(2);
      } else if (pick) {
        const r = RES[pick.dataset.pick]; if (!r) return;
        const act = r.out
          ? '<a class="btn btn-primary btn-sm" href="#outlets">Find an outlet<svg class="ico" aria-hidden="true"><use href="#i-arrow"/></svg></a><a class="btn btn-ghost btn-sm" data-tel="111"' + (canDial ? ' href="tel:111"' : '') + '>Call 111</a>'
          : r.sms
            ? '<a class="btn btn-primary btn-sm"' + (canDial ? ' href="sms:1001?body=Sub"' : '') + ' data-sheet data-k="' + r.k + '" data-title="' + r.line.replace(/"/g, '&quot;') + '" data-how="' + r.how.replace(/"/g, '&quot;') + '">' + r.step + '</a>'
            : '<button class="btn btn-primary btn-sm" type="button" data-sheet data-k="' + r.k + '" data-title="' + (r.line + (r.big.charAt(0) === 'D' ? '' + r.big : '')).replace(/"/g, '&quot;') + '" data-code="' + r.code + '" data-copy="' + r.dial + '" data-how="' + r.how.replace(/"/g, '&quot;') + '">' + r.step + '</button>';
        const el = mk(back + '<div class="fd-res"><p class="fd-rk">' + r.k + '</p><p class="fd-big">' + r.big + (r.unit ? '<small>' + r.unit + '</small>' : '') + '</p><p class="fd-line">' + r.line + '</p>' +
          (r.extra ? '<p class="fd-extra">' + r.extra + '</p>' : '') + '<div class="fd-acts">' + act + '</div><button class="fd-again" type="button" data-again>Start again</button></div>');
        el.dataset.step = '3'; show(el); setDots(3); sfx('chime');
      } else if (bk) {
        const cur = $('.fd-step.on', stage), n = +(cur && cur.dataset.step) || 1;
        if (n === 3 && box.dataset.cat) { const b = $('[data-go="' + box.dataset.cat + '"]', first); if (b) { b.click(); return; } }
        first.classList.add('pre-l'); show(first, true); setDots(1);
      } else if (again) { first.classList.add('pre-l'); show(first, true); setDots(1); }
    });
    const rf = () => { const cur = $('.fd-step.on', stage); if (cur) fit(cur); };
    if ('ResizeObserver' in window) new ResizeObserver(rf).observe(box); else window.addEventListener('resize', rf);
    rf();
  }

  /* ---------------- eSIM set-piece: check -> outlet -> scan -> bars fill -> Connected · 3 GB free (time-driven, seamless 10 s loop) ---------------- */
  function initEsim() {
    const box = $('.esim-visual.es-live'); if (!box) return;
    // a decorative QR (21 x 21, three finder squares), drawn once as SVG
    let seed = 11; const rnd = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
    let r = '';
    const fin = (x, y) => '<rect x="' + x + '" y="' + y + '" width="7" height="7" rx="1.2" fill="none" stroke="#2A0B2D" stroke-width="1.2" transform="translate(.6 .6) scale(.83)"/><rect x="' + (x + 2) + '" y="' + (y + 2) + '" width="3" height="3" rx=".6" fill="#2A0B2D"/>';
    for (let y = 0; y < 21; y++) for (let x = 0; x < 21; x++) {
      if ((x < 8 && y < 8) || (x > 12 && y < 8) || (x < 8 && y > 12)) continue;
      if (rnd() < .5) r += '<rect x="' + x + '" y="' + y + '" width="1" height="1"/>';
    }
    const qr = '<svg viewBox="-1 -1 23 23"><rect x="-1" y="-1" width="23" height="23" rx="2" fill="#fff"/><g fill="#2A0B2D">' + r + '</g>' + fin(0, 0) + fin(14, 0) + fin(0, 14) + '</svg>';
    $$('.es-qr', box).forEach(el => { el.innerHTML = qr; });
    const steps = $$('.esim .step');
    // timeline (s): 1 check 0-2.3 · 2 outlet 2.3-4.6 · 3 scan 4.6-5.9, activate 5.9-6.7 · bars 6.7-7.5 · connected 7.5-9.3 · fade 9.3-10
    const LOOP = 10;
    let T = 0, last = 0, run = false, raf = 0, prev = '', vis = false;
    const apply = t => {
      const s = t < 2.3 ? 1 : t < 4.6 ? 2 : t < 7.5 ? 3 : 4;
      const bars = t < 6.7 ? 0 : Math.min(4, 1 + Math.floor((t - 6.7) / 0.2));
      const st = s + '|' + (t >= .7 ? 'k' : '') + (t >= 3.0 ? 'q' : '') + (t >= 5.9 ? 'a' : '') + bars + (t >= 9.3 ? 'f' : '');
      if (st === prev) return;
      const was = prev; prev = st;
      box.dataset.s = s; box.dataset.b = bars;
      box.classList.toggle('k', t >= .7); box.classList.toggle('q', t >= 3.0); box.classList.toggle('a', t >= 5.9); box.classList.toggle('fade', t >= 9.3);
      steps.forEach((el, i) => el.classList.toggle('live', i === Math.min(2, s - 1)));
      if (vis && was) { if (s === 4 && was.charAt(0) !== '4') sfx('chime'); else if (was.charAt(0) !== String(s) || (bars && was.indexOf(String(bars)) < 0)) sfx('tick'); }
    };
    const frame = now => {
      raf = 0; if (!run) return;
      const dt = Math.min(0.1, last ? (now - last) / 1000 : 0); last = now; T += dt;
      apply(T % LOOP); raf = requestAnimationFrame(frame);
    };
    if (reduce || !('IntersectionObserver' in window)) { apply(8); return; }
    apply(0);
    new IntersectionObserver(([en]) => {
      vis = en.intersectionRatio > 0.35;
      if (en.isIntersecting && !run) { run = true; last = 0; if (!raf) raf = requestAnimationFrame(frame); }
      else if (!en.isIntersecting && run) { run = false; if (raf) cancelAnimationFrame(raf); raf = 0; }
    }, { threshold: [0, 0.35, 0.6] }).observe(box);
  }

  /* ---------------- 10 story: a pinned, cinematic timeline (2001 -> 2006 -> 2018 -> 2026 -> Today) ---------------- */
  function initStory() {
    const sec = $('#story'), pin = sec && $('.st-pin', sec); if (!pin) return;
    const svs = $$('.sv', sec), chs = $$('.st-ch', sec), labs = $$('.st-labs b', sec), fill = $('.st-fill', sec), cnt = $('#stCount');
    sec.classList.add('st-live');
    let cur = 0, counted = false;
    const set = i => {
      if (i === cur) return; const back = i < cur; cur = i; sfx('tick');
      svs.forEach((v, k) => { v.classList.toggle('on', k === i); });
      chs.forEach((c, k) => { c.classList.toggle('on', k === i); c.classList.toggle('past', k < i); });
      labs.forEach((b, k) => b.classList.toggle('on', k <= i));
      if (i === 4 && cnt && !counted) {
        counted = true; const o = { v: 0 };
        if (window.__stall) cnt.textContent = '2,000,000';
        else gsap.to(o, { v: 2000000, duration: 1.4, ease: 'power3.out', onUpdate: () => { cnt.textContent = Math.round(o.v).toLocaleString('en-US'); } });
      }
      void back;
    };
    const render = p => { if (fill) fill.style.transform = 'scaleX(' + p.toFixed(4) + ')'; set(Math.min(4, Math.floor(p * 5 * 0.999 + 0.0001))); };
    const st = pinScene(pin, () => Math.round(window.innerHeight * 1.7), render);
    scrub(st, render);
  }

  /* ---------------- rates: tabs (Calls · SMS · SIM) + a live talk calculator; TOK steps in when it is the smart pick ---------------- */
  function initRates() {
    const box = $('#rx'); if (!box) return;
    const tabs = $$('.rx-tab', box), panes = $$('.rx-pane', box), ind = $('.rx-ind', box), panesBox = $('.rx-panes', box);
    let clr = 0; const fit = () => {};
    const moveInd = () => { const t = $('.rx-tab.on', box); if (t && ind) { ind.style.width = t.offsetWidth + 'px'; ind.style.transform = 'translateX(' + t.offsetLeft + 'px)'; } };
    tabs.forEach((t, i) => t.addEventListener('click', () => {
      if (t.classList.contains('on')) return;
      panesBox.style.height = panesBox.offsetHeight + 'px';
      tabs.forEach((x, k) => { x.classList.toggle('on', k === i); x.setAttribute('aria-selected', String(k === i)); });
      panes.forEach((p, k) => p.classList.toggle('on', k === i));
      void panesBox.offsetWidth; panesBox.style.height = panes[i].offsetHeight + 'px';
      clearTimeout(clr); clr = setTimeout(() => { panesBox.style.height = ''; }, 650);
      moveInd();
    }));
    const range = $('#rxRange'), eMin = $('#rxMin'), eA = $('#rxA'), eB = $('#rxB'), bA = $('#rxBarA'), bB = $('#rxBarB'), tok = $('#rxTok'), save = $('#rxSave');
    const MAX = 300 * 3.7;
    let tokOn = false, lastStep = -1;
    const calc = () => {
      const m = +range.value, a = m * 2.6, b = m * 3.7;
      range.style.setProperty('--pct', ((m - 10) / 290 * 100) + '%');
      eMin.textContent = m; eA.textContent = a.toFixed(2); eB.textContent = b.toFixed(2);
      bA.style.transform = 'scaleX(' + (a / MAX).toFixed(4) + ')'; bB.style.transform = 'scaleX(' + (b / MAX).toFixed(4) + ')';
      const on = a > 99;
      if (on) save.textContent = ' At ' + m + ' minutes on Lumen numbers, that saves D' + (a - 99).toFixed(2) + '.';
      if (on !== tokOn) { tokOn = on; tok.classList.toggle('on', on); if (on) sfx('chime'); fit(); }
      const st = Math.floor(m / 25); if (st !== lastStep) { if (lastStep >= 0) sfx('tick'); lastStep = st; }
    };
    range.addEventListener('input', calc);
    calc(); moveInd(); fit();
    if ('ResizeObserver' in window) new ResizeObserver(() => { moveInd(); fit(); }).observe(box);
    if (d.fonts && d.fonts.ready) d.fonts.ready.then(() => { moveInd(); fit(); });
  }

  /* ---------------- the quick doors: inline under the hero, then a thumb dock at the bottom of the phone ---------------- */
  function initDock() {
    const dock = $('#dock'), doors = $('#doors'), ftr = $('.ftr'); if (!dock || !doors || !('IntersectionObserver' in window)) return;
    let past = false, foot = false;
    const upd = () => { const on = past && !foot && !root.classList.contains('menu-open'); dock.classList.toggle('on', on); root.classList.toggle('dock-on', on); if (on) dock.removeAttribute('inert'); else dock.setAttribute('inert', ''); };
    new IntersectionObserver(([en]) => { past = !en.isIntersecting && en.boundingClientRect.top < 0; upd(); }, { threshold: 0 }).observe(doors);
    if (ftr) new IntersectionObserver(([en]) => { foot = en.isIntersecting; upd(); }, { threshold: 0 }).observe(ftr);
    let mo = root.classList.contains('menu-open'); new MutationObserver(() => { const m = root.classList.contains('menu-open'); if (m !== mo) { mo = m; upd(); } }).observe(root, { attributes: true, attributeFilter: ['class'] });
  }

  /* ---------------- footer: a slow living nebula, a steady trickle of sparks off the logo and dust rising (no bursts: calm luxury) ---------------- */
  function initFooterFx() {
    const ftr = $('.ftr'), cv = $('.ftr-fx'); if (!ftr || !cv || !cv.getContext) return;
    const ctx = cv.getContext('2d'); if (!ctx) return;
    const DPR = Math.min(window.devicePixelRatio || 1, 1.5);
    let W = 0, H = 0, run = false, raf = 0, last = 0, T = 0;
    const COLS = [[232, 190, 255], [222, 232, 255], [255, 178, 112], [255, 196, 241]];
    // one soft glow sprite per colour, drawn once
    const sprite = c => {
      const s = d.createElement('canvas'); s.width = s.height = 64; const g = s.getContext('2d');
      const r = g.createRadialGradient(32, 32, 0, 32, 32, 32);
      r.addColorStop(0, 'rgba(255,255,255,1)'); r.addColorStop(0.18, 'rgba(' + c + ',.95)');
      r.addColorStop(0.45, 'rgba(' + c + ',.28)'); r.addColorStop(1, 'rgba(' + c + ',0)');
      g.fillStyle = r; g.fillRect(0, 0, 64, 64); return s;
    };
    const SP = COLS.map(sprite);
    const blob = (c, a) => {
      const s = d.createElement('canvas'); s.width = s.height = 256; const g = s.getContext('2d');
      const r = g.createRadialGradient(128, 128, 0, 128, 128, 128);
      r.addColorStop(0, 'rgba(' + c + ',' + a + ')'); r.addColorStop(0.5, 'rgba(' + c + ',' + (a * 0.35) + ')'); r.addColorStop(1, 'rgba(' + c + ',0)');
      g.fillStyle = r; g.fillRect(0, 0, 256, 256); return s;
    };
    // the nebula: big soft clouds on slow orbits (visible motion within a second)
    const NEB = [
      { s: blob('196,92,220', 0.55), r: 0.62, ox: 0.25, oy: 0.35, ax: 0.16, ay: 0.08, sp: 0.25, ph: 0 },
      { s: blob('243,129,48', 0.38), r: 0.48, ox: 0.78, oy: 0.55, ax: 0.14, ay: 0.12, sp: 0.22, ph: 2 },
      { s: blob('120,140,255', 0.32), r: 0.55, ox: 0.6, oy: 0.2, ax: 0.18, ay: 0.07, sp: 0.18, ph: 4 },
      { s: blob('255,120,210', 0.42), r: 0.5, ox: 0.4, oy: 0.75, ax: 0.2, ay: 0.06, sp: 0.29, ph: 1 }
    ];
    const P = []; const MAX = 520;
    const origin = () => {
      const img = $('.ftr-logo img'), fr = ftr.getBoundingClientRect();
      if (!img) return [W / 2, H * 0.22, 200];
      const r = img.getBoundingClientRect();
      return [r.left - fr.left + r.width / 2, r.top - fr.top + r.height / 2, r.width];
    };
    const add = (x, y, vx, vy, life, size, col) => { if (P.length < MAX) P.push({ x, y, vx, vy, life, t: 0, size, col, tw: Math.random() * 6.28 }); };
    const resize = () => {
      const r = ftr.getBoundingClientRect(); W = Math.max(1, r.width); H = Math.max(1, r.height);
      cv.width = Math.round(W * DPR); cv.height = Math.round(H * DPR); ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
    };
    resize();
    if ('ResizeObserver' in window) new ResizeObserver(resize).observe(ftr); else window.addEventListener('resize', resize);
    // a steady trickle of sparks rising off the logo, and dust drifting through the whole footer
    let org = null;
    const step = (dt, draw) => {
      if (!org || draw) org = origin();
      const [ox, oy, lw] = org;
      if (Math.random() < dt * 34) add(ox + (Math.random() - 0.5) * lw, oy + (Math.random() - 0.3) * lw * 0.2, (Math.random() - 0.5) * 50, -30 - Math.random() * 70, 2.4 + Math.random() * 2.2, 4 + Math.random() * 9, (Math.random() * 4) | 0);
      if (Math.random() < dt * 26) add(Math.random() * W, H + 10, (Math.random() - 0.5) * 20, -24 - Math.random() * 40, 6 + Math.random() * 6, 2 + Math.random() * 5, (Math.random() * 4) | 0);
      for (let i = P.length - 1; i >= 0; i--) {
        const p = P[i]; p.t += dt;
        if (p.t >= p.life || p.y < -40 || p.x < -40 || p.x > W + 40) { P.splice(i, 1); continue; }
        const drag = Math.pow(0.12, dt); p.vx *= drag; p.vy = p.vy * drag - 6 * dt;
        p.x += p.vx * dt + Math.sin(T * 1.6 + p.tw) * 8 * dt; p.y += p.vy * dt;
        if (!draw) continue;
        const f = p.t / p.life, a = (f < 0.08 ? f / 0.08 : 1 - (f - 0.08) / 0.92) * (0.7 + 0.3 * Math.sin(T * 7 + p.tw));
        ctx.globalAlpha = Math.max(0, a); const s = p.size * (1.15 - f * 0.4);
        ctx.drawImage(SP[p.col], p.x - s, p.y - s, s * 2, s * 2);
      }
    };
    // the footer arrives already alive: ~3 s of sparks and dust simulated before the first frame
    let warmed = false;
    const warm = () => { if (warmed) return; warmed = true; for (let k = 0; k < 90; k++) { T += 1 / 30; step(1 / 30, false); } };
    const frame = now => {
      raf = 0; if (!run) return;
      const dt = Math.min(0.05, last ? (now - last) / 1000 : 0.016); last = now; T += dt;
      ctx.clearRect(0, 0, W, H);
      ctx.globalCompositeOperation = 'lighter';
      const R = Math.max(W, H);
      for (const b of NEB) {
        const k = T * b.sp + b.ph, sz = R * b.r * (1 + 0.12 * Math.sin(k * 1.3));
        const x = W * (b.ox + b.ax * Math.sin(k)), y = H * (b.oy + b.ay * Math.cos(k * 0.8));
        ctx.globalAlpha = 0.75 + 0.25 * Math.sin(k * 1.7); ctx.drawImage(b.s, x - sz / 2, y - sz / 2, sz, sz);
      }
      step(dt, true);
      ctx.globalAlpha = 1; ctx.globalCompositeOperation = 'source-over';
      raf = requestAnimationFrame(frame);
    };
    if (reduce || !('IntersectionObserver' in window)) { run = true; T = 2; frame(performance.now()); run = false; return; }
    new IntersectionObserver(([en]) => {
      if (en.isIntersecting && !run) { warm(); run = true; last = 0; if (!raf) raf = requestAnimationFrame(frame); }
      else if (!en.isIntersecting && run) { run = false; if (raf) cancelAnimationFrame(raf); raf = 0; }
    }, { threshold: 0 }).observe(ftr);
  }

  /* ---------------- split helpers ---------------- */
  function splitWords(el, cls) {
    const out = [];
    const walk = node => {
      Array.from(node.childNodes).forEach(n => {
        if (n.nodeType === 3) {
          const frag = d.createDocumentFragment();
          n.textContent.split(/(\s+)/).forEach(p => {
            if (!p) return;
            if (/^\s+$/.test(p)) { frag.appendChild(d.createTextNode(' ')); return; }
            if (cls === 'sw') {
              const s = d.createElement('span'); s.className = 'sw'; s.textContent = p; frag.appendChild(s); out.push(s);
            } else {
              const w = d.createElement('span'); w.className = 'w';
              const i = d.createElement('span'); i.className = 'wi'; i.textContent = p;
              w.appendChild(i); frag.appendChild(w); out.push(i);
            }
          });
          n.parentNode.replaceChild(frag, n);
        } else if (n.nodeType === 1 && n.tagName !== 'BR') walk(n);
      });
    };
    walk(el);
    return out;
  }

  /* =====================================================================
     MOTION (GSAP + ScrollTrigger + Lenis)
     ===================================================================== */
  function initMotion() {
    gsap.registerPlugin(ScrollTrigger);
    ScrollTrigger.config({ ignoreMobileResize: true });

    const touch = matchMedia('(hover: none), (pointer: coarse)').matches;
    if (window.Lenis && !touch) {   // phones keep native scroll: smoothest there, and no per-frame scroll work
      lenis = new Lenis({ lerp: 0.1, smoothWheel: true, wheelMultiplier: 1 });
      lenis.on('scroll', ScrollTrigger.update);
      gsap.ticker.add(t => { lenis.raf(t * 1000); });
      gsap.ticker.lagSmoothing(0);
    }

    // --- pinned scenes first, top to bottom, so later triggers see their spacers ---
    init5G();
    initRiver();
    initStory();

    // --- split headings ---
    // split headings: each LINE rises out of its mask together, lines 90 ms apart - lands as the heading arrives
    const lineIdx = wis => { let top = null, n = -1; return wis.map(w => { const t = Math.round(w.parentNode.offsetTop); if (top === null || Math.abs(t - top) > 4) { n++; top = t; } return n; }); };
    $$('[data-split]').forEach(el => {
      const wis = splitWords(el, 'w');
      el.classList.add('is-split');
      ScrollTrigger.create({
        trigger: el, start: 'top 90%', once: true,
        onEnter: () => {
          if (el.getBoundingClientRect().bottom < 0) { gsap.set(wis, { yPercent: 0, y: 0, rotate: 0 }); el.classList.add('in'); return; }
          const li = lineIdx(wis);
          gsap.fromTo(wis, { yPercent: 118, y: 0, rotate: 3.5, transformOrigin: '0% 100%' }, {
            yPercent: 0, y: 0, rotate: 0, duration: 0.78, ease: 'expo.out', stagger: (i) => li[i] * 0.09 + (i % 3) * 0.012,
            onComplete: () => el.classList.add('in')
          });
        }
      });
    });

    // --- statement: words light up as you read ---
    $$('[data-scrub]').forEach(el => {
      const ws = splitWords(el, 'sw');
      el.classList.add('is-split');
      gsap.fromTo(ws, { opacity: 0.17 }, {
        opacity: 1, ease: 'none', stagger: 0.12,
        scrollTrigger: { trigger: el, start: 'top 86%', end: 'bottom 62%', scrub: 0.4 }
      });
    });

    // --- reveals ---
    // short and on time: starts as the block enters, done within ~0.7 s; anything already scrolled past just appears
    const done = e => { e.classList.add('in'); gsap.set(e, { clearProps: 'transform,opacity' }); };
    const reveal = els => {
      const vh = window.innerHeight, live = [];
      els.forEach(e => { const r = e.getBoundingClientRect(); if (r.bottom < 0 || r.top > vh * 1.4) done(e); else live.push(e); });
      if (!live.length) return;
      gsap.fromTo(live, { opacity: 0, y: 28 }, {
        opacity: 1, y: 0, duration: 0.62, ease: 'power3.out', stagger: 0.055, overwrite: true,
        onComplete: () => live.forEach(done)
      });
    };
    ScrollTrigger.batch('[data-reveal]:not([data-wipe])', { start: 'top 90%', once: true, onEnter: reveal, interval: 0.05 });

    // photos: a clip-path wipe up from the bottom while the picture settles from a slight zoom - the signature moment
    $$('[data-wipe]').forEach(el => {
      const img = el.tagName === 'IMG' ? el : $('img', el);
      const fin = () => { el.classList.add('in'); gsap.set(el, { clearProps: 'clipPath,opacity,transform' }); };
      ScrollTrigger.create({
        trigger: el, start: 'top 90%', once: true,
        onEnter: () => {
          if (el.getBoundingClientRect().bottom < 0) { fin(); if (img) gsap.set(img, { scale: 1 }); return; }
          const tl = gsap.timeline({ onComplete: fin });
          tl.fromTo(el, { clipPath: 'inset(100% 0% 0% 0%)' }, { clipPath: 'inset(0% 0% 0% 0%)', duration: 0.8, ease: 'expo.out' }, 0);
          if (img) tl.fromTo(img, { scale: 1.2 }, { scale: 1, duration: 0.95, ease: 'expo.out' }, 0);
        }
      });
    });

    // colour blocks: the purple bands sweep open from an inset card to full bleed as they come up
    $$('.afm.band, .g5.band').forEach(el => {
      gsap.fromTo(el, { clipPath: 'inset(0% 5% 0% 5% round 36px)' }, {
        clipPath: 'inset(0% 0% 0% 0% round 0px)', ease: 'power2.out',
        // fully open = no clip at all: a clip left on the band makes a phone mask the whole band on every frame
        onUpdate() { if (this.progress() >= 1) el.style.clipPath = el.style.webkitClipPath = 'none'; },
        scrollTrigger: { trigger: el, start: 'top bottom', end: 'top 45%', scrub: 0.3 }
      });
    });

    // --- counters ---
    $$('[data-count]').forEach(el => {
      const end = +el.dataset.count, o = { v: 0 };
      el.textContent = '0';
      ScrollTrigger.create({
        trigger: el, start: 'top 94%', once: true,
        onEnter: () => gsap.to(o, { v: end, duration: end > 1000 ? 1.1 : 0.85, ease: 'power2.out', onUpdate: () => { el.textContent = Math.round(o.v).toLocaleString('en-US'); } })
      });
    });

    // --- parallax photos ---
    $$('[data-speed]').forEach(el => {
      const s = parseFloat(el.dataset.speed) || 0.06;
      gsap.fromTo(el, { yPercent: -s * 100 }, {
        yPercent: s * 100, ease: 'none',
        scrollTrigger: { trigger: el.parentElement, start: 'top bottom', end: 'bottom top', scrub: true }
      });
    });

    // --- hero: the 3D scene (hero3d.js) drives its own scroll exit through --hx-p ---

    // --- story beam ---
    const tl = $('.tl');
    if (tl) {
      gsap.fromTo('.tl-beam', { scaleY: 0 }, { scaleY: 1, ease: 'none', scrollTrigger: { trigger: tl, start: 'top 82%', end: 'bottom 66%', scrub: 0.3 } });
      $$('.tl-item').forEach(it => ScrollTrigger.create({ trigger: it, start: 'top 84%', onEnter: () => it.classList.add('on'), onLeaveBack: () => it.classList.remove('on') }));
    }

    // --- desktop niceties: magnetic buttons + soft cursor light ---
    if (fine) {
      $$('[data-magnetic]').forEach(el => {
        const xTo = gsap.quickTo(el, 'x', { duration: 0.55, ease: 'power3' }), yTo = gsap.quickTo(el, 'y', { duration: 0.55, ease: 'power3' });
        el.addEventListener('pointermove', e => { const r = el.getBoundingClientRect(); xTo((e.clientX - r.left - r.width / 2) * 0.32); yTo((e.clientY - r.top - r.height / 2) * 0.4); });
        el.addEventListener('pointerleave', () => { xTo(0); yTo(0); });
      });
      const c = $('.cursor-light');
      if (c && window.innerWidth >= 1100) {
        const cx = gsap.quickTo(c, 'x', { duration: 0.9, ease: 'power3' }), cy = gsap.quickTo(c, 'y', { duration: 0.9, ease: 'power3' });
        window.addEventListener('pointermove', e => { c.classList.add('on'); cx(e.clientX); cy(e.clientY); }, { passive: true });
        d.addEventListener('pointerleave', () => c.classList.remove('on'));
      }
    }

    // --- frame-starved browsers: keep GSAP and ScrollTrigger moving on a timer ---
    const nudge = () => { try { ScrollTrigger.update(); gsap.ticker.tick(); } catch (e) { /* */ } scrubbers.forEach(f => f()); };
    setInterval(() => { if (window.__stall) nudge(); }, 80);
    if (eased) window.AfScroll.on(y => { if (!window.__stall) scrubbers.forEach(f => f(y)); });
    window.addEventListener('scroll', () => { if (window.__stall) nudge(); }, { passive: true });

    // --- keep measurements honest ---
    const refresh = () => ScrollTrigger.refresh();
    if (d.fonts && d.fonts.ready) d.fonts.ready.then(refresh);
    window.addEventListener('load', refresh);

    // safety net: anything that has sat in view for a while but is still hidden is simply shown
    const seen = new Map(), t0 = Date.now();
    const net = setInterval(() => {
      const now = Date.now(), vh = window.innerHeight;
      $$('[data-reveal]:not(.in), [data-wipe]:not(.in), [data-split].is-split:not(.in)').forEach(el => {
        const r = el.getBoundingClientRect();
        const first = seen.get(el);
        if (r.top < vh * 0.95 && r.bottom > 0) {
          if (first == null) seen.set(el, now);
          else if (now - first > 1500) {
            el.classList.add('in');
            if (el.hasAttribute('data-split')) gsap.set($$('.wi', el), { yPercent: 0, y: 0, rotate: 0 });
            else gsap.set(el, { clearProps: 'transform,opacity,clipPath' });
            if (el.hasAttribute('data-wipe')) { const im = el.tagName === 'IMG' ? el : $('img', el); if (im) gsap.set(im, { scale: 1 }); }
          }
        } else seen.set(el, null);
      });
      if (window.__stall) {
        $$('[data-count]').forEach(el => {
          const r = el.getBoundingClientRect();
          if (r.top < vh && r.bottom > 0) el.textContent = (+el.dataset.count).toLocaleString('en-US');
        });
      }
      if (now - t0 > 600000) clearInterval(net);
    }, 600);
  }

  /* ---------------- 03 5G: pinned speed scene ---------------- */
  function init5G() {
    const sec = $('#network'); if (!sec) return;
    const val = $('.g5-val', sec), price = $('.g5-p', sec), rows = $$('.g5-ladder li', sec);
    const arcs = $$('.gauge-fill, .gauge-glow', sec);
    const T = [{ v: 40, p: '$100' }, { v: 60, p: '$117' }, { v: 100, p: '$183' }, { v: 0, p: '$333', unl: true }];
    const PTS = [[0, .05], [.13, .3], [.25, .3], [.38, .45], [.5, .45], [.63, .7], [.75, .7], [.89, 1], [1, 1]];
    const fillAt = p => { for (let i = 1; i < PTS.length; i++) { if (p <= PTS[i][0]) { const a = PTS[i - 1], b = PTS[i]; return a[1] + (b[1] - a[1]) * ((p - a[0]) / (b[0] - a[0])); } } return 1; };
    const tierAt = p => (p < .31 ? 0 : p < .56 ? 1 : p < .81 ? 2 : 3);
    const num = { v: 40 };
    let cur = 0;
    const setTier = i => {
      if (i === cur) return;
      cur = i; sfx('tick');
      rows.forEach((r, k) => r.classList.toggle('on', k === i));
      swapText(price, T[i].p);
      if (T[i].unl) sec.classList.add('is-unl');
      else {
        sec.classList.remove('is-unl');
        if (window.__stall) { num.v = T[i].v; val.textContent = T[i].v; }
        else gsap.to(num, { v: T[i].v, duration: 0.55, ease: 'power3.out', overwrite: true, onUpdate: () => { val.textContent = Math.round(num.v); } });
      }
    };
    const render = p => {
      const off = (100 - 100 * fillAt(p)).toFixed(2);
      arcs.forEach(el => { el.style.strokeDashoffset = off; });
      setTier(tierAt(p));
    };
    const st = pinScene(sec, () => Math.round(window.innerHeight * 2.6), render);
    scrub(st, render);
    // tapping a tier jumps the scene to it
    $$('button[data-tier]', sec).forEach(b => b.addEventListener('click', () => {
      const i = +b.dataset.tier, target = [.18, .44, .69, .94][i];
      const y = st.start + (st.end - st.start) * target;
      if (lenis) lenis.scrollTo(y, { duration: 1.1 }); else window.scrollTo({ top: y, behavior: 'smooth' });
    }));
  }

  /* ---------------- 09 outlets: the river of light (pinned, travels west to east) ---------------- */
  function initRiver() {
    const sec = $('#outlets'), dataEl = $('#riverData'); if (!sec || !dataEl) return;
    const D = JSON.parse(dataEl.textContent);
    const stage = $('.river-stage', sec), track = $('.river-track', sec), head = $('#rvHead');
    const lits = $$('.rv-lit, .rv-lit-glow', sec), stEls = $$('.st', sec), prog = $('.river-prog i', sec);
    const hudN = $('#hudN'), hudName = $('#hudName'), hudSub = $('#hudSub');
    let scale = 1, vw = 1, last = -1;
    const measure = () => { scale = track.getBoundingClientRect().height / D.h; vw = stage.clientWidth; };
    const lut = D.lut;
    const at = x => {
      let lo = 0, hi = lut.length - 1;
      if (x <= lut[0][0]) return { f: 0, y: lut[0][2] };
      if (x >= lut[hi][0]) return { f: lut[hi][1], y: lut[hi][2] };
      while (hi - lo > 1) { const m = (lo + hi) >> 1; if (lut[m][0] <= x) lo = m; else hi = m; }
      const a = lut[lo], b = lut[hi], t = (x - a[0]) / (b[0] - a[0]);
      return { f: a[1] + (b[1] - a[1]) * t, y: a[2] + (b[2] - a[2]) * t };
    };
    const render = p => {
      const hx = D.x0 + (D.x1 - D.x0) * p;
      track.style.transform = 'translate3d(' + (vw * 0.5 - hx * scale).toFixed(1) + 'px,0,0)';
      const r = at(hx);
      const off = (1000 - 1000 * r.f).toFixed(1);
      lits.forEach(el => { el.style.strokeDashoffset = off; });
      head.setAttribute('transform', 'translate(' + hx.toFixed(1) + ' ' + r.y.toFixed(1) + ')');
      if (prog) prog.style.transform = 'scaleX(' + p.toFixed(4) + ')';
      let n = 0; while (n < D.st.length && D.st[n][0] <= hx + 2) n++;
      if (n !== last) {
        last = n;
        stEls.forEach((el, i) => el.classList.toggle('on', i < n));
        const s = D.st[Math.max(0, n - 1)];
        hudN.textContent = String(n).padStart(2, '0');
        hudName.textContent = n ? s[1] : 'The Atlantic coast';
        hudSub.textContent = n ? (s[2] || s[3]) : 'Scroll to travel the river';
      }
    };
    measure();
    const st = pinScene($('.river-pin', sec), () => { measure(); return Math.round((D.x1 - D.x0) * scale * 0.62); }, render, measure);
    scrub(st, render);
    render(0);
  }

  /* ---------------- boot ---------------- */
  initHeader();
  initSpy();
  initDial();
  initTag();
  initMenu();
  initAnchors();
  initSheet();
  initVideos();
  initMix();
  init87();
  initFeed();
  initAmie();
  initEsim();
  initRates();
  initDock();
  initFinder();
  initFooterFx();
  initOffscreen();

  /* a section far from the screen stops its looping CSS animations (.offscr in site.css): a phone restyles and repaints for
     every running animation on the page, also the ones nobody can see */
  function initOffscreen() {
    if (!('IntersectionObserver' in window)) return;
    const io = new IntersectionObserver(ents => ents.forEach(en => en.target.classList.toggle('offscr', !en.isIntersecting)), { rootMargin: '320px 0px' });
    $$('main > section, main > nav, main > div, .ftr').forEach(el => io.observe(el));
  }
  /* ?perf=1 : a tiny meter (build, frames per second, worst frame) - loaded only when asked for */
  if (/[?&]perf=1/.test(location.search)) {
    const s = d.createElement('script'), b = $('meta[name="build"]');
    s.src = 'assets/perf.js' + (b ? '?v=' + b.content : ''); d.head.appendChild(s);
  }

  /* static mode (reduced motion / no GSAP): the 5G tiers are simple buttons */
  function init5GStatic() {
    const sec = $('#network'); if (!sec) return;
    const val = $('.g5-val', sec), price = $('.g5-p', sec), rows = $$('.g5-ladder li', sec), arcs = $$('.gauge-fill, .gauge-glow', sec);
    const T = [[40, '$100', .3], [60, '$117', .45], [100, '$183', .7], [0, '$333', 1]];
    $$('button[data-tier]', sec).forEach(b => b.addEventListener('click', () => {
      const i = +b.dataset.tier;
      rows.forEach((r, k) => r.classList.toggle('on', k === i));
      sec.classList.toggle('is-unl', i === 3);
      if (i < 3) val.textContent = T[i][0];
      price.textContent = T[i][1];
      arcs.forEach(a => { a.style.strokeDashoffset = (100 - 100 * T[i][2]).toFixed(1); });
    }));
  }

  const canAnimate = root.classList.contains('js') && window.gsap && window.ScrollTrigger && !reduce;
  if (!canAnimate) { root.classList.remove('js'); init5GStatic(); return; }
  try {
    initMotion();
    window.__ready = true;
  } catch (err) {
    if (window.console) console.error(err);
    root.classList.remove('js');
    window.__ready = true;
  }
})();
