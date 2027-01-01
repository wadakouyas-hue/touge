// 車体の下のネオン（v0.187、yas 2027-01-01）。光る管と、路面に広がる光を1つの形にまとめて足し算で描く（描く命令は1回、付けていない時は0回）
//   照らす計算はしない（スポットライトは前照灯だけ、という決まりのため）。路面の光は、4つの車輪が触れている高さに沿わせた板。明るさ・広がりは [推]
import * as THREE from 'three';
import { dressOf } from './dressparts.js';
const NX = 14, NZ = 20, OUT = 1.15; // OUT = 車体の外へ広がる幅 m

export class Neon {
  constructor(parent, spec) { this.parent = parent; this.spec = spec; this.q = null; this.mesh = null; }
  // id = ネオンの色。null・'stock' なら消す
  set(id) { this.q = (id && dressOf('neon', id)) || null; if (this.q && !this.mesh) this.build(); if (this.mesh) this.mesh.visible = !!this.q; }
  build() {
    const s = this.spec, a = s.wheelbase * (1 - s.frontWeight), z0 = -(s.wheelbase / 2 + s.frontOverhang) + s.wheelbase / 2 - a, z1 = z0 + s.length, w = s.width / 2 - 0.12, P = [], C = [], I = []; this.zf = -a; this.zr = s.wheelbase - a;
    const edge = (v, lo, hi) => Math.max(lo - v, v - hi, 0), X = (i) => -(w + OUT) + 2 * (w + OUT) * i / NX, Z = (j) => z0 - OUT + (s.length + 2 * OUT) * j / NZ;
    for (let j = 0; j <= NZ; j++) for (let i = 0; i <= NX; i++) { const x = X(i), z = Z(j), d = Math.hypot(edge(x, -w, w), edge(z, z0 + 0.25, z1 - 0.25)), e = i % NX === 0 || j % NZ === 0 ? 0 : 0.62 * Math.max(0, 1 - d / OUT) ** 2.2; P.push(x, 0, z); C.push(e, e, e); }
    for (let j = 0; j < NZ; j++) for (let i = 0; i < NX; i++) { const k = j * (NX + 1) + i; I.push(k, k + NX + 1, k + 1, k + 1, k + NX + 1, k + NX + 2); }
    this.n = (NX + 1) * (NZ + 1); // ここまでが路面の光、ここから光る管（車体の下の左右と前後）
    const box = (x, z, lx, lz) => { const b = P.length / 3; for (const y of [0, 1]) for (const [p, q] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) { P.push(x + p * lx, y, z + q * lz); C.push(1, 1, 1); } for (let k = 0; k < 4; k++) { const n = (k + 1) % 4; I.push(b + k, b + n, b + 4 + n, b + k, b + 4 + n, b + 4 + k); } I.push(b, b + 1, b + 2, b, b + 2, b + 3); };
    const R = s.tireRadius + 0.1; for (const q of [-1, 1]) box(q * (w - 0.02), (this.zf + this.zr) / 2, 0.012, s.wheelbase / 2 - R); box(0, z0 + 0.3, w * 0.62, 0.012); box(0, z1 - 0.3, w * 0.62, 0.012);
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3).setUsage(THREE.DynamicDrawUsage)); g.setAttribute('color', new THREE.Float32BufferAttribute(C, 3)); g.setIndex(I);
    this.mesh = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, fog: false, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -60 }));
    this.mesh.frustumCulled = false; this.mesh.renderOrder = 2; this.parent.add(this.mesh);
  }
  // pos・quat = 車体、L = 4つの車輪の接地点の高さ（車体の座標、前左・前右・後左・後右）、dark = 暗さ 0〜1、t = 秒（にじ色だけ）
  update(pos, quat, L, dark, t) {
    if (!this.q) return; const M = this.mesh, s = this.spec, A = M.geometry.attributes.position, hx = s.trackF / 2, span = this.zr - this.zf;
    M.position.copy(pos); M.quaternion.copy(quat); const at = (x, z) => { const u = (x / hx + 1) / 2, v = (z - this.zf) / span; return (L[0] * (1 - u) + L[1] * u) * (1 - v) + (L[2] * (1 - u) + L[3] * u) * v; };
    for (let i = 0; i < this.n; i++) A.array[i * 3 + 1] = at(A.array[i * 3], A.array[i * 3 + 2]) + 0.03 + 0.05 * Math.max(0, Math.abs(A.array[i * 3 + 2] - (this.zf + this.zr) / 2) / span - 0.5); // 前後の先ほど、路面の起伏に埋まらないよう少し上げる
    const y = -(s.stockCgHeight ?? s.cgHeight) + 0.15; for (let i = this.n; i < A.count; i++) A.array[i * 3 + 1] = y + ((i - this.n) % 8 > 3 ? 0.022 : 0); // 管は車体に付く
    A.needsUpdate = true; if (this.q.cycle) M.material.color.setHSL((t * 0.06) % 1, 1, 0.55); else M.material.color.set(this.q.hex); M.material.color.multiplyScalar(0.12 + 0.88 * dark);
  }
}
