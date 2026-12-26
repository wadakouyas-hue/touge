// 長野自動車道のコースの作り込み：姨捨SA（下り・上り）の建物と広場、更埴IC の料金所まわり、合流・分かれ道のゼブラとポール、本線の赤い帯・防風ネット・法面
//   場所は航空写真、下りSA の建物・赤い帯・ネット・合流のポールの見た目は yas の写真4枚（2026-12-27）。写真に無い寸法・色・場所は [推]
//   見た目だけ。当たりは、下り・上りSA の広場の縁石（c.posts）だけ
import * as THREE from 'three';
import { Bag, tint } from './usui.js';
import { retro } from './headbeam.js';

const H1 = (n) => { const v = Math.sin(n * 91.7 + 47.3) * 43758.5453; return v - Math.floor(v); };
const DS = { side: THREE.DoubleSide };

// いちばん近い道の舗装（駐車場を含む）の高さ。道から遠い所は地形
export function surfer(c) {
  const all = [c, ...c.mates || []];
  return (x, z) => {
    let b = null, B = null, e = 1e9;
    for (const R of all) { const r = R.nearestRoad(x, z, null); if (!r) continue; const d = r.d - r.hw - (R.apron ? R.apronAt(r.i, 0, r.lat) : 0); if (d < e) { e = d; b = r; B = R; } }
    return b && e < 22 ? b.y + B.cross(Math.max(-b.hw, Math.min(b.hw, b.lat)), b.i) : c.terrainRaw(x, z) + 0.3;
  };
}
// 広場の舗装：灰緑のブロックに、赤茶の帯の格子（写真）。1枚 = 9m 角
function plazaTex(anis, pink) {
  const cv = document.createElement('canvas'); cv.width = cv.height = 512; const k = cv.getContext('2d'), U = 512 / 9; let s = 11; const r = () => (s = (s * 16807) % 2147483647) / 2147483647;
  const lay = (x, y, w, h, C) => { k.save(); k.beginPath(); k.rect(x * U, y * U, w * U, h * U); k.clip(); for (let j = 0; j * 0.25 < h + 0.3; j++) for (let i = -1; i * 0.5 < w + 0.5; i++) { const v = 0.9 + r() * 0.2; k.fillStyle = `rgb(${C.map((q) => q * v | 0)})`; k.fillRect((x + i * 0.5 + (j % 2) * 0.25) * U, (y + j * 0.25) * U, 0.5 * U - 1.2, 0.25 * U - 1.2); } k.restore(); };
  k.fillStyle = '#77756c'; k.fillRect(0, 0, 512, 512);
  const A = pink ? [186, 168, 158] : [158, 164, 148], B = pink ? [150, 124, 114] : [134, 108, 98]; lay(0, 0, 9, 9, A); lay(0, 0, 9, 1.3, B); lay(0, 0, 1.3, 9, B); lay(3.4, 3.4, 3.5, 3.5, B); lay(4.2, 4.2, 1.9, 1.9, A);
  const t = new THREE.CanvasTexture(cv); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = anis; return t;
}

// SA の中の案内のパイロンと矢印看板（data.highway.guide = [始まり, 終わり, 左0/右1]、点の番号）。当たると倒れるだけで加算なし（yas 2026-12-27）
export function serviceGuides(c) {
  const L = []; for (const [a, b, sd] of c.hwy.guide || []) {
    const sg = sd ? 1 : -1, at = (i, o) => { const p = c.yawAt(i); return [c.px[i] + Math.cos(p) * sg * o, c.pz[i] - Math.sin(p) * sg * o]; };
    for (let i = a; i <= b; i += 2) L.push([...at(i, c.hw[i] + 0.5), undefined, 0, 0]);
    for (let i = a + 5; i <= b; i += 18) { const d = c.yawAt(Math.min(c.n - 1, i + 14)) - c.yawAt(i), t = Math.atan2(Math.sin(d), Math.cos(d)); L.push([...at(i, c.hw[i] + 1.4), undefined, t > 0.35 ? 1 : t < -0.35 ? 2 : 3, c.yawAt(i)]); } // 先の曲がりに合わせた矢印
  }
  return L;
}

