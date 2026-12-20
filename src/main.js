import * as THREE from 'three';
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';
import {toCreasedNormals} from 'three/addons/utils/BufferGeometryUtils.js';
import {RoomEnvironment} from 'three/addons/environments/RoomEnvironment.js';
import {Sound} from './sound.js';
import {initMap} from './map.js';

const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];
const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
const smooth = t => t * t * (3 - 2 * t);
const mix = (a, b, t) => a + (b - a) * t;
const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;

/* ───────────────────────── 3D robot ───────────────────────── */
const canvas = $('#bot');
const R = new THREE.WebGLRenderer({canvas, antialias: true, alpha: true, powerPreference: 'high-performance'});
R.setPixelRatio(Math.min(devicePixelRatio, 1.75));
R.toneMapping = THREE.ACESFilmicToneMapping; R.toneMappingExposure = 1.05;
const scene = new THREE.Scene();
const pm = new THREE.PMREMGenerator(R);
scene.environment = pm.fromScene(new RoomEnvironment(), 0.04).texture; scene.environmentIntensity = 0.7;
const cam = new THREE.PerspectiveCamera(30, 1, 0.05, 20); cam.position.set(0, 0.04, 1.5); cam.lookAt(0, 0, 0);
const key = new THREE.DirectionalLight(0xffffff, 1.5); key.position.set(0.9, 1.4, 1.3);
const rimRed = new THREE.DirectionalLight(0xff1e12, 6); rimRed.position.set(-1.4, 0.5, -0.9);
const rimYel = new THREE.DirectionalLight(0xffc400, 2.6); rimYel.position.set(1.4, -0.3, -0.8);
const under = new THREE.PointLight(0xff2a1f, 0.6, 2); under.position.set(0, -0.35, 0.3);
scene.add(key, rimRed, rimYel, under, new THREE.HemisphereLight(0xffffff, 0x220606, 0.25));

const mk = (c, m, r) => new THREE.MeshStandardMaterial({color: c, metalness: m, roughness: r, side: THREE.DoubleSide});
const M = {
  alu: mk(0xd5d9de, 1, 0.3), aluDark: mk(0x8a9096, 0.95, 0.4), steel: mk(0x2e3237, 0.9, 0.42), zinc: mk(0xa9adb2, 0.9, 0.5),
  rubber: mk(0x121212, 0, 0.88), brass: mk(0xb58a4a, 1, 0.38), copper: mk(0xb8663a, 1, 0.36), anod: mk(0x1f4fbf, 0.6, 0.45), red: mk(0xc8120a, 0.4, 0.4),
};
const lidMat = (base, keepPositive) => {
  const m = base.clone();
  m.onBeforeCompile = s => {
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vRP;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvRP = position;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vRP;').replace('#include <clipping_planes_fragment>', '#include <clipping_planes_fragment>\nif (' + (keepPositive ? 'vRP.z < 0.0' : 'vRP.z > 0.0') + ') discard;');
  };
  m.customProgramCacheKey = () => keepPositive ? 'lidPos' : 'lidNeg';
  return m;
};

const rig = new THREE.Group(); scene.add(rig);           // moved by the scroll story
const robot = new THREE.Group(); robot.rotation.z = Math.PI / 2;
const centre = new THREE.Group(); centre.add(robot); rig.add(centre);
const HINGE = new THREE.Vector3(0.118, 0, 0);
const pivot = new THREE.Group(); pivot.position.copy(HINGE); robot.add(pivot);
const parts = []; let lid = null, base = null, ready = false;

const loadBar = $('#loadbar i'), loadTxt = $('#loadpct');
const setLoad = p => { loadBar.style.transform = `scaleX(${p})`; loadTxt.textContent = String(Math.round(p * 100)).padStart(3, '0'); };

