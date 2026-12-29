import * as THREE from 'three';
// The RoboFight runner-up trophy, modelled after the team's photos: black stepped base, gold cup with a lid, two handles, ribbons.
export function makeCup() {
  const cup = new THREE.Group(), up = (m, x, y, z) => { m.position.set(x, y, z); cup.add(m); return m; };
  const mat = (o) => new THREE.MeshStandardMaterial({transparent: true, side: THREE.DoubleSide, ...o});
  const gold = mat({color: 0xffbe2e, metalness: 1, roughness: 0.2, envMapIntensity: 4}), dark = mat({color: 0x0d0d0f, metalness: 0.5, roughness: 0.22, envMapIntensity: 2.2});
  const v = pts => pts.map(([r, y]) => new THREE.Vector2(r, y));
  // smooth curve between the points of one side of the cup
  const turned = (pts, n = 90) => new THREE.Mesh(new THREE.LatheGeometry(new THREE.SplineCurve(v(pts)).getPoints(n), 72), gold);
  [[0.2, 0.022, 0.011], [0.176, 0.016, 0.03], [0.156, 0.086, 0.081], [0.17, 0.012, 0.13]].forEach(([w, h, y]) => up(new THREE.Mesh(new THREE.BoxGeometry(w, h, w), dark), 0, y, 0));
  up(turned([[0.074, 0], [0.076, 0.008], [0.066, 0.02], [0.062, 0.034], [0.048, 0.046], [0.026, 0.058], [0.02, 0.07], [0.032, 0.08], [0.033, 0.09], [0.019, 0.102], [0.02, 0.112]]), 0, 0.136, 0);
  up(turned([[0.02, 0], [0.034, 0.012], [0.056, 0.05], [0.076, 0.1], [0.09, 0.15], [0.096, 0.182]]), 0, 0.246, 0);
  for (const [r, y] of [[0.097, 0.43], [0.1, 0.44], [0.097, 0.45]]) { const t = up(new THREE.Mesh(new THREE.TorusGeometry(r, 0.0048, 12, 72), gold), 0, y, 0); t.rotation.x = Math.PI / 2; }
  up(turned([[0.096, 0], [0.1, 0.016], [0.106, 0.03], [0.098, 0.036], [0.082, 0.052], [0.05, 0.07], [0.022, 0.08], [0.013, 0.088], [0.017, 0.1], [0.022, 0.112], [0.012, 0.128], [0.016, 0.142], [0.013, 0.158], [0.001, 0.178]], 140), 0, 0.452, 0);
  for (const s of [-1, 1]) {
    const c = new THREE.CatmullRomCurve3([[0.072, 0.345], [0.112, 0.352], [0.142, 0.395], [0.15, 0.446], [0.132, 0.49], [0.106, 0.486], [0.112, 0.462], [0.124, 0.468]].map(([x, y]) => new THREE.Vector3(s * x, y, 0)));
    cup.add(new THREE.Mesh(new THREE.TubeGeometry(c, 60, 0.0058, 12), gold));
    [0xd3121c, 0xf3efe9, 0x3d74d8].forEach((col, i) => {                                                         // three ribbons on each handle
      const pts = [], n = 26, len = 0.2 + ((i * 7) % 3) * 0.03; for (let k = 0; k <= n; k++) { const t = k / n, x = s * (0.142 + i * 0.006 + Math.sin(t * 5 + i * 2) * 0.007 + t * 0.012), y = 0.452 - t * len, z = (i - 1) * 0.012 + Math.sin(t * 7 + i) * 0.007; pts.push(x - 0.0045, y, z, x + 0.0045, y - 0.002, z + 0.002); }
      const g = new THREE.BufferGeometry(), ix = []; for (let k = 0; k < n; k++) ix.push(k * 2, k * 2 + 1, k * 2 + 2, k * 2 + 1, k * 2 + 3, k * 2 + 2); g.setAttribute('position', new THREE.Float32BufferAttribute(pts, 3)); g.setIndex(ix); g.computeVertexNormals();
      cup.add(new THREE.Mesh(g, mat({color: col, metalness: 0, roughness: 0.55, envMapIntensity: 2})));
    });
  }
  const c = document.createElement('canvas'); c.width = 512; c.height = 300; const x = c.getContext('2d'), gr = x.createLinearGradient(0, 0, 512, 300); gr.addColorStop(0, '#f3c14c'); gr.addColorStop(0.5, '#ffe39a'); gr.addColorStop(1, '#d99a24'); x.fillStyle = gr; x.fillRect(0, 0, 512, 300);
  x.fillStyle = '#17100a'; x.textAlign = 'center'; x.font = '800 64px Archivo, Arial, sans-serif'; x.fillText('ROBOFIGHT', 256, 96); x.font = '700 46px Archivo, Arial, sans-serif'; x.fillText('2nd place', 256, 172); x.font = '600 34px Archivo, Arial, sans-serif'; x.fillText('Jordan 2026', 256, 236);
  const tex = new THREE.CanvasTexture(c); tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 8;
  up(new THREE.Mesh(new THREE.PlaneGeometry(0.116, 0.068), mat({map: tex, metalness: 0.35, roughness: 0.4, envMapIntensity: 1.6})), 0, 0.081, 0.0787);
  cup.position.set(-0.43, -0.156, -0.06);
  return cup;
}
