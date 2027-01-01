// 見た目のドレスアップ（v0.186、yas 2027-01-01「分かりやすく見た目変わるドレスアップパーツを増やしたい」）
//   車高を上げる・屋根の上の物・後ろのはしご・背面タイヤ・前のガード・補助灯・シュノーケル・泥よけ・尾灯の色・塗り分け・ステッカー
//   車ごとの数字は持たない。3Dモデルの面に上・横・前・後ろから線を当て、その形に沿わせて作る。走りが変わるのは車高（lift）だけ。寸法・色はすべて [推]、文字と印は架空
//   座標は glb と同じ（原点 = ホイールベース中央の地面、前 = -Z、右 = +X）
import * as THREE from 'three';
import { GLYPH } from './wheel.js';
import { dressOf } from './dressparts.js';
import { rearArt } from './rearart.js';
import { buildAero } from './aero.js';

// 車体の面。軸に沿った線だけを当てるので、面を 8cm のマスに分けておくと速い（iPhone でも待たせない）
export class Surf {
  constructor(g) {
    const P = [], M = [], v = new THREE.Vector3(), m = new THREE.Matrix4(); g.updateMatrixWorld(true); const inv = g.matrixWorld.clone().invert();
    g.traverse((o) => { if (!o.isMesh || !o.userData.mat) return; m.multiplyMatrices(inv, o.matrixWorld); const p = o.geometry.attributes.position, ix = o.geometry.index, n = ix ? ix.count : p.count;
      for (let i = 0; i < n; i++) { v.fromBufferAttribute(p, ix ? ix.getX(i) : i).applyMatrix4(m); P.push(v.x, v.y, v.z); if (i % 3 === 2) M.push(o.userData.mat); } });
    this.P = new Float32Array(P); this.M = M; this.grid = [];
  }
  // 軸 a に沿って当てた時、いちばん外側（s = +1 大きい方、-1 小さい方）の面 [位置, 材質]。無ければ null
  hit(a, s, u, v) {
    const P = this.P, [b, c] = [[1, 2], [0, 2], [0, 1]][a], Z = 0.08, key = (x, y) => Math.floor(x / Z) * 4096 + Math.floor(y / Z);
    if (!this.grid[a]) { const G = this.grid[a] = new Map(); for (let t = 0; t < P.length; t += 9) { const U = [P[t + b], P[t + 3 + b], P[t + 6 + b]], V = [P[t + c], P[t + 3 + c], P[t + 6 + c]], f = (L, k) => Math.floor(Math[k](...L) / Z); for (let i = f(U, 'min'); i <= f(U, 'max'); i++) for (let j = f(V, 'min'); j <= f(V, 'max'); j++) { const k = i * 4096 + j; if (G.has(k)) G.get(k).push(t); else G.set(k, [t]); } } }
    let best = null, mat = null;
    for (const t of this.grid[a].get(key(u, v)) || []) {
      const x0 = P[t + b], y0 = P[t + c], x1 = P[t + 3 + b] - x0, y1 = P[t + 3 + c] - y0, x2 = P[t + 6 + b] - x0, y2 = P[t + 6 + c] - y0, d = x1 * y2 - x2 * y1; if (Math.abs(d) < 1e-9) continue;
      const px = u - x0, py = v - y0, q = (px * y2 - x2 * py) / d, r = (x1 * py - px * y1) / d; if (q < -1e-4 || r < -1e-4 || q + r > 1.0001) continue;
      const w = P[t + a] + q * (P[t + 3 + a] - P[t + a]) + r * (P[t + 6 + a] - P[t + a]); if (best === null || (w - best) * s > 0) { best = w; mat = this.M[t / 9]; }
    }
    return best === null ? null : [best, mat];
  }
  top(x, z) { return this.hit(1, 1, x, z); } side(s, y, z) { return this.hit(0, s, y, z); } front(x, y) { return this.hit(2, -1, x, y); } back(x, y) { return this.hit(2, 1, x, y); }
}

