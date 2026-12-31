// 地蔵峠（v0.164、yas の写真4枚 2026-12-31、data.jizo）：亀の甲のひび、さびた鉄の門と塀、工場、公衆トイレ、待避所の草の島、峠の電柱、林の下草
// 見た目だけで、当たり判定はなし。寸法と、写真に無い所の範囲は [推]。看板・建物に文字や印は入れない
import * as THREE from 'three';
import { Bag, tint } from './usui.js';
import { seasonal } from './season.js';

const DS = { side: THREE.DoubleSide }, clamp = (v, a, b) => Math.max(a, Math.min(b, v)), hash = (i) => { const v = Math.sin(i * 127.1 + 11.7) * 43758.5453; return v - Math.floor(v); };

// ひびの模様（1枚 = 道に沿って 3m）。種の点を格子に散らし、2つの点から同じ距離の所を線にする。band = 中央の帯（横の端ほど、線がとぎれる）
function crackTex(band, anis) {
  const w = band ? 256 : 512, h = 512, nx = band ? 6 : 14, ny = 14, cv = document.createElement('canvas'); cv.width = w; cv.height = h;
  const k = cv.getContext('2d'), im = k.createImageData(w, h), mod = (a, n) => ((a % n) + n) % n, P = []; for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) P.push([0.12 + hash(i * 7 + j * 131) * 0.76, 0.12 + hash(i * 17 + j * 71 + 5) * 0.76]);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const u = x / w * nx, v = y / h * ny, a = Math.floor(u), b = Math.floor(v); let d1 = 9, d2 = 9;
    for (let j = b - 1; j <= b + 1; j++) for (let i = a - 1; i <= a + 1; i++) { const p = P[mod(j, ny) * nx + mod(i, nx)], d = Math.hypot(i + p[0] - u, (j + p[1] - v) * 0.8); if (d < d1) { d2 = d1; d1 = d; } else if (d < d2) d2 = d; }
    const e = band ? Math.abs(x / w - 0.5 - 0.09 * Math.sin(y / h * 6.283)) * 2 : 0.25 + 0.6 * (0.5 + 0.5 * Math.sin(x / w * 12.566 + 1) * Math.sin(y / h * 6.283)), n = hash(a * 31 + mod(b, ny) * 57), wd = 0.055 * (1.25 - e), t = clamp((wd - (d2 - d1)) / 0.03 + 0.5, 0, 1) * (n > e * 1.15 - 0.2 ? 1 : 0.12), q = (y * w + x) * 4;
    im.data[q] = 30; im.data[q + 1] = 30; im.data[q + 2] = 32; im.data[q + 3] = t * 175;
  }
  k.putImageData(im, 0, 0); const T = new THREE.CanvasTexture(cv); T.wrapS = band ? THREE.ClampToEdgeWrapping : THREE.RepeatWrapping; T.wrapT = THREE.RepeatWrapping; T.anisotropy = anis; T.colorSpace = THREE.SRGBColorSpace; return T;
}

