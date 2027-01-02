// オーバーフェンダー（v0.62。エアロは v0.190 から aero.js）。車ごとに形を持たず、車体の面に横・前・上から線を当てて、その形に沿わせて作る
//   g = models/<id>.glb の中身（原点 = ホイールベース中央の地面、前 = -Z）。戻り値も同じ座標
import * as THREE from 'three';
import { WIDE_LIP } from './widefit.js';

const geo = (T) => { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(T.flat(2), 3)); g.computeVertexNormals(); return g; };
const quad = (T, a, b, c, d) => T.push([a, b, c], [a, c, d]);
// 断面（点の並び）を順につないだ面。両端はふたをする
function loft(rows) {
  const T = [], n = rows[0].length;
  for (let i = 0; i < rows.length - 1; i++) for (let k = 0; k < n; k++) quad(T, rows[i][k], rows[i][(k + 1) % n], rows[i + 1][(k + 1) % n], rows[i + 1][k]);
  for (const r of [rows[0], rows.at(-1)]) for (let k = 1; k < n - 1; k++) T.push([r[0], r[k], r[k + 1]]);
  return geo(T);
}
export function buildKit(g, spec, p, mats) {
  const out = new THREE.Group(), meshes = [], ray = new THREE.Raycaster(), W = spec.width, wb = spec.wheelbase / 2;
  g.traverse((o) => { if (o.isMesh) { o.updateMatrix(); meshes.push(o); } });
  // glb だけを原点に置いた状態で当てる（車の動きには関係しない）
  const save = g.parent, pos = g.position.clone(); if (save) save.remove(g); g.position.set(0, 0, 0); g.updateMatrixWorld(true);
  const sides = meshes.map((o) => [o.material, o.material.side]); for (const [m] of sides) m.side = THREE.DoubleSide;
  const hit = (o, d) => { ray.set(new THREE.Vector3(...o), new THREE.Vector3(...d)); return ray.intersectObjects(meshes, false)[0]?.point; };
  const add = (geom, mat, x = 0, y = 0, z = 0) => { const m = new THREE.Mesh(geom, mat); m.position.set(x, y, z); m.castShadow = true; out.add(m); return m; };

  if (p.wide === 'wide') {
    const gapIn = 0.045, gapOut = 0.115, over = 0.05; // タイヤとのすき間、板の外側の半径、車体から張り出す量
    for (const z0 of [-wb, wb]) {
      const R = (z0 > 0 && spec.tireRadiusR) || spec.tireRadius;
      const A = Array.from({ length: 17 }, (_, i) => (-8 + i * 196 / 16) * Math.PI / 180);
      let xs = A.map((a) => { const h = hit([W, R + Math.sin(a) * (R + gapOut), z0 - Math.cos(a) * (R + gapOut)], [-1, 0, 0]); return h && h.x > W / 2 - 0.16 ? h.x : null; });
      const known = xs.filter((v) => v !== null), base = known.length ? known.sort((a, b) => a - b)[known.length >> 1] : W / 2 - 0.03;
      xs = xs.map((v) => v ?? base); xs = xs.map((v, i) => (xs[Math.max(0, i - 1)] + v + xs[Math.min(xs.length - 1, i + 1)]) / 3);
      // 車体の上の面より上へは出さない（鼻先の低い車）
      const cap = A.map((a) => (hit([W / 2 - 0.13, 3, z0 - Math.cos(a) * (R + 0.08)], [0, -1, 0])?.y ?? 9) + 0.012);
      // 縁の位置は、走りの計算（driveparts.js）と同じ表を使う。表は tools/make_widefit.mjs がここの raw から作る
      const raw = Math.max(...xs, W / 2 - 0.05) + over, lip = (WIDE_LIP[spec.id]?.[z0 < 0 ? 0 : 1] ?? raw * 1000) / 1000;
      (out.userData.lipRaw ||= []).push(raw);
      // 純正のフェンダーの縁：車輪の真上で、開いた口のすぐ上の面（横の位置）と、口の高さ（地面から）。ホイールの「ツライチ」が使う
      let rim = null; for (let y = R * 1.3; y < 2 * R + 0.25 && !rim; y += 0.005) { const h = hit([W, y, z0], [-1, 0, 0]); if (h && h.x > W / 2 - 0.13) rim = [h.x, y]; }
      if (rim) for (let y = rim[1]; y < rim[1] + 0.05; y += 0.01) for (const d of [-0.05, 0, 0.05]) rim[0] = Math.max(rim[0], Math.min(W / 2 + 0.03, hit([W, y, z0 + d], [-1, 0, 0])?.x ?? 0));
      (out.userData.face ||= []).push(rim);
      // 張り出しは車輪の上でいちばん大きく、前後の足もとへ細くする。同じ幅のままだと、前から見た時に足もとの板がタイヤより外に見え、ツライチでも引っ込んで見えた（v0.192.1）
      const wideAt = A.map((a, i) => { const t = Math.min(1, Math.max(0, Math.sin(a) / 0.8)), b = xs[i] + 0.01; return Math.min(lip, b + (lip - b) * (0.25 + 0.75 * t * t * (3 - 2 * t))); });
      for (const s of [-1, 1]) add(loft(A.map((a, i) => { const lip = wideAt[i], q = (r, x) => [s * x, Math.min(R + Math.sin(a) * r, Math.max(cap[i], R + Math.sin(a) * (R + 0.02))), z0 - Math.cos(a) * r]; return [q(R + gapOut, xs[i] - 0.015), q(R + gapOut - 0.022, Math.max(lip - 0.012, xs[i] + 0.012)), q(R + gapIn, lip), q(R + gapIn, xs[i] - 0.07)]; })), mats.paint);
    }
  }
  for (const [m, v] of sides) m.side = v;
  g.position.copy(pos); if (save) { save.add(g); g.updateMatrixWorld(true); }
  return out;
}
