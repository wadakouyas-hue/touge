// 山や丘の陰に隠れて見えない所を描かない（v0.76、iPhone だけ、yas 2026-12-25「スマホ版をもう一度軽く」）
//   道の上の点（50m ごと）から、地面の高さだけを使って四方へ見通しを調べ、見えるマスに印を付ける。
//   今いる所の前後の点の印を合わせ、印の無いマスにだけある物（地面・山・木・建物・道ばたの物）を隠す。
//   調べるのは、その場所に近づいた時に少しずつ（始めにまとめて計算しないので、読み込みは遅くならない）
//   見落としを防ぐ余裕：目の高さ +4.5m、近くの 40m は隠す側に数えない、隠す地面は 4m 低く見る、まわり 300m は必ず描く
import * as THREE from 'three';
const STEP = 25, RAYS = 720, PART = 180, FINE = 192, WIDE = 960, EYE = 4.5, TALL = 34; // STEP = 点の番号（2m ごと）、TALL = 地面より上に出る物（木・建物・橋）の高さ
const SIN = Float64Array.from({ length: RAYS }, (_, a) => Math.sin(a / RAYS * 2 * Math.PI)), COS = Float64Array.from({ length: RAYS }, (_, a) => Math.cos(a / RAYS * 2 * Math.PI));
const DIST = []; for (let d = 20; d < 24000; d += Math.max(20, d * 0.03)) DIST.push(d);