export function buildJizo(c, g) {
  const J = c.data.jizo, S0 = c.s[c.startIdx], low = c.lowDetail, bag = new Bag(), idx = (m) => c.idxAtS(S0 + m), W = (m) => c.hw[idx(m)];
  const at = (m, o, h = 0, ground = false) => { // 測点 m・中心から右へ o・路面（ground = 地面）から h の位置
    const s = S0 + m, i = c.idxAtS(s), y = c.yawAt(i), t = s - c.s[i], j = Math.min(c.n - 1, i + 1), k = clamp(t / 2, 0, 1), w = c.hw[i], x = c.px[i] + Math.cos(y) * o - Math.sin(y) * t, z = c.pz[i] - Math.sin(y) * o - Math.cos(y) * t;
    return [x, (ground ? c.terrainRaw(x, z) : c.py[i] + (c.py[j] - c.py[i]) * k + c.cross(clamp(o, -w, w), i, k)) + h, z]; };
  const bar = (a, b, w, col, h = w) => { // 2点をつなぐ角材
    const k = tint(col, 1), d = tint(col, 0.8), dx = b[0] - a[0], dy = b[1] - a[1], dz = b[2] - a[2], l = Math.hypot(dx, dz), v = l < 0.05 * Math.abs(dy), nx = v ? 1 : -dz / l, nz = v ? 0 : dx / l, uz = v ? 1 : 0, uy = v ? 0 : 1;
    const C = (p, s, t) => [p[0] + nx * s * w, p[1] + uy * t * h, p[2] + nz * s * w + uz * t * h];
    for (const [s0, t0, s1, t1, q] of [[-1, 1, 1, 1, k], [-1, -1, -1, 1, d], [1, 1, 1, -1, d], [1, -1, -1, -1, d]]) bag.quad(C(a, s0, t0), C(b, s0, t0), C(b, s1, t1), C(a, s1, t1), q);
    for (const p of [a, b]) bag.quad(C(p, -1, -1), C(p, 1, -1), C(p, 1, 1), C(p, -1, 1), d);
  };
  const post = (p, h, w, col) => bar(p, [p[0], p[1] + h, p[2]], w, col), up = (p, h) => [p[0], p[1] + h, p[2]];
  // 箱と屋根を置く台：局所の座標（x 右・y 上・z 手前）→ 世界
  const local = (x, z, yaw, y) => (a, b, d) => [x + Math.cos(yaw) * a + Math.sin(yaw) * d, y + b, z - Math.sin(yaw) * a + Math.cos(yaw) * d];
  const box = (L, x0, x1, y0, y1, z0, z1, col) => { const k = (s) => tint(col, s), q = (a, b, e, f, s) => bag.quad(L(...a), L(...b), L(...e), L(...f), k(s)); q([x0, y0, z1], [x1, y0, z1], [x1, y1, z1], [x0, y1, z1], 0.95); q([x1, y0, z0], [x0, y0, z0], [x0, y1, z0], [x1, y1, z0], 0.95); q([x1, y0, z1], [x1, y0, z0], [x1, y1, z0], [x1, y1, z1], 0.88); q([x0, y0, z0], [x0, y0, z1], [x0, y1, z1], [x0, y1, z0], 0.88); q([x0, y1, z1], [x1, y1, z1], [x1, y1, z0], [x0, y1, z0], 1); };
  // 切妻屋根：棟は z の向き。gable = 妻壁の色
  const roof = (L, w, d, y, rise, over, col, gable) => {
    const a = w / 2 + over, b = d / 2 + over, sl = rise / (w / 2), e = y - over * sl, R = y + rise, T = 0.14;
    for (const s of [-1, 1]) { bag.quad(L(s * a, e, b), L(0, R, b), L(0, R, -b), L(s * a, e, -b), tint(col, s > 0 ? 1 : 0.93)); bag.quad(L(s * a, e, b), L(s * a, e + T, b), L(s * a, e + T, -b), L(s * a, e, -b), tint(col, 0.7)); bag.quad(L(s * a, e + T, b), L(0, R + T, b), L(0, R + T, -b), L(s * a, e + T, -b), tint(col, s > 0 ? 1 : 0.93)); for (const f of [-b, b]) bag.quad(L(s * a, e, f), L(0, R, f), L(0, R + T, f), L(s * a, e + T, f), tint(gable, 0.8)); }
    for (const f of [-d / 2, d / 2]) bag.tri(L(-w / 2, y, f), L(w / 2, y, f), L(0, R, f), tint(gable, 1));
  };
  const floor = (x, z, w, d, yaw) => { const L = local(x, z, yaw, 0); let y = 1e9, t = -1e9; for (const [a, b] of [[-1, -1], [1, -1], [1, 1], [-1, 1], [0, 0]]) { const p = L(a * w / 2, 0, b * d / 2), h = c.terrainRaw(p[0], p[2]); y = Math.min(y, h); t = Math.max(t, h); } return [y, t]; };

  // ---- 亀の甲のひび（写真 01〜03） ----
  const fades = [[], []], uvs = [[], []];
  for (const [a, b, full] of J.crack) for (let i = idx(a); i < idx(b); i++) {
    if (c.kind[i] || c.kind[i + 1]) continue; const m = c.s[i] - S0; if (a !== 2440 && !full && a !== 8330 && hash(Math.floor(m / 28) * 13 + 3) < 0.4) continue; // 写真の無い区間は、とぎれとぎれ
    const h = Math.min(c.hw[i], c.hw[i + 1]) - 0.35, X = full ? [-h, -h / 2, 0, h / 2, h] : [-0.85, 0, 0.85], y0 = (c.s[i] - S0) / 3, y1 = (c.s[i + 1] - S0) / 3, V = (j, o) => { const p = c.roadPoint(c.s[j], o).pos; return [p.x, p.y + 0.02, p.z]; }, U = (o) => full ? o / 3 : (o + 0.85) / 1.7;
    for (let k = 0; k + 1 < X.length; k++) { const q = [[i, X[k], y0], [i, X[k + 1], y0], [i + 1, X[k + 1], y1], [i + 1, X[k], y1]]; for (const e of [0, 1, 2, 0, 2, 3]) { fades[full].push(...V(q[e][0], q[e][1])); uvs[full].push(U(q[e][1]), q[e][2]); } }
  }
  for (const f of [0, 1]) if (fades[f].length) {
    const G = new THREE.BufferGeometry(), n = new Float32Array(fades[f].length); for (let i = 1; i < n.length; i += 3) n[i] = 1; G.setAttribute('position', new THREE.Float32BufferAttribute(fades[f], 3)); G.setAttribute('normal', new THREE.BufferAttribute(n, 3)); G.setAttribute('uv', new THREE.Float32BufferAttribute(uvs[f], 2));
    const m = new THREE.Mesh(G, new THREE.MeshLambertMaterial({ map: crackTex(!f, c.anisotropy || 8), transparent: true, depthWrite: false, ...DS, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -5 })); m.receiveShadow = true; g.add(m);
  }

  // ---- さびた鉄の門と塀、低い鉄パイプの柵（写真 01、道の左） ----
  const green = []; // 葉のかたまり [x, y, z, 大きさ, 色の番号]
  {
    const [a, b, e] = J.gate, RUST = 0x7a3f33, DOOR = 0x6e2a26, o = (m) => -(W(m) + 3.6), P = (m, h, d = 0) => { const p = at(m, o(m) - d, 0, true), r = at(m, -W(m), 0)[1]; return [p[0], Math.max(p[1], r - 0.4) + h, p[2]]; };
    for (const m of [a, b]) bar(P(m, -0.6), P(m, 4.3), 0.17, m === b ? 0x8a5a48 : RUST); bar(up(P(a, 4.3), 0), up(P(b, 4.3), 0), 0.16, RUST, 0.2); bar(P(a, 4.0), P(a, 4.0, 7), 0.14, RUST); bar(P(a, -0.6, 7), P(a, 4.1, 7), 0.15, RUST);
    const N = 6; for (let k = 0; k < N; k++) { const m0 = a + 0.4 + (b - a - 0.8) * k / N, m1 = a + 0.4 + (b - a - 0.8) * (k + 1) / N; bag.quad(P(m0, 0.05, 0.1), P(m1, 0.05, 0.1), P(m1, 2.75, 0.1), P(m0, 2.75, 0.1), tint(DOOR, 0.85 + hash(k * 3) * 0.3)); }
    for (let k = 0; k < 5; k++) { const m0 = a + 1.2 + k * 1.9; bag.quad(P(m0, -0.3, 1.6), P(m0 + 1.9, -0.3, 1.6), P(m0 + 1.9, 3.5, 1.6), P(m0, 3.5, 1.6), tint(0x9a9990, 0.85 + hash(k * 5 + 1) * 0.25)); } // 奥のコンクリートの塀
    for (let m = b + 0.3; m < e; m += 0.9) { const v = 0.8 + hash(Math.floor(m * 7)) * 0.32, h = 3.05 + hash(Math.floor(m * 3)) * 0.12, d = (m - b) * -0.035; bag.quad(P(m, -0.3, d), P(m + 0.88, -0.3, d), P(m + 0.88, h, d), P(m, h, d), tint(0x85888a, v)); } // トタンの塀
    for (let m = b + 4; m < e + 5; m += 0.8) for (let k = 0; k < 2; k++) { const q = hash(Math.floor(m * 11) + k * 7); if (q < 0.3) continue; const p = P(m, 2.4 + q * 1.3 - k * 1.5, (m - b) * -0.035 - 0.25); green.push([...p, 0.5 + q * 0.55, 1]); } // からむつる草
    for (let m = a - 7; m < b - 1.5; m += 2) { const f = (q, h) => { const p = at(q, -(W(q) + 1.7), 0, true); return [p[0], Math.max(p[1], at(q, -W(q))[1] - 0.3) + h, p[2]]; }; post(f(m, -0.2), 1.25, 0.05, 0x77736a); if (m + 2 < b) for (const h of [0.4, 0.72, 1.0]) bar(f(m, h), f(m + 2, h), 0.028, 0x8b877c); }
    // 法枠の下と上に、しげみ
    for (const [f0, f1, sd] of J.frame) for (let m = f0 - 14; m < f1; m += 1.1) { const i = idx(m), p = c.works?.[sd][i], q = hash(Math.floor(m * 5)), sg = sd ? 1 : -1; if (!p) continue; for (const [u, v] of [[0.05, q * 0.7], [0.5, q], [1, q * 1.2]]) { if (u && u < 1 && q < 0.72) continue; const oo = p.o2 + 0.25 + (p.oc - p.o2) * u, y = p.top + Math.min(1, u) * (p.oc - p.o2) - 0.1, w = at(m, sg * oo); green.push([w[0], u ? y : p.top + 0.1, w[2], 0.45 + v * 0.7, 0]); } }
  }

  // ---- 工場と駐車場のまわり（写真 02、道の右） ----
  for (const [x, z, w, d, h, yaw, rc] of J.works) { const [y0, y1] = floor(x, z, w, d, yaw), L = local(x, z, yaw, y0), H = y1 - y0 + h, wide = w > d; box(L, -w / 2, w / 2, -0.6, H, -d / 2, d / 2, 0xb9b8b2); if (wide) roof((a, b, e) => L(e, b, a), d, w, H, 2.2, 0.5, rc, 0xa9a8a2); else roof(L, w, d, H, 1.9, 0.5, rc, 0xa9a8a2);
    for (const s of [-1, 1]) { box(L, -w / 2 + 0.6, w / 2 - 0.6, H - 2.3, H - 1.2, s * d / 2 - 0.04, s * d / 2 + 0.04, 0x56636b); box(L, s * w / 2 - 0.04, s * w / 2 + 0.04, H - 2.3, H - 1.2, -d / 2 + 0.6, d / 2 - 0.6, 0x56636b); for (let t = -d / 2 + 5; t < d / 2 - 4; t += 11) box(L, s * w / 2 - 0.05, s * w / 2 + 0.05, 0, 4.2, t - 2, t + 2, 0x8e9698); for (let t = -w / 2 + 5; t < w / 2 - 4; t += 11) box(L, t - 2, t + 2, 0, 4.2, s * d / 2 - 0.05, s * d / 2 + 0.05, 0x8e9698); } } // 窓の列と、大きな引き戸
  for (const [x, z, w, h, yaw] of J.crane) { const y = c.terrainRaw(x, z), L = local(x, z, yaw, y), B = 0x2c62a8; for (const s of [-1, 1]) { for (const t of [-1.6, 1.6]) bar(L(s * w / 2, -0.3, t), L(s * w / 2, h, t * 0.25), 0.13, B); bar(L(s * w / 2, 1, -1.5), L(s * w / 2, 1, 1.5), 0.1, B); } bar(L(-w / 2 - 1.5, h, 0), L(w / 2 + 1.5, h, 0), 0.28, B, 0.4); box(L, -1, 1, h - 1.1, h - 0.4, -0.7, 0.7, B); }
  const car = (x, z, yaw, col, van) => { const L = local(x, z, yaw, Math.max(c.terrainRaw(x, z), c.apron ? c.heightAt(x, z, null).h : -1e9) + 0.08); for (const s of [-1, 1]) for (const t of [-1.15, 1.15]) box(L, s * 0.68 - 0.1, s * 0.68 + 0.1, 0, 0.58, t - 0.29, t + 0.29, 0x1c1d1f); if (van) { box(L, -0.73, 0.73, 0.28, 1.05, -1.68, 1.68, col); box(L, -0.7, 0.7, 1.05, 1.62, -1.35, 1.64, 0x2b3238); box(L, -0.71, 0.71, 1.6, 1.86, -1.2, 1.64, col); for (const t of [-0.45, 0.6, 1.6]) box(L, -0.72, 0.72, 1.04, 1.64, t - 0.05, t + 0.05, col); } else { box(L, -0.85, 0.85, 0.28, 0.9, -2.1, 2.1, col); box(L, -0.74, 0.74, 0.9, 1.42, -0.95, 1.5, 0x2b3238); box(L, -0.68, 0.68, 1.4, 1.48, -0.6, 1.3, col); } };
  for (const [x, z, yaw, col] of J.cars) car(x, z, yaw, col, false); { const [x, z, yaw] = J.van; car(x, z, yaw, 0xeeeeea, true); }
  for (const [a, b] of J.bags) for (let m = a; m < b; m += 0.62) { const v = 0.86 + hash(Math.floor(m * 9)) * 0.28, o = W(m) + 0.42; bar(at(m, o, 0.03), at(m + 0.58, W(m + 0.58) + 0.42, 0.03), 0.17, tintHex(0x7fb59c, v), 0.12); } // 法肩の緑の土のう
  for (const m of J.sign) { const p = at(m, -(W(m) + 4.2), 0, true), y = c.yawAt(idx(m)), L = local(p[0], p[2], y, Math.max(p[1], at(m, -W(m))[1] - 0.3)); post(L(0, -0.3, 0), 1.6, 0.06, 0xa9adad); box(L, -0.46, 0.46, 1.2, 4.7, -0.07, 0.07, 0xf1f1ec); for (const [a, b, e, f] of [[-0.05, 0.05, 1.42, 1.8]]) bag.quad(L(a, e, 0.08), L(b, e, 0.08), L(b, f, 0.08), L(a, f, 0.08), tint(0xc8372f, 1)); bag.tri(L(-0.16, 1.78, 0.08), L(0.16, 1.78, 0.08), L(0, 2.05, 0.08), tint(0xc8372f, 1)); for (const [e, f, w] of [[4.15, 4.4, 0.24], [3.0, 3.95, 0.13], [2.35, 2.75, 0.2]]) bag.quad(L(-w, e, 0.08), L(w, e, 0.08), L(w, f, 0.08), L(-w, f, 0.08), tint(e < 2.5 ? 0x8fb4c4 : 0x5a5d60, 1)); }

  // ---- 峠の公衆トイレ（写真 03）：石目のブロック壁、緑青色の屋根と小さな越屋根、こげ茶の妻壁。妻を道に向ける ----
  {
    const [x, z, yaw] = J.toilet, w = 6.2, d = 8.4, h = 2.75, R = yaw + Math.PI / 2, [y0, y1] = floor(x, z, w, d, R), L = local(x, z, R, y1 - 0.05), DK = 0x3b2b27, WL = 0xc9c5bb, TL = 0x79ab9b;
    box(L, -w / 2, w / 2, y0 - y1 - 0.5, h, -d / 2, d / 2 - 1.9, WL); box(L, -w / 2, -w / 2 + 2.3, y0 - y1 - 0.5, h, d / 2 - 1.95, d / 2, WL); box(L, -w / 2 - 0.3, w / 2 + 0.3, y0 - y1 - 0.5, 0.06, -d / 2 - 0.3, d / 2 + 0.5, 0xa8a59c);
    for (const a of [w / 2 - 0.2, 0.3]) box(L, a - 0.17, a + 0.17, 0, h, d / 2 - 0.34, d / 2, 0x4a3733); box(L, -w / 2, w / 2, h - 0.25, h, d / 2 - 0.2, d / 2, DK);
    for (const [a, b] of [[-0.4, 0.75], [1.4, 2.5]]) box(L, a, b, 0.05, 2.15, d / 2 - 1.93, d / 2 - 1.86, 0x2c2523); // 奥の入口
    for (const s of [-1, 1]) for (const t of [-2.7, -0.6]) box(L, s * (w / 2 + 0.01) - 0.03, s * (w / 2 + 0.01) + 0.03, 0.9, 2.2, t - 0.35, t + 0.35, 0x37444c); box(L, w / 2 - 0.02, w / 2 + 0.05, 0.05, 2.1, 1.0, 1.95, 0x3a2f2c); box(L, -w / 2 - 0.05, -w / 2 + 0.02, 0.05, 2.1, 1.0, 1.95, 0x3a2f2c);
    for (const y of [0.68, 1.36, 2.04]) for (const s of [-1, 1]) box(L, s * (w / 2 + 0.004) - 0.006, s * (w / 2 + 0.004) + 0.006, y, y + 0.025, -d / 2, d / 2 - 1.9, 0xa7a399); // ブロックの目地
    roof(L, w, d, h, 1.75, 0.55, TL, DK); const T = (a, b, e) => L(a, b, e + 0.4); box(T, -0.75, 0.75, h + 1.2, h + 2.05, -1.1, 1.1, DK); roof(T, 1.5, 2.2, h + 2.05, 0.42, 0.2, TL, DK);
    for (let k = 0; k < 26; k++) { const q = hash(k * 3 + 1), p = L(-w / 2 - 1.2 - q * 1.4, 0, -d / 2 + k * 0.4 - 1), e = c.terrainRaw(p[0], p[2]); green.push([p[0], e + 0.25, p[2], 0.45 + q * 0.4, 0]); }
  }
  // 道と待避所の間の、縁石で囲んだ草の島（写真 03）と、緑のポール
  for (const [a, b] of J.isle) {
    const O = (m, u) => -(W(m) + 0.45 + u * 1.1 * Math.min(1, (m - a + 0.2) / 2.5, (b - m + 0.2) / 2.5));
    for (let m = a; m < b - 0.01; m += 1) { const n = Math.min(b, m + 1); bag.quad(at(m, O(m, 0), 0.13), at(n, O(n, 0), 0.13), at(n, O(n, 1), 0.13), at(m, O(m, 1), 0.13), tint(hash(m) < 0.35 ? 0x8f8d70 : 0x6f8646, 0.9 + hash(m + 9) * 0.2)); for (const u of [0, 1]) bar(at(m, O(m, u), 0.06), at(n, O(n, u), 0.06), 0.07, 0xb3b0a6, 0.1); if (hash(m * 3) < 0.45) green.push([...at(m, O(m, 0.5), 0.15), 0.18 + hash(m * 5) * 0.16, 2]); }
    for (const m of [a + 0.6, b - 0.6]) post(at(m, O(m, 0.5), 0.1), 0.75, 0.045, 0x3f9d78);
  }

  // ---- 峠の電柱（写真 03、道の右＝谷側）と、電線 ----
  {
    const L = []; for (let m = J.pole[0]; m <= J.pole[1]; m += 37) { const o = W(m) + 2.6, p = at(m, o, 0, true), y = c.yawAt(idx(m)), r = at(m, W(m))[1], base = p[1]; const T = r + 9.6, X = (a, h) => [p[0] + Math.cos(y) * a, h, p[2] - Math.sin(y) * a]; bar([p[0], base - 0.5, p[2]], [p[0], T, p[2]], 0.15, 0xa39f94); for (const h of [T - 0.5, T - 1.2]) bar(X(-1, h), X(1, h), 0.05, 0x6d716f); if (L.length % 3 === 2) for (const a of [-0.55, 0.55]) bar(X(a, T - 3), X(a, T - 2), 0.26, 0x9aa0a2); L.push([X(-0.9, T - 0.4), X(0, T - 0.4), X(0.9, T - 0.4), X(0.2, T - 3.4)]); }
    const wire = []; for (let k = 1; k < L.length; k++) for (let q = 0; q < 4; q++) { const A = L[k - 1][q], B = L[k][q]; let e = A; for (let j = 1; j <= 6; j++) { const t = j / 6, f = [A[0] + (B[0] - A[0]) * t, A[1] + (B[1] - A[1]) * t - 1.7 * t * (1 - t), A[2] + (B[2] - A[2]) * t]; wire.push(...e, ...f); e = f; } }
    if (wire.length) { const G = new THREE.BufferGeometry(); G.setAttribute('position', new THREE.Float32BufferAttribute(wire, 3)); g.add(new THREE.LineSegments(G, new THREE.LineBasicMaterial({ color: 0x2c2f31 }))); }
  }

  // ---- 林の下草（写真 04：柵の外と、斜面の下） ----
  for (const [a, b, , , dl, dr] of J.wood) for (let m = a; m < b && m < c.s[c.n - 1] - S0 - 4; m += low ? 3.4 : 1.7) for (const sd of [0, 1]) {
    const q = hash(Math.floor(m * 7) + sd * 977), i = idx(m), sg = sd ? 1 : -1; if (q > 0.72 || c.kind[i]) continue; if (!sd && m > 8384 && m < 8515) continue; // 待避所
    const p = c.works?.[sd][i], o = p ? p.o2 + 0.6 + q * 3 : c.hw[i] + (c.rail[sd][i] ? 2.0 : 1.9) + q * 3.2, w = at(m, sg * o, 0, true), r = c.nearestRoad(w[0], w[2], null); if (r && r.d < r.hw + 1.5) continue;
    if (p) w[1] = Math.max(w[1], p.top + (o - p.o2) * 0.8); green.push([w[0], w[1] + 0.12, w[2], 0.4 + hash(m * 3 + sd) * 0.75, q < 0.2 ? 1 : 0]);
  }
  if (green.length) {
    const COL = [0x5f8238, 0x6f9440, 0x86a04c], geo = new THREE.IcosahedronGeometry(1, 0).scale(1, 0.75, 1), mat = seasonal(new THREE.MeshLambertMaterial({ color: 0xffffff, flatShading: true }), 'broad'), cells = new Map(), m4 = new THREE.Matrix4(), Q = new THREE.Quaternion(), Y = new THREE.Vector3(0, 1, 0), K = new THREE.Color();
    for (const e of green) { const k = `${Math.floor(e[0] / 160)},${Math.floor(e[2] / 160)}`; if (!cells.has(k)) cells.set(k, []); cells.get(k).push(e); }
    for (const L of cells.values()) { const im = new THREE.InstancedMesh(geo, mat, L.length); L.forEach(([x, y, z, s, k], j) => { const q = hash(x * 3.1 + z); im.setMatrixAt(j, m4.compose(new THREE.Vector3(x, y, z), Q.setFromAxisAngle(Y, q * 6.28), new THREE.Vector3(s * (0.9 + q * 0.4), s, s))); im.setColorAt(j, K.setHex(COL[k]).multiplyScalar(0.82 + q * 0.36)); }); im.castShadow = !low; im.receiveShadow = true; g.add(im); }
  }
  g.add(bag.mesh(new THREE.MeshLambertMaterial({ vertexColors: true, ...DS })));
}
const tintHex = (h, k) => new THREE.Color(h).multiplyScalar(k).getHex();
