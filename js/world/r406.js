// 国道406号（西長野〜鬼無里、v0.174、yas の写真16枚 2026-12-31、data.r406・data.pave・data.walk）
// 路肩の外の水路、縁石つきの歩道、橋の歩道と欄干、自治会館、神社の玉垣と林、校庭の網、歩道橋、店、標識
// 見た目だけで、当たり判定はなし（歩道の外の柵だけは course.js barrier）。寸法と、写真に無い所の範囲は [推]。店や施設の名前・印は入れない
import * as THREE from 'three';
import { Bag, tint } from './usui.js';
import { retro } from './headbeam.js';
import { seasonal } from './season.js';

const DS = { side: THREE.DoubleSide }, clamp = (v, a, b) => Math.max(a, Math.min(b, v)), hash = (i) => { const v = Math.sin(i * 127.1 + 11.7) * 43758.5453; return v - Math.floor(v); };
const CONC = 0xb0aca1, BROWN = 0x4a3a31, SILVER = 0xb4b9ba, BRICK = 0xa27a6a;

export function buildR406(c, g) {
  const D = c.data, R = D.r406, S0 = c.s[c.startIdx], low = c.lowDetail, bag = new Bag(), thin = new Bag(), shrubs = [], idx = (m) => c.idxAtS(S0 + m), W = (m) => c.hw[idx(m)];
  const at = (m, o, h = 0, ground = false) => { // 測点 m・中心から右へ o・路面（ground = 地面）から h の位置
    const s = S0 + m, i = c.idxAtS(s), y = c.yawAt(i), t = s - c.s[i], j = Math.min(c.n - 1, i + 1), k = clamp(t / 2, 0, 1), w = c.hw[i], x = c.px[i] + Math.cos(y) * o - Math.sin(y) * t, z = c.pz[i] - Math.sin(y) * o - Math.cos(y) * t;
    return [x, (ground ? c.terrainRaw(x, z) : c.py[i] + (c.py[j] - c.py[i]) * k + c.cross(clamp(o, -w, w), i, k)) + h, z]; };
  const bar = (B, a, b, w, col, h = w) => { // 2点をつなぐ角材
    const k = tint(col, 1), d = tint(col, 0.8), dx = b[0] - a[0], dy = b[1] - a[1], dz = b[2] - a[2], l = Math.hypot(dx, dz), v = l < 0.05 * Math.abs(dy), nx = v ? 1 : -dz / l, nz = v ? 0 : dx / l, uz = v ? 1 : 0, uy = v ? 0 : 1;
    const C = (p, s, t) => [p[0] + nx * s * w, p[1] + uy * t * h, p[2] + nz * s * w + uz * t * h];
    for (const [s0, t0, s1, t1, q] of [[-1, 1, 1, 1, k], [-1, -1, -1, 1, d], [1, 1, 1, -1, d], [1, -1, -1, -1, d]]) B.quad(C(a, s0, t0), C(b, s0, t0), C(b, s1, t1), C(a, s1, t1), q);
    for (const p of [a, b]) B.quad(C(p, -1, -1), C(p, 1, -1), C(p, 1, 1), C(p, -1, 1), d);
  };
  const post = (B, p, h, w, col, d = w) => bar(B, p, [p[0], p[1] + h, p[2]], w, col, d);
  const local = (x, z, yaw, y) => (a, b, d) => [x + Math.cos(yaw) * a + Math.sin(yaw) * d, y + b, z - Math.sin(yaw) * a + Math.cos(yaw) * d]; // 局所の座標（a 右・b 上・d 手前）→ 世界
  const box = (L, x0, x1, y0, y1, z0, z1, col) => { const q = (a, b, e, f, s) => bag.quad(L(...a), L(...b), L(...e), L(...f), tint(col, s)); q([x0, y0, z1], [x1, y0, z1], [x1, y1, z1], [x0, y1, z1], 1); q([x1, y0, z0], [x0, y0, z0], [x0, y1, z0], [x1, y1, z0], 1); q([x1, y0, z1], [x1, y0, z0], [x1, y1, z0], [x1, y1, z1], 0.92); q([x0, y0, z0], [x0, y0, z1], [x0, y1, z1], [x0, y1, z0], 0.92); q([x0, y1, z1], [x1, y1, z1], [x1, y1, z0], [x0, y1, z0], 1); q([x0, y0, z1], [x1, y0, z1], [x1, y0, z0], [x0, y0, z0], 0.7); };
  const floor = (x, z, w, d, yaw) => { const L = local(x, z, yaw, 0); let y = 1e9, t = -1e9; for (const [a, b] of [[-1, -1], [1, -1], [1, 1], [-1, 1], [0, 0]]) { const p = L(a * w / 2, 0, b * d / 2), h = c.terrainRaw(p[0], p[2]); y = Math.min(y, h); t = Math.max(t, h); } return [y, t]; };
  const mouth = (m, sd, pad = 2.6) => (c.spurs || []).some((p) => (p.sg > 0) === !!sd && Math.abs(c.s[p.i] - S0 - m) < p.w / 2 + pad); // 枝道の口
  const facing = (m, sd) => { const y = c.yawAt(idx(m)), s = sd ? 1 : -1; return Math.atan2(-s * Math.cos(y), s * Math.sin(y)); }; // 道の方を向く角度
  const walkAt = (m, sd) => (D.walk || []).find(([a, b, k]) => k === sd && m >= a - 1 && m < b + 1);

  // ---- 路肩の外の水路：山の中はふたの無いU字溝、町中はふた付き（ところどころ格子）。擁壁の下の水路は works.js、ガードレールの側には無い ----
  {
    const town = (m) => (D.pave || []).some(([a, b]) => m >= a && m < b), GRAY = 0xa7a399, ok = (i, sd) => !c.kind[i] && !c.shed[i] && !c.rail[sd][i] && !(c.wallH[sd][i] > 0) && !c.works?.[sd][i] && !(c.apron?.[sd][i] > 0);
    for (const sd of [0, 1]) { const sg = sd ? 1 : -1;
      for (let i = 1; i + 2 < c.n;) {
        const st = Math.abs(c.curv ? c.curv[i] : 0) < 0.008 && i + 3 < c.n ? 2 : 1, j = i + st, m = c.s[i] - S0, n = c.s[j] - S0;
        if (!ok(i, sd) || !ok(j, sd) || !ok(i + 1, sd) || walkAt(m, sd) || walkAt(n, sd) || mouth(m, sd, 2) || mouth(n, sd, 2)) { i++; continue; }
        const e = c.shoulder, P = (q, o, h) => at(q, sg * (W(q) + e + o), h), T = town(m);
        if (T) { const grate = hash(i * 3 + sd) < 0.12; bag.quad(P(m, -0.46, 0.012), P(n, -0.46, 0.012), P(n, 0.04, 0.012), P(m, 0.04, 0.012), tint(grate ? 0x55585a : GRAY, 0.92 + hash(i + sd * 9) * 0.12)); }
        else for (const [a, b, h, col, v] of [[-0.44, -0.37, 0.012, GRAY, 1], [-0.37, -0.09, 0, 0x3a3c38, 1], [-0.09, 0.06, 0.012, GRAY, 0.95]]) bag.quad(P(m, a, h), P(n, a, h), P(n, b, h), P(m, b, h), tint(col, v));
        i = j;
      } }
  }

  // ---- 歩道（写真 1・4・5・9・14・16）：縁石と舗装。自治会館の前だけ赤れんが色と銀のパイプ柵 ----
  (D.walk || []).forEach(([a, b, sd, w], q) => {
    const s = sd ? 1 : -1, brick = q === R.brick, e = (m, o, h, gr) => at(m, s * (W(m) + o), h, gr), col = brick ? BRICK : 0x8f8f8c;
    for (let m = a; m < b - 0.5; m += 2) {
      const n = Math.min(b, m + 2), v = 0.95 + hash(Math.floor(m)) * 0.1, open = mouth(m + 1, sd, 1.4); if (open) continue;
      bag.quad(e(m, 0.16, 0.13), e(n, 0.16, 0.13), e(n, w, 0.13), e(m, w, 0.13), tint(col, v)); bag.quad(e(m, 0, 0), e(n, 0, 0), e(n, 0, 0.14), e(m, 0, 0.14), tint(0xb6b2a6, 0.85)); bag.quad(e(m, 0, 0.14), e(n, 0, 0.14), e(n, 0.17, 0.14), e(m, 0.17, 0.14), tint(0xc2beb2, 1));
      if (brick) bag.quad(e(m, w * 0.55, 0.137), e(n, w * 0.55, 0.137), e(n, w * 0.55 + 0.3, 0.137), e(m, w * 0.55 + 0.3, 0.137), tint(0xc9b13f, 1)); // 点字ブロック
      const o0 = e(m, w + 0.9, -0.05, true), o1 = e(n, w + 0.9, -0.05, true); bag.quad(e(m, w, 0.13), e(n, w, 0.13), o1, o0, tint(brick ? BRICK : 0x87857c, 0.9));
    }
  });
  const pipe = (P, a, b, h, col, step = 2, hs = [0.45, 0.85]) => { let last = null; for (let k = 0, N = Math.max(1, Math.round((b - a) / step)); k <= N; k++) { const m = a + (b - a) * k / N, f = (y) => P(m, y); post(thin, f(-0.1), h + 0.1, 0.035, col); if (last) for (const y of [...hs, h]) bar(thin, last(y), f(y), 0.028, col); last = f; } };
  { const [a, b, , w] = D.walk[R.brick]; for (let m = a + 34; m < b - 6; m += 6.5) if (!mouth(m, 0, 4) && !(m > R.tama[1] - 26 && m < R.tama[1] + 14)) pipe((q, y) => at(q, -(W(q) + 0.35), y + 0.13), m, m + 3.6, 0.8, SILVER, 1.8, [0.45]); }

  // ---- 県道の分かれる橋（写真 9・10）：左に広い歩道、両側にこげ茶の欄干、中央の赤いポール ----
  for (const [a, b] of R.bar) {
    const WB = 2.3, e = (m, o, h) => at(m, o, h);
    for (let m = a; m < b - 0.5; m += 2) { const n = Math.min(b, m + 2), X = (q) => W(q);
      for (const [o0, o1, h0, h1, col, v] of [[0, 0, 0, 0.18, 0xb0aca0, 0.85], [0, 0.18, 0.18, 0.18, 0xbdb9ad, 1], [0.18, WB, 0.18, 0.18, 0x8d8d8b, 1], [WB, WB + 0.3, 0.3, 0.3, 0xb0aca0, 1], [WB, WB, 0.18, 0.3, 0xb0aca0, 0.85], [WB + 0.3, WB + 0.3, 0.3, -0.75, 0xa39f95, 0.85], [WB + 0.3, -1.2, -0.75, -1.15, 0x8d897f, 0.7]]) bag.quad(e(m, X(m) + o0, h0), e(n, X(n) + o0, h0), e(n, X(n) + o1, h1), e(m, X(m) + o1, h1), tint(col, v));
      for (const [o0, o1, h0, h1, v] of [[0.02, 0.02, 0, 0.3, 0.85], [0.02, 0.42, 0.3, 0.3, 1], [0.42, 0.42, 0.3, -0.6, 0.85]]) bag.quad(e(m, -X(m) - o0, h0), e(n, -X(n) - o0, h0), e(n, -X(n) - o1, h1), e(m, -X(m) - o1, h1), tint(0xb0aca0, v)); }
    const rail = (o) => { let last = null; for (let k = 0, N = Math.round((b - a) / 2); k <= N; k++) { const m = a + (b - a) * k / N, f = (h) => e(m, o(m), h); post(thin, f(0.28), 0.95, 0.05, BROWN); if (last) for (const h of low ? [0.55, 0.85, 1.2] : [0.5, 0.72, 0.94, 1.2]) bar(thin, last(h), f(h), h > 1 ? 0.06 : 0.035, BROWN, h > 1 ? 0.05 : 0.035); last = f; } };
    rail((m) => W(m) + WB + 0.15); rail((m) => -W(m) - 0.24);
    for (let m = a + 30; m < a + 120; m += 14) { post(thin, at(m, 0, 0), 0.75, 0.05, 0xd8452f); for (const h of [0.45, 0.62]) bar(thin, at(m, 0, h), at(m, 0, h + 0.06), 0.055, 0xf2f2ee); }
  }

  // ---- 自治会館（写真 3）：茶色のれんが壁の4階建て、張り出した屋根、1階は縦長のガラス、玄関の車寄せ ----
  {
    const WALL = 0x83665a, ROOF = 0xb9aea2, GL = 0x7d97a3, FR = 0x4a3a34;
    const block = (x, z, yaw, w, d, front) => {
      const [y0, y1] = floor(x, z, w, d, yaw), L = local(x, z, yaw, y1), H = 15.6; box(L, -w / 2, w / 2, y0 - y1 - 0.5, H, -d / 2, d / 2, WALL); box(L, -w / 2 - 1.5, w / 2 + 1.5, H, H + 0.75, -d / 2 - 1.5, d / 2 + 1.5, ROOF); box(L, -w / 2 - 0.12, w / 2 + 0.12, H - 1.2, H - 0.02, -d / 2 - 0.12, d / 2 + 0.12, 0x735a50);
      const face = (len, F) => { const n = Math.round(len / 3), st = len / n; for (let k = 0; k < n; k++) { const u = -len / 2 + st * (k + 0.5); for (const y of [5.6, 8.9, 12.2]) { F(u, st * 0.36, y, y + 1.7, 0.07, 0xe6e4da); F(u, st * 0.32, y + 0.15, y + 1.55, 0.1, GL); } F(u, st * 0.34, 0.2, 4.3, 0.08, GL); F(u - st / 2, 0.22, 0, H - 1.2, 0.3, 0x8c6e62); F(u, 0.05, 0.2, 4.3, 0.12, FR); } };
      const Q = (p, q, r, s, col) => bag.quad(p, q, r, s, tint(col, 1));
      for (const s of [-1, 1]) { face(w, (u, h, a, b, o, col) => Q(L(u - h, a, s * (d / 2 + o)), L(u + h, a, s * (d / 2 + o)), L(u + h, b, s * (d / 2 + o)), L(u - h, b, s * (d / 2 + o)), col)); face(d, (u, h, a, b, o, col) => Q(L(s * (w / 2 + o), a, u - h), L(s * (w / 2 + o), a, u + h), L(s * (w / 2 + o), b, u + h), L(s * (w / 2 + o), b, u - h), col)); }
      if (front) { box(L, -5.2, 5.2, 3.6, 4.5, d / 2, d / 2 + 6, 0xa08474); for (const u of [-4.6, 4.6]) box(L, u - 0.4, u + 0.4, -0.4, 3.6, d / 2 + 5, d / 2 + 5.7, WALL); box(L, -3.4, 3.4, 0, 3.4, d / 2 - 0.05, d / 2 + 0.14, 0x3a4348); }
      return L;
    };
    block(...R.hallBack, 36, 25, false); const [hx, hz, hy] = R.hall, L = block(hx, hz, hy, 36, 27, true);
    const P = R.plaza, cor = [[P[0], P[1]], [P[2], P[3]], [P[4], P[5]], [P[8], P[9]]], S = (u, v) => { const x = (cor[0][0] * (1 - u) + cor[1][0] * u) * (1 - v) + (cor[3][0] * (1 - u) + cor[2][0] * u) * v, z = (cor[0][1] * (1 - u) + cor[1][1] * u) * (1 - v) + (cor[3][1] * (1 - u) + cor[2][1] * u) * v; return [x, c.terrainRaw(x, z) + 0.09, z]; };
    for (let i = 0; i < 16; i++) for (let j = 0; j < 10; j++) bag.quad(S(i / 16, j / 10), S((i + 1) / 16, j / 10), S((i + 1) / 16, (j + 1) / 10), S(i / 16, (j + 1) / 10), tint(0xa58578, 0.95 + hash(i * 7 + j * 3) * 0.08));
    const T = (a, d) => { const p = L(a, 0, d); return [p[0], c.terrainRaw(p[0], p[2]), p[2]]; }; // 建物の前の地面
    for (const a of [13.5, 15.5, 17.5]) post(thin, T(a, 30), 12.5, 0.06, 0xd5d8d8);
    for (const [a0, a1] of [[-17, -7], [9, 20]]) for (let a = a0; a < a1; a += 1.1) for (const y of [0.18, 0.52]) { const p = T(a, 38), q = T(a + 1.05, 38); p[1] += y; q[1] += y; bar(bag, p, q, 0.28, [0x8c877b, 0x79756c, 0x9a958a][Math.floor(hash(a * 7 + y * 50) * 3)], 0.17); }
    for (let a = -5; a <= 7; a += 1.5) post(thin, T(a, 39.5), 0.8, 0.05, SILVER);
    for (const [a, d, r] of [[-14, 35, 1.1], [-11, 35.5, 0.9], [12, 35, 1.1], [17, 34, 1.4], [0, 22, 1.2], [2, 22, 1.1], [-2, 22, 1.1], [-16, 32, 1.4]]) { const p = T(a, d); shrubs.push([p[0], p[1] + r * 0.35, p[2], r, 0]); }
  }

  // ---- 林と街路樹 ----
  function tree(x, z, h, r, k, y = c.terrainRaw(x, z)) { bar(bag, [x, y - 0.3, z], [x, y + h * 0.55, z], 0.1 + h * 0.011, 0x5d4a3a); for (let q = 0; q < 5; q++) { const a = q * 2.4 + x, u = q ? r * 0.55 : 0; shrubs.push([x + Math.cos(a) * u, y + h * (0.55 + 0.1 * q) , z + Math.sin(a) * u, r * (0.75 + hash(x + q) * 0.25) * (q === 4 ? 0.8 : 1), k]); } }
  R.wood.forEach(([x, z], i) => tree(x, z, 11 + hash(i * 3) * 6, 3 + hash(i * 5) * 1.2, i % 4 === 3 ? 1 : 0)); for (const [x, z] of R.big) tree(x, z, 12.5, 3.7, 2);

  // ---- 神社の玉垣（写真 2）と、赤いすべり台 ----
  for (let m = R.tama[0]; m < R.tama[1]; m += 0.42) { if (mouth(m, 1, 0.6)) continue; const o = W(m) + 1.45, p = at(m, o, -0.1), big = Math.round((m - R.tama[0]) / 0.42) % 7 === 0; post(bag, p, big ? 1.55 : 1.2, big ? 0.15 : 0.095, big ? 0x9c968a : 0xaaa498, big ? 0.15 : 0.085); if (!big) bar(bag, at(m, o, 0.82), at(m + 0.42, W(m + 0.42) + 1.45, 0.82), 0.05, 0x9c968a); }
  { const [x, z] = R.slide, L = local(x, z, 0.6, c.terrainRaw(x, z)), RED = 0xc8362c; for (const a of [-0.4, 0.4]) { bar(thin, L(a, 0, -0.8), L(a, 2.6, -0.8), 0.04, RED); bar(thin, L(a, 1.8, -0.8), L(a, 0.2, 2.4), 0.05, RED, 0.1); } bag.quad(L(-0.4, 1.8, -0.8), L(0.4, 1.8, -0.8), L(0.4, 0.2, 2.4), L(-0.4, 0.2, 2.4), tint(0xb9bcbd, 1)); for (let y = 0.4; y < 2.6; y += 0.4) bar(thin, L(-0.4, y, -0.8), L(0.4, y, -0.8), 0.025, RED); }

  // ---- 校庭と運動場の高い網（写真 1・4・5） ----
  const net = new Bag(), panel = (a, b, h, base) => { net.quad([a[0], a[1] + base, a[2]], [b[0], b[1] + base, b[2]], [b[0], b[1] + h, b[2]], [a[0], a[1] + h, a[2]], [1, 1, 1], [0, 0], [6, 0], [6, h], [0, h]); post(thin, [a[0], a[1] - 0.3, a[2]], h + 0.3, 0.05, 0x8f9a98); bar(thin, [a[0], a[1] + h, a[2]], [b[0], b[1] + h, b[2]], 0.03, 0x8f9a98); };
  for (const [x0, z0, x1, z1, h] of R.net) { const n = Math.ceil(Math.hypot(x1 - x0, z1 - z0) / 6), P = (k) => { const x = x0 + (x1 - x0) * k / n, z = z0 + (z1 - z0) * k / n; return [x, c.terrainRaw(x, z), z]; }; for (let k = 0; k < n; k++) panel(P(k), P(k + 1), h, 0); }
  for (const [a, b, h] of R.school) for (let m = a; m < b - 1; m += 3) { const n = Math.min(b, m + 3), w = walkAt(m, 0)?.[3] ?? 1.6, P = (q) => at(q, -(W(q) + w + 0.2), 0); if (mouth(m, 0) || mouth(n, 0)) continue; bar(bag, P(m), P(n), 0.1, CONC, 0.62); panel(P(m), P(n), h, 0.6); pipe((q, y) => at(q, -(W(q) + w + 0.05), y + 0.6), m, n, 0.75, 0x8c9490, 3, [0.35]); }

  // ---- 横断歩道橋（写真 6）：ベージュのけたと手すり、右側の階段、青い案内標識 ----
  const sign = (w, h, draw, p, yaw, turn = 0) => { const cv = document.createElement('canvas'); cv.width = 256; cv.height = Math.round(256 * h / w); draw(cv.getContext('2d'), cv.width, cv.height); const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; const e = new THREE.Mesh(new THREE.PlaneGeometry(w, h), retro(new THREE.MeshBasicMaterial({ map: t, color: 0xd8d8d8, transparent: true, alphaTest: 0.5 }), 3)); e.position.set(p[0] + Math.sin(yaw) * 0.08, p[1], p[2] + Math.cos(yaw) * 0.08); e.rotation.set(0, yaw, turn, 'YXZ'); g.add(e); const b = new THREE.Mesh(e.geometry, new THREE.MeshLambertMaterial({ color: 0x9aa0a2, map: t, alphaTest: 0.5 })); b.material.map = null; b.position.set(p[0] - Math.sin(yaw) * 0.02, p[1], p[2] - Math.cos(yaw) * 0.02); b.rotation.set(0, yaw + Math.PI, -turn, 'YXZ'); if (w > 1) g.add(b); };
  const blue = (kind) => (q, w, h) => { q.fillStyle = '#1d5aa8'; q.fillRect(0, 0, w, h); q.strokeStyle = q.fillStyle = '#f4f5f6'; q.lineWidth = 5; q.strokeRect(7, 7, w - 14, h - 14); const x = w * (kind === 'left' ? 0.62 : 0.55); q.lineWidth = w * 0.07; q.beginPath(); q.moveTo(x, h * 0.88); q.lineTo(x, h * 0.32); q.stroke(); q.beginPath(); q.moveTo(x - w * 0.09, h * 0.36); q.lineTo(x, h * 0.16); q.lineTo(x + w * 0.09, h * 0.36); q.fill(); q.lineWidth = w * 0.055; q.beginPath(); q.moveTo(x, h * 0.62); q.lineTo(w * 0.28, h * 0.62); q.stroke(); q.beginPath(); q.moveTo(w * 0.32, h * 0.62 - w * 0.08); q.lineTo(w * 0.16, h * 0.62); q.lineTo(w * 0.32, h * 0.62 + w * 0.08); q.fill(); };
  const west = (m) => c.yawAt(idx(m)) + Math.PI, east = (m) => c.yawAt(idx(m)); // 西（鬼無里）へ走る人・東へ走る人に見える向き
  {
    const m = R.bridge, i = idx(m), y = c.yawAt(i), L = local(c.px[i], c.pz[i], y, c.py[i]), X = c.hw[i] + 2.0, H = 4.9, BE = 0xd9cfb6, F = (a, b, d) => { const p = L(a, b, d); return p; }, gy = (a, d) => { const p = L(a, 0, d); return c.terrainRaw(p[0], p[2]) - c.py[i] - 0.3; };
    box(L, -X - 1, X + 1, H, H + 0.65, -1, 1, BE); for (const s of [-1, 1]) { box(L, -X - 1, X + 1, H + 0.65, H + 0.8, s - 0.06, s + 0.06, BE); box(L, -X - 1, X + 1, H + 1.7, H + 1.8, s - 0.05, s + 0.05, 0xece5d2); for (let a = -X - 1; a <= X + 1.01; a += (X * 2 + 2) / 40) bar(thin, F(a, H + 0.8, s), F(a, H + 1.7, s), 0.022, 0xe6dfcb); for (const d of [-0.75, 0.75]) box(L, s * X - 0.2, s * X + 0.2, Math.min(gy(s * X, d), -0.2), H, d - 0.2, d + 0.2, BE); }
    for (const s of [-1, 1]) { const n = 15, dz = s > 0 ? -1 : 1, base = Math.max(-0.4, gy(s * X, dz * 8) + 0.3); for (let k = 0; k < n; k++) { const t = H + 0.55 - (k + 1) * (H + 0.55 - base) / n; box(L, s * X - 0.75, s * X + 0.75, t - 0.16, t, Math.min(dz * (1 + k * 0.46), dz * (1.5 + k * 0.46)), Math.max(dz * (1 + k * 0.46), dz * (1.5 + k * 0.46)), 0xc9bfa8); } for (const e of [-0.78, 0.78]) { const p = F(s * X + e, H + 0.4, dz), q = F(s * X + e, base, dz * (1 + n * 0.46)); bar(bag, p, q, 0.05, BE, 0.28); bar(thin, [p[0], p[1] + 1.2, p[2]], [q[0], q[1] + 1.05, q[2]], 0.045, 0xece5d2); for (let k = 0; k <= n; k += 1.5) { const u = k / n, v = [p[0] + (q[0] - p[0]) * u, p[1] + (q[1] - p[1]) * u, p[2] + (q[2] - p[2]) * u]; post(thin, v, 1.1, 0.02, 0xe6dfcb); } } }
    sign(2.3, 1.45, blue('left'), F(1.6, H + 1.0, -1.1), west(m));
  }

  // ---- 店と駐車場（写真 1）・売店（写真 11）・バス停の小屋（写真 12）・白い商店（写真 13） ----
  {
    const [x, z, yaw] = R.store, [y0, y1] = floor(x, z, 22, 13, yaw), L = local(x, z, yaw, y1 + 0.05);
    box(L, -11, 11, y0 - y1 - 0.4, 3.9, -6.5, 6.5, 0xf0efe9); box(L, -11.15, 11.15, 3.1, 3.95, -6.65, 6.65, 0xf6f6f2); box(L, -11.2, 11.2, 3.35, 3.6, -6.7, 6.7, 0x3a86b8); bag.quad(L(-8.5, 0.3, 6.62), L(9.5, 0.3, 6.62), L(9.5, 2.6, 6.62), L(-8.5, 2.6, 6.62), tint(0x9fc0cb, 1)); for (let a = -8.5; a < 9.6; a += 2) bar(thin, L(a, 0.3, 6.66), L(a, 2.6, 6.66), 0.035, 0xe4e6e6);
    const vend = (L2, a, d, col) => { box(L2, a - 0.5, a + 0.5, 0, 1.85, d - 0.35, d + 0.35, col); bag.quad(L2(a - 0.4, 0.8, d + 0.37), L2(a + 0.4, 0.8, d + 0.37), L2(a + 0.4, 1.7, d + 0.37), L2(a - 0.4, 1.7, d + 0.37), tint(0xdfe6e8, 1)); };
    const place = (m, sd, off, w, d) => { const s = sd ? 1 : -1, p = at(m, s * (W(m) + off), 0), yw = facing(m, sd), [b0, b1] = floor(p[0], p[2], w, d, yw); return [local(p[0], p[2], yw, Math.max(b1, p[1] - 0.4)), b0 - Math.max(b1, p[1] - 0.4) - 0.4]; };
    for (const q of R.shop) { const [L2, b] = place(...q, 16, 6); box(L2, -8, 8, b, 2.7, -3, 2.4, 0x7d5a43); box(L2, -8.5, 8.5, 2.7, 2.95, -3.4, 3.6, 0x5b4a3f); for (const [a, e, col] of [[-7.2, -4, 0x4e3c30], [-3.4, -0.4, 0xb9b4a6], [0.4, 3.6, 0xc3beb1], [4.2, 7.4, 0x4e3c30]]) box(L2, a, e, 0.1, 2.3, 2.38, 2.46, col); for (const a of [-7.8, -2.6, 2.6, 7.8]) box(L2, a - 0.07, a + 0.07, 0, 2.7, 3.2, 3.34, 0x4a382d); [0xc83a34, 0xeceae4, 0x2f66a8, 0xeceae4].forEach((col, k) => vend(L2, 9.4 + k * 1.15, 2, col)); }
    for (const q of R.hut) { const [L2, b] = place(...q, 3.6, 2.2), WD = 0x7a6553; box(L2, -1.8, 1.8, b, 0.06, -1.1, 1.1, CONC); box(L2, -1.8, 1.8, 0, 2.2, -1.1, -1.0, WD); for (const s of [-1, 1]) box(L2, s * 1.8 - 0.05, s * 1.8 + 0.05, 0, 2.2, -1.1, 1.0, WD); box(L2, -1.8, -0.7, 0, 2.2, 0.95, 1.05, WD); box(L2, -1.5, 1.5, 0.42, 0.5, -1, -0.55, 0x8f7a63); bag.quad(L2(-2.1, 2.25, 1.6), L2(2.1, 2.25, 1.6), L2(2.1, 2.75, -1.4), L2(-2.1, 2.75, -1.4), tint(0x8c8f90, 1)); bag.quad(L2(-2.1, 2.17, 1.6), L2(2.1, 2.17, 1.6), L2(2.1, 2.67, -1.4), L2(-2.1, 2.67, -1.4), tint(0x5d5148, 1)); box(L2, -1.45, -1.0, 0.7, 1.4, 1.05, 1.35, 0xd23a2c); }
    for (const q of R.white) { const [L2, b] = place(...q, 11, 7), CR = 0xe5e0d4; box(L2, -5.5, 5.5, b, 5.6, -3.5, 3.5, CR); box(L2, -5.9, 5.9, 5.6, 5.85, -3.9, 3.9, 0x7b7f84); box(L2, -5.5, 5.5, 2.7, 2.85, 3.5, 4.5, 0x8d8f90); for (const [a, e, y0, y1, col] of [[-4.8, -0.6, 0.1, 2.3, 0x9a9c9c], [0.6, 4.8, 0.1, 2.3, 0x5e6d75], [-4, -1, 3.6, 4.9, 0x64757e], [1, 4, 3.6, 4.9, 0x64757e]]) box(L2, a, e, y0, y1, 3.48, 3.56, col); vend(L2, 6.4, 3, 0x2f66a8); }
  }

  // ---- 西部中の低い塀・伸縮門・黒い塀と、松（写真 7） ----
  for (const [x0, z0, x1, z1, dark] of R.jhs) { const len = Math.hypot(x1 - x0, z1 - z0), n = Math.round(len / 2), P = (k, h) => { const x = x0 + (x1 - x0) * k / n, z = z0 + (z1 - z0) * k / n; return [x, c.terrainRaw(x, z) + h, z]; };
    for (let k = 0; k < n; k++) { if (dark) { const a = P(k, 0), b = P(k + 1, 0); bag.quad(a, b, [b[0], b[1] + 1.75, b[2]], [a[0], a[1] + 1.75, a[2]], tint(0x35302d, 1)); } else if (k > 3 && k < 7) { for (let e = 0; e < 5; e++) { const a = P(k + e / 5, 0.1), b = P(k + (e + 1) / 5, 1.2); bar(thin, a, b, 0.025, 0xb9b5a8); bar(thin, [a[0], b[1], a[2]], [b[0], a[1], b[2]], 0.025, 0xb9b5a8); } } else bar(bag, P(k, 0.45), P(k + 1, 0.45), 0.13, 0xbcb5a5, 0.6); }
    if (!dark) for (const k of [2, 9, 12]) { const p = P(k, 0), nz = p[2] + 2.6; tree(p[0], nz, 4.6, 1.5, 1); } }

  // ---- 赤いポール・車止め（写真 14）と、標識 ----
  for (const [a, b, sd] of R.poles) for (let m = a; m < b; m += 5) { const o = (sd ? 1 : -1) * (W(m) + 0.4), p = at(m, o, 0); post(thin, p, 0.72, 0.045, 0xd8452f); for (const h of [0.42, 0.58]) post(thin, [p[0], p[1] + h, p[2]], 0.07, 0.05, 0xf2f2ee); }
  for (const [a, b, sd] of R.stops) for (let m = a; m <= b; m += 2.6) { const o = (sd ? 1 : -1) * (W(m) + 0.75), p = at(m, o, 0.1); for (let k = 0; k < 4; k++) post(thin, [p[0], p[1] + k * 0.26, p[2]], 0.26, 0.075, k % 2 ? 0xe2b21f : 0x232426); }
  for (const [m, sd, kind] of R.blue) { if (kind === 'bridge') continue; const s = sd ? 1 : -1, o = s * (W(m) + (walkAt(m, sd) ? 2.6 : 1.5)), p = at(m, o, 0), y = Math.min(p[1], c.terrainRaw(p[0], p[2])) - 0.3; bar(thin, [p[0], y, p[2]], at(m, o, 7.4), 0.12, 0x9aa0a2); for (const h of [5.9, 6.9]) bar(thin, at(m, o, h), at(m, o - s * 3.2, h), 0.05, 0x9aa0a2); sign(2.8, 2.5, blue(kind), at(m, o - s * 2.0, 6.4), west(m)); }
  for (const [m, sd] of R.board) { const s = sd ? 1 : -1, o = s * (W(m) + 1.4), p = at(m, o, 0), y = Math.min(p[1], c.terrainRaw(p[0], p[2])) - 0.3; bar(thin, [p[0], y, p[2]], at(m, o, 6.6), 0.13, 0x6f625a); for (const h of [5.5, 6.3]) bar(thin, at(m, o, h), at(m, o - s * 3.6, h), 0.05, 0x6f625a); bar(bag, at(m, o - s * 0.9, 5.95), at(m, o - s * 4.2, 5.95), 0.12, 0x2b2523, 0.62); bar(bag, at(m, o + s * 0.1, 5.9), at(m, o - s * 0.8, 5.9), 0.13, 0xe0a52a, 0.4); }
  for (const [m, sd] of R.r) { const s = sd ? 1 : -1, o = s * (W(m) + 1.5), p = at(m, o, 0), y = Math.min(p[1], c.terrainRaw(p[0], p[2])) - 0.3; bar(thin, [p[0], y, p[2]], at(m, o, 2.9), 0.035, 0xa4a9aa); sign(0.85, 0.8, (q, w, h) => { q.fillStyle = '#1d5aa8'; q.beginPath(); q.moveTo(w * 0.12, 4); q.quadraticCurveTo(w / 2, -h * 0.02, w * 0.88, 4); q.quadraticCurveTo(w * 1.03, h * 0.22, w * 0.9, h * 0.42); q.lineTo(w * 0.58, h * 0.95); q.quadraticCurveTo(w / 2, h * 1.02, w * 0.42, h * 0.95); q.lineTo(w * 0.1, h * 0.42); q.quadraticCurveTo(-w * 0.03, h * 0.22, w * 0.12, 4); q.fill(); q.fillStyle = '#f4f5f6'; q.font = 'bold 96px sans-serif'; q.textAlign = 'center'; q.textBaseline = 'middle'; q.fillText('406', w / 2, h * 0.38); }, at(m, o, 2.7), west(m)); }
  for (const [m, sd, toW] of R.curve) { const s = sd ? 1 : -1, o = s * (W(m) + 1.0), p = at(m, o, 0); post(thin, [p[0], p[1] - 0.5, p[2]], 3.3, 0.035, 0x57473b); sign(0.75, 0.75, (q, w, h) => { q.fillStyle = '#f2b51d'; q.fillRect(0, 0, w, h); q.strokeStyle = '#15161a'; q.lineWidth = 9; q.strokeRect(12, 12, w - 24, h - 24); q.translate(w / 2, h / 2); q.rotate(-Math.PI / 4); q.lineWidth = 22; q.beginPath(); q.moveTo(-30, 66); q.quadraticCurveTo(-30, -8, 26, -28); q.stroke(); q.fillStyle = '#15161a'; q.beginPath(); q.moveTo(18, -66); q.lineTo(74, -40); q.lineTo(32, 4); q.fill(); }, at(m, o, 2.7), toW ? west(m) : east(m), Math.PI / 4); }
  for (const m of R.school2) { const w = walkAt(m, 0)?.[3] || 1.5, o = -(W(m) + 0.35), p = at(m, o, 0); post(thin, p, 5.2, 0.07, 0x6b4a3c); bar(thin, at(m, o, 4.9), at(m, o + 1.9, 4.95), 0.05, 0x6b4a3c); sign(0.95, 0.85, (q, W2, h) => { q.fillStyle = '#1d5aa8'; q.beginPath(); q.moveTo(W2 / 2, 2); q.lineTo(W2 - 2, h - 2); q.lineTo(2, h - 2); q.fill(); q.fillStyle = '#f4f5f6'; for (const u of [0.42, 0.6]) { q.beginPath(); q.arc(W2 * u, h * 0.46, 15, 0, 7); q.fill(); q.fillRect(W2 * u - 12, h * 0.53, 24, 50); q.fillRect(W2 * u - 18, h * 0.72, 10, 42); q.fillRect(W2 * u + 8, h * 0.72, 10, 42); } }, at(m, o + 1.9, 4.8), west(m)); }

  // ---- 街灯（夜は灯る） ----
  const glow = c.hwyGlow || [];
  for (const [a, b, sd, step] of R.lamp) for (let m = a; m <= b; m += step) { const s = sd ? 1 : -1, o = s * (W(m) + (sd ? 2.55 : 2.9)); if (!sd && mouth(m, 0)) continue; const p = at(m, o, 0), y = c.kind[idx(m)] === 1 ? p[1] - 0.5 : Math.min(p[1], c.terrainRaw(p[0], p[2])) - 0.3; bar(thin, [p[0], y, p[2]], at(m, o, 8.2), 0.07, 0x8f9596); bar(thin, at(m, o, 8.2), at(m, o - s * 2.0, 8.7), 0.045, 0x8f9596); bar(thin, at(m, o - s * 1.9, 8.68), at(m, o - s * 2.6, 8.75), 0.13, 0x8f9596, 0.06); glow.push([...at(m, o - s * 2.25, 8.6), at(m, 0, 0)[1]]); }
  c.hwyGlow = glow;

  // 葉のかたまり：林・街路樹・植込み
  {
    const COL = [0x55793a, 0x3f6238, 0x6f8f42], geo = new THREE.IcosahedronGeometry(1, 1), mat = seasonal(new THREE.MeshLambertMaterial({ color: 0xffffff, flatShading: true }), 'broad'), m4 = new THREE.Matrix4(), Q = new THREE.Quaternion(), Y = new THREE.Vector3(0, 1, 0), K = new THREE.Color(), im = new THREE.InstancedMesh(geo, mat, shrubs.length);
    shrubs.forEach(([x, y, z, s, k], j) => { const q = hash(x * 3.1 + z); im.setMatrixAt(j, m4.compose(new THREE.Vector3(x, y, z), Q.setFromAxisAngle(Y, q * 6.28), new THREE.Vector3(s, s * 0.8, s))); im.setColorAt(j, K.setHex(COL[k]).multiplyScalar(0.85 + q * 0.3)); }); im.castShadow = im.receiveShadow = true; g.add(im);
  }
  for (const [b, r] of [[bag, true], [thin, !low]]) { const m = b.mesh(new THREE.MeshLambertMaterial({ vertexColors: true, ...DS })); m.receiveShadow = r; g.add(m); }
  if (net.p.length) { const m = net.mesh(new THREE.MeshBasicMaterial({ color: 0x5f6f6a, transparent: true, opacity: 0.22, depthWrite: false, ...DS })); m.castShadow = m.receiveShadow = false; g.add(m); }
}
