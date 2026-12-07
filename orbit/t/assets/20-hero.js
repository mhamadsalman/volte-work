/* 20-hero.js - THE ORB: Orbit's logo (a sphere of dots on latitude rings) alive.
   1. window.QOrb.mount(el, opts)  a small live orb for the header logo and the footer (Canvas 2D, 30 fps, only while on screen).
        opts: dots (about how many dots are drawn; default 400) · speed (turns; 1 = brisk, .35 = calm) · glow 0..1 (a painted
        core glow behind the dots: no per-frame cost) · rings (bool: signal rings) · interactive (bool: follows the pointer) ·
        mini (bool: the logo itself - front dots only, flat, crisp) · color (css colour, default #FA8D25).
        Returns { destroy() } or null.
   2. The hero (#top), rebuilt in 1206a as a LIT 3D SCENE: raw WebGL, no library. Beads lit by a white-hot core, depth of field,
      an outer shell, dust in depth, rays, signal rings, grain; one swipe flies the camera through the orb, the core's light takes
      the screen and the same beads come apart into drifting lamps that fall slowly down the screen (1207: the intro no longer
      lands on a full-screen 83; it hands over to whatever section follows it - the 83 is its own compact section, 24-prefix). Every bead is one quad in one static buffer;
      a frame costs the main thread two dozen uniforms and three draw calls. Progress comes from QC.play (P), drawing in QC.loop.
   The copy lives in parts/20-hero.html. */
