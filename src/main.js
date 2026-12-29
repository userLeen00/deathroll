import * as THREE from 'three';
import {RoomEnvironment} from 'three/addons/environments/RoomEnvironment.js';
import {Sound} from './sound.js';
import {initMap} from './map.js';
import {makeCup} from './cup.js';

const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];
const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
const smooth = t => t * t * (3 - 2 * t);
const mix = (a, b, t) => a + (b - a) * t;
const phone = matchMedia('(max-width: 760px)').matches;
document.documentElement.classList.add('js');
const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;

/* ───────────────────────── 3D robot ───────────────────────── */
const canvas = $('#bot');
const R = new THREE.WebGLRenderer({canvas, antialias: true, alpha: true, powerPreference: 'high-performance'});
R.setPixelRatio(Math.min(devicePixelRatio, phone ? 1.5 : 1.75));
R.toneMapping = THREE.ACESFilmicToneMapping; R.toneMappingExposure = 1.05;
const scene = new THREE.Scene();
const pm = new THREE.PMREMGenerator(R);
scene.environment = pm.fromScene(new RoomEnvironment(), 0.04).texture; scene.environmentIntensity = 0.3;
const cam = new THREE.PerspectiveCamera(30, 1, 0.05, 20); cam.position.set(0, 0.04, 1.5); cam.lookAt(0, 0, 0);
// a dark cage: one hard lamp above, red light from behind on both sides, a thin white edge so the steel reads on black
const key = new THREE.DirectionalLight(0xfff1ea, 1.7); key.position.set(0.5, 1.6, 0.9);
const rimRed = new THREE.DirectionalLight(0xff0a14, 11); rimRed.position.set(-1.4, 0.2, -0.8);
const rimRed2 = new THREE.DirectionalLight(0xff1a10, 7); rimRed2.position.set(1.4, -0.5, -0.5);
const edge = new THREE.DirectionalLight(0xffffff, 2.2); edge.position.set(0.6, 1, -1.2);
const lights = [key, rimRed, rimRed2, edge], full = lights.map(l => l.intensity);
scene.add(...lights, new THREE.HemisphereLight(0xffffff, 0x200406, 0.16));

/* sparks: short hot lines with gravity that bounce once off the floor and die, like steel on steel */
const SPN = phone ? 110 : 300, sp = {p: new Float32Array(SPN * 6), c: new Float32Array(SPN * 6), v: new Float32Array(SPN * 3), l: new Float32Array(SPN), m: new Float32Array(SPN)}; let spI = 0, spAlive = 0;
const spGeo = new THREE.BufferGeometry(); spGeo.setAttribute('position', new THREE.BufferAttribute(sp.p, 3)); spGeo.setAttribute('color', new THREE.BufferAttribute(sp.c, 3));
const spMat = {vertexColors: true, transparent: true, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor, blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.OneFactor, depthTest: false, depthWrite: false, toneMapped: false};
const sparkLines = new THREE.LineSegments(spGeo, new THREE.LineBasicMaterial(spMat)), sparkDots = new THREE.Points(spGeo, new THREE.PointsMaterial({...spMat, size: 0.0065}));
for (const o of [sparkLines, sparkDots]) { o.frustumCulled = false; o.renderOrder = 5; scene.add(o); }
function sparks(n, x, y, speed = 1.6, dir = Math.PI / 2, spread = Math.PI * 2) {
  if (reduced) return;
  for (let i = 0; i < n * (phone ? 0.5 : 1); i++) {
    const k = spI = (spI + 1) % SPN, a = dir + (Math.random() - 0.5) * spread, v = speed * (0.25 + Math.random() ** 2 * 1.2);
    sp.v[k * 3] = Math.cos(a) * v; sp.v[k * 3 + 1] = Math.sin(a) * v + 0.3; sp.v[k * 3 + 2] = Math.random() * 0.5 * speed;
    for (const q of [0, 3]) { sp.p[k * 6 + q] = x; sp.p[k * 6 + q + 1] = y; sp.p[k * 6 + q + 2] = 0.2; }
    sp.l[k] = sp.m[k] = 0.35 + Math.random() * 0.75;
  }
}
function tickSparks(dt, floor) {
  spAlive = 0;
  for (let k = 0; k < SPN; k++) {
    const j = k * 6, w = k * 3; if (sp.l[k] <= 0) { sp.p.fill(99, j, j + 6); continue; }
    sp.l[k] -= dt; spAlive++; sp.v[w + 1] -= 3.1 * dt; const d = Math.pow(0.45, dt); sp.v[w] *= d; sp.v[w + 1] *= d;
    for (let a = 0; a < 3; a++) sp.p[j + a] += sp.v[w + a] * dt;
    if (sp.p[j + 1] < floor && sp.v[w + 1] < 0) { sp.v[w + 1] *= -0.38; sp.v[w] *= 0.6; sp.l[k] *= 0.6; }
    for (let a = 0; a < 3; a++) sp.p[j + 3 + a] = sp.p[j + a] - sp.v[w + a] * 0.034;
    const h = Math.max(0, sp.l[k] / sp.m[k]), g = Math.min(1, h * 1.5);
    sp.c[j] = 1.6 * g; sp.c[j + 1] = 0.95 * g * h; sp.c[j + 2] = 0.5 * g * h * h; sp.c[j + 3] = 0.7 * g * h; sp.c[j + 4] = 0.12 * g * h; sp.c[j + 5] = 0;
  }
  spGeo.attributes.position.needsUpdate = spGeo.attributes.color.needsUpdate = true;
}
const rpm = $('#rpm'), rpmBar = $('#rpmBar'); let rpmNow = -1;
let shake = 0, dim = 0;                        // camera shake, and seconds of failing light left
const flood = $('#flood');
function flicker(sec = 0.55) { if (reduced) return; dim = sec; flood.classList.remove('flick'); void flood.offsetWidth; flood.classList.add('flick'); Sound.power(); }
const replay = (el, c) => { el.classList.remove(c); void el.offsetWidth; el.classList.add(c); };

