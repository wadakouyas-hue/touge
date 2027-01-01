// エアロ（v0.190、yas 2027-01-02「フロント・サイド・リア・ウイングに分けて」）：フロントリップ・サイドスカート・リアアンダー・ウイングの形と、純正の羽を外す所
//   車ごとの数字は持たず、車体の面に線を当てて沿わせる（dressup.js の Surf）。走りへの効きは driveparts.js、種類と説明は dressparts.js。寸法はすべて [推]
import * as THREE from 'three';
import { STOCK_WING } from './stockwing.js';

// 純正の羽を3Dモデルから外す。表（stockwing.js）の箱にちょうど入る、つながった面のかたまりだけを除く。戻り値 = 元に戻す関数（羽の無い車は null）
export function dropWing(g, spec) {
  const X = STOCK_WING[spec.id]; if (!X) return null;
  const inv = [], lim = [0, 2, 4].map((k) => [Math.min(...X.map((b) => b[k])) / 1000 - 0.02, Math.max(...X.map((b) => b[k + 1])) / 1000 + 0.02]), undo = [], meshes = []; lim[0][0] = -1;
  g.traverse((o) => { if (o.isMesh && o.userData.mat && o.userData.mat !== 'glass') meshes.push(o); });
  for (const o of meshes) {
    const old = o.geometry, e = old.index ? old.toNonIndexed() : old, P = e.attributes.position.array, N = P.length / 9, up = [], at = new Map(), T = [], f = (i) => { while (up[i] !== i) i = up[i] = up[up[i]]; return i; }; inv.length = 0;
    const key = (k) => { const s = `${Math.round(P[k] * 1e4)},${Math.round(P[k + 1] * 1e4)},${Math.round(P[k + 2] * 1e4)}`; let q = at.get(s); if (q === undefined) { at.set(s, q = up.length); up.push(q); } return q; };
    for (let t = 0; t < N; t++) { let near = false; for (let k = t * 9; k < t * 9 + 9 && !near; k += 3) near = Math.abs(P[k]) < lim[0][1] && P[k + 1] > lim[1][0] && P[k + 1] < lim[1][1] && P[k + 2] > lim[2][0] && P[k + 2] < lim[2][1]; if (!near) continue;
      const a = key(t * 9), b = key(t * 9 + 3), c = key(t * 9 + 6); up[f(a)] = f(b); up[f(b)] = f(c); T.push([t, a]); }
    if (!T.length) continue;
    const C = new Map(); for (const [t, a] of T) { const r = f(a); let c = C.get(r); if (!c) C.set(r, c = [9, -9, 9, -9, 9, -9, 0]); for (let k = t * 9; k < t * 9 + 9; k += 3) { const x = P[k]; if (x > 0.0005) c[6] |= 1; if (x < -0.0005) c[6] |= 2; [Math.abs(x), P[k + 1], P[k + 2]].forEach((v, i) => { c[i * 2] = Math.min(c[i * 2], v); c[i * 2 + 1] = Math.max(c[i * 2 + 1], v); }); } }
    const hit = (c) => X.some((b) => [0, 1, 2].every((i) => c[i * 2] * 1000 >= b[i * 2] - 0.6 && c[i * 2 + 1] * 1000 <= b[i * 2 + 1] + 0.6) && (c[1] - c[0]) * 1000 > (b[1] - Math.max(0, b[0])) * 0.8 && (c[5] - c[4]) * 1000 > (b[5] - b[4]) * 0.6);
    const gone = new Set(T.filter(([, a]) => hit(C.get(f(a)))).map(([t]) => t)); if (!gone.size) continue;
    const K = new Float32Array((N - gone.size) * 9); let n = 0; for (let t = 0; t < N; t++) if (!gone.has(t)) { K.set(P.subarray(t * 9, t * 9 + 9), n); n += 9; }
    const q = new THREE.BufferGeometry(); q.setAttribute('position', new THREE.BufferAttribute(K, 3)); q.computeVertexNormals(); o.geometry = q; undo.push(() => { o.geometry = old; q.dispose(); });
  }
  return () => undo.forEach((f) => f());
}

