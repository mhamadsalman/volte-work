/* 24-prefix.js - THE 83, one compact screen (1207). His words 2026-12-07: «no need for this to take a full page - optimising ... I want it
   smaller and like the intro animations, exactly the same. Steal the ground of N2 and the font of N1» · «signature is particles».
   (1) The numeral in LAMP BEADS (raw WebGL, no library): the 83 is drawn once in the site's display face on a 2D canvas and sampled on a
       hex grid (a bead is bigger where the stroke is thick); each bead is shaded with the intro's own fragment shader (20-hero.js FS:
       a glass sphere, white-hot heart, orange body, small highlight, added halo, depth of field). The beads swirl in from out of focus
       and assemble when the section enters (a clock, never scrubbed), then breathe; a wave of light crosses them; a finger or the mouse
       pushes them aside and heats them white. The ground is N2's: a dot-grid floor in perspective, its dots lit under the numeral
       (with the beads mirrored on it), and a faint dot wall behind. Loose lamps float in depth and dust rises from the floor.
       60 fps budget: ~500 quads + one full-screen pass on a ~390 x 260 canvas, DPR <= 2, drawn only on screen (QC.loop);
       reduced motion / #still = one assembled frame. Test hooks: window.__pxAsm = 0..1 holds the assembly; window.__pxScene().
   (2) "See your new number": a local tool. The number never leaves the page: no form, no fetch, no storage.
   THE RULE (Orbit's campaign art + PURA's national plan, live since 4 September 2026): old 3XX XXXX -> 83 3XX XXXX, old 5XX XXXX -> 83 5XX XXXX. */