const mk = (c, m, r) => new THREE.MeshStandardMaterial({color: c, metalness: m, roughness: r, side: THREE.DoubleSide});
const M = {
  alu: mk(0xd5d9de, 1, 0.3), aluDark: mk(0x8a9096, 0.95, 0.4), steel: mk(0x2e3237, 0.9, 0.42), zinc: mk(0xa9adb2, 0.9, 0.5),
  rubber: mk(0x121212, 0, 0.88), brass: mk(0xb58a4a, 1, 0.38), copper: mk(0xb8663a, 1, 0.36), anod: mk(0x1f4fbf, 0.6, 0.45), red: mk(0xc8120a, 0.4, 0.4), black: mk(0x1a1b1e, 0.96, 0.46), orange: mk(0xe0420c, 0, 0.5), pack: mk(0x3a3f48, 0.35, 0.42),
};
const uExp = {value: 0};
const hook = (m, half) => {
  m.onBeforeCompile = s => {
    s.uniforms.uExp = uExp;
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec3 aDir;uniform float uExp;varying vec3 vRP;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvRP = position; transformed += aDir * uExp;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vRP;').replace('#include <clipping_planes_fragment>', '#include <clipping_planes_fragment>\n' + (half ? 'if (vRP.z ' + (half > 0 ? '<' : '>') + ' 0.0) discard;' : ''));
  };
  m.customProgramCacheKey = () => 'part' + (half || 0);
  return m;
};

const rig = new THREE.Group(); scene.add(rig);           // moved by the scroll story
const robot = new THREE.Group(); robot.rotation.z = Math.PI / 2;
const centre = new THREE.Group(); centre.add(robot); rig.add(centre);
// What turns: drum, teeth, both doors, the end rings and their screws. What stands still: wheels, support arms and the core.
const drum = new THREE.Group(); robot.add(drum);
const doors = [1, 2].map(n => { const g = new THREE.Group(); g.userData.s = -1; drum.add(g); return g; });
const stage = new THREE.Group(), cup = makeCup(); stage.add(cup); stage.visible = false; scene.add(stage);      // the trophy stands on the same floor as the robot
let ready = false;

/* names of the parts, shown while the robot is taken apart: a dot on the part, a line, and the name in a row above or below */
const partsEl = $('#parts'), PL = []; let partsOn = false, partRows = null;
function partLabels(list) {
  const few = ['Tyre', 'Battery holder', 'Gear'], svg = $('svg', partsEl);
  for (const l of list) {
    if (phone && few.includes(l.name)) continue;
    const el = document.createElement('span'), path = document.createElementNS(svg.namespaceURI, 'path'), dot = document.createElementNS(svg.namespaceURI, 'circle');
    el.textContent = l.name; dot.setAttribute('r', 3.5); svg.append(path, dot); partsEl.append(el);
    PL.push({el, path, dot, top: ['Drum', 'Door', 'Teeth'].includes(l.name), p: l.min.map((v, i) => (v + l.max[i]) / 2), d: l.dir, v: new THREE.Vector3(), w: 0, x: 0, y: 0});
  }
}
function placeParts(apart) {
  const on = apart > 0.72; if (on !== partsOn) { partsOn = on; partsEl.classList.toggle('on', on); if (on) partRows = null; }
  if (apart < 0.5) return;
  const W = cw, H = ch; rig.updateMatrixWorld(true);
  let hi = 1e9, lo = 0; for (const l of PL) { l.v.set(...l.p.map((v, i) => v + l.d[i] * uExp.value)); robot.localToWorld(l.v).project(cam); l.x = (l.v.x + 1) / 2 * W; l.y = (1 - l.v.y) / 2 * H; hi = Math.min(hi, l.y); lo = Math.max(lo, l.y); }
  if (!partRows) { PL.forEach(l => { l.w = l.el.offsetWidth; }); const low = PL.filter(l => !l.top).sort((a, b) => a.x - b.x); partRows = [PL.filter(l => l.top).sort((a, b) => a.x - b.x), low.filter((_, i) => i % 2 === 0), low.filter((_, i) => i % 2)]; }
  const gap = phone ? 6 : 12, right = phone ? W - 34 : W * 0.545, left = phone ? 10 : 22, unit = H * (phone ? 0.045 : 0.06);
  partRows.forEach((row, r) => {
    const y = r ? lo + unit * (r === 1 ? (phone ? 1.5 : 1.35) : (phone ? 2.35 : 2.15)) : hi - unit * (phone ? 1.6 : 2.1); let end = left; const xs = row.map(l => { const x = Math.max(end, l.x - l.w / 2); end = x + l.w + gap; return x; });
    let max = right; for (let i = row.length - 1; i >= 0; i--) { xs[i] = Math.max(left, Math.min(xs[i], max - row[i].w)); max = xs[i] - gap; }
    row.forEach((l, i) => { const cx = xs[i] + l.w / 2, ey = y + (r ? 0 : l.el.offsetHeight); l.el.style.transform = `translate(${xs[i].toFixed(1)}px,${y.toFixed(1)}px)`; l.path.setAttribute('d', `M${l.x.toFixed(1)} ${l.y.toFixed(1)}L${cx.toFixed(1)} ${ey.toFixed(1)}`); l.dot.setAttribute('cx', l.x.toFixed(1)); l.dot.setAttribute('cy', l.y.toFixed(1)); });
  });
}

