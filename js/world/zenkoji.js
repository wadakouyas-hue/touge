// 善光寺周回の景観（v0.165、yas の写真 15枚。写真は公開しない）。data.zk と data.town.fence の種類から作る。見た目だけで、当たりは塀だけ（town.js の fence）
// 場所は航空写真と写真で合わせた物。寸法・色と、写真に写っていない所は [推]。店や寺の名前の文字は入れない
import * as THREE from 'three';
import { Bag, tint } from './usui.js';
import { seasonal } from './season.js';
import { retro } from './headbeam.js';
const h32 = (i) => { i = (i ^ 61) ^ (i >>> 16); i = i + (i << 3); i = i ^ (i >>> 4); i = Math.imul(i, 0x27d4eb2d); i = i ^ (i >>> 15); return (i >>> 0) / 4294967296; };
const DS = { side: THREE.DoubleSide };

// 塀の模様を1枚の画像に帯で並べる。1帯 = 横4m（くり返し）× 縦1m
const ROW = { ishi: 0, kiri: 1, namako: 2, dobei: 3, kawara: 4, leaf: 5, ita: 6, plain: 7 }, ROWS = 8;
function wallTexture(anis) {
  const W = 512, H = 128, cv = document.createElement('canvas'); cv.width = W; cv.height = H * ROWS; const k = cv.getContext('2d'); let s = 11; const r = () => (s = (s * 16807) % 2147483647) / 2147483647;
  const row = (n, bg, f) => { k.save(); k.translate(0, n * H); k.beginPath(); k.rect(0, 0, W, H); k.clip(); k.fillStyle = bg; k.fillRect(0, 0, W, H); f(); k.restore(); };
  const g = (v, w = 0) => `rgb(${v | 0},${v - 3 + w | 0},${v - 12 + w | 0})`, wrap = (f) => { for (const d of [-W, 0, W]) { k.save(); k.translate(d, 0); f(); k.restore(); } };
  row(ROW.ishi, '#6d675d', () => { // 大きな自然石を積んだ土台：ゆがんだ石を2〜3段
    let y = 0; for (const h of [56, 44, 28]) { let x = -10; while (x < W - 24) { const w = Math.min(W - 10 - x, 44 + r() * 70), v = 158 + r() * 62, q = () => (r() - 0.5) * 13; wrapStone(x, y, w, h, v, [q(), q(), q(), q(), q(), q()]); x += w; } y += h; }
    function wrapStone(x, y, w, h, v, q) { wrap(() => { k.fillStyle = g(v, 2); k.beginPath(); k.moveTo(x + 4 + q[0], y + 3); k.lineTo(x + w * 0.5, y + 2 + Math.abs(q[1]) * 0.5); k.lineTo(x + w - 3 + q[2] * 0.4, y + 4); k.lineTo(x + w - 2, y + h * 0.6 + q[3]); k.lineTo(x + w - 9, y + h - 2); k.lineTo(x + 7, y + h - 2 + q[4] * 0.2); k.lineTo(x + 2, y + h * 0.5 + q[5]); k.closePath(); k.fill(); }); }
  });
  row(ROW.kiri, '#77736a', () => { for (let y = 0; y < 3; y++) for (let x = 0; x < 6; x++) wrap(() => { const v = 150 + h32(y * 17 + x + 5) * 52; k.fillStyle = g(v, 3); k.fillRect(x * W / 6 + (y % 2) * W / 12 + 1.5, y * H / 3 + 1.5, W / 6 - 3, H / 3 - 3); }); });
  row(ROW.namako, '#4f575d', () => { // なまこ壁：黒い平瓦を斜めに張り、目地を白く盛る
    k.strokeStyle = '#eceae3'; k.lineWidth = 10; const p = 64; for (let x = -W; x < W * 2; x += p) { k.beginPath(); k.moveTo(x, 0); k.lineTo(x + H, H); k.moveTo(x, H); k.lineTo(x + H, 0); k.stroke(); } k.fillStyle = '#eceae3'; k.fillRect(0, 0, W, 5); k.fillRect(0, H - 5, W, 5);
  });
  row(ROW.dobei, '#e9ddc4', () => { for (let q = 0; q < 60; q++) { k.fillStyle = `rgba(${r() < 0.6 ? '150,128,96' : '255,250,236'},.10)`; k.fillRect(r() * W, 0, 8 + r() * 40, H); } k.fillStyle = '#5b4a3b'; for (let x = 0; x < W; x += W / 2) k.fillRect(x, 0, 15, H); k.fillRect(0, 0, W, 9); });
  row(ROW.kawara, '#565c61', () => { for (let x = 0; x < 16; x++) { const c = x * 32, d = k.createLinearGradient(c, 0, c + 32, 0); d.addColorStop(0, '#2f3437'); d.addColorStop(0.3, '#8a9196'); d.addColorStop(0.55, '#565c61'); d.addColorStop(1, '#3a4044'); k.fillStyle = d; k.fillRect(c, 0, 32, H); } k.fillStyle = 'rgba(25,28,30,.55)'; for (let y = 0; y < 4; y++) k.fillRect(0, y * 32, W, 3); });
  row(ROW.leaf, '#7d8f60', () => { for (let q = 0; q < 2600; q++) { const x = r() * W, y = r() * H, v = 0.55 + r() * 0.8; k.fillStyle = `rgb(${120 * v | 0},${142 * v | 0},${84 * v | 0})`; wrap(() => k.fillRect(x, y, 5 + v * 4, 4 + v * 3)); } });
  row(ROW.ita, '#b98a5a', () => { for (let x = 0; x < 20; x++) { const v = 0.78 + r() * 0.4; k.fillStyle = `rgb(${178 * v | 0},${128 * v | 0},${82 * v | 0})`; k.fillRect(x * W / 20 + 1, 0, W / 20 - 2, H); } });
  row(ROW.plain, '#fbfaf5', () => { for (let q = 0; q < 26; q++) { k.fillStyle = 'rgba(120,112,98,.05)'; k.fillRect(r() * W, 0, 10 + r() * 50, H); } });
  const t = new THREE.CanvasTexture(cv); t.wrapS = THREE.RepeatWrapping; t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = anis; return t;
}
function netTexture() { const cv = document.createElement('canvas'); cv.width = cv.height = 64; const k = cv.getContext('2d'); k.strokeStyle = '#2f9a78'; k.lineWidth = 5; for (const [a, b, c, d] of [[0, 0, 64, 64], [0, 64, 64, 0]]) { k.beginPath(); k.moveTo(a, b); k.lineTo(c, d); k.stroke(); } const t = new THREE.CanvasTexture(cv); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.colorSpace = THREE.SRGBColorSpace; return t; }

