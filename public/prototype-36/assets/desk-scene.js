// 33 «Рабочий стол на плате»: сцена 13 как обои. Дорожки приглушены под окнами и текстом, импульс бежит от окна при открытии и отпускании.
import * as THREE from './vendor/three.module.min.js';

let W = 1440, H = 900; // размеры страницы, обновляются при изменении окна браузера
const root = document.documentElement;
const $ = (s, r = document) => r.querySelector(s);
const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
const easeOut = t => 1 - Math.pow(1 - t, 3);
const easeOutBack = t => { const c = 1.35; return 1 + (c + 1) * Math.pow(t - 1, 3) + c * Math.pow(t - 1, 2); };
const easeInOut = t => (t < .5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);
const wx = x => x - W / 2, wy = y => H / 2 - y;
const url = f => new URL(f, import.meta.url).href;


function rng(seed) {
  let a = seed >>> 0;
  return () => { a |= 0; a = (a + 0x6D2B79F5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}

// ---------- геометрия дорожек ----------
const DIRS = [[1, 0], [1, 1], [0, 1], [-1, 1], [-1, 0], [-1, -1], [0, -1], [1, -1]].map(([x, y]) => { const l = Math.hypot(x, y); return [x / l, y / l]; });

function offsetPoly(pts, d) {
  const n = pts.length, nor = [], out = [];
  for (let i = 0; i < n - 1; i++) { const dx = pts[i + 1][0] - pts[i][0], dy = pts[i + 1][1] - pts[i][1], l = Math.hypot(dx, dy) || 1; nor.push([-dy / l, dx / l]); }
  for (let i = 0; i < n; i++) {
    let m;
    if (i === 0) m = nor[0]; else if (i === n - 1) m = nor[n - 2];
    else {
      const a = nor[i - 1], b = nor[i]; let mx = a[0] + b[0], my = a[1] + b[1]; const l = Math.hypot(mx, my);
      if (l < 1e-4) m = a; else { mx /= l; my /= l; const k = 1 / Math.max(mx * a[0] + my * a[1], .55); m = [mx * k, my * k]; }
    }
    out.push([pts[i][0] + m[0] * d, pts[i][1] + m[1] * d]);
  }
  return out;
}

function chamfer(pts, c) {
  const out = [pts[0]];
  for (let i = 1; i < pts.length - 1; i++) {
    const a = pts[i - 1], b = pts[i], d = pts[i + 1];
    const l1 = Math.hypot(b[0] - a[0], b[1] - a[1]), l2 = Math.hypot(d[0] - b[0], d[1] - b[1]), cc = Math.min(c, l1 / 2, l2 / 2);
    out.push([b[0] + (a[0] - b[0]) / l1 * cc, b[1] + (a[1] - b[1]) / l1 * cc], [b[0] + (d[0] - b[0]) / l2 * cc, b[1] + (d[1] - b[1]) / l2 * cc]);
  }
  out.push(pts[pts.length - 1]);
  return out;
}

function walk(start, dir, rand) {
  const pts = [start.slice()]; let p = start.slice(), d = dir, len = 0;
  const target = 520 + rand() * 1000;
  while (len < target) {
    const L = 60 + Math.floor(rand() * 9) * 30;
    p = [p[0] + DIRS[d][0] * L, p[1] + DIRS[d][1] * L]; pts.push(p); len += L;
    if (p[0] < -80 || p[0] > W + 80 || p[1] < -80 || p[1] > H + 80) break;
    const sign = rand() < .5 ? 1 : -1, dl = 20 + Math.floor(rand() * 3) * 14, mode = rand();
    if (mode < .84) {
      const d1 = (d + sign + 8) % 8;
      p = [p[0] + DIRS[d1][0] * dl, p[1] + DIRS[d1][1] * dl]; pts.push(p); len += dl;
      if (mode >= .42) d = (d + 2 * sign + 8) % 8;
    }
  }
  return pts;
}

class Ribbons {
  constructor() { this.pos = []; this.s = []; this.side = []; this.info = []; this.idx = []; this.n = 0; }
  add(pts, w, kind, seed, speed) {
    let len = 0; const S = [0];
    for (let i = 1; i < pts.length; i++) { len += Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]); S.push(len); }
    const L = offsetPoly(pts, w / 2), R = offsetPoly(pts, -w / 2), base = this.n;
    for (let i = 0; i < pts.length; i++) {
      for (const [p, sd] of [[L[i], 1], [R[i], -1]]) { this.pos.push(wx(p[0]), wy(p[1]), 0); this.s.push(S[i]); this.side.push(sd); this.info.push(len, seed, speed, kind); this.n++; }
    }
    for (let i = 0; i < pts.length - 1; i++) { const a = base + i * 2; this.idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); }
  }
  geometry() {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.pos, 3));
    g.setAttribute('aS', new THREE.Float32BufferAttribute(this.s, 1));
    g.setAttribute('aSide', new THREE.Float32BufferAttribute(this.side, 1));
    g.setAttribute('aInfo', new THREE.Float32BufferAttribute(this.info, 4));
    g.setIndex(this.idx);
    return g;
  }
}