// One small file, made by tools/bake-lite.mjs: header, then points, normals, explode direction and faces per material.
const loadBar = $('#loadbar i');
(async () => {
  const r = await fetch(`assets/models/deathroll${phone ? '-phone' : ''}.bin`), rd = r.body.getReader(), chunks = []; let n = 0;
  const guess = phone ? 5.1e6 : 9.3e6;
  for (;;) { const {done, value} = await rd.read(); if (done) break; chunks.push(value); n += value.length; loadBar.style.transform = `scaleX(${Math.min(0.97, n / guess)})`; }
  const u = new Uint8Array(n); let o = 0; for (const c of chunks) { u.set(c, o); o += c.length; }
  const hl = new DataView(u.buffer).getUint32(0, true), head = JSON.parse(new TextDecoder().decode(u.subarray(4, 4 + hl))), at = 4 + hl;
  const {min, size, axis: [ax, az]} = head;
  for (const g of head.groups) {
    const q = new Uint16Array(u.buffer, at + g.pos, g.n * 3), p = new Float32Array(g.n * 3);
    for (let i = 0; i < p.length; i++) p[i] = min[i % 3] + q[i] / 65535 * size[i % 3];
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(p, 3));
    geo.setAttribute('normal', new THREE.BufferAttribute(new Int8Array(u.buffer, at + g.nrm, g.n * 3), 3, true));
    geo.setAttribute('aDir', new THREE.BufferAttribute(new Int8Array(u.buffer, at + g.dir, g.n * 3), 3, true));
    geo.setIndex(new THREE.BufferAttribute(new Uint32Array(u.buffer, at + g.idx, g.i), 1));
    const m = new THREE.Mesh(geo, hook(M[g.mat].clone(), 0)), door = {door1: 0, door2: 1}[g.part]; m.frustumCulled = false;
    if (door === undefined) { (g.part === 'drum' ? drum : robot).add(m); if (g.part === 'drum') m.position.set(-ax, 0, -az); }
    else { const h = doors[door], hx = 0.0836 * (door ? -1 : 1), hz = 0.0836 * (door ? -1 : 1);      // both doors hang on the edge that is on top when they face us
      h.position.set(hx, 0, hz); m.position.set(-ax - hx, 0, -az - hz); h.add(m); }
  }
  drum.position.set(ax, 0, az); partLabels(head.labels);
  robot.updateMatrix();
  robot.position.copy(new THREE.Vector3(ax, min[1] + size[1] / 2, az).applyMatrix4(robot.matrix).negate());
  R.compile(scene, cam); loadBar.style.transform = 'none'; ready = true; window.__ready = true;
})();

/* ─────────────── scroll keyframes (data-bot on any element, data-bot-m changes them on phones) ─────────────── */
const DEF = {x: 0, y: 0, s: 1, rx: 0.25, ry: -0.6, rz: 0, cover: 0, exp: 0, o: 1, auto: 0.12, spin: 0, hop: 0, roll: 0, cup: 0, lit: 0};
let anchors = [], t0 = 0;
function measure() {
  anchors = $$('[data-bot]').map(el => {
    const r = el.getBoundingClientRect(), top = r.top + scrollY, k = {...DEF, ...JSON.parse(el.dataset.bot), ...(phone && el.dataset.botM ? JSON.parse(el.dataset.botM) : {})};
    const lv = el.classList.contains('level');
    if (lv && phone) { Object.assign(k, {o: 1, x: k.x > 0 ? 0.8 : -0.8, s: 0.2, hop: 0.1, ry: k.x > 0 ? -1.2 : 1.2, rx: 0.12}); }
    const hold = lv ? (phone ? 0.44 : 0.2) * r.height : 0;
    return {y: top + r.height / 2, a: top + r.height / 2 - hold, b: top + r.height / 2 + hold, lv, k};
  }).sort((a, b) => a.y - b.y);
  drawPath(); vh = innerHeight; docH = document.documentElement.scrollHeight; if (t0) railFit();
}
let vh = innerHeight, docH = 1;
const between = (a, b, c) => a.lv && b.lv ? smooth(clamp((c - a.b) / (b.a - a.b))) : smooth(clamp(((c - a.y) / (b.y - a.y) - 0.18) / 0.64));
function sampleAt(c) {
  if (!anchors.length) return DEF;
  if (c <= anchors[0].y) return anchors[0].k;
  const last = anchors[anchors.length - 1]; if (c >= last.y) return last.k;
  let i = 0; while (anchors[i + 1].y < c) i++;
  const a = anchors[i], b = anchors[i + 1], t = between(a, b, c), o = {};
  for (const k in DEF) o[k] = mix(a.k[k], b.k[k], t);
  if (a.lv && b.lv) o.y += b.k.hop * Math.sin(Math.PI * t);      // the jump from one level to the next
  return o;
}
// The route line is drawn from the same maths that moves the robot, so it always rides on it.
const routeEl = $('#route'), pathSvg = $('#path'), p0 = $('.p0'), p1 = $('.p1'); let pathPts = [];
function drawPath() {
  const lv = anchors.filter(a => a.lv); if (lv.length < 2) return;
  const r = routeEl.getBoundingClientRect(), top = r.top + scrollY, W = r.width, drop = innerHeight * (phone ? 0.06 : 0.12);
  pathPts = [];
  for (let y = lv[0].y; y <= lv[lv.length - 1].y; y += 14) pathPts.push([(sampleAt(y).x + 1) / 2 * W, y - top + drop]);
  const d = 'M' + pathPts.map(p => p[0].toFixed(1) + ' ' + p[1].toFixed(1)).join('L');
  p0.setAttribute('d', d); p1.setAttribute('d', d); pathSvg._top = top; pathSvg._drop = drop;
  const L = p1.getTotalLength(); p1.style.strokeDasharray = L; p1._L = L; p1._cum = [0];
  for (let i = 1; i < pathPts.length; i++) p1._cum[i] = p1._cum[i - 1] + Math.hypot(pathPts[i][0] - pathPts[i - 1][0], pathPts[i][1] - pathPts[i - 1][1]);
  p1.style.strokeDashoffset = L;
}