export const ZK_WALLS = new Set(['ishi', 'namako', 'shiro', 'kiiro', 'hedgeStone', 'hedge', 'net', 'pipe', 'gpipe', 'black', 'aka', 'koran', 'ueki']);
export function buildZenkoji(c, g, anis = 8) {
  const T = c.town, D = T.D, Z = c.data.zk, N = T.N, low = c.lowDetail, wall = new Bag(), bag = new Bag(), thin = new Bag(), net = new Bag(), blobs = { broad: [], cedar: [], larch: [] };
  const Lp = c.lapLen, pos = (m) => { const s = ((T.S0 + m) % Lp + Lp) % Lp, i = c.idxAtS(s) % N, j = (i + 1) % N, e = (i + 1 < c.n ? c.s[i + 1] : Lp) - c.s[i], t = Math.min(1, Math.max(0, (s - c.s[i]) / (e || 1))); return [i, j, t]; };
  const lerp = (a, b, t) => a + (b - a) * t, edgeY = (i, sg) => c.py[i] + c.cross(sg * c.hw[i], i);
  // 道の端から外へ o m・端の高さから h m（sg = 左 -1／右 1）
  const E = (m, sg, o, h) => { const [i, j, t] = pos(m), P = (n) => T.at(n, sg * (c.hw[n] + o)), a = P(i), b = P(j); return [lerp(a[0], b[0], t), lerp(edgeY(i, sg), edgeY(j, sg), t) + h, lerp(a[1], b[1], t)]; };
  const R = (m, lat, h = 0.03) => { const [i, j, t] = pos(m), a = T.at(i, lat), b = T.at(j, lat); return [lerp(a[0], b[0], t), lerp(c.py[i] + c.cross(lat, i), c.py[j] + c.cross(lat, j), t) + h, lerp(a[1], b[1], t)]; };
  const yawAt = (m) => c.yawAt(pos(m)[0]), sgn = (sd) => (sd ? 1 : -1);
  const G = (m, sg, o, h = 0) => { const p = E(m, sg, o, 0); p[1] = T.yAt(p[0], p[2]) + h; return p; };
  const bar = (B, a, b, w, hex, hh = w) => { // a から b への角材（太さ w、高さ hh）
    const d = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], L = Math.hypot(...d) || 1, up = Math.abs(d[1] / L) > 0.8 ? [1, 0, 0] : [0, 1, 0]; let x = [d[1] * up[2] - d[2] * up[1], d[2] * up[0] - d[0] * up[2], d[0] * up[1] - d[1] * up[0]]; const l = Math.hypot(...x) || 1; x = x.map((v) => v / l * w / 2);
    let y = [x[1] * d[2] - x[2] * d[1], x[2] * d[0] - x[0] * d[2], x[0] * d[1] - x[1] * d[0]]; const q = Math.hypot(...y) || 1; y = y.map((v) => v / q * hh / 2); const C = (p, i, j) => [p[0] + x[0] * i + y[0] * j, p[1] + x[1] * i + y[1] * j, p[2] + x[2] * i + y[2] * j], K = [[-1, -1], [1, -1], [1, 1], [-1, 1]];
    for (let i = 0; i < 4; i++) { const [e, f] = K[i], [u, v] = K[(i + 1) % 4]; B.quad(C(a, e, f), C(a, u, v), C(b, u, v), C(b, e, f), tint(hex, [0.8, 1, 1.05, 1][i])); }
    B.quad(C(b, -1, -1), C(b, 1, -1), C(b, 1, 1), C(b, -1, 1), tint(hex, 1.05));
  };
  const post = (B, p, h, w, hex) => bar(B, p, [p[0], p[1] + h, p[2]], w, hex);
  const local = (x, y, z, yaw) => { const co = Math.cos(yaw), si = Math.sin(yaw); return (a, h, b) => [x + co * a + si * b, y + h, z - si * a + co * b]; }; // a = 右、b = 後ろ
  const box = (B, L, x0, x1, y0, y1, z0, z1, hex) => { const q = [[x0, z0], [x1, z0], [x1, z1], [x0, z1]]; for (let i = 0; i < 4; i++) { const [a, b] = q[i], [d, e] = q[(i + 1) % 4]; B.quad(L(a, y0, b), L(d, y0, e), L(d, y1, e), L(a, y1, b), tint(hex, i % 2 ? 0.94 : 1)); } B.quad(...q.map(([a, b]) => L(a, y1, b)), tint(hex, 1.05)); B.quad(...q.map(([a, b]) => L(a, y0, b)), tint(hex, 0.7)); };
  const gable = (B, L, w, d, h, r, ov, hex) => { for (const s of [-1, 1]) B.quad(L(-w / 2 - ov, h, s * (d / 2 + ov)), L(w / 2 + ov, h, s * (d / 2 + ov)), L(w / 2 + ov, h + r, 0), L(-w / 2 - ov, h + r, 0), tint(hex, s < 0 ? 1 : 0.9)); for (const s of [-1, 1]) B.tri(L(s * w / 2, h, -d / 2), L(s * w / 2, h, d / 2), L(s * w / 2, h + r * 0.92, 0), tint(0xe8e3d6, 1)); };

  // ---- 塀・柵・生け垣 ----
  for (const sd of [0, 1]) for (let i = 0; i < N; i++) {
    const k = T.fence[sd][i], j = (i + 1) % N, sg = sgn(sd); if (!k || !ZK_WALLS.has(k) || T.fence[sd][j] !== k) continue;
    const o = (n) => c.foff[sd][n] + 0.1, P = (n, a, y) => { const [x, z] = T.at(n, sg * (c.hw[n] + o(n) + a)); return [x, edgeY(n, sg) + y, z]; }, u0 = i * 0.5, u1 = u0 + 0.5, v = 0.92 + h32(i * 7 + sd) * 0.14;
    const face = (a0, y0, a1, y1, row, hex, f = v, n0 = 0, n1 = 1) => { const V = (t) => 1 - (row + 1 - (0.02 + t * 0.96)) / ROWS; wall.quad(P(i, a0, y0), P(j, a0, y0), P(j, a1, y1), P(i, a1, y1), tint(hex, f), [u0, V(n0)], [u1, V(n0)], [u1, V(n1)], [u0, V(n1)]); };
    const tiles = (h, t, r = 0.34) => { face(-0.24, h - 0.04, t / 2, h + r, ROW.kawara, 0xffffff, 1); face(t + 0.24, h - 0.04, t / 2, h + r, ROW.kawara, 0xffffff, 0.9); face(-0.24, h - 0.12, -0.24, h - 0.04, ROW.kawara, 0x8d9498, 1, 0, 0.1); face(t / 2 - 0.09, h + r - 0.03, t / 2 - 0.05, h + r + 0.12, ROW.kawara, 0xb8bfc4, 1, 0, 0.12); face(t / 2 - 0.05, h + r + 0.12, t / 2 + 0.09, h + r - 0.03, ROW.kawara, 0xb8bfc4, 1, 0, 0.12); };
    const ends = (h, t, hex) => { for (const [n, m] of [[i, (i + N - 1) % N], [j, (j + 1) % N]]) if (T.fence[sd][m] !== k) wall.quad(P(n, 0, -0.5), P(n, t, -0.5), P(n, t, h), P(n, 0, h), tint(hex, 0.95), [0, 0.02], [0.1, 0.02], [0.1, 0.1], [0, 0.1]); };
    if (k === 'ishi') { face(0, -0.5, 0.1, 1.2, ROW.ishi, 0xffffff); face(0.14, 1.2, 0.14, 1.9, ROW.dobei, 0xffffff, 1); face(0.5, -0.3, 0.5, 1.9, ROW.dobei, 0xffffff, 0.9); tiles(1.9, 0.62); ends(1.9, 0.5, 0xd8ccb2); }
    else if (k === 'namako') { face(0, -0.5, 0.05, 0.75, ROW.kiri, 0xf2f0ea); face(0.08, 0.75, 0.08, 1.55, ROW.namako, 0xffffff, 1); face(0.06, 1.55, 0.08, 2.1, ROW.plain, 0xf6f4ec, 1); face(0.5, -0.3, 0.5, 2.1, ROW.plain, 0xf0eee6, 0.95); tiles(2.1, 0.58); ends(2.1, 0.5, 0xf0eee6); }
    else if (k === 'shiro') { face(0, -0.5, 0.03, 0.4, ROW.kiri, 0xe8e6df); face(0.05, 0.4, 0.05, 1.6, ROW.plain, 0xf6f4ec, 1); face(0.42, -0.3, 0.42, 1.6, ROW.plain, 0xf0eee6, 0.95); tiles(1.6, 0.48, 0.3); ends(1.6, 0.42, 0xf0eee6); }
    else if (k === 'kiiro') { face(0, -0.5, 0.03, 0.35, ROW.kiri, 0xe8e2d4); face(0.05, 0.35, 0.05, 1.75, ROW.plain, 0xf2dfae, 1); face(0.42, -0.3, 0.42, 1.75, ROW.plain, 0xeedcae, 0.95); tiles(1.75, 0.48, 0.32); ends(1.75, 0.42, 0xeedcae); }
    else if (k === 'hedgeStone' || k === 'hedge') { const b = k === 'hedge' ? 0 : 0.75, h = b + (k === 'hedge' ? 1.05 : 0.7) + h32(i * 3) * 0.1, d = k === 'hedge' ? 0.8 : 1.0; if (b) { face(0, -0.5, 0.04, b, ROW.kiri, 0xf4f1e8); face(0, b, 0.3, b, ROW.kiri, 0xf0ede4, 1.05, 0, 0.2); } const e = b ? 0.22 : 0; face(e, b - (b ? 0 : 0.3), e + 0.06, h, ROW.leaf, 0xc8dca0); face(e + 0.06, h, e + d, h + 0.03, ROW.leaf, 0xdcf0b0, 1.08); face(e + d + 0.05, -0.3, e + d, h + 0.03, ROW.leaf, 0xb8cc94, 0.9); }
    else if (k === 'ueki') { face(0, -0.2, 0.06, 0.34, ROW.ishi, 0xd8cdb8, 1, 0.1, 0.6); face(0.06, 0.34, 3.2, 0.5, ROW.leaf, 0xc6d089, 1.05); if (h32(i * 5) < 0.6) face(0.4, 0.3, 0.7, 0.85 + h32(i) * 0.25, ROW.leaf, 0xb9cc84), face(0.7, 0.85 + h32(i) * 0.25, 1.7, 0.45, ROW.leaf, 0xcfe09a, 1.05); }
    else if (k === 'net') { // 緑の金網と、その奥の低い生け垣（写真 01・03）
      net.quad(P(i, 0, 0.08), P(j, 0, 0.08), P(j, 0, 1.45), P(i, 0, 1.45), [1, 1, 1], [i * 14, 0], [i * 14 + 14, 0], [i * 14 + 14, 10], [i * 14, 10]); post(thin, P(i, 0, -0.3), 1.8, 0.06, 0x2b8a6c); bar(thin, P(i, 0, 1.46), P(j, 0, 1.46), 0.05, 0x2f9a78);
      const h = 0.95 + h32(i * 3) * 0.12; face(0.55, -0.4, 0.6, h, ROW.leaf, 0xe2dc80); face(0.6, h, 1.5, h, ROW.leaf, 0xf4ec90, 1.08); face(1.5, -0.3, 1.5, h, ROW.leaf, 0xd0cc78, 0.9);
    } else if (k === 'pipe') { post(thin, P(i, 0, -0.3), 1.2, 0.09, 0xeeeeea); for (const y of [0.42, 0.8]) bar(thin, P(i, 0, y), P(j, 0, y), 0.055, 0xf4f4f0); }
    else if (k === 'gpipe') { bar(thin, P(i, -0.1, 0.58), P(j, -0.1, 0.58), 0.07, 0xf4f4f0, 0.32); post(thin, P(i, 0.02, -0.3), 1.65, 0.09, 0xe9e9e5); for (const y of [0.95, 1.13, 1.32]) bar(thin, P(i, 0.02, y), P(j, 0.02, y), 0.045, 0xf4f4f0); }
    else if (k === 'black') { for (const y of [0.15, 1.2]) bar(thin, P(i, 0, y), P(j, 0, y), 0.05, 0x26282a); const n = low ? 6 : 12; for (let q = 0; q < n; q++) { const t = q / n, a = P(i, 0, 0.1), b = P(j, 0, 0.1); post(thin, [lerp(a[0], b[0], t), lerp(a[1], b[1], t), lerp(a[2], b[2], t)], 1.2, q ? 0.028 : 0.07, 0x2b2d30); } }
    else if (k === 'aka') { post(thin, P(i, 0, -0.3), 1.4, 0.16, 0x7a3a2c); for (const y of [0.3, 0.62, 0.95]) bar(thin, P(i, 0, y), P(j, 0, y), 0.09, 0x8a4434, 0.11); }
    else if (k === 'koran') { post(bag, P(i, 0.1, -0.3), 1.18, 0.24, 0x4b4d4e); bar(bag, P(i, 0.1, 0.92), P(i, 0.1, 1.0), 0.32, 0x5b5d5e); bar(bag, P(i, 0.1, 0.62), P(j, 0.1, 0.62), 0.16, 0x55585a, 0.12); bar(bag, P(i, 0.1, 0.12), P(j, 0.1, 0.12), 0.2, 0x5f6264, 0.24); }
  }

  // ---- 路面の線：中央線とゼブラ ----
  const lines = new Bag(), W1 = [1, 1, 1], ln = (a, b, l0, l1, w = 0.075) => { for (let m = a; m < b; m += 2) { const n = Math.min(b, m + 2), f = (q) => lerp(l0, l1, (q - a) / (b - a)); lines.quad(R(m, f(m) - w), R(m, f(m) + w), R(n, f(n) + w), R(n, f(n) - w), W1); } };
  const cross = (m) => (c.data.zebra || []).some((z) => m > z - 4 && m < z + 6);
  for (const [a, b, k] of D.cl) for (let m = a; m < b; m += 2) { if (cross(m) || cross(m + 2)) continue; if (k === 2) ln(m, Math.min(b, m + 2), 0, 0); else if (Math.floor((m - a) / 5) % 2 === 0) for (const o of k === 3 ? [-0.14, 0.14] : [0]) ln(m, Math.min(b, m + 2), o, o, k === 3 ? 0.06 : 0.075); }
  for (const [a, b, i0, o0, i1, o1] of D.zeb) { const L = (m) => { const t = (m - a) / (b - a); return [lerp(i0, i1, t), lerp(o0, o1, t)]; }; ln(a, b, i0, i1, 0.08); ln(a, b, o0, o1, 0.08); for (let m = a + 1; m < b - 1.6; m += 2.4) { const [p] = L(m), [, q] = L(m + 1.4), [r] = L(m + 0.5), [, s] = L(m + 1.9); if (q - p > 0.5) lines.quad(R(m, p), R(m + 0.5, r), R(Math.min(b, m + 1.9), s), R(m + 1.4, q), W1); } }
  { const m = lines.mesh(retro(new THREE.MeshBasicMaterial({ color: 0xeeeeea, ...DS, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -3 }))); m.castShadow = false; g.add(m); }

  // ---- 石の広場（写真 13）と、池 ----
  for (const [a, b] of Z.plaza) for (let m = a; m < b; m += 2) for (let o = 1.2; o < 8.9; o += 2.6) { const n = m + 2, e = o + 2.6, q = [G(m, -1, o, 0.03), G(n, -1, o, 0.03), G(n, -1, e, 0.03), G(m, -1, e, 0.03)]; if (c.nearestRoad(q[2][0], q[2][2], null)?.d < 4) continue; bag.quad(...q, tint(0xc3beb3, 0.95 + h32(m * 5 + o * 3 | 0) * 0.08)); }
  const pool = (P, up, hex) => { const pt = []; for (let k = 0; k < P.length; k += 2) pt.push([P[k], P[k + 1]]); const y = Math.max(...pt.map(([x, z]) => c.terrainRaw(x, z))) + up; bag.quad(...pt.map(([x, z]) => [x, y, z]), tint(hex, 1)); };
  pool(Z.pond, 0.12, 0x3f5148); pool(Z.lotus, 0.2, 0x5f8a4c);

  // ---- 車止め・街灯・信号・案内標識 ----
  for (const [a, b, sd, st] of Z.boll) for (let m = a; m < b; m += st) { if (T.open[sd][pos(m)[0]]) continue; const p = E(m, sgn(sd), 0.32, -0.1); post(bag, p, 0.66, 0.26, 0x8e8c86); post(bag, [p[0], p[1] + 0.66, p[2]], 0.1, 0.2, 0xa3a19a); }
  const glow = c.hwyGlow || [], BR = 0x4b3a30;
  for (const [m, sd] of Z.light) { const sg = sgn(sd), o = T.stone[pos(m)[0]] ? 1.0 : 0.85, p = E(m, sg, o, -0.2), q = E(m, sg, o - 1.5, 6.7), t = E(m, sg, o, 6.5); post(thin, p, 6.75, 0.13, BR); bar(thin, t, q, 0.08, BR); const e = E(m, sg, o - 2.0, 6.7); bar(thin, q, e, 0.26, 0x5a4a40, 0.12); glow.push([e[0], e[1] - 0.1, e[2], p[1] + 0.2]); }
  c.hwyGlow = glow;
  for (const [m, sd, dir] of Z.signal) { // 横長の信号機。茶色の柱から道の上へ腕を出す
    const sg = sgn(sd), p = E(m, sg, 0.95, -0.2), a = E(m, sg, 0.95, 5.8), b = E(m, sg, -2.6, 5.9), y = yawAt(m) + (dir > 0 ? 0 : Math.PI); post(thin, p, 6.5, 0.16, BR); bar(thin, a, b, 0.09, BR); const L = local(b[0], b[1] - 0.35, b[2], y);
    box(thin, L, -0.65, 0.65, -0.21, 0.21, -0.09, 0.09, 0x4a4038); [0x1fd8a8, 0x3a3428, 0x3a2422].forEach((h, k) => { const x = -0.42 + k * 0.42, C = 10; for (let q = 0; q < C; q++) { const f = (n) => L(x + Math.cos(n / C * 6.283) * 0.15, Math.sin(n / C * 6.283) * 0.15, 0.1); lampB.tri(L(x, 0, 0.1), f(q), f(q + 1), tint(h, 1)); } box(thin, L, x - 0.17, x + 0.17, 0.15, 0.19, 0.09, 0.3, 0x3f362f); });
  }
  for (const [m, sd, kind] of Z.guide) { // 青い案内標識。地名は入れず、矢印と県道の番号だけ
    const sg = sgn(sd), o = c.foff[sd][pos(m)[0]] + (kind === 1 ? 1.1 : 0.5), dir = kind < 0 ? -1 : 1, p = E(m, sg, o, -0.3), col = kind === 1 ? 0x57402f : 0x9aa0a2; post(thin, p, 6.6, 0.16, col); for (const h of [5.0, 6.0]) bar(thin, E(m, sg, o, h), E(m, sg, o - 3.3, h), 0.08, col);
    const cv = document.createElement('canvas'); cv.width = 256; cv.height = 192; const q = cv.getContext('2d'); q.fillStyle = '#1d5fae'; q.fillRect(0, 0, 256, 192); q.strokeStyle = q.fillStyle = '#f4f5f6'; q.lineWidth = 5; q.strokeRect(6, 6, 244, 180); q.lineWidth = 15; q.beginPath(); q.moveTo(96, 170); q.lineTo(96, 58); q.moveTo(96, 112); q.lineTo(174, 112); q.stroke(); q.beginPath(); q.moveTo(96, 24); q.lineTo(72, 62); q.lineTo(120, 62); q.fill(); q.beginPath(); q.moveTo(210, 112); q.lineTo(172, 88); q.lineTo(172, 136); q.fill(); q.fillStyle = '#f4f5f6'; q.beginPath(); for (let k = 0; k < 6; k++) q.lineTo(196 + Math.cos(k * 1.0472) * 32, 46 + Math.sin(k * 1.0472) * 27); q.fill(); q.fillStyle = '#1d5fae'; q.font = 'bold 30px sans-serif'; q.textAlign = 'center'; q.textBaseline = 'middle'; q.fillText('37', 196, 47);
    const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; const e = new THREE.Mesh(new THREE.PlaneGeometry(2.3, 1.7), retro(new THREE.MeshBasicMaterial({ map: t, color: 0xd8d8d8, ...DS }), 3)), b = E(m, sg, o - 2.0, 5.5), y = yawAt(m) + (dir > 0 ? 0 : Math.PI); e.position.set(b[0] + Math.sin(y) * 0.1, b[1], b[2] + Math.cos(y) * 0.1); e.rotation.y = y; g.add(e);
  }

  // ---- 木：松（赤い幹・横に広がる枝葉）・もみじ・いちょう ----
  const tree = (x, z, h, seed, kind) => {
    const y = c.terrainRaw(x, z), b = Math.max(y, T.yAt(x, z)) - 0.3, q = (n) => h32(seed * 97 + n * 13), a0 = q(1) * 6.28;
    if (kind === 'pine') { const X = Math.cos(a0) * h * 0.09, V = Math.sin(a0) * h * 0.09, mid = [x + X, b + h * 0.5, z + V], top = [x + X * 0.3, b + h * 0.92, z + V * 0.3]; bar(bag, [x, b, z], mid, h * 0.035, 0x8a5a42); bar(bag, mid, top, h * 0.024, 0xa0664a); const n = low ? 6 : 9; for (let k = 0; k < n; k++) { const t = 0.42 + 0.56 * k / (n - 1), a = a0 + k * 2.4, r = h * (0.27 * (1.12 - t) + 0.06) * (k === n - 1 ? 0 : 1), px = x + X * (1 - t) + Math.cos(a) * r, pz = z + V * (1 - t) + Math.sin(a) * r, py = b + h * t; if (r && !low) bar(bag, [x + X * (1 - t), py - h * 0.05, z + V * (1 - t)], [px, py, pz], h * 0.013, 0x8a5a42); blobs.cedar.push([px, py + h * 0.02, pz, h * (0.17 - 0.05 * t) * (0.9 + q(k + 5) * 0.3), 0.42, 0x4f6b38]); } return; }
    bar(bag, [x, b, z], [x + (q(2) - 0.5) * h * 0.1, b + h * 0.62, z + (q(3) - 0.5) * h * 0.1], h * 0.03, kind === 'icho' ? 0x7d7263 : 0x5e4d40); const n = kind === 'icho' ? 5 : 4;
    for (let k = 0; k < n; k++) { const t = kind === 'icho' ? 0.36 + 0.5 * k / (n - 1) : 0.55 + 0.28 * k / (n - 1), a = a0 + k * 2.2, r = h * (kind === 'icho' ? 0.1 * (1 - k / n) : 0.2 * (1 - k / n / 1.2)); blobs[kind === 'icho' ? 'larch' : 'broad'].push([x + Math.cos(a) * r, b + h * t, z + Math.sin(a) * r, h * (kind === 'icho' ? 0.2 - 0.02 * k : 0.25), kind === 'icho' ? 1 : 0.75, [0x6f8f45, 0x7d9a4c, 0x67883f][k % 3]]); }
  };
  const put = (list, kind) => list.forEach(([m, sd, o, h], k) => { const p = E(m, sgn(sd), o, 0), r = c.nearestRoad(p[0], p[2], null); if (r && r.d < r.hw + 1.2) return; if (T.nearWall(p[0], p[2], 1)) return; tree(p[0], p[2], h, k + m, kind); });
  put(Z.pine, 'pine'); put(Z.maple, 'maple'); put(Z.icho, 'icho');

  // ---- 石灯籠・大仏・門・小屋・バス停・店先・のぼり ----
  const ST = 0x96938a, toro = (m, sd, o, k = 1) => { const p = G(m, sgn(sd), o), L = local(p[0], p[1], p[2], yawAt(m)), B = (w, a, b, h) => box(bag, L, -w * k / 2, w * k / 2, a * k, b * k, -w * k / 2, w * k / 2, h); B(1.5, -0.3, 0.3, ST); B(1.05, 0.3, 0.55, 0xa29f96); B(0.42, 0.55, 1.7, ST); B(0.95, 1.7, 1.95, 0xa29f96); B(0.6, 1.95, 2.5, 0xb9b29a); for (let s = 0; s < 4; s++) { const a = s * Math.PI / 2, f = (e, h, r) => L(Math.cos(a + e) * r, h * k, Math.sin(a + e) * r); bag.tri(f(-0.785, 2.5, 1.05 * k), f(0.785, 2.5, 1.05 * k), L(0, 3.05 * k, 0), tint(0x8a877f, s % 2 ? 0.92 : 1)); } B(0.22, 3.0, 3.3, ST); };
  for (const [m, sd] of Z.toro) toro(m, sd, 3.4, 0.95);
  { const [m, sd, o] = Z.buddha, p = G(m, sgn(sd), o), L = local(p[0], p[1], p[2], yawAt(m)), col = 0x6f7a74; box(bag, L, -1.6, 1.6, -0.4, 1.1, -1.4, 1.4, 0x9a978d); box(bag, L, -1.25, 1.25, 1.1, 1.6, -1.1, 1.1, 0x8a877e);
    const lathe = (pr, sx, sz, dz) => { const n = 10; for (let k = 0; k + 1 < pr.length; k++) for (let s = 0; s < n; s++) { const f = (q, [r, h]) => L(Math.cos(q / n * 6.283) * r * sx, h, Math.sin(q / n * 6.283) * r * sz + dz); bag.quad(f(s, pr[k]), f(s + 1, pr[k]), f(s + 1, pr[k + 1]), f(s, pr[k + 1]), tint(col, 0.9 + 0.12 * (k % 2))); } };
    lathe([[1.15, 1.6], [1.2, 1.85], [0.95, 2.1], [0.6, 2.2]], 1, 0.8, 0.1); lathe([[0.62, 2.0], [0.72, 2.7], [0.6, 3.1], [0.22, 3.25]], 1, 0.7, 0); lathe([[0.2, 3.2], [0.36, 3.45], [0.38, 3.75], [0.25, 4.0], [0.14, 4.05], [0.12, 4.18], [0, 4.22]], 1, 1, 0); }
  { const [m, sd] = Z.gate, sg = sgn(sd), p = E(m, sg, 1.0, 0), L = local(p[0], p[1], p[2], yawAt(m) + Math.PI / 2); for (const s of [-1, 1]) for (const t of [-0.7, 0.7]) box(bag, L, s * 1.25 - 0.1, s * 1.25 + 0.1, -0.3, 2.5, t - 0.1, t + 0.1, 0x54443a); box(bag, L, -1.35, 1.35, 2.3, 2.5, -0.1, 0.1, 0x54443a); for (const s of [-1, 1]) box(bag, L, s * 0.6 - 0.55, s * 0.6 + 0.55, 0.1, 1.9, -0.05, 0.05, 0x6b5646); gable(bag, L, 3.0, 1.9, 2.5, 0.75, 0.45, 0x5a6166); }
  { const [m, sd] = Z.hut, p = G(m, sgn(sd), 3.2), L = local(p[0], p[1], p[2], yawAt(m)); box(bag, L, -1.1, 1.1, -0.2, 2.3, -1.6, 1.6, 0xeeeeea); box(bag, L, -1.13, -0.6, 1.0, 1.8, -1.2, 1.2, 0x4e5a62); box(bag, L, -1.3, 1.3, 2.3, 2.45, -1.8, 1.8, 0xd8d8d2); }
  { const [m, sd] = Z.busstop, sg = sgn(sd), a = E(m - 4, sg, 0.9, 2.65), L = (u, h, b) => E(m + b, sg, 1.9 + u, h); box(bag, L, -1.0, 1.0, 2.6, 2.75, -4.2, 4.2, 0x6c6a66); for (const t of [-3.6, 0, 3.6]) post(thin, L(0.75, 0, t), 2.6, 0.12, BR); box(bag, L, 0.3, 0.7, 0.35, 0.45, -2.5, 2.5, 0x9a7a55); for (const t of [-1.8, 1.8]) box(bag, L, 0.35, 0.65, 0, 0.35, t - 0.05, t + 0.05, 0x55504b); }
  for (const [m, sd, hex] of Z.awning) { const sg = sgn(sd), f = (q, o, h) => E(q, sg, o, h); bag.quad(f(m - 4, 2.7, 3.0), f(m + 4, 2.7, 3.0), f(m + 4, 1.4, 2.45), f(m - 4, 1.4, 2.45), tint(hex, 1)); bag.quad(f(m - 4, 1.4, 2.45), f(m + 4, 1.4, 2.45), f(m + 4, 1.4, 2.2), f(m - 4, 1.4, 2.2), tint(hex, 0.85)); }
  { const [m, sd] = Z.cafe, sg = sgn(sd); for (const [d, o] of [[-3, 4.2], [2.5, 4.8], [7.5, 4.4]]) { const p = G(m + d, sg, o); if (T.nearWall(p[0], p[2], 0)) continue; post(thin, p, 2.4, 0.05, 0xd8d8d2); for (let k = 0; k < 8; k++) { const f = (q) => [p[0] + Math.cos(q * 0.7854) * 1.35, p[1] + 2.05, p[2] + Math.sin(q * 0.7854) * 1.35]; bag.tri(f(k), f(k + 1), [p[0], p[1] + 2.55, p[2]], tint(0xc8352e, k % 2 ? 0.92 : 1)); } const L = local(...p, 0); box(bag, L, -0.45, 0.45, 0.68, 0.74, -0.45, 0.45, 0x8a5a3c); for (const s of [-1, 1]) box(bag, L, s * 0.85 - 0.2, s * 0.85 + 0.2, 0, 0.45, -0.2, 0.2, 0x6b4a34); }
    for (let d = -8; d < 14; d += 2.6) { const p = E(m + d, sg, 1.45, 0.1); for (let k = 0; k < 6; k++) { const f = (q, r, h) => [p[0] + Math.cos(q * 1.0472) * r, p[1] + h, p[2] + Math.sin(q * 1.0472) * r]; bag.quad(f(k, 0.16, 0), f(k + 1, 0.16, 0), f(k + 1, 0.03, 0.62), f(k, 0.03, 0.62), tint(0xd8492c, 1)); } } }
  Z.flags.forEach(([m, sd, o], k) => { const p = G(m, sgn(sd), o), y = yawAt(m), h = [0x7a4a86, 0xeeeae0, 0xb03a34][k % 3]; post(thin, p, 3.4, 0.045, 0xd8d8d2); const f = (a, e) => [p[0] + Math.cos(y) * a, p[1] + e, p[2] - Math.sin(y) * a]; bag.quad(f(0.04, 1.1), f(0.62, 1.1), f(0.62, 3.3), f(0.04, 3.3), tint(h, 1)); box(bag, local(...p, y), -0.2, 0.2, 0, 0.18, -0.2, 0.2, 0x3a3a3a); });

  // ---- 1つの形にまとめて置く ----
  g.add(wall.mesh(seasonal(new THREE.MeshLambertMaterial({ map: wallTexture(anis), vertexColors: true, ...DS }), 'ground')));
  g.add(bag.mesh(new THREE.MeshLambertMaterial({ vertexColors: true, ...DS })));
  { const m = thin.mesh(new THREE.MeshLambertMaterial({ vertexColors: true, ...DS })); m.castShadow = !low; g.add(m); }
  { const m = lampB.mesh(new THREE.MeshBasicMaterial({ vertexColors: true, ...DS })); m.castShadow = m.receiveShadow = false; g.add(m); lampB = new Bag(); }
  { const m = net.mesh(new THREE.MeshLambertMaterial({ map: netTexture(), transparent: true, depthWrite: false, ...DS })); m.castShadow = false; g.add(m); }
  const geo = new THREE.IcosahedronGeometry(1, low ? 0 : 1), M4 = new THREE.Matrix4(), Q = new THREE.Quaternion(), Y = new THREE.Vector3(0, 1, 0), K = new THREE.Color();
  { const a = geo.attributes.position; for (let i = 0; i < a.count; i++) { const s = 0.86 + h32(Math.round(a.getX(i) * 50) * 7 + Math.round(a.getY(i) * 50) * 131 + Math.round(a.getZ(i) * 50) * 17 + 9999) * 0.24; a.setXYZ(i, a.getX(i) * s, a.getY(i) * s, a.getZ(i) * s); } geo.computeVertexNormals(); }
  for (const [k, L] of Object.entries(blobs)) if (L.length) { const im = new THREE.InstancedMesh(geo, seasonal(new THREE.MeshLambertMaterial({ color: 0xffffff, flatShading: true }), k), L.length); L.forEach(([x, y, z, r, f, h], i) => { im.setMatrixAt(i, M4.compose(new THREE.Vector3(x, y, z), Q.setFromAxisAngle(Y, h32(i) * 6.28), new THREE.Vector3(r, r * f, r))); im.setColorAt(i, K.setHex(h).multiplyScalar(0.88 + h32(i * 3 + 1) * 0.26)); }); im.castShadow = im.receiveShadow = true; g.add(im); }
}
let lampB = new Bag();
