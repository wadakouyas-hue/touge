// 乗鞍エコーライン（v0.156、yas の写真20枚 2026-12-30、data.echo・data.spur）：走れる枝道と、境のパイロン、擁壁の柱、ロープの柵、車止め、落下よけの屋根など
// 枝道の舗装だけは車が走れる。ほかは見た目だけで、当たり判定はなし。寸法と範囲は [推]
import * as THREE from 'three';
import { Bag, tint } from './usui.js';
import { retro } from './headbeam.js';

const DS = { side: THREE.DoubleSide }, clamp = (v, a, b) => Math.max(a, Math.min(b, v)), smooth = (t) => { t = clamp(t, 0, 1); return t * t * (3 - 2 * t); };

// ---------- 枝道：data.spur = [0 舗装／1 砂利, 幅, 口の測点, x,z, …]（口から外へ）。高さは道の端から始めて、約14m で地形へなじませる ----------
export function setupSpurs(c) {
  const S0 = c.s[c.startIdx];
  c.spurs = c.data.spur.map(([k, w, s, ...q]) => {
    const i = c.idxAtS(S0 + s), y = c.yawAt(i), rx = Math.cos(y), rz = -Math.sin(y), sg = Math.sign((q[0] - c.px[i]) * rx + (q[1] - c.pz[i]) * rz) || 1;
    const o0 = c.hw[i] + Math.max(0, c.apron?.[sg > 0 ? 1 : 0][i] || 0), P = [[c.px[i] + rx * sg * (o0 - 0.3), c.pz[i] + rz * sg * (o0 - 0.3)]], y0 = c.py[i] + c.cross(sg * c.hw[i], i);
    for (let j = 0; j + 1 < q.length; j += 2) if ((q[j] - c.px[i]) * rx * sg + (q[j + 1] - c.pz[i]) * rz * sg > o0 + 1.2) P.push([q[j], q[j + 1]]);
    const L = [0]; for (let j = 1; j < P.length; j++) L.push(L[j - 1] + Math.hypot(P[j][0] - P[j - 1][0], P[j][1] - P[j - 1][1]));
    const N = P.map((p, j) => { const a = P[Math.max(0, j - 1)], b = P[Math.min(P.length - 1, j + 1)], l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1; return [-(b[1] - a[1]) / l, (b[0] - a[0]) / l]; });
    const h = L.map((d) => w / 2 + 1.8 * (1 - smooth(d / 5))); // 口は角を丸くして広い
    let Y = P.map((p, j) => { const t = Math.max(...[-1, 0, 1].map((e) => c.terrainRaw(p[0] + N[j][0] * h[j] * e, p[1] + N[j][1] * h[j] * e))) + 0.12, u = smooth((L[j] - 1) / 13); return j ? Math.max(t, y0 + (t - y0) * u) : y0; });
    Y = Y.map((v, j) => j && j + 1 < Y.length ? (Y[j - 1] + v * 2 + Y[j + 1]) / 4 : v);
    const xs = P.map((p) => p[0]), zs = P.map((p) => p[1]), cx = (Math.min(...xs) + Math.max(...xs)) / 2, cz = (Math.min(...zs) + Math.max(...zs)) / 2;
    return { k, w, i, sg, o0, P, L, N, h, Y, cx, cz, R: Math.max(...P.map((p) => Math.hypot(p[0] - cx, p[1] - cz))) + w };
  }).filter((q) => q.P.length > 3);
  // 40m のマスごとに、近くの枝道だけを覚えておく（枝道が100本あっても、調べるのは数本）
  c.spurGrid = new Map(); for (const p of c.spurs) for (let a = Math.floor((p.cx - p.R) / 40); a <= Math.floor((p.cx + p.R) / 40); a++) for (let b = Math.floor((p.cz - p.R) / 40); b <= Math.floor((p.cz + p.R) / 40); b++) { const k = a * 4096 + b; if (!c.spurGrid.has(k)) c.spurGrid.set(k, []); c.spurGrid.get(k).push(p); }
}
// 枝道の上なら q に高さと路面の種類を入れて true。tr = 元の地形の高さ
export function spurAt(c, x, z, tr, q) {
  const near = c.spurGrid.get(Math.floor(x / 40) * 4096 + Math.floor(z / 40)); if (!near) return false;
  for (const p of near) {
    if ((x - p.cx) ** 2 + (z - p.cz) ** 2 > p.R * p.R) continue;
    let bd = 1e9, bj = 0, bt = 0; for (let j = 0; j + 1 < p.P.length; j++) { const [ax, az] = p.P[j], dx = p.P[j + 1][0] - ax, dz = p.P[j + 1][1] - az, t = clamp(((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz || 1e-9), 0, 1), d = Math.hypot(ax + dx * t - x, az + dz * t - z); if (d < bd) { bd = d; bj = j; bt = t; } }
    const hw = p.h[bj] + (p.h[bj + 1] - p.h[bj]) * bt, y = p.Y[bj] + (p.Y[bj + 1] - p.Y[bj]) * bt; if (bd > hw + 0.9) continue;
    const u = Math.max(0, (bd - hw) / 0.9); q.h = y + (tr - y) * u * u; q.surfKey = u > 0 || p.k ? 'gravel' : 'asphalt'; return true;
  }
  return false;
}
// 口を横切るパイロンの列（コースとの境）
export function spurGuides(c) {
  const L = [];
  for (const p of c.spurs) {
    const y = c.yawAt(p.i), fx = -Math.sin(y), fz = -Math.cos(y), W = p.h[0] + 0.9, n = Math.ceil(W * 2 / 1.15);
    for (let k = 0; k <= n; k++) { // 道の線に沿わせ、端から 0.85m 外（駐車場の中の口は、その端）
      const u = -W + W * 2 * k / n, j = c.idxAtS(c.s[p.i] + u), a = c.yawAt(j), t = c.s[p.i] + u - c.s[j], o = p.sg * ((p.o0 > c.hw[p.i] + 1 ? p.o0 : c.hw[j]) + 0.85), x = c.px[j] + Math.cos(a) * o - Math.sin(a) * t, z = c.pz[j] - Math.sin(a) * o - Math.cos(a) * t;
      if (!L.some((q) => Math.hypot(q[0] - x, q[1] - z) < 0.75)) L.push([x, z, undefined, 0, 0]);
    }
  }
  return L;
}

export function buildEcho(c, g) {
  const E = c.data.echo || {}, S0 = c.s[c.startIdx], bag = new Bag(), lam = (o) => new THREE.MeshLambertMaterial({ vertexColors: true, ...DS, ...o }), idx = (m) => c.idxAtS(S0 + m);
  // 測点 m・中心から右へ o・路面から h の位置
  const at = (m, o, h = 0) => { const s = S0 + m, i = c.idxAtS(s), y = c.yawAt(i), t = s - c.s[i], j = Math.min(c.n - 1, i + 1), k = clamp(t / 2, 0, 1); return [c.px[i] + Math.cos(y) * o - Math.sin(y) * t, c.py[i] + (c.py[j] - c.py[i]) * k + h, c.pz[i] - Math.sin(y) * o - Math.cos(y) * t]; };
  const bar = (a, b, w, col, h = w) => { // 2点をつなぐ角材
    const k = tint(col, 1), d = tint(col, 0.82), dx = b[0] - a[0], dy = b[1] - a[1], dz = b[2] - a[2], l = Math.hypot(dx, dz), v = l < 0.05 * Math.abs(dy), nx = v ? 1 : -dz / l, nz = v ? 0 : dx / l, ux = v ? 0 : 0, uz = v ? 1 : 0, uy = v ? 0 : 1;
    const C = (p, s, t) => [p[0] + nx * s * w + ux * t * h, p[1] + uy * t * h, p[2] + nz * s * w + uz * t * h];
    for (const [s0, t0, s1, t1, q] of [[-1, 1, 1, 1, k], [-1, -1, -1, 1, d], [1, 1, 1, -1, d]]) bag.quad(C(a, s0, t0), C(b, s0, t0), C(b, s1, t1), C(a, s1, t1), q); if (v) bag.quad(C(a, 1, -1), C(b, 1, -1), C(b, -1, -1), C(a, -1, -1), d);
  };
  const post = (p, h, w, col) => bar(p, [p[0], p[1] + h, p[2]], w, col), low = c.lowDetail;
  // ---- 枝道の舗装 ----
  for (const p of c.spurs || []) {
    const col = tint(p.k ? 0x9b9182 : 0x66686a, 1), so = tint(c.data.pave ? 0x77756e : 0x7d745f, 1), V = (j, o, y) => [p.P[j][0] + p.N[j][0] * o, y, p.P[j][1] + p.N[j][1] * o];
    for (let j = 0; j + 1 < p.P.length; j++) {
      const a = p.h[j], b = p.h[j + 1], y = p.Y[j] + 0.02, e = p.Y[j + 1] + 0.02; bag.quad(V(j, -a, y), V(j + 1, -b, e), V(j + 1, b, e), V(j, a, y), col);
      for (const s of [-1, 1]) { const g0 = V(j, s * (a + 1.1), 0), g1 = V(j + 1, s * (b + 1.1), 0); g0[1] = Math.min(y, c.terrainRaw(g0[0], g0[2]) - 0.05); g1[1] = Math.min(e, c.terrainRaw(g1[0], g1[2]) - 0.05); bag.quad(V(j, s * a, y), V(j + 1, s * b, e), g1, g0, so); }
    }
  }
  // ---- 擁壁の柱と横梁（写真 12・14） ----
  for (const [a, b, sd, step, beams] of E.rib || []) {
    const sg = sd ? 1 : -1, F = (i, h, out) => { const p = c.works?.[sd][i]; if (!p) return null; const y = c.yawAt(i), o = sg * (c.hw[i] + c.shoulder + 0.05 + p.lean * Math.min(h, p.h) - out); return [c.px[i] + Math.cos(y) * o, p.top - p.h + Math.min(h, p.h), c.pz[i] - Math.sin(y) * o]; };
    for (let i = idx(a), n = 0; i < idx(b); i++, n++) {
      const p = c.works?.[sd][i]; if (!p) continue;
      if (n % Math.round(step / 2) === 0) { const y = c.yawAt(i), fx = -Math.sin(y) * 0.22, fz = -Math.cos(y) * 0.22, P = [0, p.h].map((h) => [F(i, h, 0.28), F(i, h, -0.05)]), m = (v, s) => [v[0] + fx * s, v[1], v[2] + fz * s], k = tint(0xb7b3a8, 1), d = tint(0x9a968b, 1);
        bag.quad(m(P[0][0], -1), m(P[0][0], 1), m(P[1][0], 1), m(P[1][0], -1), k); for (const s of [-1, 1]) bag.quad(m(P[0][1], s), m(P[0][0], s), m(P[1][0], s), m(P[1][1], s), d); bag.quad(m(P[1][0], -1), m(P[1][0], 1), m(P[1][1], 1), m(P[1][1], -1), k); }
      const q = c.works?.[sd][i + 1]; if (beams && q) for (let e = 0; e <= beams; e++) { const t = (e + 0.95) / (beams + 1) * 0.98, A = F(i, p.h * t, 0.12), B = F(i + 1, q.h * t, 0.12); bar(A, B, 0.12, 0xb0aca1, 0.17); }
    }
  }
  // ---- 切り立った岩肌と、たるんだワイヤーロープの網（写真 09・13・17） ----
  const rk = new Bag(), hash = (a, b) => { const v = Math.sin(a * 127.1 + b * 311.7) * 43758.5453; return v - Math.floor(v); };
  for (const [a, b, sd, h, off, col] of E.rock || []) {
    const sg = sd ? 1 : -1, i0 = idx(a), i1 = idx(b), R = low ? 4 : 6; let prev = null;
    for (let i = i0; i <= i1; i++) {
      const f = smooth(Math.min(i - i0, i1 - i) / 7), y = c.yawAt(i), P = [], X = (o) => [c.px[i] + Math.cos(y) * sg * o, c.pz[i] - Math.sin(y) * sg * o], e = c.hw[i] + off; let top = 0;
      for (let k = 0; k <= R; k++) { const t = k / R, o = e + t * h * 0.28 + (k ? (hash(i, k + sd * 9) - 0.5) * 0.8 : 0), [x, z] = X(o); top = c.py[i] - 0.3 + t * h * f * (0.85 + hash(Math.floor(i / 3), 3) * 0.3); P.push([x, top, z]); }
      for (const d of [2.5, 7, 13]) { const [x, z] = X(e + h * 0.28 + d), q = c.terrainRaw(x, z); P.push([x, Math.max(q - 0.1, d > 10 ? q - 0.4 : top + (q - top) * d / 13), z]); }
      if (prev) for (let k = 0; k + 1 < P.length; k++) { const v = k < R ? tint(col, 0.72 + hash(i * 3, k * 7) * 0.45) : tint(0x6d6a48, 0.85 + hash(i, k) * 0.2); sg > 0 ? rk.quad(prev[k], P[k], P[k + 1], prev[k + 1], v) : rk.quad(prev[k + 1], P[k + 1], P[k], prev[k], v); }
      const n = (p) => { const q = X(e - 0.5), w = X(e); return [p[0] + q[0] - w[0], p[1], p[2] + q[1] - w[1]]; };
      if (prev && !low) for (let k = 1; k <= R; k += 2) bar(n(prev[k]), n(P[k]), 0.018, 0x4a4b4a); if (i % 2 === 0 && f > 0.3) for (let k = 0; k + 1 <= R; k += 1) bar(n(P[k]), n(P[k + 1]), 0.02, 0x4a4b4a);
      prev = P;
    }
  }
  if (rk.p.length) g.add(rk.mesh(lam({ flatShading: true })));
  // ---- 黒い柱とロープの柵、足元の縁石（写真 15・18） ----
  for (const [a, b, sd] of E.rope || []) { let last = null; for (let m = a; m <= b; m += 4) { const i = idx(m), sg = sd ? 1 : -1, o = sg * (c.hw[i] + 1.15), p = at(m, o, -0.3); if (c.apron?.[sd][i] > 0.3) { last = null; continue; } post(p, 1.25, 0.05, 0x24262a); if (last) for (const h of [0.55, 0.95]) bar([last[0], last[1] + h + 0.2, last[2]], [p[0], p[1] + h + 0.2, p[2]], 0.018, 0x3f7a58); last = p; bar(at(m, sg * (c.hw[i] + 0.35), 0), at(m + 3.6, sg * (c.hw[idx(m + 3.6)] + 0.35), 0), 0.08, 0xb9b6ac, 0.1); } }
  // ---- コンクリートの車止めの列（写真 20） ----
  for (const [a, b, sd, off] of E.stop || []) for (let m = a; m < b; m += 2.6) { const sg = sd ? 1 : -1, w = (q) => sg * (c.hw[idx(q)] + off); bar(at(m, w(m), 0.12), at(m + 1.7, w(m + 1.7), 0.12), 0.13, 0xcfccc2, 0.2); }
  // ---- 木の柵（写真 17） ----
  for (const [a, b, sd] of E.wood || []) { let last = null; for (let m = a; m <= b; m += 2.5) { if (c.apron?.[sd][idx(m)] > 0.3 && Math.floor(m / 2.5) % 4 === 3) { last = null; continue; } const i = idx(m), p = at(m, (sd ? 1 : -1) * (c.hw[i] + 0.9 + Math.max(0, c.apron?.[sd][i] || 0)), -0.2); post(p, 1.0, 0.07, 0x6d5238); if (last) for (const h of [0.5, 0.85]) bar([last[0], last[1] + h, last[2]], [p[0], p[1] + h, p[2]], 0.045, 0x7c5f42, 0.07); last = p; } }
  // ---- リフトの下の、道をおおう落下よけの屋根（写真 08） ----
  for (const [a, b] of E.roof || []) {
    const H = 5.2, w = (m) => c.hw[idx(m)] + 1.5; for (let m = a; m <= b; m += (b - a) / 3) { for (const s of [-1, 1]) post(at(m, s * w(m), -0.5), H + 0.5, 0.12, 0x6f5a48); bar(at(m, -w(m), H), at(m, w(m), H), 0.12, 0x6f5a48); }
    for (let k = 0; k < 9; k++) { const t = k / 8 * 2 - 1; bar(at(a - 0.6, t * w(a), H + 0.2), at(b + 0.6, t * w(b), H + 0.2), 0.3, k % 2 ? 0x8b7a68 : 0x7a6a5a, 0.05); }
  }
  // ---- 橋の白いガードレール（写真 09）。たもとの赤白の柱は v0.157 で外した（yas） ----
  for (const [a, b] of E.white || []) for (const s of [-1, 1]) {
    for (let m = a - 2; m < b + 2; m += 2) { const o = (q) => s * (c.hw[idx(q)] + 0.22); post(at(m, o(m), 0), 0.85, 0.06, 0xe4e4df); bar(at(m, o(m), 0.62), at(m + 2, o(m + 2), 0.62), 0.04, 0xecece8, 0.17); }
  }
  // ---- 観光センターの木のベランダ：建物の面 [x, z, 向き, 長さ, 奥行き, 高さ, …] を帯で囲む（写真 01） ----
  for (const [x, z, yaw, L, B, hs] of E.deck || []) { const cs = Math.cos(yaw), sn = Math.sin(yaw), P = (a, b, h) => [x + cs * a + sn * b, h, z - sn * a + cs * b], y = Math.max(...[[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([a, b]) => { const p = P(a * L / 2, b * B / 2, 0); return c.terrainRaw(p[0], p[2]); })); for (const h of hs) for (const [a, b, d, e] of [[-1, -1, 1, -1], [1, -1, 1, 1], [1, 1, -1, 1], [-1, 1, -1, -1]]) { const A = L / 2 + 1.1, W = B / 2 + 1.1; bar(P(a * A, b * W, y + h + 0.5), P(d * A, e * W, y + h + 0.5), 0.05, 0x7a4a32, 0.42); bar(P(a * (A - 0.5), b * (W - 0.5), y + h), P(d * (A - 0.5), e * (W - 0.5), y + h), 0.55, 0xd9d6cc, 0.08); } }
  // ---- 県境の青い標識（両側とも同じ形の柱2本） ----
  for (const [x, z, yaw, t1, t2] of E.board || []) {
    const cv = document.createElement('canvas'); cv.width = 512; cv.height = 256; const q = cv.getContext('2d'); q.fillStyle = '#1d4f9c'; q.fillRect(0, 0, 512, 256); q.strokeStyle = '#f4f5f6'; q.lineWidth = 8; q.strokeRect(10, 10, 492, 236); q.fillStyle = '#f4f5f6'; q.textAlign = 'center'; q.textBaseline = 'middle'; q.font = 'bold 92px sans-serif'; q.fillText(t2, 256, 84); q.font = 'bold 62px sans-serif'; q.fillText(t1, 256, 184);
    const tx = new THREE.CanvasTexture(cv); tx.colorSpace = THREE.SRGBColorSpace; tx.anisotropy = 8; const y = c.heightAt(x, z, null).h, m = new THREE.Mesh(new THREE.PlaneGeometry(2.4, 1.2), retro(new THREE.MeshBasicMaterial({ map: tx, color: 0xd8d8d8 }), 3)); m.position.set(x + Math.sin(yaw) * 0.08, y + 2.5, z + Math.cos(yaw) * 0.08); m.rotation.y = yaw; g.add(m);
    const cs = Math.cos(yaw), sn = Math.sin(yaw); for (const s of [-0.9, 0.9]) post([x + cs * s, y - 0.3, z - sn * s], 3.4, 0.05, 0x9aa0a2); const B = (a, b) => [x + cs * a, y + b, z - sn * a]; bag.quad(B(-1.2, 1.9), B(1.2, 1.9), B(1.2, 3.1), B(-1.2, 3.1), tint(0x9aa0a2, 1));
  }
  if (bag.p.length) { const m = bag.mesh(lam()); m.receiveShadow = true; g.add(m); }
}
