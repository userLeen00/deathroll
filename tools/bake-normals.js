// One-off: computes the creased normals for every mesh once, packed as Int8 xyz, in mesh traversal order.
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';
import {toCreasedNormals} from 'three/addons/utils/BufferGeometryUtils.js';
new GLTFLoader().load('assets/models/deathroll.glb', g => {
  g.scene.updateMatrixWorld(true); const meshes = []; g.scene.traverse(o => o.isMesh && meshes.push(o));
  let total = 0; for (const o of meshes) total += o.geometry.attributes.position.count;
  const out = new Int8Array(total * 3); let off = 0;
  for (const o of meshes) {
    let geo = o.geometry.clone(); geo.applyMatrix4(o.matrixWorld); geo.deleteAttribute('normal'); geo = toCreasedNormals(geo, 0.7);
    const n = geo.attributes.normal.array;
    for (let i = 0; i < n.length; i++) out[off + i] = Math.max(-127, Math.min(127, Math.round(n[i] * 127)));
    off += n.length;
  }
  let s = ''; const u = new Uint8Array(out.buffer); for (let i = 0; i < u.length; i += 0x8000) s += String.fromCharCode.apply(null, u.subarray(i, i + 0x8000));
  window.__bake = btoa(s); window.__count = total;
});
