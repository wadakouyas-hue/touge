// 渋峠の景色（yas の写真12枚、2026-12-26）：ササの帯、板張りの建物、オレンジの車止め、「駐停車禁止」の路面文字、大きな岩の石積み、振子沢の砂防堰堤など
// 見た目だけで、当たり判定はなし（data.hi、tools/course/shibu/town.py）。大きさ・色・ササの範囲は [推]
import * as THREE from 'three';
import { Bag, tint } from './usui.js';
import { seasonal } from './season.js';

const H = (a, b) => { const v = Math.sin(a * 127.1 + b * 311.7) * 43758.5453; return v - Math.floor(v); };
const wave = (x) => { const i = Math.floor(x), f = x - i, u = f * f * (3 - 2 * f); return H(i, 7) * (1 - u) + H(i + 1, 7) * u; };
const DS = { side: THREE.DoubleSide };

export function buildSights(c, g) {
  const D = c.data, S = D.hi; if (!S) return;
  const S0 = c.s[c.startIdx], bag = new Bag(), lam = (o) => new THREE.MeshLambertMaterial({ vertexColors: true, ...DS, ...o }), ground = (x, z) => c.terrainRaw(x, z);
  const at = (i, o) => { const y = c.yawAt(i); return [c.px[i] + Math.cos(y) * o, c.pz[i] - Math.sin(y) * o]; }, idx = (m) => c.idxAtS(S0 + m);
  // 箱：足元の中心 x,y,z・向き yaw・幅 w・高さ h・奥行き d
  const box = (x, y, z, yaw, w, h, d, col, B = bag) => {
    const cs = Math.cos(yaw), sn = Math.sin(yaw), V = (a, b, e) => [x + cs * a * w / 2 + sn * e * d / 2, y + b * h, z - sn * a * w / 2 + cs * e * d / 2], k = tint(col, 1);
    for (const f of [[[-1, 1, 1], [1, 1, 1], [1, 1, -1], [-1, 1, -1]], [[-1, 0, 1], [1, 0, 1], [1, 1, 1], [-1, 1, 1]], [[1, 0, -1], [-1, 0, -1], [-1, 1, -1], [1, 1, -1]], [[1, 0, 1], [1, 0, -1], [1, 1, -1], [1, 1, 1]], [[-1, 0, -1], [-1, 0, 1], [-1, 1, 1], [-1, 1, -1]]]) B.quad(...f.map((v) => V(...v)), k);
  };
  sasa(c, g, at);
  // ---- 板張りの建物：[x, z, 向き, 長さ, 奥行き, 高さ, 屋根の立ち上がり, 上の壁, 下の壁, 上と下の境の高さ, 階数, 屋根] 建物の外側に、壁・窓・軒の出た屋根をかぶせる ----
  for (const [x, z, yaw, L, B, h, rise, up, lo, split, floors, roof] of S.house || []) {
    const cs = Math.cos(yaw), sn = Math.sin(yaw), W = (a, y, b) => [x + cs * a + sn * b, y, z - sn * a + cs * b], G = [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([a, b]) => { const p = W(a * L / 2, 0, b * B / 2); return ground(p[0], p[2]); }), y1 = Math.max(...G), y0 = Math.min(...G) - 0.5, a = L / 2 + 0.12, b = B / 2 + 0.12, U = tint(up, 1), O = tint(lo, 1), R = tint(roof, 1), top = y1 + h, mid = y1 + split;
    const face = (P, Q, len) => { // P→Q の壁。板の縦の目と、窓
      const at2 = (t, y, o = 0) => { const p = [P[0] + (Q[0] - P[0]) * t, P[1] + (Q[1] - P[1]) * t], l = Math.hypot(Q[0] - P[0], Q[1] - P[1]), nx = -(Q[1] - P[1]) / l, nz = (Q[0] - P[0]) / l; return W(p[0] + nx * o, y, p[1] + nz * o); };
      bag.quad(at2(0, y0), at2(1, y0), at2(1, mid), at2(0, mid), O); const n = Math.max(3, Math.round(len / 1.8));
      for (let k = 0; k < n; k++) bag.quad(at2(k / n, mid), at2((k + 1) / n, mid), at2((k + 1) / n, top), at2(k / n, top), tint(up, 0.88 + H(k, len) * 0.24));
      const m = Math.max(2, Math.floor(len / 3.4)), fh = h / floors;
      for (let f = 0; f < floors; f++) for (let k = 0; k < m; k++) { if (H(k + f * 9, len) < 0.14) continue; const t = (k + 0.5) / m, w = 1.05 / len, y = y1 + f * fh + fh * 0.32, e = fh * 0.42, q = f ? 0x2b3238 : 0x20262b; bag.quad(at2(t - w - 0.12 / len, y - 0.1, 0.03), at2(t + w + 0.12 / len, y - 0.1, 0.03), at2(t + w + 0.12 / len, y + e + 0.1, 0.03), at2(t - w - 0.12 / len, y + e + 0.1, 0.03), tint(0xd8d2c4, 1)); for (const s of [-0.5, 0.5]) bag.quad(at2(t + s * w - w * 0.44, y, 0.06), at2(t + s * w + w * 0.44, y, 0.06), at2(t + s * w + w * 0.44, y + e, 0.06), at2(t + s * w - w * 0.44, y + e, 0.06), tint(q, 1)); }
    };
    face([a, -b], [-a, -b], L); face([-a, b], [a, b], L); face([a, b], [a, -b], B); face([-a, -b], [-a, b], B);
    for (const e of [-a, a]) { bag.tri(W(e, top, -b), W(e, top + rise, 0), W(e, top, b), U); }
    const ex = 1.1, k = rise / b, E = b + ex, ye = top - k * ex; // 軒は 1.1m 出す。屋根の厚み 0.3m
    for (const s of [-1, 1]) { const P = [W(-a - ex, ye, s * E), W(a + ex, ye, s * E), W(a + ex, top + rise, 0), W(-a - ex, top + rise, 0)], T = P.map(([p, y, q]) => [p, y + 0.32, q]); bag.quad(...T, R); bag.quad(...P, tint(roof, 0.6)); bag.quad(P[0], P[1], T[1], T[0], tint(roof, 0.75)); bag.quad(P[1], P[2], T[2], T[1], tint(up, 0.7)); bag.quad(P[3], P[0], T[0], T[3], tint(up, 0.7)); }
  }
  for (const [x, z, h, w, col] of S.chimney || []) box(x, ground(x, z) - 0.5, z, 0.3, w, h, w, col);
  for (const [x, z, yaw, w, h, d, col, lift] of S.block || []) box(x, Math.max(ground(x, z), c.heightAt(x, z, null).h) + lift, z, yaw, w, h, d, col);
  // ---- 緑の三角のバリケード（渋峠のホテルの前） ----
  for (const [x, z, yaw] of S.trestle || []) { const y = c.heightAt(x, z, null).h, cs = Math.cos(yaw), sn = Math.sin(yaw), V = (a, b, e) => [x + cs * a + sn * e, y + b, z - sn * a + cs * e], k = tint(0x2f7d4a, 1); for (const s of [-0.95, 0.95]) for (const e of [-0.32, 0.32]) bag.quad(V(s - 0.035, 0, e), V(s + 0.035, 0, e), V(s + 0.035, 0.85, 0), V(s - 0.035, 0.85, 0), k); bag.quad(V(-0.95, 0.8, 0), V(0.95, 0.8, 0), V(0.95, 0.87, 0), V(-0.95, 0.87, 0), tint(0x4c5a50, 1)); }
  // ---- オレンジと赤白格子の円筒の車止め ----
  for (const [x, z] of S.barrel || []) {
    const y = c.heightAt(x, z, null).h, N = 10, P = (k, r, v) => [x + Math.cos(k / N * 6.2832) * r, y + v, z + Math.sin(k / N * 6.2832) * r];
    for (let k = 0; k < N; k++) for (const [v0, v1, q] of [[0, 0.2, -1], [0.2, 0.38, 0], [0.38, 0.56, 1], [0.56, 0.74, 0], [0.74, 0.95, -1]]) bag.quad(P(k, 0.3, v0), P(k + 1, 0.3, v0), P(k + 1, 0.3, v1), P(k, 0.3, v1), tint(q < 0 ? 0xf08a2a : (k + q) % 2 ? 0xd8322a : 0xf2f0ea, 1));
    for (let k = 0; k < N; k++) bag.tri(P(k, 0.3, 0.95), P(k + 1, 0.3, 0.95), [x, y + 0.98, z], tint(0xf08a2a, 1));
  }
  // ---- 大きな岩の石積み [始まり, 終わり, 左0/右1, 高さ] ----
  const rk = new Bag();
  for (const [a, b, sd, h] of S.boulder || []) {
    let n = 0; for (let row = 0; row < 3; row++) for (let m = a + row * 0.4; m < b; n++) {
      const r = 0.42 + H(n, row) * 0.3, i = idx(m), f = Math.min(1, (m - a) / 8, (b - m) / 8), y = row * h / 3 * f; m += r * 1.55; if (row && f < 0.4 * row) continue;
      const o = (sd ? 1 : -1) * (c.hw[i] + 1.25 + row * 0.34 + H(n, 5) * 0.2), t = (S0 + m - r - c.s[i]), yw = c.yawAt(i), [x0, z0] = at(i, o), x = x0 - Math.sin(yw) * t, z = z0 - Math.cos(yw) * t;
      stone(rk, x, c.py[i] - 0.15 + y + r * 0.7, z, r, tint([0x6e5d50, 0x57524c, 0x7d776d, 0x66503f][Math.floor(H(n, 9) * 4)], 0.9 + H(n, 3) * 0.3), n + row * 991);
    }
  }
  if (rk.p.length) g.add(rk.mesh(lam({ flatShading: true })));
  // ---- 路面の文字「駐停車禁止」[測点, 左0/右1, 逆走の向きに読む 1]：1文字 4.2m、すき間 1.2m ----
  for (const [m0, sd, back] of S.letter || []) {
    const cv = document.createElement('canvas'); cv.width = 128; cv.height = 1024; const q = cv.getContext('2d'), T = '駐停車禁止'; q.fillStyle = '#e08a3a'; q.textAlign = 'center'; q.textBaseline = 'middle'; q.font = 'bold 118px sans-serif';
    for (let k = 0; k < 5; k++) { q.save(); q.translate(64, (k + 0.5) * 1024 / 5); q.scale(1, 1.36); q.fillText(T[k], 0, 6); q.restore(); }
    q.globalCompositeOperation = 'destination-out'; for (let k = 0; k < 900; k++) { q.fillStyle = `rgba(0,0,0,${H(k, 1) * 0.5})`; q.fillRect(H(k, 2) * 128, H(k, 3) * 1024, 1 + H(k, 4) * 3, 1 + H(k, 5) * 9); } // すり減り
    const tx = new THREE.CanvasTexture(cv); tx.colorSpace = THREE.SRGBColorSpace; tx.anisotropy = 8; const L = 27, N = 14, P = new Bag(), wd = 0.95;
    for (let k = 0; k < N; k++) { const V = (t, e) => { const s = S0 + m0 + L * t, i = c.idxAtS(s), o = c.roadPoint(s, (sd ? 1 : -1) * c.hw[i] / 2 + e, false).pos; return [o.x, o.y + 0.028, o.z]; }, a = k / N, b = (k + 1) / N, v = (t) => back ? 1 - t : t, u = back ? 1 : 0; /* 遠い側が1文字目 */ P.quad(V(a, -wd), V(a, wd), V(b, wd), V(b, -wd), [1, 1, 1], [u, v(a)], [1 - u, v(a)], [1 - u, v(b)], [u, v(b)]); }
    const me = P.mesh(new THREE.MeshLambertMaterial({ map: tx, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -6, ...DS })); me.castShadow = false; g.add(me);
  }
  // ---- 砂防堰堤 [x, z, 向き（手前＝下流の側）, 底の高さ]：灰色の堤と、真ん中の茶色の鋼のスリット、手前の水叩きと側壁 ----
  for (const [x, z, yaw, y] of S.sabo || []) {
    const cs = Math.cos(yaw), sn = Math.sin(yaw), V = (a, b, e) => [x + cs * a + sn * e, y + b, z - sn * a + cs * e], gr = 0xb9bab6, k = tint(gr, 1), kd = tint(0x9b9c98, 1), bx = (a0, a1, b0, b1, e0, e1, col) => { const [px, , pz] = V((a0 + a1) / 2, 0, (e0 + e1) / 2); box(px, y + b0, pz, yaw, a1 - a0, b1 - b0, e1 - e0, col); };
    for (const s of [-1, 1]) { // 袖：外へ行くほど高い
      const P = (a, h, e) => V(s * a, h, e); for (const [a0, h0, a1, h1] of [[4, 7.5, 9, 7.5], [9, 9, 20, 9.6], [20, 9.6, 34, 11.2]]) { bag.quad(P(a0, -4, 2.8), P(a1, -4, 2.8), P(a1, h1, 0.6), P(a0, h0, 0.6), k); bag.quad(P(a0, -4, -1.2), P(a1, -4, -1.2), P(a1, h1, -1.2), P(a0, h0, -1.2), kd); bag.quad(P(a0, h0, 0.6), P(a1, h1, 0.6), P(a1, h1, -1.2), P(a0, h0, -1.2), tint(0xcfd0cb, 1)); bag.quad(P(a0, -4, 2.8), P(a0, h0, 0.6), P(a0, h0, -1.2), P(a0, -4, -1.2), kd); bag.quad(P(a1, -4, 2.8), P(a1, h1, 0.6), P(a1, h1, -1.2), P(a1, -4, -1.2), kd); }
      bx(s > 0 ? 7 : -8.2, s > 0 ? 8.2 : -7, -4, 4.2, 2.4, 20, gr);
    }
    bx(-7, 7, -4, 0.2, 2, 20, 0xa9aaa5); bx(-7, 7, -4, 1.5, 19.4, 20.4, gr);
    for (let q = 0; q < 6; q++) bx(-3.7 + q * 1.42, -3.4 + q * 1.42, 0, 7, -0.6, -0.3, 0x74503c); for (const h of [1.6, 3.4, 5.2, 6.8]) bx(-4, 4, h, h + 0.28, -0.7, -0.35, 0x74503c);
  }
  if (bag.p.length) g.add(bag.mesh(lam()));
}
// 角の丸い岩
function stone(B, x, y, z, r, col, n) {
  const R = [[1, 0.1], [0.72, 0.62], [0.74, -0.55]], K = 6, P = (k, [e, h], j) => { const a = (k % K) / K * 6.2832 + H(n, 1) * 6, q = r * e * (0.8 + H(n + (k % K) * 7, j) * 0.42); return [x + Math.cos(a) * q * 1.12, y + h * r * (0.85 + H(n + (k % K), j + 4) * 0.3), z + Math.sin(a) * q]; }, T = [x, y + r * 0.86, z];
  for (let k = 0; k < K; k++) { B.quad(P(k, R[2], 2), P(k + 1, R[2], 2), P(k + 1, R[0], 0), P(k, R[0], 0), col); B.quad(P(k, R[0], 0), P(k + 1, R[0], 0), P(k + 1, R[1], 1), P(k, R[1], 1), col); B.tri(P(k, R[1], 1), P(k + 1, R[1], 1), T, col); }
}