function buildNetwork(rand, routeRects) {
  const rb = new Ribbons(), vias = [];
  const bundles = Math.round(26 * (W * H) / (1440 * 900));
  for (let b = 0; b < bundles; b++) {
    const edge = rand();
    let start, dir;
    if (edge < .22) { start = [-40, 40 + Math.floor(rand() * ((H - 60) / 10)) * 10]; dir = 0; }
    else if (edge < .44) { start = [W + 40, 40 + Math.floor(rand() * ((H - 60) / 10)) * 10]; dir = 4; }
    else if (edge < .58) { start = [40 + Math.floor(rand() * ((W - 80) / 10)) * 10, -40]; dir = 2; }
    else if (edge < .72) { start = [40 + Math.floor(rand() * ((W - 80) / 10)) * 10, H + 40]; dir = 6; }
    else { start = [Math.floor(rand() * (W / 10)) * 10, Math.floor(rand() * (H / 10)) * 10]; dir = Math.floor(rand() * 4) * 2; }
    const base = walk(start, dir, rand);
    const k = 2 + Math.floor(rand() * 4), gap = 12;
    for (let i = 0; i < k; i++) {
      const pts = offsetPoly(base, (i - (k - 1) / 2) * gap);
      const pulse = rand() < .72 ? 1 : 0;
      rb.add(pts, 2.2, pulse, rand(), 110 + rand() * 210);
      for (const e of [pts[0], pts[pts.length - 1]]) if (e[0] > 8 && e[0] < W - 8 && e[1] > 8 && e[1] < H - 8) vias.push([e[0], e[1], 0]);
    }
  }
  return { rb, vias };
}

function viaGeometry(vias) {
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(vias.flatMap(v => [wx(v[0]), wy(v[1]), 0]), 3));
  g.setAttribute('aKind', new THREE.Float32BufferAttribute(vias.map(v => v[2]), 1));
  return g;
}

// ---------- шейдеры ----------
const MASKS = 16;
const maskGLSL = `
  uniform vec4 uMask[${MASKS}]; uniform float uMaskK[${MASKS}];
  float maskAt(vec2 p){
    float m = 1.;
    for (int i = 0; i < ${MASKS}; i++) {
      vec2 q = abs(p - uMask[i].xy) - uMask[i].zw;
      float dist = max(q.x, q.y);
      m *= mix(uMaskK[i], 1., smoothstep(0., 40., dist));
    }
    return m;
  }`;
const introGLSL = `
  uniform float uIntro, uRev; uniform vec2 uCenter;
  float revealAt(vec2 p){ float r = length(p - uCenter) / uRev; return uIntro * 1.6 - r; }`;

