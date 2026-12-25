// iPhone で描く量を減らす（v0.64、yas 2026-12-24「端末が熱くなる。ゲーム性を保ちつつ軽く」）。地形も建物も消さず、見え方は変えない
//   前は、ガードレール・ひび割れ・路面などをコース全長ぶん毎コマ描いていた（見えない後ろや、小さすぎて見えない遠くも）
//   1. たくさん並ぶ物（インスタンス）を区画に分け、画面に入る区画だけ描く。遠くて 1/4 画素より小さくなる物は描かない
//   2. 全長が1つにつながった大きな形も区画に分ける
//   3. 小さな形がばらばらに並ぶ物は、同じ色・区画ごとに1つにまとめる（描く回数を減らす）
//   4. 動かない物の位置の計算を、毎コマしない
import * as THREE from 'three';
const CELL_I = 300, MIN_N = 40, MIN_TRI = 3000, WIDE = 700;

function splitInstanced(o) {
  const g = o.geometry; if (!g.boundingBox) g.computeBoundingBox();
  const size = g.boundingBox.getSize(new THREE.Vector3()), E = o.instanceMatrix.array, cells = new Map(), box = [1e9, -1e9, 1e9, -1e9];
  for (let i = 0; i < o.count; i++) {
    const x = E[i * 16 + 12], z = E[i * 16 + 14]; box[0] = Math.min(box[0], x); box[1] = Math.max(box[1], x); box[2] = Math.min(box[2], z); box[3] = Math.max(box[3], z);
    const k = `${Math.floor(x / CELL_I)},${Math.floor(z / CELL_I)}`; if (!cells.has(k)) cells.set(k, []); cells.get(k).push(i);
  }
  if (Math.max(box[1] - box[0], box[3] - box[2]) < WIDE) return null;
  const out = [];
  for (const idx of cells.values()) {
    const m = new THREE.InstancedMesh(g, o.material, idx.length), b = [1e9, -1e9, 1e9, -1e9]; let area = 0;
    if (o.instanceColor) m.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(idx.length * 3), 3);
    idx.forEach((i, j) => {
      const e = E.subarray(i * 16, i * 16 + 16); m.instanceMatrix.array.set(e, j * 16);
      if (o.instanceColor) m.instanceColor.array.set(o.instanceColor.array.subarray(i * 3, i * 3 + 3), j * 3);
      b[0] = Math.min(b[0], e[12]); b[1] = Math.max(b[1], e[12]); b[2] = Math.min(b[2], e[14]); b[3] = Math.max(b[3], e[14]);
      const d = [size.x * Math.hypot(e[0], e[1], e[2]), size.y * Math.hypot(e[4], e[5], e[6]), size.z * Math.hypot(e[8], e[9], e[10])].sort((p, q) => q - p); area = Math.max(area, d[0] * d[1]);
    });
    m.computeBoundingSphere(); out.push({ m, box: b, lim: Math.max(100, 600 * Math.sqrt(area)) });
  }
  return out;
}

