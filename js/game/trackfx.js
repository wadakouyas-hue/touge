// リプレイだけの見た目（v0.122、yas 2026-12-27）: グリップの限界を超えた所のタイヤ痕と、走り抜けた後にはねる小石
//   どちらも「記録と今の時刻」だけから毎コマ作る（覚えておく物が無い）ので、巻き戻し・早送り・カメラの切り替えでも残らない。
//   描く命令は1回ずつ、出ていない間は0回。車の動き・タイムには影響しない。数値はすべて [推]
import * as THREE from '../../vendor/three.module.js';

const BASE = 24, PW = 12, SC = 8, LOAD = 7, CONTACT = 6, ROUGH = 11; // 並びは js/game/replay.js の先頭
export const MARK = { life: 5, fade: 2, from: 1.05, full: 1.7 };      // 5秒で消える（終わりの2秒で薄れる）。from = グリップの使い具合（1 = いちばん曲がる所）がここを超えたら付く
const STONE = { life: 1.1, max: 96 };
const clamp01 = (x) => Math.max(0, Math.min(1, x));
const hash = (a, b, c) => { let h = Math.imul(a, 374761393) ^ Math.imul(b + 11, 668265263) ^ Math.imul(c + 7, 1274126177); h = Math.imul(h ^ (h >>> 13), 1103515245); return ((h ^ (h >>> 16)) >>> 0) / 4294967296; };

// 1つの車輪・1つの記録の、痕の濃さ 0〜1（舗装の上で、接地している時だけ）
export function markAt(d, o) {
  if (d[o + CONTACT] < 0.5 || d[o + ROUGH] < 0 || d[o + ROUGH] >= 0.3) return 0;
  return clamp01((d[o + SC] - MARK.from) / (MARK.full - MARK.from)) * clamp01(d[o + LOAD] / 1200);
}

