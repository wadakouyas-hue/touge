// 志賀草津道路 渋峠（国道292号、tools/course/shibu/town.py）：国道最高地点の碑・スカイレーター・雪の時の矢印の柱・駐車の区切り線
// 見た目だけで、当たり判定はなし。寸法と色は [推]（標高 2172m は公表値）
import * as THREE from 'three';
import { Bag, tint } from './usui.js';

export function buildShibu(c, g) {
  const D = c.data; if (!D.apron) return;
  const DS = { side: THREE.DoubleSide }, bag = new Bag(), S0 = c.s[c.startIdx], Y = (x, z) => Math.max(c.terrainRaw(x, z), c.heightAt(x, z, null).h);
  // 箱：中心・向き yaw・幅 w（右）・高さ h・奥行き d
  const box = (B, x, y, z, yaw, w, h, d, col) => {
    const cs = Math.cos(yaw), sn = Math.sin(yaw), V = (a, b, e) => [x + cs * a * w / 2 + sn * e * d / 2, y + b * h / 2, z - sn * a * w / 2 + cs * e * d / 2], k = tint(col, 1);
    for (const [a, b, e, f] of [[[-1, 1, 1], [1, 1, 1], [1, 1, -1], [-1, 1, -1]], [[-1, -1, 1], [1, -1, 1], [1, 1, 1], [-1, 1, 1]], [[1, -1, -1], [-1, -1, -1], [-1, 1, -1], [1, 1, -1]], [[1, -1, 1], [1, -1, -1], [1, 1, -1], [1, 1, 1]], [[-1, -1, -1], [-1, -1, 1], [-1, 1, 1], [-1, 1, -1]]]) B.quad(V(...a), V(...b), V(...e), V(...f), k);
  };
  // 駐車の区切り線
  const paint = new Bag(), white = [1, 1, 1];
  for (const [, w, x0, z0, x1, z1] of D.lines || []) {
    const L = Math.hypot(x1 - x0, z1 - z0) || 1, nx = -(z1 - z0) / L * w / 2, nz = (x1 - x0) / L * w / 2, p = (x, z) => [x, Y(x, z) + 0.035, z];
    paint.quad(p(x0 + nx, z0 + nz), p(x1 + nx, z1 + nz), p(x1 - nx, z1 - nz), p(x0 - nx, z0 - nz), white);
  }
  if (paint.p.length) { const m = paint.mesh(new THREE.MeshLambertMaterial({ color: 0xe9e9e4, vertexColors: true, ...DS })); m.castShadow = false; g.add(m); }
  // 国道最高地点の碑：石の台の上に、横長の石の碑。文字は道の側
  for (const [x, z, yaw] of D.summit || []) {
    const y = Y(x, z), f = [Math.sin(yaw), Math.cos(yaw)];
    box(bag, x, y + 0.05, z, yaw, 4.4, 0.9, 1.9, 0x8d8880); box(bag, x, y + 1.35, z, yaw, 3.3, 1.8, 0.45, 0xa39d94); box(bag, x, y + 2.3, z, yaw, 2.6, 0.24, 0.42, 0x968f86);
    const cv = document.createElement('canvas'); cv.width = 512; cv.height = 256; const k = cv.getContext('2d');
    k.fillStyle = '#4a4844'; k.fillRect(0, 0, 512, 256); k.fillStyle = '#f2efe6'; k.textAlign = 'center'; k.textBaseline = 'middle'; k.font = 'bold 62px "Hiragino Mincho ProN", serif'; k.fillText('日本国道最高地点', 256, 88); k.font = 'bold 66px "Hiragino Mincho ProN", serif'; k.fillText('標高 2172m', 256, 178);
    const tx = new THREE.CanvasTexture(cv); tx.colorSpace = THREE.SRGBColorSpace; tx.anisotropy = 4;
    const m = new THREE.Mesh(new THREE.PlaneGeometry(2.7, 1.35), new THREE.MeshLambertMaterial({ map: tx })); m.position.set(x + f[0] * 0.24, y + 1.38, z + f[1] * 0.24); m.rotation.y = yaw; g.add(m);
  }
  // スカイレーター：斜面をまっすぐ上る、青い屋根のついた細長い通路
  for (const [x0, z0, x1, z1] of D.skylator || []) {
    const L = Math.hypot(x1 - x0, z1 - z0), n = Math.round(L / 8), nx = -(z1 - z0) / L, nz = (x1 - x0) / L, R = [];
    for (let k = 0; k <= n; k++) { const x = x0 + (x1 - x0) * k / n, z = z0 + (z1 - z0) * k / n; R.push([x, Y(x, z), z]); }
    const blue = tint(0x3f7fb0, 1), glass = tint(0xa9bcc4, 1), base = tint(0x8d8a84, 1), sec = [[-1.3, -0.8], [-1.3, 0.9], [-1.3, 2.3], [0, 3.0], [1.3, 2.3], [1.3, 0.9], [1.3, -0.8]], col = [base, glass, blue, blue, glass, base];
    const at = (k, [o, y]) => [R[k][0] + nx * o, R[k][1] + y, R[k][2] + nz * o];
    for (let k = 0; k < n; k++) for (let j = 0; j < 6; j++) bag.quad(at(k, sec[j]), at(k, sec[j + 1]), at(k + 1, sec[j + 1]), at(k + 1, sec[j]), col[j]);
    const yaw = Math.atan2(x1 - x0, z1 - z0); box(bag, x0, R[0][1] + 1.7, z0, yaw, 7, 4.2, 6, 0xd9d5ca); box(bag, x0, R[0][1] + 3.95, z0, yaw, 7.8, 0.4, 6.8, 0x3f6f94);
    box(bag, x1, R[n][1] + 1.6, z1, yaw, 6, 4, 6, 0xd9d5ca); box(bag, x1, R[n][1] + 3.8, z1, yaw, 6.8, 0.4, 6.8, 0x3f6f94);
  }
  // 切妻屋根（建物の四角に合わせてのせる。渋峠のホテルは県の境で色が変わる）
  for (const [x, z, yaw, L, B, h, rise, col] of D.gable || []) {
    const cs = Math.cos(yaw), sn = Math.sin(yaw), V = (a, b, y) => [x + cs * a + sn * b, y, z - sn * a + cs * b], top = Math.max(...[[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([a, b]) => { const p = V(a * L / 2, b * B / 2, 0); return c.terrainRaw(p[0], p[2]); })) + h, a = L / 2, b = B / 2 + 0.7, k = tint(col, 1), w = tint(0xe6e0d2, 1);
    bag.quad(V(-a, -b, top - 0.2), V(-a, 0, top + rise), V(a, 0, top + rise), V(a, -b, top - 0.2), k); bag.quad(V(a, b, top - 0.2), V(a, 0, top + rise), V(-a, 0, top + rise), V(-a, b, top - 0.2), k);
    for (const e of [-a, a]) bag.tri(V(e, -b, top - 0.2), V(e, 0, top + rise), V(e, b, top - 0.2), w);
  }
  // 雪の時に道の端を示す柱：赤白の細い柱の上から、道の端を指す矢印
  const pole = new Bag();
  for (const [a, b, step] of D.snowPole || []) for (let s = a; s <= b; s += step) for (const sd of [-1, 1]) {
    const i = c.idxAtS(S0 + s); if (c.kind[i] !== 0 || c.shed[i] || c.apron[sd > 0 ? 1 : 0][i] > 0) continue;
    const ya = c.yawAt(i), o = sd * (c.hw[i] + 1.05), x = c.px[i] + Math.cos(ya) * o, z = c.pz[i] - Math.sin(ya) * o, y = c.py[i];
    for (let k = 0; k < 6; k++) box(pole, x, y + 0.25 + k * 0.5, z, ya, 0.08, 0.5, 0.08, k % 2 ? 0xc8322a : 0xf0efea);
    const X = (u) => [Math.cos(ya) * u, -Math.sin(ya) * u], T = (u, v, e) => { const [p, q] = X(u); return [x + p + Math.sin(ya) * e, y + v, z + q + Math.cos(ya) * e]; };
    for (const e of [0.06, -0.06]) { pole.quad(T(-0.09, 2.6, e), T(0.09, 2.6, e), T(0.09, 3.2, e), T(-0.09, 3.2, e), tint(0xc8322a, 1)); pole.tri(T(-0.24, 2.6, e), T(0, 2.25, e), T(0.24, 2.6, e), tint(0xc8322a, 1)); }
  }
  if (pole.p.length) g.add(pole.mesh(new THREE.MeshLambertMaterial({ vertexColors: true, ...DS })));
  if (bag.p.length) g.add(bag.mesh(new THREE.MeshLambertMaterial({ vertexColors: true, ...DS })));
}
