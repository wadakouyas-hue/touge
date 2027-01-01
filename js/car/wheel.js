// タイヤとホイールの形。spec.rim = { spokes 本数, color 色, width スポークの太さ(根元,先), holes 丸い穴 }（無い車は今までの簡単な形）
import * as THREE from 'three';
import { rimOut } from './wheelsize.js';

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
// 頂点の順を、中から外（out）へ向くようにそろえる
function face(t, out) { const [a, b, c] = t, u = b.map((v, i) => v - a[i]), w = c.map((v, i) => v - a[i]); return (u[1] * w[2] - u[2] * w[1]) * out[0] + (u[2] * w[0] - u[0] * w[2]) * out[1] + (u[0] * w[1] - u[1] * w[0]) * out[2] < 0 ? [a, c, b] : t; }
// 断面 S = [x, 半径] を、角度 a〜b に伸ばした塊（マッドテレーンの溝の山）
function lump(S, a, b) {
  const p = ([x, r], q) => [x, r * Math.cos(q), r * Math.sin(q)], A = S.map((e) => p(e, a)), B = S.map((e) => p(e, b)), n = S.length, T = [], c = [0, 1, 2].map((k) => [...A, ...B].reduce((s, e) => s + e[k], 0) / n / 2);
  for (let i = 0; i < n - 1; i++) T.push([A[i], A[i + 1], B[i + 1]], [A[i], B[i + 1], B[i]]); // 最後の辺（底）は見えないので作らない
  for (let i = 1; i < n - 1; i++) T.push([A[0], A[i], A[i + 1]], [B[0], B[i], B[i + 1]]);
  return T.map((t) => face(t, [0, 1, 2].map((k) => (t[0][k] + t[1][k] + t[2][k]) / 3 - c[k])));
}
// 文字の線 [x0, y0, x1, y1]（幅 0〜0.7、高さ 0〜1）
export const GLYPH = { S: [[0.62, 0.92, 0.1, 0.92], [0.08, 0.9, 0.08, 0.54], [0.1, 0.5, 0.6, 0.5], [0.62, 0.46, 0.62, 0.1], [0.6, 0.08, 0.08, 0.08]], H: [[0.08, 0, 0.08, 1], [0.62, 0, 0.62, 1], [0.08, 0.5, 0.62, 0.5]], I: [[0.35, 0, 0.35, 1]],
  N: [[0.08, 0, 0.08, 1], [0.62, 0, 0.62, 1], [0.08, 0.95, 0.62, 0.05]], U: [[0.08, 0.1, 0.08, 1], [0.62, 0.1, 0.62, 1], [0.08, 0.08, 0.62, 0.08]], R: [[0.08, 0, 0.08, 1], [0.08, 0.92, 0.6, 0.92], [0.62, 0.92, 0.62, 0.5], [0.08, 0.48, 0.62, 0.48], [0.3, 0.46, 0.62, 0]],
  G: [[0.62, 0.92, 0.08, 0.92], [0.08, 0.92, 0.08, 0.08], [0.08, 0.08, 0.62, 0.08], [0.62, 0.08, 0.62, 0.48], [0.38, 0.48, 0.62, 0.48]], O: [[0.08, 0.08, 0.08, 0.92], [0.62, 0.08, 0.62, 0.92], [0.08, 0.92, 0.62, 0.92], [0.08, 0.08, 0.62, 0.08]],
  D: [[0.08, 0, 0.08, 1], [0.08, 0.92, 0.42, 0.92], [0.42, 0.92, 0.62, 0.7], [0.62, 0.7, 0.62, 0.3], [0.62, 0.3, 0.42, 0.08], [0.42, 0.08, 0.08, 0.08]], C: [[0.62, 0.92, 0.1, 0.92], [0.08, 0.92, 0.08, 0.08], [0.1, 0.08, 0.62, 0.08]] }; // D・C は後ろの窓のステッカー（dressup.js）