function splitGeometry(o) {
  const g = o.geometry, P = g.attributes.position; if (!P || Array.isArray(o.material) || g.groups.length > 1 || Object.values(g.attributes).some((a) => a.isInterleavedBufferAttribute)) return null;
  const I = g.index, n = I ? I.count : P.count; if (n / 3 < MIN_TRI) return null;
  g.computeBoundingBox(); const s = g.boundingBox.getSize(new THREE.Vector3()); if (Math.max(s.x, s.z) < WIDE) return null;
  const CELL_M = o.castShadow ? (o.name === '路面' || o.parent.name === '路面' ? 600 : 300) : 1000; // 影を作る物は、影の範囲（140m角）に合わせて細かく分ける（路面は影が少ないので大きめ）
  const at = (k) => (I ? I.getX(k) : k), cells = new Map();
  for (let t = 0; t < n; t += 3) {
    const a = at(t), b = at(t + 1), c = at(t + 2), k = `${Math.floor((P.getX(a) + P.getX(b) + P.getX(c)) / 3 / CELL_M)},${Math.floor((P.getZ(a) + P.getZ(b) + P.getZ(c)) / 3 / CELL_M)}`;
    if (!cells.has(k)) cells.set(k, []); cells.get(k).push(a, b, c);
  }
  const out = [];
  for (const L of cells.values()) {
    const part = new THREE.BufferGeometry(), map = new Map(), use = [], ix = new Uint32Array(L.length), b = [1e9, -1e9, 1e9, -1e9]; let area = 0;
    for (let t = 0; t < L.length; t += 3) {
      const [p, q, r] = [L[t], L[t + 1], L[t + 2]].map((v) => [P.getX(v), P.getY(v), P.getZ(v)]), u = [q[0] - p[0], q[1] - p[1], q[2] - p[2]], w = [r[0] - p[0], r[1] - p[1], r[2] - p[2]];
      area += Math.hypot(u[1] * w[2] - u[2] * w[1], u[2] * w[0] - u[0] * w[2], u[0] * w[1] - u[1] * w[0]) / 2;
      for (const v of [p, q, r]) { b[0] = Math.min(b[0], v[0]); b[1] = Math.max(b[1], v[0]); b[2] = Math.min(b[2], v[2]); b[3] = Math.max(b[3], v[2]); }
    }
    L.forEach((v, j) => { let q = map.get(v); if (q === undefined) { q = use.length; map.set(v, q); use.push(v); } ix[j] = q; });
    for (const [name, a] of Object.entries(g.attributes)) { const w = a.itemSize, arr = new a.array.constructor(use.length * w); use.forEach((v, j) => { for (let c = 0; c < w; c++) arr[j * w + c] = a.array[v * w + c]; }); part.setAttribute(name, new THREE.BufferAttribute(arr, w, a.normalized)); }
    if (I || use.length < L.length) part.setIndex(new THREE.BufferAttribute(use.length < 65536 ? new Uint16Array(ix) : ix, 1));
    out.push({ m: new THREE.Mesh(part, o.material), box: b, lim: Math.max(500, 1800 * Math.sqrt(area / (L.length / 3))) }); // 路面は約3km、白線は約700m まで描く
  }
  return out;
}

