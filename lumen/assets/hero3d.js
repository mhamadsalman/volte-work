/* =====================================================================
   Lumen Coast concept - the hero: Lumen's signal arcs in glossy 3D,
   floating over a living dot-map of The coast, its river and the 26 outlet towns.
   three.js r149 (classic build). Falls back to the static poster when WebGL or motion is off.
   Design concept - not the official Lumen website
   ===================================================================== */
(function () {
  'use strict';
  var d = document, root = d.documentElement, hero = d.querySelector('.hx');
  if (!hero) return;
  var qs = location.search || '';
  var POSTER = /[?&]poster/.test(qs);
  var reduce = window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches;
  var canvas = hero.querySelector('.hx-canvas');
  function staticHero() { root.classList.add('hx-static'); root.classList.remove('hx-live'); }
  if ((reduce && !POSTER) || !window.THREE || !canvas) { staticHero(); return; }
  var T = window.THREE;
  var AA = !/[?&]aa=0/.test(qs);   // ?aa=0 : a test switch (the scene without multisampling)

  var renderer;
  try {
    renderer = new T.WebGLRenderer({ canvas: canvas, antialias: AA, alpha: true, powerPreference: 'high-performance', preserveDrawingBuffer: POSTER, premultipliedAlpha: true });
  } catch (e) { staticHero(); return; }
  if (!renderer.getContext()) { staticHero(); return; }

  if (T.ColorManagement) T.ColorManagement.legacyMode = false;
  renderer.outputEncoding = T.sRGBEncoding;
  renderer.toneMapping = T.NoToneMapping;
  renderer.localClippingEnabled = true;
  renderer.setClearColor(0xffffff, 0);

  var mobile = Math.min(screen.width, screen.height) < 600 || /Android|iPhone|iPad/i.test(navigator.userAgent);
  // touch screens scroll off the main thread: there the scene stays LIVE through the scroll (the same dive as on a desktop),
  // but it never reads layout or restyles the hero inside a frame, and it follows the scroll through a short ease
  var touch = mobile || !!(window.matchMedia && matchMedia('(hover: none), (pointer: coarse)').matches);
  var maxPR = mobile ? 1.5 : 1.75;
  var prQ = +((qs.match(/[?&]pr=([\d.]+)/) || [])[1]) || 0;   // ?pr=N : a test switch
  var PR = prQ || Math.min(window.devicePixelRatio || 1, maxPR);
  // a pixel budget on touch screens: a phone keeps its 1.5, a tablet at 2x no longer draws 3 million pixels a frame
  if (touch && !prQ) PR = Math.max(1, Math.min(PR, Math.sqrt(2.0e6 / Math.max(1, hero.clientWidth * hero.clientHeight))));
  renderer.setPixelRatio(PR);
  // phones with compositor scroll-driven CSS (Chrome on Android) let the compositor lift and fade the text; iPhones run
  // such animations on the main thread, so there the two styles are written by this script, eased (see the frame)
  var SDA = touch && !/[?&]sda=0/.test(qs) && !!(window.CSS && CSS.supports && CSS.supports('animation-timeline: view()') && CSS.supports('view-timeline-name: --hx') && !CSS.supports('-webkit-touch-callout: none'));
  if (touch) root.classList.add('hx-touch');
  if (SDA) root.classList.add('hx-sda');
  // the sunburst on touch screens: drawn once into a small canvas, and that one plain texture turns. The CSS version is a conic
  // gradient under a radial mask on a layer wider than two screens - a phone has to mask it again on every frame of the turn
  if (touch && /[?&]raysc=1/.test(qs)) (function () {   // ?raysc=1 : a test switch, off until a real phone shows it wins
    var el = hero.querySelector('.hx-rays'); if (!el) return;
    var N = 1280, c = d.createElement('canvas'); c.width = c.height = N; var g = c.getContext('2d'); if (!g) return;
    g.translate(N / 2, N / 2); g.fillStyle = 'rgba(160,23,117,.06)';
    for (var a = 0; a < 360; a += 7) { g.beginPath(); g.moveTo(0, 0); g.arc(0, 0, N, (a - 90) * Math.PI / 180, (Math.min(360, a + 1.4) - 90) * Math.PI / 180); g.closePath(); g.fill(); }
    g.globalCompositeOperation = 'destination-in';
    var r = g.createRadialGradient(0, 0, 0, 0, 0, N / 2);
    r.addColorStop(0, 'rgba(0,0,0,1)'); r.addColorStop(0.47143, 'rgba(0,0,0,.5)'); r.addColorStop(0.98571, 'rgba(0,0,0,0)'); r.addColorStop(1, 'rgba(0,0,0,0)');
    g.fillStyle = r; g.fillRect(-N / 2, -N / 2, N, N);
    c.className = 'hx-rays-cv'; el.appendChild(c); root.classList.add('hx-raysc');
  })();

  var scene = new T.Scene();
  var camera = new T.PerspectiveCamera(34, 1, 0.1, 80);

  /* ---------- a studio for reflections: softboxes in warm white, lilac and peach ---------- */
  (function env() {
    var s = new T.Scene();
    s.add(new T.Mesh(new T.BoxGeometry(12, 12, 12), new T.MeshBasicMaterial({ color: 0x6e6274, side: T.BackSide })));
    function panel(w, h, hex, k, x, y, z) {
      var m = new T.Mesh(new T.PlaneGeometry(w, h), new T.MeshBasicMaterial({ color: new T.Color(hex).multiplyScalar(k), side: T.DoubleSide }));
      m.position.set(x, y, z); m.lookAt(0, 0, 0); s.add(m);
    }
    panel(8, 2.2, 0xffffff, 7, 0, 5.8, 0.5);    // overhead softbox
    panel(1.6, 7, 0xffffff, 5, -5.8, 0.6, 1.8); // left strip
    panel(2.2, 6, 0xffc89a, 4, 5.8, 0.3, 0.4);  // warm right (Lumen orange)
    panel(6, 3, 0xf0a6e6, 2.2, 0, -0.4, -5.8);  // magenta bounce behind
    panel(5, 1.2, 0xffffff, 6, 0, 1.6, 5.8);    // front kicker
    panel(3, 3, 0x9a3c98, 1.4, -3, -5.8, 0);    // purple floor bounce
    var pm = new T.PMREMGenerator(renderer);
    scene.environment = pm.fromScene(s, 0.035).texture;
    pm.dispose();
  })();
  var key = new T.DirectionalLight(0xffffff, 1.2); key.position.set(-3, 6, 5); scene.add(key);
  var warm = new T.PointLight(0xffa35c, 2.2, 14); warm.position.set(3.2, 2.6, 2.4); scene.add(warm);
  var pink = new T.PointLight(0xff5fc4, 1.4, 12); pink.position.set(-3.4, 1.4, 1.5); scene.add(pink);

  /* ---------- geography (real coordinates, lon/lat) ---------- */
  var GM = [[-16.8415, 13.1514], [-16.7137, 13.5950], [-15.6246, 13.6236], [-15.3988, 13.8604], [-15.0817, 13.8765], [-14.6870, 13.6304],
    [-14.3767, 13.6257], [-14.0470, 13.7941], [-13.8450, 13.5050], [-14.2777, 13.2806], [-14.7122, 13.2982], [-15.1412, 13.5095],
    [-15.5118, 13.2786], [-15.6910, 13.2704], [-15.9313, 13.1303], [-16.8415, 13.1514]];
  var RIVER = [[-16.70, 13.53], [-16.58, 13.47], [-16.42, 13.41], [-16.20, 13.37], [-16.00, 13.38], [-15.80, 13.43], [-15.60, 13.52], [-15.40, 13.60],
    [-15.18, 13.66], [-14.98, 13.68], [-14.86, 13.63], [-14.76, 13.54], [-14.63, 13.44], [-14.42, 13.37], [-14.21, 13.32], [-14.02, 13.37], [-13.82, 13.42]];
  // the 26 Lumen outlet towns (BRIEF.md), west to east
  var TOWNS = [['Harbourside', -16.79, 13.35], ['', -16.68, 13.48], ['the coast', -16.73, 13.44], ['', -16.74, 13.40], ['Coastal Road', -16.72, 13.41],
    ['South point', -16.76, 13.19], ['', -16.69, 13.45], ['Tropic Mall', -16.70, 13.43], ['Churchill Town', -16.67, 13.455], ['', -16.675, 13.437],
    ['Bundung', -16.66, 13.42], ['Tabokoto', -16.655, 13.40], ['Inland', -16.65, 13.27], ['Yundum', -16.65, 13.34], ['Jambanjelly', -16.62, 13.32],
    ['', -16.578, 13.454], ['Barra', -16.545, 13.48], ['Northgate', -16.44, 13.55], ['Riverside', -16.0, 13.22], ['', -15.60, 13.57],
    ['Crossroads', -15.53, 13.43], ['Upriver', -15.35, 13.70], ['Inland Ba', -14.93, 13.54], ['Bansang', -14.65, 13.43], ['Gambisara', -14.31, 13.28], ['', -14.22, 13.31]];
  var LON0 = -15.30, LAT0 = 13.47, SX = 3.6, SZ = 5.6;
  function P(lon, lat) { return [(lon - LON0) * SX, -(lat - LAT0) * SZ]; }
  var POLY = GM.map(function (q) { return P(q[0], q[1]); });
  var RIV = RIVER.map(function (q) { return P(q[0], q[1]); });
  function inPoly(x, z) {
    var c = false;
    for (var i = 0, j = POLY.length - 1; i < POLY.length; j = i++) {
      var a = POLY[i], b = POLY[j];
      if (((a[1] > z) !== (b[1] > z)) && (x < (b[0] - a[0]) * (z - a[1]) / (b[1] - a[1]) + a[0])) c = !c;
    }
    return c;
  }
  function segDist(x, z, a, b) {
    var vx = b[0] - a[0], vz = b[1] - a[1], k = ((x - a[0]) * vx + (z - a[1]) * vz) / (vx * vx + vz * vz);
    k = Math.max(0, Math.min(1, k));
    var dx = x - (a[0] + vx * k), dz = z - (a[1] + vz * k); return Math.sqrt(dx * dx + dz * dz);
  }
  function riverDist(x, z) { var m = 9; for (var i = 1; i < RIV.length; i++) m = Math.min(m, segDist(x, z, RIV[i - 1], RIV[i])); return m; }
  var COAST_X = P(-16.80, 0)[0];

  var world = new T.Group(); scene.add(world);   // the map (rotated per layout)
  var mapG = new T.Group(); world.add(mapG);

  /* ---------- the dot map ---------- */
  var U = {
    uTime: { value: 0 }, uReveal: { value: -12 }, uPR: { value: PR }, uSize: { value: mobile ? 3.4 : 3.0 },
    uSrc: { value: new T.Vector2(0, 0) }, uFar: { value: 24 }, uNear: { value: 8 }
  };
  (function dots() {
    var step = mobile ? 0.1 : 0.082, pos = [], aIn = [], aRiv = [], aRnd = [], aFade = [];
    for (var x = -10; x <= 10; x += step) {
      for (var z = -7; z <= 5; z += step) {
        var jx = x + (Math.random() - 0.5) * step * 0.55, jz = z + (Math.random() - 0.5) * step * 0.55;
        if (jx < COAST_X - 0.02) continue;                            // the Atlantic: no dots
        var inside = inPoly(jx, jz);
        var e = Math.sqrt(Math.pow(jx / 9.5, 2) + Math.pow((jz + 0.2) / 5.2, 2));
        var fade = 1 - Math.min(1, Math.max(0, (e - 0.55) / 0.45));
        if (!inside && fade <= 0.02) continue;
        if (!inside && Math.random() < 0.18) continue;
        var rd = inside ? riverDist(jx, jz) : 9;
        pos.push(jx, 0, jz); aIn.push(inside ? 1 : 0); aRiv.push(Math.max(0, 1 - rd / 0.32)); aRnd.push(Math.random()); aFade.push(inside ? 1 : fade);
      }
    }
    var g = new T.BufferGeometry();
    g.setAttribute('position', new T.Float32BufferAttribute(pos, 3));
    g.setAttribute('aIn', new T.Float32BufferAttribute(aIn, 1));
    g.setAttribute('aRiv', new T.Float32BufferAttribute(aRiv, 1));
    g.setAttribute('aRnd', new T.Float32BufferAttribute(aRnd, 1));
    g.setAttribute('aFade', new T.Float32BufferAttribute(aFade, 1));
    var m = new T.ShaderMaterial({
      uniforms: U, transparent: true, depthWrite: false,
      vertexShader: [
        'attribute float aIn; attribute float aRiv; attribute float aRnd; attribute float aFade;',
        'uniform float uTime,uReveal,uPR,uSize,uFar,uNear; uniform vec2 uSrc;',
        'varying vec3 vCol; varying float vA;',
        'void main(){',
        ' vec3 p=position;',
        ' float dd=distance(p.xz,uSrc);',
        ' float rv=smoothstep(p.x-1.6,p.x,uReveal);',
        ' float w=0.;',
        ' for(int i=0;i<3;i++){float r=mod(uTime*1.25+float(i)*3.4,10.2);w+=exp(-pow(dd-r,2.)*5.)*(1.-r/10.2);}',
        ' w*=rv;',
        ' float tw=0.5+0.5*sin(uTime*1.7+aRnd*40.);',
        ' p.y+=w*.13*(.35+aIn)-(1.-rv)*.9;',
        ' vec4 mv=modelViewMatrix*vec4(p,1.);',
        ' gl_Position=projectionMatrix*mv;',
        ' float base=mix(.62,1.18,aIn)*(1.+aRiv*aIn*.55);',
        ' gl_PointSize=uSize*base*(1.+w*1.1)*uPR*(10./-mv.z);',
        ' vec3 cOut=vec3(.80,.67,.84);',
        ' vec3 cIn=mix(vec3(.565,.173,.557),vec3(.627,.09,.459),aRnd);',
        ' vec3 c=mix(cOut,cIn,aIn);',
        ' c=mix(c,vec3(.953,.506,.188),aRiv*aIn*.85);',
        ' c=mix(c,vec3(.98,.55,.25),clamp(w*.9,0.,1.)*aIn);',
        ' c=mix(c,vec3(.75,.3,.72),clamp(w*.8,0.,1.)*(1.-aIn));',
        ' float fog=smoothstep(uFar,uNear,-mv.z);',
        ' vCol=c; vA=rv*aFade*mix(.42,1.,aIn)*(.78+.22*tw)*(.7+.6*w)*fog;',
        '}'].join('\n'),
      fragmentShader: [
        'varying vec3 vCol; varying float vA;',
        'void main(){ float r=length(gl_PointCoord-.5); if(r>.5) discard;',
        ' float a=smoothstep(.5,.28,r)*vA; gl_FragColor=vec4(vCol,a); }'].join('\n')
    });
    var pts = new T.Points(g, m); pts.frustumCulled = false; pts.renderOrder = 1; mapG.add(pts);
  })();

  /* ---------- the country outline ---------- */
  (function outline() {
    var pts = POLY.map(function (q) { return new T.Vector3(q[0], 0.012, q[1]); });
    var g = new T.BufferGeometry().setFromPoints(pts);
    var m = new T.LineBasicMaterial({ color: 0x902c8e, transparent: true, opacity: 0.0, depthWrite: false });
    var line = new T.Line(g, m); line.renderOrder = 2; mapG.add(line); U.outline = m;
  })();

  /* ---------- the river: a ribbon of light flowing west to the Atlantic ---------- */
  var riverMat;
  (function river() {
    var curve = new T.CatmullRomCurve3(RIV.map(function (q) { return new T.Vector3(q[0], 0.03, q[1]); }), false, 'catmullrom', 0.4);
    var g = new T.TubeGeometry(curve, 260, mobile ? 0.05 : 0.042, 8, false);
    riverMat = new T.ShaderMaterial({
      uniforms: { uTime: U.uTime, uDraw: { value: 0 } }, transparent: true, depthWrite: false,
      vertexShader: 'varying vec2 vUv; void main(){ vUv=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }',
      fragmentShader: [
        'varying vec2 vUv; uniform float uTime,uDraw;',
        'void main(){ float x=1.-vUv.x;',
        ' if(x>uDraw) discard;',
        ' float f=fract(vUv.x*7.+uTime*.32); float pulse=smoothstep(0.,.06,f)*smoothstep(.34,.06,f);',
        ' vec3 c=mix(vec3(.627,.09,.459),vec3(.953,.506,.188),.35+.65*pulse);',
        ' c=mix(c,vec3(1.,.86,.66),pulse*.45);',
        ' float edge=smoothstep(uDraw,uDraw-.04,x);',
        ' gl_FragColor=vec4(c,(.78+.22*pulse)*edge); }'].join('\n')
    });
    var mesh = new T.Mesh(g, riverMat); mesh.renderOrder = 3; mapG.add(mesh);
  })();

  /* ---------- the 26 outlet towns: a light each, with a sonar ping ---------- */
  var townMat, TP = [];
  (function towns() {
    var pos = [], uv = [], seed = [], ign = [], idx = [], n = 0;
    TOWNS.forEach(function (t, i) {
      var p = P(t[1], t[2]); TP.push(p);
      var s = 0.62, cx = p[0], cz = p[1];
      [[-1, -1], [1, -1], [1, 1], [-1, 1]].forEach(function (c) {
        pos.push(cx + c[0] * s, 0.045 + i * 0.0006, cz + c[1] * s); uv.push(c[0], c[1]); seed.push(Math.random()); ign.push(i / (TOWNS.length - 1));
      });
      idx.push(n, n + 2, n + 1, n, n + 3, n + 2); n += 4;
    });
    var g = new T.BufferGeometry();
    g.setAttribute('position', new T.Float32BufferAttribute(pos, 3));
    g.setAttribute('aC', new T.Float32BufferAttribute(uv, 2));
    g.setAttribute('aSeed', new T.Float32BufferAttribute(seed, 1));
    g.setAttribute('aIgn', new T.Float32BufferAttribute(ign, 1));
    g.setIndex(idx);
    townMat = new T.ShaderMaterial({
      uniforms: { uTime: U.uTime, uLit: { value: 0 } }, transparent: true, depthWrite: false,
      vertexShader: 'attribute vec2 aC; attribute float aSeed; attribute float aIgn; varying vec2 vC; varying float vS; varying float vOn;' +
        'uniform float uLit; void main(){ vC=aC; vS=aSeed; vOn=smoothstep(aIgn-.02,aIgn+.06,uLit); gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }',
      fragmentShader: [
        'varying vec2 vC; varying float vS; varying float vOn; uniform float uTime;',
        'void main(){ if(vOn<=0.) discard; float r=length(vC);',
        ' float core=smoothstep(.16,.1,r);',
        ' float halo=smoothstep(.5,.0,r)*.55;',
        ' float ph=fract(uTime*.42+vS); float rr=ph*.95;',
        ' float ring=smoothstep(.035,0.,abs(r-rr))*(1.-ph)*.9;',
        ' vec3 c=mix(vec3(.953,.42,.15),vec3(1.,.8,.6),smoothstep(.08,.0,r));',
        ' float a=max(core,max(halo*(1.-r),ring))*vOn;',
        ' if(a<.01) discard; gl_FragColor=vec4(mix(vec3(.88,.25,.45),c,core+halo),a); }'].join('\n')
    });
    var mesh = new T.Mesh(g, townMat); mesh.renderOrder = 4; mesh.frustumCulled = false; mapG.add(mesh);
  })();

  /* ---------- the arcs: Lumen's signal, extruded and polished ---------- */
  var arcs = new T.Group(); scene.add(arcs);
  var arcSpin = new T.Group(); arcs.add(arcSpin);
  var SWEEP = 106 * Math.PI / 180, A0 = Math.PI / 2 - SWEEP / 2, A1 = Math.PI / 2 + SWEEP / 2;
  var R = [0.5, 0.917, 1.29], TH = 0.245;
  var COLS = [0xf38130, 0xa01775, 0x902c8e];
  var arcParts = [];
  function arcShape(r, t) {   // one clean contour (no duplicate points), so the bevel stays seamless
    var ro = r + t / 2, ri = r - t / 2, n = mobile ? 56 : 84, m = 18, pts = [], k, a;
    var c1 = [Math.cos(A1) * r, Math.sin(A1) * r], c0 = [Math.cos(A0) * r, Math.sin(A0) * r];
    for (k = 0; k <= n; k++) { a = A0 + (A1 - A0) * k / n; pts.push(new T.Vector2(Math.cos(a) * ro, Math.sin(a) * ro)); }
    for (k = 1; k < m; k++) { a = A1 + Math.PI * k / m; pts.push(new T.Vector2(c1[0] + Math.cos(a) * t / 2, c1[1] + Math.sin(a) * t / 2)); }
    for (k = 0; k <= n; k++) { a = A1 - (A1 - A0) * k / n; pts.push(new T.Vector2(Math.cos(a) * ri, Math.sin(a) * ri)); }
    for (k = 1; k < m; k++) { a = A0 + Math.PI + Math.PI * k / m; pts.push(new T.Vector2(c0[0] + Math.cos(a) * t / 2, c0[1] + Math.sin(a) * t / 2)); }
    return new T.Shape(pts);
  }
  function creaseNormals(g, deg) {   // smooth shading across the bevel, sharp only where the surface really folds
    var p = g.attributes.position.array, n = p.length / 3, fn = new Float32Array(p.length), out = new Float32Array(p.length), map = {}, cosA = Math.cos(deg * Math.PI / 180), i, j;
    for (i = 0; i < n; i += 3) {
      var ax = p[i * 3], ay = p[i * 3 + 1], az = p[i * 3 + 2];
      var ux = p[i * 3 + 3] - ax, uy = p[i * 3 + 4] - ay, uz = p[i * 3 + 5] - az, vx = p[i * 3 + 6] - ax, vy = p[i * 3 + 7] - ay, vz = p[i * 3 + 8] - az;
      var cx = uy * vz - uz * vy, cy = uz * vx - ux * vz, cz = ux * vy - uy * vx, l = Math.sqrt(cx * cx + cy * cy + cz * cz) || 1;
      for (j = 0; j < 3; j++) { fn[(i + j) * 3] = cx / l; fn[(i + j) * 3 + 1] = cy / l; fn[(i + j) * 3 + 2] = cz / l; }
    }
    var cap = new Uint8Array(n);   // ExtrudeGeometry group 0 = the flat front and back faces: they keep flat normals
    (g.groups || []).forEach(function (gr) { if (gr.materialIndex === 0) for (var q = gr.start; q < gr.start + gr.count; q++) cap[q] = 1; });
    for (i = 0; i < n; i++) { if (cap[i]) { out[i * 3] = fn[i * 3]; out[i * 3 + 1] = fn[i * 3 + 1]; out[i * 3 + 2] = fn[i * 3 + 2]; continue; } var key = Math.round(p[i * 3] * 2e3) + ',' + Math.round(p[i * 3 + 1] * 2e3) + ',' + Math.round(p[i * 3 + 2] * 2e3); (map[key] || (map[key] = [])).push(i); }
    for (var kk in map) {
      var grp = map[kk];
      for (i = 0; i < grp.length; i++) {
        var a = grp[i], sx = 0, sy = 0, sz = 0;
        for (j = 0; j < grp.length; j++) {
          var b = grp[j], dt = fn[a * 3] * fn[b * 3] + fn[a * 3 + 1] * fn[b * 3 + 1] + fn[a * 3 + 2] * fn[b * 3 + 2];
          if (dt > cosA) { sx += fn[b * 3]; sy += fn[b * 3 + 1]; sz += fn[b * 3 + 2]; }
        }
        var ll = Math.sqrt(sx * sx + sy * sy + sz * sz) || 1; out[a * 3] = sx / ll; out[a * 3 + 1] = sy / ll; out[a * 3 + 2] = sz / ll;
      }
    }
    g.setAttribute('normal', new T.BufferAttribute(out, 3));
  }
  var glowTex = (function () {
    var c = d.createElement('canvas'); c.width = c.height = 128; var x = c.getContext('2d');
    var gr = x.createRadialGradient(64, 64, 0, 64, 64, 64);
    gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(0.18, 'rgba(255,214,170,.95)'); gr.addColorStop(0.45, 'rgba(243,129,48,.35)'); gr.addColorStop(1, 'rgba(243,129,48,0)');
    x.fillStyle = gr; x.fillRect(0, 0, 128, 128); var t = new T.CanvasTexture(c); t.encoding = T.sRGBEncoding; return t;
  })();
  R.forEach(function (r, i) {
    var depth = 0.2;
    var g = new T.ExtrudeGeometry(arcShape(r, TH), { depth: depth, bevelEnabled: true, bevelThickness: 0.07, bevelSize: 0.055, bevelSegments: mobile ? 4 : 6, curveSegments: mobile ? 40 : 64 });
    g.translate(0, 0, -depth / 2);
    creaseNormals(g, 50);
    var plane = new T.Plane(new T.Vector3(0, 1, 0), 0), local = new T.Plane();
    var m = new T.MeshPhysicalMaterial({
      color: COLS[i], metalness: 0.18, roughness: 0.26, clearcoat: 1, clearcoatRoughness: 0.04,
      iridescence: 0.12, iridescenceIOR: 1.4, sheen: 0.25, sheenColor: new T.Color(i === 0 ? 0xffd7b0 : 0xffb8ea), sheenRoughness: 0.4,
      envMapIntensity: 1.0, clippingPlanes: [plane]
    });
    var mesh = new T.Mesh(g, m); arcSpin.add(mesh);
    var tip = new T.Sprite(new T.SpriteMaterial({ map: glowTex, transparent: true, depthWrite: false, depthTest: false, opacity: 0 }));
    tip.scale.set(0.7, 0.7, 1); arcSpin.add(tip);
    arcParts.push({ mesh: mesh, plane: plane, local: local, r: r, tip: tip, start: 0.25 + i * 0.16 });
  });
  // signal pulses: thin ghost arcs that leave the outer arc and fade into the air
  var pulses = [];
  (function () {
    var pts = [];
    for (var k = 0; k <= 48; k++) { var a = A0 + (A1 - A0) * k / 48; pts.push(new T.Vector3(Math.cos(a), Math.sin(a), 0)); }
    var g = new T.TubeGeometry(new T.CatmullRomCurve3(pts), 64, 0.012, 5, false);
    for (var i = 0; i < 3; i++) {
      var m = new T.MeshBasicMaterial({ color: i % 2 ? 0xa01775 : 0xf38130, transparent: true, opacity: 0, depthWrite: false });
      var mesh = new T.Mesh(g, m); arcSpin.add(mesh); pulses.push({ mesh: mesh, off: i / 3 });
    }
  })();
  // the source: a soft light where the arcs meet
  var core = new T.Sprite(new T.SpriteMaterial({ map: glowTex, transparent: true, depthWrite: false, opacity: 0 }));
  core.scale.set(1.1, 1.1, 1); core.position.set(0, -0.02, 0.05); arcSpin.add(core);
  // the soft shadow the arcs cast on the map
  var shadowTex = (function () {
    var c = d.createElement('canvas'); c.width = c.height = 128; var x = c.getContext('2d');
    var gr = x.createRadialGradient(64, 64, 0, 64, 64, 64);
    gr.addColorStop(0, 'rgba(80,10,78,.5)'); gr.addColorStop(0.5, 'rgba(110,20,104,.18)'); gr.addColorStop(1, 'rgba(110,20,104,0)');
    x.fillStyle = gr; x.fillRect(0, 0, 128, 128); return new T.CanvasTexture(c);
  })();
  var shadow = new T.Mesh(new T.PlaneGeometry(3.6, 1.6), new T.MeshBasicMaterial({ map: shadowTex, transparent: true, depthWrite: false, opacity: 0 }));
  shadow.rotation.x = -Math.PI / 2; shadow.renderOrder = 5; scene.add(shadow);

  /* ---------- HTML labels pinned to the 3D world ---------- */
  var labels = [].slice.call(hero.querySelectorAll('[data-anchor]')).map(function (el) {
    var a = el.getAttribute('data-anchor'), v = new T.Vector3();
    var t = TOWNS.filter(function (q) { return q[0] === a; })[0];
    return { el: el, kind: a, town: t ? P(t[1], t[2]) : null, v: v, ign: t ? TOWNS.indexOf(t) / (TOWNS.length - 1) : 0 };
  });
  var litEl = d.getElementById('hxLit');

  /* ---------- layout per screen shape ---------- */
  var W = 1, H = 1, L = {}, heroTop = 0, heroH = 1;
  function layout() {
    var r = hero.getBoundingClientRect();
    heroTop = r.top + (window.scrollY || 0); heroH = Math.max(1, r.height);
    W = Math.max(1, canvas.clientWidth || r.width); H = Math.max(1, canvas.clientHeight || r.height);
    var sz = W + 'x' + H + '@' + renderer.getPixelRatio();
    if (sz !== layout.sz) { layout.sz = sz; renderer.setSize(W, H, false); }   // a phone's toolbar resize must not reallocate the canvas
    camera.aspect = W / H;
    var a = W / H;
    if (POSTER) {
      L = { yaw: 0, camPos: [0, 2.3, 6.6], look: [0, 1.85, 0], at: [-15.3, 13.47], h: 1.0, scale: 1.25, offX: 0, offY: 0, fov: 30, mapS: 1, mapX: 0, chip: [1.3, 1.2] };
    } else if (a < 0.8) {           // phones: the river runs away from you, Harbor near, East town far
      L = { yaw: -1.32, camPos: [0.4, 7.6, 7.0], look: [-0.5, 0.0, -2.0], at: [-16.62, 13.43], h: 0.62, scale: 0.86, offX: 0, offY: -0.12, fov: 40, mapS: 0.72, mapX: 0.4, chip: [1.08, 0.3], pulse: 0.9 };
    } else if (a < 1.25) {          // tablets
      L = { yaw: 0.35, camPos: [0, 5.6, 11], look: [0, 0.7, -0.4], at: [-15.45, 13.5], h: 1.0, scale: 1.0, offX: 0, offY: 0.04, fov: 38, mapS: 0.8, mapX: 0, chip: [1.3, 1.2] };
    } else {                        // laptops: text left, the network on the right
      L = { yaw: 0.4, camPos: [0, 6.2, 10.4], look: [0, 0.5, -0.5], at: [-15.45, 13.5], h: 1.0, scale: 1.12, offX: -0.24, offY: -0.07, fov: 34, mapS: 0.62, mapX: -0.1, chip: [-1.25, 0.42, 1] };
    }
    camera.fov = L.fov;
    if (L.offX || L.offY) camera.setViewOffset(W, H, L.offX * W, L.offY * H, W, H); else camera.clearViewOffset();
    camera.updateProjectionMatrix();
    world.rotation.y = L.yaw;
    mapG.scale.setScalar(L.mapS); mapG.position.set(L.mapX, 0, 0);
    world.updateMatrixWorld(true);
    var an = P(L.at[0], L.at[1]), av = mapG.localToWorld(new T.Vector3(an[0], 0, an[1]));
    L.arcs = [av.x, L.h, av.z];
    U.uPR.value = renderer.getPixelRatio();
    U.uSize.value = (a < 0.8 ? 3.1 : 2.9) * Math.min(1.25, Math.max(0.8, H / 900));
  }
  if (POSTER) { mapG.visible = false; shadow.visible = false; labels.forEach(function (l) { l.el.style.display = 'none'; }); }
  layout();
  var rz, rzW = window.innerWidth;
  window.addEventListener('resize', function () {
    // a phone's toolbar sliding away changes only the height, and the hero is sized in svh: nothing to redo, nothing to reallocate
    if (touch && window.innerWidth === rzW) return;
    rzW = window.innerWidth; clearTimeout(rz); rz = setTimeout(layout, 120);
  });
  window.addEventListener('load', layout);
  if (d.fonts && d.fonts.ready) d.fonts.ready.then(layout);   // late fonts can move the hero's height: measure again, once

  /* ---------- input: mouse on desktop, tilt on phones ---------- */
  var mx = 0, my = 0, tx = 0, ty = 0;
  window.addEventListener('pointermove', function (e) { if (e.pointerType === 'touch') return; tx = e.clientX / window.innerWidth * 2 - 1; ty = e.clientY / window.innerHeight * 2 - 1; }, { passive: true });
  window.addEventListener('deviceorientation', function (e) {
    if (e.gamma == null) return;
    tx = Math.max(-1, Math.min(1, e.gamma / 28)); ty = Math.max(-1, Math.min(1, ((e.beta || 45) - 45) / 30));
  }, { passive: true });

  /* ---------- the intro: arcs draw on, the country lights up west to east ---------- */
  var t0 = performance.now() + Math.max(0, (window.__hxHold || 0) - performance.now()), skip = POSTER || root.classList.contains('intro-done');
  /* the brand intro (intro.js) is up: the entrance waits behind it and starts the moment it begins to leave ('su:enter') */
  var waiting = !skip && root.classList.contains('su-on') && !window.__suIn, warm = 0;
  function enter() { if (!waiting) return; waiting = false; t0 = performance.now(); start(); }
  if (waiting) {
    t0 = 1e15;   // nothing of the entrance plays behind the intro
    window.addEventListener('su:enter', enter);
    // the intro's own script never arrived, so nothing would ever lift it: show the hero
    window.addEventListener('load', function () { setTimeout(function () { if (waiting && !window.__suEnter) { root.classList.remove('hx-wait'); var c = d.getElementById('intro'); if (c) c.style.display = 'none'; enter(); } }, 400); });
  }
  function finishIntro() { skip = true; root.classList.add('intro-done'); }
  ['wheel', 'touchmove', 'keydown'].forEach(function (ev) { window.addEventListener(ev, function h() { if (waiting) return; window.removeEventListener(ev, h); if (!skip) finishIntro(); }, { passive: true }); });
  /* ---------- scroll: the position is taken once per scroll event; a touch frame never reads layout ---------- */
  var inner = hero.querySelector('.hx-inner'), stage = hero.querySelector('.hx-stage');
  var scrollY0 = window.scrollY || 0, spS = -1, spW = -1;
  window.addEventListener('scroll', function () {
    scrollY0 = window.scrollY || 0;
    if (!skip && !waiting && scrollY0 > 12) finishIntro();
  }, { passive: true });
  // the hero's scroll exit on touch: the text lifts and fades, the stage fades in the last stretch - the same numbers as the
  // CSS calc on --hx-p, written straight onto the two elements (a variable on the hero restyles every child, every frame)
  function exitStyles(p) {
    var q = Math.round(p * 2000) / 2000; if (q === spW) return; spW = q;
    if (inner) { inner.style.transform = q ? 'translate3d(0,' + (-110 * q).toFixed(2) + 'px,0)' : ''; inner.style.opacity = q ? Math.max(0, 1 - q * 1.7).toFixed(3) : ''; }
    if (stage) { var so = Math.max(0, Math.min(1, 1 - Math.max(0, q - 0.55) * 2.4)); stage.style.opacity = so < 1 ? so.toFixed(3) : ''; }
  }

  function ease(x) { x = Math.max(0, Math.min(1, x)); return 1 - Math.pow(1 - x, 3); }
  function easeIO(x) { x = Math.max(0, Math.min(1, x)); return x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2; }
  function back(x) { x = Math.max(0, Math.min(1, x)); var c1 = 1.5, c3 = c1 + 1; return 1 + c3 * Math.pow(x - 1, 3) + c1 * Math.pow(x - 1, 2); }

  /* ---------- render loop: only while the hero is on screen ---------- */
  var visible = true, running = false, last = performance.now(), clock = 0, frames = 0, slow = 0, firstDone = false;
  if ('IntersectionObserver' in window) {
    new IntersectionObserver(function (en) { visible = en[0].isIntersecting; if (visible) { spS = -1; start(); } }, { rootMargin: '80px' }).observe(hero);
  }
  d.addEventListener('visibilitychange', function () { if (!d.hidden) start(); });
  var tmpV = new T.Vector3(), tmpM = new T.Matrix4();

  function frame(now) {
    running = false;
    if (!visible || d.hidden) return;
    if (waiting && firstDone && warm++ > 3) return;   // behind the brand intro: the scene is built and warm, then rests until 'su:enter'
    var dt = Math.min(0.05, (now - last) / 1000); last = now; clock += dt;
    if (frames < 90) { frames++; if (dt > 0.034) slow++; if (frames === 90 && slow > 45 && renderer.getPixelRatio() > 1) { renderer.setPixelRatio(1); layout(); } }
    if (!skip && (root.classList.contains('stall') || /#still/.test(location.hash))) skip = true;   // frame-starved: show the finished scene
    if (!skip && root.classList.contains('intro-done')) t0 -= dt * 2000;   // the page asked to wrap up: finish at 3x speed
    var it = skip ? 99 : (now - t0) / 1000;           // intro time
    if (it > 4) skip = true;
    U.uTime.value = clock;

    // scroll progress through the hero (0 at top, 1 when it has left)
    var sp;
    if (touch) {
      // a phone reports its scroll position late (about 10 times a second while it glides after a flick): AfScroll carries the
      // position forward between two reports, and the dive follows it through a short ease - never the raw, stepping number
      var spT = Math.max(0, Math.min(1, ((window.AfScroll ? window.AfScroll.get(now) : scrollY0) - heroTop) / heroH));
      spS = spS < 0 ? spT : spS + (spT - spS) * (1 - Math.exp(-dt / 0.07));
      if (Math.abs(spT - spS) < 0.0004) spS = spT;
      sp = spS;
      if (!SDA) exitStyles(sp);
    } else {
      var hr = hero.getBoundingClientRect(); sp = Math.max(0, Math.min(1, -hr.top / Math.max(1, hr.height)));
      hero.style.setProperty('--hx-p', sp.toFixed(4));
    }

    mx += (tx - mx) * 0.05; my += (ty - my) * 0.05;

    // map reveal and river
    U.uReveal.value = -9 + ease((it - 0.05) / 1.9) * 22;
    riverMat.uniforms.uDraw.value = easeIO((it - 0.5) / 1.6) * 1.02;
    var lit = Math.max(0, Math.min(1, (it - 0.9) / 1.5));
    townMat.uniforms.uLit.value = lit * 1.08;
    U.outline.opacity = 0.2 * ease((it - 0.6) / 1.2) * (1 - sp);
    if (litEl) { var nLit = Math.round(Math.max(0, Math.min(1, lit * 1.08)) * 26); if (litEl._n !== nLit) { litEl._n = nLit; litEl.textContent = nLit; } }

    // camera: a slow settle-in, parallax, and a dive on scroll
    var settle = 1 - ease(it / 2.6);
    camera.position.set(L.camPos[0] + mx * 0.45, L.camPos[1] + settle * 1.6 - my * 0.25 - sp * 1.6, L.camPos[2] + settle * 2.2 - sp * 3.2);
    camera.lookAt(L.look[0], L.look[1] + sp * 0.4, L.look[2]);
    U.uSrc.value.set(0, 0);

    // arcs
    var ap = back((it - 0.15) / 1.3);
    var s = L.scale * (0.72 + 0.28 * ap) * (1 + sp * 0.9);
    arcs.scale.setScalar(s);
    var bob = Math.sin(clock * 0.9) * 0.07;
    arcs.position.set(L.arcs[0], L.arcs[1] + bob + sp * 2.2 + (1 - ap) * -0.4, L.arcs[2] + sp * 3.5);
    arcSpin.rotation.set(-0.06 + my * 0.16 + sp * 0.5, Math.sin(clock * 0.38) * 0.26 + mx * 0.42 + (1 - ap) * -1.1 + sp * 1.6 - L.yaw * 0.25, Math.sin(clock * 0.5) * 0.025);
    arcs.updateMatrixWorld(true);
    arcParts.forEach(function (p) {
      var k = easeIO((it - p.start) / 0.75);
      var phi = (A1 + 0.32) - k * ((A1 + 0.32) - (A0 - 0.4));
      p.local.normal.set(-Math.sin(phi), Math.cos(phi), 0); p.local.constant = 0;
      p.plane.copy(p.local).applyMatrix4(p.mesh.matrixWorld);
      var on = k > 0 && k < 1;
      p.tip.material.opacity = on ? Math.sin(k * Math.PI) : 0;
      var pa = Math.max(A0, Math.min(A1, phi));
      p.tip.position.set(Math.cos(pa) * p.r, Math.sin(pa) * p.r, 0.18);
    });
    var pOn = POSTER ? 0 : ease((it - 1.6) / 0.8);
    pulses.forEach(function (q) {
      var ph = (clock * 0.32 + q.off) % 1, r = 1.45 + ph * (L.pulse || 1.5);
      q.mesh.scale.set(r, r, 1); q.mesh.material.opacity = pOn * Math.min(1, ph / 0.14) * Math.pow(1 - ph, 1.6) * 0.75 * (1 - sp);   // fades in, so the ring never pops at the loop
    });
    core.material.opacity = 0.55 * ease((it - 1.1) / 0.8) * (0.8 + 0.2 * Math.sin(clock * 2.4));
    shadow.position.set(arcs.position.x, 0.005, arcs.position.z + 0.15);
    shadow.material.opacity = ease((it - 0.4) / 1) * (1 - sp * 1.4) * (0.9 - bob * 1.5);
    shadow.scale.setScalar(s / L.scale);
    // the ripple source sits under the arcs, in map space
    tmpM.copy(mapG.matrixWorld).invert(); tmpV.set(arcs.position.x, 0, arcs.position.z).applyMatrix4(tmpM);
    U.uSrc.value.set(tmpV.x, tmpV.z);
    mapG.position.y = -sp * 0.6;

    world.updateMatrixWorld(true);
    renderer.render(scene, camera);

    // labels
    for (var i = 0; i < labels.length; i++) {
      var lb = labels[i];
      if (lb.kind === '5g') { lb.v.set(L.chip[0], L.chip[1], 0).applyMatrix4(arcSpin.matrixWorld); }
      else if (lb.town) { lb.v.set(lb.town[0], 0.05, lb.town[1]).applyMatrix4(mapG.matrixWorld); }
      lb.v.project(camera);
      var x = (lb.v.x * 0.5 + 0.5) * W, y = (-lb.v.y * 0.5 + 0.5) * H;
      var shown = lb.v.z < 1 && x > -40 && x < W + 40 && y > 0 && y < H && (lb.kind === '5g' ? it > 1.7 : lit * 1.08 > lb.ign + 0.04);
      if (lb.kind === '5g') { if (!lb.w) lb.w = lb.el.offsetWidth; if (L.chip[2]) x -= lb.w; x = Math.max(12, Math.min(W - lb.w - 12, x)); }
      var tf = 'translate3d(' + x.toFixed(1) + 'px,' + y.toFixed(1) + 'px,0)';
      if (lb.tf !== tf) { lb.tf = tf; lb.el.style.transform = tf; }
      if (lb.on !== shown) { lb.on = shown; lb.el.classList.toggle('on', shown); }
    }

    if (POSTER && clock > 1.2 && !window.__poster) { window.__poster = canvas.toDataURL('image/png'); }
    if (!firstDone) { firstDone = true; root.classList.add('hx-live'); root.classList.remove('hx-static'); window.__hx = true;
      window.__hxStat = function () { return { gl: canvas.width + 'x' + canvas.height, pr: +renderer.getPixelRatio().toFixed(2), aa: AA ? 1 : 0, sda: SDA ? 1 : 0, touch: touch ? 1 : 0 }; }; }
    start();
  }
  function start() { if (!running && visible && !d.hidden) { running = true; requestAnimationFrame(frame); } }
  start();
})();
