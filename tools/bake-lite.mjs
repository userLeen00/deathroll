// Bakes model-source/deathroll.glb + deathroll-normals.bin into one small file for the site.
// Run: node tools/bake-lite.mjs [cell size in metres] [output file]
// What it corrects, from the photos of the real robot:
//  - the drum, its two doors, the teeth, the end rings and their screws are separate moving parts, so they turn together
//  - the shell has about thirty ribs, the teeth are black steel blocks in seven pairs per bar
//  - each side has one support arm with a small roller, not four arms
//  - each wheel has nine spokes, and every spoke is hollowed out with a tapered pocket
// Parts: core (stands still), drum, door1, door2 (turn with the drum and open). Same part + same material = one draw call.
import fs from 'fs'; import path from 'path'; import {pathToFileURL} from 'url'; import os from 'os';
const base = path.join(os.homedir(), '.claude/skills/teardown/node_modules/three');
const THREE = await import(pathToFileURL(path.join(base, 'build/three.module.js')));
const {GLTFLoader} = await import(pathToFileURL(path.join(base, 'examples/jsm/loaders/GLTFLoader.js')));
const {RoundedBoxGeometry} = await import(pathToFileURL(path.join(base, 'examples/jsm/geometries/RoundedBoxGeometry.js')));
const CELL = +(process.argv[2] || 0.0008), OUT = process.argv[3] || 'site/assets/models/deathroll-lite.bin';
const b = fs.readFileSync('model-source/deathroll.glb');
const g = await new Promise((ok, no) => new GLTFLoader().parse(b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength), '', ok, no));
const nb = fs.readFileSync('model-source/deathroll-normals.bin'), N = new Int8Array(nb.buffer, nb.byteOffset, nb.length);
g.scene.updateMatrixWorld(true);
const AX = 0.0008, AZ = -0.0008, D = Math.PI / 180, V3 = THREE.Vector3;     // the robot turns around this line, along y
const recs = []; let off = 0;
const rad = (x, z) => Math.hypot(x - AX, z - AZ);

/* ── parts taken from the CAD file ── */
const SKIP = new Set([136, 243, 42, 34, 50, 23, 45, 7, 8, 11, 12, 13, 14, 15, 17, 18, 19, 20, 21, 22, 24, 25]);      // wheel hubs, shell, doors, teeth and their screws are rebuilt below
g.scene.traverse(o => {
  if (!o.isMesh) return;
  const geo = o.geometry.clone(); geo.applyMatrix4(o.matrixWorld); geo.computeBoundingBox();
  const P = geo.attributes.position, bb = geo.boundingBox, sz = bb.getSize(new V3()), c = bb.getCenter(new V3()), big = Math.max(sz.x, sz.y, sz.z);
  const id = +((o.name || o.parent?.name || '').match(/_(\d+)$/)?.[1] ?? -1), nrm = N.subarray(off, off + P.count * 3); off += P.count * 3;
  let r0 = 9; for (let v = 0; v < P.count; v++) r0 = Math.min(r0, rad(P.getX(v), P.getZ(v)));
  // colours follow the photos: black motors and controllers, orange battery holder, dark packs, bright bearings, steel gears and screws
  const mat = id === 143 || id === 209 ? 'rubber' : id === 0 ? 'orange' : [1, 2, 10].includes(id) ? 'pack' : [3, 9, 250, 261].includes(id) ? 'black' : [4, 5].includes(id) ? 'zinc'
    : [137, 193, 39, 51, 102, 98, 144, 148, 194, 195, 196, 197].includes(id) ? 'alu' : [253, 264].includes(id) ? 'aluDark' : id >= 149 && id <= 242 ? 'zinc' : 'steel';
  if (SKIP.has(id)) return;
  const wheel = Math.abs(c.y) > 0.252, arm = id === 39 || id === 51, ends = [137, 193, 179, 229, 122, 129].includes(id);
  const part = !wheel && !arm && (ends || id === 4 || r0 > 0.09) ? 'drum' : 'core';
  let keep = null;
  if (arm) { keep = new Uint8Array(P.count / 3); for (let t = 0; t < keep.length; t++) { keep[t] = 1; for (let k = 0; k < 3; k++) { const x = P.getX(t * 3 + k) - AX, z = P.getZ(t * 3 + k) - AZ, a = Math.atan2(z, x) / D; if (Math.hypot(x, z) > 0.1085 && Math.abs(a - 135) > 34) keep[t] = 0; } } }
  const s = Math.sign(c.y), dir = wheel ? [0, s, 0] : arm ? [0, s * 0.74, 0] : ends || (part === 'drum' && Math.abs(c.y) > 0.17) ? [0, s * 0.46, 0]
    : part === 'drum' ? [0.95, 0, 0] : [(c.x - AX) * 2.2, s * Math.min(0.2, Math.abs(c.y)), (c.z - AZ) * 2.6];
  recs.push({id, part, mat: wheel && mat === 'steel' ? 'zinc' : mat, pos: P.array, nrm, dir, keep});
});