const V = (a) => new THREE.Vector3(...a);
// 部品をためる箱。材質ごとに1つの形にまとめる（描く回数を増やさない）
class Bag {
  constructor() { this.T = {}; }
  tri(mat, a, b, c, out) { if (out) { const u = b.map((v, i) => v - a[i]), w = c.map((v, i) => v - a[i]); if ((u[1] * w[2] - u[2] * w[1]) * out[0] + (u[2] * w[0] - u[0] * w[2]) * out[1] + (u[0] * w[1] - u[1] * w[0]) * out[2] < 0) [b, c] = [c, b]; } (this.T[mat] ||= []).push(...a, ...b, ...c); }
  quad(mat, a, b, c, d, out) { this.tri(mat, a, b, c, out); this.tri(mat, a, c, d, out); }
  add(mat, geo, m) { const g = geo.index ? geo.toNonIndexed() : geo, p = g.attributes.position, v = new THREE.Vector3(), flip = m && m.determinant() < 0; for (let i = 0; i < p.count; i += 3) for (const k of flip ? [0, 2, 1] : [0, 1, 2]) { v.fromBufferAttribute(p, i + k); if (m) v.applyMatrix4(m); (this.T[mat] ||= []).push(v.x, v.y, v.z); } }
  box(mat, x, y, z, w, h, d, rx = 0, rz = 0) { this.add(mat, new THREE.BoxGeometry(w, h, d), new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(rx, 0, rz)).setPosition(x, y, z)); }
  // 折れ線に沿った棒。角では、となりの棒と端を合わせる
  tube(mat, pts, r, n = 8, sq = 1) {
    const Q = pts.map(V), K = Q.length, D = Q.map((q, i) => (i ? q.clone().sub(Q[i - 1]).normalize() : new THREE.Vector3()).add(i < K - 1 ? Q[i + 1].clone().sub(q).normalize() : new THREE.Vector3()).normalize()); let N = Math.abs(D[0].y) > 0.9 ? new THREE.Vector3(0, 0, 1) : new THREE.Vector3(0, 1, 0); const R = [];
    for (let i = 0; i < K; i++) { N = N.clone().sub(D[i].clone().multiplyScalar(N.dot(D[i]))).normalize(); const B = D[i].clone().cross(N); R.push(Array.from({ length: n }, (_, k) => { const a = k / n * 2 * Math.PI + Math.PI / n; return Q[i].clone().addScaledVector(N, r * Math.cos(a)).addScaledVector(B, r * sq * Math.sin(a)).toArray(); })); }
    for (let i = 0; i < K - 1; i++) for (let k = 0; k < n; k++) { const a = R[i][k], b = R[i][(k + 1) % n], c = R[i + 1][(k + 1) % n], d = R[i + 1][k], m = Q[i].clone().add(Q[i + 1]).multiplyScalar(0.5); this.quad(mat, a, b, c, d, [0, 1, 2].map((j) => (a[j] + b[j] + c[j] + d[j]) / 4 - m.getComponent(j))); }
    for (const [S, s] of [[R[0], D[0].clone().negate()], [R[K - 1], D[K - 1]]]) for (let k = 1; k < n - 1; k++) this.tri(mat, S[0], S[k], S[k + 1], s.toArray());
  }
  // 前を向いた丸い灯（z = 灯の面）
  lamp(x, y, z, r) { const M = (d) => new THREE.Matrix4().makeRotationX(Math.PI / 2).setPosition(x, y, z + d); this.add('dark', new THREE.CylinderGeometry(r * 1.1, r * 0.72, 0.085, 18).rotateX(Math.PI), M(0.046)); this.add('chrome', new THREE.TorusGeometry(r * 1.02, r * 0.09, 6, 20), new THREE.Matrix4().setPosition(x, y, z)); this.add('lamp', new THREE.CircleGeometry(r * 0.98, 18), new THREE.Matrix4().makeRotationY(Math.PI).setPosition(x, y, z - 0.004)); }
}
// 文字の線を [[x0,y0,x1,y1], …] で返す（高さ 1、幅は字の数）
const strokes = (word) => [...word].flatMap((ch, i) => GLYPH[ch].map(([a, b, c, d]) => [a + i * 0.98, b, c + i * 0.98, d]));