const S = {...DEF, o: 0}; let autoA = 0, spinA = 0, spinV = 0, lastY = scrollY, mx = 0, my = 0, pmx = 0, pmy = 0;
const openD = [false, false]; let heroOn = 0, wasBig = false, counting = false, wasExp = false, realRev = 0;
if (!phone) addEventListener('pointermove', e => { mx = e.clientX / innerWidth * 2 - 1; my = e.clientY / innerHeight * 2 - 1; }, {passive: true});

let cw = 0, ch = 0;
function resize() {
  // on phones the address bar slides in and out while scrolling; that must not rebuild the canvas
  const w = innerWidth, h = canvas.clientHeight || innerHeight;
  if (w === cw && Math.abs(h - ch) < 160) return;
  cw = w; ch = h; R.setSize(w, h, false); cam.aspect = w / h; cam.fov = cam.aspect < 0.8 ? 40 : 30; cam.updateProjectionMatrix(); measure();
}
addEventListener('resize', resize); resize();
addEventListener('load', measure); document.fonts?.ready.then(measure);
let mt; new ResizeObserver(() => { clearTimeout(mt); mt = setTimeout(measure, 120); }).observe($('main'));

let last = performance.now(), shown = -1;
R.setAnimationLoop(() => {
  const t = performance.now(), dt = Math.min(0.05, (t - last) / 1000); last = t;
  const goal = sampleAt(scrollY + innerHeight / 2), k = 1 - Math.pow(0.0009, dt);
  for (const key in DEF) S[key] += (goal[key] - S[key]) * k;
  tickPage(t, dt);

  const v = Math.abs(scrollY - lastY) / Math.max(dt, 0.001); lastY = scrollY;
  const want = Math.max(S.spin, clamp(v / 2600), realRev) * (1 - clamp(S.cover * 4)) * (1 - clamp(S.exp * 4));
  spinV += (want - spinV) * (want > spinV ? 1 - Math.pow(0.02, dt) : 1 - Math.pow(0.4, dt));
  spinA += spinV * dt * 26;
  if (S.cover > 0.01 || S.exp > 0.01) spinA += ((Math.round(spinA / (Math.PI * 2)) * Math.PI * 2) - spinA) * (1 - Math.pow(0.001, dt));
  Sound.spin(realRev ? 0 : spinV); if (rpm) { const r = spinV > 0.985 ? 5000 : Math.round(clamp(spinV) * 500) * 10; if (r !== rpmNow) { rpmNow = r; rpm.textContent = r.toLocaleString('en'); rpmBar.style.transform = `scaleX(${r / 5000})`; } }

  const op = ready ? clamp(S.o * 1.02) * heroOn : 0; if (partsOn && op < 0.5) placeParts(0);
  if (Math.abs(op - shown) > 0.004 || (op < 0.01) !== (shown < 0.01)) { canvas.style.opacity = op < 0.01 ? 0 : op; shown = op; }
  if (op < 0.01 && !spAlive && !counting) { if (shown > 0) canvas.style.opacity = 0; return; }
  const bot = op >= 0.01; rig.visible = bot; if (!bot) canvas.style.opacity = 1;

  pmx += (mx - pmx) * (1 - Math.pow(0.05, dt)); pmy += (my - pmy) * (1 - Math.pow(0.05, dt));
  autoA += S.auto * dt * (reduced ? 0 : 1); if (S.auto < 0.02) { autoA -= Math.round(autoA / 6.2832) * 6.2832; autoA *= Math.pow(0.05, dt); }
  const halfH = Math.tan(THREE.MathUtils.degToRad(cam.fov / 2)) * cam.position.z, halfW = halfH * cam.aspect;
  tickSparks(dt, -halfH * 0.97);
  shake *= reduced ? 0 : Math.pow(0.012, dt); cam.position.x = (Math.random() - 0.5) * shake; cam.position.y = 0.04 + (Math.random() - 0.5) * shake;
  dim = Math.max(0, dim - dt); const f = dim > 0.42 || (dim > 0.18 && dim < 0.32) ? 0.05 : 1, near = 1 - 0.72 * clamp((S.s - 1.2) / 1.8);   // two dips, and darker as it closes in
  lights.forEach((l, i) => l.intensity = full[i] * f * (i === 1 || i === 2 ? 1 - 0.95 * S.lit : near)); scene.environmentIntensity = (0.3 + 0.4 * S.lit) * near * (f < 1 ? 0.3 : 1);     // lit: workshop light, so the pockets in the metal can be seen
  if (bot && spinV > 0.62 && S.s > 0.35 && Math.random() < spinV * 0.5) { const e = (Math.random() - 0.5) * 0.5 * S.s; sparks(2, S.x * halfW + e, S.y * halfH - 0.15 * S.s, 1 + S.s * 0.5, Math.PI * (e < 0 ? 0.72 : 0.28), 0.9); }
  rig.position.set(S.x * halfW, S.y * halfH, 0);
  rig.scale.setScalar(S.s * (cam.aspect < 0.8 ? 0.78 : 1));
  rig.rotation.set(S.rx + pmy * 0.08, S.ry + autoA + pmx * 0.18, S.rz);
  centre.rotation.x = S.roll;
  // first door, half a turn, second door; then everything comes apart
  const c = clamp(S.cover), apart = clamp(S.exp), swing = [smooth(clamp(c / 0.38)), smooth(clamp((c - 0.66) / 0.34))];
  drum.rotation.y = -spinA + Math.PI * smooth(clamp((c - 0.38) / 0.3)) * (1 - smooth(clamp(apart * 1.4)));
  doors.forEach((d, i) => { d.rotation.y = d.userData.s * swing[i] * 1.85 * (1 - smooth(apart)); });
  uExp.value = apart * 0.28;
  stage.visible = S.cup > 0.01; if (stage.visible) { stage.position.copy(rig.position); stage.rotation.x = rig.rotation.x; stage.scale.copy(rig.scale); cup.scale.setScalar(0.6 + 0.4 * smooth(clamp(S.cup))); cup.rotation.y = 0.25 + Math.sin(t / 2600) * 0.45 + pmx * 0.2; cup.traverse(o => { if (o.material) o.material.opacity = clamp(S.cup * 1.4); }); }
  swing.forEach((v, i) => { if (v > 0.12 !== openD[i]) { openD[i] = v > 0.12; if (openD[i]) Sound.open(); else if (!i) Sound.close(); } });
  if (S.exp > 0.5 !== wasExp) { wasExp = S.exp > 0.5; Sound.whoosh(); if (wasExp) { Sound.strike(); shake = 0.03; } }
  if (S.s > 2.1 !== wasBig) { wasBig = S.s > 2.1; if (wasBig) smash(); }
  R.render(scene, cam); placeParts(apart);
});