// 小さな形をまとめる。材質が同じ物、または模様が無く色と塗り方が同じ物
function mergeSmall(course, list) {
  const keep = new Set([course.snowRoofMat, course.concMat]), sets = new Map(), v = new THREE.Vector3(), inv = new THREE.Matrix4();
  const look = (m) => (m.map || m.emissiveMap || m.transparent || m.alphaTest || keep.has(m) || !m.isMeshLambertMaterial ? m.uuid : [m.color.getHex(), m.emissive.getHex(), m.emissiveIntensity, m.side, m.flatShading, m.vertexColors, m.polygonOffset, m.polygonOffsetFactor, m.polygonOffsetUnits, m.fog, m.depthWrite, m.customProgramCacheKey()].join());
  for (const o of list) {
    const g = o.geometry, P = g.attributes.position; if (o.isInstancedMesh || !P || Array.isArray(o.material) || !o.visible || (g.index ? g.index.count : P.count) / 3 >= MIN_TRI || g.drawRange.count !== Infinity) continue;
    let root = course.group; for (let q = o; q; q = q.parent) if (q === course.stationSigns || q === course.guide || !q.visible) root = q; if (!root.visible && root !== course.stationSigns) continue;
    if (!g.boundingSphere) g.computeBoundingSphere(); v.copy(g.boundingSphere.center).applyMatrix4(o.matrixWorld);
    const C = o.castShadow ? 300 : 600, k = [root.uuid, look(o.material), o.castShadow, o.receiveShadow, o.renderOrder, Object.keys(g.attributes).sort().map((n) => n + g.attributes[n].itemSize), Math.floor(v.x / C), Math.floor(v.z / C)].join('|');
    if (!sets.has(k)) sets.set(k, { root, L: [] }); sets.get(k).L.push(o);
  }
  const gone = new Set();
  for (const { root, L } of sets.values()) {
    if (L.length < 2) continue;
    inv.copy(root.matrixWorld).invert(); const parts = L.map((o) => { const g = o.geometry.index ? o.geometry.toNonIndexed() : o.geometry.clone(), m = inv.clone().multiply(o.matrixWorld); g.applyMatrix4(m); if (m.determinant() < 0) for (const a of Object.values(g.attributes)) for (let i = 0; i < a.count; i += 3) for (let c = 0; c < a.itemSize; c++) { const p = (i + 1) * a.itemSize + c, q = p + a.itemSize, t = a.array[p]; a.array[p] = a.array[q]; a.array[q] = t; } return g; });
    const geo = new THREE.BufferGeometry();
    for (const n of Object.keys(parts[0].attributes)) { const w = parts[0].attributes[n].itemSize, out = new Float32Array(parts.reduce((a, g) => a + g.attributes[n].count * w, 0)); let at = 0; for (const g of parts) { const A = g.attributes[n]; if (A.normalized) for (let i = 0; i < A.count; i++) for (let c = 0; c < w; c++) out[at + i * w + c] = A.getComponent(i, c); else out.set(A.array, at); at += A.count * w; } geo.setAttribute(n, new THREE.BufferAttribute(out, w)); }
    const m = new THREE.Mesh(geo, L[0].material); { let q = L[0]; while (q && !q.name) q = q.parent; m.name = q ? q.name : ''; } m.castShadow = L[0].castShadow; m.receiveShadow = L[0].receiveShadow; m.renderOrder = L[0].renderOrder; root.add(m); course.plainCells.push(m);
    for (const o of L) { gone.add(o); o.parent.remove(o); }
  }
  return gone;
}

export function lighten(course) {
  const skip = new Set([...(course.treeCells || []).flatMap((c) => [c.lo, ...(c.hi || [])]), ...(course.treeSupers || []).map((c) => c.m)]), list = []; course.lightCells = []; course.plainCells = [];
  course.group.traverse((o) => { if (o.isMesh && !skip.has(o) && !o.children.length && o.material !== course.terrainMat && o.material !== course.farMat) list.push(o); });
  course.group.updateMatrixWorld(true); const gone = mergeSmall(course, list);
  for (const o of list) {
    if (gone.has(o) || o.isInstancedMesh && o.count < MIN_N) continue;
    const parts = o.isInstancedMesh ? splitInstanced(o) : splitGeometry(o); if (!parts) continue;
    for (const p of parts) {
      const m = p.m; m.name = o.name; m.castShadow = o.castShadow; m.receiveShadow = o.receiveShadow; m.renderOrder = o.renderOrder; m.visible = o.visible; m.layers.mask = o.layers.mask;
      m.position.copy(o.position); m.quaternion.copy(o.quaternion); m.scale.copy(o.scale); o.parent.add(m);
      if (p.lim && o.visible) course.lightCells.push(p);
    }
    o.parent.remove(o); if (!o.isInstancedMesh) o.geometry.dispose();
  }
  const G = course.group; G.updateMatrixWorld(true); G.updateMatrixWorld = () => {}; // 全部動かない物
}
// 毎コマ：小さすぎて見えない区画を隠す。zoom = 望遠の倍率（リプレイの道ばたのカメラ）
export function cullSmall(course, cam, zoom = 1) {
  for (const { m, box: b, lim } of course.lightCells || []) m.visible = !(m.unseen && m.unseen.off) && Math.hypot(Math.max(b[0] - cam.x, 0, cam.x - b[1]), Math.max(b[2] - cam.z, 0, cam.z - b[3])) < lim * zoom;
  for (const m of course.plainCells || []) m.visible = !(m.unseen && m.unseen.off);
}