// The model and its normals load side by side. The normals were computed once ahead of time
// (tools/bake-normals.js); working them out in the browser takes ~40 s.
const got = {glb: 0, nrm: 0}, size = {glb: 16.7e6, nrm: 9.1e6};
const prog = () => setLoad(0.92 * (got.glb + got.nrm) / (size.glb + size.nrm));
async function fetchBin(url) {
  const r = await fetch(url); if (!r.ok) throw new Error(url);
  // content-length can be the compressed size (GitHub Pages gzips .bin), so collect chunks instead of trusting it
  const rd = r.body.getReader(), parts = []; let n = 0;
  for (;;) { const {done, value} = await rd.read(); if (done) break; parts.push(value); n += value.length; got.nrm = n; prog(); }
  const buf = new Uint8Array(n); let o = 0; for (const c of parts) { buf.set(c, o); o += c.length; }
  return new Int8Array(buf.buffer);
}
Promise.all([
  new GLTFLoader().loadAsync('assets/models/deathroll.glb', e => { got.glb = e.loaded; if (e.total) size.glb = e.total; prog(); }),
  fetchBin('assets/models/deathroll-normals.bin').catch(() => null),
]).then(async ([g, normals]) => {
  g.scene.updateMatrixWorld(true);
  const meshes = []; g.scene.traverse(o => o.isMesh && meshes.push(o));
  let i = 0, off = 0;
  for (const o of meshes) {
    let geo = o.geometry.clone(); geo.applyMatrix4(o.matrixWorld); geo.deleteAttribute('normal');
    const cnt = geo.attributes.position.count * 3;
    if (normals && !geo.index && off + cnt <= normals.length) geo.setAttribute('normal', new THREE.BufferAttribute(normals.subarray(off, off + cnt), 3, true));
    else geo = toCreasedNormals(geo, 0.7);
    off += cnt; geo.computeBoundingBox();
    const bb = geo.boundingBox, sz = bb.getSize(new THREE.Vector3()), c = bb.getCenter(new THREE.Vector3());
    const nm = o.name || (o.parent && o.parent.name) || '', big = Math.max(sz.x, sz.y, sz.z);
    let mat;
    if (/_(143|209)$/.test(nm)) mat = M.rubber;
    else if (/_(136|243|137|193|39|51)$/.test(nm)) mat = M.alu;
    else if (/_42$/.test(nm)) mat = null;
    else if (big > 0.15) mat = M.aluDark;
    else if (big > 0.07) mat = [M.steel, M.anod, M.aluDark][i % 3];
    else mat = [M.zinc, M.steel, M.brass, M.red, M.zinc][i % 5];
    i++;
    if (mat === null) {
      base = new THREE.Mesh(geo, lidMat(M.alu, false)); lid = new THREE.Mesh(geo, lidMat(M.alu, true));
      robot.add(base); pivot.add(lid); lid.position.copy(HINGE).multiplyScalar(-1);
    } else {
      const m = new THREE.Mesh(geo, mat); robot.add(m);
      const dir = c.clone(); if (dir.length() < 0.02) dir.set(0, 0, 1);
      parts.push({m, dir: dir.normalize(), w: Math.min(1, 0.25 + c.length() * 4)});
    }
    if (i % 40 === 0) { setLoad(0.92 + 0.08 * i / meshes.length); await new Promise(r => setTimeout(r)); }
  }
  centre.updateMatrixWorld(true);
  const box = new THREE.Box3().setFromObject(centre);
  robot.position.sub(box.getCenter(new THREE.Vector3()));
  R.compile(scene, cam);
  setLoad(1); ready = true; document.body.classList.add('bot-ready'); window.__ready = true;
});

