/* NINE app (2026-12-06, store app 2026-12-07): the service worker + «Get the NINE app».
   2026-12-07 (owner: customers use ONLY the app): on phones every «Get the NINE app» goes to the smart link /app (App Store / Google Play / fallback),
   a smart banner invites phone visitors, and inside the store app (Capacitor, user agent "NINEApp") push notifications + pull to refresh are wired.
   Never shown inside the app: user agent NINEApp, ?app=1 (remembered for the visit), or the installed PWA. */
(function (W) {
  var D = W.document, ev = null, ua = navigator.userAgent, ss = null;
  try { ss = W.sessionStorage; if (/[?&]app=1/.test(location.search)) ss.setItem('nineapp', '1'); } catch (e) { /* */ }
  var cap = W.Capacitor && W.Capacitor.isNativePlatform && W.Capacitor.isNativePlatform();
  var app = cap || /NINEApp/.test(ua) || (W.matchMedia && W.matchMedia('(display-mode: standalone)').matches) || navigator.standalone === true || /[?&]app=1/.test(location.search) || (ss && ss.getItem('nineapp') === '1');
  var ios = /iphone|ipad|ipod/i.test(ua) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
  var phone = ios || /android/i.test(ua);
  if ('serviceWorker' in navigator && location.protocol !== 'file:' && !cap) W.addEventListener('load', function () { navigator.serviceWorker.register('sw.js', { updateViaCache: 'none' }).catch(function () { /* */ }); });
  // .btn's display:inline-flex beat the hidden attribute, so «Get the NINE app» showed everywhere, even inside the app (fixed 2026-12-07)
  var hs = D.createElement('style'); hs.textContent = '[data-app][hidden]{display:none!important}'; (D.head || D.documentElement).appendChild(hs);
  if (app) D.documentElement.classList.add('is-app');
  if (cap) D.documentElement.classList.add('is-native');
  function show(on) { [].forEach.call(D.querySelectorAll('[data-app]'), function (b) { b.hidden = !on; }); }
  W.addEventListener('beforeinstallprompt', function (e) { e.preventDefault(); ev = e; if (!app) show(true); });
  W.addEventListener('appinstalled', function () { ev = null; show(false); });
  D.addEventListener('click', function (e) {
    if (!e.target.closest || !e.target.closest('[data-app]')) return;
    if (phone || !ev) { location.href = '/app'; return; }   // phones: the store via the smart link; desktop without install: badges + QR
    ev.prompt(); ev.userChoice.then(function () { ev = null; show(false); });
  });

  /* the smart banner (phone visitors on the website only) */
  function banner() {
    var k = 'nineappban', t = 0; try { t = +W.localStorage.getItem(k) || 0; } catch (e) { /* */ }
    if (Date.now() < t) return;
    var st = D.createElement('style');
    st.textContent = '.nineab{position:fixed;left:10px;right:10px;top:calc(env(safe-area-inset-top,0px) + 10px);z-index:2147483000;display:flex;align-items:center;gap:12px;padding:10px 10px 10px 12px;border-radius:18px;background:rgba(19,23,26,.94);color:#fff;box-shadow:0 12px 34px rgba(0,0,0,.28);font:14px/1.3 -apple-system,BlinkMacSystemFont,"Segoe UI",Roboto,sans-serif;transform:translateY(-140%);transition:transform .45s cubic-bezier(.2,.8,.2,1)}' +
      '.nineab.on{transform:none}.nineab img{width:42px;height:42px;border-radius:11px;flex:none}.nineab span{flex:1;min-width:0}.nineab b{display:block;font-size:15px}.nineab small{opacity:.78}' +
      '.nineab a{flex:none;background:#B7F923;color:#13171A;font-weight:800;text-decoration:none;border-radius:999px;padding:9px 16px}.nineab button{flex:none;background:none;border:0;color:#fff;opacity:.6;font-size:22px;line-height:1;padding:4px 6px}';
    D.head.appendChild(st);
    var b = D.createElement('div'); b.className = 'nineab'; b.setAttribute('role', 'region'); b.setAttribute('aria-label', 'Get the Nine app');
    b.innerHTML = '<button type="button" aria-label="Close" data-quiet>×</button><img src="img/app/icon-192.png" alt=""><span><b>NINE PADEL CLUB app</b><small>Book courts faster · offers first</small></span><a href="/app">Get</a>';
    D.body.appendChild(b);
    /* after the visitor scrolls past ~80% of the first screen, or after 20 s - the first frame stays clean (2026-12-07) */
    var shown = false, tm = setTimeout(on, 20000);
    function on() { if (shown) return; shown = true; clearTimeout(tm); W.removeEventListener('scroll', sc); b.classList.add('on'); }
    function sc() { if ((W.scrollY || W.pageYOffset || 0) > W.innerHeight * 0.8) on(); }
    W.addEventListener('scroll', sc, { passive: true });
    b.querySelector('button').addEventListener('click', function () { b.classList.remove('on'); try { W.localStorage.setItem(k, String(Date.now() + 3 * 864e5)); } catch (e) { /* */ } });
  }

  /* inside the store app: push (Firebase Cloud Messaging, topic "players") + pull to refresh */
  function native() {
    var C = W.Capacitor, P = C.Plugins || {};
    var M = P.FirebaseMessaging || (C.registerPlugin && C.registerPlugin('FirebaseMessaging'));
    if (M) {
      M.requestPermissions().then(function (p) {
        if (!p || p.receive !== 'granted') return;
        return M.getToken().then(function (t) {
          try { W.localStorage.setItem('ninepush', t && t.token ? '1' : ''); } catch (e) { /* */ }
          return M.subscribeToTopic({ topic: 'players' });
        });
      }).catch(function () { /* no Firebase config yet: the app still works */ });
      M.addListener('notificationActionPerformed', function (e) {
        var d = e && e.notification && e.notification.data, to = d && d.url;
        if (to && /^https:\/\/ninesportcenter\.club\//.test(to)) location.href = to; else if (to && to.charAt(0) === '/') location.href = to;
      });
    }
    var y0 = -1, pull = 0, ind = D.createElement('div');
    ind.style.cssText = 'position:fixed;left:50%;top:calc(env(safe-area-inset-top,0px) + 8px);width:38px;height:38px;margin-left:-19px;border-radius:50%;background:#fff;box-shadow:0 4px 16px rgba(0,0,0,.18);display:flex;align-items:center;justify-content:center;z-index:2147483000;opacity:0;transform:translateY(-50px);transition:opacity .15s;color:#0E7A4D;font:700 20px/1 sans-serif;pointer-events:none';
    ind.textContent = '↻'; D.body.appendChild(ind);
    D.addEventListener('touchstart', function (e) {
      var t = e.target; y0 = (W.scrollY <= 0 && e.touches.length === 1 && !(t.closest && t.closest('[role=dialog],.sheet,.appsh,input,textarea,select,[data-nopull]'))) ? e.touches[0].clientY : -1; pull = 0;
    }, { passive: true });
    D.addEventListener('touchmove', function (e) {
      if (y0 < 0) return; pull = Math.max(0, e.touches[0].clientY - y0);
      ind.style.opacity = Math.min(1, pull / 90); ind.style.transform = 'translateY(' + (Math.min(pull, 120) - 50) + 'px) rotate(' + pull * 2 + 'deg)';
    }, { passive: true });
    D.addEventListener('touchend', function () {
      if (y0 >= 0 && pull > 110) { ind.style.transform = 'translateY(60px)'; location.reload(); return; }
      y0 = -1; ind.style.opacity = 0; ind.style.transform = 'translateY(-50px)';
    }, { passive: true });
  }

  function wire() {
    if (cap) { native(); return; }
    if (!app && phone) { show(true); if (!/\/app\/?$/.test(location.pathname)) banner(); }
  }
  if (D.readyState === 'loading') D.addEventListener('DOMContentLoaded', wire); else wire();
})(window);