export class Unseen {
  constructor(course) {
    const c = this.c = course, T = c.T, F = c.data.far; this.F = F;
    this.x0 = Math.min(T.x0, F ? F.x0 : T.x0); this.z0 = Math.min(T.z0, F ? F.z0 : T.z0);
    this.tx1 = T.x0 + (T.nx - 2) * T.cell; this.tz1 = T.z0 + (T.nz - 2) * T.cell;
    this.w = Math.ceil(((F ? F.x0 + F.nx * F.cell : this.tx1) - this.x0) / WIDE) + 1; this.fw = Math.ceil((this.tx1 - T.x0) / FINE) + 1;
    this.wn = this.w * (Math.ceil(((F ? F.z0 + F.nz * F.cell : this.tz1) - this.z0) / WIDE) + 1); this.fn = this.fw * (Math.ceil((this.tz1 - T.z0) / FINE) + 1);
    this.seen = new Map(); this.at = -1; this.items = [];
    // トンネルの入口のまわりは地形に穴があり、すき間から山の向こうが見える。その方向では、穴の高さの範囲（上下12m、40mより先の穴）に入る物も見えると数える
    this.hole = new Uint8Array(T.nx * T.nz); const H = c.holes || []; for (let k = 0; k < H.length; k += 2) for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) { const u = H[k] + a, v = H[k + 1] + b; if (u >= 0 && v >= 0 && u < T.nx && v < T.nz) this.hole[v * T.nx + u] = 1; }
    this.N = Math.ceil((c.lapN || c.n) / STEP);
  }
  // 隠す物を登録する。tall = 地面より上に出る物
  add(m, box, tall) {
    const T = this.c.T, cells = [], P = 2, [x0, x1, z0, z1] = box, inT = x0 >= T.x0 && x1 <= this.tx1 + T.cell && z0 >= T.z0 && z1 <= this.tz1 + T.cell;
    const [ox, oz, S, w] = inT ? [T.x0, T.z0, FINE, this.fw] : [this.x0, this.z0, WIDE, this.w];
    for (let a = Math.floor((x0 - P - ox) / S); a <= Math.floor((x1 + P - ox) / S); a++) for (let b = Math.floor((z0 - P - oz) / S); b <= Math.floor((z1 + P - oz) / S); b++) if (a >= 0 && b >= 0 && a < w) cells.push(b * w + a);
    this.items.push(m.unseen = { off: false, cells, fine: inT, tall });
  }
  height(x, z) {
    const T = this.c.T; if (x > T.x0 && z > T.z0 && x < this.tx1 && z < this.tz1) return this.c.terrainRaw(x, z);
    const F = this.F; if (!F) return -1e9; const u = (x - F.x0) / F.cell, v = (z - F.z0) / F.cell; if (u < 0 || v < 0 || u >= F.nx - 1 || v >= F.nz - 1) return null;
    const i = Math.floor(u), j = Math.floor(v), p = u - i, q = v - j, k = j * F.nx + i, H = F.h; return (H[k] * (1 - p) + H[k + 1] * p) * (1 - q) + (H[k + F.nx] * (1 - p) + H[k + F.nx + 1] * p) * q;
  }
  // 点 j のまわりを見る場所。トンネルの中からは出口を通してしか外が見えないので、両方の出口のすぐ外から見る
  eyes(j) {
    const c = this.c, i = Math.min(c.n - 1, j * STEP); if (c.kind[i] !== 2) return [i];
    let a = i, b = i; while (a > 0 && c.kind[a] === 2) a--; while (b < c.n - 1 && c.kind[b] === 2) b++;
    return [Math.max(0, a - 2), Math.min(c.n - 1, b + 2)];
  }
  // 点 j から見えるマスを、ray 番目から PART 本ぶん調べて S に書き足す。g = 地面が見える、t = 地面より上の物まで含めて見える
  look(j, ray, S) {
    const c = this.c, T = c.T, E = this.eyes(j), i = E[Math.floor(ray / RAYS)], x = c.px[i], z = c.pz[i], y = c.py[i] + EYE, a0 = ray % RAYS;
    const mark = (X, Z, g) => {
      const wi = Math.floor((Z - this.z0) / WIDE) * this.w + Math.floor((X - this.x0) / WIDE); S.wt[wi] = 1; if (g) S.wg[wi] = 1;
      if (X >= T.x0 && Z >= T.z0 && X < this.tx1 && Z < this.tz1) { const fi = Math.floor((Z - T.z0) / FINE) * this.fw + Math.floor((X - T.x0) / FINE); S.ft[fi] = 1; if (g) S.fg[fi] = 1; }
    };
    if (!S) { S = { fg: new Uint8Array(this.fn), ft: new Uint8Array(this.fn), wg: new Uint8Array(this.wn), wt: new Uint8Array(this.wn) }; const q = Math.min(c.n - 1, j * STEP); for (let u = -300; u <= 300; u += 100) for (let v = -300; v <= 300; v += 100) mark(c.px[q] + u, c.pz[q] + v, true); }
    for (let a = a0; a < a0 + PART; a++) {
      const sx = SIN[a], sz = COS[a]; let top = -1e9, lo = 1e9, hi = -1e9;
      for (const d of DIST) {
        const X = x + sx * d, Z = z + sz * d, h = this.height(X, Z); if (h === null) break;
        const near = d < 300, k = (h - y) / d, g = near || k > top - 0.002 || (k > lo && k < hi);
        if (g || k + TALL / d > top - 0.002 || (k + TALL / d > lo && k < hi)) mark(X, Z, g);
        if (g && d > 40 && X > T.x0 && Z > T.z0 && X < this.tx1 && Z < this.tz1) { if (this.hole[Math.floor((Z - T.z0) / T.cell) * T.nx + Math.floor((X - T.x0) / T.cell)]) { lo = Math.min(lo, k - 12 / d); hi = Math.max(hi, k + 12 / d); } }
        if (d > 40) top = Math.max(top, k - 4 / d);
      }
    }
    return S;
  }
  // 毎コマ：カメラにいちばん近い点を探し、場所が変わったら隠す物を決め直す。道から遠い・高いカメラでは何も隠さない
  update(cam) {
    const c = this.c; let j = -1, best = 1e9; for (let k = 0; k < this.N; k++) { const i = k * STEP, d = (c.px[i] - cam.x) ** 2 + (c.pz[i] - cam.z) ** 2 + 4 * (c.py[i] - cam.y) ** 2; if (d < best) { best = d; j = k; } }
    const i = j * STEP, ok = Math.hypot(c.px[i] - cam.x, c.pz[i] - cam.z) < 60 && cam.y < Math.max(c.py[Math.max(0, i - STEP)], c.py[i], c.py[Math.min(c.n - 1, i + STEP)]) + EYE;
    const W = (k) => c.loop ? (k + this.N) % this.N : Math.max(0, Math.min(this.N - 1, k)), use = [W(j - 1), j, W(j + 1)];
    for (const k of [j, use[2], use[0], W(j + 2), W(j - 2), W(j + 3)]) if (!this.seen.has(k)) { // 1コマに、1点の四分の一だけ調べる
      if (this.job?.k !== k) this.job = { k, a: 0, S: null };
      const J = this.job; J.S = this.look(k, J.a, J.S); J.a += PART; if (J.a >= RAYS * this.eyes(k).length) { this.seen.set(k, J.S); this.job = null; this.at = -1; }
      break;
    }
    const all = !ok || use.some((k) => !this.seen.get(k)), key = all ? -2 : j; if (key === this.at) return; this.at = key;
    const L = use.map((k) => this.seen.get(k));
    for (const o of this.items) { o.off = false; if (all) continue; const n = (o.fine ? 'f' : 'w') + (o.tall ? 't' : 'g'); o.off = !o.cells.some((q) => L.some((s) => s[n][q])); }
  }
}
// 形の広がり（世界の座標の [x小, x大, z小, z大]）
export const boxOf = (o) => { const b = new THREE.Box3().setFromObject(o); return [b.min.x, b.max.x, b.min.z, b.max.z]; };