// the robot reaches the glass
const chargeT = $('.charge-t'), chargeF = $('.charge-pin .flash');
function smash() { Sound.hit(); sparks(150, 0, 0, 3.2); shake = 0.09; replay(chargeF, 'go'); chargeF.classList.add('redf'); replay($('.charge-pin'), 'jolt'); }

/* ───────────────────────── gate ───────────────────────── */
const gate = $('#gate'), stageV = $('.stage video'), cd = $('.gate-count'), lamps = $$('.lamps i'), gateF = $('#gate > .flash');
const BEAT = 1.2632, FIGHT = 3.79;             // two beats of the song; the leap in the video starts at 3.79 s
let started = false;
async function enter(withSound) {
  if (started) return; started = true; $$('.gate-btns button').forEach(b => b.disabled = true);
  const got = Sound.init(withSound); syncSound(); if (withSound) await Promise.race([got, new Promise(r => setTimeout(r, 7000))]);
  if (reduced) { Sound.music('calm'); return openGate(); }
  $('.gate-choose').hidden = true; cd.hidden = false; gate.classList.add('counting'); counting = true; canvas.style.zIndex = 61;
  stageV.currentTime = 0; stageV.play().catch(() => {}); Sound.countdown(BEAT, FIGHT);
  const word = $('.deep', cd), say = t => { word.textContent = word.dataset.t = t; replay(cd, 'pop'); };
  const after = (t, f) => setTimeout(() => { if (!gate.classList.contains('gone')) f(); }, t * 1000);
  [3, 2, 1].forEach((n, i) => after(i * BEAT, () => {
    cd.classList.toggle('odd', i % 2 === 0); say(n); lamps[i].classList.add('lit'); replay(gate, 'counting'); replay($('.stage'), 'jolt'); $('.stage').style.animation = 'none'; void gate.offsetWidth; $('.stage').style.animation = '';
    stageV.style.transform = `scale(${[1, 1.13, 1.3][i]})`; shake = 0.03 + i * 0.02; sparks(26 + i * 22, 0, 0.38, 1.5 + i * 0.4, -Math.PI / 2, 2.6);
  }));
  after(FIGHT, () => {
    lamps.forEach(l => l.classList.remove('lit')); gate.classList.add('fighting'); cd.classList.add('word', 'rd-word'); say('Fight'); replay(gateF, 'go'); replay($('.stage'), 'jolt');
    stageV.style.transform = 'scale(1.04)'; shake = 0.1; sparks(280, 0, -0.05, 3.4);
  });
  after(FIGHT + 1, () => { sparks(120, 0.05, -0.16, 2.4); shake = 0.06; openGate(); });      // the robot lands: straight into the site
}
function openGate() { gate.classList.add('gone'); document.body.classList.remove('locked'); document.body.classList.add('go'); t0 = performance.now(); setTimeout(() => { counting = false; canvas.style.zIndex = ''; gate.remove(); }, 640); setTimeout(() => Sound.music(moodNow), 2600); measure(); railFit(); }
$('#enterSound').onclick = () => enter(true); $('#enterSilent').onclick = () => enter(false);
addEventListener('keydown', e => { if (e.key === 'Escape' && !gate.classList.contains('gone')) { started = true; Sound.init(false); syncSound(); openGate(); } });

const sb = $('#soundBtn');
function syncSound() { sb.classList.toggle('on', Sound.on); sb.setAttribute('aria-pressed', Sound.on); sb.setAttribute('aria-label', Sound.on ? 'Turn sound off' : 'Turn sound on'); if (!Sound.on) stopReal(); }
sb.onclick = () => { Sound.init(!Sound.on).then(() => Sound.music(moodNow)); syncSound(); };

/* ───────────────────────── menu + nav ───────────────────────── */
const menu = $('#menu'), menuBtn = $('#menuBtn');
const setMenu = open => { menu.hidden = !open; menuBtn.setAttribute('aria-expanded', open); menuBtn.setAttribute('aria-label', open ? 'Close menu' : 'Open menu'); document.body.classList.toggle('locked', open); if (open) { $('a', menu).focus({preventScroll: true}); Sound.swish(); } };
menuBtn.onclick = () => setMenu(menu.hidden);
$$('a', menu).forEach(a => a.addEventListener('click', () => setMenu(false)));
addEventListener('keydown', e => { if (e.key === 'Escape' && !menu.hidden) { setMenu(false); menuBtn.focus(); } });
$$('a[href^="#"]').forEach(a => a.addEventListener('click', e => {
  const el = $(a.getAttribute('href')); if (!el) return; e.preventDefault();
  scrollTo({top: el.id === 'hero' ? 0 : el.getBoundingClientRect().top + scrollY, behavior: reduced ? 'auto' : 'smooth'});
}));