/* ─────────────── scroll keyframes (data-bot on any element) ─────────────── */
const DEF = {x: 0, y: 0, s: 1, rx: 0.25, ry: -0.6, rz: 0, cover: 0, exp: 0, o: 1, auto: 0.12, spin: 0};
let anchors = [];
function measure() {
  anchors = $$('[data-bot]').map(el => {
    const r = el.getBoundingClientRect();
    return {y: r.top + scrollY + r.height / 2, k: {...DEF, ...JSON.parse(el.dataset.bot)}};
  }).sort((a, b) => a.y - b.y);
}
function sample() {
  const c = scrollY + innerHeight / 2;
  if (!anchors.length) return DEF;
  if (c <= anchors[0].y) return anchors[0].k;
  const last = anchors[anchors.length - 1]; if (c >= last.y) return last.k;
  let i = 0; while (anchors[i + 1].y < c) i++;
  const a = anchors[i], b = anchors[i + 1];
  const t = smooth(clamp(((c - a.y) / (b.y - a.y) - 0.18) / 0.64));
  const o = {}; for (const k in DEF) o[k] = mix(a.k[k], b.k[k], t);
  return o;
}

const S = {...DEF}; let autoA = 0, spinA = 0, spinV = 0, lastY = scrollY, mx = 0, my = 0, pmx = 0, pmy = 0;
let wasOpen = false, wasExp = false;
addEventListener('pointermove', e => { mx = e.clientX / innerWidth * 2 - 1; my = e.clientY / innerHeight * 2 - 1; }, {passive: true});
const rpmEl = $('#rpm b'), rpmBar = $('#rpm i');

function resize() {
  R.setSize(innerWidth, innerHeight, false); cam.aspect = innerWidth / innerHeight;
  cam.fov = cam.aspect < 0.8 ? 40 : 30; cam.updateProjectionMatrix(); measure();
}
addEventListener('resize', resize); resize();
addEventListener('load', measure);
new ResizeObserver(() => measure()).observe(document.body);

let last = performance.now();
R.setAnimationLoop(() => {
  const t = performance.now(), dt = Math.min(0.05, (t - last) / 1000); last = t;
  const goal = sample(), k = 1 - Math.pow(0.0025, dt);
  for (const key in DEF) S[key] += (goal[key] - S[key]) * k;

  // scroll speed spins the drum (and the whine)
  const v = Math.abs(scrollY - lastY) / Math.max(dt, 0.001); lastY = scrollY;
  const want = Math.max(S.spin, clamp(v / 2600)) * (1 - clamp(S.cover * 4)) * (1 - clamp(S.exp * 4));
  spinV += (want - spinV) * (want > spinV ? 1 - Math.pow(0.02, dt) : 1 - Math.pow(0.4, dt));
  spinA += spinV * dt * 26;
  if (S.cover > 0.01 || S.exp > 0.01) spinA += ((Math.round(spinA / (Math.PI * 2)) * Math.PI * 2) - spinA) * (1 - Math.pow(0.001, dt));
  Sound.spin(spinV);
  if (rpmEl) { const rpm = Math.round(spinV * 9800 / 10) * 10; rpmEl.textContent = String(rpm).padStart(4, '0'); rpmBar.style.transform = `scaleX(${spinV})`; }

  const narrow = cam.aspect < 0.8;
  const op = clamp(S.o) * (ready ? 1 : 0);
  canvas.style.opacity = op;
  if (op < 0.01) return;

  pmx += (mx - pmx) * (1 - Math.pow(0.05, dt)); pmy += (my - pmy) * (1 - Math.pow(0.05, dt));
  autoA += S.auto * dt * (reduced ? 0 : 1);
  const halfH = Math.tan(THREE.MathUtils.degToRad(cam.fov / 2)) * cam.position.z, halfW = halfH * cam.aspect;
  rig.position.set(S.x * halfW * (narrow ? 0.15 : 1), S.y * halfH + (narrow ? 0.12 * halfH : 0), 0);
  rig.scale.setScalar(S.s * (narrow ? 0.62 : 1));
  rig.rotation.set(S.rx + pmy * 0.08, S.ry + autoA + pmx * 0.18, S.rz);

  if (lid) {
    pivot.rotation.y = clamp(S.cover) * Math.PI * 0.62;
    base.rotation.y = spinA; lid.rotation.y = S.cover < 0.01 ? spinA : 0;
    for (const p of parts) p.m.position.copy(p.dir).multiplyScalar(S.exp * 0.22 * p.w);
  }
  if (S.cover > 0.5 !== wasOpen) { wasOpen = S.cover > 0.5; if (wasOpen) Sound.open(); else Sound.clang(0.2); }
  if (S.exp > 0.5 !== wasExp) { wasExp = S.exp > 0.5; Sound.whoosh(0.8, 0.25); }
  R.render(scene, cam);
});

