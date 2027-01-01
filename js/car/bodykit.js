// 見た目のパーツ（v0.62）：前の板・羽（エアロ）と、オーバーフェンダー。車ごとに形を持たず、車体の面に横・前・上から線を当てて、その形に沿わせて作る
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
// 羽の板：横 w、前後 c、厚み t。後ろが rise だけ上がる
const blade = (w, c, t, rise) => loft([-1, 1].map((s) => [[s * w / 2, 0, -c / 2], [s * w / 2, t, -c * 0.3], [s * w / 2, rise + t * 0.4, c / 2], [s * w / 2, rise, c / 2]]));

export function buildKit(g, spec, p, mats) {
  const out = new THREE.Group(), meshes = [], ray = new THREE.Raycaster(), W = spec.width, L = spec.length, wb = spec.wheelbase / 2, front = -(wb + (spec.frontOverhang ?? 0.86)), rear = front + L;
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
      for (const s of [-1, 1]) add(loft(A.map((a, i) => { const q = (r, x) => [s * x, Math.min(R + Math.sin(a) * r, Math.max(cap[i], R + Math.sin(a) * (R + 0.02))), z0 - Math.cos(a) * r]; return [q(R + gapOut, xs[i] - 0.015), q(R + gapOut - 0.022, Math.max(lip - 0.012, xs[i] + 0.012)), q(R + gapIn, lip), q(R + gapIn, xs[i] - 0.07)]; })), mats.paint);
    }
  }
  if (p.aero === 'sport' || p.aero === 'gt') {
    const big = p.aero === 'gt';
    // 前の板：バンパーのいちばん下の形に沿わせて、少し前へ出す
    const N = 14, w = W * 0.93, yL = 0.115, pts = [];
    for (let i = 0; i <= N; i++) { const x = (i / N - 0.5) * w; let z = 1e9; for (const y of [0.2, 0.25, 0.3, 0.36]) { const h = hit([x, y, front - 1], [0, 0, 1]); if (h && h.z < front + 0.9) z = Math.min(z, h.z); } pts.push([x, z < 1e8 ? z : null]); }
    // 角を回り込んで奥へ行った所は使わない（板が車輪の方へ流れて見えるため）
    const zf = Math.min(...pts.map((q) => q[1] ?? 1e9)); while (pts.length > 4 && (pts[0][1] ?? 1e9) > zf + 0.42) pts.shift(); while (pts.length > 4 && (pts.at(-1)[1] ?? 1e9) > zf + 0.42) pts.pop();
    const ok = pts.filter((q) => q[1] !== null), fz = (i) => pts[i][1] ?? (ok.length ? ok.reduce((a, b) => (Math.abs(b[0] - pts[i][0]) < Math.abs(a[0] - pts[i][0]) ? b : a))[1] : front + 0.05);
    const out1 = big ? 0.075 : 0.03, bottom = (x) => { const h = hit([x, -0.5, front + 0.3], [0, 1, 0]); return h ? Math.max(0.09, Math.min(0.3, h.y - 0.02)) : yL + 0.03; }, yb = bottom(0.2);
    add(loft(pts.map(([x], i) => { const z = fz(i); return [[x * 1.01, yb - 0.012, z - out1], [x * 1.01, yb + 0.014, z - out1], [x, yb + (big ? 0.03 : 0.05), z + 0.05], [x, yb - 0.012, z + 0.28]]; })), mats.dark);
    // 羽：荷室のふたの後ろ端（セダン・クーペ）か、屋根の後ろ端（箱形の車）。中央の線の高さを後ろから調べて決める
    const top = (z, x = 0.22) => hit([x, 4, z], [0, -1, 0])?.y ?? 0, H = Array.from({ length: 60 }, (_, i) => rear - 0.04 - i * 0.025).map((z) => [z, top(z)]), roof = Math.max(...Array.from({ length: 20 }, (_, i) => top(front + L * (0.4 + i * 0.025))));
    const edge = H.find((q) => q[1] > roof * 0.9), hatch = edge && rear - edge[0] < 0.75; // 後ろ端から 75cm 以内に屋根がある = 箱形
    const zr = hatch ? edge[0] : (H.find((q) => q[1] > roof * 0.6) || H[4])[0], yr = Math.max(top(zr), top(zr - 0.06)), wing = new THREE.Group();
    const part = (geom, mat, x, y, z) => { const m = new THREE.Mesh(geom, mat); m.position.set(x, y, z); m.castShadow = true; wing.add(m); return m; };
    if (hatch && !big) { part(blade(W * 0.66, 0.24, 0.03, 0.025), mats.paint, 0, yr - 0.005, zr + 0.06); }
    else {
      const span = big ? W * 0.9 : W * 0.72, c = big ? 0.27 : 0.17, h = big ? (hatch ? 0.17 : 0.27) : 0.085, zc = zr - (hatch ? 0.02 : 0.1), px = big ? W * 0.27 : W * 0.29;
      part(blade(span, c, big ? 0.03 : 0.024, big ? 0.05 : 0.02), big ? mats.dark : mats.paint, 0, yr + h, zc);
      for (const s of [-1, 1]) {
        const yb2 = Math.min(top(zc, px), yr) - 0.02; part(new THREE.BoxGeometry(0.018, yr + h - yb2 + 0.012, big ? 0.12 : 0.09), mats.dark, s * px, (yr + h + 0.012 + yb2) / 2, zc);
        if (big) part(new THREE.BoxGeometry(0.014, 0.14, c + 0.06), mats.dark, s * span / 2, yr + h + 0.015, zc + 0.01);
      }
    }
    out.add(wing);
  }
  for (const [m, v] of sides) m.side = v;
  g.position.copy(pos); if (save) { save.add(g); g.updateMatrixWorld(true); }
  return out;
}