/* ── parts rebuilt from the photos ── */
const tri = () => ({p: [], n: []});
const quad = (o, a, b, c, d) => { const n = new V3().crossVectors(new V3().subVectors(b, a), new V3().subVectors(d, a)).normalize(); for (const v of [a, b, c, a, c, d]) { o.p.push(v.x, v.y, v.z); o.n.push(n.x, n.y, n.z); } };
const at = (r, th, y) => new V3(AX + r * Math.cos(th), y, AZ + r * Math.sin(th));
const RO = 0.1182, RG = 0.1132, RI = 0.1012, L = 0.2115, STEP = 3 * D;
const prof = [[-L, RO], [-0.197, RO]]; const PITCH = 0.394 / 30;                                              // y, radius: flat end bands with 30 ribs between
for (let k = 0; k < 30; k++) { const y = -0.197 + k * PITCH; prof.push([y, RG], [y + PITCH * 0.42, RG], [y + PITCH * 0.42, RO], [y + PITCH, RO]); } prof.push([L, RO]);
const WIN = [{a0: 45, a1: 135, y0: 0.018, y1: 0.169}, {a0: -135, a1: -45, y0: -0.167, y1: -0.016}];
const cut = (y0, y1) => { const o = [], rAt = y => { for (let k = 0; k < prof.length - 1; k++) if (prof[k][0] <= y && y <= prof[k + 1][0] && prof[k + 1][0] > prof[k][0]) return prof[k][1]; return RO; }; o.push([y0, rAt(y0 + 1e-6)]); for (const p of prof) if (p[0] > y0 && p[0] < y1) o.push(p); o.push([y1, rAt(y1 - 1e-6)]); return o; };
const cuts = [-L, -0.167, -0.016, 0.018, 0.169, L];
const skin = (o, pr, a, b2) => {                                                                                // outside (round normals) and inside of one strip
  for (let k = 0; k < pr.length - 1; k++) { const [y0, r0] = pr[k], [y1, r1] = pr[k + 1]; if (y0 === y1) { const m = o.n.length; quad(o, at(r0, a, y0), at(r1, a, y0), at(r1, b2, y0), at(r0, b2, y0)); const up = r1 < r0 ? 0.45 : -0.45, c = (a + b2) / 2; for (let q = m; q < o.n.length; q += 3) { o.n[q] = Math.cos(c) * 0.89; o.n[q + 1] = up; o.n[q + 2] = Math.sin(c) * 0.89; } continue; }
    for (const [r, th, y] of [[r0, a, y0], [r1, a, y1], [r1, b2, y1], [r0, a, y0], [r1, b2, y1], [r0, b2, y0]]) { const v = at(r, th, y); o.p.push(v.x, v.y, v.z); o.n.push(Math.cos(th), 0, Math.sin(th)); } }
  const y0 = pr[0][0], y1 = pr.at(-1)[0]; for (const [th, y] of [[a, y0], [b2, y1], [a, y1], [a, y0], [b2, y0], [b2, y1]]) { const v = at(RI, th, y); o.p.push(v.x, v.y, v.z); o.n.push(-Math.cos(th), 0, -Math.sin(th)); }
};
const side = (o, pr, a) => { for (let k = 0; k < pr.length - 1; k++) if (pr[k][0] !== pr[k + 1][0]) quad(o, at(RI, a, pr[k][0]), at(pr[k][1], a, pr[k][0]), at(pr[k + 1][1], a, pr[k + 1][0]), at(RI, a, pr[k + 1][0])); };
const rim = (o, y, r, a, b2) => quad(o, at(RI, a, y), at(r, a, y), at(r, b2, y), at(RI, b2, y));
const shell = tri();
for (let s = 0; s < 120; s++) { const a = s * STEP, b2 = a + STEP, mid = ((s * 3 + 1.5 + 180) % 360) - 180;
  for (let k = 0; k < cuts.length - 1; k++) { const m = (cuts[k] + cuts[k + 1]) / 2; if (WIN.some(w => mid > w.a0 && mid < w.a1 && m > w.y0 && m < w.y1)) continue; skin(shell, cut(cuts[k], cuts[k + 1]), a, b2); }
  rim(shell, -L, RO, a, b2); rim(shell, L, RO, a, b2); for (const w of WIN) if (mid > w.a0 && mid < w.a1) { rim(shell, w.y0, RO, a, b2); rim(shell, w.y1, RO, a, b2); } }