/* ───────────────────────── reveals, flood colour, clips ───────────────────────── */
const io = new IntersectionObserver(es => es.forEach(e => {
  if (!e.isIntersecting) return; const el = e.target; el.classList.add('in'); io.unobserve(el);
  if (el.classList.contains('level')) { Sound.land($$('.level').indexOf(el)); shake = Math.max(shake, 0.012); }
  else if (el.classList.contains('credit')) setTimeout(() => Sound.power(), 120);
  else if (el.classList.contains('slam')) { Sound.title(); flicker(0.5); }
  else if (el.classList.contains('step')) Sound.swish();
}), {threshold: 0.16});
$$('[data-reveal], .level, .slam, .step').forEach(el => io.observe(el));

// the red light behind the page moves to a new place in every section
const glow = $('.glow'), navLinks = $$('.nav-links a');
const glowIO = new IntersectionObserver(es => es.forEach(e => { if (!e.isIntersecting) return; const [x, y, k, o] = e.target.dataset.glow.split(' '); glow.style.transform = `translate(${x}vw, ${y}vh) scale(${k})`; glow.style.opacity = o; }), {rootMargin: '-50% 0px -50% 0px'});
$$('[data-glow]').forEach(el => glowIO.observe(el));
const LOUD = new Set(['hero', 'film', 'charge', 'wins', 'next']); let moodNow = 'fight';
const secIO = new IntersectionObserver(es => es.forEach(e => {
  if (!e.isIntersecting) return; const id = e.target.id;
  navLinks.forEach(a => a.classList.toggle('active', a.getAttribute('href') === '#' + id));
  moodNow = LOUD.has(id) ? 'fight' : 'calm'; if (t0 && performance.now() - t0 > 2600) Sound.music(moodNow);
  if (id === 'charge') Sound.heart();
  if (id === 'wins' && !e.target.dataset.cheered) { e.target.dataset.cheered = 1; Sound.play('crowd'); }
}), {rootMargin: '-45% 0px -45% 0px'});
$$('main > section[id]').forEach(s => secIO.observe(s));

/* the journey: a little drum rolls down the side of the page from stop to stop */
const rail = $('#rail'), stops = $$('#rail a').map(a => ({a, el: $(a.getAttribute('href'))})), runner = $('.runner'), railBar = $('.rl b'); let railY = [], railH = 1, railHere = -1, railT = 0;
function railFit() { railY = stops.map(s => s.el.id === 'hero' ? 0 : s.el.getBoundingClientRect().top + scrollY); railH = rail.clientHeight; }
function tickRail() {
  const c = scrollY + innerHeight * 0.4, n = railY.length; if (!n) return; let i = 0; while (i < n - 1 && railY[i + 1] <= c) i++;
  const end = i < n - 1 ? railY[i + 1] : docH, q = clamp((c - railY[i]) / Math.max(1, end - railY[i])), p = i === n - 1 ? 1 : (i + (i === 0 ? clamp((c - innerHeight * 0.4) / Math.max(1, end - innerHeight * 0.4)) : q)) / (n - 1);
  runner.style.transform = `translate3d(0, ${(p * railH).toFixed(1)}px, 0) rotate(${(p * 2880).toFixed(0)}deg)`; railBar.style.transform = `scaleY(${p.toFixed(4)})`;
  if (i !== railHere) { railHere = i; stops.forEach((s, j) => { s.a.classList.toggle('past', j <= i); s.a.classList.toggle('here', j === i); s.a.toggleAttribute('aria-current', j === i); }); rail.classList.add('moving'); clearTimeout(railT); railT = setTimeout(() => rail.classList.remove('moving'), phone ? 1300 : 2200); }
}

// clips only load near the screen and only play while visible
const vio = new IntersectionObserver(es => es.forEach(e => { const v = e.target; if (e.isIntersecting && !reduced) v.play().catch(() => {}); else v.pause(); }), {rootMargin: '15% 0px'});
$$('.pic video').forEach(v => { if (reduced) v.controls = true; vio.observe(v); });

$$('a, button').forEach(el => el.addEventListener('pointerenter', e => { if (e.pointerType === 'mouse') Sound.tick(); }));

/* real recordings: the drum spinning up in the workshop and in the test box */
let real = null, realBtn = null;
function stopReal() { if (real) { real.pause(); real = null; } Sound.duck(false); realRev = 0; realBtn?.classList.remove('playing'); realBtn = null; }
function playReal(name, btn) {
  if (realBtn === btn) return stopReal(); stopReal();
  if (!Sound.on) { Sound.init(true); syncSound(); }
  real = new Audio(`assets/video/${name}.m4a`); realBtn = btn; btn.classList.add('playing'); realRev = 1; Sound.duck(true); real.onended = stopReal; real.onerror = stopReal; real.play().catch(stopReal);
  const v = btn.parentElement.querySelector(`video[src*="${name}"]`); if (v) { v.currentTime = 0; v.play().catch(() => {}); }
}
$$('[data-sfx]').forEach(b => b.addEventListener('click', () => {
  const n = b.dataset.sfx; if (n.startsWith('real:')) return playReal(n.slice(5), b);
  if (!Sound.on) { Sound.init(true).then(() => { Sound.music(moodNow); Sound.play(n); }); syncSound(); } else Sound.play(n);
  b.classList.add('playing'); setTimeout(() => b.classList.remove('playing'), 1400);
}));

/* ───────────────────────── who: words light up ───────────────────────── */
const words = [];
(function split(node) {
  [...node.childNodes].forEach(c => {
    if (c.nodeType === 3) { const f = document.createDocumentFragment(); c.textContent.split(/(\s+)/).forEach(w => { if (!w.trim()) return f.append(w); const s = document.createElement('span'); s.textContent = w; words.push(s); f.append(s); }); c.replaceWith(f); }
    else split(c);
  });
})($('.say'));
const loud = $('.say em'); loud.insertAdjacentHTML('beforeend', '<svg viewBox="0 0 100 50" preserveAspectRatio="none" aria-hidden="true"><path pathLength="1" vector-effect="non-scaling-stroke" d="M58 5C26 1 3 10 4 26c1 15 24 21 50 20 26-1 43-10 42-24C95 8 66 2 34 7"/></svg>');