/* ───────────────────────── intro gate ───────────────────────── */
const gate = $('#gate');
function enter(withSound) {
  Sound.init(withSound); syncSoundBtn();
  $('.gate-choose').hidden = true; const cd = $('.gate-count'); cd.hidden = false;
  const steps = ['3', '2', '1', 'FIGHT!']; let i = 0;
  const step = () => {
    if (i < steps.length) {
      cd.textContent = steps[i]; cd.classList.remove('pop'); void cd.offsetWidth; cd.classList.add('pop');
      if (i < 3) Sound.beep(660, 0.14); else { Sound.beep(1320, 0.3); Sound.hit(1); Sound.crowd(2.2); }
      i++; setTimeout(step, i === steps.length ? 750 : 620);
    } else openGate();
  };
  reduced ? openGate() : step();
}
function openGate() { gate.classList.add('gone'); document.body.classList.remove('locked'); setTimeout(() => gate.remove(), 1100); measure(); }
$('#enterSound').onclick = () => enter(true);
$('#enterSilent').onclick = () => enter(false);
$('#skipIntro').onclick = () => { Sound.init(false); syncSoundBtn(); openGate(); };

const sb = $('#soundBtn');
function syncSoundBtn() { sb.classList.toggle('on', Sound.on); sb.querySelector('span').textContent = Sound.on ? 'Sound on' : 'Sound off'; }
sb.onclick = () => { Sound.init(!Sound.on); syncSoundBtn(); Sound.tick(); };

/* ───────────────────────── reveals + nav ───────────────────────── */
const io = new IntersectionObserver(es => es.forEach(e => { if (e.isIntersecting) { e.target.classList.add('in'); io.unobserve(e.target); } }), {threshold: 0.18, rootMargin: '0px 0px -8% 0px'});
$$('[data-reveal]').forEach(el => io.observe(el));

let lastWhoosh = 0;
const navLinks = $$('.nav-links a');
const secIO = new IntersectionObserver(es => es.forEach(e => {
  if (!e.isIntersecting) return;
  navLinks.forEach(a => a.classList.toggle('active', a.getAttribute('href') === '#' + e.target.id));
  if (performance.now() - lastWhoosh > 900) { lastWhoosh = performance.now(); Sound.whoosh(0.6, 0.14); }
  if (e.target.id === 'wins' && !e.target.dataset.cheered) { e.target.dataset.cheered = 1; Sound.hit(0.8); Sound.crowd(3.2); countUp(); }
}), {threshold: 0, rootMargin: '-45% 0px -45% 0px'});
$$('main > section[id]').forEach(s => secIO.observe(s));

$$('a, button, .card, .stop-photo, .strip figure').forEach(el => el.addEventListener('pointerenter', () => Sound.tick()));
$$('[data-sfx]').forEach(b => b.addEventListener('click', e => { e.preventDefault(); Sound.play(b.dataset.sfx); b.classList.add('playing'); setTimeout(() => b.classList.remove('playing'), 1400); }));
$('#toTop').onclick = e => { e.preventDefault(); Sound.rev(1.2); scrollTo({top: 0, behavior: reduced ? 'auto' : 'smooth'}); };

