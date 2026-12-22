// 名所の景色（戸隠）：池・鳥居・石段・石燈籠・桟橋・ボート。位置は data の water / torii / steps / lantern / pier / boats
// （tools/course/togakushi_town.py が作る）。見た目だけで当たり判定はなし。形と大きさは [推]（中社の大鳥居の高さ 11m は公表値）
import * as THREE from 'three';

export function buildScenery(c) {
  const D = c.data, g = new THREE.Group();
  const lam = (color, o = {}) => new THREE.MeshLambertMaterial({ color, flatShading: true, ...o });
  const mesh = (geo, mat, x = 0, y = 0, z = 0) => { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); m.castShadow = m.receiveShadow = true; return m; };

  // 池：平らな水面。空の色を映したような青緑
  if (D.water) {
    const mat = new THREE.MeshLambertMaterial({ color: 0x86b4c2, side: THREE.DoubleSide });
    for (const w of D.water) {
      const P = []; for (let i = 1; i + 1 < w.length; i += 2) P.push(new THREE.Vector2(w[i], w[i + 1]));
      const m = new THREE.Mesh(new THREE.ShapeGeometry(new THREE.Shape(P)).rotateX(Math.PI / 2), mat);
      m.geometry.computeVertexNormals();
      const N = m.geometry.attributes.normal; for (let i = 0; i < N.count; i++) N.setXYZ(i, 0, -1, 0); // 上から見えるのは面の裏側で、向きは描く時に反転される
      m.position.y = w[0]; m.receiveShadow = true; g.add(m);
    }
  }

  // 鳥居（明神鳥居の形）：柱2本、貫、額束、島木と笠木（端が少し反る）
  for (const [x, z, yaw, h, kind] of D.torii || []) {
    const t = new THREE.Group(), mat = lam(kind ? 0xa9a79f : h > 10 ? 0xb58f62 : 0x84694c), cap = lam(kind ? 0x9d9b94 : 0x4a3a2e);
    const W = h * 0.42, r = h * 0.042; // 柱の中心までの半分の幅、柱の太さ
    for (const s of [-1, 1]) {
      const p = mesh(new THREE.CylinderGeometry(r * 0.88, r, h * 0.9, 12), mat, s * W, h * 0.45, 0); p.rotation.z = s * 0.03; t.add(p);
      t.add(mesh(new THREE.CylinderGeometry(r * 1.35, r * 1.45, h * 0.05, 12), lam(0x8d8b85), s * (W + h * 0.013), h * 0.025, 0));
    }
    t.add(mesh(new THREE.BoxGeometry(W * 2.5, h * 0.055, r * 0.9), mat, 0, h * 0.72, 0));
    t.add(mesh(new THREE.BoxGeometry(r * 1.2, h * 0.14, r * 0.8), mat, 0, h * 0.81, 0));
    t.add(mesh(new THREE.BoxGeometry(W * 2.75, h * 0.055, r * 1.7), mat, 0, h * 0.905, 0));
    for (const s of [-1, 1]) { // 笠木：左右に分けて、外へ少し上がる
      const k = mesh(new THREE.BoxGeometry(W * 1.56, h * 0.05, r * 2.5), cap, s * W * 0.76, h * 0.965, 0); k.rotation.z = s * 0.045; t.add(k);
    }
    t.position.set(x, c.terrainRaw(x, z) - 0.15, z); t.rotation.y = yaw; g.add(t);
  }

  // 石段：地面に沿って段を並べる
  for (const [x0, z0, x1, z1, w] of D.steps || []) {
    const L = Math.hypot(x1 - x0, z1 - z0), n = Math.ceil(L / 0.7), m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), one = new THREE.Vector3(1, 1, 1);
    q.setFromAxisAngle(new THREE.Vector3(0, 1, 0), Math.atan2(-(x1 - x0), -(z1 - z0)));
    const im = new THREE.InstancedMesh(new THREE.BoxGeometry(w, 0.9, 0.72), lam(0x9b988f), n);
    for (let i = 0; i < n; i++) {
      const t = (i + 0.5) / n, x = x0 + (x1 - x0) * t, z = z0 + (z1 - z0) * t;
      const y = Math.round((c.terrainRaw(x, z) + 0.2) / 0.16) * 0.16;
      im.setMatrixAt(i, m4.compose(new THREE.Vector3(x, y - 0.45, z), q, one));
    }
    im.castShadow = im.receiveShadow = true; g.add(im);
  }

  // 石燈籠
  const st = lam(0x8f8d86);
  for (const [x, z] of D.lantern || []) {
    const t = new THREE.Group();
    t.add(mesh(new THREE.CylinderGeometry(0.42, 0.5, 0.3, 6), st, 0, 0.15, 0), mesh(new THREE.CylinderGeometry(0.17, 0.2, 1.2, 8), st, 0, 0.9, 0),
      mesh(new THREE.CylinderGeometry(0.4, 0.25, 0.2, 6), st, 0, 1.6, 0), mesh(new THREE.BoxGeometry(0.42, 0.42, 0.42), lam(0xc9c2a4), 0, 1.9, 0),
      mesh(new THREE.ConeGeometry(0.62, 0.42, 6), st, 0, 2.3, 0));
    t.position.set(x, c.terrainRaw(x, z) - 0.05, z); g.add(t);
  }

  // 桟橋と、つないであるボート（スワンとパンダ。大座法師池のキャンプ場の貸しボート）
  for (const [x, z, dx, dz, len, y] of D.pier || []) {
    const t = new THREE.Group(), wood = lam(0x8a7355);
    t.add(mesh(new THREE.BoxGeometry(1.8, 0.14, len + 6), wood, 0, 0.55, -(len - 6) / 2));
    for (let k = 0; k <= len; k += 4) for (const s of [-0.8, 0.8]) t.add(mesh(new THREE.CylinderGeometry(0.09, 0.09, 2.6, 6), wood, s, -0.4, -k));
    t.position.set(x, y, z); t.rotation.y = Math.atan2(-dx, -dz); g.add(t);
  }
  const white = lam(0xf2f1ec), black = lam(0x26272a), beak = lam(0xe08a2c), seat = lam(0x5c89a8);
  for (const [x, z, yaw, panda, y] of D.boats || []) {
    const b = new THREE.Group();
    b.add(mesh(new THREE.SphereGeometry(1, 10, 6).scale(0.85, 0.55, 1.5), white, 0, 0.25, 0), mesh(new THREE.BoxGeometry(1.0, 0.3, 1.0), seat, 0, 0.75, 0.2));
    b.add(mesh(new THREE.BoxGeometry(1.5, 0.08, 1.6), white, 0, 1.75, 0.25));
    for (const s of [-0.65, 0.65]) b.add(mesh(new THREE.CylinderGeometry(0.03, 0.03, 1.1, 5), white, s, 1.2, 0.8));
    if (panda) {
      b.add(mesh(new THREE.SphereGeometry(0.48, 10, 8), white, 0, 1.25, -1.1));
      for (const s of [-1, 1]) b.add(mesh(new THREE.SphereGeometry(0.16, 8, 6), black, s * 0.36, 1.66, -1.05), mesh(new THREE.SphereGeometry(0.1, 8, 6), black, s * 0.18, 1.3, -1.54));
    } else {
      const neck = mesh(new THREE.CylinderGeometry(0.13, 0.2, 1.5, 8), white, 0, 1.2, -1.25); neck.rotation.x = 0.15; b.add(neck);
      b.add(mesh(new THREE.SphereGeometry(0.24, 8, 6), white, 0, 1.95, -1.42), mesh(new THREE.ConeGeometry(0.09, 0.35, 6).rotateX(-Math.PI / 2), beak, 0, 1.92, -1.76));
    }
    b.position.set(x, y, z); b.rotation.y = yaw; g.add(b);
  }
  return g;
}
