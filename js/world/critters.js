// 動物の形（v0.101、yas 2026-12-26「軽い簡単な描写でok」）。大きさ・色はおおよその値 [推]
//   1種類 = 部品の並び。部品は、輪を並べてつないだ筒（loft）か板（flat）。前 = -Z、上 = +Y、右 = +X、原点 = 足もとの地面、単位 m
//   部品の j = 動く所：0 胴、1 首と頭、2〜5 足（左前・右前・左後・右後）、6 尾、7/8 左右の翼の内側、9/10 外側
import * as THREE from 'three';
const C = new THREE.Color(), rgb = (h) => { C.setHex(h); return [C.r, C.g, C.b]; };
const V = (a, b, k) => [a[0] + b[0] * k, a[1] + b[1] * k, a[2] + b[2] * k], cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const unit = (a) => { const L = Math.hypot(...a) || 1; return a.map((x) => x / L); };

export class Shape {
  constructor(o) { Object.assign(this, { piv: {}, ...o }); this.p = []; this.c = []; this.j = []; this.idx = []; this.eyes = []; }
  vert(q, c, j) { this.p.push(...q); this.c.push(...c); this.j.push(j); return this.j.length - 1; }
  // R = [[x, y, z, 横の半径, 縦の半径, 色, 下側の色]…]
  loft(j, R, n = 6) {
    const rows = R.map((r, i) => {
      const a = R[Math.max(0, i - 1)], b = R[Math.min(R.length - 1, i + 1)], t = unit([b[0] - a[0], b[1] - a[1], b[2] - a[2]]), ref = Math.abs(t[0]) > 0.8 ? [0, 0, 1] : [1, 0, 0];
      const s = unit(V(ref, t, -(t[0] * ref[0] + t[2] * ref[2]))), u = cross(s, t), top = rgb(r[5]), low = rgb(r[6] ?? r[5]);
      return Array.from({ length: n }, (_, k) => { const g = (k + 0.5) / n * Math.PI * 2; return this.vert(V(V([r[0], r[1], r[2]], s, Math.cos(g) * r[3]), u, Math.sin(g) * r[4]), Math.sin(g) < -0.3 ? low : top, j); });
    });
    for (let i = 0; i + 1 < rows.length; i++) for (let k = 0; k < n; k++) { const m = (k + 1) % n, [a, b] = [rows[i], rows[i + 1]]; this.idx.push(a[k], b[k], b[m], a[k], b[m], a[m]); }
    for (const [w, r] of [[rows[0], R[0]], [rows.at(-1), R.at(-1)]]) { const o = this.vert([r[0], r[1], r[2]], rgb(r[5]), j); for (let k = 0; k < n; k++) this.idx.push(o, w[k], w[(k + 1) % n]); }
    return this;
  }
  // 平らな板（多角形）。両面見える
  flat(j, P, hex) { const v = P.map((q) => this.vert(q, rgb(hex), j)); for (let i = 1; i + 1 < v.length; i++) this.idx.push(v[0], v[i], v[i + 1]); return this; }
  eye(x, y, z, r) { for (const s of [-1, 1]) { const a = this.j.length; for (const q of [[0, r, 0], [0, 0, -r], [0, -r, 0], [0, 0, r], [r * 0.7, 0, 0]]) { this.eyes.push(this.vert([s * (x + q[0]), y + q[1], z + q[2]], [0.02, 0.02, 0.02], 1)); } for (let k = 0; k < 4; k++) this.idx.push(a + k, a + (k + 1) % 4, a + 4); } return this; }
  // 足4本。[前後の位置 z, 付け根の高さ, 横, 太さ上, 太さ下] を前・後で
  legs(F, B, hex, foot) {
    [[F, 2], [B, 4]].forEach(([[z, h, x, r0, r1, back = 0], j]) => { for (const s of [-1, 1]) { const k = j + (s > 0 ? 1 : 0); this.piv[k] = [s * x, h, z]; this.loft(k, [[s * x, h, z, r0, r0 * 1.5, hex], [s * x, h * 0.5, z + back, r1 * 1.15, r1 * 1.3, hex], [s * x, h * 0.42, z + back * 0.9, r1, r1, foot], [s * x, 0, z, r1, r1 * 1.1, foot]], 4); } });
    return this;
  }
  ear(x, y, z, w, h, hex, tilt = 0) { for (const s of [-1, 1]) this.flat(1, [[s * (x - w / 2), y, z], [s * (x + w / 2), y - w * 0.2, z], [s * (x + tilt), y + h, z + h * 0.15]], hex); return this; }
  done() { this.p = new Float32Array(this.p); this.c = new Float32Array(this.c); this.n = this.j.length; return this; }
}