// 断面（点の並び）を順につなぐ。両端はふたをする。閉じた形の外向きは、断面の真ん中から見て決める
function loft(B, mat, R) {
  const mid = (r) => [0, 1, 2].map((k) => r.reduce((a, q) => a + q[k], 0) / r.length), n = R[0].length;
  for (let i = 0; i < R.length - 1; i++) { const a = mid(R[i]), b = mid(R[i + 1]), m = a.map((v, k) => (v + b[k]) / 2); for (let k = 0; k < n; k++) { const q = [R[i][k], R[i][(k + 1) % n], R[i + 1][(k + 1) % n], R[i + 1][k]]; B.quad(mat, ...q, [0, 1, 2].map((j) => (q[0][j] + q[1][j] + q[2][j] + q[3][j]) / 4 - m[j])); } }
  for (const [r, o] of [[R[0], R[1]], [R.at(-1), R.at(-2)]]) { const a = mid(r), b = mid(o), d = a.map((v, k) => v - b[k]); for (let k = 1; k < n - 1; k++) B.tri(mat, r[0], r[k], r[k + 1], d); }
}
const med = (L) => [...L].sort((a, b) => a - b)[L.length >> 1];
const smooth = (L) => L.map((v, i) => (L[Math.max(0, i - 1)] + 2 * v + L[Math.min(L.length - 1, i + 1)]) / 4);

