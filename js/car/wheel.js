// タイヤとホイールの形。spec.rim = { spokes 本数, color 色, width スポークの太さ(根元,先), holes 丸い穴 }（無い車は今までの簡単な形）
import * as THREE from 'three';

function geo(tris) { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(tris.flat(2), 3)); g.computeVertexNormals(); return g; }
// 軸 = X。輪郭 [x, 半径] を回した面
function lathe(prof, n) {
  const T = [], p = (k, a) => [prof[k][0], prof[k][1] * Math.cos(a), prof[k][1] * Math.sin(a)];
  for (let k = 0; k < prof.length - 1; k++) for (let i = 0; i < n; i++) {
    const a = i / n * 2 * Math.PI, b = (i + 1) / n * 2 * Math.PI;
    T.push([p(k, a), p(k + 1, a), p(k + 1, b)], [p(k, a), p(k + 1, b), p(k, b)]);
  }
  return T;
}
export function buildWheel(spec) {
  const R = spec.tireRadius, W = (spec.tireWidth || 205) / 1000 / 2, r = spec.rim, rr = r.radius || R * 0.7, N = 24;
  // タイヤ：角を落とした断面
  const tire = geo(lathe([[-W + 0.006, rr], [-W, rr + (R - rr) * 0.45], [-W + 0.012, R - 0.012], [-W + 0.035, R], [W - 0.035, R], [W - 0.012, R - 0.012], [W, rr + (R - rr) * 0.45], [W - 0.006, rr]].reverse(), N));
  const rim = [], back = [], lip = r.lip ? [] : rim; // lip = ふちの輪だけ別の色
  for (const s of [-1, 1]) {
    const flip = (T) => (s > 0 ? T : T.map((t) => [t[2], t[1], t[0]].map((p) => [-p[0], p[1], p[2]])));
    // ふちの輪、奥の暗い皿、中心
    lip.push(...flip(lathe([[W - 0.055, rr - 0.016], [W - 0.004, rr - 0.012], [W - 0.002, rr + 0.004], [W - 0.012, rr + 0.006]], N)));
    back.push(...flip(lathe([[W - 0.06, 0], [W - 0.055, rr - 0.014]].reverse(), N)).map((t) => [t[2], t[1], t[0]]));
    const hub = r.cap || 0.062, xf = W - 0.012, xb = W - 0.055;
    (r.cap ? back : rim).push(...flip(lathe([[xb, hub], [xf - 0.006, hub], [xf, hub * 0.72], [xf, 0.001]], 14)).map((t) => [t[2], t[1], t[0]]));
    // cap = 中心の黒いふたの半径（センチュリー）
    // スポーク：中心から外へ細くなる板（double = 先が二またに分かれる）
    const [w0, w1] = r.width || [0.05, 0.034];
    if (r.holes) { // 丸い穴の開いた円板 holes = [穴の数, 穴の半径, 中心から穴の中心まで]
      const [n, hr, at] = r.holes, S = new THREE.Shape().absarc(0, 0, rr - 0.006, 0, 2 * Math.PI);
      for (let i = 0; i < n; i++) { const a = i / n * 2 * Math.PI + Math.PI / 2; S.holes.push(new THREE.Path().absarc(at * Math.cos(a), at * Math.sin(a), hr, 0, 2 * Math.PI, true)); }
      if (r.gaps) for (let i = 0; i < n; i++) { // 穴と穴の間の、ふち寄りの三角のすき間 gaps = [中心からの距離, 大きさ]
        const a = (i + 0.5) / n * 2 * Math.PI + Math.PI / 2, [d, z] = r.gaps, q = (x, y) => [x * Math.cos(a) - y * Math.sin(a), x * Math.sin(a) + y * Math.cos(a)], h = new THREE.Path();
        h.moveTo(...q(d - z, 0)); h.lineTo(...q(d + z * 0.45, -z)); h.lineTo(...q(d + z * 0.6, 0)); h.lineTo(...q(d + z * 0.45, z)); h.closePath(); S.holes.push(h);
      }
      if (r.cuts) for (let i = 0; i < n; i++) S.holes.push(new THREE.Path(r.cuts.map(([k, t]) => { // 渦巻きのすき間1つの形 cuts = [ふちに対する割合, 角度]（左側面の写真の向き、右が0度）
        const a = (90 - t + i * 360 / n) * Math.PI / 180; return new THREE.Vector2(k * rr * Math.cos(a), k * rr * Math.sin(a)); })));
      const g = new THREE.ExtrudeGeometry(S, { depth: 0.03, bevelEnabled: false, curveSegments: 12 }).attributes.position, T = [];
      for (let i = 0; i < g.count; i += 3) T.push([0, 1, 2].map((k) => [xf - 0.036 + g.getZ(i + k), g.getX(i + k), g.getY(i + k)]));
      rim.push(...flip(T)); continue;
    }
    for (let i = 0; i < r.spokes; i++) for (const q of r.double ? [-1, 1] : [0]) {
      const a = i / r.spokes * 2 * Math.PI, ca = Math.cos(a), sa = Math.sin(a), off = q * (r.double || 0);
      const P = (x, y, z) => [x, y * ca - z * sa, y * sa + z * ca];
      // root = 二またの根元の開き（先に対する割合）。0 にすると、となりと交差する網目のホイールになる
      const o0 = off * (r.root ?? 0.25), y0 = hub * 0.7, y1 = r.root === undefined ? rr - 0.008 : Math.sqrt((rr - 0.008) ** 2 - off ** 2), xo = xf - 0.004, xe = W - 0.014, xb = r.thin ? xf - r.thin : W - 0.055; // thin = スポークの厚み（細い網目のホイール）
      const A = [P(xo, y0, o0 - w0 / 2), P(xo, y0, o0 + w0 / 2), P(xe, y1, off + w1 / 2), P(xe, y1, off - w1 / 2)];
      const B = [P(xb, y0, o0 - w0 / 2 - 0.004), P(xb, y0, o0 + w0 / 2 + 0.004), P(xb, y1, off + w1 / 2 + 0.004), P(xb, y1, off - w1 / 2 - 0.004)];
      const F = [[A[0], A[3], A[2]], [A[0], A[2], A[1]], [A[1], A[2], B[2]], [A[1], B[2], B[1]], [A[0], B[0], B[3]], [A[0], B[3], A[3]]];
      rim.push(...flip(F));
    }
  }
  return { tire, rim: geo(rim), back: geo(back), lip: r.lip ? geo(lip) : null };
}