function traceMaterial(shared) {
  return new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, uniforms: shared,
    vertexShader: `
      attribute float aS; attribute float aSide; attribute vec4 aInfo;
      varying float vS; varying float vSide; varying vec4 vInfo; varying vec2 vW;
      void main(){ vS = aS; vSide = aSide; vInfo = aInfo; vec4 wp = modelMatrix * vec4(position, 1.); vW = wp.xy; gl_Position = projectionMatrix * viewMatrix * wp; }`,
    fragmentShader: `
      uniform float uTime, uSel, uSelT, uPtrK; uniform vec2 uPtr; uniform vec3 uBurst;
      varying float vS; varying float vSide; varying vec4 vInfo; varying vec2 vW;
      ${maskGLSL}${introGLSL}
      void main(){
        float front = revealAt(vW);
        float vis = smoothstep(0., .07, front);
        float edge = exp(-pow(front / .045, 2.));
        float aa = 1. - smoothstep(.25, 1., abs(vSide));
        float pk = exp(-dot(vW - uPtr, vW - uPtr) / (2. * 210. * 210.)) * uPtrK;
        float kind = vInfo.w;
        vec3 col; float a;
        if (kind > 9.5) {
          float sel = step(abs(uSel - (kind - 10.)), .5);
          vec3 base = mix(vec3(.17,.25,.35), vec3(.55,.33,.2), sel);
          float cyc = vInfo.x + 360.;
          float head = mod((uTime - uSelT) * 460., cyc);
          float d = head - vS;
          float tail = 150.;
          float pI = (d > 0. && d < tail) ? pow(1. - d / tail, 2.2) : 0.;
          float tip = exp(-d * d / 50.);
          col = base * (.85 + .5 * pk) + sel * (vec3(1.,.66,.42) * (pI * .95 + tip * .9));
          a = aa * vis;
        } else {
          float m = maskAt(vW);
          vec3 base = vec3(.125,.20,.29) * (.85 + 1.5 * pk);
          float cyc = vInfo.x + 560.;
          float head = mod(uTime * vInfo.z + vInfo.y * cyc, cyc);
          float d = head - vS;
          float tail = 170.;
          float pI = (d > 0. && d < tail) ? pow(1. - d / tail, 2.6) : 0.;
          float tip = exp(-d * d / 40.);
          float pulse = vInfo.w > .5 ? (pI * .75 + tip * .65) : 0.;
          col = base * mix(.4, 1., m) + vec3(.55,.80,.98) * pulse * m * m * (1. + 1.4 * pk);
          a = aa * vis;
        }
        col += vec3(.45,.65,.85) * edge * .55;
        if (uBurst.z >= 0.) {
          float br = length(vW - uBurst.xy);
          float wave = exp(-pow((br - uBurst.z * 1100.) / 58., 2.)) * (1. - smoothstep(0., 1.6, uBurst.z));
          col += vec3(1., .62, .38) * wave * (.3 + .7 * maskAt(vW)) * .95;
        }
        gl_FragColor = vec4(col * a, 1.);
      }`
  });
}

function viaMaterial(shared, px) {
  return new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: shared,
    vertexShader: `
      attribute float aKind; varying float vKind; varying vec2 vW; uniform float uPx;
      void main(){ vKind = aKind; vec4 wp = modelMatrix * vec4(position, 1.); vW = wp.xy; gl_Position = projectionMatrix * viewMatrix * wp; gl_PointSize = (aKind > 9.5 ? 10. : 8.) * uPx; }`,
    fragmentShader: `
      uniform float uSel, uPtrK; uniform vec2 uPtr;
      varying float vKind; varying vec2 vW;
      ${maskGLSL}${introGLSL}
      void main(){
        float front = revealAt(vW); float vis = smoothstep(0., .07, front);
        float r = length(gl_PointCoord - .5) * 2.;
        float ring = (1. - smoothstep(.82, 1., r)) * smoothstep(.42, .6, r);
        float hole = 0.;
        float pk = exp(-dot(vW - uPtr, vW - uPtr) / (2. * 210. * 210.)) * uPtrK;
        vec3 col = vec3(.18,.28,.40) * (1. + 1.8 * pk);
        float m = 1.;
        if (vKind > 9.5) { float sel = step(abs(uSel - (vKind - 10.)), .5); col = mix(vec3(.24,.33,.44), vec3(.95,.58,.36), sel); }
        else m = mix(.5, 1., maskAt(vW));
        gl_FragColor = vec4(col * (ring + hole) * m * vis, 1.);
      }`
  });
}