// g = glb、p = dressNow の結果、mats = { paint, dark, lamp }、wheel() = 今の後輪の部品（背面タイヤ用）。戻り値の userData.glow = 灯として光る物（別に描く）
export function buildDress(g, spec, p, mats, wheel) {
  const out = new THREE.Group(); if (!['lip', 'skirt', 'under', 'wing', 'roof', 'nose', 'back', 'snorkel', 'flap', 'deco', 'rear', 'pin', 'hook'].some((k) => p[k] && p[k] !== 'stock')) return out;
  const S = new Surf(g), B = new Bag(), W = spec.width, L = spec.length, wb = spec.wheelbase / 2, front = -(wb + (spec.frontOverhang ?? 0.86)), rear = front + L;
  const top = (x, z) => S.top(x, z)?.[0] ?? 0, H = Math.max(...Array.from({ length: 24 }, (_, i) => top(0.2, front + L * (0.35 + i * 0.022))));
  // 屋根の範囲：中央寄りの線が、いちばん高い所から 9cm 以内
  const Z = Array.from({ length: Math.floor(L / 0.04) }, (_, i) => front + i * 0.04).filter((z) => top(0.25, z) > H - 0.09), r0 = Z[0] ?? 0, r1 = Z.at(-1) ?? 1, rl = r1 - r0, zm = (r0 + r1) / 2;
  let xr = 0.35; for (let x = 0.35; x < W / 2; x += 0.02) if (top(x, zm) > H - 0.1) xr = x; xr -= 0.035; // 屋根の端
  const peak = (z) => Math.max(...[0, 0.5, 0.8, 1].map((k) => top(xr * k, z)));
  buildAero(S, B, spec, p);
  const roof = p.roof || 'stock';
  if (roof === 'rail') for (const s of [-1, 1]) {
    const a = r0 + rl * 0.1, b = r1 - rl * 0.04, n = 9, P = Array.from({ length: n }, (_, i) => { const z = a + (b - a) * i / (n - 1); return [s * xr, top(xr, z) + (i && i < n - 1 ? 0.05 : 0.004), z]; }); B.tube('metal', P, 0.016, 8, 1.1);
    for (const k of [0.33, 0.66]) { const z = a + (b - a) * k; B.box('metal', s * xr, top(xr, z) + 0.02, z, 0.026, 0.05, 0.07); }
  }
  let zb = [r0 + rl * 0.22, r0 + rl * 0.22 + Math.min(0.95, rl * 0.52)], yb = 0;
  if (['bars', 'rack', 'box', 'ski', 'bike'].includes(roof)) {
    yb = Math.max(...zb.map(peak)) + 0.065; const mat = roof === 'bars' ? 'metal' : 'dark';
    for (const z of zb) { B.box(mat, 0, yb, z, xr * 2 + 0.07, 0.026, 0.055); for (const s of [-1, 1]) { const y = top(xr - 0.02, z) - 0.01; B.box('dark', s * (xr - 0.02), (y + yb) / 2, z, 0.055, yb - y + 0.02, 0.1); } }
    yb += 0.013;
  }
  const zc = (zb[0] + zb[1]) / 2;
  if (roof === 'rack') {
    const l = Math.min(1.45, rl * 0.86), w = xr * 2 - 0.02, ring = (y, r, d) => { const c = 0.1, x = w / 2 + d, z = l / 2 + d; B.tube('dark', [[-x + c, y, zc - z], [x - c, y, zc - z], [x, y, zc - z + c], [x, y, zc + z - c], [x - c, y, zc + z], [-x + c, y, zc + z], [-x, y, zc + z - c], [-x, y, zc - z + c], [-x + c, y, zc - z]], r); };
    ring(yb + 0.02, 0.014, 0); ring(yb + 0.15, 0.017, 0.02); for (let i = 1; i < 9; i++) B.box('dark', 0, yb + 0.02, zc - l / 2 + l * i / 9, w, 0.016, 0.03);
    for (const s of [-1, 1]) { for (let i = 0; i < 5; i++) B.tube('dark', [[s * w / 2, yb + 0.02, zc - l / 2 + 0.1 + (l - 0.2) * i / 4], [s * (w / 2 + 0.02), yb + 0.15, zc - l / 2 + 0.1 + (l - 0.2) * i / 4]], 0.011, 6); for (const x of [-w / 4, 0, w / 4]) B.tube('dark', [[x, yb + 0.02, zc + s * l / 2], [x, yb + 0.15, zc + s * (l / 2 + 0.02)]], 0.011, 6); }
  }
  if (roof === 'box') {
    const l = Math.min(1.95, Math.max(1.3, rl * 1.15)), w = Math.min(0.8, xr * 1.7), h = 0.33, z0 = zc - l * 0.52;
    // 前ほど低く、とがった断面をつなぐ。下側・ふちの銀の線・上側に分ける
    const row = [[0, 0.30, 0.18], [0.05, 0.62, 0.42], [0.16, 0.86, 0.72], [0.36, 0.99, 0.96], [0.62, 1, 1], [0.90, 0.95, 0.94], [0.975, 0.88, 0.80], [1, 0.78, 0.55]].map(([t, a, b]) => ({ z: z0 + l * t, a: w / 2 * a, y: h * b }));
    const sec = (q) => { const m = yb + 0.02 + 0.09, t = yb + 0.02 + Math.max(0.10, q.y); return [[-q.a * 0.84, yb + 0.02, q.z], [-q.a, m, q.z], [-q.a * 0.93, m + (t - m) * 0.72, q.z], [-q.a * 0.66, t, q.z], [q.a * 0.66, t, q.z], [q.a * 0.93, m + (t - m) * 0.72, q.z], [q.a, m, q.z], [q.a * 0.84, yb + 0.02, q.z]]; };
    const R = row.map(sec); for (let i = 0; i < R.length - 1; i++) for (let k = 0; k < 8; k++) { const q = [R[i][k], R[i][(k + 1) % 8], R[i + 1][(k + 1) % 8], R[i + 1][k]]; B.quad('gloss', ...q, [0, 1, 2].map((j) => (q[0][j] + q[1][j] + q[2][j] + q[3][j]) / 4 - [0, yb + 0.13, q[0][2]][j]).map((v, j) => (j === 2 ? 0 : v))); }
    for (const [q, s] of [[R[0], -1], [R.at(-1), 1]]) for (let k = 1; k < 7; k++) B.tri('gloss', q[0], q[k], q[k + 1], [0, 0, s]);
    for (const s of [1, 6]) B.tube('chrome', R.map((q) => [q[s][0] * 1.006, q[s][1], q[s][2]]), 0.006, 5); for (const z of zb) B.box('dark', 0, yb + 0.01, z, w * 0.7, 0.03, 0.08);
  }
  if (roof === 'ski') {
    [[-0.34, 'mint'], [-0.22, 'mint'], [0.16, 'red'], [0.28, 'red']].forEach(([x, mat]) => { const l = 1.72, z0 = zc - 0.95, P = [[0, 0.115], [0.05, 0.075], [0.13, 0.03], [0.24, 0.008], [1, 0.008]].map(([t, y]) => [t, y]); x *= Math.min(1, xr / 0.45);
      for (let i = 0; i < P.length - 1; i++) { const [[a, u], [b, v]] = [P[i], P[i + 1]], wa = i ? 0.045 : 0.018, c = (t, y, e, d) => [x + e, yb + y + d, z0 + l * t]; for (const d of [0.03, 0]) B.quad(d ? mat : 'dark', c(a, u, -wa, d), c(a, u, wa, d), c(b, v, 0.045, d), c(b, v, -0.045, d), [0, d ? 1 : -1, 0]); for (const s of [-1, 1]) B.quad(mat, c(a, u, s * wa, 0), c(a, u, s * wa, 0.03), c(b, v, s * 0.045, 0.03), c(b, v, s * 0.045, 0), [s, 0, 0]); }
      B.box('dark', x, yb + 0.05, z0 + l * 0.56, 0.06, 0.05, 0.28); });
    for (const z of zb) for (const x of [-0.28, 0.22]) B.box('gloss', x * Math.min(1, xr / 0.45), yb + 0.05, z, 0.3, 0.022, 0.05);
  }
  if (roof === 'bike') {
    const R = 0.325, y = yb + 0.03 + R, a = zc - 0.5, b = zc + 0.5, x = -0.12, q = (z, h) => [x, y + h, z], o = (pts, r, m = 'mint') => B.tube(m, pts, r, 7);
    for (const z of [a, b]) { B.add('dark', new THREE.TorusGeometry(R, 0.019, 6, 24), new THREE.Matrix4().makeRotationY(Math.PI / 2).setPosition(x, y, z)); for (let i = 0; i < 8; i++) { const t = i / 8 * Math.PI; B.tube('chrome', [[x, y - R * Math.sin(t), z - R * Math.cos(t)], [x, y + R * Math.sin(t), z + R * Math.cos(t)]], 0.0035, 4); } B.box('dark', x, yb + 0.015, z, 0.1, 0.03, 0.42); }
    const bb = q(b - 0.42, -0.04), seat = q(b - 0.33, 0.42), head = q(a + 0.16, 0.42), low = q(a + 0.13, 0.28); o([bb, seat], 0.017); o([head, seat], 0.017); o([low, bb], 0.021); o([bb, q(b, 0)], 0.011); o([q(b - 0.345, 0.38), q(b, 0)], 0.01); o([head, low], 0.02); o([low, q(a, 0)], 0.014);
    o([seat, q(b - 0.305, 0.52)], 0.013, 'dark'); B.box('dark', x, y + 0.54, b - 0.31, 0.13, 0.04, 0.25); o([head, q(a + 0.17, 0.5)], 0.013, 'dark'); o([[x - 0.27, y + 0.52, a + 0.2], [x, y + 0.5, a + 0.14], [x + 0.27, y + 0.52, a + 0.2]], 0.013, 'dark');
    B.add('dark', new THREE.CylinderGeometry(0.09, 0.09, 0.012, 16), new THREE.Matrix4().makeRotationZ(Math.PI / 2).setPosition(x + 0.03, bb[1], bb[2])); o([[x + 0.3, yb + 0.01, zc - 0.03], [x + 0.05, y - 0.02, zc - 0.05], bb], 0.013, 'metal');
  }

  const edge = Math.max(0.55, ...[0.12, 0.2].map((d) => top(0.15, front + d))), zfAt = (y, w = 0.5) => Math.min(...[0, 0.5, 1].flatMap((k) => [-0.06, 0, 0.06].map((d) => S.front(w * k, y + d)?.[0] ?? 9)));
  if (p.nose === 'guard') {
    const w = W * 0.25, yt = edge + 0.07, lo = 0.36, zf = Math.min(...Array.from({ length: 9 }, (_, i) => zfAt(lo + (edge - lo) * i / 8, w))) - 0.06, m = (lo + yt) / 2;
    B.tube('metal', [[-w, lo, zf + 0.03], [-w, yt - 0.1, zf], [-w + 0.09, yt, zf + 0.01], [w - 0.09, yt, zf + 0.01], [w, yt - 0.1, zf], [w, lo, zf + 0.03]], 0.031, 10); B.tube('metal', [[-w, m, zf], [w, m, zf]], 0.022); for (const s of [-1, 1]) B.tube('metal', [[s * w * 0.42, lo, zf + 0.02], [s * w * 0.42, yt, zf + 0.01]], 0.02);
    const h = [[-w - 0.05, lo + 0.03, zf + 0.01], [w + 0.05, lo + 0.03, zf + 0.01], [w - 0.02, lo - 0.14, zf + 0.2], [-w + 0.02, lo - 0.14, zf + 0.2]]; B.quad('metal', ...h, [0, 0, -1]); B.quad('metal', ...h, [0, 0, 1]); for (const s of [-1, 1]) B.box('dark', s * w * 0.8, lo + 0.06, zf + 0.12, 0.05, 0.06, 0.22);
  }
  if (p.nose === 'fog' || p.nose === 'quad') {
    const quad = p.nose === 'quad', r = quad ? 0.088 : 0.095, X = quad ? [0.115, 0.335] : [0.25], y = Math.min(edge - 0.01, Math.max(0.5, edge * (quad ? 0.94 : 0.86))), zf = Math.min(zfAt(y, X.at(-1) + 0.05), zfAt(y - 0.13, X.at(-1))) - 0.08;
    B.tube('dark', [[-X.at(-1) - 0.1, y - r - 0.02, zf + 0.05], [X.at(-1) + 0.1, y - r - 0.02, zf + 0.05]], 0.014); for (const s of [-1, 1]) { B.box('dark', s * 0.18, y - r - 0.03, zf + 0.12, 0.03, 0.03, 0.18); for (const x of X) B.lamp(s * x, y, zf, r); }
  }
  if (p.nose === 'bar') { const z = r0 + 0.02, y = peak(z + 0.03) + 0.062, w = xr * 1.62; B.box('dark', 0, y, z + 0.035, w, 0.075, 0.07); B.quad('lamp', [-w / 2 + 0.012, y - 0.026, z - 0.003], [w / 2 - 0.012, y - 0.026, z - 0.003], [w / 2 - 0.012, y + 0.026, z - 0.003], [-w / 2 + 0.012, y + 0.026, z - 0.003], [0, 0, -1]); for (const s of [-1, 1]) B.box('dark', s * (w / 2 - 0.06), y - 0.05, z + 0.05, 0.03, 0.08, 0.05); }

  if (p.back === 'ladder') {
    const x = -W * 0.27, lo = H * 0.47, n = 14, zs = Array.from({ length: n }, (_, i) => { const y = lo + (H - 0.09 - lo) * i / (n - 1); return [y, Math.max(...[-0.15, 0, 0.15].map((d) => S.back(x + d, y)?.[0] ?? -9))]; }).filter((q) => q[1] > rear - 1.2); 
    // 面の出っ張り（屋根の羽など）をよけて、ぴんと張った線にする（外側の包み）
    const hull = []; for (const q of zs) { while (hull.length > 1) { const [a, b] = hull.slice(-2); if ((b[1] - a[1]) * (q[0] - a[0]) <= (q[1] - a[1]) * (b[0] - a[0])) hull.pop(); else break; } hull.push(q); }
    for (const q of zs) { const k = Math.max(1, hull.findIndex((h) => h[0] >= q[0])), [a, b] = [hull[k - 1], hull[k]]; q[1] = a[1] + (b[1] - a[1]) * (q[0] - a[0]) / (b[0] - a[0]); }
    const stay = (q) => { for (const d of [-0.145, 0.145]) { const e = S.back(x + d, q[0])?.[0]; if (e) B.box('dark', x + d, q[0] + 0.02, (e + q[1] + 0.06) / 2 - 0.01, 0.03, 0.03, Math.abs(q[1] + 0.08 - e)); } }; stay(zs[1]); stay(zs[zs.length >> 1]);
    const yt = top(x, zs.at(-1)[1] - 0.2) + 0.06, ze = zs.at(-1)[1] + 0.05, rail = (d) => [...zs.map(([y, z]) => [x + d, y + 0.02, z + 0.06]), [x + d, yt - 0.015, ze - 0.03], [x + d, yt, ze - 0.12], [x + d, yt, ze - 0.36], [x + d, yt - 0.06, ze - 0.38]];
    for (const d of [-0.145, 0.145]) B.tube('dark', rail(d), 0.0165); for (let y = lo + 0.1; y < H - 0.1; y += 0.22) { const q = zs.reduce((a, b) => (Math.abs(b[0] - y) < Math.abs(a[0] - y) ? b : a)); B.tube('metal', [[x - 0.145, y + 0.02, q[1] + 0.06], [x + 0.145, y + 0.02, q[1] + 0.06]], 0.014); }
  }
  if (p.back === 'spare' && wheel) { // 今の後輪と同じ物を、後ろ向きに付ける
    const P = wheel(), R = spec.tireRadiusR || spec.tireRadius, y = Math.max(R + 0.34, H * 0.52), tw = (spec.tireWidth || 205) / 2000, z = Math.max(...[-0.8, 0, 0.8].flatMap((a) => [-0.8, 0, 0.8].map((b) => S.back(a * R, y + b * R)?.[0] ?? -9))), M = new THREE.Matrix4().makeRotationY(-Math.PI / 2).setPosition(0, y, z + tw + 0.03);
    for (const q of P) { const k = 'w' + q.material.color.getHexString(); mats[k] ||= q.material; B.add(k, q.geometry, M); } B.box('dark', 0, y, z + 0.02, 0.2, 0.2, 0.1);
  }

  if (p.snorkel === 'snorkel') {
    const s = -1, hb = (spec.glass?.[0]?.[1] ?? 0.95), P = []; // 窓の柱の前のふち：高さごとに、横から見ていちばん前の面
    for (let y = hb + 0.1; y < H - 0.05; y += 0.07) { let q = null; for (let z = front + 0.5; z < zm; z += 0.02) { const h = S.side(s, y, z); if (h && Math.abs(h[0]) > xr * 0.8) { q = [s * (Math.abs(h[0]) + 0.035), y, z + 0.03]; break; } } if (q) P.push(q); }
    if (P.length > 2) {
      const a = P[0], zf = a[2] - 0.34, x = s * (W / 2 - 0.13), yf = top(x, zf), e = S.side(s, yf - 0.07, zf)?.[0] ?? s * W / 2, n = P.at(-1), t = top(s * (xr - 0.05), n[2] + 0.15) + 0.09;
      const run = [[e + s * 0.018, yf - 0.075, zf], [e + s * 0.026, yf - 0.06, zf + 0.1], [a[0] * 0.5 + (e + s * 0.03) * 0.5, (yf + a[1]) / 2 - 0.02, a[2] - 0.13], ...P.filter((_, i) => i % 2 === 0 || i === P.length - 1), [n[0], t, n[2] + 0.035]]; B.tube('resin', run, 0.034, 8, 1.15); B.box('resin', e + s * 0.006, yf - 0.08, zf - 0.02, 0.05, 0.13, 0.24);
      B.tube('resin', [[n[0], t - 0.03, n[2] + 0.05], [n[0], t + 0.05, n[2] + 0.05]], 0.048, 10); B.box('resin', n[0], t + 0.1, n[2] + 0.035, 0.105, 0.12, 0.15); B.box('dark', n[0], t + 0.1, n[2] - 0.042, 0.082, 0.092, 0.01);
      const c = P[P.length >> 1]; B.box('dark', c[0] - s * 0.03, c[1], c[2] + 0.02, 0.05, 0.03, 0.06);
    }
  }

  if (p.flap !== 'stock' && p.flap) {
    for (const z0 of [-wb, wb]) for (const s of [-1, 1]) { const f = z0 < 0, R = (!f && spec.tireRadiusR) || spec.tireRadius, tw = (spec.tireWidth || 205) / 1000 + (f ? 0 : (spec.tireStagger || 0) / 1000), x = s * ((f ? spec.trackF : spec.trackR) / 2 - 0.005), w = tw + 0.05, z = Math.min(z0 + R + 0.065, rear - 0.05), yt = Math.max(0.24, R * 0.92), yl = 0.085;
      B.box('flap', x, (yt + yl) / 2, z + 0.012, w, yt - yl, 0.012, -0.07); B.box('dark', x, yt, z + 0.006, w, 0.03, 0.03); }
  }

  if (p.pin && p.pin !== 'stock') for (const s of [-1, 1]) { // ボンネットの前の左右。面の傾きに合わせて、座金・棒・輪を付ける
    const x = s * W * 0.27, d0 = spec.glass?.[0]?.[0] ?? 1.1; for (let z = front + Math.max(0.2, d0 * 0.24); z < front + d0 * 0.7; z += 0.03) {
      const e = 0.05, h = S.top(x, z), a = S.top(x, z - e), b = S.top(x, z + e), c = S.top(x - e, z), d = S.top(x + e, z); if (![h, a, b, c, d].every((q) => q && q[1] === 'body')) continue;
      const n = new THREE.Vector3((c[0] - d[0]) / (2 * e), 1, (a[0] - b[0]) / (2 * e)).normalize(); if (n.y < 0.85) continue; const at = (u) => new THREE.Matrix4().compose(V([x, h[0], z]).addScaledVector(n, u), new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), n), new THREE.Vector3(1, 1, 1));
      B.add('pin', new THREE.CylinderGeometry(0.04, 0.043, 0.008, 14), at(0.005)); B.add('chrome', new THREE.CylinderGeometry(0.009, 0.009, 0.05, 8), at(0.03)); B.add('chrome', new THREE.TorusGeometry(0.024, 0.0045, 5, 12), at(0.022).multiply(new THREE.Matrix4().makeRotationY(0.5)));
      const P = [[x, z], [x - s * 0.045, z + 0.03], [x - s * 0.1, z + 0.035], [x - s * 0.14, z + 0.07]].map(([u, v], i) => { const q = S.top(u, v); return [u, (q?.[0] ?? h[0]) + (i ? 0.007 : 0.02), v]; }); B.tube('dark', P, 0.004, 5); break; // 落ちないようにつなぐ線
    }
  }
  if (p.hook && p.hook !== 'stock') for (const s of [-1, 1]) { // 前は右、後ろは左。バンパーの下の方
    const x = -s * W * 0.27, belt = dressOf('hook', p.hook)?.belt; let q = null; for (const y of [0.4, 0.44, 0.36, 0.48, 0.32, 0.52, 0.56, 0.6, 0.28]) { const h = s < 0 ? S.front(x, y) : S.back(x, y); if (h && Math.abs(h[0] - (s < 0 ? front : rear)) < 0.35) { q = [y, h[0]]; break; } } if (!q) continue; const [y, z] = q;
    if (belt) { const w = 0.022, P = [[0.02, -0.03], [0.006, 0.03], [-0.05, 0.075], [-0.12, 0.085], [-0.16, 0.062], [-0.12, 0.05], [-0.05, 0.045], [0, 0.01]]; for (let i = 0; i < P.length - 1; i++) { const c = (k, d) => [x + d, y + P[k][0], z + s * P[k][1]], r = [c(i, -w), c(i, w), c(i + 1, w), c(i + 1, -w)]; B.quad('hook', ...r, [0, 0, s]); B.quad('hook', ...r, [0, 0, -s]); } }
    else { B.tube('hook', [[x, y, z - s * 0.06], [x, y, z + s * 0.05]], 0.013, 8); B.add('hook', new THREE.TorusGeometry(0.042, 0.012, 7, 18), new THREE.Matrix4().makeRotationY(Math.PI / 2 - 0.6).setPosition(x, y, z + s * 0.088)); }
  }

  // ステッカー。面から up だけ浮かせて貼る
  const up = 0.0045, D = p.deco ? dressOf('deco', p.deco) : null, BODY = ['body', 'resin', 'clad', 'trim', 'white'];
  if (D?.id.startsWith('center')) {
    const st = 0.02, n = Math.floor(L / st); for (const s of [-1, 1]) { const X = [0.045, 0.1, 0.155, 0.21].map((x) => x * s), row = []; for (let i = 1; i < n; i++) row.push(X.map((x) => { const h = S.top(x, front + i * st); return h && h[1] === 'body' ? [x, h[0] + up, front + i * st] : null; }));
      for (let i = 0, a = 0; i <= row.length; i++) if (!row[i]?.every(Boolean)) { if (i - a < 9) for (let j = a; j < i; j++) row[j] = [null, null, null, null]; a = i + 1; } // 短い切れ端は貼らない
      for (let i = 0; i < row.length - 1; i++) for (let k = 0; k < 3; k++) { const q = [row[i][k], row[i][k + 1], row[i + 1][k + 1], row[i + 1][k]]; if (q.every(Boolean) && Math.max(...q.map((a) => a[1])) - Math.min(...q.map((a) => a[1])) < 0.07) B.quad('deco', ...q, [0, 1, 0]); } }
  }
  // 横の面に貼る。at(z, y) = 面の上の点。窓や車輪の穴では貼らない
  const sideAt = (s, z, y) => { const h = S.side(s, y, z); return h && BODY.includes(h[1]) && Math.abs(h[0]) > W * 0.36 ? [h[0] + s * up, y, z] : null; };
  const patch = (mat, q, o, tol = 0.05) => { if (q.every(Boolean) && [0, 1, 2].every((j) => Math.max(...q.map((a) => a[j])) - Math.min(...q.map((a) => a[j])) < tol)) B.quad(mat, ...q, o); };
  // 文字：線を短く切って、面に沿わせる。pos(u, v) = 文字の座標 → 面の上の点（右へ読む向き）、h = 文字の高さ m
  const write = (word, pos, h, th, mat, o) => { for (const [x0, y0, x1, y1] of strokes(word)) { const l = Math.hypot(x1 - x0, y1 - y0), dx = (x1 - x0) / l, dy = (y1 - y0) / l, n = Math.max(1, Math.round(l * h / 0.03)), e = th * 0.95; const at = (t, k) => { const q = -e + (l + 2 * e) * t; return pos((x0 + dx * q - dy * k * th) * h, (y0 + dy * q + dx * k * th) * h); }; for (let i = 0; i < n; i++) patch(typeof mat === 'function' ? mat(i) : mat, [at(i / n, -1), at((i + 1) / n, -1), at((i + 1) / n, 1), at(i / n, 1)], o, 0.09); } };
  if (D?.id.startsWith('side')) for (const s of [-1, 1]) {
    const y0 = Math.max(0.33, H * 0.27), y1 = y0 + 0.055, a = -wb + spec.tireRadius + 0.13, b = wb - (spec.tireRadiusR || spec.tireRadius) - 0.13, n = Math.round((b - a) / 0.05);
    for (const [u, v] of [[y0, y1], [y1 + 0.018, y1 + 0.032]]) for (let i = 0; i < n; i++) { const za = a + (b - a) * i / n, zz = a + (b - a) * (i + 1) / n; patch('deco', [sideAt(s, za, u), sideAt(s, zz, u), sideAt(s, zz, v), sideAt(s, za, v)], [s, 0, 0], 0.09); }
    const h = 0.13, w = 7 * 0.98 * h, z0 = (a + b) / 2 + s * w / 2; write('SHINSHU', (u, v) => sideAt(s, z0 - s * u, y1 + 0.06 + v), h, 0.1, 'deco', [s, 0, 0]);
  }
  if (D?.id === 'apple') for (const s of [-1, 1]) { const z0 = 0.02, R = 0.19, y0 = Math.max(0.55, H * 0.43), at = (t, k) => { const c = Math.cos(t), q = Math.sin(t), r = R * k * (1 - 0.2 * Math.exp(-((c / 0.28) ** 2)) * (q > 0 ? 1 : 0.45)); return [z0 + r * c * (1 + 0.08 * q), y0 + r * q]; }, N = 28, K = [0, 0.4, 0.7, 1];
    for (let k = 0; k < 3; k++) for (let i = 0; i < N; i++) { const q = [at(i / N * 2 * Math.PI, K[k]), at((i + 1) / N * 2 * Math.PI, K[k]), at((i + 1) / N * 2 * Math.PI, K[k + 1]), at(i / N * 2 * Math.PI, K[k + 1])].map(([z, y]) => sideAt(s, z, y)); patch('red', q, [s, 0, 0], 0.12); }
    const leaf = (L0, mat) => { for (let i = 1; i < L0.length - 1; i++) { const q = [L0[0], L0[i], L0[i + 1]].map(([z, y]) => { const e = sideAt(s, z0 - s * z, y0 + y); return e && [e[0] + s * 0.002, e[1], e[2]]; }); if (q.every(Boolean)) B.tri(mat, ...q, [s, 0, 0]); } }; leaf([[-0.01, 0.13], [0.012, 0.13], [0.03, 0.235], [0.012, 0.24]], 'bark'); leaf([[0.02, 0.17], [0.06, 0.165], [0.12, 0.19], [0.155, 0.235], [0.1, 0.235], [0.05, 0.215]], 'leaf'); leaf([[-0.125, 0.05], [-0.1, 0.025], [-0.075, 0.07], [-0.08, 0.105], [-0.105, 0.1]], 'shine'); }
  if (p.rear && p.rear !== 'stock') { const art = rearArt(p.rear, GLYPH); // 後ろの窓の白いステッカー（rearart.js、v0.188）。寝た窓でも形がつぶれないよう、窓の面に沿った長さで大きさを決める
    const G = []; for (let z = zm; z < rear; z += 0.02) { const h = S.top(0.1, z); if (h && h[1] === 'glass') G.push([h[0], z]); } for (let y = H; y > H * 0.45; y -= 0.02) { const h = S.back(0.1, y); if (h && h[1] === 'glass' && h[0] > zm) G.push([y, h[0]]); }
    G.sort((p, q) => p[0] - q[0]); const A = G.length ? [G[0]] : []; for (const q of G) if (Math.hypot(q[0] - A.at(-1)[0], q[1] - A.at(-1)[1]) > 0.025) A.push(q); // 下から上へ
    const len = [0]; for (let i = 1; i < A.length; i++) len.push(len[i - 1] + Math.hypot(A[i][0] - A[i - 1][0], A[i][1] - A[i - 1][1])); const T = len.at(-1) || 0;
    const on = (x, t) => { let i = 1; while (i < A.length - 1 && len[i] < t) i++; const k = (t - len[i - 1]) / (len[i] - len[i - 1]), y = A[i - 1][0] + k * (A[i][0] - A[i - 1][0]), z = A[i - 1][1] + k * (A[i][1] - A[i - 1][1]), dy = A.at(-1)[0] - A[0][0], flat = Math.abs(A.at(-1)[1] - A[0][1]) > dy, q = flat ? S.top(x, z) : S.back(x, y); return q && q[1] === 'glass' ? (flat ? [x, q[0] + 0.006, z] : [x, y, q[0] + 0.006]) : null; };
    // 絵の全体が窓に乗る、いちばん大きい所を探す（羽やワイパーで欠けないように）
    const fits = (h, m) => { for (let i = -6; i <= 6; i++) for (const j of [-0.52, -0.2, 0.2, 0.52]) if (!on(i / 6 * (art.w / 2 + 0.06) * h, m + j * h)) return false; return true; }; let done = false;
    find: for (let h = Math.min(art.max, T * 0.66); h > 0.05; h -= 0.005) for (const f of [0.5, 0.45, 0.55, 0.4, 0.6, 0.35, 0.65]) { const m = T * f; if (m - h / 2 < 0.01 || m + h / 2 > T - 0.01 || !fits(h, m)) continue;
      const at = (x, y) => on(x * h, m + (y - 0.5) * h), O = [0, 0.3, 1]; done = true;
      for (const [x0, y0, x1, y1, th] of art.S) { const l = Math.hypot(x1 - x0, y1 - y0), dx = (x1 - x0) / l, dy = (y1 - y0) / l, n = Math.max(1, Math.round(l * h / 0.03)), e = th * 0.95, q = (t, k) => { const u = -e + (l + 2 * e) * t; return at(x0 + dx * u - dy * k * th, y0 + dy * u + dx * k * th); }; for (let i = 0; i < n; i++) patch('decal', [q(i / n, -1), q((i + 1) / n, -1), q((i + 1) / n, 1), q(i / n, 1)], O, 0.09); }
      for (const [x, y, r] of art.B) { const N = 24, K = [0, 0.5, 1], q = (i, k) => { const t = i / N * 2 * Math.PI, d = r(t) * k; return at(x + d * Math.cos(t), y + d * Math.sin(t)); }; for (let k = 0; k < 2; k++) for (let i = 0; i < N; i++) patch('decal', [q(i, K[k]), q(i + 1, K[k]), q(i + 1, K[k + 1]), q(i, K[k + 1])], O, 0.12); }
      break find; }
    out.userData.rear = done; // 貼る広さがあったか（shot_dress.mjs が調べる）
  }

  const col = { metal: 0xb4b9be, chrome: 0xdfe4e8, gloss: 0x2b2e33, resin: 0x222426, mint: 0x52c9a4, red: 0xc0222a, leaf: 0x3f9a45, bark: 0x5a3b26, shine: 0xf0a9a4, decal: 0xf4f4f0, flap: dressOf('flap', p.flap)?.hex, pin: dressOf('pin', p.pin)?.hex, hook: dressOf('hook', p.hook)?.hex, deco: D?.hex }, glow = [];
  for (const [k, T] of Object.entries(B.T)) {
    const e = new THREE.BufferGeometry(); e.setAttribute('position', new THREE.Float32BufferAttribute(T, 3)); e.computeVertexNormals();
    const m = new THREE.Mesh(e, k === 'lamp' ? mats.lamp : mats[k] || (mats[k] = new THREE.MeshLambertMaterial({ color: col[k], flatShading: true }))); if (col[k] !== undefined && ['flap', 'deco', 'pin', 'hook'].includes(k)) m.material.color.set(col[k]);
    m.castShadow = !['lamp', 'deco', 'red', 'leaf', 'bark', 'shine', 'decal'].includes(k); out.add(m); if (k === 'lamp') glow.push(m);
  }
  out.userData.glow = glow; return out;
}

