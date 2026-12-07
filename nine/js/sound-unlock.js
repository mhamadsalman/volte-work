/* sound-unlock.js - website sound that really starts on phones. Plain script, no build. Master copy: Websites\tools\sound-unlock.js
   (copy it into the site as js/sound-unlock.js; LIBRARY page: phone-sound-unlock).

   HIS LAW (2026-12-04, law 13): the site opens straight on the hero. NO intro page, NO opening screen, NO cover, NO words
   ("Touch to enter" is dead), NO button. The first swipe on the first screen starts the sound: tools\first-swipe-unlock.js
   holds that first finger, and THIS file unlocks the audio inside its touchend.

   WHAT IT FIXES
   1. A swipe that scrolls is NOT a user activation (iOS Safari, Chrome): a visitor who only scrolls never hears the sound.
      -> first-swipe-unlock.js (inline in <head>) makes the first touch a real gesture; this file listens for every
      touchend / pointerup / mousedown / click / keydown on the page (capture) and unlocks inside it. Desktop: click or key.
   2. An AudioContext made before a gesture stays 'suspended' -> inside the gesture handler, synchronously: resume() and a
      1-sample silent buffer. Works with engines that create their context lazily (context() may create it).
   3. iPhone silent switch mutes Web Audio -> navigator.audioSession.type='playback' (iOS 17+) and, on iOS / iPadOS, a
      looping silent <audio playsinline> started in the same gesture: media-element playback moves the page to the
      'playback' audio session, which ignores the switch. The engine keeps its ONE output (ctx.destination): never doubled.
   4. Background / phone call ('interrupted' / 'suspended') -> resumed on visibilitychange->visible, pageshow, statechange,
      and on the next touch. One instance only: a second SoundUnlock() call returns the first.
   (5. Stutter is the engine's job: schedule ahead on ctx.currentTime, latencyHint 'playback', no ConvolverNode.)

   THE HOOK - the shared engine tools\site-sound-mix.js calls it by itself; a page with its own start calls:
      SoundUnlock({context:()=>engine.ctx(),      // its ONE AudioContext; may create it lazily (called inside the gesture)
                   start:()=>engine.start(),      // starts the sound (fade in); called synchronously inside the gesture
                   isOn:()=>engine.wants(),       // optional (default true: sound wanted)
                   cover:null});                  // always null on a new site
   Returns {unlock, enter, state()}; window.SoundUnlock.instance is the live one.

   RETIRED 2026-12-06 (his words: «can we do it without this page ... This look boring» · «i dont want this shit - this is
   a lazy solution»): the `hint` / `hintDelay` options and the "Touch to enter" / "Click to enter" line are gone - this
   file never writes words on a page. `cover` is LEGACY ONLY: a page built before 2026-12-04 that still passes its own
   cover element keeps working (the cover catches the first touch and fades, with onEnter), with a console warning;
   site_check INTRO flags it. Sites already live carry their own older copy of this file and are not changed by this one.
*/
(function () {
  'use strict';
  if (window.SoundUnlock) return;
  var IOS = /iP(hone|od|ad)/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
    var ACT = ['touchend', 'pointerup', 'mousedown', 'click', 'keydown'];

  function css() {
    if (document.getElementById('su-css')) return;
    var s = document.createElement('style'); s.id = 'su-css';
    s.textContent =
      '.su-catch{pointer-events:auto!important;touch-action:none;overscroll-behavior:none;animation:none!important;cursor:pointer;' +
      '-webkit-tap-highlight-color:transparent;-webkit-user-select:none;user-select:none;-webkit-touch-callout:none}';
    (document.head || document.documentElement).appendChild(s);
  }

  /* a short silent WAV, made here (no file): 0.5 s, 8 kHz, 16-bit mono, all zeros */
  function silentWav() {
    var n = 4000, b = new ArrayBuffer(44 + n * 2), v = new DataView(b), w = function (o, t) { for (var i = 0; i < t.length; i++) v.setUint8(o + i, t.charCodeAt(i)); };
    w(0, 'RIFF'); v.setUint32(4, 36 + n * 2, true); w(8, 'WAVE'); w(12, 'fmt '); v.setUint32(16, 16, true); v.setUint16(20, 1, true); v.setUint16(22, 1, true);
    v.setUint32(24, 8000, true); v.setUint32(28, 16000, true); v.setUint16(32, 2, true); v.setUint16(34, 16, true); w(36, 'data'); v.setUint32(40, n * 2, true);
    var u = new Uint8Array(b), s = ''; for (var i = 0; i < u.length; i += 8192) s += String.fromCharCode.apply(null, u.subarray(i, i + 8192));
    return { data: 'data:audio/wav;base64,' + btoa(s), blob: b };
  }

  function SoundUnlock(o) {
    if (SoundUnlock.instance) return SoundUnlock.instance;
    o = o || {};
    var isOn = o.isOn || function () { return true; };
    var ctx = null, started = false, entered = false, hooked = false, media = null, cover = null;

    function session() { try { if ('audioSession' in navigator && navigator.audioSession.type !== 'playback') navigator.audioSession.type = 'playback'; } catch (e) {} }

    function mediaEl() {
      if (media || !IOS) return media;
      try {
        var a = document.createElement('audio'), wv = silentWav(), triedBlob = false;
        a.setAttribute('playsinline', ''); a.setAttribute('webkit-playsinline', ''); a.setAttribute('x-webkit-airplay', 'deny');
        a.disableRemotePlayback = true; a.loop = true; a.preload = 'auto'; a.controls = false;
        a.addEventListener('error', function () { if (triedBlob) return; triedBlob = true; try { a.src = URL.createObjectURL(new Blob([wv.blob], { type: 'audio/wav' })); } catch (e) {} });
        a.src = wv.data;
        a.style.cssText = 'position:absolute;width:0;height:0;opacity:0;pointer-events:none';
        (document.body || document.documentElement).appendChild(a);
        media = a;
      } catch (e) { media = null; }
      return media;
    }
    function mediaPlay() { var a = mediaEl(); if (!a || !a.paused) return; try { var p = a.play(); if (p && p.catch) p.catch(function () {}); } catch (e) {} }

    function hook(c) {
      if (hooked || !c || !c.addEventListener) return; hooked = true;
      c.addEventListener('statechange', function () {
        if (c.state !== 'running' && c.state !== 'closed' && started && isOn() && !document.hidden) { try { var p = c.resume(); if (p && p.catch) p.catch(function () {}); } catch (e) {} }
      });
    }

    /* everything here runs synchronously inside the gesture handler - no await before resume() */
    function unlock() {
      if (!isOn()) return;
      session();
      if (IOS) mediaPlay();
      if (!ctx) { try { ctx = o.context && o.context(); } catch (e) { ctx = null; } }
      if (ctx) {
        hook(ctx);
        if (ctx.state !== 'running') {
          try { var p = ctx.resume(); if (p && p.catch) p.catch(function () {}); } catch (e) {}
          try { var b = ctx.createBufferSource(); b.buffer = ctx.createBuffer(1, 1, ctx.sampleRate); b.connect(ctx.destination); b.start(0); } catch (e) {}
        }
      }
      if (!started) { started = true; try { o.start && o.start(); } catch (e) {} }
    }

    function enter() {
      if (entered) return; entered = true;
      if (!cover) return;
      var c = cover;
      c.classList.add('su-out');
      try { if (o.onEnter) o.onEnter(); else { c.style.transition = 'opacity .5s ease'; c.style.opacity = '0'; } } catch (e) { c.style.opacity = '0'; }
      /* stay solid long enough to swallow the click that follows the touch, then let the page through */
      setTimeout(function () { c.classList.remove('su-catch'); c.style.pointerEvents = 'none'; c.removeEventListener('touchmove', stop, { passive: false }); c.removeEventListener('wheel', onWheel, { passive: false }); }, 420);
      setTimeout(function () { if (getComputedStyle(c).display !== 'none' && getComputedStyle(c).opacity !== '0') c.style.display = 'none'; }, 1400);
    }

    function stop(e) { if (e.cancelable) e.preventDefault(); }
    function onAct(e) {
      if (e.type === 'keydown' && (e.metaKey || e.ctrlKey || e.altKey)) return;
      if (e.type === 'pointerup' && e.pointerType === 'mouse') return;   /* mouse: mousedown is the activation */
      if (document.hidden) return;
      if (!started || !ctx || ctx.state !== 'running' || (IOS && media && media.paused)) unlock();
      if (!entered) enter();
    }
    function onWheel(e) { if (!entered) { if (e.cancelable) e.preventDefault(); enter(); } }

    /* LEGACY: a cover element from a page built before 2026-12-04 (law 13: a new site has none). No words are added. */
    cover = !o.skip && o.cover ? (typeof o.cover === 'string' ? document.querySelector(o.cover) : o.cover) : null;
    if (cover) {
      var cs = getComputedStyle(cover);
      if (cs.display === 'none' || cs.visibility === 'hidden' || +cs.opacity === 0) cover = null;   /* already gone (slow load): don't bring it back */
    }
    if (cover) {
      css();
      cover.classList.add('su-catch');
      cover.addEventListener('touchmove', stop, { passive: false });
      cover.addEventListener('wheel', onWheel, { passive: false });
      try { console.warn('sound-unlock.js: cover is retired (law 13: no intro page, the first swipe starts the sound) - pass cover:null with first-swipe-unlock.js'); } catch (e) {}
    } else entered = true;

    /* every activation anywhere, for the life of the page: first unlock, and the re-unlock after an interruption */
    ACT.forEach(function (t) { addEventListener(t, onAct, { capture: true, passive: true }); });
    function back() {
      if (document.hidden || !started || !isOn()) return;
      session();
      if (ctx && ctx.state !== 'running' && ctx.state !== 'closed') { try { var p = ctx.resume(); if (p && p.catch) p.catch(function () {}); } catch (e) {} }
      if (IOS && media && media.paused) mediaPlay();
    }
    document.addEventListener('visibilitychange', function () {
      if (document.hidden) { if (media && !media.paused) try { media.pause(); } catch (e) {} }
      else back();
    });
    addEventListener('pageshow', back);

    var api = {
      unlock: unlock, enter: enter,
      state: function () { return { ctx: ctx ? ctx.state : 'none', started: started, entered: entered, ios: IOS, media: media ? (media.paused ? 'paused' : 'playing') : 'none',
        session: ('audioSession' in navigator) ? navigator.audioSession.type : 'n/a' }; }
    };
    SoundUnlock.instance = api;
    return api;
  }
  window.SoundUnlock = SoundUnlock;
})();