// 鹿（ニホンジカ、肩の高さ 約0.85m）。冬は灰色がかった茶色。雄は角、牝は一回り小さい
function deer(stag, winter) {
  const b = winter ? 0x5d4c3d : 0x82572f, lo = winter ? 0x6d5c4b : 0xa58460, dk = winter ? 0x453a30 : 0x5f4025, w = 0xe9e4d8, s = new Shape({ gait: 'bound', run: 10, len: 0.62, r: 0.45, h: 0.75, kg: 60, scale: stag ? 1.06 : 0.88 });
  s.loft(0, [[0, 0.86, 0.60, 0.05, 0.08, w], [0, 0.84, 0.54, 0.13, 0.17, w], [0, 0.82, 0.44, 0.17, 0.20, b, lo], [0, 0.78, 0.05, 0.17, 0.20, b, lo], [0, 0.78, -0.30, 0.17, 0.22, b, lo], [0, 0.84, -0.50, 0.10, 0.15, b, lo]], 8);
  s.piv[1] = [0, 0.88, -0.42];
  s.loft(1, [[0, 0.84, -0.40, 0.10, 0.15, b, lo], [0, 1.05, -0.56, 0.07, 0.10, stag ? dk : b, lo], [0, 1.22, -0.64, 0.06, 0.075, stag ? dk : b, lo], [0, 1.30, -0.66, 0.05, 0.06, b, lo]], 6);
  s.loft(1, [[0, 1.33, -0.60, 0.05, 0.06, b, lo], [0, 1.33, -0.70, 0.07, 0.075, b, lo], [0, 1.27, -0.85, 0.042, 0.05, b, w], [0, 1.235, -0.94, 0.035, 0.036, 0x2a221c]], 6);
  s.ear(0.10, 1.37, -0.62, 0.07, 0.10, dk, 0.07).eye(0.062, 1.335, -0.74, 0.018);
  if (stag) for (const x of [-1, 1]) {
    s.loft(1, [[x * 0.03, 1.38, -0.64, 0.016, 0.016, 0x8d7a5f], [x * 0.14, 1.56, -0.52, 0.014, 0.014, 0x9c8a6d], [x * 0.20, 1.76, -0.50, 0.011, 0.011, 0xb3a283], [x * 0.16, 1.92, -0.58, 0.004, 0.004, 0xd8ccb0]], 4);
    for (const [y0, xx, z0, dx, dy, dz] of [[1.43, 0.065, -0.61, 0.03, 0.12, -0.14], [1.62, 0.155, -0.515, 0.02, 0.13, -0.13], [1.78, 0.20, -0.50, 0.07, 0.13, 0.06]]) s.loft(1, [[x * xx, y0, z0, 0.011, 0.011, 0x9c8a6d], [x * (xx + dx), y0 + dy, z0 + dz, 0.004, 0.004, 0xd8ccb0]], 3);
  }
  s.piv[6] = [0, 0.90, 0.58]; s.loft(6, [[0, 0.90, 0.58, 0.035, 0.03, b, w], [0, 0.80, 0.65, 0.03, 0.02, w]], 4);
  return s.legs([-0.36, 0.72, 0.09, 0.055, 0.022], [0.42, 0.78, 0.10, 0.075, 0.024, 0.09], b, dk).done();
}
// 狸：ずんぐり、足が黒い、目のまわりが黒い
function tanuki() {
  const b = 0x6c5c49, lo = 0x443830, dk = 0x1f1a17, w = 0xa3957f, s = new Shape({ gait: 'trot', run: 4.6, len: 0.2, r: 0.3, h: 0.25, kg: 5, scale: 1.05 });
  s.loft(0, [[0, 0.27, 0.30, 0.05, 0.05, b, lo], [0, 0.26, 0.24, 0.11, 0.11, b, lo], [0, 0.26, 0.02, 0.135, 0.13, b, lo], [0, 0.27, -0.16, 0.12, 0.12, 0x5a4b3d, dk], [0, 0.29, -0.25, 0.08, 0.09, 0x3b3029, dk]], 8);
  s.piv[1] = [0, 0.29, -0.20];
  s.loft(1, [[0, 0.30, -0.20, 0.07, 0.07, b, lo], [0, 0.33, -0.28, 0.095, 0.08, w, b], [0, 0.32, -0.33, 0.085, 0.065, dk, w], [0, 0.295, -0.39, 0.04, 0.033, w], [0, 0.285, -0.44, 0.018, 0.018, dk]], 7);
  s.ear(0.06, 0.385, -0.28, 0.05, 0.05, dk).eye(0.052, 0.335, -0.352, 0.011);
  s.piv[6] = [0, 0.27, 0.28]; s.loft(6, [[0, 0.27, 0.28, 0.035, 0.035, b], [0, 0.22, 0.38, 0.06, 0.055, b, lo], [0, 0.17, 0.46, 0.045, 0.04, lo], [0, 0.15, 0.50, 0.012, 0.012, dk]], 6);
  return s.legs([-0.17, 0.20, 0.07, 0.035, 0.024], [0.19, 0.20, 0.075, 0.042, 0.024, 0.02], dk, dk).done();
}
// 狐：細い足、大きい耳、先の白い太い尾
export function fox(white) {
  const [b, lo, dk] = white ? [0xe8e6e0, 0xf6f5f1, 0xb9b2a8] : [0xa9622e, 0xe4d9c8, 0x2a211c], s = new Shape({ gait: 'gallop', run: 9, len: 0.28, r: 0.3, h: 0.35, kg: 5, scale: 1.05 });
  s.loft(0, [[0, 0.39, 0.32, 0.04, 0.05, b], [0, 0.38, 0.26, 0.075, 0.085, b, lo], [0, 0.38, 0.02, 0.075, 0.08, b, lo], [0, 0.38, -0.20, 0.08, 0.095, b, lo], [0, 0.42, -0.30, 0.055, 0.07, b, lo]], 7);
  s.piv[1] = [0, 0.42, -0.25];
  s.loft(1, [[0, 0.41, -0.25, 0.055, 0.07, b, lo], [0, 0.48, -0.33, 0.05, 0.055, b, lo], [0, 0.52, -0.38, 0.065, 0.055, b, lo], [0, 0.49, -0.46, 0.035, 0.03, b, lo], [0, 0.47, -0.55, 0.014, 0.014, dk]], 6);
  s.ear(0.045, 0.555, -0.36, 0.05, 0.085, dk).eye(0.045, 0.52, -0.425, 0.010);
  s.piv[6] = [0, 0.40, 0.30]; s.loft(6, [[0, 0.40, 0.30, 0.025, 0.025, b], [0, 0.33, 0.44, 0.06, 0.055, b], [0, 0.25, 0.60, 0.06, 0.055, white ? b : 0xa75c27], [0, 0.22, 0.67, 0.045, 0.04, lo], [0, 0.19, 0.74, 0.008, 0.008, lo]], 6);
  return s.legs([-0.22, 0.34, 0.05, 0.03, 0.014], [0.24, 0.35, 0.055, 0.042, 0.015, 0.05], b, dk).done();
}
// ウサギ（ノウサギ）：冬は白く、耳の先だけ黒い
function rabbit(winter) {
  const b = winter ? 0xe6e6e4 : 0x86694a, lo = winter ? 0xf0f0ee : 0xcdbfa8, s = new Shape({ gait: 'bound', run: 9.5, len: 0.2, r: 0.22, h: 0.18, kg: 2.5, scale: 1.05 });
  s.loft(0, [[0, 0.15, 0.24, 0.05, 0.05, b, lo], [0, 0.17, 0.17, 0.095, 0.11, b, lo], [0, 0.18, 0.02, 0.09, 0.10, b, lo], [0, 0.18, -0.12, 0.065, 0.075, b, lo], [0, 0.20, -0.17, 0.045, 0.05, b, lo]], 7);
  s.piv[1] = [0, 0.20, -0.14];
  s.loft(1, [[0, 0.20, -0.13, 0.05, 0.05, b, lo], [0, 0.27, -0.20, 0.052, 0.055, b, lo], [0, 0.26, -0.27, 0.035, 0.035, b, lo], [0, 0.25, -0.30, 0.014, 0.014, 0x6a5548]], 6);
  for (const x of [-1, 1]) s.loft(1, [[x * 0.025, 0.31, -0.18, 0.016, 0.008, b], [x * 0.035, 0.38, -0.15, 0.024, 0.008, b], [x * 0.04, 0.43, -0.125, 0.014, 0.006, 0x2a2420]], 4);
  s.eye(0.045, 0.28, -0.225, 0.010); s.piv[6] = [0, 0.18, 0.24]; s.loft(6, [[0, 0.17, 0.24, 0.03, 0.03, b, 0xf4f2ee], [0, 0.20, 0.28, 0.02, 0.02, 0xf4f2ee]], 5);
  return s.legs([-0.11, 0.14, 0.035, 0.022, 0.014], [0.13, 0.14, 0.06, 0.05, 0.02, 0.05], b, b).done();
}
// 猫：色は7種類（茶トラ・白・黒・灰・三毛・キジトラ・はちわれ）
export function cat(k) {
  const [b, lo] = [[0xc08248, 0xe9d6bd], [0xe9e6df, 0xf4f2ee], [0x1b1a1b, 0x222022], [0x7f7c78, 0xdcd8d0], [0xc9803f, 0xf2efe8], [0x7d6547, 0xcdb898], [0x1f1e20, 0xf2f0ea]][k], s = new Shape({ cat: true, gait: 'gallop', run: 8, len: 0.17, r: 0.2, h: 0.22, kg: 4, scale: 1.05 });
  s.loft(0, [[0, 0.24, 0.21, 0.035, 0.04, b], [0, 0.23, 0.16, 0.06, 0.065, b, lo], [0, 0.23, 0, 0.06, 0.06, k === 0 ? 0xa86a35 : k === 4 ? 0x2a2523 : k === 5 ? 0x57452f : b, lo], [0, 0.23, -0.13, 0.055, 0.065, b, lo], [0, 0.25, -0.19, 0.04, 0.05, b, lo]], 7);
  s.piv[1] = [0, 0.26, -0.15];
  s.loft(1, [[0, 0.25, -0.16, 0.04, 0.045, b, lo], [0, 0.30, -0.21, 0.05, 0.045, b, lo], [0, 0.31, -0.25, 0.052, 0.045, b, lo], [0, 0.295, -0.295, 0.028, 0.026, lo], [0, 0.29, -0.31, 0.010, 0.010, 0x9a6a60]], 6);
  s.ear(0.034, 0.345, -0.23, 0.036, 0.045, b).eye(0.030, 0.315, -0.283, 0.009);
  s.piv[6] = [0, 0.25, 0.20]; s.loft(6, [[0, 0.25, 0.20, 0.016, 0.016, b], [0, 0.28, 0.31, 0.015, 0.015, b], [0, 0.35, 0.39, 0.014, 0.014, b], [0, 0.42, 0.41, 0.006, 0.006, b]], 4);
  return s.legs([-0.14, 0.20, 0.035, 0.022, 0.014], [0.14, 0.20, 0.038, 0.032, 0.014, 0.025], b, lo).done();
}
// 鳥。翼は内側と外側の2枚の板。色は3種類（すずめ・ひよどり・せきれい）
function bird(k) {
  const [b, lo, wg] = [[0x7a5232, 0xcdc3b2, 0x5e412a], [0x6a6c70, 0x9a9a98, 0x54504c], [0x2c2e32, 0xeeeeea, 0x4a4c50]][k], L = [0.075, 0.12, 0.09][k], s = new Shape({ gait: 'bird', fly: true, r: 0.15, h: 0.1, kg: 0, scale: 1.25 });
  s.loft(0, [[0, L * 0.75, L * 0.9, L * 0.16, L * 0.1, wg], [0, L * 0.85, L * 0.35, L * 0.34, L * 0.34, b, lo], [0, L, -L * 0.25, L * 0.4, L * 0.42, b, lo], [0, L * 1.3, -L * 0.6, L * 0.3, L * 0.3, b, lo], [0, L * 1.32, -L * 0.85, L * 0.2, L * 0.18, b, lo], [0, L * 1.25, -L * 1.12, L * 0.03, L * 0.03, 0x3a3024]], 6);
  s.flat(0, [[-L * 0.12, L * 0.8, L * 0.7], [L * 0.12, L * 0.8, L * 0.7], [L * 0.22, L * 0.8, L * (k ? 1.9 : 1.5)], [-L * 0.22, L * 0.8, L * (k ? 1.9 : 1.5)]], wg);
  return wings(s, L * 0.3, L * 1.15, -L * 0.3, [L * 0.95, L * 1.9], [L * 0.85, L * 0.75, L * 0.15], b, wg).done();
}
export function wings(s, x, y, z, S, W, a, b) {
  for (const g of [-1, 1]) {
    const i = g < 0 ? 7 : 8; s.piv[i] = [g * x, y, z]; s.piv[i + 2] = [g * (x + S[0]), y, z];
    s.flat(i, [[g * x, y, z], [g * (x + S[0]), y, z - W[0] * 0.12], [g * (x + S[0]), y, z + W[1]], [g * x, y, z + W[0]]], a);
    s.flat(i + 2, [[g * (x + S[0]), y, z - W[0] * 0.12], [g * (x + S[1]), y, z + W[1] * 0.35], [g * (x + S[1] * 0.97), y, z + W[1] * 0.35 + W[2]], [g * (x + S[0]), y, z + W[1]]], b);
  }
  return s;
}
// トンビ：翼を広げて約1.6m。翼の先の近くの白い模様と、中央がへこんだ尾
export function kite(b = 0x5a4028, dk = 0x33251a, hd = 0x7a5c3c, mk = 0xcfc3ae, scale = 1.5) {
  const s = new Shape({ gait: 'soar', fly: true, r: 0.6, h: 0.1, kg: 0, scale });
  s.loft(0, [[0, 0, 0.24, 0.03, 0.02, dk], [0, 0, 0.08, 0.06, 0.055, b, dk], [0, 0, -0.10, 0.07, 0.065, b, dk], [0, 0.01, -0.22, 0.045, 0.045, hd], [0, 0, -0.29, 0.02, 0.02, hd], [0, -0.02, -0.325, 0.006, 0.006, 0x22201e]], 6);
  s.flat(0, [[0, 0, 0.12], [0.05, 0, 0.16], [0.13, 0, 0.42], [0, 0, 0.375]], dk).flat(0, [[0, 0, 0.12], [-0.05, 0, 0.16], [-0.13, 0, 0.42], [0, 0, 0.375]], dk);
  wings(s, 0.05, 0.02, -0.12, [0.34, 0.74], [0.24, 0.22, 0.13], b, dk);
  for (const g of [-1, 1]) s.flat(g < 0 ? 9 : 10, [[g * 0.50, 0.012, -0.08], [g * 0.60, 0.012, -0.055], [g * 0.59, 0.012, 0.03], [g * 0.50, 0.012, 0.05]], mk);
  return s.done();
}
// 種類の番号は記録（リプレイ）に残るので、並びを変えない。8 から先は critters2.js・critters3.js（登録は zoo.js から）
const MAKE = [(v) => bird(v % 3), () => kite(), (v) => cat(v % 4), () => tanuki(), () => fox(), (v, w) => deer(true, w), (v, w) => deer(false, w), (v, w) => rabbit(w)];
export const KIND = { bird: 0, kite: 1, cat: 2, tanuki: 3, fox: 4, stag: 5, doe: 6, rabbit: 7 };
export function register(list) { for (const [id, f] of list) { KIND[id] = MAKE.length; MAKE.push(f); } } // 形は、初めて出た時にだけ作る
const cache = new Map();
export function shapeOf(k, v, winter) { const id = `${k}/${k === 0 ? v % 3 : k === 2 ? v % 4 : 0}/${winter && k > 4 ? 1 : 0}`; if (!cache.has(id)) cache.set(id, MAKE[k](v, winter)); return cache.get(id); }