// 車体の色の面のうち pick(中心, 向き) が真の所だけを、別の色にする（屋根・ボンネットの塗り分け）。戻り値 = 元に戻す関数
export function splitTone(g, spec, id) {
  const q = dressOf('two', id); if (!q) return null;
  const S = new Surf(g), L = spec.length, wb = spec.wheelbase / 2, front = -(wb + (spec.frontOverhang ?? 0.86)), d0 = spec.glass?.[0]?.[0] ?? 1.2; let H = 0; for (let i = 0; i < 24; i++) H = Math.max(H, S.top(0.2, front + L * (0.35 + i * 0.022))?.[0] ?? 0);
  const mat = new THREE.MeshLambertMaterial({ color: q.hex, flatShading: true }), undo = [], a = new THREE.Vector3(), b = new THREE.Vector3(), c = new THREE.Vector3(), n = new THREE.Vector3();
  // ボンネットの範囲：前ほど少し細く、前の角は斜めに落とす
  const w = spec.width, z0 = front + 0.1, cuts = q.hood ? [-1, 1].flatMap((s) => [[s, -0.06, w * 0.385 - 0.06 * (front + d0)], [s * 0.55, -1, w * 0.1 - z0]]).concat([[0, 1, front + d0 + 0.25]]) : [];
  const meshes = []; g.traverse((o) => { if (o.isMesh && o.userData.mat === 'body') meshes.push(o); });
  for (const o of meshes) {
    const old = o.geometry, e = old.index ? old.toNonIndexed() : old, P = e.attributes.position, A = [], K = [], push = (T, L) => { for (let k = 1; k < L.length - 1; k++) T.push(...L[0], ...L[k], ...L[k + 1]); };
    for (let i = 0; i < P.count; i += 3) { a.fromBufferAttribute(P, i); b.fromBufferAttribute(P, i + 1); c.fromBufferAttribute(P, i + 2); n.copy(b).sub(a).cross(c.clone().sub(a)).normalize(); const t = [a, b, c].map((v) => v.toArray()), y = (a.y + b.y + c.y) / 3, z = (a.z + b.z + c.z) / 3;
      if (!(q.hood ? n.y > 0.3 && y > 0.45 && z < front + d0 + 0.25 : n.y > 0.45 && y > H - 0.17 && z > front + d0)) { push(K, [t[0], t[1], t[2]]); continue; }
      let inside = t; for (const [u, v, w] of cuts) { // u・x + v・z < w の側だけを残し、外側は元の色に戻す
        const d = inside.map((p) => u * p[0] + v * p[2] - w), I = [], O = []; inside.forEach((p, k) => { const j = (k + 1) % inside.length, r = inside[j]; (d[k] <= 0 ? I : O).push(p); if (d[k] * d[j] < 0) { const f = d[k] / (d[k] - d[j]), m = p.map((e, x) => e + f * (r[x] - e)); I.push(m); O.push(m); } }); if (O.length > 2) push(K, O); inside = I; if (I.length < 3) break; }
      if (inside.length > 2) push(A, inside); }
    if (!A.length) continue; const sub = (T) => { const u = new THREE.BufferGeometry(); u.setAttribute('position', new THREE.Float32BufferAttribute(T, 3)); u.computeVertexNormals(); return u; };
    const m = new THREE.Mesh(sub(A), mat); m.position.copy(o.position); m.quaternion.copy(o.quaternion); m.scale.copy(o.scale); m.castShadow = true; m.userData.mat = 'body2'; o.geometry = sub(K); o.parent.add(m); undo.push(() => { o.geometry.dispose(); o.geometry = old; m.geometry.dispose(); m.removeFromParent(); });
  }
  return undo.length ? () => undo.forEach((f) => f()) : null;
}