// S = 車体の面、B = 部品をためる箱
export function buildAero(S, B, spec, p) {
  const W = spec.width, L = spec.length, wb = spec.wheelbase / 2, front = -(wb + (spec.frontOverhang ?? 0.86)), rear = front + L, on = (k) => p[k] && p[k] !== 'stock';
  const low = (x, z) => S.hit(1, -1, x, z)?.[0], top = (x, z) => S.top(x, z)?.[0] ?? 0;
  // バンパーのいちばん下の形。e = -1 前、+1 後ろ。戻り値 = [[x, 端の z], …] と下の高さ
  const edge = (e, k) => { const N = 20, E = e < 0 ? front : rear, pts = [];
    const lo = Math.max(0.1, Math.min(0.55, med([0, 0.12, 0.2, 0.3].flatMap((x) => [0.1, 0.18, 0.26].map((d) => low(x, E - e * d) ?? 0.2)))));
    for (let i = 0; i <= N; i++) { const x = (i / N - 0.5) * W * k; let z = null; for (const d of [0.05, 0.09, 0.14, 0.2]) { const h = (e < 0 ? S.front(x, lo + d) : S.back(x, lo + d))?.[0]; if (h !== undefined && (z === null || (h - z) * e > 0)) z = h; } if (z !== null && Math.abs(z - E) < 0.75) pts.push([x, z]); }
    const far = e * Math.max(...pts.map((q) => q[1] * e)); let P = pts.filter((q) => Math.abs(q[1] - far) < 0.42); const z = smooth(P.map((q) => q[1])); P = P.map((q, i) => [q[0], e > 0 ? Math.max(z[i], q[1]) : Math.min(z[i], q[1])]); return [P, lo]; };

  if (on('lip')) { const big = p.lip === 'big', [P, lo] = edge(-1, 0.96), o = big ? 0.085 : 0.035, n = P.length - 1;
    if (n > 4) {
      // 薄い板を、バンパーの下の端に沿わせて前へ出す。両端は少し上げる
      loft(B, big ? 'dark' : 'paint', P.map(([x, z], i) => { const t = Math.abs(2 * i / n - 1), y = lo + (big ? 0.0 : 0.022 * t ** 6); return [[x * 1.01, y - 0.016, z - o], [x * 1.01, y + 0.012, z - o], [x, y + (big ? 0.022 : 0.075), z + 0.03], [x, y - 0.016, z + 0.3]]; }));
      if (!big) loft(B, 'dark', P.map(([x, z]) => [[x * 1.012, lo - 0.03, z - o - 0.008], [x * 1.012, lo - 0.015, z - o - 0.008], [x, lo - 0.015, z + 0.2], [x, lo - 0.03, z + 0.2]]));
      else { // 板をつる棒と、角の小さな羽（左右2枚ずつ）
        for (const s of [-1, 1]) { const q = P.reduce((a, b) => (Math.abs(b[0] - s * W * 0.2) < Math.abs(a[0] - s * W * 0.2) ? b : a)), h = S.front(q[0], lo + 0.2)?.[0]; if (h) B.tube('metal', [[q[0], lo + 0.005, q[1] - o + 0.02], [q[0], lo + 0.2, h + 0.01]], 0.006, 6);
          for (const [y, l] of [[lo + 0.13, 0.17], [lo + 0.25, 0.14]]) { const R = []; for (let i = 0; i <= 4; i++) { const z = front + 0.2 + l * 1.3 * i / 4, x = S.side(s, y + 0.05 * i / 4, z)?.[0]; if (x !== undefined && Math.abs(x) > W * 0.33) { const yy = y + 0.06 * i / 4, w = 0.03 + 0.04 * i / 4; R.push([[x - s * 0.02, yy, z], [x + s * w, yy + 0.004, z], [x + s * w, yy + 0.014, z], [x - s * 0.02, yy + 0.012, z]]); } } if (R.length > 2) loft(B, 'dark', R); } } }
    } }

  if (on('skirt')) { const big = p.skirt === 'big', a = -wb + spec.tireRadius + 0.085, b = wb - (spec.tireRadiusR || spec.tireRadius) - 0.085, n = 12;
    for (const s of [-1, 1]) { const Q = []; for (let i = 0; i <= n; i++) { const z = a + (b - a) * i / n; for (let y = 0.1; y < 0.75; y += 0.015) { const h = S.side(s, y, z); if (h && Math.abs(h[0]) > W * 0.37) { Q.push([z, y, Math.abs(h[0])]); break; } } } if (Q.length < 6) continue;
      const lo = med(Q.map((q) => q[1])), at = (z, y) => Math.abs(S.side(s, y, z)?.[0] ?? 0), X = smooth(Q.map(([z]) => Math.max(at(z, lo + 0.03), at(z, lo + 0.08), W * 0.4))), up = Q.map(([z], i) => { const x = at(z, lo + 0.13); return x > W * 0.4 ? x : X[i]; }), o = big ? 0.075 : 0.028, m = Q.length - 1;
      loft(B, big ? 'dark' : 'paint', Q.map(([z], i) => { const e = o * (i === 0 ? 0.55 : 1) * (big ? 0.8 + 0.2 * i / m : 1), x = X[i]; return [[s * (x - 0.05), lo - 0.03, z], [s * (x + e), lo - 0.03, z], [s * (x + e), lo + (big ? -0.012 : 0.035), z], [s * (Math.max(up[i], x) + 0.004), lo + (big ? 0.02 : 0.125), z], [s * (x - 0.05), lo + (big ? 0.02 : 0.125), z]]; }));
      if (!big) loft(B, 'dark', Q.map(([z], i) => [[s * (X[i] - 0.05), lo - 0.045, z], [s * (X[i] + o + 0.008), lo - 0.045, z], [s * (X[i] + o + 0.008), lo - 0.028, z], [s * (X[i] - 0.05), lo - 0.028, z]]));
      else { const z1 = Q.at(-1)[0], x = X.at(-1) + o - 0.008, F = (d) => [[s * (x + d), lo - 0.028, z1 - 0.3], [s * (x + d), lo + 0.005, z1 - 0.28], [s * (x + d), lo + 0.13, z1 - 0.05], [s * (x + d), lo + 0.13, z1], [s * (x + d), lo - 0.028, z1]]; loft(B, 'dark', [F(0), F(0.009)]); } } }

  if (on('under')) { const big = p.under === 'big', [P, lo] = edge(1, 0.94), n = P.length - 1;
    if (n > 4) {
      if (!big) { loft(B, 'paint', P.map(([x, z], i) => { const t = Math.abs(2 * i / n - 1), y = lo + 0.02 * t ** 6; return [[x * 1.01, y - 0.02, z + 0.035], [x * 1.01, y + 0.025, z + 0.035], [x, y + 0.085, z - 0.03], [x, y - 0.02, z - 0.2]]; }));
        loft(B, 'dark', P.map(([x, z]) => [[x * 1.012, lo - 0.036, z + 0.044], [x * 1.012, lo - 0.019, z + 0.044], [x, lo - 0.019, z - 0.18], [x, lo - 0.036, z - 0.18]])); }
      else { // 後ろへ上がる底の板と、縦の板。板の後ろ端は、バンパーの面に沿わせる
        const C = P.filter((q) => Math.abs(q[0]) < W * 0.34), y1 = lo + 0.1; loft(B, 'dark', C.map(([x, z]) => [[x, lo - 0.05, z - 0.42], [x, lo - 0.03, z - 0.42], [x, y1, z + 0.055], [x, y1 - 0.016, z + 0.06]]));
        for (let i = 0; i < 6; i++) { const x = W * 0.33 * (i / 2.5 - 1), z = C.reduce((a, b) => (Math.abs(b[0] - x) < Math.abs(a[0] - x) ? b : a))[1], F = (d) => [[x + d, lo - 0.055, z - 0.4], [x + d, y1, z - 0.02], [x + d, y1, z + 0.075], [x + d, lo - 0.055, z + 0.05]]; loft(B, 'dark', [F(-0.005), F(0.005)]); }
        for (const s of [-1, 1]) { const Q = P.filter((q) => q[0] * s > W * 0.32); if (Q.length > 1) loft(B, 'dark', Q.map(([x, z]) => [[x * 1.01, lo - 0.025, z + 0.045], [x * 1.01, lo - 0.005, z + 0.045], [x, lo + 0.03, z - 0.02], [x, lo - 0.025, z - 0.15]])); } } } }

  if (on('wing') && p.wing !== 'none') {
    // 付ける所：荷室のふたの後ろ端（セダン・クーペ）か、屋根の後ろ端（箱形の車）
    const H = Array.from({ length: 60 }, (_, i) => rear - 0.04 - i * 0.025).map((z) => [z, top(0.22, z)]), roof = Math.max(...Array.from({ length: 20 }, (_, i) => top(0.22, front + L * (0.4 + i * 0.025))));
    const e = H.find((q) => q[1] > roof * 0.9), far = H.find((q) => q[1] > roof * 0.77), hatch = e && rear - e[0] < 0.75 && far[0] - e[0] < 0.42, // 屋根からなだらかに下がる車は、後ろの端に付ける
       zr = hatch ? e[0] : (H.find((q) => q[1] > roof * 0.6) || H[4])[0], yr = Math.max(top(0.22, zr), top(0.22, zr - 0.06));
    if (p.wing === 'duck' || p.wing === 'duck2') { const big = p.wing === 'duck2', k = hatch ? 0.66 : 0.78, n = 16, R = [];
      for (let i = 0; i <= n; i++) { const x = (i / n - 0.5) * W * k, t = Math.abs(2 * i / n - 1), y0 = top(x, zr - 0.18); if (!y0) continue;
        let z = zr + 0.06; while (z > zr - 0.3 && (top(x, z) < top(x, z - 0.05) - 0.03 || top(x, z) < y0 - 0.1)) z -= 0.01; if (top(x, z) < y0 - 0.1) continue; const y = top(x, z), f = 1 - 0.55 * t ** 4; // その横の位置での、面の後ろ端
        if (hatch) { const d = (big ? 0.25 : 0.12) * f, a = Math.max(0.05, z - (zr - 0.3)), sl = Math.max(-0.25, Math.min(0.05, (y - top(x, z - 0.15)) / 0.15)), ye = y + sl * d + (big ? 0.035 : 0.012); R.push([[x, top(x, z - 0.1) - 0.006, z - 0.1], [x, top(x, z - 0.04) + 0.014, z - 0.04], [x, ye + 0.008, z + d], [x, ye - 0.016, z + d], [x, y - 0.05, z - 0.01]]); }
        else { const h = (big ? 0.1 : 0.04) * f, c = big ? 0.19 : 0.11; R.push([[x, top(x, z - c) - 0.006, z - c], [x, y + h * 0.45, z - c * 0.45], [x, y + h, z + (big ? 0.03 : 0.012)], [x, y + h - 0.014, z + (big ? 0.034 : 0.016)], [x, y - 0.03, z - 0.002]]); } }
      if (R.length > 4) loft(B, 'paint', R);
    } else { const big = p.wing === 'big', w = big ? W * 0.9 : W * 0.74, c = big ? 0.27 : 0.17, h = big ? (hatch ? 0.18 : 0.28) : hatch ? 0.09 : 0.125, zc = zr - (hatch ? 0.02 : big ? 0.1 : 0.07), mat = big ? 'dark' : 'paint', y = yr + h, rise = big ? 0.055 : 0.022, th = big ? 0.03 : 0.024, n = big ? 2 : 8;
      // 板：横から見ると前が丸く、後ろが上がる。小さい物は両端が少し下がる
      loft(B, mat, Array.from({ length: n + 1 }, (_, i) => { const x = (i / n - 0.5) * w, t = Math.abs(2 * i / n - 1), d = big ? 0 : 0.03 * t ** 3; return [[x, y - d, zc - c / 2], [x, y + th * 0.9 - d, zc - c * 0.36], [x, y + th + rise * 0.4 - d, zc], [x, y + rise + th * 0.4 - d, zc + c / 2], [x, y + rise - d, zc + c / 2], [x, y + rise * 0.15 - d, zc - c * 0.05]]; }));
      let px = big ? W * 0.27 : W * 0.3; while (px > W * 0.16 && top(px, zc + 0.05) < yr - 0.04) px -= 0.02; // 足は、面が下がり始める手前に立てる
      for (const s of [-1, 1]) { const x = s * px, l = big ? 0.13 : 0.1, yb = Math.max(yr - (hatch ? 0.02 : 0.06), Math.min(top(x, zc - l / 2), top(x, zc + l / 2) || yr, yr)) - 0.02, F = (d) => [[x + d, yb, zc - l * 0.75], [x + d, y + 0.01, zc - l * 0.4], [x + d, y + 0.012, zc + l * 0.5], [x + d, yb, zc + l * 0.35]]; loft(B, big ? 'dark' : 'paint', [F(-0.01), F(0.01)]);
        if (big) { const q = s * w / 2, G = (d) => [[q + d, y - 0.055, zc - c / 2 - 0.02], [q + d, y + 0.065, zc - c / 2], [q + d, y + 0.1, zc + c / 2 + 0.04], [q + d, y - 0.055, zc + c / 2 + 0.03]]; loft(B, 'dark', [G(-0.007), G(0.007)]); } } }
  }
}
