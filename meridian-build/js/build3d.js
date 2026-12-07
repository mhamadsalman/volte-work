/*  build3d.js - the hero: a tower that builds itself as the visitor scrolls.
    Empty plot -> foundation -> concrete frame floor by floor (a climbing crane lifts the steel) -> glass facade ->
    scaffolding and hoarding come down -> dusk, windows and the roof sign light up.  "Blueprint" turns it into a drawing.
    Debug: #p=0.5 pins the progress, #bp opens the blueprint, &still stops once drawn, &clean hides the HUD, &yaw=1.2 turns it.
    The turn (look move 8): at Handover a sideways drag orbits the finished tower, with inertia, easing back to the front.
    Look (v1.2 "dreamy"): golden-hour sun with lifted violet shadows, peach-rose haze, peach -> lavender sky, bloom + grade. */
import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js';

const FLOORS = 10, FH = 3.4, W = 18, D = 12, SLAB = 0.32, TOP = FLOORS * FH;
const COLS_X = [-8.4, -4.2, 0, 4.2, 8.4], COLS_Z = [-5.4, 0, 5.4];
const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
const range = (p, a, b) => clamp((p - a) / (b - a));
const ease = t => t * t * (3 - 2 * t);
const easeOut = t => 1 - Math.pow(1 - t, 3);
const lerp = (a, b, t) => a + (b - a) * t;
function rng(seed) { return () => { seed |= 0; seed = seed + 0x6D2B79F5 | 0; let t = Math.imul(seed ^ seed >>> 15, 1 | seed);
  t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }

/* the grade, in display space after the tone map: warm highlights, cool lifted violet shadows, a touch of saturation,
   a soft rose-tinted vignette and very fine grain */
const GradeShader = {
  uniforms: { tDiffuse: { value: null }, uTime: { value: 0 }, uRes: { value: new THREE.Vector2(1, 1) }, uDusk: { value: 0 }, uOn: { value: 1 } },
  vertexShader: `varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
  fragmentShader: `uniform sampler2D tDiffuse; uniform float uTime, uDusk, uOn; uniform vec2 uRes; varying vec2 vUv;
  void main(){ vec3 c = texture2D(tDiffuse, vUv).rgb;
    float l = dot(c, vec3(0.2126, 0.7152, 0.0722));
    vec3 lift = mix(vec3(0.018, 0.035, 0.075), vec3(0.015, 0.03, 0.07), uDusk);       // shadows: lifted navy
    c += lift * pow(1.0 - clamp(l, 0.0, 1.0), 2.2) * uOn;
    c *= mix(vec3(1.0), vec3(1.05, 1.0, 0.88), smoothstep(0.42, 1.0, l) * uOn);      // highlights: gold
    float l2 = dot(c, vec3(0.2126, 0.7152, 0.0722)); c = mix(vec3(l2), c, 1.0 + 0.1 * uOn);
    vec2 d = vUv - 0.5; d.x *= uRes.x / uRes.y; float vg = smoothstep(0.95, 0.3, length(d));
    c = mix(c * vec3(0.62, 0.7, 0.86), c, mix(1.0, vg, uOn));                       // soft navy vignette
    float n = fract(sin(dot(gl_FragCoord.xy + fract(uTime) * 97.0, vec2(12.9898, 78.233))) * 43758.5453);
    c += (n - 0.5) * 0.022 * uOn;                                                    // very fine grain
    gl_FragColor = vec4(c, 1.0); }`
};

const EDGE_VS = `varying vec2 vUv;
void main(){ vUv = uv; vec4 p = vec4(position, 1.0);
#ifdef USE_INSTANCING
  p = instanceMatrix * p;
#endif
  gl_Position = projectionMatrix * modelViewMatrix * p; }`;
const EDGE_FS = `uniform vec3 uColor; uniform float uOpacity; uniform float uFill; varying vec2 vUv;
void main(){ vec2 d = fwidth(vUv) * 1.3; vec2 g = smoothstep(vec2(0.0), d, vUv) * smoothstep(vec2(0.0), d, 1.0 - vUv);
  float line = 1.0 - min(g.x, g.y); float a = max(line, uFill) * uOpacity; if (a < 0.01) discard;
  gl_FragColor = vec4(uColor, a);
#include <colorspace_fragment>
}`;
const GRID_VS = `varying vec3 vW; void main(){ vec4 w = modelMatrix * vec4(position, 1.0); vW = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }`;
const GRID_FS = `uniform vec3 uColor; uniform float uOpacity; varying vec3 vW;
float grid(vec2 p, float s){ vec2 q = p / s; vec2 g = abs(fract(q - 0.5) - 0.5) / fwidth(q); return 1.0 - min(min(g.x, g.y), 1.0); }
void main(){ float a = grid(vW.xz, 2.0) * 0.28 + grid(vW.xz, 10.0) * 0.55; float f = 1.0 - smoothstep(50.0, 210.0, length(vW.xz));
  gl_FragColor = vec4(uColor, a * f * uOpacity);
#include <colorspace_fragment>
}`;
const SKY_VS = `varying vec3 vDir; void main(){ vDir = normalize(position); vec4 p = modelViewMatrix * vec4(position, 1.0); gl_Position = projectionMatrix * p; }`;
const SKY_FS = `uniform vec3 top, mid, rose, bot, sunCol, sunDir; uniform float sunAmt, band, hk; varying vec3 vDir;
void main(){ vec3 v = normalize(vDir); float h = v.y; vec3 c;
  if (h > 0.0) { float a = clamp(h * hk, 0.0, 1.0);
    c = mix(mid, rose, smoothstep(0.0, 0.26, a));                 // warm peach horizon -> rose band
    c = mix(c, top, smoothstep(0.1, 0.9, pow(a, band))); }        // -> soft lavender-blue up high
  else c = mix(mid, bot, clamp(-h * 5.0, 0.0, 1.0));
  float s = max(dot(v, normalize(sunDir)), 0.0);
  c += sunCol * (pow(s, 900.0) * 3.0 + pow(s, 24.0) * 0.4 + pow(s, 5.0) * 0.22 + pow(s, 1.6) * 0.06) * sunAmt;   // disc, glow, wide warm halo
  gl_FragColor = vec4(c, 1.0);
#include <tonemapping_fragment>
#include <colorspace_fragment>
}`;

function canvasTex(w, h, draw) {
  const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t;
}

export function initBuild(opts) {
  const { canvas, section, onFrame, onTurn } = opts;
  let company = opts.name || 'Meridian MERIDIAN', since = opts.since || '1998';
  let renderer;
  try { renderer = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance' }); }
  catch (e) { return null; }
  if (!renderer.capabilities.isWebGL2) { renderer.dispose(); return null; }
  const mobile = matchMedia('(max-width: 760px)').matches;
  let dpr = Math.min(window.devicePixelRatio || 1, 2);   // phones are 3x screens: 1.5 looked blurry on an iPhone
  renderer.setPixelRatio(dpr);
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFShadowMap;          // PCF + radius = long, soft-edged shadows

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(40, 1, 0.5, 2000);
  const R = rng(7);
  const swaps = [];                 // [object, normal material, blueprint material]
  const edge = (color = '#d8ecff', opacity = 1, fill = 0.05) => new THREE.ShaderMaterial({
    uniforms: { uColor: { value: new THREE.Color(color) }, uOpacity: { value: opacity }, uFill: { value: fill } },
    vertexShader: EDGE_VS, fragmentShader: EDGE_FS, transparent: true, depthWrite: false, side: THREE.DoubleSide });
  const reg = (obj, bp) => { swaps.push([obj, obj.material, bp]); return obj; };

  /* ---------- sky, light, environment ---------- */
  const skyU = { top: { value: new THREE.Color() }, mid: { value: new THREE.Color() }, rose: { value: new THREE.Color() }, bot: { value: new THREE.Color() },
    sunCol: { value: new THREE.Color() }, sunDir: { value: new THREE.Vector3() }, sunAmt: { value: 1 }, band: { value: 0.65 }, hk: { value: 1.7 } };
  const skyMat = new THREE.ShaderMaterial({ uniforms: skyU, vertexShader: SKY_VS, fragmentShader: SKY_FS, side: THREE.BackSide, depthWrite: false });
  const sky = new THREE.Mesh(new THREE.SphereGeometry(900, 48, 24), skyMat); sky.frustumCulled = false; scene.add(sky);
  const envScene = new THREE.Scene(); const envSky = new THREE.Mesh(sky.geometry, skyMat); envScene.add(envSky);
  const pmrem = new THREE.PMREMGenerator(renderer);
  scene.fog = new THREE.Fog(0x1d3150, 50, 470);           // navy blue-hour air (MERIDIAN navy + gold, round 8)
  const hemi = new THREE.HemisphereLight(0x5a73a8, 0x2a2c34, 1.2); scene.add(hemi);   // cool blue sky fill: navy-leaning shadows, never grey
  const sun = new THREE.DirectionalLight(0xffd2a0, 3); sun.castShadow = true;
  const sm = mobile ? 1024 : 2048; sun.shadow.mapSize.set(sm, sm);
  Object.assign(sun.shadow.camera, { left: -78, right: 78, top: 78, bottom: -78, near: 1, far: 460 });
  sun.shadow.bias = -0.0005; sun.shadow.normalBias = 0.04; sun.shadow.radius = mobile ? 2.5 : 4;
  scene.add(sun); scene.add(sun.target); sun.target.position.set(0, 10, 0);
  // golden afternoon -> low golden hour -> pink-violet dusk with amber windows
  const PAL = {
    blue:   { top: '#071830', mid: '#e2b45e', rose: '#29466f', bot: '#0d1a2e', sun: '#ffcf7a', sunI: 0.95, hs: '#5a73a8', hg: '#2a2c34', hI: 0.95, el: 2, exp: 1.12, fog: '#1d3150' },
    day:    { top: '#1f4479', mid: '#efcf92', rose: '#8fa6c8', bot: '#3b4a63', sun: '#ffe2ae', sunI: 2.2, hs: '#a8b9d8', hg: '#a99070', hI: 0.86, el: 22, exp: 0.9, fog: '#b9c3d2' },
    golden: { top: '#173867', mid: '#f0bf68', rose: '#6f88b4', bot: '#2c3850', sun: '#ffc46e', sunI: 2.3, hs: '#93a6cc', hg: '#9a7a58', hI: 0.84, el: 10, exp: 0.94, fog: '#c9b48e' },
    dusk:   { top: '#050f1d', mid: '#d4a24e', rose: '#233a63', bot: '#0b1426', sun: '#f2b45e', sunI: 0.42, hs: '#3c4f80', hg: '#2a2a30', hI: 0.8, el: -2, exp: 1.16, fog: '#1f2c48' }
  };
  const PK = ['top', 'mid', 'rose', 'bot', 'sun', 'hs', 'hg', 'fog'];
  for (const k in PAL) PK.forEach(c => { PAL[k][c] = new THREE.Color(PAL[k][c]); });   // parse once: no per-frame strings or clones
  const pc = {}; PK.forEach(c => { pc[c] = new THREE.Color(); });
  const cB = new THREE.Color();

  /* ---------- ground, coast, city ---------- */
  const ground = new THREE.Mesh(new THREE.CircleGeometry(280, 96), new THREE.MeshStandardMaterial({ color: '#c9a77e', roughness: 0.95 }));
  ground.rotation.x = -Math.PI / 2; ground.receiveShadow = true; scene.add(ground);
  reg(ground, new THREE.MeshBasicMaterial({ visible: false }));
  const ocean = new THREE.Mesh(new THREE.PlaneGeometry(4000, 4000), new THREE.MeshStandardMaterial({ color: '#4f6f9e', roughness: 0.16, metalness: 0.75 }));
  ocean.rotation.x = -Math.PI / 2; ocean.position.y = -0.25; scene.add(ocean); reg(ocean, new THREE.MeshBasicMaterial({ visible: false }));
  const gridPlane = new THREE.Mesh(new THREE.PlaneGeometry(500, 500), new THREE.ShaderMaterial({
    uniforms: { uColor: { value: new THREE.Color('#9fd0ff') }, uOpacity: { value: 1 } }, vertexShader: GRID_VS, fragmentShader: GRID_FS,
    transparent: true, depthWrite: false }));
  gridPlane.rotation.x = -Math.PI / 2; gridPlane.position.y = 0.03; gridPlane.visible = false; scene.add(gridPlane);
  const plotMat = new THREE.MeshStandardMaterial({ color: '#bf7148', roughness: 0.95 });
  const plot = new THREE.Mesh(new THREE.PlaneGeometry(36, 28), plotMat);
  plot.rotation.x = -Math.PI / 2; plot.position.y = 0.02; plot.receiveShadow = true; scene.add(plot); reg(plot, edge('#9fd0ff', 0.5, 0.02));
  // survey lines on the empty plot
  const sv = []; const hx = W / 2 + 0.3, hz = D / 2 + 0.3;
  [[-hx, -hz, hx, -hz], [hx, -hz, hx, hz], [hx, hz, -hx, hz], [-hx, hz, -hx, -hz]].forEach(s => sv.push(s[0], 0.06, s[1], s[2], 0.06, s[3]));
  COLS_X.forEach(x => sv.push(x, 0.06, -hz - 2, x, 0.06, hz + 2)); COLS_Z.forEach(z => sv.push(-hx - 2, 0.06, z, hx + 2, 0.06, z));
  const svG = new THREE.BufferGeometry(); svG.setAttribute('position', new THREE.Float32BufferAttribute(sv, 3));
  const survey = new THREE.LineSegments(svG, new THREE.LineBasicMaterial({ color: '#ffffff', transparent: true, opacity: 0.9 })); scene.add(survey);
  // low city around the site
  const blockGeo = new THREE.BoxGeometry(1, 1, 1); blockGeo.translate(0, 0.5, 0);
  const cityU = { uNight: { value: 0 } };
  const cityMat = new THREE.MeshStandardMaterial({ roughness: 0.82 });
  cityMat.onBeforeCompile = sh => {
    sh.uniforms.uNight = cityU.uNight;
    sh.vertexShader = 'varying vec3 vXW; varying vec3 vXN;\n' + sh.vertexShader.replace('#include <project_vertex>', `#include <project_vertex>
  vec4 xwp = vec4(transformed, 1.0);
#ifdef USE_INSTANCING
  xwp = instanceMatrix * xwp;
#endif
  xwp = modelMatrix * xwp; vXW = xwp.xyz;
  vec3 xn = objectNormal;
#ifdef USE_INSTANCING
  xn = mat3(instanceMatrix) * xn;
#endif
  vXN = normalize(mat3(modelMatrix) * xn);`);
    sh.fragmentShader = 'uniform float uNight; varying vec3 vXW; varying vec3 vXN;\nfloat xh(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }\n' +
      sh.fragmentShader.replace('#include <color_fragment>', `#include <color_fragment>
  float xwall = 1.0 - step(0.5, abs(vXN.y));
  vec2 xt = normalize(vec2(-vXN.z, vXN.x) + 1e-5);
  vec2 xc = vec2(dot(vXW.xz, xt) / 3.1, (vXW.y - 0.7) / 3.0);
  vec2 xf = fract(xc), xi = floor(xc), xw = fwidth(xc) * 1.2;
  float wx = smoothstep(0.24 - xw.x, 0.24 + xw.x, xf.x) * (1.0 - smoothstep(0.76 - xw.x, 0.76 + xw.x, xf.x));
  float wy = smoothstep(0.3 - xw.y, 0.3 + xw.y, xf.y) * (1.0 - smoothstep(0.82 - xw.y, 0.82 + xw.y, xf.y));
  float xfar = clamp(max(xw.x, xw.y) * 2.5, 0.0, 1.0);
  float xwin = mix(wx * wy, 0.26, xfar) * xwall * step(0.0, xi.y);
  float xlit = step(0.64, xh(xi + vXN.xz * 17.0 + floor(vXW.xz / 40.0) * 3.0));
  diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.34, 0.31, 0.39), xwin * 0.62);
  diffuseColor.rgb *= 0.84 + 0.16 * smoothstep(0.0, 2.6, vXW.y);`).replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
  totalEmissiveRadiance += xwin * xlit * uNight * vec3(1.0, 0.76, 0.38) * 1.5;`);
  };
  const NB = 110; const city = new THREE.InstancedMesh(blockGeo, cityMat, NB);
  const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), v3 = new THREE.Vector3(), s3 = new THREE.Vector3(), col = new THREE.Color();
  const cityPal = ['#e4e2dc', '#d6d3cc', '#c9c4ba', '#eeece6', '#b9b3a7', '#cdb37a'];
  const lightPts = [];
  for (let i = 0, n = 0; n < NB && i < 900; i++) {
    const a = R() * Math.PI * 2, r = 42 + Math.pow(R(), 0.8) * 150, x = Math.cos(a) * r, z = Math.sin(a) * r;
    if (z > 18 && Math.abs(x) < 60) continue;                                 // keep the camera's foreground open
    const w = 6 + R() * 14, d = 6 + R() * 12, h = r > 120 && R() > 0.7 ? 14 + R() * 18 : 3 + R() * (r < 80 ? 9 : 14);
    q.setFromAxisAngle(v3.set(0, 1, 0), (R() - 0.5) * 0.5);
    m4.compose(v3.set(x, 0, z), q, s3.set(w, h, d)); city.setMatrixAt(n, m4); city.setColorAt(n, col.set(cityPal[Math.floor(R() * cityPal.length)]));
    for (let k = 0; k < 3 + h / 3; k++) lightPts.push(x + (R() - 0.5) * w, 1 + R() * (h - 1), z + (R() - 0.5) * d);
    n++;
  }
  city.receiveShadow = true; city.frustumCulled = false; scene.add(city); reg(city, edge('#7fb5e6', 0.32, 0.02));
  const dot = canvasTex(64, 64, (g, w) => { const r = g.createRadialGradient(32, 32, 0, 32, 32, 32); r.addColorStop(0, 'rgba(255,255,255,1)');
    r.addColorStop(0.35, 'rgba(255,230,180,.75)'); r.addColorStop(1, 'rgba(255,200,120,0)'); g.fillStyle = r; g.fillRect(0, 0, w, w); });
  const lightsG = new THREE.BufferGeometry(); lightsG.setAttribute('position', new THREE.Float32BufferAttribute(lightPts, 3));
  const cityLights = new THREE.Points(lightsG, new THREE.PointsMaterial({ map: dot, color: '#ffd98e', size: 2.4, transparent: true, opacity: 0,
    depthWrite: false, blending: THREE.AdditiveBlending, fog: false })); scene.add(cityLights);

  const roadMat = new THREE.MeshStandardMaterial({ color: '#55596a', roughness: 0.9 });
  const road = new THREE.Mesh(new THREE.PlaneGeometry(150, 4.5), roadMat); road.rotation.x = -Math.PI / 2; road.position.set(0, 0.03, 22); road.receiveShadow = true; scene.add(road);
  const ave = new THREE.Mesh(new THREE.PlaneGeometry(6, 140), roadMat); ave.rotation.x = -Math.PI / 2; ave.position.set(0, 0.031, 95); ave.receiveShadow = true; scene.add(ave);
  reg(road, new THREE.MeshBasicMaterial({ visible: false })); reg(ave, new THREE.MeshBasicMaterial({ visible: false }));
  const lampXY = [];
  for (let x = -66; x <= 66; x += 11) lampXY.push([x, 18.6], [x + 5.5, 25.4]);
  for (let z = 34; z <= 150; z += 12) lampXY.push([-5, z], [5, z + 6]);
  const lampPts = []; lampXY.forEach(([x, z]) => lampPts.push(x, 4.4, z));
  const lampG = new THREE.BufferGeometry(); lampG.setAttribute('position', new THREE.Float32BufferAttribute(lampPts, 3));
  const lamps = new THREE.Points(lampG, new THREE.PointsMaterial({ map: dot, color: '#ffe3a6', size: 1.5, transparent: true, opacity: 0,
    depthWrite: false, blending: THREE.AdditiveBlending, fog: false })); scene.add(lamps);
  const poolMat = new THREE.MeshBasicMaterial({ map: dot, color: '#e5c76d', transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false });
  const pools = new THREE.InstancedMesh(new THREE.PlaneGeometry(7, 7).rotateX(-Math.PI / 2), poolMat, lampXY.length);
  lampXY.forEach(([x, z], i) => { m4.makeTranslation(x, 0.09, z); pools.setMatrixAt(i, m4); }); pools.frustumCulled = false; scene.add(pools);

  /* ---------- the tower ---------- */
  const concrete = new THREE.MeshStandardMaterial({ color: '#e7e5e0', roughness: 0.78 });      // pale stone concrete
  const coreMat = new THREE.MeshStandardMaterial({ color: '#c9c7c2', roughness: 0.82 });
  const glassMat = new THREE.MeshStandardMaterial({ color: '#7f93b8', roughness: 0.07, metalness: 0.85, envMapIntensity: 1.4 });   // reflects the sky (PMREM)
  const glassU = { uGTop: { value: new THREE.Color() }, uGBot: { value: new THREE.Color() }, uGAmt: { value: 1 }, uTopY: { value: 40 } };
  glassMat.onBeforeCompile = sh => {
    Object.assign(sh.uniforms, glassU);
    sh.vertexShader = 'varying vec3 vXW;\n' + sh.vertexShader.replace('#include <project_vertex>', `#include <project_vertex>
  vec4 xwp = vec4(transformed, 1.0);
#ifdef USE_INSTANCING
  xwp = instanceMatrix * xwp;
#endif
  xwp = modelMatrix * xwp; vXW = xwp.xyz;`);
    sh.fragmentShader = 'uniform vec3 uGTop, uGBot; uniform float uGAmt, uTopY; varying vec3 vXW;\n' + sh.fragmentShader.replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
  float gh = smoothstep(0.0, 1.0, clamp(vXW.y / uTopY, 0.0, 1.0));
  float gfr = pow(1.0 - clamp(abs(dot(normal, normalize(vViewPosition))), 0.0, 1.0), 2.0);
  totalEmissiveRadiance += mix(uGBot, uGTop, gh) * (0.1 + 0.5 * gfr) * uGAmt;`);
  };
  const litMat = new THREE.MeshBasicMaterial({ color: '#ffffff', transparent: true, opacity: 0, toneMapped: false, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2 });
  const foundation = new THREE.Mesh(new THREE.BoxGeometry(W + 2.4, 1.2, D + 2.4), concrete);
  foundation.castShadow = foundation.receiveShadow = true; scene.add(foundation); reg(foundation, edge());
  const colGeo = new THREE.BoxGeometry(0.55, 1, 0.55); colGeo.translate(0, 0.5, 0);
  const NC = FLOORS * COLS_X.length * COLS_Z.length;
  const cols = new THREE.InstancedMesh(colGeo, concrete, NC); cols.castShadow = cols.receiveShadow = true; cols.frustumCulled = false; scene.add(cols); reg(cols, edge());
  const slabs = new THREE.InstancedMesh(new THREE.BoxGeometry(W + 0.7, SLAB, D + 0.7), concrete, FLOORS);
  slabs.castShadow = slabs.receiveShadow = true; slabs.frustumCulled = false; scene.add(slabs); reg(slabs, edge());
  const coreGeo = new THREE.BoxGeometry(4.2, 1, 4.2); coreGeo.translate(0, 0.5, 0);
  const core = new THREE.Mesh(coreGeo, coreMat); core.position.set(2.1, 0, 0); core.castShadow = core.receiveShadow = true; scene.add(core); reg(core, edge());
  // facade panels: per floor 6 front, 6 back, 4 left, 4 right
  const panels = [];
  for (let f = 0; f < FLOORS; f++) {
    const y = f * FH + (FH) / 2 + 0.02;
    for (let i = 0; i < 6; i++) { const x = -7.5 + i * 3; panels.push({ f, x, y, z: D / 2 + 0.06, sx: 2.86, sz: 0.06, n: [0, 0, 1] }, { f, x, y, z: -D / 2 - 0.06, sx: 2.86, sz: 0.06, n: [0, 0, -1] }); }
    for (let i = 0; i < 4; i++) { const z = -4.5 + i * 3; panels.push({ f, x: W / 2 + 0.06, y, z, sx: 0.06, sz: 2.86, n: [1, 0, 0] }, { f, x: -W / 2 - 0.06, y, z, sx: 0.06, sz: 2.86, n: [-1, 0, 0] }); }
  }
  panels.forEach((p, i) => { p.k = (i % 20) / 20; p.lit = R() < 0.55; });
  const unit = new THREE.BoxGeometry(1, 1, 1);
  const glass = new THREE.InstancedMesh(unit, glassMat, panels.length); glass.castShadow = true; glass.frustumCulled = false; scene.add(glass);
  reg(glass, edge('#bfe3ff', 0.75, 0.04));
  const litPanels = panels.filter(p => p.lit);
  const lit = new THREE.InstancedMesh(new THREE.PlaneGeometry(1, 1), litMat, litPanels.length); lit.frustumCulled = false; scene.add(lit);
  litPanels.forEach((pn, i) => { const k = 0.42 + R() * 0.58; lit.setColorAt(i, col.setRGB(1 * k, (0.6 + R() * 0.14) * k, (0.3 + R() * 0.14) * k)); });
  // roof: parapet + plant room + the sign
  const roof = new THREE.Group(); scene.add(roof);
  const para = [[0, D / 2 + 0.2, W + 0.7, 0.3], [0, -D / 2 - 0.2, W + 0.7, 0.3], [W / 2 + 0.2, 0, 0.3, D + 0.7], [-W / 2 - 0.2, 0, 0.3, D + 0.7]];
  para.forEach(([x, z, sx, sz]) => { const m = new THREE.Mesh(new THREE.BoxGeometry(sx, 1.1, sz), concrete); m.position.set(x, 0.55, z); m.castShadow = true; roof.add(m); reg(m, edge()); });
  const plant = new THREE.Mesh(new THREE.BoxGeometry(7, 3, 5), coreMat); plant.position.set(1.5, 1.5, -1.5); plant.castShadow = true; roof.add(plant); reg(plant, edge());
  let signTex = null;
  const signMat = new THREE.MeshBasicMaterial({ transparent: true, toneMapped: false, depthWrite: false, color: '#ffffff' });
  const sign = new THREE.Mesh(new THREE.PlaneGeometry(17, 2.3), signMat); sign.position.set(0, 2.55, D / 2 + 0.25); roof.add(sign);
  const halo = new THREE.Mesh(new THREE.PlaneGeometry(26, 7), new THREE.MeshBasicMaterial({ map: dot, color: '#e5c76d', transparent: true, opacity: 0,
    blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false })); halo.position.set(0, 2.5, D / 2 + 0.15); roof.add(halo);
  const canopy = new THREE.Mesh(new THREE.BoxGeometry(8, 0.35, 3.2), concrete); canopy.position.set(-3, 3.9, D / 2 + 1.7); canopy.castShadow = true; scene.add(canopy); reg(canopy, edge());
  // scaffolding, one cage per floor
  const scafMat = new THREE.LineBasicMaterial({ color: '#c8ced6', transparent: true, opacity: 0.9 });
  const scaf = [];
  for (let f = 0; f < FLOORS; f++) {
    const y0 = f * FH, y1 = y0 + FH, ox = W / 2 + 1.2, oz = D / 2 + 1.2, pts = [];
    for (let x = -ox; x <= ox + 0.01; x += 3) { pts.push(x, y0, oz, x, y1, oz, x, y0, -oz, x, y1, -oz); }
    for (let z = -oz; z <= oz + 0.01; z += 3) { pts.push(ox, y0, z, ox, y1, z, -ox, y0, z, -ox, y1, z); }
    [y0 + FH / 2, y1].forEach(y => pts.push(-ox, y, oz, ox, y, oz, ox, y, oz, ox, y, -oz, ox, y, -oz, -ox, y, -oz, -ox, y, -oz, -ox, y, oz));
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pts, 3));
    const ls = new THREE.LineSegments(g, scafMat); ls.visible = false; scene.add(ls); scaf.push(ls);
  }
  // site hoarding with the company banner
  const hoard = new THREE.Group(); scene.add(hoard);
  const hoardMat = new THREE.MeshStandardMaterial({ color: '#0a1d37', roughness: 0.6 });
  const bannerMat = new THREE.MeshStandardMaterial({ roughness: 0.7 });
  const HX = 17.5, HZ = 13.5, HH = 2.6;
  const front = new THREE.Mesh(new THREE.BoxGeometry(HX * 2, HH, 0.15), [hoardMat, hoardMat, hoardMat, hoardMat, bannerMat, hoardMat]);
  front.position.set(0, HH / 2, HZ); front.castShadow = true; hoard.add(front); reg(front, edge('#d8ecff', 0.8));
  [[0, -HZ, HX * 2, 0.15], [HX, 0, 0.15, HZ * 2], [-HX, 0, 0.15, HZ * 2]].forEach(([x, z, sx, sz]) => {
    const m = new THREE.Mesh(new THREE.BoxGeometry(sx, HH, sz), hoardMat); m.position.set(x, HH / 2, z); m.castShadow = true; hoard.add(m); reg(m, edge('#d8ecff', 0.8)); });
  // plaza palms (appear at handover)
  const trunkMat = new THREE.MeshStandardMaterial({ color: '#8b6b4c', roughness: 1 });
  const frondMat = new THREE.MeshStandardMaterial({ color: '#4c7f3c', roughness: 0.85, side: THREE.DoubleSide });
  const frondGeo = new THREE.PlaneGeometry(3.4, 0.75, 6, 1); { const p = frondGeo.attributes.position;
    for (let i = 0; i < p.count; i++) { const x = p.getX(i) + 1.7; p.setX(i, x); p.setY(i, p.getY(i) * (1 - x / 3.6)); p.setZ(i, -0.11 * x * x); } frondGeo.rotateX(-Math.PI / 2); frondGeo.computeVertexNormals(); }
  function palm(h) { const g = new THREE.Group(); const t = new THREE.Mesh(new THREE.CylinderGeometry(0.13, 0.24, h, 7), trunkMat); t.position.y = h / 2; t.castShadow = true; g.add(t); reg(t, edge('#bfe3ff', 0.6));
    for (let i = 0; i < 8; i++) { const fr = new THREE.Mesh(frondGeo, frondMat); fr.position.y = h; fr.rotation.y = i / 8 * Math.PI * 2 + R() * 0.4; fr.rotation.z = 0.15 - R() * 0.25; fr.castShadow = true; g.add(fr); reg(fr, edge('#bfe3ff', 0.5, 0.0)); }
    return g; }
  const palms = [];
  [[-12, 10.5], [-6, 11], [6.5, 10.8], [12.5, 10.2], [-13, -9], [13, -9.5], [-14, 2], [14, 1]].forEach(([x, z], i) => {
    const p = palm(5.5 + R() * 3); p.position.set(x, 0, z); p.scale.setScalar(0.001); scene.add(p); palms.push({ p, d: i * 0.012 }); });
  [[-26, 22], [24, 26], [-34, -6], [30, -18], [-20, -30], [40, 8]].forEach(([x, z]) => { const p = palm(6 + R() * 3); p.position.set(x, 0, z); scene.add(p); });

  /* ---------- tower crane ---------- */
  const lattice = () => { const t = canvasTex(128, 128, g => { g.strokeStyle = '#d4af37'; g.lineWidth = 12; g.strokeRect(6, 6, 116, 116);
    g.lineWidth = 7; g.beginPath(); g.moveTo(10, 10); g.lineTo(118, 118); g.moveTo(118, 10); g.lineTo(10, 118); g.stroke(); });
    t.wrapS = t.wrapT = THREE.RepeatWrapping; return t; };
  const mastTex = lattice(), jibTex = lattice(); jibTex.repeat.set(26, 1);
  const latMat = t => new THREE.MeshStandardMaterial({ map: t, alphaTest: 0.5, side: THREE.DoubleSide, roughness: 0.5, metalness: 0.25 });
  const yellow = new THREE.MeshStandardMaterial({ color: '#d4af37', roughness: 0.45, metalness: 0.35 });   // MERIDIAN gold
  const steel = new THREE.MeshStandardMaterial({ color: '#3b3f45', roughness: 0.5, metalness: 0.6 });
  const crane = new THREE.Group(); crane.position.set(-15.5, 0, -3); scene.add(crane);
  const mastGeo = new THREE.BoxGeometry(1.6, 1, 1.6); mastGeo.translate(0, 0.5, 0);
  const mast = new THREE.Mesh(mastGeo, latMat(mastTex)); mast.castShadow = true; crane.add(mast); reg(mast, edge('#ffe08a', 0.9));
  const slew = new THREE.Group(); crane.add(slew);
  const jibGeo = new THREE.BoxGeometry(31, 1.25, 1.25); jibGeo.translate(15.5, 0.62, 0);
  const jib = new THREE.Mesh(jibGeo, latMat(jibTex)); jib.castShadow = true; slew.add(jib); reg(jib, edge('#ffe08a', 0.9));
  const cjib = new THREE.Mesh(new THREE.BoxGeometry(10, 0.9, 1.6), yellow); cjib.position.set(-5, 0.45, 0); slew.add(cjib); reg(cjib, edge('#ffe08a', 0.9));
  const cw = new THREE.Mesh(new THREE.BoxGeometry(2.4, 2.4, 1.9), new THREE.MeshStandardMaterial({ color: '#9aa0a6', roughness: 0.9 })); cw.position.set(-8.6, -0.5, 0); slew.add(cw); reg(cw, edge('#ffe08a', 0.9));
  const cab = new THREE.Mesh(new THREE.BoxGeometry(2, 1.9, 1.8), yellow); cab.position.set(0.4, -1.0, 1.7); slew.add(cab); reg(cab, edge('#ffe08a', 0.9));
  const apex = new THREE.Mesh(new THREE.BoxGeometry(0.9, 6, 0.9), yellow); apex.position.set(0, 3.6, 0); slew.add(apex); reg(apex, edge('#ffe08a', 0.9));
  const tieG = new THREE.BufferGeometry(); tieG.setAttribute('position', new THREE.Float32BufferAttribute([0, 6.6, 0, 30.5, 1.25, 0, 0, 6.6, 0, -9.5, 0.9, 0], 3));
  const ties = new THREE.LineSegments(tieG, new THREE.LineBasicMaterial({ color: '#30343a' })); slew.add(ties);
  const trolley = new THREE.Mesh(new THREE.BoxGeometry(1.5, 0.5, 1.5), steel); slew.add(trolley); reg(trolley, edge('#ffe08a', 0.9));
  const cableG = new THREE.BufferGeometry(); cableG.setAttribute('position', new THREE.Float32BufferAttribute([0, 0, 0, 0, -1, 0], 3));
  const cable = new THREE.Line(cableG, new THREE.LineBasicMaterial({ color: '#1f2226' })); cable.frustumCulled = false; slew.add(cable);
  const hook = new THREE.Mesh(new THREE.BoxGeometry(0.7, 0.9, 0.7), yellow); slew.add(hook); reg(hook, edge('#ffe08a', 0.9));
  const beam = new THREE.Mesh(new THREE.BoxGeometry(6, 0.42, 0.42), steel); beam.castShadow = true; slew.add(beam); reg(beam, edge('#ffe08a', 0.9));

  /* ---------- dust in the light ---------- */
  const dustP = []; for (let i = 0; i < 260; i++) dustP.push((R() - 0.5) * 60, R() * 34, (R() - 0.5) * 50);
  const dustG = new THREE.BufferGeometry(); dustG.setAttribute('position', new THREE.Float32BufferAttribute(dustP, 3));
  const dust = new THREE.Points(dustG, new THREE.PointsMaterial({ map: dot, color: '#f0dca0', size: 0.35, transparent: true, opacity: 0.4, depthWrite: false, blending: THREE.AdditiveBlending }));
  scene.add(dust);

  /* ---------- name textures ---------- */
  const DISPLAY = '"Titillium Web", "Arial Narrow", sans-serif', MONO = '"JetBrains Mono", Consolas, monospace';
  function drawNames() {
    if (signTex) signTex.dispose();
    signTex = canvasTex(2048, 280, (g, w, h) => { g.clearRect(0, 0, w, h); let size = 210; g.font = `800 ${size}px ${DISPLAY}`;
      const txt = company.toUpperCase(); while (g.measureText(txt).width > w - 60 && size > 60) { size -= 6; g.font = `800 ${size}px ${DISPLAY}`; }
      g.fillStyle = '#fff'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(txt, w / 2, h / 2 + 8); });
    signMat.map = signTex; signMat.needsUpdate = true;
    if (bannerMat.map) bannerMat.map.dispose();
    bannerMat.map = canvasTex(3072, 230, (g, w, h) => { g.fillStyle = '#0a1d37'; g.fillRect(0, 0, w, h);
      g.fillStyle = '#d4af37'; g.fillRect(0, 0, 230, h); g.fillStyle = '#0a1d37'; g.fillRect(70, 60, 26, 110); g.fillRect(70, 144, 90, 26);
      let size = 120; g.font = `800 ${size}px ${DISPLAY}`; const t = company.toUpperCase();
      while (g.measureText(t).width > 1700 && size > 50) { size -= 4; g.font = `800 ${size}px ${DISPLAY}`; }
      g.fillStyle = '#ffffff'; g.textBaseline = 'middle'; g.fillText(t, 290, h / 2 + 6);
      g.font = `600 52px ${MONO}`; g.fillStyle = '#e5c76d'; g.textAlign = 'right'; g.fillText(`BUILDING THE  SINCE ${since}`, w - 60, h / 2 + 4); });
    bannerMat.needsUpdate = true;
  }
  drawNames();
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(drawNames);

  /* ---------- state ---------- */
  const keysPos = [[46, 7, 54], [47, 17, 44], [25, 32, 60], [-31, 40, 52], [-56, 15, 62]].map(a => new THREE.Vector3(...a));
  const keysTgt = [[0, 8, 0], [0, 11, 0], [0, 16, 0], [0, 19, 0], [1.5, 18.5, 0]].map(a => new THREE.Vector3(...a));
  const posCurve = new THREE.CatmullRomCurve3(keysPos, false, 'centripetal'), tgtCurve = new THREE.CatmullRomCurve3(keysTgt, false, 'centripetal');
  let H = new URLSearchParams(location.hash.slice(1));                  // parsed once per hash change, never per frame
  const readPin = () => { const v = H.get('p'); return v === null ? null : clamp(parseFloat(v)); };
  let pin = readPin(), still = H.has('still');
  let target = 0, prog = pin ?? 0, blueprint = H.has('bp'), visible = true, last = performance.now(), time = 0;
  let px = 0, py = 0, ppx = 0, ppy = 0, aspect = 1, secTop = 0, secSpan = 1;
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  addEventListener('pointermove', e => { if (e.pointerType === 'mouse') { px = e.clientX / innerWidth - 0.5; py = e.clientY / innerHeight - 0.5; } }, { passive: true });
  new IntersectionObserver(es => { visible = es[0].isIntersecting; }).observe(section);

  /* ---------- post: render (MSAA) -> bloom -> output (ACES + sRGB) -> grade ---------- */
  let samples = mobile ? 2 : 4;
  const rt = new THREE.WebGLRenderTarget(2, 2, { type: THREE.HalfFloatType, samples });
  const composer = new EffectComposer(renderer, rt);
  composer.addPass(new RenderPass(scene, camera));
  const BLOOM = mobile ? 0.45 : 0.5;
  const bloom = new UnrealBloomPass(new THREE.Vector2(256, 256), BLOOM, 0.6, 0.93); composer.addPass(bloom);
  composer.addPass(new OutputPass());
  const grade = new ShaderPass(GradeShader); composer.addPass(grade);

  let sizeKey = '';
  function size() {
    const w = canvas.clientWidth || innerWidth, h = canvas.clientHeight || innerHeight;
    const key = w + 'x' + h + '@' + dpr;
    if (key !== sizeKey) { sizeKey = key; renderer.setSize(w, h, false); composer.setPixelRatio(dpr); composer.setSize(w, h);
      grade.uniforms.uRes.value.set(w * dpr, h * dpr); }
    aspect = w / h; camera.aspect = aspect; camera.fov = aspect < 0.8 ? 52 : aspect < 1.2 ? 46 : 40;
    if (aspect < 0.8) camera.setViewOffset(w, h, 0, h * 0.13, w, h); else if (aspect > 1.15) camera.setViewOffset(w, h, -w * 0.2, 0, w, h); else camera.clearViewOffset();
    camera.updateProjectionMatrix();
    const r = section.getBoundingClientRect(); secTop = r.top + scrollY; secSpan = Math.max(1, r.height - innerHeight);
  }
  size(); addEventListener('resize', size); addEventListener('load', size);

  /* ---------- reflections: the sky's PMREM, pre-baked at 9 key moments over the first frames (never mid-scroll) ---------- */
  const ENV_N = 9, envMaps = new Array(ENV_N).fill(null); let envNext = 0, envCur = -1;

  function setBlueprint(on) {
    blueprint = !!on;
    swaps.forEach(([o, n, b]) => { o.material = blueprint ? b : n; });
    gridPlane.visible = blueprint; sky.visible = !blueprint; dust.visible = !blueprint; cityLights.visible = !blueprint; lamps.visible = !blueprint; pools.visible = !blueprint;
    scene.background = blueprint ? bpBg : null;
    survey.material.color.set(blueprint ? '#9fd0ff' : '#ffffff');
    glass.visible = true; lit.visible = !blueprint; halo.visible = !blueprint;
    bloom.strength = blueprint ? 0.25 : BLOOM; grade.uniforms.uOn.value = blueprint ? 0 : 1;
    envCur = -1; scene.environment = null;
  }
  const bpBg = new THREE.Color('#0a1d37');
  if (blueprint) setBlueprint(true);

  const tmpC = new THREE.Color(), plotA = new THREE.Color('#bf7148'), plotB = new THREE.Color('#ddd2c2'), duskFog = new THREE.Color('#1a2742');
  const camPos = new THREE.Vector3(), camTgt = new THREE.Vector3(), sunDir = new THREE.Vector3();
  const info = { p: 0, floor: 0, floors: FLOORS, built: 0 };
  // the sky + light for a progress value (also used to bake the reflections)
  function setSky(p) {
    const gold = ease(range(p, 0.42, 0.86)), dusk = ease(range(p, 0.86, 1.0));
    const A = PAL.day, B = PAL.golden, C = PAL.dusk, Z = PAL.blue, dawn = 1 - ease(range(p, 0.0, 0.2));
    for (let i = 0; i < PK.length; i++) { const k = PK[i]; pc[k].copy(A[k]).lerp(B[k], gold).lerp(C[k], dusk).lerp(Z[k], dawn); }
    const num = k => lerp(lerp(lerp(A[k], B[k], gold), C[k], dusk), Z[k], dawn);
    skyU.top.value.copy(pc.top); skyU.mid.value.copy(pc.mid); skyU.rose.value.copy(pc.rose); skyU.bot.value.copy(pc.bot); skyU.sunCol.value.copy(pc.sun);
    const el = THREE.MathUtils.degToRad(num('el')), az = THREE.MathUtils.degToRad(-35 - 25 * gold + 100 * dusk);
    sunDir.set(Math.cos(el) * Math.cos(az), Math.sin(el), Math.cos(el) * Math.sin(az)).normalize(); skyU.sunDir.value.copy(sunDir);
    skyU.sunAmt.value = 1 - dusk * 0.35; skyU.band.value = lerp(0.7, 0.5, dusk); skyU.hk.value = lerp(1.6, 3.2, dusk);
    sun.position.copy(sunDir).multiplyScalar(220).add(sun.target.position);
    sun.color.copy(pc.sun); sun.intensity = num('sunI');
    hemi.color.copy(pc.hs); hemi.groundColor.copy(pc.hg); hemi.intensity = num('hI');
    renderer.toneMappingExposure = num('exp');
    return dusk;
  }
  function update(p, dt) {
    const sp = range(p, 0.2, 0.62), curTop = sp * TOP;
    // foundation and survey
    foundation.position.y = -0.6 - 1.7 * (1 - ease(range(p, 0.08, 0.2)));
    survey.material.opacity = 0.9 * (1 - range(p, 0.13, 0.22)); survey.visible = survey.material.opacity > 0.01 || blueprint;
    if (blueprint) survey.material.opacity = 0.55;
    // frame, floor by floor
    let i = 0;
    for (let f = 0; f < FLOORS; f++) {
      const t = clamp(sp * FLOORS - f), gc = ease(range(t, 0, 0.62));
      for (const x of COLS_X) for (const z of COLS_Z) {
        m4.compose(v3.set(x, f * FH, z), q.identity(), s3.set(1, gc > 0 ? Math.max((FH - SLAB) * gc, 0.001) : 0.0001, 1)); cols.setMatrixAt(i++, m4);
      }
      const gs = range(t, 0.55, 1), drop = (1 - easeOut(gs)) * 3.2, sc = gs > 0 ? 0.94 + 0.06 * gs : 0.0001;
      m4.compose(v3.set(0, (f + 1) * FH - SLAB / 2 + drop, 0), q.identity(), s3.set(sc, gs > 0 ? 1 : 0.0001, sc)); slabs.setMatrixAt(f, m4);
      scaf[f].visible = t > 0 && p < 0.88;
    }
    cols.instanceMatrix.needsUpdate = true; slabs.instanceMatrix.needsUpdate = true;
    scafMat.opacity = 0.85 * (1 - range(p, 0.79, 0.88));
    core.scale.y = sp > 0 ? Math.min(curTop + 1.6, TOP + 3) : 0.0001;
    roof.visible = sp >= 1; roof.position.y = TOP;
    canopy.visible = p > 0.82; canopy.scale.x = ease(range(p, 0.82, 0.88)) || 0.0001;
    // glass, lagging the frame
    const gp = range(p, 0.44, 0.82); let li = 0;
    panels.forEach((pn, k) => {
      const t2 = clamp(gp * FLOORS - pn.f), s = easeOut(range(t2, pn.k * 0.7, pn.k * 0.7 + 0.3));
      const hgt = FH - SLAB - 0.18;
      m4.compose(v3.set(pn.x, pn.y, pn.z), q.identity(), s3.set(s > 0 ? pn.sx * (pn.sx > 1 ? s : 1) : 0.0001, s > 0 ? hgt : 0.0001, s > 0 ? pn.sz * (pn.sz > 1 ? s : 1) : 0.0001));
      glass.setMatrixAt(k, m4);
      if (pn.lit) {
        q.setFromUnitVectors(v3.set(0, 0, 1), s3.set(...pn.n));
        const out = 0.045; m4.compose(v3.set(pn.x + pn.n[0] * out, pn.y, pn.z + pn.n[2] * out), q, s3.set(s > 0 ? 2.5 : 0.0001, s > 0 ? hgt - 0.42 : 0.0001, 1));
        lit.setMatrixAt(li++, m4);
      }
    });
    glass.instanceMatrix.needsUpdate = true; lit.instanceMatrix.needsUpdate = true;
    // hoarding down, plaza and palms up
    const down = ease(range(p, 0.84, 0.92)); hoard.position.y = -HH * 1.05 * down; hoard.visible = down < 1;
    const pave = ease(range(p, 0.86, 0.94)); plotMat.color.copy(plotA).lerp(plotB, pave);
    palms.forEach(({ p: pl, d }) => pl.scale.setScalar(Math.max(0.001, easeOut(range(p, 0.88 + d, 0.95 + d)))));
    // crane: climbs with the frame, slews, lifts steel, then comes down
    const dis = ease(range(p, 0.84, 0.93));
    const mastH = Math.max(24, curTop + 9.5) * (1 - dis) + 0.001;
    crane.visible = dis < 0.999;
    mast.scale.y = mastH; mastTex.repeat.set(1, mastH / 1.6); slew.position.y = mastH;
    const sway = reduce ? 0 : Math.sin(time * 0.17) * 0.32;
    slew.rotation.y = -0.18 + sway;
    const r = 15 + (reduce ? 0 : Math.sin(time * 0.11) * 3.5);
    let hookY;
    if (sp > 0 && sp < 1) { const lt = (sp * FLOORS) % 1;
      hookY = lt < 0.3 ? lerp(curTop + 4, 1.2, ease(lt / 0.3)) : lt < 0.4 ? 1.2 : lerp(1.2, curTop + 4.5, ease(range(lt, 0.4, 0.92))); }
    else hookY = Math.max(6, mastH - 7);
    const hy = hookY - mastH;
    trolley.position.set(r, -0.25, 0); hook.position.set(r, hy, 0); beam.position.set(r, hy - 0.9, 0);
    beam.visible = sp > 0 && sp < 1; beam.rotation.y = Math.sin(time * 0.5) * 0.25;
    const cp = cableG.attributes.position; cp.setXYZ(0, r, -0.5, 0); cp.setXYZ(1, r, hy + 0.45, 0); cp.needsUpdate = true;
    // sky and light: navy blue hour -> clear day -> golden hour -> navy dusk (MERIDIAN, round 8)
    const dusk = setSky(p), litAmt = ease(range(p, 0.88, 1.0));
    if (!blueprint) { scene.fog.color.copy(pc.fog).lerp(duskFog, dusk * 0.5); const air = range(p, 0, 0.86); scene.fog.near = lerp(lerp(140, 95, air), 70, dusk); scene.fog.far = lerp(lerp(1050, 720, air), 520, dusk); }
    else { scene.fog.color.copy(bpBg); scene.fog.near = 90; scene.fog.far = 330; }
    grade.uniforms.uDusk.value = dusk;
    const town = Math.max(litAmt, 0.85 * (1 - ease(range(p, 0.02, 0.2))));     // round 8: the town is still lit at blue hour, the first screen
    litMat.opacity = litAmt; litMat.color.setScalar(1 + 0.6 * litAmt); cityLights.material.opacity = town * 0.55;   // gold windows, never white
    cityU.uNight.value = town; lamps.material.opacity = town; poolMat.opacity = town * 0.15;
    glassU.uGTop.value.copy(pc.mid).lerp(pc.sun, 0.35); glassU.uGBot.value.copy(pc.hs).lerp(pc.rose, 0.3); glassU.uGAmt.value = 1 - 0.55 * litAmt; glassU.uTopY.value = TOP;
    if (!blueprint && bloom.enabled) { bloom.threshold = lerp(0.93, 0.8, Math.max(litAmt, town)); bloom.strength = lerp(BLOOM * 0.8, BLOOM * 1.1, Math.max(litAmt, town)); }
    signMat.color.setScalar(0.85 + 0.65 * litAmt); halo.material.opacity = litAmt * 0.26;
    dust.material.opacity = 0.5 * (1 - dusk);
    if (!reduce) { const dp = dustG.attributes.position; for (let k = 0; k < dp.count; k++) { let y = dp.getY(k) + dt * 0.35; if (y > 34) y = 0; dp.setY(k, y); } dp.needsUpdate = true; }
    // reflections: nearest pre-baked sky
    if (!blueprint) { const k = Math.round(p * (ENV_N - 1)); if (k !== envCur && envMaps[k]) { scene.environment = envMaps[k].texture; envCur = k; } }
    // camera
    const cp2 = ease(p) * 0.15 + p * 0.85;
    posCurve.getPoint(cp2, camPos); tgtCurve.getPoint(cp2, camTgt);
    if (aspect < 1) camPos.sub(camTgt).multiplyScalar(1 + (1 - aspect) * 0.45).add(camTgt);
    // the turn (Handover only): the finger orbits the camera around the tower's axis; the camera rises over the city off the open front
    turnStep(dt, p);
    const yw = turn.yaw * turn.gate;
    if (yw !== 0) {
      const dx = camPos.x - camTgt.x, dz = camPos.z - camTgt.z, c = Math.cos(yw), s = Math.sin(yw);
      camPos.x = camTgt.x + dx * c - dz * s; camPos.z = camTgt.z + dx * s + dz * c;
      const az = Math.abs(Math.atan2(camPos.x, camPos.z));
      camPos.y += ease(range(az, 0.6, 1.35)) * 16;
    }
    ppx += (px - ppx) * 0.05; ppy += (py - ppy) * 0.05;
    camera.position.copy(camPos).add(v3.set(ppx * 4, -ppy * 2.5, 0)); camera.lookAt(camTgt);
    sky.position.copy(camera.position);
    info.p = p; info.floor = Math.min(FLOORS, Math.floor(sp * FLOORS + (sp > 0 ? 1 : 0))); info.built = Math.round(range(p, 0.08, 0.94) * 100);
    return info;
  }

  function progress() { const hold = (+section.dataset.hold || 0) * innerHeight / 100; return clamp((scrollY - secTop - hold) / Math.max(1, secSpan - hold)); }

  /* ---------- the turn: a horizontal drag (finger or mouse) rotates the finished tower; vertical moves stay page scroll ----------
     touch-action: pan-y lets the browser keep every vertical swipe; the first 6 px decide: sideways = turn, else let go.
     Inertia after release, then it eases back to the front after 2.5 s of rest. #yaw=1.2 pins it for screenshots. */
  const turn = { yaw: H.has('yaw') ? parseFloat(H.get('yaw')) || 0 : 0, vel: 0, drag: false, idle: 0, gate: 0, can: false, used: false };
  const wrapPI = a => a - Math.PI * 2 * Math.round(a / (Math.PI * 2));
  function turnStep(dt, p) {
    turn.gate = H.has('yaw') ? 1 : ease(range(p, 0.93, 0.985));
    const can = p > 0.955;
    if (can !== turn.can) { turn.can = can; section.classList.toggle('can-turn', can); }
    if (turn.gate === 0 && !turn.drag) { turn.yaw = H.has('yaw') ? turn.yaw : 0; turn.vel = 0; return; }
    if (turn.drag || H.has('yaw')) return;
    turn.yaw += turn.vel * dt; turn.vel *= Math.exp(-dt * 2.4);
    if (Math.abs(turn.vel) < 0.03) { turn.vel = 0; turn.idle += dt;
      if (turn.idle > 2.5) { turn.yaw = wrapPI(turn.yaw); turn.yaw += -turn.yaw * (1 - Math.exp(-dt * 1.1)); if (Math.abs(turn.yaw) < 0.0005) turn.yaw = 0; } }
    else turn.idle = 0;
  }
  canvas.style.touchAction = 'pan-y';
  let tId = null, tx0 = 0, ty0 = 0, tlx = 0, tlt = 0, tDecided = false;
  canvas.addEventListener('pointerdown', e => {
    if (!turn.can || reduce) return;
    tId = e.pointerId; tx0 = tlx = e.clientX; ty0 = e.clientY; tlt = performance.now(); tDecided = false; turn.vel = 0;
  });
  canvas.addEventListener('pointermove', e => {
    if (e.pointerId !== tId) return;
    const dx = e.clientX - tx0, dy = e.clientY - ty0;
    if (!tDecided) {
      if (Math.hypot(dx, dy) < 6) return;
      if (Math.abs(dx) < Math.abs(dy) * 1.15) { tId = null; return; }           // vertical: it is the page's scroll
      tDecided = true; turn.drag = true; try { canvas.setPointerCapture(e.pointerId); } catch (er) {}
      if (!turn.used) { turn.used = true; section.classList.add('turned'); }
      if (onTurn) onTurn('start');
    }
    const now = performance.now(), k = 3.6 / Math.max(320, canvas.clientWidth);
    const d = (e.clientX - tlx) * k; turn.yaw += d; turn.idle = 0;
    turn.vel = lerp(turn.vel, d / Math.max(0.008, (now - tlt) / 1000), 0.45);
    tlx = e.clientX; tlt = now;
  });
  const tEnd = e => { if (e.pointerId !== tId) return; tId = null;
    if (turn.drag) { turn.drag = false; if (performance.now() - tlt > 90) turn.vel = 0; turn.vel = clamp(turn.vel, -6, 6); if (onTurn) onTurn('end', turn.vel); } };
  canvas.addEventListener('pointerup', tEnd); canvas.addEventListener('pointercancel', tEnd);
  function bakeEnv() {                       // one sky per frame until all 9 exist, then the current one again
    const k = envNext++; setSky(k / (ENV_N - 1)); envMaps[k] = pmrem.fromScene(envScene, 0, 1, 1200);
  }
  // adaptive quality: average frame over 40 ms (under 25 fps) for ~2 s - iOS Low Power Mode caps at 30 fps, that is not slow -> step down (pixel ratio + MSAA, then bloom + shadows)
  let frames = 0, slowT = 0, tier = 0, avg = 16;
  function degrade() {
    tier++;
    if (tier === 1) { dpr = Math.max(1, Math.min(dpr, 1.5)); samples = 0; composer.renderTarget1.samples = 0; composer.renderTarget2.samples = 0;
      composer.renderTarget1.dispose(); composer.renderTarget2.dispose(); size(); }
    else if (tier === 2) { bloom.enabled = false; sun.castShadow = false; dpr = Math.min(dpr, 1.25); size(); }
  }
  function frame(now) {
    const ms = now - last, dt = Math.min(0.05, ms / 1000); last = now; time += dt;
    if (envNext < ENV_N) { bakeEnv(); last = performance.now(); }
    target = pin ?? progress();
    prog = pin ?? prog + (target - prog) * (1 - Math.exp(-dt * 6));     // eased every frame: no jumps from the wheel
    if (Math.abs(target - prog) < 0.00005) prog = target;
    if (visible || frames < 2) {
      const r = update(prog, dt);
      grade.uniforms.uTime.value = time;
      composer.render(dt);
      if (onFrame) onFrame(r, camera, project);
      frames++;
      if (pin === null && frames > 20 && envNext >= ENV_N && tier < 2 && !document.hidden) {
        avg += (Math.min(ms, 100) - avg) * 0.05;
        slowT = avg > 40 ? slowT + ms : 0;
        if (slowT > 2000) { degrade(); slowT = 0; avg = 16; }
      }
    }
    if (pin !== null && still && frames > 14 && envNext >= ENV_N) return;   // screenshots: stop once the pinned frame is drawn
    requestAnimationFrame(frame);
  }
  const pv = new THREE.Vector3(), pout = [0, 0, false];
  function project(x, y, z) { pv.set(x, y, z).project(camera); pout[0] = (pv.x + 1) / 2 * canvas.clientWidth; pout[1] = (1 - pv.y) / 2 * canvas.clientHeight; pout[2] = pv.z < 1; return pout; }
  requestAnimationFrame(frame);
  addEventListener('hashchange', () => { H = new URLSearchParams(location.hash.slice(1)); const wasStill = still && pin !== null;
    pin = readPin(); still = H.has('still'); setBlueprint(H.has('bp')); if (wasStill) requestAnimationFrame(frame); });

  return {
    setBlueprint, get blueprint() { return blueprint; },
    setName(n, s) { company = n || company; since = s || since; drawNames(); },
    dims: { TOP, W, D }
  };
}
