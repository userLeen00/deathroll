// Bakes model-source/deathroll.glb + deathroll-normals.bin into one small file for the site
// Run: node tools/bake-lite.mjs [cell size in metres]
// Nearby points are merged on a fine grid, invisible slivers are dropped, and every part with the same material becomes one draw call.
import fs from 'fs'; import path from 'path'; import {pathToFileURL} from 'url'; import os from 'os';
const base = path.join(os.homedir(), '.claude/skills/teardown/node_modules/three');
const THREE = await import(pathToFileURL(path.join(base, 'build/three.module.js')));
const {GLTFLoader} = await import(pathToFileURL(path.join(base, 'examples/jsm/loaders/GLTFLoader.js')));
const CELL = +(process.argv[2] || 0.0008), OUT = process.argv[3] || 'site/assets/models/deathroll-lite.bin', SRC = process.env.SRC || 'model-source';
const b = fs.readFileSync(SRC + '/deathroll.glb');
const g = await new Promise((ok, no) => new GLTFLoader().parse(b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength), '', ok, no));
const nb = fs.readFileSync(SRC + '/deathroll-normals.bin'), N = new Int8Array(nb.buffer, nb.byteOffset, nb.length);
g.scene.updateMatrixWorld(true);
const meshes = []; g.scene.traverse(o => o.isMesh && meshes.push(o));
const groups = {}; let i = 0, off = 0, triIn = 0, triOut = 0;
const whole = new THREE.Box3(), recs = [];
for (const o of meshes) {
  const geo = o.geometry.clone(); geo.applyMatrix4(o.matrixWorld); geo.computeBoundingBox();
  const bb = geo.boundingBox, sz = bb.getSize(new THREE.Vector3()), c = bb.getCenter(new THREE.Vector3()), big = Math.max(sz.x, sz.y, sz.z);
  const nm = o.name || (o.parent && o.parent.name) || '';
  let mat;
  if (/_(143|209)$/.test(nm)) mat = 'rubber'; else if (/_(136|243|137|193|39|51)$/.test(nm)) mat = 'alu'; else if (/_42$/.test(nm)) mat = 'shell';
  else if (big > 0.15) mat = 'aluDark'; else if (big > 0.07) mat = ['steel', 'anod', 'aluDark'][i % 3]; else mat = ['zinc', 'steel', 'brass', 'red', 'zinc'][i % 5];
  i++; whole.union(bb);
  const dir = c.clone(); if (dir.length() < 0.02) dir.set(0, 0, 1); dir.normalize().multiplyScalar(mat === 'shell' ? 0 : Math.min(1, 0.25 + c.length() * 4));
  recs.push({nm, mat, geo, off, dir, sz}); off += geo.attributes.position.count * 3;
}
const mn = whole.min, size = whole.getSize(new THREE.Vector3()), q = (v, a) => Math.round((v - mn.getComponent(a)) / size.getComponent(a) * 65535);
for (const {mat, geo, off, dir} of recs) {
  const P = geo.attributes.position, G = groups[mat] ??= {pos: [], nrm: [], dir: [], idx: [], map: null}; G.map = new Map();
  const cells = new Map(), rep = new Int32Array(P.count);
  for (let v = 0; v < P.count; v++) {
    const k = Math.round(P.getX(v) / CELL) + ',' + Math.round(P.getY(v) / CELL) + ',' + Math.round(P.getZ(v) / CELL);
    let r = cells.get(k); if (r === undefined) cells.set(k, r = v); rep[v] = r;
  }
  const seen = new Set();
  for (let t = 0; t < P.count; t += 3) {
    triIn++; const a = rep[t], bb = rep[t + 1], c = rep[t + 2]; if (a === bb || bb === c || a === c) continue;
    const s = [a, bb, c].sort((x, y) => x - y).join(); if (seen.has(s)) continue; seen.add(s); triOut++;
    for (let j = 0; j < 3; j++) {
      const v = rep[t + j], o = off + (t + j) * 3, nq = [0, 1, 2].map(x => Math.round(N[o + x] / 10)), key = v + '|' + nq;
      let id = G.map.get(key);
      if (id === undefined) { id = G.pos.length / 3; G.map.set(key, id); G.pos.push(q(P.getX(v), 0), q(P.getY(v), 1), q(P.getZ(v), 2)); G.nrm.push(N[o], N[o + 1], N[o + 2]); G.dir.push(...['x', 'y', 'z'].map(x => Math.round(dir[x] * 127))); }
      G.idx.push(id);
    }
  }
}
const head = {min: mn.toArray(), size: size.toArray(), groups: []}, bufs = []; let at = 0;
const put = ta => { const u = Buffer.from(ta.buffer, ta.byteOffset, ta.byteLength), pad = (4 - u.length % 4) % 4, o = at; bufs.push(u, Buffer.alloc(pad)); at += u.length + pad; return o; };
for (const [name, G] of Object.entries(groups)) head.groups.push({name, n: G.pos.length / 3, i: G.idx.length, pos: put(Uint16Array.from(G.pos)), nrm: put(Int8Array.from(G.nrm)), dir: put(Int8Array.from(G.dir)), idx: put(Uint32Array.from(G.idx))});
let h = JSON.stringify(head); h += ' '.repeat((4 - (h.length + 4) % 4) % 4);
const len = Buffer.alloc(4); len.writeUInt32LE(h.length); const all = Buffer.concat([len, Buffer.from(h), ...bufs]); fs.writeFileSync(OUT, all);
const zlib = await import('zlib');
console.log({cell: CELL, meshes: meshes.length, triIn, triOut, mb: (all.length / 1e6).toFixed(2), gz: (zlib.gzipSync(all).length / 1e6).toFixed(2), groups: head.groups.map(g => g.name + ':' + g.i / 3).join(' ')});
