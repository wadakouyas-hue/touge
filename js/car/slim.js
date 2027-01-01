// iPhone：車の部品をまとめて描く（v0.127、yas 2026-12-27「徹底して動作軽くて処理負担少なるように」）。見え方は変えない
//   前は、車1台を材質ごと（約15回）＋車輪4つ×3〜4回＋影2＋4回に分けて描いていた。
//   1. 色が変わらない部品は、色を頂点に持たせて1つの形にする（灯・透けた窓・立ち上がる灯は、そのまま別に描く）
//   2. 車輪4つは「同じ形を4か所に並べた物」として1回で描く
//   3. 影は、影を作る部品だけを1つにした形で描く
//   4. 同じ位置の角は1つにする（面ごとの明るさは画面の側で計算しているので、角をまとめても面は面のまま見える）
import * as THREE from '../../vendor/three.module.js';

// 三角形の並びを、同じ角をまとめた形にする。L = [{ g 形, m 位置, col 色（無しも可）, both 裏からも見える }]、keep = 面の向きも残す
export function weld(L, { color = true, keep = false } = {}) {
  const at = new Map(), pos = [], nor = [], col = [], ix = [], v = new THREE.Vector3(), w = new THREE.Vector3(), N = new THREE.Matrix3(), ends = [];
  for (const { g, m, col: c, both } of L) {
    const P = g.attributes.position, Q = g.attributes.normal, I = g.index, n = I ? I.count : P.count, flip = m && m.determinant() < 0, C = c ? c.toArray() : [1, 1, 1], tail = color ? C.map((q) => q.toFixed(6)).join() : ''; if (m) N.getNormalMatrix(m);
    const id = (i) => {
      const j = I ? I.getX(i) : i; v.fromBufferAttribute(P, j); if (m) v.applyMatrix4(m); if (keep) { w.fromBufferAttribute(Q, j); if (m) w.applyMatrix3(N).normalize(); }
      const k = `${Math.fround(v.x)},${Math.fround(v.y)},${Math.fround(v.z)}|${keep ? `${w.x.toFixed(5)},${w.y.toFixed(5)},${w.z.toFixed(5)}` : ''}|${tail}`; let q = at.get(k);
      if (q === undefined) { q = pos.length / 3; at.set(k, q); pos.push(v.x, v.y, v.z); if (keep) nor.push(w.x, w.y, w.z); if (color) col.push(...C); } return q; };
    for (let i = 0; i < n; i += 3) { const a = id(i), b = id(flip ? i + 2 : i + 1), d = id(flip ? i + 1 : i + 2); if (a === b || b === d || a === d) continue; ix.push(a, b, d); if (both) ix.push(a, d, b); }
    ends.push(ix.length);
  }
  const geo = new THREE.BufferGeometry(), nv = pos.length / 3; geo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(pos), 3)); geo.setIndex(new THREE.BufferAttribute(nv < 65536 ? new Uint16Array(ix) : new Uint32Array(ix), 1));
  if (keep) geo.setAttribute('normal', new THREE.BufferAttribute(new Float32Array(nor), 3)); else { const q = new Int8Array(nv * 4); for (let i = 0; i < nv; i++) q[i * 4 + 1] = 127; geo.setAttribute('normal', new THREE.BufferAttribute(q, 4, true)); } // 影を受けない物は、向きを使わない
  if (color) { const q = new Uint16Array(nv * 4); for (let i = 0; i < nv; i++) { for (let k = 0; k < 3; k++) q[i * 4 + k] = Math.round(Math.min(1, col[i * 3 + k]) * 65535); q[i * 4 + 3] = 65535; } geo.setAttribute('color', new THREE.BufferAttribute(q, 4, true)); }
  geo.userData.ends = ends; return geo;
}
const many = () => new THREE.MeshLambertMaterial({ vertexColors: true, flatShading: true });

// 影だけを作る物。画面には描かない（画面の範囲を聞かれた時は「入らない」と答える）
class ShadowOnly extends THREE.Mesh { intersectsFrustum(f) { this.main ||= f; return f !== this.main && super.intersectsFrustum(f); } }

// 車体。src = もとの部品（g = 3Dモデル、kit = 羽など。画面には入れず、形の元として持っておく）、paint = 車体の色（影を受ける）
export function slimBody(src, paint, live) {
  const recv = [], rest = [], cast = [], P = new THREE.Matrix4();
  const walk = (o, m) => { if (live.has(o)) return; o.updateMatrix(); const M = m.clone().multiply(o.matrix);
    if (o.isMesh) { const q = { g: o.geometry, m: M, col: o.material.color, both: o.material.side === THREE.DoubleSide }; (o.receiveShadow ? recv : rest).push(q); if (o.castShadow) cast.push(q); }
    for (const c of o.children) walk(c, M); };
  for (const o of src) if (o) walk(o, P);
  const out = new THREE.Group(), add = (Q) => { Q.matrixAutoUpdate = false; out.add(Q); return Q; };
  if (recv.length) add(new THREE.Mesh(weld(recv, { color: false, keep: true }), paint)).receiveShadow = true;
  if (rest.length) add(new THREE.Mesh(weld(rest), many()));
  if (cast.length) add(new ShadowOnly(weld(cast, { color: false }), paint)).castShadow = true;
  return out;
}

const tie = (parts) => weld(parts.map((q) => ({ g: q.geometry, col: q.material.color, both: q.material.side === THREE.DoubleSide })));
// 車輪4つ。parts = [前の車輪の部品, 後ろの車輪の部品]（部品 = タイヤが先頭の Mesh の並び）、wheels = 位置を決める { steerG, spinG }
export class Wheels extends THREE.InstancedMesh {
  constructor(parts, wheels) {
    const g = tie(parts); super(g, many(), wheels.length);
    this.from = wheels; this.tire = g.userData.ends[0]; this.castShadow = true; this.boundingSphere = new THREE.Sphere(new THREE.Vector3(), 4); this.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  }
  redo(parts) { const g = tie(parts); this.geometry.dispose(); this.geometry = g; this.tire = g.userData.ends[0]; } // 色・飾り・タイヤの種類を変えた時
  // 車輪の位置を写す。大きな座標のままだと細かい位置がつぶれるので、車の近くを原点にする
  updateMatrixWorld() {
    if (this.parent && !this.parent.visible) return; const W = this.from.map((w) => w.spinG.matrixWorld.elements), A = this.instanceMatrix.array, n = W.length, c = [12, 13, 14].map((k) => W.reduce((a, e) => a + e[k], 0) / n);
    this.matrixWorld.makeTranslation(...c); W.forEach((e, i) => { for (let k = 0; k < 16; k++) A[i * 16 + k] = e[k]; for (let k = 0; k < 3; k++) A[i * 16 + 12 + k] = e[12 + k] - c[k]; }); this.instanceMatrix.needsUpdate = true;
  }
  onBeforeShadow() { this.geometry.setDrawRange(0, this.tire); } // 影を作るのはタイヤだけ
  onAfterShadow() { this.geometry.setDrawRange(0, Infinity); }
}