(function (W) {
  'use strict';
  var d = document, M = Math, QC = W.QC;
  if (!QC) return;
  var TAU = M.PI * 2, clamp = QC.clamp, map = QC.map;
  function smooth(t) { return t * t * (3 - 2 * t); }
  function rng(s) { var a = s >>> 0; return function () { a = a + 0x6D2B79F5 | 0; var t = M.imul(a ^ a >>> 15, 1 | a); t = t + M.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }

  /* the logo's grid: latitude rings, the same angle between rings and between dots on a ring (the logo: 15 degrees, 11 rings x 24).
     thin 1: towards each pole the rings carry a half, then a quarter of the dots, so the poles never clot (2: only the last ring, a half).
     Returns [lat, lon, lat, lon ...]. */
  function grid(rings, seg, thin) {
    var out = [], st = M.PI / (rings + 1), h = (rings - 1) / 2;
    for (var k = -h; k <= h; k++) {
      var a = M.abs(k), n = !thin ? seg : thin === 2 ? (a > h - 1 ? seg / 2 : seg) : a > h - 2 ? seg / 4 : a > h - 4 ? seg / 2 : seg;
      for (var j = 0; j < n; j++) out.push(k * st, j * TAU / n);
    }
    out.push(M.PI / 2, 0, -M.PI / 2, 0);
    return out;
  }

  /* ================= QOrb.mount: the small orb (header logo, footer) ================= */
  function mount(el, o) {
    if (!el) return null;
    o = o || {};
    var cv = d.createElement('canvas'), ctx = null;
    try { ctx = cv.getContext('2d'); } catch (e) { /* */ }
    if (!ctx) return null;
    var mini = !!o.mini, want = M.max(40, +o.dots || 400), speed = o.speed == null ? 0.5 : +o.speed, glow = clamp(+o.glow || 0, 0, 1);
    var rings = !!o.rings, inter = !!o.interactive, color = o.color || '#FA8D25';
    var n = mini ? want * 2 : want;                             // mini draws the front half only
    var R = M.max(5, M.round(M.sqrt(n / 2))); if (R % 2 === 0) R -= 1;
    var G = grid(R, 2 * (R + 1), R > 13 ? 1 : 2), N = G.length / 2, step = M.PI / (R + 1);
    var cl = new Float32Array(N), sl = new Float32Array(N), lo = new Float32Array(N);
    for (var i = 0; i < N; i++) { cl[i] = M.cos(G[i * 2]); sl[i] = M.sin(G[i * 2]); lo[i] = G[i * 2 + 1]; }
    var base = 0.45 * M.sin(step);                               // the logo: the centre dot is .117 R on a 15 degree grid
    var tilt = mini ? 0 : 0.2, ct = M.cos(tilt), st = M.sin(tilt);
    cv.className = 'hero-orbcv'; cv.setAttribute('aria-hidden', 'true');
    cv.style.maxWidth = 'none';                                  // base.css caps a canvas at its parent's width; the header's slot is 8 px wider than the logo
    if (glow > 0) cv.style.backgroundImage = 'radial-gradient(circle at 50% 50%,rgba(255,150,40,' + (0.5 * glow).toFixed(3) + ') 0,rgba(242,101,41,' + (0.2 * glow).toFixed(3) + ') 28%,rgba(242,101,41,0) 60%)';
    el.appendChild(cv);
    var w = 0, h = 0, dpr = 1, ang = 0.0, last = 0, px = 0, py = 0, tx = 0, ty = 0, ringT = 0, dead = false;
    function size() {
      var cw = cv.clientWidth || el.clientWidth, ch = cv.clientHeight || el.clientHeight || cw;
      if (!cw) return;
      dpr = M.min(W.devicePixelRatio || 1, QC.touch ? 1.5 : 2);
      if (cw * dpr > 760) dpr = 760 / cw;                        // a big calm orb never needs more than this
      w = M.max(8, M.round(cw * dpr)); h = M.max(8, M.round(ch * dpr));
      if (cv.width !== w || cv.height !== h) { cv.width = w; cv.height = h; }
      last = 0;
    }
    function draw(now) {
      if (dead || !w) return;
      if (o.gate && last && !o.gate(now)) return;
      if (last && now - last < 30) return;                       // 30 fps is plenty for a small orb
      var dt = last ? M.min(0.1, (now - last) / 1000) : 0.033; last = now;
      ang += dt * speed * 0.42;
      if (inter) { px += (tx - px) * M.min(1, dt * 4); py += (ty - py) * M.min(1, dt * 4); }
      var a0 = ang + px * 0.8, tl = tilt + py * 0.4; if (inter) { ct = M.cos(tl); st = M.sin(tl); }
      var cx = w / 2, cy = h / 2, Rp = M.min(w, h) * (rings ? 0.34 : 0.455), x, y, z, yy, s, r, i;
      ctx.clearRect(0, 0, w, h);
      ctx.fillStyle = color;
      if (!mini) {                                               // the far side first: small, dim, seen through the sphere
        ctx.globalAlpha = 0.26; ctx.beginPath();
        for (i = 0; i < N; i++) {
          x = cl[i] * M.sin(lo[i] + a0); z = cl[i] * M.cos(lo[i] + a0); y = sl[i]; yy = y * ct - z * st; z = y * st + z * ct;
          if (z >= 0) continue;
          r = base * 0.24 * Rp; x = cx + x * Rp; y = cy - yy * Rp;
          ctx.moveTo(x + r, y); ctx.arc(x, y, r, 0, TAU);
        }
        ctx.fill();
      }
      ctx.globalAlpha = 1; ctx.beginPath();
      for (i = 0; i < N; i++) {
        x = cl[i] * M.sin(lo[i] + a0); z = cl[i] * M.cos(lo[i] + a0); y = sl[i]; yy = y * ct - z * st; z = y * st + z * ct;
        if (z < 0) continue;
        s = 1 - 0.78 * M.pow(M.sqrt(1 - z * z), 1.12);            // the logo: big where the sphere faces you, tiny at the rim
        r = M.max(0.35 * dpr, base * s * Rp); x = cx + x * Rp; y = cy - yy * Rp;
        ctx.moveTo(x + r, y); ctx.arc(x, y, r, 0, TAU);
      }
      ctx.fill();
      if (rings) {
        ringT += dt; ctx.lineWidth = M.max(1, dpr); ctx.strokeStyle = color;
        for (i = 0; i < 2; i++) {
          var k = ((ringT + i * 2.6) % 5.2) / 5.2;
          ctx.globalAlpha = 0.5 * (1 - k) * M.min(1, k * 8); ctx.beginPath(); ctx.arc(cx, cy, Rp * (1.04 + k * 0.4), 0, TAU); ctx.stroke();
        }
        ctx.globalAlpha = 1;
      }
    }
    size();
    var ro = null, mm = null;
    if (W.ResizeObserver) { try { ro = new ResizeObserver(size); ro.observe(el); } catch (e) { ro = null; } }
    if (inter && !QC.touch) { mm = function (e) { tx = e.clientX / (W.innerWidth || 1) - 0.5; ty = e.clientY / (W.innerHeight || 1) - 0.5; }; W.addEventListener('mousemove', mm, { passive: true }); }
    var lp = QC.loop(el, draw);
    if (QC.reduced || QC.still) { last = 0; draw(performance.now()); }
    return {
      canvas: cv,
      destroy: function () {
        dead = true; if (lp && lp.stop) lp.stop(); if (ro) ro.disconnect(); if (mm) W.removeEventListener('mousemove', mm);
        if (cv.parentNode) cv.parentNode.removeChild(cv);
      }
    };
  }
  W.QOrb = { mount: mount };

  /* ================= sound: three small warm moments ================= */
  if (W.QSound && W.QSound.define) {
    W.QSound.define('hero-dive', function (k, t) {                // soft rising air as the camera goes in
      k.noise(t, 1.5, 'bandpass', 240, 1900, 0.9, 0.15, 0.95, 0);
      k.osc(t, 'sine', 98, 196, 1.3, 0.6, 0.09, 0.8);
    });
    W.QSound.define('hero-bloom', function (k, t) {               // a warm low bloom and a soft bell as the light takes the screen
      k.osc(t, 'sine', 73.4, 110, 0.9, 0.25, 0.26, 1.7);
      k.osc(t, 'sine', 146.8, 220, 0.9, 0.3, 0.1, 1.4);
      k.noise(t, 1.1, 'lowpass', 480, 1400, 0.7, 0.09, 0.5, 0);
      k.bell(t + 0.32, 880, 0.2, 2.2, -0.1); k.bell(t + 0.5, 1318.5, 0.11, 2.4, 0.14);
    });
    W.QSound.define('hero-land', function (k, t) {                // the dots land as the 83: two small glass notes
      k.bell(t, 1174.7, 0.16, 1.6, -0.12); k.bell(t + 0.11, 1760, 0.12, 2.0, 0.12);
    });
  }

  /* ================= the hero: a lit 3D scene (raw WebGL, no library) =================
     One static buffer of quads, three kinds: 0 = the orb's beads (and, after the dive, the same beads as the 83), 1 = dust in depth,
     2 = a faint outer shell. The vertex shader turns, projects, sizes, focuses (a circle of confusion per bead: near and far go soft
     and large, the focus plane stays sharp) and assembles; the fragment shader lights each bead (a white-hot heart, an orange body,
     a small highlight, an added halo). The background pass paints the night, the core's volume light, the rays, the rings, the
     flash and the grain. No render targets, no post pass: the bloom is the halos and the background light (fill-rate safe on a phone). */
  var VS = [
    'attribute vec3 aPos;attribute vec2 aCorner;attribute vec3 aScat;attribute vec3 aMisc;attribute vec4 aTgt;',
    'uniform mat3 uRot,uRotF,uRot2;uniform vec2 uRes,uC,uPulse;',
    'uniform float uCam,uFocal,uAsm,uPass,uStreak,uBase,uDive,uForm,uFarA,uFocus,uCoc,uMaxR,uT;',
    'varying vec2 vUv;varying vec3 vCol;varying float vA,vHalo,vAa,vL,vBlur,vHot;',
    'void main(){',
    ' float kind=aMisc.y;vec3 w;float front=0.0,facing=1.0,e=1.0,tin=1.0;',
    ' vUv=vec2(0.0);vCol=vec3(0.0);vA=0.0;vHalo=0.0;vAa=1.0;vL=0.0;vBlur=0.0;vHot=0.0;',
    ' if(kind<0.5){',
    '  float t=clamp(uAsm*1.6-aMisc.x*0.6,0.0,1.0);e=1.0-pow(1.0-t,4.0);tin=smoothstep(0.0,0.3,t);',
    '  vec3 hm;vec3 sc;',
    '  if(uForm<0.5){',
    '   hm=uRot*aPos;sc=vec3(hm.xy*aScat.x+aScat.yz*1.3,hm.z*0.45-1.0-aScat.y);',
    '   facing=(hm.z*uCam-1.0)/length(vec3(hm.xy,uCam-hm.z));front=step(0.0,facing);',
    '  }else{',
    '   hm=uRot*aTgt.xyz;hm.y=mod(hm.y+2.6-uT*(0.045+0.06*fract(aMisc.x*7.0)),5.2)-2.6;hm.x+=sin(uT*0.27+aMisc.x*30.0)*0.05;',   // the lamps drift down
    '   sc=vec3(hm.xy*(0.35+aScat.x*0.3)+aScat.yz*1.5,0.9+aScat.x*0.4+aScat.y*0.8);front=1.0;',
    '  }',
    '  w=mix(sc,hm,e);',
    '  float sw=(1.0-e)*2.6*(1.0-0.55*uForm);float cs=cos(sw),sn=sin(sw);w.xy=vec2(w.x*cs-w.y*sn,w.x*sn+w.y*cs);',
    '  if(abs(front-uPass)>0.5){gl_Position=vec4(2.0,2.0,2.0,1.0);return;}',
    ' }else if(kind<1.5){',
    '  w=uRotF*aPos;w.y+=sin(uT*0.13+aMisc.x*41.0)*0.06;w.x+=cos(uT*0.09+aMisc.x*23.0)*0.05;',
    '  if(abs(step(1.05,w.z)-uPass)>0.5){gl_Position=vec4(2.0,2.0,2.0,1.0);return;}',
    ' }else{',
    '  w=uRot2*aPos;',
    '  float fr=step(0.0,(w.z*uCam-2.0)/length(vec3(w.xy,uCam-w.z)));',
    '  if(abs(fr-uPass)>0.5||uForm>0.5){gl_Position=vec4(2.0,2.0,2.0,1.0);return;}',
    ' }',
    ' float depth=uCam-w.z;',
    ' if(depth<0.05){gl_Position=vec4(2.0,2.0,2.0,1.0);return;}',
    ' float inv=1.0/depth;float s;float a;float halo;float hot;vec3 col;',
    ' if(kind<0.5){',
    '  if(uForm<0.5){',
    '   float rho=sqrt(max(0.0,1.0-facing*facing));',
    '   float sF=1.0-0.76*pow(rho,1.12);',                          // the logo: size falls with the distance from the middle
    '   float sB=mix(0.34,0.92,uDive);',
    '   s=mix(sB,sF,front);',
    '   float pu=(exp(-pow((rho-uPulse.x)*5.0,2.0))+exp(-pow((rho-uPulse.y)*5.0,2.0)))*front;',
    '   s*=1.0+0.2*pu;',
    '   a=mix(0.62,1.0,front);',
    '   hot=front*clamp(pow(1.0-rho,1.5)*0.95+0.6*pu,0.0,1.0)+(1.0-front)*0.25*uDive;',   // the core shines through the middle beads
    '   col=mix(vec3(0.60,0.19,0.03),mix(vec3(0.90,0.33,0.05),vec3(1.0,0.56,0.10),1.0-rho),front);',
    '   col=mix(col,vec3(1.0,0.62,0.16),uDive*(1.0-front));',
    '   halo=mix(0.10+0.3*uDive,0.08+0.34*(1.0-rho)+0.45*pu,front);',
    '  }else{',
    '   float pu=exp(-pow((aTgt.x-uPulse.x)*2.2,2.0));',
    '   s=aTgt.w*(1.0+0.22*pu)*(0.9+0.1*sin(uT*1.3+aMisc.x*50.0));a=step(0.01,aTgt.w)*smoothstep(2.6,1.9,abs(w.y));',
    '   hot=clamp(smoothstep(0.35,0.8,aTgt.w)*0.9+0.6*pu,0.0,1.0);',
    '   col=mix(vec3(0.80,0.22,0.02),vec3(1.0,0.50,0.07),aTgt.w);',
    '   halo=0.05+0.12*aTgt.w+0.35*pu;',
    '  }',
    '  s*=mix(0.3,1.0,e);a*=tin;',
    ' }else if(kind<1.5){',
    '  float tw=fract(aMisc.x*37.0);',
    '  s=aMisc.z;a=uFarA*(0.3+0.5*tw);',
    '  col=mix(vec3(0.42,0.64,0.95),vec3(1.0,0.60,0.2),step(0.42,tw));halo=0.22;hot=0.35;',
    ' }else{',
    '  s=aMisc.z;a=uFarA*(0.25+0.3*sin(uT*0.8+aMisc.x*40.0))*(1.0-uDive);',
    '  col=vec3(1.0,0.74,0.42);halo=0.35;hot=0.7;',
    ' }',
    ' vec2 sp=uC+uFocal*w.xy*inv;',
    ' a*=smoothstep(0.05,0.4,depth);',
    ' float r=uBase*s*uFocal*inv;',
    ' float coc=uCoc*uFocal*abs(inv-1.0/uFocus);',                // depth of field: out of the focus plane a bead grows soft
    ' float rr=min(sqrt(r*r+coc*coc),uMaxR);',
    ' float r1=max(rr,0.9);',
    ' a*=pow(min(r/r1,1.0),1.25);',
    ' vBlur=clamp(coc/r1,0.0,1.0);',
    ' vec2 dir=sp-uC;float dl=length(dir);dir=dl>0.5?dir/dl:vec2(0.0,1.0);',
    ' float L=min(dl*uStreak*inv,r1*9.0)/r1*0.5;',              // the dive: a bead smears along its own path past the camera
    ' a/=1.0+L*0.12;',
    ' vec2 pp=vec2(-dir.y,dir.x);',
    ' vec2 off=pp*aCorner.x*r1*2.3+dir*aCorner.y*r1*(2.3+L);',
    ' vUv=vec2(aCorner.x*2.3,aCorner.y*(2.3+L));vL=L;vAa=1.0/r1;vCol=col;vA=a;vHalo=halo*(1.0-0.6*vBlur);vHot=hot;',
    ' gl_Position=vec4((sp+off)/uRes*2.0-1.0,0.0,1.0);',
    '}'].join('\n');
  var FS = [
    'precision mediump float;',
    'varying vec2 vUv;varying vec3 vCol;varying float vA,vHalo,vAa,vL,vBlur,vHot;',
    'void main(){',
    ' float dy=max(abs(vUv.y)-vL,0.0);float dd=length(vec2(vUv.x,dy));',
    ' float ed=max(vAa,vBlur*0.55);',
    ' float disc=1.0-smoothstep(1.0-ed,1.0+vAa,dd);',            // in focus: one pixel of edge · out of focus: a soft disc
    ' float z=sqrt(max(0.0,1.0-dd*dd));float sharp=1.0-vBlur;',
    ' vec3 c=vCol*(0.70+0.30*z);',                                // a bead, darker towards its rim
    ' c=mix(c,vec3(1.0,0.95,0.84),clamp(vHot*(exp(-dd*dd*2.4)*sharp+0.4*vBlur),0.0,1.0));',   // the white-hot heart
    ' vec3 n=vec3(vUv.x,dy,z);',
    ' c+=pow(max(dot(n,vec3(-0.42,0.52,0.74)),0.0),20.0)*0.3*sharp*step(dd,1.0);',             // a small highlight: the bead is glass
    ' float hh=clamp(1.0-(dd-0.5)/1.8,0.0,1.0);float halo=hh*hh*hh*vHalo;',
    ' float a=disc*vA*(1.0-0.85*clamp(abs(vUv.y)/(vL+1.0),0.0,1.0)*step(0.02,vL));',          // a streak fades towards its two ends
    ' gl_FragColor=vec4(c*a+vCol*vec3(1.0,0.74,0.42)*halo*vA,a);',                            // the halo is added light (alpha 0)
    '}'].join('\n');
  var BVS = 'attribute vec2 aP;void main(){gl_Position=vec4(aP,0.0,1.0);}';
  var BFS = [
    '#ifdef GL_FRAGMENT_PRECISION_HIGH',
    'precision highp float;',
    '#else',
    'precision mediump float;',
    '#endif',
    'uniform vec2 uRes,uC,uFC;uniform vec4 uRing;uniform vec3 uFlash;',
    'uniform float uRs,uGc,uGlow,uLift,uNight,uPx,uT,uRay,uEndK,uEr;',
    'void main(){',
    ' vec2 xy=gl_FragCoord.xy;vec2 uv=xy/uRes;',
    ' float g=1.0-uv.y;',
    ' vec3 col=mix(vec3(0.004,0.075,0.135),vec3(0.018,0.205,0.355),g*g*(3.0-2.0*g));',  // the night: deep at the top, #053961 at the foot
    ' vec2 dv=xy-uC;float dist=length(dv);float dn=dist/uRs;',
    ' col+=vec3(0.016,0.10,0.21)*exp(-dn*dn*0.24)*uLift;',                              // the air lifts behind the orb
    ' vec3 aura=vec3(exp(-dn*dn*0.5),exp(-dn*dn*0.9),exp(-dn*dn*1.8));',                // the core\'s volume light: red travels furthest
    ' col+=vec3(0.80,0.33,0.09)*aura*0.36*uGlow;',
    ' float body=1.0-smoothstep(0.0,1.04,dn);',
    ' col+=vec3(0.72,0.21,0.02)*body*body*0.34*uGlow;',                                 // warm light held inside the sphere
    ' float ang=atan(dv.y,dv.x);',
    ' float ry=sin(ang*7.0+uT*0.11)+sin(ang*13.0-uT*0.07+1.7)+sin(ang*3.0+uT*0.05+0.6);',
    ' ry=smoothstep(0.4,2.7,ry);',
    ' col+=vec3(1.0,0.56,0.2)*ry*exp(-dn*0.9)*smoothstep(0.2,1.0,dn)*0.26*uRay*uGlow;', // a fan of rays leaving the orb
    ' float dc=dist/uGc;',
    ' col+=vec3(1.0,0.48,0.08)*exp(-dc*dc*0.32)*0.5*uGlow;',
    ' col=mix(col,vec3(1.0,0.95,0.84),min(1.0,exp(-dc*dc*1.5)*uGlow));',                // the white-hot core
    ' float w=1.25*uPx;',
    ' float b1=(dist-uRing.x*uRs)/w,b2=(dist-uRing.z*uRs)/w;',
    ' col+=vec3(1.0,0.60,0.2)*min(1.0,exp(-b1*b1)*uRing.y+exp(-b2*b2)*uRing.w);',       // signal rings leaving the orb
    ' if(uEndK>0.0){vec2 e=(xy-uFC)/uEr;float ee=dot(e,e);',
    '  col+=(vec3(0.85,0.33,0.06)*exp(-ee*1.5)*0.30+vec3(0.02,0.10,0.21)*exp(-ee*0.3)*0.6)*uEndK;}',   // the light behind the 83
    ' vec2 v=uv-0.5;col*=(1.0-dot(v,v)*0.95)*uNight;',                                  // vignette
    ' if(uFlash.z>0.0){',                                                               // the core\'s light takes the screen
    '  float m=smoothstep(uFlash.x+uFlash.y,uFlash.x-uFlash.y,dist);',
    '  float f2=uFlash.z*uFlash.z;',
    '  vec3 lc=mix(vec3(1.0,0.60,0.18),vec3(1.0,0.96,0.86),smoothstep(uFlash.x,uFlash.x*0.3,dist));',
    '  lc=mix(vec3(0.93,0.36,0.05),lc,f2);',
    '  float rim=(dist-uFlash.x)/(uFlash.y*1.3);',
    '  col=mix(col,lc,m*mix(uFlash.z*0.8,1.0,f2)*step(0.001,uFlash.z))+vec3(1.0,0.58,0.2)*exp(-rim*rim)*0.35*uFlash.z;',
    ' }',
    ' col+=(fract(sin(dot(xy+fract(uT*0.37)*vec2(71.0,113.0),vec2(12.9898,78.233)))*43758.5453)-0.5)*0.034;',   // film grain, alive
    ' gl_FragColor=vec4(col,1.0);',
    '}'].join('\n');

  function hero() {
    var sec = d.getElementById('top');
    if (!sec || !sec.classList.contains('hero')) return;
    var stage = sec.querySelector('.pin-stage'), safe = sec.querySelector('.pin-safe'), cv = sec.querySelector('.hero-cv');
    var words = sec.querySelector('.hero-words'), g1 = sec.querySelector('.hero-g1'), g2 = sec.querySelector('.hero-g2'), scrim = sec.querySelector('.hero-scrim');
    var fb = sec.querySelector('.hero-fb'), endL = sec.querySelector('.hero-end');
    if (!stage || !safe) return;
    var calm = QC.reduced, P = 0, nz = null, busy = 0, NUDGE = 0.15, EDGE = 84;   // nz = the running nudge · busy: 1 nudge, 2 the site opens itself, 3 settling on the landed frame · EDGE = px of the next section in sight at rest

    /* ---- the DOM side: transform and opacity, written only when they change; states switch at thresholds ---- */
    var memo = {};
    function put(key, el, tf, op) {
      if (!el) return;
      var v = tf + '|' + op; if (memo[key] === v) return; memo[key] = v;
      el.style.transform = tf; el.style.opacity = op;
    }
    var gone = false, landed = false, moved = false, armDive = true, armBloom = true, armLand = true;
    function dom(p) {
      var a = QC.ease.inOut(map(p, 0, 0.2)), b = QC.ease.inOut(map(p, 0, 0.15));
      put('g1', g1, 'translate3d(0,' + (-84 * a).toFixed(1) + 'px,0)', (1 - map(p, 0.03, 0.17)).toFixed(3));
      put('g2', g2, 'translate3d(0,' + (-44 * b).toFixed(1) + 'px,0)', (1 - map(p, 0.01, 0.12)).toFixed(3));
      if (scrim) { var so = (1 - map(p, 0, 0.1)).toFixed(3); if (memo.scrim !== so) { memo.scrim = so; scrim.style.opacity = so; } }
      var mv = p > 0.004; if (mv && !moved) { moved = true; sec.classList.add('hero-moved'); }      // the scroll cue leaves on the first move, for good
      var gn = p > 0.2; if (gn !== gone) { gone = gn; sec.classList.toggle('hero-gone', gn); }
      var ld = p > 0.74; if (ld !== landed) { landed = ld; sec.classList.toggle('hero-landed', ld); }   // the 83's words: CSS brings them in, staggered
      if (!glOK && endL) { var eo = smooth(map(p, 0.46, 0.76)).toFixed(3); if (memo.end !== eo) { memo.end = eo; endL.style.opacity = eo; } }
      /* sound: once per pass, re-armed only well behind the moment */
      if (p > 0.16 && armDive) { armDive = false; if (p < 0.4) QC.sfx('hero-dive'); } else if (p < 0.08) armDive = true;
      if (p > 0.4 && armBloom) { armBloom = false; if (p < 0.7) QC.sfx('hero-bloom'); } else if (p < 0.3) armBloom = true;
      if (p > 0.86 && armLand) { armLand = false; if (p < 0.99) QC.sfx('hero-land'); } else if (p < 0.6) armLand = true;
    }

    /* ---- the picture: sizes read on resize only ---- */
    var sw = 1, sh = 1, safeH = 1, dpr = 1, cx0 = 0, cy0 = 0, Rpx = 100, wide = false, glOK = false;
    var mq = W.matchMedia ? W.matchMedia('(min-width:700px) and (min-aspect-ratio:1/1)') : null;
    function layout() {
      sw = stage.clientWidth || 1; sh = stage.clientHeight || 1; safeH = safe.clientHeight || sh;
      wide = !!(mq && mq.matches);
      if (wide) { Rpx = M.min(0.38 * safeH, 0.24 * sw); cx0 = sw * 0.735; cy0 = safeH * 0.52; }
      else {                                                     // phone: the orb fills what the words leave; its foot slips behind the title (the scrim)
        var top = words ? words.offsetTop : safeH * 0.6, hd = 54, av = M.max(140, top - hd + 26);
        Rpx = M.min(0.47 * sw, 0.6 * av); cx0 = sw / 2; cy0 = hd + M.max(Rpx, av * 0.5) - 4;
      }
      dpr = M.min(W.devicePixelRatio || 1, QC.touch ? 1.5 : 2);
      var cap = M.sqrt(4.2e6 / (sw * sh)); if (dpr > cap) dpr = cap;
      if (glOK) {
        var w = M.round(sw * dpr), h = M.round(sh * dpr);
        if (cv.width !== w || cv.height !== h) { cv.width = w; cv.height = h; gl.viewport(0, 0, w, h); }
      } else if (fb) {
        var s = Rpx * 2.3; fb.style.width = fb.style.height = s + 'px'; fb.style.left = (cx0 - s / 2) + 'px'; fb.style.top = (cy0 - s / 2) + 'px';
      }
    }

    /* ---- the end: the orb's own beads as drifting lamps in depth (far behind to near the lens); the rest go dark. The vertex shader
            lets them fall slowly and wraps them out of sight, so the end frame is always alive and never a full stop ---- */
    var TG = { n: 0 };
    function targets(count) {
      var out = new Float32Array(count * 4), r = rng(8383), keep = M.min(count, QC.touch ? 240 : 360), i;
      for (i = 0; i < count; i++) {
        var z = -2.3 + r() * 3.5;
        out[i * 4] = (r() * 2 - 1) * (1.15 + M.max(0, -z) * 0.5); out[i * 4 + 1] = (r() * 2 - 1) * 2.6; out[i * 4 + 2] = z;
        out[i * 4 + 3] = i < keep ? 0.3 + 0.6 * M.pow(r(), 2.2) : 0;
      }
      TG.n = keep;
      return out;
    }

    /* ---- WebGL ---- */
    var gl = null, prog = null, bprog = null, U = {}, BU = {}, buf = null, ibuf = null, qbuf = null, NIDX = 0, data = null, nO = 0, F = 15;
    var CZ0 = 3.7, BASE = 0.0415;
    function compile(type, src) { var s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s); if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s) || 'shader'); return s; }
    function link(vs, fs, attrs) {
      var p = gl.createProgram(); gl.attachShader(p, compile(gl.VERTEX_SHADER, vs)); gl.attachShader(p, compile(gl.FRAGMENT_SHADER, fs));
      for (var i = 0; i < attrs.length; i++) gl.bindAttribLocation(p, i, attrs[i]);
      gl.linkProgram(p); if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(p) || 'link'); return p;
    }
    function unis(p, names) { var o = {}; for (var i = 0; i < names.length; i++) o[names[i]] = gl.getUniformLocation(p, names[i]); return o; }
    function fillTargets() {
      var T = targets(nO), i, c, o;
      for (i = 0; i < nO; i++) for (c = 0; c < 4; c++) { o = (i * 4 + c) * F + 11; data[o] = T[i * 4]; data[o + 1] = T[i * 4 + 1]; data[o + 2] = T[i * 4 + 2]; data[o + 3] = T[i * 4 + 3]; }
      if (buf) { gl.bindBuffer(gl.ARRAY_BUFFER, buf); gl.bufferData(gl.ARRAY_BUFFER, data, gl.STATIC_DRAW); }
    }
    function build() {
      var r = rng(20091), G = grid(29, 60, 1), nF = QC.touch ? 230 : 380, nS = QC.touch ? 170 : 260, N, i, c, o;
      nO = G.length / 2; N = nO + nF + nS;
      data = new Float32Array(N * 4 * F); var idx = new Uint16Array(N * 6), CX = [-1, 1, 1, -1], CY = [-1, -1, 1, 1];
      for (i = 0; i < N; i++) {
        var x, y, z, s0, s1, s2, m0, m1, m2;
        if (i < nO) {
          var lat = G[i * 2], lon = G[i * 2 + 1];
          x = M.cos(lat) * M.sin(lon); y = M.sin(lat); z = M.cos(lat) * M.cos(lon);
          s0 = 2.2 + r() * 4.2; s1 = r() * 2 - 1; s2 = r() * 2 - 1;
          m0 = clamp(0.55 * M.abs(lat) / (M.PI / 2) + 0.45 * r(), 0, 1); m1 = 0; m2 = 1;      // the equator gathers first, the poles last
        } else if (i < nO + nF) {                                  // dust in depth: far behind the orb, beside it, and a few close to the lens
          do { z = r() < 0.16 ? 1.2 + r() * 1.5 : -0.4 - r() * 8; var sp = (CZ0 - z); x = (r() * 2 - 1) * sp * 0.95; y = (r() * 2 - 1) * sp * 0.8; } while (x * x + y * y + z * z < 3.4);
          s0 = s1 = s2 = 0; m0 = r(); m1 = 1; m2 = z > 1 ? 0.1 + r() * 0.14 : 0.22 + r() * 0.42;
        } else {                                                   // the outer shell: a faint second sphere of small lamps
          var u = r() * 2 - 1, th = r() * TAU, q = M.sqrt(1 - u * u), R2 = 1.36 + r() * 0.12;
          x = q * M.cos(th) * R2; y = u * R2; z = q * M.sin(th) * R2;
          s0 = s1 = s2 = 0; m0 = r(); m1 = 2; m2 = 0.14 + r() * 0.16;
        }
        for (c = 0; c < 4; c++) {
          o = (i * 4 + c) * F;
          data[o] = x; data[o + 1] = y; data[o + 2] = z; data[o + 3] = CX[c]; data[o + 4] = CY[c];
          data[o + 5] = s0; data[o + 6] = s1; data[o + 7] = s2; data[o + 8] = m0; data[o + 9] = m1; data[o + 10] = m2;
        }
        o = i * 6; c = i * 4; idx[o] = c; idx[o + 1] = c + 1; idx[o + 2] = c + 2; idx[o + 3] = c; idx[o + 4] = c + 2; idx[o + 5] = c + 3;
      }
      NIDX = N * 6;
      prog = link(VS, FS, ['aPos', 'aCorner', 'aScat', 'aMisc', 'aTgt']);
      bprog = link(BVS, BFS, ['aP']);
      U = unis(prog, ['uRot', 'uRotF', 'uRot2', 'uRes', 'uC', 'uPulse', 'uCam', 'uFocal', 'uAsm', 'uPass', 'uStreak', 'uBase', 'uDive', 'uForm', 'uFarA', 'uFocus', 'uCoc', 'uMaxR', 'uT']);
      BU = unis(bprog, ['uRes', 'uC', 'uFC', 'uRing', 'uFlash', 'uRs', 'uGc', 'uGlow', 'uLift', 'uNight', 'uPx', 'uT', 'uRay', 'uEndK', 'uEr']);
      buf = gl.createBuffer(); ibuf = gl.createBuffer();
      fillTargets();
      gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, ibuf); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, idx, gl.STATIC_DRAW);
      qbuf = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, qbuf); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
      gl.disable(gl.DEPTH_TEST); gl.disable(gl.CULL_FACE);
      gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
    }
    function startGL() {
      try {
        var opt = { alpha: false, antialias: false, depth: false, stencil: false, premultipliedAlpha: true, powerPreference: 'high-performance' };
        gl = cv.getContext('webgl', opt) || cv.getContext('experimental-webgl', opt);
        if (!gl) return false;
        build();
        return true;
      } catch (e) { gl = null; return false; }
    }

    /* ---- the motion ---- */
    var asm = (QC.still || calm) ? 1 : 0, spin = 0.35, yaw = 0, yawT = 0, vel = 0, time = 0, pulseT = -1.2, lastCz = CZ0, streak = 0, shown = false;
    var touching = false, lx = 0, lt = 0, mxs = 0, mys = 0, mx = 0, my = 0;
    var ROT = new Float32Array(9), ROTF = new Float32Array(9), ROT2 = new Float32Array(9);
    function rot(out, ya, pi, ro) {                              // Rz(ro) * Rx(pi) * Ry(ya), column-major
      var c = M.cos(ya), s = M.sin(ya), cb = M.cos(pi), sb = M.sin(pi), cr = M.cos(ro), sr = M.sin(ro);
      var a0 = c, a1 = sb * s, a2 = -cb * s, b0 = 0, b1 = cb, b2 = sb, c0 = s, c1 = -sb * c, c2 = cb * c;
      out[0] = cr * a0 - sr * a1; out[1] = sr * a0 + cr * a1; out[2] = a2;
      out[3] = cr * b0 - sr * b1; out[4] = sr * b0 + cr * b1; out[5] = b2;
      out[6] = cr * c0 - sr * c1; out[7] = sr * c0 + cr * c1; out[8] = c2;
    }
    function frame(now, dt) {
      if (!glOK || sw < 2) return;
      var dts = dt / 1000, p = P;
      if (W.__heroP != null) { p = +W.__heroP; dom(p); }           // a test hook: hold the scene at any moment
      else if (nz) p = M.max(p, nudgeVal(now));                    // THE NUDGE: the scene leans into its own fly-through and comes back (the words stay)
      time += dts;
      if (asm < 1) asm = M.min(1, asm + dts / 1.7); else pulseT += dts;
      var form = p >= 0.5 ? 1 : 0;
      /* turning: its own slow spin + the finger / the mouse, with inertia; the camera drifts a little on its own */
      if (!calm) spin += dts * 0.13;
      if (!touching) { yawT += vel * dts; vel *= M.exp(-dts / 0.75); }
      yaw += (yawT - yaw) * (1 - M.exp(-dts / 0.14));
      mxs += (mx - mxs) * (1 - M.exp(-dts / 0.35)); mys += (my - mys) * (1 - M.exp(-dts / 0.35));
      var dive = smooth(map(p, 0.1, 0.44)), free = 1 - smooth(map(p, 0.05, 0.4));
      var drx = calm ? 0 : M.sin(time * 0.21) * 0.035 + M.sin(time * 0.13 + 1.2) * 0.02, dry = calm ? 0 : M.sin(time * 0.17 + 0.5) * 0.028;
      var w = cv.width, h = cv.height, as = smooth(asm);
      var cx = ((form ? sw / 2 : cx0) + (mxs * 18 + drx * 160) * (form ? 0.5 : free)) * dpr, cy = (sh - ((form ? sh * 0.5 : cy0) + (mys * 12 + dry * 160) * (form ? 0.5 : free))) * dpr;
      var cz, foc, asmU, base, focus, coc, pu1 = 9, pu2 = 9;
      if (!form) {
        rot(ROT, spin + yaw + mxs * 0.7 * free, 0.17 + (mys * 0.42 + M.sin(time * 0.31) * 0.03) * free, -0.07 * free);
        cz = CZ0 - (CZ0 - 0.25) * M.pow(map(p, 0, 0.47), 1.5);
        foc = Rpx * M.sqrt(CZ0 * CZ0 - 1) * dpr; asmU = asm; base = BASE; focus = M.max(0.42, cz - 0.92); coc = 0.03;
      } else {                                                   // the end: the same beads drifting, a still camera that sways with the finger
        rot(ROT, mxs * 0.5 + drx * 2.2 + M.sin(yaw) * 0.12, mys * 0.3 + dry * 2, 0);
        cz = CZ0; foc = CZ0 * (wide ? Rpx * 0.92 : 0.445 * sw) * dpr; asmU = map(p, 0.5, 0.94); base = 0.034; focus = CZ0; coc = 0.05;
      }
      rot(ROTF, M.sin(time * 0.045) * 0.16 + (mxs * 0.22 + yaw * 0.05), mys * 0.14, 0);
      rot(ROT2, -spin * 0.6 + yaw * 0.5, -0.3 + mys * 0.2, 0.2);
      var sv = dts > 0 ? M.abs(lastCz - cz) / dts : 0; lastCz = cz;
      streak += ((form ? 0 : M.min(sv * 0.05, 0.5)) - streak) * (1 - M.exp(-dts / 0.07));
      var Rs = (Rpx * M.sqrt(CZ0 * CZ0 - 1) * dpr) / M.sqrt(M.max(cz * cz - 1, 0.0015)), Gc = (Rpx * M.sqrt(CZ0 * CZ0 - 1) * dpr) * 0.3 / cz;
      /* signal: two pulses cross the beads from the middle to the rim and leave the orb as thin rings; at the end one wave of light crosses the drifting lamps */
      var T = 3.6, LIFE = 6.2, ra = 9, rb = 9, aa = 0, ab = 0, ringK = (1 - map(p, 0.01, 0.1)) * (calm ? 0 : 1);
      if (!form) {
        if (pulseT > 0 && ringK > 0) {
          var t1 = pulseT % (2 * T), t2 = (pulseT + T) % (2 * T);
          if (pulseT < T) t2 = 99;
          ra = t1 < LIFE ? 2.2 * M.pow(t1 / LIFE, 0.92) : 9; rb = t2 < LIFE ? 2.2 * M.pow(t2 / LIFE, 0.92) : 9;
          aa = ra < 2.2 ? smooth(map(ra, 0.98, 1.1)) * M.pow(1 - map(ra, 1.02, 2.2), 1.5) * 0.5 * ringK : 0;
          ab = rb < 2.2 ? smooth(map(rb, 0.98, 1.1)) * M.pow(1 - map(rb, 1.02, 2.2), 1.5) * 0.5 * ringK : 0;
          pu1 = ra; pu2 = rb;
        }
      } else if (!calm && p > 0.93) { pu1 = ((time * 0.42) % 3.4) * 1.6 - 2.2; }
      /* the flash: the core's light grows past the corners, holds for a breath, and lets go as the beads arrive */
      var far = M.sqrt(w * w + h * h), fl = map(p, 0.3, 0.5), fa = smooth(map(p, 0.3, 0.37)) * (1 - smooth(map(p, 0.55, 0.84)));
      var fR = form ? far * 2 : fl * fl * far * 1.25, fW = (0.1 + 0.2 * fl) * far;
      var endK = smooth(map(p, 0.52, 0.86));

      gl.disable(gl.BLEND);
      gl.useProgram(bprog);
      gl.bindBuffer(gl.ARRAY_BUFFER, qbuf); gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
      gl.disableVertexAttribArray(1); gl.disableVertexAttribArray(2); gl.disableVertexAttribArray(3); gl.disableVertexAttribArray(4);
      gl.uniform2f(BU.uRes, w, h); gl.uniform2f(BU.uC, cx, cy); gl.uniform2f(BU.uFC, cx, cy);
      gl.uniform1f(BU.uRs, Rs); gl.uniform1f(BU.uGc, Gc); gl.uniform1f(BU.uPx, dpr); gl.uniform1f(BU.uT, time);
      gl.uniform1f(BU.uGlow, form ? 0 : as * (0.86 + 0.14 * M.sin(time * 0.9)) * (1 + 0.6 * dive));
      gl.uniform1f(BU.uLift, form ? 0 : 1 - 0.7 * dive); gl.uniform1f(BU.uNight, form ? 1 : 1 - 0.5 * dive);
      gl.uniform1f(BU.uRay, calm ? 0.6 : 1); gl.uniform1f(BU.uEndK, form ? endK * 0.55 : 0); gl.uniform1f(BU.uEr, Rpx * 1.5 * dpr);
      gl.uniform4f(BU.uRing, ra, aa, rb, ab);
      gl.uniform3f(BU.uFlash, fR, fW, fa);
      gl.drawArrays(gl.TRIANGLES, 0, 3);

      /* the beads: the far side (and the far dust, the far shell) first, then what faces you, then the dust near the lens */
      gl.enable(gl.BLEND);
      gl.useProgram(prog);
      gl.bindBuffer(gl.ARRAY_BUFFER, buf); gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, ibuf);
      gl.enableVertexAttribArray(1); gl.enableVertexAttribArray(2); gl.enableVertexAttribArray(3); gl.enableVertexAttribArray(4);
      gl.vertexAttribPointer(0, 3, gl.FLOAT, false, 60, 0); gl.vertexAttribPointer(1, 2, gl.FLOAT, false, 60, 12);
      gl.vertexAttribPointer(2, 3, gl.FLOAT, false, 60, 20); gl.vertexAttribPointer(3, 3, gl.FLOAT, false, 60, 32); gl.vertexAttribPointer(4, 4, gl.FLOAT, false, 60, 44);
      gl.uniformMatrix3fv(U.uRot, false, ROT); gl.uniformMatrix3fv(U.uRotF, false, ROTF); gl.uniformMatrix3fv(U.uRot2, false, ROT2);
      gl.uniform2f(U.uRes, w, h); gl.uniform2f(U.uC, cx, cy); gl.uniform2f(U.uPulse, pu1, pu2);
      gl.uniform1f(U.uCam, cz); gl.uniform1f(U.uFocal, foc); gl.uniform1f(U.uAsm, asmU); gl.uniform1f(U.uStreak, streak);
      gl.uniform1f(U.uBase, base); gl.uniform1f(U.uDive, dive); gl.uniform1f(U.uForm, form); gl.uniform1f(U.uT, time);
      gl.uniform1f(U.uFarA, as * (form ? 0.55 + 0.45 * endK : 1 - 0.5 * fa)); gl.uniform1f(U.uFocus, focus); gl.uniform1f(U.uCoc, coc); gl.uniform1f(U.uMaxR, 0.1 * M.min(w, h));
      gl.uniform1f(U.uPass, 0); gl.drawElements(gl.TRIANGLES, NIDX, gl.UNSIGNED_SHORT, 0);
      gl.uniform1f(U.uPass, 1); gl.drawElements(gl.TRIANGLES, NIDX, gl.UNSIGNED_SHORT, 0);
      if (!shown) { shown = true; cv.classList.add('hero-live'); }
    }

    /* ---- start ---- */
    glOK = startGL();
    if (!glOK) {
      sec.classList.add('hero-nogl');
      if (fb) mount(fb, { dots: 900, speed: 0.4, glow: 0.8, rings: true, interactive: true });
    } else {
      cv.addEventListener('webglcontextlost', function (e) { e.preventDefault(); glOK = false; }, false);
      cv.addEventListener('webglcontextrestored', function () { try { build(); glOK = true; cv.width = 0; layout(); } catch (e) { glOK = false; } }, false);
    }
    layout();
    if (W.ResizeObserver) { try { new ResizeObserver(layout).observe(stage); } catch (e) { /* */ } } else W.addEventListener('resize', layout);
    if (d.fonts && d.fonts.ready) d.fonts.ready.then(layout);

    /* NO HALF STATES: one swipe enters the dive and a clock finishes it (QC.play); it never rests half way */
    QC.play(sec, { enter: 0.05, leave: 0.015, duration: 3000, back: 1000 }, function (p) {
      P = p; dom(p);
      if (!glOK && fb) put('fb', fb, 'scale(' + (1 + 7 * M.pow(map(p, 0, 0.56), 1.6)).toFixed(3) + ')', (1 - map(p, 0.5, 0.75)).toFixed(3));
    });
    QC.loop(sec, frame);

    /* THE SITE TELLS YOU WHAT TO DO (law 45, tools\affordance.js). His words 2026-12-06: «Even also the Orbit intro, people don't know
       they need to scroll, so the website will open»; 2026-12-07: «it needs to play for like 3 seconds and then enter the website
       automatically if the user did not scroll». Nobody touches the first screen:
       ~1.8 s  THE NUDGE (1.1 s): the scene leans into the first part of its fly-through and eases back - the wind-up;
       ~3 s    THE SITE OPENS ITSELF in two legs: (1) the page glides through the pin (native scroll, the stage is sticky so nothing
               slides), which plays the intro exactly as a swipe does (QC.play; no sound before a gesture: QC.sfx is silent until the
               first touch); (2) once the clock has finished the scene (the beads drift as lamps), the page glides on until the next
               section stands at the top of the screen. Any touch stops either leg where it is, no jump; the clock still finishes the scene.
       A visitor who swiped by hand and then sits 4.5 s on the end frame is handed to the next section the same way; there Afford.peek
       nudges the page until he scrolls on by himself. Never under reduced motion, #still, ?afford=0. */
    var AFD = W.Afford, OPEN_MS = 3000, NUDGE_MS = 1800;
    function nudgeVal(now) {
      var v;
      if (nz.dead) { v = nz.v0 * (1 - M.min(1, (now - nz.td) / 260)); if (v <= 0.0005) { nudgeEnd(); return 0; } return v; }
      var k = (now - nz.t0) / nz.dur; if (k >= 1) { nudgeEnd(); return 0; }
      v = NUDGE * M.pow(M.sin(M.PI * k), 2); nz.v = v; return v;
    }
    function nudgeEnd() { nz = null; sec.classList.remove('hero-nudge'); if (busy === 1) busy = 0; }
    if (AFD && !AFD.off && !QC.reduced && !QC.still && !W.__vt) (function () {
      var next = sec.nextElementSibling, shownNext = false, opened = false, settled = false, lastNudge = -1e9, stopGlide = null, landedAt = 0, hand = 0;
      function sy() { return W.pageYOffset || d.documentElement.scrollTop || 0; }
      function topOf(e) { var t = 0; while (e) { t += e.offsetTop; e = e.offsetParent; } return t; }
      function landY() { return M.max(0, M.round(topOf(next))); }                                  // the site is open: the next section at the top
      function pinEnd() { return M.max(0, M.round(topOf(sec) + sec.offsetHeight - (W.innerHeight || QC.vh()))); }   // the stage still fills the screen
      function go(y) { try { W.scrollTo({ top: y, left: 0, behavior: 'instant' }); } catch (x) { W.scrollTo(0, y); } }
      function glide(to, ms, kind, then) {
        var from = sy(), t0 = performance.now(), dead = false; busy = kind;
        stopGlide = function () { dead = true; };
        W.requestAnimationFrame(function f(now) {
          if (dead) { busy = 0; stopGlide = null; return; }
          var k = M.min(1, M.max(0, (now - t0) / ms)), e = (1 - M.cos(M.PI * k)) / 2;
          AFD.hold(260); go(from + (to - from) * e);
          if (k < 1) W.requestAnimationFrame(f);
          else { stopGlide = null; if (then) then(); else { busy = 0; settled = true; landedAt = performance.now(); } }
        });
      }
      function handOver(ms) { hand = 0; glide(landY(), ms, 2); }
      AFD.onInput(function () {
        if (stopGlide) { stopGlide(); stopGlide = null; AFD.log.openCancel = (AFD.log.openCancel || 0) + 1; }
        if (hand) { hand = 0; busy = 0; AFD.log.openCancel = (AFD.log.openCancel || 0) + 1; }
        if (nz && !nz.dead) { nz.dead = true; nz.v0 = nz.v || 0; nz.td = performance.now(); }
      });
      if (!next) return;
      setInterval(function () {
        if (P > 0.8 && !shownNext) { shownNext = true; var h1 = next.querySelector('[data-rv]'); if (h1) h1.classList.add('rv-in'); }   // the next headline is lit before it shows
        var now = performance.now();
        if (hand) { if (P >= 1 && now - hand >= 0) handOver(1100); else if (P < 1) hand = now + 350; return; }   // leg 2 waits for the clock + a breath
        if (busy || W.__heroP != null || d.hidden) return;
        var idle = AFD.sinceInput(), y = sy(), L = landY();
        if (P === 0 && y <= 2) {
          settled = false;
          if (!opened && idle >= OPEN_MS) { opened = true; AFD.log.open = (AFD.log.open || 0) + 1; glide(M.max(0, M.min(pinEnd(), landY() - (W.innerHeight || QC.vh()))), 1500, 2, function () { hand = performance.now() + 350; }); return; }   // 1207b: 5G overlaps the intro's last half screen; leg 1 stops before it shows
          if (idle >= (opened ? 2500 : NUDGE_MS) && now - lastNudge >= 6000 && glOK && (opened || idle < OPEN_MS - 900)) {
            lastNudge = now; busy = 1; AFD.log.nudge = (AFD.log.nudge || 0) + 1;
            nz = { t0: now, v: 0, dead: false, dur: opened ? 1700 : 1100 }; sec.classList.add('hero-nudge');
          }
        } else if (P >= 1 && !settled && y > 2 && y <= pinEnd() + 8 && idle >= 4500) {
          AFD.log.settle = (AFD.log.settle || 0) + 1; handOver(clamp((L - y) * 1.2, 700, 1400));
        } else if (P >= 1 && !settled && M.abs(y - L) <= 6) { settled = true; landedAt = now; }
      }, 250);
      AFD.peek({
        id: 'qc-landed', after: 2600, repeat: 5200, px: 112,
        when: function () { return !busy && P >= 1 && settled && M.abs(sy() - landY()) <= 8 && performance.now() - landedAt > 2400; },
        until: function () { return sy() > landY() + 150; },
        onPeek: function (ph) { sec.classList.toggle('hero-peek', ph === 'out'); }
      });
      W.__heroAfford = function () { return { busy: busy, opened: opened, settled: settled, land: landY(), pinEnd: pinEnd(), hand: !!hand, nudge: nz ? nz.v : 0 }; };
    })();
    W.__heroState = function () { return { p: P, gl: glOK, n: TG.n, form: P >= 0.5 ? 1 : 0 }; };

    /* the mouse (laptop), the finger (phone) and, where the phone gives it without asking, its tilt: passive, never preventDefault */
    if (!QC.touch) {
      W.addEventListener('mousemove', function (e) { mx = e.clientX / (W.innerWidth || 1) - 0.5; my = e.clientY / (W.innerHeight || 1) - 0.5; }, { passive: true });
    } else if (W.DeviceOrientationEvent && typeof W.DeviceOrientationEvent.requestPermission !== 'function') {
      W.addEventListener('deviceorientation', function (e) { if (touching || e.gamma == null) return; mx = clamp(e.gamma / 50, -0.5, 0.5); my = clamp(((e.beta || 45) - 45) / 60, -0.5, 0.5); }, { passive: true });
    }
    sec.addEventListener('touchstart', function (e) { var t = e.touches[0]; if (!t) return; touching = true; lx = t.clientX; lt = e.timeStamp; vel = 0; }, { passive: true });
    sec.addEventListener('touchmove', function (e) {
      var t = e.touches[0]; if (!t || !touching) return;
      var dx = t.clientX - lx, dtm = M.max(1, e.timeStamp - lt); lx = t.clientX; lt = e.timeStamp;
      yawT += dx * 0.0075; vel += (dx * 0.0075 / dtm * 1000 - vel) * 0.35;
      mx = t.clientX / (W.innerWidth || 1) - 0.5; my = t.clientY / (W.innerHeight || 1) - 0.5;
    }, { passive: true });
    var up = function () { touching = false; vel = clamp(vel, -5, 5); };
    sec.addEventListener('touchend', up, { passive: true }); sec.addEventListener('touchcancel', up, { passive: true });
  }
  QC.ready(hero);
})(window);