/* ───────────────────────── page motion, one loop ───────────────────────── */
const hero = $('#hero'), heroT = $('.hero-t'), figs = $$('.fig'), spark = $('.spark'), heroBits = $$('.hero-l, .hero-r, .hero-cue'), lineup = $('.lineup');
// where each loose part waits, as a share of half the screen, before they slam together into the robot
const REST = phone ? [[-0.52, -0.1, -14], [0.5, -0.06, 10], [-0.46, 0.55, -6], [0.55, 0.52, 14]] : [[-0.62, -0.1, -14], [0.62, -0.1, 8], [-0.5, 0.52, -8], [0.5, 0.52, 14]], MEET = phone ? 0.62 : 0.4, SLAM = 2.75;
const film = $('#film'), charge = $('#charge'), shots = $$('.shot'), ticks = $$('.ticks b'), amb = $$('.amb i'), behind = $$('.behind b');
const say = $('.say'), strip = $('#memories'), track = $('.track'), nav = $('.nav');
let slammed = false, curShot = -1, ambOn = 0, ny = scrollY, fx = 0, fy = 0;
const seen = r => r.bottom > 0 && r.top < innerHeight;
const back = t => { const c = 1.4; return 1 + (c + 1) * Math.pow(t - 1, 3) + c * Math.pow(t - 1, 2); };

function tickPage(t, dt) {
  // nav hides going down, returns going up
  const y = scrollY; if (Math.abs(y - ny) > 12) { nav.classList.toggle('up', y > ny && y > innerHeight * 0.6 && menu.hidden); ny = y; }

  const hr = hero.getBoundingClientRect();
  if (seen(hr)) {
    const p = clamp(-hr.top / (hr.height - innerHeight)), W = innerWidth / 2, H = innerHeight / 2, intro = t0 ? (t - t0) / 1000 : 0;
    if (!slammed && t0 && (reduced || intro > SLAM || p > 0.05)) { slammed = true; hero.classList.add('lit'); if (!reduced && p < 0.3) { Sound.hit(); sparks(190, 0, -MEET * 0.4, 2.8); shake = 0.07; replay($('.hero-pin'), 'jolt'); } }
    heroOn = slammed ? 1 : 0;
    if (intro < SLAM + 1 && !reduced) {
      const pull = Math.pow(clamp((intro - SLAM + 0.75) / 0.75), 2.4);
      figs.forEach((f, i) => {
        const [rx, ry, rr] = REST[i], up = clamp((intro - 0.1 - i * 0.1) / 0.7), out = clamp((intro - 0.8 - i * 0.05) / 0.7), e1 = 1 - Math.pow(1 - up, 4), e2 = back(out);
        const x = mix((i - 1.5) * (phone ? 0.42 : 0.36), rx, e2) * W * (1 - pull), y = mix(mix(1.7, 0.2, e1), ry, e2) * H * (1 - pull) + MEET * H * pull;
        f.style.transform = `translate(-50%, -50%) translate3d(${x.toFixed(1)}px, ${y.toFixed(1)}px, 0) rotate(${(rr * e2 + pull * (i % 2 ? 260 : -260)).toFixed(2)}deg) scale(${mix(mix(0.62, 1, e2), 0.3, pull).toFixed(3)})`;
        f.style.opacity = t0 && !slammed ? 1 : 0;
      });
      const fl = clamp(1 - Math.abs(intro - SLAM) / 0.22); spark.style.opacity = fl; spark.style.transform = `translateY(${MEET * 50}svh) scale(${0.2 + fl * 0.9})`;
    }
    const q = smooth(p); fx += (mx - fx) * (1 - Math.pow(0.02, dt)); fy += (my - fy) * (1 - Math.pow(0.02, dt));
    heroT.style.transform = `translate3d(${(-fx * 10).toFixed(1)}px, ${(-q * 26).toFixed(2)}svh, 0)`;
    lineup.style.transform = `translate3d(${(fx * 12).toFixed(1)}px, ${(q * 9).toFixed(2)}svh, 0) scale(${(1 - q * 0.08).toFixed(4)})`; lineup.style.opacity = slammed ? 1 - clamp((p - 0.5) / 0.4) : 0;
    heroBits.forEach(b => b.style.opacity = slammed ? 1 - clamp(p * 6) : 0);
  } else { heroOn = 1; if (t0) { slammed = true; hero.classList.add('lit'); } }

  const sr = say.getBoundingClientRect();
  if (seen(sr)) { const n = clamp((innerHeight * 0.86 - sr.top) / (sr.height + innerHeight * 0.3)) * words.length; words.forEach((w, i) => w.classList.toggle('lit', i < n)); loud.classList.toggle('lit', loud.firstChild.classList.contains('lit')); }

  const cr = charge.getBoundingClientRect(); if (seen(cr)) { const b = clamp((S.s - 1.5) / 2.2); chargeT.style.transform = `scale(${1 + b * 1.6})`; chargeT.style.opacity = 1 - b; }
  tickRail();

  const fr = film.getBoundingClientRect();
  if (seen(fr)) {
    const n = shots.length, q = clamp(-fr.top / (fr.height - innerHeight)) * n, cur = Math.min(n - 1, Math.floor(q));
    shots.forEach((s, i) => {
      const l = q - i, inn = i === 0 ? 1 : clamp((l + 0.1) / 0.2), out = i === n - 1 ? 0 : clamp((l - 0.9) / 0.2), o = inn * (1 - out);
      s.style.visibility = o > 0.004 ? 'visible' : 'hidden'; if (o <= 0.004) return;
      s.style.opacity = o; s.firstElementChild.style.transform = `translate3d(0, ${((1 - inn) * 7 - out * 7).toFixed(2)}svh, 0) scale(${(0.965 + 0.035 * clamp(l)).toFixed(4)})`;
      s.firstElementChild.style.filter = o < 0.98 && !phone ? `blur(${((1 - o) * 12).toFixed(1)}px)` : '';
    });
    ticks.forEach((b, i) => b.style.transform = `scaleX(${clamp(q - i)})`);
    const l0 = clamp((innerHeight * 0.3 - fr.top) / (innerHeight * 0.5));   // the words climb up behind the team
    behind.forEach((b, i) => b.style.transform = `translateY(${((1 - smooth(clamp(l0 * 1.4 - i * 0.3))) * 40).toFixed(2)}cqw)`);
    if (cur !== curShot) {
      curShot = cur; ambOn ^= 1; amb[ambOn].style.backgroundImage = `url(${shots[cur].dataset.ambient})`; amb.forEach((a, i) => a.classList.toggle('on', i === ambOn));
      if (cur) { const k = shots[cur].dataset.snd; k === 'shutter' ? Sound.shutter() : Sound[k](); if (k !== 'shutter') { shake = 0.02; replay(shots[cur].firstElementChild, 'cutin'); } }
      shots.forEach((s, i) => $$('video', s).forEach(v => { if (!v.offsetParent) return; if (Math.abs(i - cur) < 1 && !reduced) v.play().catch(() => {}); else { v.pause(); if (i === cur + 1) v.preload = 'auto'; } }));
    }
  } else if (curShot >= 0) { curShot = -1; $$('video', film).forEach(v => v.pause()); }

  if (p1._L) { const i = Math.round((scrollY + innerHeight / 2 - pathSvg._top - (pathPts[0]?.[1] ?? 0) + pathSvg._drop) / 14); p1.style.strokeDashoffset = p1._L - (p1._cum[clamp(i, 0, pathPts.length - 1)] || 0); }

  if (!phone) { const r = strip.getBoundingClientRect(); if (seen(r)) track.style.transform = `translate3d(${-clamp(-r.top / (r.height - innerHeight)) * (track.scrollWidth - innerWidth)}px, 0, 0)`; }
}