for (const w of WIN) for (const a of [w.a0, w.a1]) side(shell, cut(w.y0, w.y1), a * D);
const push = (part, mat, o, dir, id) => recs.push({id, part, mat, pos: Float32Array.from(o.p), nrm: Int8Array.from(o.n, v => Math.round(v * 127)), dir});
push('drum', 'alu', shell, [0.95, 0, 0], 'drum');
WIN.forEach((w, k) => { const o = tri(), gap = 0.55 * D, pr = cut(w.y0 + 0.0009, w.y1 - 0.0009), a0 = w.a0 * D + gap, a1 = w.a1 * D - gap, n = 30;
  for (let s = 0; s < n; s++) { const a = a0 + (a1 - a0) * s / n, b2 = a0 + (a1 - a0) * (s + 1) / n; skin(o, pr, a, b2); rim(o, pr[0][0], pr[0][1], a, b2); rim(o, pr.at(-1)[0], pr.at(-1)[1], a, b2); }
  side(o, pr, a0); side(o, pr, a1); push('door' + (k + 1), 'alu', o, [1, (k ? -1 : 1) * 0.1, (k ? -1 : 1) * 0.55], 'door' + (k + 1)); });
const addGeo = (o, geo, m) => { geo = geo.index ? geo.toNonIndexed() : geo; geo.applyMatrix4(m); const p = geo.attributes.position.array, n = geo.attributes.normal.array; for (let q = 0; q < p.length; q++) { o.p.push(p[q]); o.n.push(n[q]); } };
for (const phi of [-157, 21.8]) {                                                                               // two tooth bars, opposite each other
  const o = tri(), scr = tri(), a = phi * D, u = new V3(Math.cos(a), 0, Math.sin(a)), w = new V3(-Math.sin(a), 0, Math.cos(a));
  const M = (r, t, y) => new THREE.Matrix4().makeBasis(u, new V3(0, 1, 0), w.clone().negate()).setPosition(AX + u.x * r + w.x * t, y, AZ + u.z * r + w.z * t);
  addGeo(o, new RoundedBoxGeometry(0.0115, 0.394, 0.038, 1, 0.001), M(0.1135, 0, 0));
  for (let k = -3; k <= 3; k++) for (const s of [-1, 1]) addGeo(o, new RoundedBoxGeometry(0.0225, 0.0165, 0.033, 1, 0.0011), M(0.1275, 0, k * 0.0585 + s * 0.0115));
  for (let k = -3; k < 3; k++) addGeo(scr, new THREE.CylinderGeometry(0.0055, 0.0055, 0.006, 6), M(0.1215, 0, (k + 0.5) * 0.0585).multiply(new THREE.Matrix4().makeRotationZ(Math.PI / 2)));
  const d = [0.95 + u.x * 0.3, 0, u.z * 0.55].map(v => Math.min(1, v)); push('drum', 'black', o, d, 'teeth' + (phi > 0 ? 1 : 2)); push('drum', 'zinc', scr, d);
}
for (const s of [-1, 1]) { const o = tri(), a = 135 * D, r = 0.181; addGeo(o, new THREE.CylinderGeometry(0.0105, 0.0105, 0.017, 20), new THREE.Matrix4().makeTranslation(AX + r * Math.cos(a), s * 0.2345, AZ + r * Math.sin(a))); push('core', 'rubber', o, [0, s * 0.74, 0]); }