// ササの帯：道のすぐ外に続く、腰から背の高さの茂み。葉の模様は小さな画像1枚を作って貼る
function sasa(c, g, at) {
  const D = c.data, S0 = c.s[c.startIdx], low = c.lowDetail, step = low ? 3 : 2, near = new Set(), key = (x, z) => Math.floor(x / 4) * 100003 + Math.floor(z / 4);
  const mark = (a, from) => { for (let i = from; i + 1 < a.length; i += 2) { const j = i + 3 < a.length ? i + 2 : from, n = Math.ceil(Math.hypot(a[j] - a[i], a[j + 1] - a[i + 1]) / 3) || 1; for (let k = 0; k <= n; k++) near.add(key(a[i] + (a[j] - a[i]) * k / n, a[i + 1] + (a[j + 1] - a[i + 1]) * k / n)); } };
  for (const b of D.bld || []) mark(b, 2); for (const b of D.side || []) mark(b, 1); for (const b of [...(D.field || []), ...(D.water || [])]) mark(b, 1);
  const cv = document.createElement('canvas'); cv.width = cv.height = 256; const q = cv.getContext('2d'); q.fillStyle = '#3f5a24'; q.fillRect(0, 0, 256, 256);
  for (let k = 0; k < 900; k++) { const x = H(k, 1) * 256, y = H(k, 2) * 256, L = 12 + H(k, 3) * 13, t = H(k, 4) * 6.28, v = 0.62 + (k / 900) * 0.5; q.fillStyle = `rgb(${118 * v | 0},${156 * v | 0},${58 * v | 0})`; for (const a of [0, 256, -256]) for (const b of [0, 256, -256]) { if (x + a < -30 || x + a > 286 || y + b < -30 || y + b > 286) continue; q.beginPath(); q.ellipse(x + a, y + b, L, L * 0.24, t, 0, 7); q.fill(); } }
  const tx = new THREE.CanvasTexture(cv); tx.wrapS = tx.wrapT = THREE.RepeatWrapping; tx.colorSpace = THREE.SRGBColorSpace; tx.anisotropy = 4;
  const mat = seasonal(new THREE.MeshLambertMaterial({ map: tx, vertexColors: true, flatShading: true, ...DS }), 'ground'), PR = low ? [[0, 0], [0.5, 0.95], [3, 0]] : [[0, 0], [0.25, 0.72], [1.0, 1], [2.4, 0.86], [4, 0]];
  for (let i0 = 0; i0 < c.n; i0 += 120) {
    const B = new Bag();
    for (const sd of [0, 1]) {
      const sg = sd ? 1 : -1; let prev = null;
      for (let i = i0; i <= Math.min(c.n - 1, i0 + 120); i += step) {
        const m = c.s[i] - S0, w = c.wallH[sd][i] > 0, rail = c.rail[sd][i], ok = !c.kind[i] && !c.shed[i] && !(c.apron?.[sd][i] > 0) && !w && !c.inRange(D.hi.bare, i) && !(D.hi.boulder || []).some(([a, b, s]) => s === sd && m > a - 3 && m < b + 3);
        let P = null;
        if (ok) {
          const o0 = c.hw[i] + (rail ? 1.25 : c.shoulder + 1.0 + wave(i / 9 + sd * 50) * 1.3), k = 0.4 + wave(i / 11 + sd * 31) * 0.8 + wave(i / 2.7 + sd * 77) * 0.35; P = [];
          for (const [e, h] of PR) { const o = o0 + e * (0.7 + H(i, sd) * 0.7), [x, z] = at(i, sg * o), r = near.has(key(x, z)) ? 1 : 0, u = c.nearestRoad(x, z, null); if (r || (u && u.d < u.hw + 0.9)) { P = null; break; } const y = c.terrainRaw(x, z); P.push([x, y + (h ? h * k + (H(i, e * 9 + sd) - 0.45) * 0.6 * h : -0.15), z]); }
          if (P && P[0][1] < c.py[i] - 2.5) P = null;
        }
        if (P && prev) for (let k = 0; k + 1 < P.length; k++) { const f = 0.82 + H(i * 3 + k, sd) * 0.34, u0 = c.s[i - step] / 1.5, u1 = c.s[i] / 1.5, v0 = PR[k][0] / 1.5 + PR[k][1] * 0.5, v1 = PR[k + 1][0] / 1.5 + PR[k + 1][1] * 0.5; const v = [prev[k], P[k], P[k + 1], prev[k + 1]], t = [[u0, v0], [u1, v0], [u1, v1], [u0, v1]]; if (sg > 0) B.quad(...v, [f, f, f], ...t); else B.quad(v[3], v[2], v[1], v[0], [f, f, f], t[3], t[2], t[1], t[0]); }
        if (!P !== !prev) { const Q = P || prev, f = 0.8; for (let k = 1; k + 1 < Q.length; k++) B.tri(Q[0], Q[k], Q[k + 1], [f, f, f], [0, 0], [PR[k][0] / 1.5, PR[k][1]], [PR[k + 1][0] / 1.5, PR[k + 1][1]]); } // 端のふた（中が黒く見えないように）
        prev = P;
      }
    }
    if (B.p.length) { const m = B.mesh(mat); m.castShadow = !low; g.add(m); }
  }
}