export function buildService(c, g, { box, place, solid, on, glow }) {
  const D = c.data, all = [c, ...c.mates || []], surf = surfer(c), low = c.lowDetail, white = new Bag(), W = [0.93, 0.93, 0.92], red = [1, 1, 1], down = c.hwy.dir === 'down' ? c : c.mate, up = down === c ? c.mate : c;
  const pt = (x, z, h = 0.03) => [x, surf(x, z) + h, z];
  // ---- 路面の白：白線・ゼブラ・矢印 ----
  const line = (P, w, col = W) => { for (let k = 0; k + 1 < P.length; k++) { const [a, b] = P[k], [d, e] = P[k + 1], L = Math.hypot(d - a, e - b) || 1, x = -(e - b) / L * w / 2, z = (d - a) / L * w / 2; white.quad(pt(a - x, b - z), pt(a + x, b + z), pt(d + x, e + z), pt(d - x, e - z), col); } };
  for (const [k, w, ...q] of D.paint || []) { const P = []; for (let i = 0; i + 1 < q.length; i += 2) P.push([q[i], q[i + 1]]); if (k) white.quad(...P.map(([x, z]) => pt(x, z)), W); else line(P, w); }
  const arrow = (R, i, o) => { if (i < 4 || i > R.n - 5) return; const p = on(R, i, o, 0), y = R.yawAt(i), q = (a, d) => { const x = p[0] + a * Math.cos(y) - d * Math.sin(y), z = p[2] - a * Math.sin(y) - d * Math.cos(y); return pt(x, z, 0.032); }; white.quad(q(-0.1, -2.5), q(0.1, -2.5), q(0.1, 0.4), q(-0.1, 0.4), W); white.tri(q(-0.5, 0.4), q(0.5, 0.4), q(0, 2.5), W); };
  for (const R of all) { // 合流・分かれ道の手前と先の、直進の矢印
    const L = R.hwy.lines, main = (i) => L[i][0] !== null; if (R.hwy.extra) { for (let i = 40; i < R.n - 20; i += 60) if (!main(i) && L[i][1] !== null && L[i][2] !== null) arrow(R, i, (L[i][1] + L[i][2]) / 2); continue; }
    const a0 = L.findIndex((q) => q[0] !== null); let a1 = R.n - 1; while (a1 > 0 && !main(a1)) a1--;
    for (const [i, s] of [[a0, -1], [a1, 1]]) for (const d of [6, 30, 54]) { arrow(R, i + s * d, 0); const j = i - s * d; if (main(j)) { arrow(R, j, L[j][1] + 1.75); if (d > 6) arrow(R, j, L[j][0] - 1.75); } }
  }
  // ---- ゼブラの上のポール（赤に白い反射の帯）と、黄緑の板 ----
  const bands = new Bag(), cyl = (x, z, y0, y1, r, col, B = solid, n = low ? 5 : 8) => { const y = surf(x, z); for (let k = 0; k < n; k++) { const a = k / n * 6.2832, b = (k + 1) / n * 6.2832, P = (t, h, q) => [x + Math.cos(t) * q, y + h, z + Math.sin(t) * q]; B.quad(P(a, y0, r), P(b, y0, r), P(b, y1, r), P(a, y1, r), tint(col, 0.88 + 0.12 * Math.cos(a))); } };
  const pole = (x, z) => { cyl(x, z, 0, 0.05, 0.12, 0xb5331c); cyl(x, z, 0, 0.8, 0.04, 0xe2482a); for (const h of [0.45, 0.62]) cyl(x, z, h, h + 0.08, 0.043, 0xf4f4f0, bands); };
  for (const [x, z, k] of D.poles || []) if (!k) pole(x, z); else { const f = place(x, surf(x, z), z, 0.4); for (const s of [-0.22, 0.22]) box(solid, f, s - 0.03, s + 0.03, 0, 1.25, -0.03, 0.03, 0xc6d61f); box(solid, f, -0.24, 0.24, 0.35, 1.25, -0.02, 0.02, 0xd7e524); box(solid, f, -0.1, 0.1, 0.5, 1.12, -0.03, 0.03, 0x20262a); }

  // ---- 本線：赤い帯と減速の白い四角（下り）、緑の防風ネット（上り）、吹付の法面 ----
  const rng = (R, L, f) => { const s0 = R.s[R.startIdx]; for (const [a, b] of L || []) f(R.idxAtS(a + s0), R.idxAtS(b + s0)); };
  const redB = new Bag(), net = new Bag(), shot = new Bag();
  rng(down, down.hwy.red, (a, b) => {
    const L = down.hwy.lines, P = (i, o, h = 0.022) => on(down, i, o, h);
    for (let i = a; i < b; i += 5) if (L[i][0] !== null) for (let j = i; j < i + 2; j++) { const [m, l, r] = L[j], [m2, l2, r2] = L[j + 1]; for (const [x, y, x2, y2] of [[Math.max(l, m - 3.5) + 0.15, m - 0.12, Math.max(l2, m2 - 3.5) + 0.15, m2 - 0.12], [m + 0.12, r - 0.15, m2 + 0.12, r2 - 0.15]]) redB.quad(P(j, x), P(j, y), P(j + 1, y2), P(j + 1, x2), red); }
    for (let i = a; i < b; i += 4) if (L[i][0] !== null) { const m = L[i][0]; for (const o of [m - 3.05, m - 0.45, m + 0.45, m + 3.0]) white.quad(P(i, o - 0.17, 0.034), P(i, o + 0.17, 0.034), P(i + 1, o + 0.17, 0.034), P(i + 1, o - 0.17, 0.034), W); }
    // 左の法面：緑がかった吹付と、上の白い縁・金網
    for (let i = a; i < b; i += 2) { // 地形の面に沿わせる
      const O = [1.9, 4, 6.5, 9, 12, 15], row = (j) => O.map((o) => { const p = on(down, j, -down.hw[j] - o, 0); return [p[0], Math.max(c.terrainRaw(p[0], p[2]) + 0.25, p[1] + (o < 3 ? -0.4 : -9)), p[2]]; }), p = row(i), q = row(i + 2);
      if (Math.max(p[5][1], q[5][1]) - p[0][1] < 3) continue;
      for (let k = 0; k < 5; k++) { const v = 0.94 + H1(i * 7 + k) * 0.09; shot.quad(p[k], q[k], q[k + 1], p[k + 1], tint(k < 1 ? 0x7f8f7c : H1(i + k * 13) < 0.25 ? 0x7f8570 : 0x728873, v)); }
      const u = p[5], w = q[5], T = (e, h) => [e[0], e[1] + h, e[2]]; solid.quad(T(u, 0), T(w, 0), T(w, 0.3), T(u, 0.3), tint(0xd9d8d0, 1)); const f = place(u[0], u[1], u[2], 0); box(solid, f, -0.04, 0.04, 0, 1.9, -0.04, 0.04, 0x9aa3a6); for (const h of [1, 1.85]) solid.quad(T(u, h), T(w, h), T(w, h + 0.04), T(u, h + 0.04), tint(0x9aa3a6, 1));
    }
    for (let i = a; i < b; i += 14) { const p = on(down, i, -down.hw[i] - 1.5, 0), f = place(p[0], p[1], p[2], down.yawAt(i)); box(solid, f, -0.4, 0.4, 1.1, 1.5, -0.03, 0.03, 0x24262a); box(bands, f, -0.32, -0.08, 1.15, 1.45, 0.02, 0.04, 0xf0b81e); box(bands, f, 0.06, 0.3, 1.15, 1.45, 0.02, 0.04, 0xf0b81e); box(solid, f, -0.04, 0.04, -0.3, 1.1, -0.03, 0.03, 0x9aa3a6); } // 黄と黒の矢羽根
  });
  rng(up, up.hwy.net, (a, b) => { // 左は低いコンクリートの壁の上に濃い緑のネット、中央側は薄い緑（写真）
    for (const sg of [-1, 1]) for (let i = a; i < b; i++) {
      if (up.kind[i] === 2) continue; const o = sg * (up.hw[i] + 1.15), o2 = sg * (up.hw[i + 1] + 1.15), p = on(up, i, o, 0), q = on(up, i + 1, o2, 0), T = (e, h) => [e[0], e[1] + h, e[2]], w = sg < 0 ? 0.75 : 0.3, h = sg < 0 ? 3.3 : 2.1;
      solid.quad(T(p, -0.6), T(q, -0.6), T(q, w), T(p, w), tint(0xb0aa9d, 1)); net.quad(T(p, w), T(q, w), T(q, h), T(p, h), tint(sg < 0 ? 0x0f9a4c : 0x6fae92, 0.95 + H1(i) * 0.1));
      if (i % 2 === 0) { const f = place(p[0], p[1], p[2], up.yawAt(i)); box(solid, f, -0.05, 0.05, 0, h + 0.1, -0.05, 0.05, sg < 0 ? 0x1d6b3f : 0x8fa39a); }
    }
  });

  // ---- 姨捨SA の本館：低い平屋。上の端にオレンジの帯、広場側は大きなガラス、下は桃色がかった壁、緑の張り出した玄関（写真）----
  const hall = (A, B, w, side, y) => { // A→B = 広場側の壁の下の端
    const L = Math.hypot(B[0] - A[0], B[1] - A[1]), f0 = place((A[0] + B[0]) / 2, y, (A[1] + B[1]) / 2, Math.atan2(B[0] - A[0], B[1] - A[1])), f = (a, b, d) => f0(a * side, b, d), H = L / 2, b = (...q) => box(solid, f, ...q);
    b(0, w, -1, 4, -H, H, 0xcfcac0); b(-0.06, 0.1, 0, 0.8, -H, H, 0xc39a8c); b(-0.03, 0.1, 0.8, 3.35, -H + 0.2, H - 0.2, 0x2f4a45); // 壁・腰壁・ガラス
    for (let d = -H; d <= H + 0.01; d += L / 24) b(-0.12, 0.1, 0.75, 3.4, d - 0.06, d + 0.06, 0xaab2b3); for (const h of [2.55, 3.35]) b(-0.1, 0.1, h, h + 0.1, -H, H, 0xaab2b3);
    b(-1.3, w + 0.5, 3.9, 4.15, -H - 0.6, H + 0.6, 0x8d918f); b(-1.35, w + 0.55, 4.15, 4.62, -H - 0.65, H + 0.65, 0xe0622a); b(-1.2, w + 0.4, 4.6, 4.7, -H - 0.5, H + 0.5, 0xdfe1df); // 軒とオレンジの帯、白い屋根
    const e = -L * 0.06; b(-2.6, 0, 0, 3.7, e - 3.3, e - 2.5, 0x6c9a86); b(-2.6, 0, 0, 3.7, e + 2.5, e + 3.3, 0x6c9a86); b(-2.8, 0, 3, 3.9, e - 3.4, e + 3.4, 0x6c9a86); b(-1.4, -1.3, 0, 3, e - 2.5, e + 2.5, 0x39514e); for (const d of [-1.25, 0, 1.25]) b(-1.45, -1.35, 0, 3, e + d - 0.04, e + d + 0.04, 0xc7cccb); // 玄関
    for (const d of [-0.36, -0.2, 0.2, 0.34]) { const v = 0.4 + 0; b(-1, -v, 0, 1.85, d * L - 0.5, d * L + 0.5, H1(d * 90 + L) < 0.5 ? 0xb8402f : 0xe6e8ea); } // 自動販売機
    for (const d of [-0.4, -0.15, 0.15, 0.4]) { const p = f(-1, 3.7, d * L); glow.push([p[0], p[1], p[2], y]); }
  };
  const flat = (P, y, h, wall, roof) => { // 平らな屋根の棟（四角の角4つ）
    const q = P.map(([x, z]) => [x, z]); for (let k = 0; k < 4; k++) { const a = q[k], b = q[(k + 1) % 4], V = (p, e) => [p[0], y + e, p[1]], M = (t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t]; solid.quad(V(a, -1), V(b, -1), V(b, h), V(a, h), tint(wall, k % 2 ? 0.93 : 1)); for (const [s, e] of [[0.08, 0.36], [0.42, 0.62], [0.68, 0.92]]) { const n = [(b[1] - a[1]), -(b[0] - a[0])], l = Math.hypot(...n) || 1, O = (p, e2) => { const cx = (q[0][0] + q[2][0]) / 2, cz = (q[0][1] + q[2][1]) / 2, sg = (a[0] - cx) * n[0] + (a[1] - cz) * n[1] > 0 ? 0.06 : -0.06; return [p[0] + n[0] / l * sg, y + e2, p[1] + n[1] / l * sg]; }; solid.quad(O(M(s), 1), O(M(e), 1), O(M(e), h * 0.65), O(M(s), h * 0.65), tint(0x2f4a45, 1)); } }
    solid.quad(...q.map((p) => [p[0], y + h, p[1]]), tint(roof, 1));
  };
  const drum = (x, z, y, r, h) => { const n = 14; for (let k = 0; k < n; k++) { const a = k / n * 6.2832, b = (k + 1) / n * 6.2832, P = (t, e, q = r) => [x + Math.cos(t) * q, y + e, z + Math.sin(t) * q]; solid.quad(P(a, -1), P(b, -1), P(b, h), P(a, h), tint(0xd8d4c8, 0.95 + 0.05 * Math.cos(a))); solid.quad(P(a, h * 0.55, r + 0.04), P(b, h * 0.55, r + 0.04), P(b, h * 0.85, r + 0.04), P(a, h * 0.85, r + 0.04), tint(0x3c5a58, 1)); solid.tri(P(a, h, r + 0.3), P(b, h, r + 0.3), [x, y + h + 1.1, z], tint(0x8fae9f, 0.94 + 0.06 * Math.cos(a))); } };
  const tent = (x, z, y, yaw, a, b) => { const f = place(x, y, z, yaw); for (const s of [-1, 1]) for (const t of [-1, 1]) box(solid, f, s * a - 0.05, s * a + 0.05, 0, 2.6, t * b - 0.05, t * b + 0.05, 0xc9cdcd); const V = [[-a, -b], [a, -b], [a, b], [-a, b]].map(([p, q]) => f(p, 2.6, q)), T = f(0, 3.9, 0); V.forEach((p, k) => { const q = V[(k + 1) % 4]; solid.tri(p, q, T, tint(0xf4f4f0, k % 2 ? 0.93 : 1)); solid.quad([p[0], p[1] - 0.3, p[2]], [q[0], q[1] - 0.3, q[2]], q, p, tint(0xf4f4f0, 0.97)); }); };
  const bench = (x, z, y, yaw) => { const f = place(x, y, z, yaw), s = 1.7; for (const e of [-1, 1]) { box(solid, f, -s, s, 0.38, 0.46, e * s - 0.3, e * s + 0.3, 0x8c6a4c); box(solid, f, e * s - 0.3, e * s + 0.3, 0.38, 0.46, -s, s, 0x8c6a4c); for (const d of [-1.4, -0.5, 0.5, 1.4]) { box(solid, f, d - 0.12, d + 0.12, 0, 0.38, e * s - 0.22, e * s + 0.22, 0x9a958a); box(solid, f, e * s - 0.22, e * s + 0.22, 0, 0.38, d - 0.12, d + 0.12, 0x9a958a); } } }; // 真ん中があいた四角いベンチ
  const lantern = (x, z, y) => { const f = place(x, y, z, 0); box(solid, f, -0.06, 0.06, 0, 4, -0.06, 0.06, 0x2a2c2e); box(solid, f, -0.6, 0.6, 3.7, 3.76, -0.03, 0.03, 0x2a2c2e); for (const s of [-0.6, 0.6]) { box(solid, f, s - 0.13, s + 0.13, 3.76, 4.15, -0.13, 0.13, 0xe9e4d2); box(solid, f, s - 0.18, s + 0.18, 4.15, 4.25, -0.18, 0.18, 0x2a2c2e); } glow.push([x, y + 3.95, z, y]); };
  const bush = (x, z, y, r) => { const n = 7; for (let k = 0; k < n; k++) { const a = k / n * 6.2832, b = (k + 1) / n * 6.2832, P = (t, h, q) => [x + Math.cos(t) * q * r, y + h * r, z + Math.sin(t) * q * r], G = tint(0x4f7040, 0.86 + 0.14 * Math.cos(a)); solid.quad(P(a, 0, 0.9), P(b, 0, 0.9), P(b, 0.6, 1), P(a, 0.6, 1), G); solid.tri(P(a, 0.6, 1), P(b, 0.6, 1), [x, y + r * 1.05, z], G); } };
  const plaza = (inner, outer, pink) => { // 縁石の線 inner と、奥の線 outer（同じ点の数）の間の舗装。道より 15cm 高い
    const B = new Bag(), a0 = Math.atan2(inner[inner.length - 1][0] - inner[0][0], inner[inner.length - 1][2] - inner[0][2]), uv = (p) => [(p[0] * Math.cos(a0) - p[2] * Math.sin(a0)) / 9, (p[0] * Math.sin(a0) + p[2] * Math.cos(a0)) / 9], N = 4, P = (i, t) => { const a = inner[i], b = outer[i]; return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t]; };
    for (let i = 0; i + 1 < inner.length; i++) {
      for (let k = 0; k < N; k++) { const q = [P(i, k / N), P(i + 1, k / N), P(i + 1, (k + 1) / N), P(i, (k + 1) / N)]; B.quad(...q, [1, 1, 1], ...q.map(uv)); }
      const a = inner[i], b = inner[i + 1], c0 = outer[i], d0 = outer[i + 1], K = (p, h) => [p[0], p[1] + h, p[2]], I = (p, o) => { const l = Math.hypot(o[0] - p[0], o[2] - p[2]) || 1; return [p[0] + (o[0] - p[0]) / l * 0.22, p[1] + 0.02, p[2] + (o[2] - p[2]) / l * 0.22]; };
      solid.quad(K(a, -0.5), K(b, -0.5), K(b, 0.02), K(a, 0.02), tint(0xb9b5a9, 0.92)); solid.quad(K(a, 0.02), K(b, 0.02), I(b, d0), I(a, c0), tint(0xc4c0b4, 1)); solid.quad(K(c0, -1.2), K(d0, -1.2), d0, c0, tint(0xa39f94, 0.9)); // 縁石と、奥のふち
    }
    const m = B.mesh(new THREE.MeshLambertMaterial({ map: plazaTex(c.anisotropy || 4, pink), vertexColors: true, ...DS })); m.castShadow = false; g.add(m);
  };
  // ゼブラの島：レンズ形の白い線の中に斜めの線
  const isle = (x, z, yaw, a, b) => { const f = place(x, 0, z, yaw), q = (u, v) => { const p = f(u, 0, v); return [p[0], p[2]]; }, w = (u) => b * Math.sqrt(Math.max(0, 1 - (u / a) ** 2)) ** 0.7, N = 8; for (const s of [-1, 1]) { const P = []; for (let k = 0; k <= N; k++) { const u = -a + 2 * a * k / N; P.push(q(u, s * w(u))); } line(P, 0.13); } for (let u = -a + 0.8; u < a - 0.3; u += 1.15) line([q(u - 0.35, -w(u) * 0.95), q(u + 0.35, w(u) * 0.95)], 0.36); };

  // ---- 下りSA ----
  {
    const R = down, A = [-116, -91], B = [-87, -44], inner = [], outer = [], C = [[-144.5, -106.1], [-135.5, -93], [-126.5, -79.7], [-117.6, -66.4], [-108.8, -53.1], [-99.9, -39.8], [-95.5, -33.2], [-91, -26.9], [-86.1, -21.7], [-80.6, -18.3]], O = [[-134, -122], [-124, -108], [-116, -91], [-101.5, -67.5], [-87, -44], [-80.5, -40.5], [-72, -27], [-62, -24]];
    const along = (L, t) => { const d = [0]; for (let k = 1; k < L.length; k++) d.push(d[k - 1] + Math.hypot(L[k][0] - L[k - 1][0], L[k][1] - L[k - 1][1])); let k = 1; while (k < L.length - 1 && d[k] < t * d[L.length - 1]) k++; const u = (t * d[L.length - 1] - d[k - 1]) / (d[k] - d[k - 1]); return [0, 1].map((e) => L[k - 1][e] + (L[k][e] - L[k - 1][e]) * u); };
    const yB = surf(-112, -57) + 0.15; // C = 広場の縁石、O = 広場の奥
    for (let k = 0; k <= 28; k++) { const p = along(C, k / 28), q = along(O, k / 28); inner.push([p[0], surf(p[0], p[1]) + 0.15, p[1]]); outer.push([q[0], yB, q[1]]); }
    if (c === down) for (let k = 0; k <= 72; k++) { const [x, z] = along(C, k / 72); c.posts.push([x + 0.6, z - 0.4, 0.85, yB + 1]); }
    plaza(inner, outer, false); hall(A, B, 16, 1, yB);
    flat([[-80.5, -40.5], [-68.5, -48], [-59, -32.5], [-71, -26]], yB, 4.6, 0xd9d5c9, 0x9db5a6); drum(-75, -25, yB, 3.3, 6.2); flat([[-100, -101], [-92, -106], [-85, -95], [-93, -90]], yB, 3.4, 0xd3cfc4, 0xe4e6e5);
    tent(-89.5, -25, yB, 0.56, 3, 2.6); for (const [x, z] of [[-123, -84], [-113, -68], [-103, -53]]) bench(x, z, yB, 0.56); for (const [x, z] of [[-129, -92], [-117, -74], [-105, -56], [-93, -38]]) lantern(x, z, yB);
    { const p = [-128.2, surf(-131.5, -86.4) + 0.15, -83.4], f = place(p[0], p[1], p[2], -2.55); box(solid, f, -0.05, 0.05, 0, 3.6, -0.05, 0.05, 0x8d9498); box(solid, f, -0.36, 0.36, 2.75, 3.6, 0.05, 0.08, 0x1f8a5b); box(solid, f, -0.12, 0.26, 3.1, 3.5, 0.08, 0.1, 0x2457a8); box(solid, f, -0.36, 0.36, 1.9, 2.55, 0.05, 0.08, 0xe4e6e2); }
    for (const [x, z, r] of [[-131, -118, 1.5], [-126, -122, 1.1], [-121, -117, 1.7], [-127, -112, 0.9], [-118, -124, 1.2]]) { const y = c.terrainRaw(x, z); const n = 6; for (let k = 0; k < n; k++) { const a = k / n * 6.28, b = (k + 1) / n * 6.28, P = (t, h, q) => [x + Math.cos(t) * q * r * (0.8 + H1(x + k) * 0), y + h * r, z + Math.sin(t) * q * r]; solid.quad(P(a, -0.4, 1.1), P(b, -0.4, 1.1), P(b, 0.6, 0.8), P(a, 0.6, 0.8), tint(0x9a958a, 0.8 + 0.2 * H1(k + x))); solid.tri(P(a, 0.6, 0.8), P(b, 0.6, 0.8), [x, y + r * 0.95, z], tint(0xaaa59a, 0.9)); } } // 石の広場
    for (const [x, z] of [[-139, -124], [-133, -130], [-112, -112], [-106, -108]]) bush(x, z, c.terrainRaw(x, z) + 0.1, 1.1);
    const yaw = 0.35; isle(-156, -112, -0.95, 13, 3.4); isle(-163.6, -92.5, -0.98, 14, 2.9); // 入口の細長い2つ
    for (const [x, z, a = 5.5] of [[-113, -33], [-107, -24], [-96, -6], [-116, -9], [-73, 0], [-51, 0]]) isle(x, z, yaw, a, 2.3);
    // スタートの後ろ：下をくぐってくる道の口（コンクリートの枠）
    { const p = on(R, 1, 0, 0), f = place(p[0], p[1], p[2], R.yawAt(1)); box(solid, f, -8, -4.4, -1, 5.6, 0.3, 7, 0xb4b0a4); box(solid, f, 4.4, 8, -1, 5.6, 0.3, 7, 0xb4b0a4); box(solid, f, -8, 8, 4.7, 6, 0.3, 7, 0xb4b0a4); box(solid, f, -4.4, 4.4, -0.5, 4.7, 1.5, 1.7, 0x101214); box(solid, f, -8.2, 8.2, 6, 6.35, 0.1, 7.2, 0xc4c0b4); }
  }
  // ---- 上りSA（建物の見た目は、下りと同じ造りとした [推]）----
  {
    const y = surf(52, -140), I = [[33, -176], [38, -166], [46, -150], [55, -133], [64, -116], [72, -100], [77, -88], [84, -78], [96, -75]], Q = [[52, -180], [55, -170], [57, -163], [66, -145], [77, -122], [81, -114], [88, -108], [98, -100], [106, -84]], P = [[], []];
    [I, Q].forEach((L, j) => { for (let k = 0; k + 1 < L.length; k++) for (let u = 0; u < 4; u++) P[j].push([L[k][0] + (L[k + 1][0] - L[k][0]) * u / 4, L[k][1] + (L[k + 1][1] - L[k][1]) * u / 4]); P[j].push(L[L.length - 1]); });
    const yq = y + 0.15; plaza(P[0].map(([x, z]) => [x, surf(x, z) + 0.15, z]), P[1].map(([x, z]) => [x, yq, z]), true); hall([56.5, -164], [80.5, -115], 16, 1, yq);
    if (c === up) for (const [x, z] of P[0]) for (const e of [0, 1.2, 2.4]) c.posts.push([x + 0.9 + e * 0.45, z + e * 0.85, 0.85, y + 1]);
    flat([[86, -110], [101, -117], [108, -101], [93, -95]], yq, 5, 0xd9d5c9, 0x9db5a6); drum(92, -96, yq, 3.3, 6.4); tent(78, -96, yq, 0.5, 3, 2.6); flat([[79, -166], [86, -170], [91, -160], [84, -156]], yq, 3.4, 0xd3cfc4, 0xe4e6e5);
    for (const [x, z] of [[50, -158], [60, -139], [69, -121]]) bench(x, z, yq, 0.45); for (const [x, z] of [[44, -165], [54, -147], [64, -128], [74, -108], [88, -84]]) lantern(x, z, yq); for (const [x, z] of [[50, -152], [54, -147.5], [56, -143]]) bush(x, z, yq, 1);
    for (const [x, z, a = 5.5, w = 0.35] of [[9, -162], [29, -162], [31, -119], [56, -105], [61, -95], [50, -79], [70, -77], [59, -67], [76, -66], [90, -66]]) isle(x, z, w, a, 2.2);
  }
  // ---- 路面の大きな文字（下りの道の上。data.highway.letter = [点の番号, 右へ m, 行（遠い順）…]）----
  for (const [i, o, ...T] of down.hwy.letter || []) {
    const H = 256, cv = document.createElement('canvas'); cv.width = 320; cv.height = H * T.length; const k = cv.getContext('2d'); k.fillStyle = '#eeeeea'; k.textAlign = 'center'; k.textBaseline = 'middle'; T.forEach((t, j) => { k.save(); k.translate(160, H * (j + 0.5)); k.scale(1, t.length > 1 ? 1.5 : 1.1); k.font = `bold ${t.length > 1 ? 130 : 190}px sans-serif`; k.fillText(t, 0, 0, 300); k.restore(); });
    const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = c.anisotropy || 4;
    const B = new Bag(), L = T.length * 2.9, w = 1.5, p = on(down, i, o, 0), y = down.yawAt(i), q = (a, d) => pt(p[0] + a * Math.cos(y) - d * Math.sin(y), p[2] - a * Math.sin(y) - d * Math.cos(y), 0.036), N = 6, M = 2;
    for (let e = 0; e < N; e++) for (let j = 0; j < M; j++) { const a0 = -w + 2 * w * j / M, a1 = -w + 2 * w * (j + 1) / M, d0 = -L / 2 + L * e / N, d1 = -L / 2 + L * (e + 1) / N; B.quad(q(a0, d0), q(a1, d0), q(a1, d1), q(a0, d1), [1, 1, 1], [j / M, e / N], [(j + 1) / M, e / N], [(j + 1) / M, (e + 1) / N], [j / M, (e + 1) / N]); }
    const m = B.mesh(retro(new THREE.MeshBasicMaterial({ map: t, alphaTest: 0.4, vertexColors: true, ...DS }))); m.castShadow = false; g.add(m); c.lineMats.push(m.material);
  }
  // ---- 更埴IC：料金所の前後のコンクリート舗装、ETC の車線の青い矢印、中央のポール、管理棟への赤い歩道、細長い車庫 ----
  {
    const slab = new Bag(), at = (x, z, h) => pt(x, z, h), X = [3061, 3065, 3069.5, 3074, 3078, 3081.5, 3085.5, 3089.5, 3094, 3099, 3104, 3109, 3113], Z = []; for (let z = -6020; z <= -5950; z += 5) Z.push(z);
    for (let j = 0; j + 1 < Z.length; j++) for (let i = 0; i + 1 < X.length; i++) { const e = 0.03, C = tint(0xa9a69b, 0.94 + H1(i * 17 + j * 5) * 0.09), x = (u) => X[i] + e + (X[i + 1] - X[i] - 2 * e) * u, z = (u) => Z[j] + e + (Z[j + 1] - Z[j] - 2 * e) * u;
      for (let a = 0; a < 1; a += 0.5) for (let b = 0; b < 1; b += 0.5) slab.quad(at(x(a), z(b), 0.024), at(x(a + 0.5), z(b), 0.024), at(x(a + 0.5), z(b + 0.5), 0.024), at(x(a), z(b + 0.5), 0.024), C); } // 道の傾きに沿うよう、1枚を4つに分ける
    const m = slab.mesh(new THREE.MeshLambertMaterial({ vertexColors: true, ...DS })); m.castShadow = false; g.add(m);
    const blue = tint(0x7fb2d8, 1), dn = down.hwy.gate, i = down.idxAtS(dn + down.s[down.startIdx]), j = up.idxAtS(up.hwy.gate + up.s[up.startIdx]);
    const chev = (x, z, s) => { const w = 1.05; for (const e of [-1, 1]) white.quad(pt(x + e * w, z - s * 0.9, 0.045), pt(x + e * w, z - s * 0.1, 0.045), pt(x, z + s * 0.9, 0.045), pt(x, z + s * 0.1, 0.045), blue); }; // s = 進む向き（z）
    for (let k = 0; k < 8; k++) { chev(down.px[i], -6033 + k * 3.6, 1); chev(down.px[i] + 13, -6033 + k * 3.6, 1); chev(up.px[j], -5944 + k * 3.6 - 0, -1); }
    for (let z = -6098; z < -5925; z += 4) if (z < -6016 || z > -5966) pole(3079.2, z);
    for (let z = -6004; z < -5956; z += 4) solid.quad(pt(3118, z, 0.12), pt(3121, z, 0.12), pt(3121, z + 4, 0.12), pt(3118, z + 4, 0.12), tint(0x9c5a4c, 1));
    for (let k = 0; k < 6; k++) lantern(3116, -6003 + k * 9, surf(3116, -6003 + k * 9));
  }
  const add = (B, m, sh = false) => { if (B.p.length) { const q = B.mesh(m); q.castShadow = sh; g.add(q); } };
  const wm = retro(new THREE.MeshBasicMaterial({ vertexColors: true, ...DS })); add(white, wm); (c.lineMats ||= []).push(wm);
  add(bands, retro(new THREE.MeshBasicMaterial({ vertexColors: true, ...DS }), 4)); c.lineMats.push(g.children[g.children.length - 1].material);
  add(redB, new THREE.MeshLambertMaterial({ color: 0xa04a38, vertexColors: true, ...DS })); add(shot, new THREE.MeshLambertMaterial({ vertexColors: true, flatShading: true, ...DS })); add(net, new THREE.MeshLambertMaterial({ vertexColors: true, ...DS }), true);
}