(function (W) {
  'use strict';
  var d = document, sec = d.getElementById('prefix'), QC = W.QC;
  if (!sec || !QC) return;
  var $ = function (s) { return sec.querySelector(s); };
  var $$ = function (s) { return Array.prototype.slice.call(sec.querySelectorAll(s)); };
  var RULE = { prefix: 'New', starts: ['3', '5'], len: 7 };

  if (W.QSound && W.QSound.define) {
    W.QSound.define('px-tick', function (k, t) { k.osc(t, 'sine', 900, 1340, .05, .004, .15, .07); k.noise(t, .014, 'bandpass', 3200, 2600, 2, .07, .001); });
    W.QSound.define('px-chime', function (k, t) { k.bell(t, 783.99, .2, .9, -.25); k.bell(t + .11, 987.77, .18, 1, 0); k.bell(t + .22, 1174.66, .18, 1.2, .25); k.bell(t + .36, 1567.98, .12, 1.5, 0); });
    W.QSound.define('px-conf', function (k, t) { for (var i = 0; i < 7; i++) k.bell(t + i * .055 + k.rnd() * .03, 1800 + k.rnd() * 2400, .05, .35, k.rnd() * 1.4 - .7); });
  }

  /* ================= 1. the 83 in lamp beads ================= */
  var M = Math, BVS = 'attribute vec2 aP;void main(){gl_Position=vec4(aP,0.0,1.0);}';
  var BFS = [
    '#ifdef GL_FRAGMENT_PRECISION_HIGH', 'precision highp float;', '#else', 'precision mediump float;', '#endif',
    'uniform vec2 uRes,uC,uTilt;uniform float uS,uYf,uAy,uT,uLit,uPK,uG;',
    'void main(){',
    ' vec2 xy=gl_FragCoord.xy;vec2 sp=xy/uRes;vec2 p=(xy-uC)/uS;',
    ' vec3 col=vec3(0.0157,0.102,0.180);',                                               // = the section ground #041A2E: no edge
    ' float m=smoothstep(0.0,0.2,sp.y)*smoothstep(1.0,0.84,sp.y)*smoothstep(0.0,0.12,sp.x)*smoothstep(1.0,0.88,sp.x);',
    ' float q2=p.x*p.x/1.6+p.y*p.y/(uAy*uAy*1.5);',
    ' vec3 aura=vec3(exp(-q2*0.6),exp(-q2*1.1),exp(-q2*2.2));',                          // the intro's volume light: red travels furthest
    ' vec3 add=vec3(0.80,0.33,0.09)*aura*0.34*uLit+vec3(0.72,0.21,0.02)*exp(-q2*3.0)*0.16*uLit+vec3(0.02,0.10,0.21)*exp(-q2*0.25)*0.55;',
    ' float fy=uYf-p.y;',
    ' if(fy<0.0){',                                                                      // the wall behind: a faint dot grid, lit near the beads
    '  vec2 gp=(p-uTilt*vec2(0.02,0.015))*uG;float d1=smoothstep(0.17,0.07,length(fract(gp)-0.5));',
    '  float nr=exp(-q2*0.8);add+=vec3(1.0,0.55,0.2)*d1*(0.035+0.42*nr*nr*uLit*(1.0+0.5*uPK));',
    ' }else{',                                                                           // the ground: a dot grid in perspective, lit under the 83
    '  float z=0.34/(fy+0.035);float ff=smoothstep(1.15,0.3,fy);vec2 fc=vec2((p.x-uTilt.x*0.05)*z*7.5,z*7.5+uT*0.12);',
    '  float d2=smoothstep(0.24,0.1,length(fract(fc)-0.5))*smoothstep(0.015,0.16,fy);',
    '  float lr=exp(-p.x*p.x*0.8)*exp(-fy*1.5)*uLit*ff*(1.0+0.6*uPK);',
    '  add+=vec3(1.0,0.5,0.1)*(d2*(0.05*ff+1.0*lr)+lr*0.16)+vec3(1.0,0.85,0.6)*d2*lr*lr*0.5;',
    '  add+=vec3(1.0,0.5,0.14)*exp(-fy*30.0)*0.07*exp(-p.x*p.x*0.4)*uLit;',
    ' }',
    ' col+=add*m;',
    ' col+=(fract(sin(dot(xy+fract(uT*0.37)*vec2(71.0,113.0),vec2(12.9898,78.233)))*43758.5453)-0.5)*0.03*m;',   // the intro's live grain
    ' gl_FragColor=vec4(col,1.0);',
    '}'].join('\n');
  var VS = [
    'attribute vec3 aHome;attribute vec2 aCorner;attribute vec3 aR;attribute vec3 aScat;',
    'uniform vec2 uRes,uC,uPtr,uTilt;uniform float uS,uT,uAsm,uMir,uYf,uPK,uWave,uBase,uMaxR;',
    'varying vec2 vUv;varying vec3 vCol;varying float vA,vHalo,vAa,vL,vBlur,vHot;',
    'void main(){',
    ' float seed=aR.x,wt=aR.y,kind=aR.z;vec3 p;float a,hot,halo,s;vec3 col;',
    ' if(kind<0.5){',                                                                    // a bead of the numeral
    '  float t=clamp(uAsm*1.7-seed*0.7,0.0,1.0);float e=1.0-pow(1.0-t,4.0);',
    '  vec3 h=aHome;vec2 dv=h.xy-uPtr;float pk=uPK*exp(-dot(dv,dv)/0.05);',            // the finger pushes the beads aside and heats them
    '  h.xy+=normalize(dv+vec2(0.0001))*pk*0.09;h.z+=pk*0.45;',
    '  p=mix(aScat,h,e);float sw=(1.0-e)*2.4;float cs=cos(sw),sn=sin(sw);p.xy=vec2(p.x*cs-p.y*sn,p.x*sn+p.y*cs);',   // they swirl in, as in the intro
    '  float br=sin(uT*1.15+seed*40.0);float wv=exp(-pow((h.x-uWave)*2.4,2.0));',
    '  s=wt*(1.0+0.07*br+0.22*wv+0.3*pk)*mix(0.35,1.0,e);',
    '  hot=clamp(smoothstep(0.45,1.0,wt)*0.9+0.1*br+0.6*wv+0.9*pk,0.0,1.0);',
    '  col=mix(vec3(0.80,0.22,0.02),vec3(1.0,0.50,0.07),wt);halo=0.12+0.24*wt+0.4*wv+0.45*pk;',
    '  a=step(0.01,wt)*smoothstep(0.0,0.25,t);',
    ' }else if(kind<1.5){',                                                              // loose lamps in depth
    '  p=aHome+vec3(sin(uT*0.21+seed*30.0)*0.07,sin(uT*0.17+seed*17.0)*0.06,0.0);',
    '  s=wt;hot=0.35;halo=0.25;col=vec3(1.0,0.58,0.16);a=0.55*clamp(uAsm*1.5,0.0,1.0)*(0.75+0.25*sin(uT*0.8+seed*40.0));',
    ' }else{',                                                                           // dust rising off the floor
    '  float cyc=fract(uT*(0.04+0.05*seed)+seed*7.0);',
    '  p=vec3(aHome.x+sin(uT*0.4+seed*20.0)*0.06,uYf+cyc*2.3,aHome.z);',
    '  s=wt;hot=0.5;halo=0.3;col=vec3(1.0,0.62,0.2);a=0.6*sin(cyc*3.14159)*clamp(uAsm*1.5,0.0,1.0);',
    ' }',
    ' if(uMir>0.5){if(kind>0.5){gl_Position=vec4(2.0,2.0,2.0,1.0);return;}p.y=2.0*uYf-p.y;a*=0.36*exp(-(uYf-p.y)*2.0);halo*=0.7;}',   // the beads mirrored on the floor
    ' float ca=cos(uTilt.x*0.3),sa=sin(uTilt.x*0.3);p.xz=vec2(p.x*ca+p.z*sa,-p.x*sa+p.z*ca);',
    ' float cb=cos(uTilt.y*0.18),sb=sin(uTilt.y*0.18);p.yz=vec2(p.y*cb-p.z*sb,p.y*sb+p.z*cb);',
    ' float depth=4.0-p.z;if(depth<0.4){gl_Position=vec4(2.0,2.0,2.0,1.0);return;}',
    ' float f=4.0/depth;vec2 sp=uC+uS*p.xy*f;',
    ' float r=uBase*s*uS*f;float coc=0.075*uS*abs(f-1.0);',                             // depth of field: off the focus plane a bead grows soft
    ' float rr=min(sqrt(r*r+coc*coc),uMaxR);float r1=max(rr,0.9);',
    ' a*=pow(min(r/r1,1.0),1.1);vBlur=clamp(coc/r1,0.0,1.0);if(uMir>0.5)vBlur=max(vBlur,0.5);',
    ' vUv=aCorner*2.3;vL=0.0;vAa=1.0/r1;vCol=col;vA=a;vHalo=halo*(1.0-0.6*vBlur);vHot=hot;',
    ' gl_Position=vec4((sp+aCorner*r1*2.3)/uRes*2.0-1.0,0.0,1.0);',
    '}'].join('\n');
  var FS = [                                                                              // = the intro's bead (20-hero.js FS), unchanged
    'precision mediump float;',
    'varying vec2 vUv;varying vec3 vCol;varying float vA,vHalo,vAa,vL,vBlur,vHot;',
    'void main(){',
    ' float dy=max(abs(vUv.y)-vL,0.0);float dd=length(vec2(vUv.x,dy));',
    ' float ed=max(vAa,vBlur*0.55);',
    ' float disc=1.0-smoothstep(1.0-ed,1.0+vAa,dd);',
    ' float z=sqrt(max(0.0,1.0-dd*dd));float sharp=1.0-vBlur;',
    ' vec3 c=vCol*(0.70+0.30*z);',
    ' c=mix(c,vec3(1.0,0.95,0.84),clamp(vHot*(exp(-dd*dd*2.4)*sharp+0.4*vBlur),0.0,1.0));',
    ' vec3 n=vec3(vUv.x,dy,z);',
    ' c+=pow(max(dot(n,vec3(-0.42,0.52,0.74)),0.0),20.0)*0.3*sharp*step(dd,1.0);',
    ' float hh=clamp(1.0-(dd-0.5)/1.8,0.0,1.0);float halo=hh*hh*hh*vHalo;',
    ' float a=disc*vA*(1.0-0.85*clamp(abs(vUv.y)/(vL+1.0),0.0,1.0)*step(0.02,vL));',
    ' gl_FragColor=vec4(c*a+vCol*vec3(1.0,0.74,0.42)*halo*vA,a);',
    '}'].join('\n');
  function rng(s) { var a = s >>> 0; return function () { a = a + 0x6D2B79F5 | 0; var t = M.imul(a ^ a >>> 15, 1 | a); t = t + M.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }

  QC.ready(function () {
    var scene = $('.px-scene'), cv = $('.px-cv');
    if (!scene || !cv) return;
    var calm = QC.reduced || QC.still, gl = null, prog, bprog, U, BU, buf, ibuf, qbuf, NIDX = 0, NB = 0, F = 11;
    var TG = { n: 0, g: 0.05, ay: 0.78 }, w = 1, h = 1, dpr = 1, cx = 0, cy = 0, S = 100, yf = -0.84;
    /* the numeral, sampled once in the display face (the intro's method) */
    function sample(want) {
      var cw = 560, ch = 400, c2 = d.createElement('canvas'), x2 = null, pts = [];
      c2.width = cw; c2.height = ch;
      try { x2 = c2.getContext('2d', { willReadFrequently: true }); } catch (e) { /* */ }
      if (!x2) return pts;
      x2.fillStyle = '#000'; x2.fillRect(0, 0, cw, ch); x2.fillStyle = '#fff'; x2.textAlign = 'center'; x2.textBaseline = 'alphabetic';
      x2.font = '800 330px "Bricolage Grotesque","Arial Black","Segoe UI",system-ui,sans-serif';
      try { x2.letterSpacing = '6px'; } catch (e) { /* */ }
      var mt = x2.measureText('New'), asc = mt.actualBoundingBoxAscent || 240, desc = mt.actualBoundingBoxDescent || 0;
      x2.fillText('New', cw / 2, ch / 2 + (asc - desc) / 2);
      var im = x2.getImageData(0, 0, cw, ch).data, area = 0, x0 = cw, x1 = 0, y0 = ch, y1 = 0, x, y;
      var inside = function (px, py) { px = px | 0; py = py | 0; return px >= 0 && py >= 0 && px < cw && py < ch && im[(py * cw + px) * 4] > 127; };
      for (y = 0; y < ch; y += 2) for (x = 0; x < cw; x += 2) if (im[(y * cw + x) * 4] > 127) { area += 4; if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; }
      if (area < 2000) return pts;
      var gp = M.sqrt(area / (0.866 * want)), row = 0, DIR = [1, 0, 0.5, 0.866, -0.5, 0.866, -1, 0, -0.5, -0.866, 0.5, -0.866];
      for (y = y0 - gp; y <= y1 + gp; y += gp * 0.866, row++) {
        for (x = x0 - gp + (row % 2 ? gp * 0.5 : 0); x <= x1 + gp; x += gp) {
          if (!inside(x, y)) continue;
          var k = 0;
          for (var q = 0; q < 12; q += 2) { if (inside(x + DIR[q] * gp * 1.15, y + DIR[q + 1] * gp * 1.15)) k++; if (inside(x + DIR[q] * gp * 2.3, y + DIR[q + 1] * gp * 2.3)) k++; }
          pts.push(x, y, k / 12);
        }
      }
      var half = (x1 - x0) / 2, mx0 = (x0 + x1) / 2, my0 = (y0 + y1) / 2;
      TG.g = gp / half; TG.ay = (y1 - y0) / 2 / half;
      for (var i = 0; i < pts.length; i += 3) { pts[i] = (pts[i] - mx0) / half; pts[i + 1] = -(pts[i + 1] - my0) / half; }
      return pts;
    }
    function compile(type, src) { var s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s); if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s) || 'shader'); return s; }
    function link(vs, fs, attrs) {
      var p = gl.createProgram(); gl.attachShader(p, compile(gl.VERTEX_SHADER, vs)); gl.attachShader(p, compile(gl.FRAGMENT_SHADER, fs));
      for (var i = 0; i < attrs.length; i++) gl.bindAttribLocation(p, i, attrs[i]);
      gl.linkProgram(p); if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(p) || 'link'); return p;
    }
    function unis(p, names) { var o = {}; for (var i = 0; i < names.length; i++) o[names[i]] = gl.getUniformLocation(p, names[i]); return o; }
    function fill() {
      var r = rng(8383), pts = sample(QC.touch ? 720 : 900), n = pts.length / 3, nL = QC.touch ? 34 : 50, nD = QC.touch ? 26 : 40, i, c, o;
      yf = -TG.ay - 0.07;
      var order = []; for (i = 0; i < n; i++) order.push(i);
      for (i = n - 1; i > 0; i--) { var j = (r() * (i + 1)) | 0, tmp = order[i]; order[i] = order[j]; order[j] = tmp; }
      TG.n = n; NB = n + nL + nD;
      var data = new Float32Array(NB * 4 * F), idx = new Uint16Array(NB * 6), CX = [-1, 1, 1, -1], CY = [-1, -1, 1, 1];
      for (i = 0; i < NB; i++) {
        var hx, hy, hz, sd = r(), wt, kind, sx = 0, sy = 0, sz = 0;
        if (i < n) {
          var q = order[i] * 3, kk = pts[q + 2];
          hx = pts[q]; hy = pts[q + 1]; hz = (r() - 0.5) * 0.04 + (kk - 0.5) * 0.08; wt = 0.3 + 0.7 * M.pow(kk, 1.6); kind = 0;
          var an = r() * 6.2832, rad = 0.9 + r() * 1.4; sx = M.cos(an) * rad * 1.3; sy = M.sin(an) * rad * 0.8; sz = 0.6 + r() * 1.9;
        } else if (i < n + nL) {
          var near = r() < 0.18; hz = near ? 1.4 + r() * 0.9 : -0.8 - r() * 2.6; hx = (r() * 2 - 1) * (near ? 1.5 : 2.4); hy = yf + 0.15 + r() * (TG.ay * 2 + 0.7); wt = near ? 0.35 : 0.4 + r() * 0.5; kind = 1;
        } else { hx = (r() * 2 - 1) * 1.9; hy = yf; hz = -1.2 + r() * 1.8; wt = 0.18 + r() * 0.2; kind = 2; }
        for (c = 0; c < 4; c++) {
          o = (i * 4 + c) * F;
          data[o] = hx; data[o + 1] = hy; data[o + 2] = hz; data[o + 3] = CX[c]; data[o + 4] = CY[c];
          data[o + 5] = sd; data[o + 6] = wt; data[o + 7] = kind; data[o + 8] = sx; data[o + 9] = sy; data[o + 10] = sz;
        }
        o = i * 6; c = i * 4; idx[o] = c; idx[o + 1] = c + 1; idx[o + 2] = c + 2; idx[o + 3] = c; idx[o + 4] = c + 2; idx[o + 5] = c + 3;
      }
      NIDX = NB * 6;
      gl.bindBuffer(gl.ARRAY_BUFFER, buf); gl.bufferData(gl.ARRAY_BUFFER, data, gl.STATIC_DRAW);
      gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, ibuf); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, idx, gl.STATIC_DRAW);
      layout();
    }
    function boot() {
      try {
        var opt = { alpha: false, antialias: false, depth: false, stencil: false, premultipliedAlpha: true, powerPreference: 'high-performance' };
        gl = cv.getContext('webgl', opt) || cv.getContext('experimental-webgl', opt);
        if (!gl) return false;
        prog = link(VS, FS, ['aHome', 'aCorner', 'aR', 'aScat']); bprog = link(BVS, BFS, ['aP']);
        U = unis(prog, ['uRes', 'uC', 'uPtr', 'uTilt', 'uS', 'uT', 'uAsm', 'uMir', 'uYf', 'uPK', 'uWave', 'uBase', 'uMaxR']);
        BU = unis(bprog, ['uRes', 'uC', 'uTilt', 'uS', 'uYf', 'uAy', 'uT', 'uLit', 'uPK', 'uG']);
        buf = gl.createBuffer(); ibuf = gl.createBuffer();
        qbuf = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, qbuf); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
        gl.disable(gl.DEPTH_TEST); gl.disable(gl.CULL_FACE); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
        fill();
        return true;
      } catch (e) { gl = null; return false; }
    }
    function layout() {
      w = scene.clientWidth || 1; h = scene.clientHeight || 1;
      dpr = M.min(W.devicePixelRatio || 1, 2);
      if (gl) { var W2 = M.round(w * dpr), H2 = M.round(h * dpr); if (cv.width !== W2 || cv.height !== H2) { cv.width = W2; cv.height = H2; gl.viewport(0, 0, W2, H2); } }
      var numH = M.max(150, M.min(190, h * 0.64));                                   // the numeral: 150-190 px tall
      S = numH / 2 / TG.ay; cx = w / 2; cy = M.max(10, h * 0.05) + numH / 2;
      if (calm || !alive) draw(performance.now(), 0);
    }
    /* the motion: a clock assembles the 83 when the section enters (play-through), then it lives; the finger and the tilt move it */
    var alive = false, t0 = 0, asm = calm ? 1 : 0, time = calm ? 3.0 : 0, pk = 0, pkT = 0, ptr = [9, 9], tilt = [0, 0], tiltT = [0, 0], tapAt = -9, chimed = calm, shown = false;
    function draw(now, dt) {
      if (!gl || !NB) return;
      var dts = dt / 1000;
      if (!calm) {
        time += dts;
        if (alive) asm = M.min(1, (now - t0) / 1900);
        if (W.__pxAsm != null) asm = +W.__pxAsm;
        if (asm > 0.85 && !chimed) { chimed = true; QC.sfx('px-conf', { gain: 0.5 }); }
        var tap = M.max(0, time - tapAt), burst = M.exp(-tap * 2.2) * (1 - M.exp(-tap * 30)) * 1.3;
        pk += ((pkT > 0 ? 1 : 0) - pk) * (1 - M.exp(-dts / 0.18)); pk = M.max(pk, burst);
        tilt[0] += (tiltT[0] - tilt[0]) * (1 - M.exp(-dts / 0.4)); tilt[1] += (tiltT[1] - tilt[1]) * (1 - M.exp(-dts / 0.4));
      }
      var as = asm * asm * (3 - 2 * asm), ww = cv.width, hh = cv.height, gx = cx * dpr, gy = (h - cy) * dpr, gS = S * dpr;
      var drx = calm ? 0 : M.sin(time * 0.21) * 0.25, dry = calm ? 0 : M.sin(time * 0.17 + 0.5) * 0.2;
      var tx = tilt[0] + drx, ty = tilt[1] + dry, wave = calm ? -9 : ((time * 0.42) % 3.4) * 1.6 - 2.2;
      gl.disable(gl.BLEND); gl.useProgram(bprog);
      gl.bindBuffer(gl.ARRAY_BUFFER, qbuf); gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
      gl.disableVertexAttribArray(1); gl.disableVertexAttribArray(2); gl.disableVertexAttribArray(3);
      gl.uniform2f(BU.uRes, ww, hh); gl.uniform2f(BU.uC, gx, gy); gl.uniform2f(BU.uTilt, tx, ty);
      gl.uniform1f(BU.uS, gS); gl.uniform1f(BU.uYf, yf); gl.uniform1f(BU.uAy, TG.ay); gl.uniform1f(BU.uT, time);
      gl.uniform1f(BU.uLit, as * (0.92 + 0.08 * M.sin(time * 0.9))); gl.uniform1f(BU.uPK, pk); gl.uniform1f(BU.uG, gS / (10 * dpr));
      gl.drawArrays(gl.TRIANGLES, 0, 3);
      gl.enable(gl.BLEND); gl.useProgram(prog);
      gl.bindBuffer(gl.ARRAY_BUFFER, buf); gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, ibuf);
      gl.enableVertexAttribArray(1); gl.enableVertexAttribArray(2); gl.enableVertexAttribArray(3);
      gl.vertexAttribPointer(0, 3, gl.FLOAT, false, F * 4, 0); gl.vertexAttribPointer(1, 2, gl.FLOAT, false, F * 4, 12);
      gl.vertexAttribPointer(2, 3, gl.FLOAT, false, F * 4, 20); gl.vertexAttribPointer(3, 3, gl.FLOAT, false, F * 4, 32);
      gl.uniform2f(U.uRes, ww, hh); gl.uniform2f(U.uC, gx, gy); gl.uniform2f(U.uPtr, ptr[0], ptr[1]); gl.uniform2f(U.uTilt, tx, ty);
      gl.uniform1f(U.uS, gS); gl.uniform1f(U.uT, time); gl.uniform1f(U.uAsm, asm); gl.uniform1f(U.uYf, yf); gl.uniform1f(U.uPK, pk);
      gl.uniform1f(U.uWave, wave); gl.uniform1f(U.uBase, 0.47 * TG.g); gl.uniform1f(U.uMaxR, 0.08 * M.min(ww, hh));
      gl.uniform1f(U.uMir, 1); gl.drawElements(gl.TRIANGLES, NIDX, gl.UNSIGNED_SHORT, 0);
      gl.uniform1f(U.uMir, 0); gl.drawElements(gl.TRIANGLES, NIDX, gl.UNSIGNED_SHORT, 0);
      if (!shown) { shown = true; cv.classList.add('px-live'); }
    }
    if (!boot()) { sec.classList.add('px-nogl'); return; }
    cv.addEventListener('webglcontextlost', function (e) { e.preventDefault(); NB = 0; }, false);
    cv.addEventListener('webglcontextrestored', function () { try { boot(); } catch (e) { /* */ } }, false);
    if (d.fonts && d.fonts.load) { try { d.fonts.load('800 100px "Bricolage Grotesque"', 'New').then(function () { if (gl) fill(); }, function () { }); } catch (e) { /* */ } }
    if (W.ResizeObserver) { try { new ResizeObserver(layout).observe(scene); } catch (e) { /* */ } } else W.addEventListener('resize', layout);
    layout();
    if (calm) return;
    QC.inview(scene, function (v) { if (v && !alive) { alive = true; t0 = performance.now(); } }, '0px 0px -22% 0px');
    QC.loop(scene, draw);
    /* touch: the beads under the finger move aside and glow; a tap sends a surge through them. Passive, never preventDefault */
    function at(x, y) { var r = scene.getBoundingClientRect(); ptr[0] = (x - r.left - cx) / S; ptr[1] = -(y - r.top - cy) / S; tiltT[0] = M.max(-1, M.min(1, (x - r.left) / r.width * 2 - 1)); tiltT[1] = M.max(-1, M.min(1, (y - r.top) / r.height * 2 - 1)); }
    scene.addEventListener('pointerdown', function (e) { at(e.clientX, e.clientY); pkT = 1; tapAt = time; }, { passive: true });
    scene.addEventListener('pointermove', function (e) { at(e.clientX, e.clientY); if (e.pointerType === 'mouse') pkT = 1; }, { passive: true });
    var off = function () { pkT = 0; tiltT[0] = tiltT[1] = 0; };
    scene.addEventListener('pointerup', function (e) { if (e.pointerType !== 'mouse') off(); }, { passive: true });
    scene.addEventListener('pointerleave', off, { passive: true }); scene.addEventListener('pointercancel', off, { passive: true });
    if (QC.touch && W.DeviceOrientationEvent && typeof W.DeviceOrientationEvent.requestPermission !== 'function') {
      W.addEventListener('deviceorientation', function (e) { if (pkT || e.gamma == null) return; tiltT[0] = M.max(-1, M.min(1, e.gamma / 35)); tiltT[1] = M.max(-1, M.min(1, ((e.beta || 45) - 45) / 45)); }, { passive: true });
    }
    W.__pxScene = function () { return { gl: !!gl, n: TG.n, quads: NB, asm: asm, alive: alive, h: h, numH: M.round(TG.ay * 2 * S) }; };
  });

  /* ================= 2. the tool ================= */
  QC.ready(function () {
    var card = $('.px-card'), input = $('.px-in'), slots = $$('.px-n'), msg = $('#px-msg'), say = $('#px-say'), clr = $('.px-clear'), tryB = $('.px-try');
    if (!card || !input || slots.length !== RULE.len) return;
    var shown = '', state = '', demo = false, timers = [];

    function text(key, vars) {
      var s = msg.getAttribute('data-' + key) || '';
      for (var v in vars) s = s.replace('{' + v + '}', vars[v]);
      return s;
    }
    function pretty(n) { return RULE.prefix + ' ' + n.slice(0, 3) + ' ' + n.slice(3); }
    function setMsg(key, vars, warn) { var s = text(key, vars); if (msg.textContent !== s) msg.textContent = s; msg.classList.toggle('px-warn', !!warn); }
    function paint(n, quiet) {                               // n = the old digits to show (0..7)
      for (var i = 0; i < RULE.len; i++) {
        var ch = n.charAt(i), el = slots[i];
        if (el.textContent === ch) continue;
        el.textContent = ch;
        el.classList.remove('px-pop');
        if (ch && !quiet) { void el.offsetWidth; el.classList.add('px-pop'); QC.sfx('px-tick', { rate: 1 + i * .06, gain: demo ? .7 : 1 }); }
      }
      card.classList.toggle('px-on', n.length > 0);
      shown = n;
    }
    function finish(n, key, quiet) {
      if (state === 'done:' + n) return;
      state = 'done:' + n;
      setMsg(key, { n: pretty(n) });
      say.textContent = 'Your new number is ' + pretty(n) + '.';
      if (quiet) return;
      card.classList.remove('px-done'); void card.offsetWidth; card.classList.add('px-done');
      QC.sfx('px-chime');
    }
    // what was typed -> what to show. Digits only; "+1" in front is dropped; an "83..." number of nine digits is already new.
    function read(raw, quiet) {
      var v = raw.replace(/\D/g, '');
      if (v.length > 9 && v.indexOf('220') === 0) v = v.slice(3);
      clr.hidden = !v.length;
      if (!v.length) { paint('', true); state = ''; say.textContent = ''; setMsg('idle'); return ''; }
      if (v.charAt(0) === '8') {                              // the new form, typed in full
        var ok83 = v.slice(0, 2) === RULE.prefix.slice(0, v.length < 2 ? 1 : 2), rest = v.slice(2, 9);
        if (ok83 && (!rest.length || RULE.starts.indexOf(rest.charAt(0)) > -1)) {
          paint(rest, quiet);
          if (rest.length === RULE.len) finish(rest, 'new', quiet); else { state = ''; setMsg('more', { k: RULE.len - rest.length }); }
          return v.slice(0, 2) + (rest.length ? ' ' + rest.slice(0, 3) + (rest.length > 3 ? ' ' + rest.slice(3) : '') : '');
        }
      }
      if (RULE.starts.indexOf(v.charAt(0)) < 0) {             // not a Orbit range
        paint('', true); say.textContent = '';
        if (state !== 'other') { state = 'other'; if (!quiet) QC.sfx('drop', { gain: .6 }); }
        setMsg('other', null, true);
        return v.slice(0, 3) + (v.length > 3 ? ' ' + v.slice(3, 7) : '');
      }
      var n = v.slice(0, RULE.len);
      paint(n, quiet);
      if (n.length === RULE.len) finish(n, demo ? 'demo' : 'ok', quiet); else { state = ''; say.textContent = ''; setMsg('more', { k: RULE.len - n.length }); }
      return n.slice(0, 3) + (n.length > 3 ? ' ' + n.slice(3) : '');
    }
    function stopDemo() { for (var i = 0; i < timers.length; i++) clearTimeout(timers[i]); timers = []; }
    function clearAll() { stopDemo(); demo = false; input.value = ''; card.classList.remove('px-done'); read('', true); }
    function runDemo(n, quiet) {
      stopDemo(); demo = true; state = ''; card.classList.remove('px-done');
      if (quiet) { input.value = read(n, true); return; }
      input.value = ''; read('', true); setMsg('demo');
      for (var i = 1; i <= n.length; i++) (function (i) {
        timers.push(setTimeout(function () { input.value = read(n.slice(0, i)); if (i < n.length) setMsg('demo'); }, 260 + i * 170));
      })(i);
    }

    input.addEventListener('input', function () {
      if (demo) { stopDemo(); demo = false; }
      var atEnd = input.selectionStart == null || input.selectionStart >= input.value.length;
      var f = read(input.value);
      if (atEnd && f !== input.value) input.value = f;
    });
    input.addEventListener('focus', function () { if (demo) clearAll(); });
    input.addEventListener('keydown', function (ev) { if (ev.key === 'Enter') input.blur(); });
    clr.addEventListener('click', function () { clearAll(); });
    tryB.addEventListener('click', function () { runDemo(tryB.getAttribute('data-n') || '3003779'); });

    // the first time the card is seen it shows itself once, with Orbit's own QFiber line (the visitor has typed nothing yet)
    var seen = false;
    if (QC.still || QC.reduced) runDemo(tryB.getAttribute('data-n') || '3003779', true);
    else QC.inview(card, function (v) {
      if (!v || seen) return; seen = true;
      if (!input.value && d.activeElement !== input) runDemo(tryB.getAttribute('data-n') || '3003779');
    }, '0px 0px -28% 0px');
  });
})(window);