// タイヤの横の飾り。at(r) = 半径 r での横の面の位置、[r0, r1] = 使える範囲
function sideDeco(kind, at, r0, r1, N, rm) {
  const T = [], up = 0.0025;
  if (kind !== 'letter') { const m = (r0 + r1) / 2, [a, b] = kind === 'ribbon' ? [r0, r0 + (r1 - r0) * 0.72] : [m - 0.004, m + 0.004]; for (const s of [-1, 1]) T.push(...lathe([a, (a + b) / 2, b].map((r) => [s * (at(r) + up), r]), N).map((t) => face(t, [s, 0, 0]))); return T; }
  const h = Math.min(0.042, (r1 - r0) * 0.86), lo = (r0 + r1 - h) / 2, mid = lo + h / 2, th = 0.105;
  for (const s of [-1, 1]) ['SHINSHU', 'RINGO'].forEach((word, k) => {
    const step = h * 0.98; [...word].forEach((ch, i) => { const u0 = (i - word.length / 2) * step + h * 0.14;
      const yk = (rm - lo) / h; // 横の面の折れ目をまたぐ線は、そこで2つに分ける（1枚だと面の中に埋まる）
      for (const [x0, y0, x1, y1] of GLYPH[ch].flatMap((e) => { const [a, b, c, d] = e, t = (yk - b) / (d - b); return t > 0.05 && t < 0.95 ? [[a, b, a + (c - a) * t, yk], [a + (c - a) * t, yk, c, d]] : [e]; })) { const l = Math.hypot(x1 - x0, y1 - y0), dx = (x1 - x0) / l * th, dy = (y1 - y0) / l * th, e = (y0 === y1 || x0 === x1) ? 0 : 0.3;
        // 外から見て右へ読むように、左右の面で回る向きを変える
        const q = (x, y) => { const r = lo + Math.min(1, Math.max(0, y)) * h, a = k * Math.PI - s * (u0 + x * h) / mid; return [s * (at(r) + up), r * Math.cos(a), r * Math.sin(a)]; };
        const P = [q(x0 - dy + dx * e, y0 + dx), q(x1 - dy - dx * e, y1 + dx), q(x1 + dy - dx * e, y1 - dx), q(x0 + dy + dx * e, y0 - dx)];
        T.push(face([P[0], P[1], P[2]], [s, 0, 0]), face([P[0], P[2], P[3]], [s, 0, 0])); } }); });
  return T;
}
// リムの幅（v0.189）：spec.rimJ = 標準からの差。広いほど、ふちがタイヤの外へ張り出して深くなり、タイヤの横は引っ張られて斜めになる
// look = { side: 横の飾りの種類（無しは空）, mud: マッドテレーンの溝 }
export function buildWheel(spec, look = {}) {
  const R = spec.tireRadius, W = (spec.tireWidth || 205) / 1000 / 2, r = spec.rim, rr = r.radius || R * 0.7, N = 24;
  // タイヤ：角を落とした断面
  const Rb = look.mud ? R - 0.018 : R, rm = rr + (R - rr) * 0.45; // Rb = 溝の底
  const e = rimOut(spec.rimJ || 0), Xb = W - 0.006 + e, Xm = e > 0 ? W + e * 0.62 : W - e * 0.15, V = W + e, D = V - Math.max(0, e) * 0.9; // Xb = ふちの所、Xm = 横のいちばん張った所、V = リムの外の端、D = スポークの面
  const tire = geo(lathe([[-Xb, rr], [-Xm, rm], [-W + 0.012, Rb - 0.012], [-W + 0.035, Rb], [W - 0.035, Rb], [W - 0.012, Rb - 0.012], [Xm, rm], [Xb, rr]].reverse(), N));
  const at = (r) => (r < rm ? Xm - (Xm - Xb) * (rm - r) / (rm - rr) : Xm - (Xm - W + 0.012) * (r - rm) / (Rb - 0.012 - rm)); // 横の面の位置
  let lugs = null, groove = null, side = null;
  if (look.mud) { // 肩の大きな山（左右で半分ずらす）と、真ん中の2列
    const T = [], n = 16, p = 2 * Math.PI / n, xi = Math.max(0.02, W - 0.052), c = Math.max(0.01, W - 0.064);
    // 溝の底だけ黒い面を重ねる（山と横の面は薄いグレー。v0.185.1）。山の間から肩の下まで見える
    const up = 0.002, k = 0.6, sr = rm + (Rb - 0.012 - rm) * k, sx = at(sr);
    groove = geo(lathe([[-sx - up, sr], [-W + 0.012 - up, Rb - 0.012 + up], [-W + 0.035, Rb + up], [W - 0.035, Rb + up], [W - 0.012 + up, Rb - 0.012 + up], [sx + up, sr]].reverse(), N));
    for (let i = 0; i < n; i++) for (const s of [-1, 1]) {
      const a = (i + (s > 0 ? 0.5 : 0)) * p, long = i % 2 ? 0.046 : 0.032; T.push(...lump([[xi, Rb - 0.004], [xi, R], [W - 0.007, R - 0.002], [Math.max(W, at(R - long)) + 0.004, R - long], [at(R - long) - 0.008, R - long - 0.004]].map(([x, r]) => [s * x, r]), a, a + p * 0.58));
      T.push(...lump([[0.005, Rb - 0.004], [0.005, R], [c, R], [c, Rb - 0.004]].map(([x, r]) => [s * x, r]), a + p * 0.32, a + p * 0.9));
    }
    lugs = geo(T);
  }
  if (look.side) side = geo(sideDeco(look.side, at, rr + (R - rr) * 0.2, look.mud ? R - 0.052 : R - 0.016, N, rm));
  const rim = [], back = [], lip = r.lip ? [] : rim; // lip = ふちの輪だけ別の色
  for (const s of [-1, 1]) {
    const flip = (T) => (s > 0 ? T : T.map((t) => [t[2], t[1], t[0]].map((p) => [-p[0], p[1], p[2]])));
    // ふちの輪、奥の暗い皿、中心
    lip.push(...flip(lathe([[D - 0.055, rr - 0.016], [V - 0.004, rr - 0.012], [V - 0.002, rr + 0.004], [V - 0.012, rr + 0.006]], N)));
    back.push(...flip(lathe([[D - 0.06, 0], [D - 0.055, rr - 0.014]].reverse(), N)).map((t) => [t[2], t[1], t[0]]));
    const hub = r.cap || 0.062, xf = D - 0.012, xb = D - 0.055;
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
      const o0 = off * (r.root ?? 0.25), y0 = hub * 0.7, y1 = r.root === undefined ? rr - 0.008 : Math.sqrt((rr - 0.008) ** 2 - off ** 2), xo = xf - 0.004, xe = D - 0.014, xb = r.thin ? xf - r.thin : D - 0.055; // thin = スポークの厚み（細い網目のホイール）
      const A = [P(xo, y0, o0 - w0 / 2), P(xo, y0, o0 + w0 / 2), P(xe, y1, off + w1 / 2), P(xe, y1, off - w1 / 2)];
      const B = [P(xb, y0, o0 - w0 / 2 - 0.004), P(xb, y0, o0 + w0 / 2 + 0.004), P(xb, y1, off + w1 / 2 + 0.004), P(xb, y1, off - w1 / 2 - 0.004)];
      const F = [[A[0], A[3], A[2]], [A[0], A[2], A[1]], [A[1], A[2], B[2]], [A[1], B[2], B[1]], [A[0], B[0], B[3]], [A[0], B[3], A[3]]];
      rim.push(...flip(F));
    }
  }
  return { tire, lugs, groove, side, rim: geo(rim), back: geo(back), lip: r.lip ? geo(lip) : null };
}