/* wheel hubs: nine spokes, open windows between them and a tapered pocket in both faces of every spoke, as in the photos */
const rounded = (pts, rd) => { const h = new THREE.Path(), n = pts.length; for (let k = 0; k < n; k++) { const p = new THREE.Vector2(...pts[k]), a = new THREE.Vector2(...pts[(k + n - 1) % n]).sub(p), c = new THREE.Vector2(...pts[(k + 1) % n]).sub(p), ra = Math.min(rd, a.length() * 0.45), rc = Math.min(rd, c.length() * 0.45), s = a.setLength(ra).add(p), e = c.setLength(rc).add(p); k ? h.lineTo(s.x, s.y) : h.moveTo(s.x, s.y); h.quadraticCurveTo(p.x, p.y, e.x, e.y); } h.closePath(); return h; };
const wedge = (th, r0, w0, r1, w1, rd) => { const P = (r, t) => [r * Math.cos(th) - t * Math.sin(th), r * Math.sin(th) + t * Math.cos(th)]; const bow = Math.sqrt(r1 * r1 - w1 * w1 / 4); return rounded([P(r0, -w0 / 2), P(bow, -w1 / 2), P(r1, -w1 / 6), P(r1, w1 / 6), P(bow, w1 / 2), P(r0, w0 / 2)], rd); };
const disc = (r, holes) => { const s = new THREE.Shape(); s.absarc(0, 0, r, 0, Math.PI * 2); s.holes.push(...holes); return s; };
const ringHole = r => { const h = new THREE.Path(); h.absarc(0, 0, r, 0, Math.PI * 2, true); return h; };
const spokes = [...Array(9).keys()].map(k => k * 40 * D), wins = () => spokes.map(t => wedge(t + 20 * D, 0.031, 0.0075, 0.1135, 0.0475, 0.0032)), pockets = () => spokes.map(t => wedge(t, 0.038, 0.0034, 0.1035, 0.0178, 0.0026));
for (const s of [-1, 1]) {
  const o = tri(), slab = (shape, y0, y1) => addGeo(o, new THREE.ExtrudeGeometry(shape, {depth: y1 - y0, bevelEnabled: false, curveSegments: 40}), new THREE.Matrix4().makeRotationX(-Math.PI / 2).setPosition(AX, y0, AZ));
  const lo = s < 0 ? -0.279 : 0.256, y = (a, b2) => s < 0 ? [lo + a, lo + b2] : [lo + 0.025 - b2, lo + 0.025 - a];           // a, b2: depth measured from the outside face
  slab(disc(0.122, [...wins(), ...pockets()]), ...y(0.0022, 0.0095)); slab(disc(0.122, wins()), ...y(0.0095, 0.0155)); slab(disc(0.122, [...wins(), ...pockets()]), ...y(0.0155, 0.0235));
  slab(disc(0.1286, [ringHole(0.1218)]), ...y(0, 0.025));
  const bolts = [...Array(24).keys()].map(k => { const h = new THREE.Path(); h.absarc(0.1348 * Math.cos(k * 15 * D), 0.1348 * Math.sin(k * 15 * D), 0.0019, 0, Math.PI * 2, true); return h; });
  const fl = new THREE.ExtrudeGeometry(disc(0.1402, [ringHole(0.128), ...bolts]), {depth: 0.006, bevelEnabled: false, curveSegments: 10}); const f0 = y(0.0165, 0.0225)[0]; addGeo(o, fl, new THREE.Matrix4().makeRotationX(-Math.PI / 2).setPosition(AX, f0, AZ));
  slab(disc(0.0235, [ringHole(0.0087)]), ...y(0.0235, 0.0285));
  push('core', 'alu', o, [0, s * 0.86, 0], 'wheel' + s);
}