async function start() {
  const canvas = $('#gl');
  if (!canvas) throw new Error('no canvas');
  await document.fonts.ready;
  const narrow = () => matchMedia('(max-width:1279px)').matches;
  const dims = () => narrow() ? [Math.max(320, document.documentElement.clientWidth), Math.max(480, window.innerHeight)] : [Math.max(1280, document.body.clientWidth), Math.max(760, document.body.clientHeight)];
  const measure = () => { [W, H] = dims(); canvas.style.width = narrow() ? W + 'px' : ''; canvas.style.height = narrow() ? H + 'px' : ''; };
  const pixelRatio = () => { const r = Math.min(window.devicePixelRatio || 1, 1.5); return W * H * r * r > 3.2e6 ? Math.max(1, Math.sqrt(3.2e6 / (W * H))) : r; };
  measure();
  const IDS = ['projects', 'terminal', 'flow', 'contact'];
  const FAR = [0, 6000, 1, 1];
  const uMask = Array.from({ length: MASKS }, () => new THREE.Vector4(...FAR)), uMaskK = Array(MASKS).fill(1);
  const winState = {}, maskWin = {}, maskTape = {};
  const box = el => { const r = el.getBoundingClientRect(); return { x: r.left, y: r.top, w: r.width, h: r.height }; };
  const setMask = (i, r, pad, k) => { uMask[i].set(wx(r.x + r.w / 2), wy(r.y + r.h / 2), r.w / 2 + pad, r.h / 2 + pad); uMaskK[i] = k; };
  const plate = new THREE.Vector4(0, 0, 1, 1);
  let glowTarget = 0;
  const WPAD = 8;
  function updateMasks() {
    if (narrow()) {
      // телефон и планшет: окна непрозрачные и идут потоком, дорожки под ними не нужны, маски отключены
      for (let i = 0; i < MASKS; i++) { uMask[i].set(...FAR); uMaskK[i] = 1; }
      for (const k of Object.keys(maskWin)) delete maskWin[k];
      IDS.forEach(id => { const el = document.getElementById(id), r = box(el); winState[id] = el.hidden ? { hidden: true, x: 0, y: 0, w: 0, h: 0 } : { hidden: false, x: Math.round(r.x * 10) / 10, y: Math.round(r.y * 10) / 10, w: Math.round(r.w * 10) / 10, h: Math.round(r.h * 10) / 10 }; });
      glowTarget = 0;
      return;
    }
    setMask(0, box($('.offer')), 16, 1); /* без затемнения под текстом: фон убран по просьбе */ setMask(1, box($('.menubar')), 0, .6); setMask(2, box($('.footer')), 6, .6);
    setMask(7, box($('.tape')), 6, .6); { const m = uMask[7]; Object.assign(maskTape, { x: Math.round((m.x + W / 2 - (m.z - 6)) * 10) / 10, y: Math.round((H / 2 - m.y - (m.w - 6)) * 10) / 10, w: Math.round((m.z - 6) * 20) / 10, h: Math.round((m.w - 6) * 20) / 10 }); }
    glowTarget = 0;
    IDS.forEach((id, i) => {
      const el = document.getElementById(id), hidden = el.hidden;
      if (hidden) { uMask[3 + i].set(...FAR); uMaskK[3 + i] = 1; winState[id] = { hidden: true, x: 0, y: 0, w: 0, h: 0 }; delete maskWin[id]; return; }
      const dk = $('.desktop').getBoundingClientRect(), r = { x: dk.left + el.offsetLeft, y: dk.top + el.offsetTop, w: el.offsetWidth, h: el.offsetHeight }; // layout box: ignores the open-animation transform
      setMask(3 + i, r, WPAD, .2);
      winState[id] = { hidden: false, x: Math.round(r.x * 10) / 10, y: Math.round(r.y * 10) / 10, w: Math.round(r.w * 10) / 10, h: Math.round(r.h * 10) / 10 };
      const m = uMask[3 + i];
      maskWin[id] = { x: Math.round((m.x + W / 2 - (m.z - WPAD)) * 10) / 10, y: Math.round((H / 2 - m.y - (m.w - WPAD)) * 10) / 10, w: Math.round((m.z - WPAD) * 20) / 10, h: Math.round((m.w - WPAD) * 20) / 10 };
      if (id === 'projects') { plate.set(wx(r.x + r.w / 2), wy(r.y + r.h / 2), r.w / 2, r.h / 2); glowTarget = 1; }
    });
  }
  updateMasks();

  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: false, powerPreference: 'high-performance' });
  renderer.setPixelRatio(pixelRatio());
  renderer.setSize(W, H, false);
  renderer.setClearColor(0x0a1017, 1);
  const scene = new THREE.Scene();
  const D = 3200, fovOf = () => 2 * Math.atan(H / 2 / D) * 180 / Math.PI, fov = fovOf();
  const camera = new THREE.PerspectiveCamera(fov, W / H, 100, 8000);
  camera.position.set(0, 0, D);

  const shared = {
    uTime: { value: 0 }, uIntro: { value: 0 }, uCenter: { value: new THREE.Vector2(plate.x, plate.y) }, uRev: { value: 900 * Math.max(1, Math.hypot(W, H) / 1698) }, uVig: { value: new THREE.Vector2(W * .569, H * .578) },
    uSel: { value: 0 }, uSelT: { value: 0 }, uPtr: { value: new THREE.Vector2(0, 0) }, uPtrK: { value: 0 },
    uBurst: { value: new THREE.Vector3(0, 0, -1) },
    uMask: { value: uMask }, uMaskK: { value: uMaskK }, uPx: { value: renderer.getPixelRatio() }
  };

  // ---- фон: сетка точек и свечение за окном проектов
  const bgMat = new THREE.ShaderMaterial({
    depthWrite: false, uniforms: { ...shared, uPlate: { value: plate }, uGlow: { value: 0 } },
    vertexShader: 'varying vec2 vW; void main(){ vec4 wp = modelMatrix * vec4(position, 1.); vW = wp.xy; gl_Position = projectionMatrix * viewMatrix * wp; }',
    fragmentShader: `
      uniform float uPtrK, uGlow; uniform vec2 uPtr, uVig; uniform vec4 uPlate; varying vec2 vW;
      ${introGLSL}
      float sdBox(vec2 p, vec2 b){ vec2 d = abs(p) - b; return length(max(d, 0.)) + min(max(d.x, d.y), 0.); }
      void main(){
        vec2 p = vW;
        vec3 col = vec3(.039,.063,.090);
        float vis = smoothstep(0., .08, revealAt(p));
        vec2 q = mod(p + 12., 24.) - 12.;
        float dots = smoothstep(1.4, .4, length(q));
        vec2 c = mod(p + 60., 120.) - 60.;
        float cross = smoothstep(1.2, .3, abs(c.x)) * smoothstep(8., 6., abs(c.y)) + smoothstep(1.2, .3, abs(c.y)) * smoothstep(8., 6., abs(c.x));
        float gk = .55 + .45 * exp(-pow(length(p - uPlate.xy) / 820., 2.));
        col += vec3(.14,.22,.31) * (dots * .20 + cross * .34) * gk * vis;
        float sd = sdBox(p - uPlate.xy, uPlate.zw);
        col += vec3(.09,.21,.32) * exp(-max(sd, 0.) / 95.) * .5 * vis * uGlow;
        float pd = length(p - uPtr);
        col += vec3(.08,.16,.24) * exp(-pd * pd / (2. * 230. * 230.)) * uPtrK * .5;
        col *= 1. - .38 * smoothstep(.55, 1.5, length(p / uVig));
        gl_FragColor = vec4(col, 1.);
      }`
  });
  const bg = new THREE.Mesh(new THREE.PlaneGeometry(1700, 1100), bgMat); bg.position.z = -140; bg.renderOrder = 0; bg.scale.set((W + 260) / 1700, (H + 200) / 1100, 1); scene.add(bg);

  // ---- дорожки (сеть с лёгким параллаксом)
  const netLayer = new THREE.Group(); netLayer.position.z = -60; scene.add(netLayer);
  const tm = traceMaterial(shared), vm = viaMaterial(shared);
  let netMesh = null, netVias = null;
  function buildNet() {
    if (netMesh) { netLayer.remove(netMesh, netVias); netMesh.geometry.dispose(); netVias.geometry.dispose(); }
    const rand = rng(20261117);
  const net = buildNetwork(rand);
  const inMask = (x, y) => [0, 1, 2, 3, 4, 5].some(i => Math.abs(wx(x) - uMask[i].x) < uMask[i].z && Math.abs(wy(y) - uMask[i].y) < uMask[i].w);
  net.vias = net.vias.filter(v => !inMask(v[0], v[1]));
  
  
  netMesh = new THREE.Mesh(net.rb.geometry(), tm); netMesh.frustumCulled = false; netMesh.renderOrder = 1; netLayer.add(netMesh);
  
  netVias = new THREE.Points(viaGeometry(net.vias), vm); netVias.frustumCulled = false; netVias.renderOrder = 2; netLayer.add(netVias);
  }
  buildNet();

  // ---- состояние
  let motionOn = !reduce, ambient = reduce ? 9 : 0, introT = reduce ? 9 : 0, introDone = reduce, introEmitted = false;
  let pointer = { x: .5, y: .5 }, ptrTarget = { x: 0, y: 0 }, ptr = { x: 0, y: 0 }, ptrActive = false, ptrUntil = 0;
  let burstOn = false, dirty = false, glowK = 0;
  const state = window.__wall = { ready: false, project: 0, introDone, motion: motionOn, frames: 0, active: false, bursts: 0, drags: 0, windows: winState, maskWin, maskTape, size: [W, H] };
  updateMasks();

  const fire = rect => {
    if (reduce || !motionOn || !introDone) return;
    const cx = rect ? rect.x + rect.w / 2 : W / 2, cy = rect ? rect.y + rect.h / 2 : H / 2;
    shared.uBurst.value.set(wx(cx), wy(cy), 0); burstOn = true; state.active = true; state.bursts++; wake();
  };
  window.addEventListener('wall:select', e => { state.project = e.detail.index; shared.uSel.value = e.detail.index; fire(e.detail.rect); wake(); });
  window.addEventListener('wall:open', e => fire(e.detail.rect));
  window.addEventListener('wall:drop', e => { if (e.detail.kind === 'drag') state.drags++; dirty = true; fire(e.detail.rect); wake(); });
  window.addEventListener('wall:layout', () => { dirty = true; wake(); });
  window.addEventListener('wall:motion', e => { motionOn = !!e.detail.on; state.motion = motionOn; if (!motionOn) { burstOn = false; shared.uBurst.value.z = -1; state.active = false; } wake(); });
  window.addEventListener('pointermove', e => { pointer = { x: e.clientX / W, y: e.clientY / H }; ptrTarget = { x: wx(e.clientX), y: wy(e.clientY) }; ptrActive = true; ptrUntil = Infinity; wake(); }, { passive: true });
  document.documentElement.addEventListener('pointerleave', () => { ptrActive = false; wake(); });
  document.addEventListener('focusin', e => { const r = e.target.getBoundingClientRect(); if (!r.width) return; ptrTarget = { x: wx(r.left + r.width / 2), y: wy(r.top + r.height / 2) }; ptrActive = true; ptrUntil = performance.now() + 3200; wake(); });

  let last = performance.now(), idleFrames = 0, raf = 0, ptrK = 0;
  const wake = () => { idleFrames = 0; if (!raf) { last = performance.now(); raf = requestAnimationFrame(frame); } };

  function frame(now) {
    raf = 0;
    if (document.hidden) { last = now; raf = requestAnimationFrame(frame); return; }
    const dt = Math.min(.05, (now - last) / 1000); last = now;
    if (dirty) { dirty = false; updateMasks(); }
    if (motionOn) ambient += dt;
    if (!introDone && !(window.__loader && window.__loader.state === 'loading')) {
      introT += dt;
      if (!introEmitted && introT > .25) { introEmitted = true; window.dispatchEvent(new Event('wall:intro')); }
      if (introT > 2.8) { introDone = true; state.introDone = true; }
    }
    shared.uIntro.value = introDone ? 1 : clamp(introT / 2.2);
    if (burstOn) { shared.uBurst.value.z += dt; if (shared.uBurst.value.z > 1.7) { burstOn = false; shared.uBurst.value.z = -1; } }
    if (ptrActive && now > ptrUntil) ptrActive = false;
    const f = 1 - Math.exp(-dt * 8);
    ptr.x += (ptrTarget.x - ptr.x) * f; ptr.y += (ptrTarget.y - ptr.y) * f;
    ptrK += ((ptrActive ? 1 : 0) - ptrK) * (1 - Math.exp(-dt * 4));
    glowK += (glowTarget - glowK) * (1 - Math.exp(-dt * 8)); bgMat.uniforms.uGlow.value = glowK;
    shared.uPtr.value.set(ptr.x, ptr.y); shared.uPtrK.value = ptrK; shared.uTime.value = ambient;
    netLayer.position.x += ((pointer.x - .5) * -14 - netLayer.position.x) * .08; netLayer.position.y += ((pointer.y - .5) * 9 - netLayer.position.y) * .08;
    bg.position.x = -netLayer.position.x * .45; bg.position.y = -netLayer.position.y * .45;
    renderer.render(scene, camera);
    state.frames++; state.active = burstOn;
    canvas.dataset.lx = Math.round(ptr.x + W / 2); canvas.dataset.ly = Math.round(H / 2 - ptr.y);
    const moving = Math.abs(ptrTarget.x - ptr.x) + Math.abs(ptrTarget.y - ptr.y) > .4 || burstOn || dirty || !introDone || Math.abs(ptrK - (ptrActive ? 1 : 0)) > .01 || Math.abs(glowK - glowTarget) > .01;
    if (motionOn || moving || idleFrames < 3) { idleFrames = moving || motionOn ? 0 : idleFrames + 1; raf = requestAnimationFrame(frame); }
  }
  if (reduce) { window.dispatchEvent(new Event('wall:intro')); }
  let resizeTimer = 0;
  window.addEventListener('resize', () => {
    clearTimeout(resizeTimer);
    resizeTimer = setTimeout(() => {
      { const [nw, nh] = dims(); if (narrow() && Math.abs(nw - W) < 1 && Math.abs(nh - H) < 160) { updateMasks(); return; } }
      measure();
      renderer.setPixelRatio(pixelRatio()); renderer.setSize(W, H, false); shared.uPx.value = renderer.getPixelRatio();
      camera.fov = fovOf(); camera.aspect = W / H; camera.updateProjectionMatrix();
      bg.scale.set((W + 260) / 1700, (H + 200) / 1100, 1);
      shared.uVig.value.set(W * .569, H * .578); shared.uRev.value = 900 * Math.max(1, Math.hypot(W, H) / 1698);
      updateMasks(); shared.uCenter.value.set(plate.x, plate.y); buildNet();
      state.size = [W, H]; wake();
    }, 120);
  });
  state.ready = true; root.dataset.gl = 'ready'; wake();
}

start().catch(err => { console.info('Circuit scene unavailable, static fallback kept:', err && err.message); root.dataset.gl = 'failed'; window.dispatchEvent(new Event('wall:intro')); });