/* ───────────────────────── the team in the opening: point at a face, get the name ───────────────────────── */
const mates = $$('.mate');
const meet = m => { mates.forEach(x => x.classList.toggle('on', x === m)); lineup.classList.toggle('meet', !!m); };
mates.forEach(m => { m.addEventListener('pointerenter', e => { if (e.pointerType === 'mouse') meet(m); }); m.addEventListener('pointerleave', e => { if (e.pointerType === 'mouse') meet(null); }); m.addEventListener('focus', () => { if (m.matches(':focus-visible')) meet(m); }); m.addEventListener('blur', () => meet(null)); m.addEventListener('click', () => { meet(m); Sound.power(); }); });
addEventListener('keydown', e => { if (e.key === 'Escape') meet(null); });

/* ───────────────────────── sponsor request: written here, sent by the visitor from their own email ───────────────────────── */
const sf = $('#sponsorForm'), sfNote = $('#sfNote');
sf.addEventListener('submit', async e => {
  e.preventDefault(); let bad = null;
  $$('[required]', sf).forEach(f => { const ok = f.checkValidity(), er = $('#' + f.id + 'E'); f.setAttribute('aria-invalid', !ok); er.hidden = ok; if (!ok) bad ??= f; });
  if (bad) return bad.focus();
  const d = Object.fromEntries(new FormData(sf)), text = `Hello Team DeathRoll, we would like to sponsor you.\n\nName: ${d.name}\nCompany: ${d.company}\nContact: ${d.contact}\n${d.message ? '\n' + d.message : ''}`;
  let copied = true; try { await navigator.clipboard.writeText(text); } catch { copied = false; }
  const box = $('#sfText'); box.value = text; $('#sfDone').hidden = false; sfNote.textContent = `Your email is ready. Press send in your email app. If it did not open, ${copied ? 'paste the message (it is copied)' : 'copy the message below'} into an email to ${sf.dataset.to}.`;
  const go = $('#sfGo'); go.href = `mailto:${sf.dataset.to}?subject=${encodeURIComponent('Sponsoring Team DeathRoll: ' + d.company)}&body=${encodeURIComponent(text.replace(/\n/g, '\r\n'))}`; go.focus(); location.href = go.href;
});

/* ───────────────────────── Leen's name writes itself in at the end ───────────────────────── */
const sig = $('.footer-name');
if (!reduced) { sig.classList.add('rise-wait'); new IntersectionObserver((es, o) => { if (es.some(e => e.isIntersecting)) { sig.classList.replace('rise-wait', 'rise-in'); o.disconnect(); } }, {rootMargin: '0px 0px -4% 0px'}).observe($('.sig-line')); }

/* ───────────────────────── lightbox ───────────────────────── */
const lb = $('#lightbox'), lbImg = $('#lightbox img'), lbCap = $('#lightbox figcaption');
$$('[data-full]').forEach(el => el.addEventListener('click', () => { lbImg.src = el.dataset.full; lbImg.alt = el.dataset.cap || ''; lbCap.textContent = el.dataset.cap || ''; lb.showModal(); Sound.shutter(); }));
lb.addEventListener('click', () => lb.close());

/* ───────────────────────── places ───────────────────────── */
const mapFrame = $('#map'), mapLink = $('#mapLink');
$$('.loc-tabs button').forEach(b => b.onclick = () => {
  $$('.loc-tabs button').forEach(x => x.setAttribute('aria-selected', x === b));
  const q = encodeURIComponent(b.dataset.q);
  mapLink.href = 'https://www.google.com/maps/search/?api=1&query=' + q; mapFrame.src = 'https://www.google.com/maps?q=' + q + '&z=15&output=embed';
  $('#locName').textContent = b.dataset.name; $('#locNote').textContent = b.dataset.note; Sound.swish();
});

initMap();
window.__site = {S, measure, smash, sparks, enter, Sound, open: openGate, anchors: () => anchors};