/* ── merge nearby points, drop slivers, pack ── */
const whole = new THREE.Box3(), pt = new V3(); for (const r of recs) for (let v = 0; v < r.pos.length; v += 3) if (!r.keep || r.keep[v / 9 | 0]) whole.expandByPoint(pt.fromArray(r.pos, v));
const mn = whole.min, size = whole.getSize(new V3()), q = (v, a) => Math.round((v - mn.getComponent(a)) / size.getComponent(a) * 65535);
const groups = {}; let triIn = 0, triOut = 0;
for (const {part, mat, pos, nrm, dir, keep} of recs) {
  const G = groups[part + ':' + mat] ??= {part, mat, pos: [], nrm: [], dir: [], idx: [], map: null}; G.map = new Map();
  const cells = new Map(), n = pos.length / 3, rep = new Int32Array(n);
  for (let v = 0; v < n; v++) { const k = Math.round(pos[v * 3] / CELL) + ',' + Math.round(pos[v * 3 + 1] / CELL) + ',' + Math.round(pos[v * 3 + 2] / CELL); let r = cells.get(k); if (r === undefined) cells.set(k, r = v); rep[v] = r; }
  const seen = new Set();
  for (let t = 0; t < n; t += 3) {
    if (keep && !keep[t / 3]) continue; triIn++; const a = rep[t], bb = rep[t + 1], c = rep[t + 2]; if (a === bb || bb === c || a === c) continue;
    const s = [a, bb, c].sort((x, y) => x - y).join(); if (seen.has(s)) continue; seen.add(s); triOut++;
    for (let j = 0; j < 3; j++) {
      const v = rep[t + j], o = (t + j) * 3, key = v + '|' + [0, 1, 2].map(x => Math.round(nrm[o + x] / 10)); let id = G.map.get(key);
      if (id === undefined) { id = G.pos.length / 3; G.map.set(key, id); G.pos.push(q(pos[v * 3], 0), q(pos[v * 3 + 1], 1), q(pos[v * 3 + 2], 2)); G.nrm.push(nrm[o], nrm[o + 1], nrm[o + 2]); G.dir.push(...dir.map(x => Math.round(Math.max(-1, Math.min(1, x)) * 127))); }
      G.idx.push(id);
    }
  }
}
// names for the taken-apart view: general names only, no models, sizes or materials
const NAMES = {drum: 'Drum', door1: 'Door', teeth1: 'Teeth', 143: 'Tyre', 'wheel-1': 'Wheel', 39: 'Support arm', 137: 'End ring', 261: 'Drive motor', 0: 'Battery holder', 2: 'Battery', 3: 'Weapon motor', 5: 'Gear'};
const SPOT = {Tyre: [-0.1415, 0], 'End ring': [-0.088, 0], 'Support arm': [-0.085, 0.085]};                       // x, z from the axis, where the middle of the part is a hole
const labels = Object.entries(NAMES).map(([id, name]) => { const r = recs.find(x => String(x.id) === id), bx = new THREE.Box3(); for (let v = 0; v < r.pos.length; v += 3) if (!r.keep || r.keep[v / 9 | 0]) bx.expandByPoint(pt.fromArray(r.pos, v)); if (SPOT[name]) for (const [k, v] of [['x', AX + SPOT[name][0]], ['z', AZ + SPOT[name][1]]]) bx.min[k] = bx.max[k] = v; return {name, min: bx.min.toArray().map(v => +v.toFixed(3)), max: bx.max.toArray().map(v => +v.toFixed(3)), dir: r.dir.map(v => +Math.max(-1, Math.min(1, v)).toFixed(3))}; });
const head = {labels, min: mn.toArray(), size: size.toArray(), axis: [AX, AZ], groups: []}, bufs = []; let pos = 0;
const put = ta => { const u = Buffer.from(ta.buffer, ta.byteOffset, ta.byteLength), pad = (4 - u.length % 4) % 4, o = pos; bufs.push(u, Buffer.alloc(pad)); pos += u.length + pad; return o; };
for (const G of Object.values(groups)) head.groups.push({part: G.part, mat: G.mat, n: G.pos.length / 3, i: G.idx.length, pos: put(Uint16Array.from(G.pos)), nrm: put(Int8Array.from(G.nrm)), dir: put(Int8Array.from(G.dir)), idx: put(Uint32Array.from(G.idx))});
let h = JSON.stringify(head); h += ' '.repeat((4 - (h.length + 4) % 4) % 4);
const len = Buffer.alloc(4); len.writeUInt32LE(h.length); const all = Buffer.concat([len, Buffer.from(h), ...bufs]); fs.writeFileSync(OUT, all);
const zlib = await import('zlib');
console.log({cell: CELL, triIn, triOut, mb: (all.length / 1e6).toFixed(2), gz: (zlib.gzipSync(all).length / 1e6).toFixed(2), size: head.size.map(v => +v.toFixed(3)), min: head.min.map(v => +v.toFixed(3)), groups: head.groups.map(g => g.part + ':' + g.mat + ':' + g.i / 3).join(' ')});