export class TrackFx {
  constructor(scene, course) {
    this.course = course; this.rep = null; this.hint = {};
    const N = this.maxQ = Math.ceil(MARK.life * 31) * 4, g = new THREE.BufferGeometry(), ix = new Uint16Array(N * 6);
    for (let q = 0; q < N; q++) ix.set([q * 4, q * 4 + 1, q * 4 + 2, q * 4 + 2, q * 4 + 1, q * 4 + 3], q * 6);
    g.setIndex(new THREE.BufferAttribute(ix, 1));
    for (const [k, n] of [['position', 3], ['color', 4]]) { const a = new THREE.BufferAttribute(new Float32Array(N * 4 * n), n); a.setUsage(THREE.DynamicDrawUsage); g.setAttribute(k, a); }
    this.marks = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ color: 0x0b0b0c, vertexColors: true, transparent: true, depthWrite: false, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -6 }));
    this.stones = new THREE.InstancedMesh(new THREE.TetrahedronGeometry(1), new THREE.MeshLambertMaterial({ color: 0x8d877c }), STONE.max);
    this.stones.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    for (const m of [this.marks, this.stones]) { m.frustumCulled = false; m.visible = false; scene.add(m); }
    this.M = new THREE.Matrix4(); this.Q = new THREE.Quaternion(); this.E = new THREE.Euler(); this.P = new THREE.Vector3(); this.S = new THREE.Vector3();
  }
  hide() { this.marks.visible = this.stones.visible = false; }
  // その車輪の下の、路面の高さ（1度調べたら覚えておく）
  groundY(d, o, key) {
    let y = this.gy[key]; if (y === y) return y; // NaN = まだ調べていない
    this.hint._ri = undefined; y = this.course.heightAt(d[o], d[o + 2], this.hint, d[o + 1]).h;
    if (!Number.isFinite(y) || Math.abs(y - d[o + 1]) > 1.2) y = d[o + 1] - 0.31;
    return this.gy[key] = y;
  }
  // player = リプレイの再生、px = 画面の高さ（画素）
  update(player, spec, camera, px) {
    if (this.rep !== player.rep) { this.rep = player.rep; this.gy = new Float32Array(player.n * 4).fill(NaN); }
    const d = player.d, S = player.S, t = player.t, i1 = player.idx(t);
    // --- タイヤ痕 ---
    const P = this.marks.geometry.attributes.position, C = this.marks.geometry.attributes.color, p = P.array, c = C.array; let q = 0;
    const edge = (row, w, half, v, a) => { // 記録 row の車輪 w の左右の端を、v 番目の点から2つ書く
      const o = row * S + BASE + w * PW, r0 = Math.max(0, row - 1) * S + BASE + w * PW, r1 = Math.min(player.n - 1, row + 1) * S + BASE + w * PW;
      let dx = d[r1] - d[r0], dz = d[r1 + 2] - d[r0 + 2]; const L = Math.hypot(dx, dz) || 1; dx *= half / L; dz *= half / L;
      const y = this.groundY(d, o, row * 4 + w) + 0.024;
      p.set([d[o] - dz, y, d[o + 2] + dx, d[o] + dz, y, d[o + 2] - dx], v * 3); c.set([1, 1, 1, a, 1, 1, 1, a], v * 4);
    };
    for (let i = i1; i > 0 && t - d[(i - 1) * S] < MARK.life; i--) for (let w = 0; w < 4 && q < this.maxQ; w++) {
      const b = i * S + BASE + w * PW, a = b - S, kb = markAt(d, b), ka = markAt(d, a); if (ka <= 0 && kb <= 0) continue;
      const L = Math.hypot(d[b] - d[a], d[b + 2] - d[a + 2]); if (L < 0.01 || L > 4) continue;
      const half = (spec.tireWidth + (w > 1 ? spec.tireStagger || 0 : 0)) / 1000 * 0.42, old = (r) => 0.72 * clamp01((MARK.life - (t - d[r * S])) / MARK.fade);
      edge(i - 1, w, half, q * 4, Math.sqrt(ka) * old(i - 1)); edge(i, w, half, q * 4 + 2, Math.sqrt(kb) * old(i)); q++;
    }
    this.marks.visible = q > 0; this.nMark = q;
    if (q) { this.marks.geometry.setDrawRange(0, q * 6); for (const [A, n] of [[P, 3], [C, 4]]) { A.clearUpdateRanges(); A.addUpdateRange(0, q * 4 * n); A.needsUpdate = true; } }
    // --- 小石：後輪の後ろから数個ずつ。滑っている時と、舗装の外では多い ---
    let n = 0; const wide = 2 * Math.tan(camera.fov * Math.PI / 360) / Math.max(1, px);
    for (let i = i1; i > 0 && t - d[i * S] < STONE.life && n < STONE.max; i--) {
      const r = i * S, v = d[r + 15]; if (v < 5) continue;
      for (let w = 2; w < 4; w++) for (let k = 0; k < 3 && n < STONE.max; k++) {
        const o = r + BASE + w * PW; if (d[o + CONTACT] < 0.5) continue;
        const loose = d[o + ROUGH] >= 0.3, m = markAt(d, o);
        if (hash(i, w, k) > (loose ? 0.8 : 0.12 + 0.3 * clamp01((v - 5) / 20) + 0.5 * m)) continue;
        const h = (j) => hash(i, w * 3 + k, 20 + j), age = t - d[r]; let vy = 1.3 + 3 * h(1), a = age, y = 0;
        if (a > vy / 4.905) { a -= vy / 4.905; vy *= 0.35; } // 1回だけはねて、そこで止まる
        y = Math.max(0, vy * a - 4.905 * a * a);
        const go = Math.min(age, 0.75) * (0.12 + 0.3 * h(2)), sx = (h(3) - 0.5) * 2.6 * Math.min(age, 0.75), hv = Math.hypot(d[r + 8], d[r + 10]) || 1;
        this.P.set(d[o] + d[r + 8] * go - d[r + 10] / hv * sx, this.groundY(d, o, i * 4 + w) + d[r + 9] * go + y + 0.03, d[o + 2] + d[r + 10] * go + d[r + 8] / hv * sx);
        const size = Math.max(0.022 + 0.034 * h(4), camera.position.distanceTo(this.P) * wide * 1.1) * clamp01((STONE.life - age) / 0.2);
        this.M.compose(this.P, this.Q.setFromEuler(this.E.set(age * 17 * h(5), age * 13 * h(6), h(7) * 6)), this.S.setScalar(size)); this.stones.setMatrixAt(n++, this.M);
      }
    }
    this.stones.count = n; this.stones.visible = n > 0; if (n) this.stones.instanceMatrix.needsUpdate = true;
  }
}