/* ───────────────────────── count-ups ───────────────────────── */
function countUp() {
  $$('[data-count]').forEach(el => {
    const to = +el.dataset.count, t0 = performance.now(), d = 1400;
    const f = () => { const p = clamp((performance.now() - t0) / d); el.textContent = Math.round(to * smooth(p)).toLocaleString('en-US'); if (p < 1) requestAnimationFrame(f); };
    f();
  });
}

/* ─────────────── scroll-driven pieces: film, story line, strip ─────────────── */
const film = $('#film'), frames = $$('#film .frame'), subs = $$('#film .sub');
const story = $('#story'), storyFill = $('#story .line i');
const strip = $('#memories'), track = $('#memories .track');
const bar = $('#progress i');
function progressOf(el) { const r = el.getBoundingClientRect(); return clamp(-r.top / (r.height - innerHeight)); }
function onScroll() {
  bar.style.transform = `scaleX(${clamp(scrollY / (document.documentElement.scrollHeight - innerHeight))})`;
  document.body.classList.toggle('at-end', scrollY > document.documentElement.scrollHeight - innerHeight * 1.6);
  // cinematic film: frames crossfade, slow Ken Burns, letterbox bars close in
  const p = progressOf(film), n = frames.length;
  film.style.setProperty('--bars', clamp(p * 6));
  frames.forEach((f, i) => {
    const c = (i + 0.5) / n, d = Math.abs(p - c) * n;
    const o = i === 0 && p < c ? 1 : i === n - 1 && p > c ? 1 : clamp(1.4 - d * 1.2);
    f.style.opacity = o; f.style.transform = `scale(${1.14 - 0.12 * clamp(p * n - i + 0.5, 0, 1.5) / 1.5})`;
    subs[i].style.opacity = clamp(1.6 - d * 2.2); subs[i].style.transform = `translateY(${(p - c) * -60}px)`;
  });
  // story: red line fills as you scroll
  const sr = story.getBoundingClientRect();
  storyFill.style.transform = `scaleY(${clamp((innerHeight * 0.55 - sr.top) / sr.height)})`;
  // memories: vertical scroll drives a sideways film strip
  const mp = progressOf(strip);
  track.style.transform = `translateX(${-mp * (track.scrollWidth - innerWidth)}px)`;
}
addEventListener('scroll', onScroll, {passive: true}); onScroll();

/* ───────────────────────── lightbox ───────────────────────── */
const lb = $('#lightbox'), lbImg = $('#lightbox img'), lbCap = $('#lightbox figcaption');
$$('[data-full]').forEach(el => el.addEventListener('click', () => {
  lbImg.src = el.dataset.full; lbImg.alt = el.dataset.cap || ''; lbCap.textContent = el.dataset.cap || '';
  lb.showModal(); Sound.shutter();
}));
lb.addEventListener('click', () => lb.close());

/* ───────────────────────── location tabs ───────────────────────── */
// Inside a sandboxed preview (a framed page) Google's map can't load, so show a link instead.
const framed = window.top !== window.self;
const mapFrame = $('#map'), mapAlt = $('#mapAlt'), mapLink = $('#mapLink');
if (framed) { mapFrame.hidden = true; mapAlt.hidden = false; }
$$('.loc-tabs button').forEach(b => b.onclick = () => {
  $$('.loc-tabs button').forEach(x => x.setAttribute('aria-selected', x === b));
  const q = b.dataset.q;
  $('#mapSoon').hidden = !!q;
  if (q) {
    mapLink.href = 'https://www.google.com/maps/search/?api=1&query=' + encodeURIComponent(q);
    if (!framed) { mapFrame.src = 'https://www.google.com/maps?q=' + encodeURIComponent(q) + '&z=15&output=embed'; mapFrame.hidden = false; }
    else mapAlt.hidden = false;
  } else { mapFrame.hidden = true; mapAlt.hidden = true; }
  $('#locName').textContent = b.dataset.name; $('#locNote').textContent = b.dataset.note; Sound.whoosh(0.4, 0.12);
});

initMap();

window.__site = {S, measure, anchors: () => anchors};
