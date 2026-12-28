// iPhone：動かない物を「束」にして描く（v0.96、yas 2026-12-26「もう一度iPhone熱くならないために見直そう」）
//   前は、道・地面・木・道ばたの物を、材質と区画ごとに別々に描いていた（1コマに 230〜450 回の「描け」と、そのたびの材質や形の切り替え）。
//   iPhone の Safari では、この命令の1つずつに電気がいる。そこで
//   1. 塗り方が同じ物は、コース全長ぶんを1つの形にまとめる（色だけが違う物は、色を頂点に持たせて同じ束に入れる）
//   2. 区画は束の中の「範囲」として覚え、画面に入る範囲だけを続けて描く（区画の間で切り替えをしない。となり合う範囲は1回にまとめる）
//   3. 遠くの木（簡単な形）も、1本ずつの位置の表ではなく、束にする
//   見え方は変えない。どの区画を描くかの決まり（遠くて小さい・山の陰・霧の向こう）も前と同じ
import * as THREE from 'three';
const GAP = 1200;       // 範囲と範囲の間がこれ以下（頂点の番号の数）なら、間も続けて描く（木は、近い区画の細かい形と重なるのでしない）
const BAKE = 60000;     // たくさん並ぶ物は、面の数の合計がこれ以下なら束に入れる

// ---- 範囲だけを描く仕組み。three.js が「全部描け」と言う所を、範囲ごとの命令に置きかえる ----
let cur = null, info = null;
function hook(renderer) {
  const gl = renderer.getContext(); info = renderer.info.render; if (gl.ranges) return; gl.ranges = true;
  const E = gl.drawElements, A = gl.drawArrays;
  const note = (L, all) => { let n = 0; for (let i = 0; i < L.n; i++) n += L.c[i]; info.triangles += (n - all) / 3; info.calls += L.n - 1; };
  gl.drawElements = function (mode, count, type, off) { const L = cur; if (!L) return E.call(gl, mode, count, type, off); const w = type === gl.UNSIGNED_INT ? 4 : 2; for (let i = 0; i < L.n; i++) E.call(gl, mode, L.c[i], type, L.s[i] * w); note(L, count); };
  gl.drawArrays = function (mode, first, count) { const L = cur; if (!L) return A.call(gl, mode, first, count); for (let i = 0; i < L.n; i++) A.call(gl, mode, L.s[i], L.c[i]); note(L, count); };
}

export class Bundle extends THREE.Mesh {
  // parts = [{ start, count, box（世界の座標の Box3）, lim（描く距離）, unseen, cast（影を作る）, visible }]、道の順に並べておく
  constructor(geo, mat, parts) {
    super(geo, mat); this.parts = parts; this.lists = [0, 1].map(() => ({ n: 0, s: new Uint32Array(parts.length), c: new Uint32Array(parts.length) }));
    const n = parts.length, B = this.B = new Float32Array(n * 6), v = new THREE.Vector3(); parts.forEach((p, i) => { p.box.getCenter(v).toArray(B, i * 6); p.box.getSize(v).multiplyScalar(0.5).toArray(B, i * 6 + 3); });
  }
  // 遠くて小さい・山の陰の区画に印を付ける（木は course.updateDetail が決める）
  look(cam, zoom) { for (const p of this.parts) if (!p.tree) { const b = p.flat; p.visible = !(p.unseen && p.unseen.off) && (!p.lim || Math.hypot(Math.max(b[0] - cam.x, 0, cam.x - b[1]), Math.max(b[2] - cam.z, 0, cam.z - b[3])) < p.lim * zoom); } }
  // three.js が「画面（または影の範囲）に入るか」を聞く所。同時に、描く範囲を決めておく。0 = 画面、1 = 影
  intersectsFrustum(f) {
    this.main ||= f; const sh = f === this.main ? 0 : 1, L = this.lists[sh], P = f.planes, B = this.B, parts = this.parts; let n = 0, end = -1;
    for (let i = 0; i < parts.length; i++) {
      const p = parts[i]; if (!p.visible || (sh ? !p.cast : p.hide)) continue; const k = i * 6; let ok = true;
      for (let q = 0; q < 6; q++) { const N = P[q].normal; if (N.x * B[k] + N.y * B[k + 1] + N.z * B[k + 2] + P[q].constant + Math.abs(N.x) * B[k + 3] + Math.abs(N.y) * B[k + 4] + Math.abs(N.z) * B[k + 5] < 0) { ok = false; break; } }
      if (!ok) continue;
      if (n && p.start - end <= (p.tree ? 0 : GAP)) L.c[n - 1] = p.start + p.count - L.s[n - 1]; else { L.s[n] = p.start; L.c[n++] = p.count; }
      end = p.start + p.count;
    }
    L.n = n; return n > 0;
  }
  onBeforeRender(r) { hook(r); cur = this.lists[0]; }
  onAfterRender() { cur = null; }
  onBeforeShadow(r) { hook(r); cur = this.lists[1]; }
  onAfterShadow() { cur = null; }
}

// ---- まとめ方 ----
// 模様も透けもない材質：色が違っても、頂点に色を持たせれば同じ束にできる
const plain = (c, m) => (m.isMeshLambertMaterial || m.isMeshBasicMaterial) && !m.map && !m.emissiveMap && !m.alphaMap && !m.aoMap && !m.lightMap && !m.envMap && !m.land && ![c.snowRoofMat, c.concMat, c.roadMat].includes(m);
const look = (c, m) => !plain(c, m) ? m.uuid : [m.type, m.emissive ? m.emissive.getHex() + '*' + m.emissiveIntensity : '', m.side, m.shadowSide, m.flatShading, m.polygonOffset, m.polygonOffsetFactor, m.polygonOffsetUnits, m.fog, m.depthWrite, m.depthTest, m.toneMapped, m.wireframe, m.transparent, m.opacity, m.alphaTest, m.customProgramCacheKey()].join();
const own = (o, k) => o[k] !== THREE.Object3D.prototype[k];

// いくつもの形を、1つの形に書き並べる。parts[].pieces = [{ g: 形, m: 位置, col: 色, back: 裏返す }]
//   同じ角（位置・色・模様の位置・向きが同じ）は1つにする（v0.127、毎コマ計算する角の数を減らす）。平らに塗る物の向きは影の位置を少しずらすのに使うだけなので、おおよそ同じなら同じとみなす
let table = new Int32Array(1 << 16);
function write(parts, names, mt) {
  let nv = 0, ni = 0; for (const p of parts) for (const { g } of p.pieces) { nv += g.attributes.position.count; ni += g.index ? g.index.count : g.attributes.position.count; }
  const pos = new Float32Array(nv * 3), nor = new Int16Array(nv * 4), uv = names.uv ? new Float32Array(nv * 2) : null, col = names.color ? new Float32Array(nv * 3) : null, ix = new Uint32Array(ni), flat = mt.flatShading, near = new Int16Array(flat ? nv * 3 : 0);
  const v = new THREE.Vector3(), N = new THREE.Matrix3(), bits = new Float32Array(8), I32 = new Int32Array(bits.buffer), f = Math.fround; let a = 0, b = 0, top = 0;
  for (const p of parts) {
    p.start = b; p.box = new THREE.Box3(); const base = a; let size = 0; for (const { g } of p.pieces) size += g.attributes.position.count;
    let cap = 1024; while (cap < size * 2) cap *= 2; if (table.length < cap) table = new Int32Array(cap); table.fill(0, 0, cap); const mask = cap - 1; // 角を探す表（区画ごと）
    for (const { g, m, col: c, back } of p.pieces) {
      const P = g.attributes.position, Q = g.attributes.normal, w = back ? -32767 : 32767, U = uv && g.attributes.uv, C = c && c.vertex ? g.attributes.color : null, dark = c && c.vertex && !C ? 0 : 1, // 色の無い形を、色を使う材質で塗ると黒になる（路肩の外側の面など）。それも同じにする
        n = P.count, flip = !!(m && m.determinant() < 0) !== !!back, to = new Int32Array(n); if (m) N.getNormalMatrix(m);
      for (let i = 0; i < n; i++) {
        v.fromBufferAttribute(P, i); if (m) v.applyMatrix4(m); p.box.expandByPoint(v); const x = f(v.x), y = f(v.y), z = f(v.z); let nx = 0, ny = 0, nz = 0, r = 1, gg = 1, bb = 1, s = 0, t = 0;
        if (Q) { v.fromBufferAttribute(Q, i); if (m) v.applyMatrix3(N).normalize(); nx = Math.round(v.x * w); ny = Math.round(v.y * w); nz = Math.round(v.z * w); }
        if (U) { s = f(U.getX(i)); t = f(U.getY(i)); } if (col) { r = f(c.r * dark * (C ? C.getX(i) : 1)); gg = f(c.g * dark * (C ? C.getY(i) : 1)); bb = f(c.b * dark * (C ? C.getZ(i) : 1)); }
        const kx = flat ? Math.round(nx / 13000) : nx, ky = flat ? Math.round(ny / 13000) : ny, kz = flat ? Math.round(nz / 13000) : nz;
        bits[0] = x; bits[1] = y; bits[2] = z; bits[3] = r; bits[4] = gg; bits[5] = bb; bits[6] = s; bits[7] = t; let h = kx * 73856093 ^ ky * 19349663 ^ kz * 83492791; for (let k = 0; k < 8; k++) h = Math.imul(h ^ I32[k], 0x9E3779B1) ^ (h >>> 15);
        h &= mask; let q = 0;
        while ((q = table[h])) { q = base + q - 1; if (pos[q * 3] === x && pos[q * 3 + 1] === y && pos[q * 3 + 2] === z && (!uv || (uv[q * 2] === s && uv[q * 2 + 1] === t)) && (!col || (col[q * 3] === r && col[q * 3 + 1] === gg && col[q * 3 + 2] === bb)) && (flat ? near[q * 3] === kx && near[q * 3 + 1] === ky && near[q * 3 + 2] === kz : nor[q * 4] === nx && nor[q * 4 + 1] === ny && nor[q * 4 + 2] === nz)) break; h = (h + 1) & mask; }
        if (!table[h]) { q = a++; table[h] = q - base + 1; pos[q * 3] = x; pos[q * 3 + 1] = y; pos[q * 3 + 2] = z; nor[q * 4] = nx; nor[q * 4 + 1] = ny; nor[q * 4 + 2] = nz; if (flat) { near[q * 3] = kx; near[q * 3 + 1] = ky; near[q * 3 + 2] = kz; } if (uv) { uv[q * 2] = s; uv[q * 2 + 1] = t; } if (col) { col[q * 3] = r; col[q * 3 + 1] = gg; col[q * 3 + 2] = bb; top = Math.max(top, r, gg, bb); } }
        to[i] = q;
      }
      const I = g.index, cnt = I ? I.count : n; for (let i = 0; i < cnt; i++) { const j = flip ? i - i % 3 + (3 - i % 3) % 3 : i; ix[b + i] = to[I ? I.getX(j) : j]; } b += cnt;
    }
    p.count = b - p.start; p.flat = [p.box.min.x, p.box.max.x, p.box.min.z, p.box.max.z]; delete p.pieces;
  }
  const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.BufferAttribute(pos.slice(0, a * 3), 3));
  if (flat) { const q = new Int8Array(a * 4); for (let i = 0; i < a * 4; i++) q[i] = Math.round(nor[i] / 32767 * 127); geo.setAttribute('normal', new THREE.BufferAttribute(q, 4, true)); } else geo.setAttribute('normal', new THREE.BufferAttribute(nor.slice(0, a * 4), 4, true));
  if (uv) geo.setAttribute('uv', new THREE.BufferAttribute(uv.slice(0, a * 2), 2));
  // 色は小さい形で持つ。4つ目の 0.5 は season.js の1本ごとの数（束にした物はいつも 0.5）。1 を超える明るい色や、透ける物は、もとの形のまま
  if (col && top <= 1 && !mt.transparent && !mt.alphaTest) { const q = new Uint16Array(a * 4); for (let i = 0; i < a; i++) { for (let k = 0; k < 3; k++) q[i * 4 + k] = Math.round(col[i * 3 + k] * 65535); q[i * 4 + 3] = 32768; } geo.setAttribute('color', new THREE.BufferAttribute(q, 4, true)); } else if (col) geo.setAttribute('color', new THREE.BufferAttribute(col.slice(0, a * 3), 3));
  geo.setIndex(new THREE.BufferAttribute(a < 65536 ? new Uint16Array(ix) : ix, 1)); return geo;
}

// 道の順に並べる：いちばん近い道の点の番号。となりの区画が続くので、描く範囲が少なくなる
function roadOrder(c, x, z) { let best = 1e18, k = 0; const n = c.lapN || c.n; for (let i = 0; i < n; i += 25) { const d = (c.px[i] - x) ** 2 + (c.pz[i] - z) ** 2; if (d < best) { best = d; k = i; } } return k; }

// 遠くの木：1本ずつの形を書き並べる。同じ位置の角は1つにする（面ごとの影は、画面の側で計算している）
function treeBundles(course) {
  const sets = new Map(), v = new THREE.Vector3(), m = new THREE.Matrix4(), out = [];
  for (const t of course.treeCells) { const k = t.lo.material.uuid; if (!sets.has(k)) { sets.set(k, []); sets.get(k).src = t.lo.material; } sets.get(k).push(t); }
  const weld = new Map(), shape = (g) => { // 同じ位置の角をまとめた形
    if (weld.has(g)) return weld.get(g); const P = g.attributes.position, at = new Map(), p = [], ix = []; const n = g.index ? g.index.count : P.count;
    for (let i = 0; i < n; i++) { const j = g.index ? g.index.getX(i) : i, key = [P.getX(j), P.getY(j), P.getZ(j)].map((q) => Math.round(q * 1e5)).join(); if (!at.has(key)) { at.set(key, p.length); p.push([P.getX(j), P.getY(j), P.getZ(j)]); } ix.push(at.get(key)); }
    const tri = []; for (let i = 0; i < ix.length; i += 3) if (ix[i] !== ix[i + 1] && ix[i + 1] !== ix[i + 2] && ix[i] !== ix[i + 2]) tri.push(ix[i], ix[i + 1], ix[i + 2]);
    const s = { p, ix: tri }; weld.set(g, s); return s; };
  const f = Math.fround, fract = (q) => f(q - Math.floor(q));
  for (const L of sets.values()) {
    for (const t of L) t.order = roadOrder(course, (t.box[0] + t.box[1]) / 2, (t.box[2] + t.box[3]) / 2); L.sort((p, q) => p.order - q.order);
    let nv = 0, ni = 0; for (const { lo } of L) { const s = shape(lo.geometry); nv += s.p.length * lo.count; ni += s.ix.length * lo.count; }
    const pos = new Float32Array(nv * 3), nor = new Int8Array(nv * 4), col = new Uint16Array(nv * 4), ix = new Uint32Array(ni), parts = []; let a = 0, b = 0;
    for (const t of L) {
      const { lo } = t, s = shape(lo.geometry), C = lo.instanceColor.array, part = { start: b, box: new THREE.Box3(), tree: true, visible: false, cast: false };
      for (let i = 0; i < lo.count; i++) {
        lo.getMatrixAt(i, m); const e = m.elements;
        // 木ごとに季節の色を変える数（season.js の並べた木と同じ式）
        const kx = fract(f(f(e[12]) * f(0.1731))), kz = fract(f(f(e[14]) * f(0.2917))), h = fract(f(f(f(kx + f(kz * f(1.7))) * f(7.13)) + f(f(kx * kz) * f(31.7))));
        for (let j = 0; j < s.p.length; j++) {
          const q = s.p[j]; v.set(q[0], q[1], q[2]).applyMatrix4(m); part.box.expandByPoint(v); v.toArray(pos, (a + j) * 3);
          v.set(v.x - e[12], 0, v.z - e[14]); if (v.lengthSq() < 1e-6) v.set(0, 1, 0); v.normalize(); nor[(a + j) * 4] = v.x * 127; nor[(a + j) * 4 + 1] = v.y * 127; nor[(a + j) * 4 + 2] = v.z * 127;
          for (let k = 0; k < 3; k++) col[(a + j) * 4 + k] = Math.round(Math.min(1, C[i * 3 + k]) * 65535); col[(a + j) * 4 + 3] = Math.round(h * 65535);
        }
        for (let j = 0; j < s.ix.length; j++) ix[b + j] = a + s.ix[j];
        a += s.p.length; b += s.ix.length;
      }
      part.count = b - part.start; parts.push(part); lo.removeFromParent(); t.lo = part;
    }
    const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.BufferAttribute(pos, 3)); geo.setAttribute('normal', new THREE.BufferAttribute(nor, 4, true)); geo.setAttribute('color', new THREE.BufferAttribute(col, 4, true)); geo.setIndex(new THREE.BufferAttribute(ix, 1));
    const src = L.src, mat = src.clone(); mat.onBeforeCompile = src.onBeforeCompile; mat.customProgramCacheKey = src.customProgramCacheKey; mat.vertexColors = true;
    const B = new Bundle(geo, mat, parts); B.name = '遠くの木'; B.receiveShadow = true; B.farTrees = true; out.push(B);
  }
  return out;
}

// lighten() で区画に分け、unseen.js に登録した後に呼ぶ
export function bundle(course) {
  const G = course.group, lim = new Map(course.lightCells.map((p) => [p.m, p.lim])), trees = new Set(), sets = new Map(), total = new Map(), all = [];
  for (const t of course.treeCells || []) { trees.add(t.lo); for (const h of t.hi || []) trees.add(h); }
  G.traverse((o) => { if (o.isMesh && !trees.has(o)) { all.push(o); if (o.isInstancedMesh) { const g = o.geometry, k = g.uuid + o.material.uuid; total.set(k, (total.get(k) || 0) + (g.index ? g.index.count : g.attributes.position.count) / 3 * o.count); } } });
  for (const o of all) {
    const g = o.geometry, mt = o.material, A = g.attributes; if (Array.isArray(mt) || (mt.transparent && (o.isInstancedMesh || mt.alphaTest || mt.blending !== THREE.NormalBlending)) || !mt.visible || mt.isShaderMaterial || o.children.length || o === course.guide || g.drawRange.count !== Infinity || !A.position || Object.values(A).some((a) => a.isInterleavedBufferAttribute) || own(o, 'onBeforeRender') || o.customDepthMaterial || o.layers.mask !== 1) continue;
    let root = G, seen = true; for (let q = o; q && q !== G; q = q.parent) { if (q === course.stationSigns) root = q; else if (!q.visible) seen = false; } if (!seen) continue;
    const P = plain(course, mt); if (o.isInstancedMesh && (total.get(g.uuid + mt.uuid) > BAKE || (o.instanceColor && !P))) continue;
    const key = [root.uuid, look(course, mt), o.receiveShadow, o.renderOrder].join('|'); if (!sets.has(key)) sets.set(key, { root, P, L: [] }); sets.get(key).L.push(o);
  }
  course.bundles = []; const drop = new Set();
  // 塗る計算が同じ材質が続くように並べる（three.js は材質を作った順に描く。計算の切り替えが減る）
  //   透けた物（金網・こけ・落ち葉の帯）は重なる順が見え方に効くので、もとの順（作った順）のまま、不透明な物の後に並べる
  const clear = (q) => (q[1].L[0].material.transparent ? 1 : 0);
  for (const [, { root, P, L }] of [...sets].sort((a, b) => clear(a) - clear(b) || (clear(a) ? a[1].L[0].id - b[1].L[0].id : a[0].slice(36) < b[0].slice(36) ? -1 : 1))) {
    const sheet = isSheet(L[0].material); if (L.length < 2 && !sheet) continue;
    const first = L[0], mt = first.material, uv = !P && L.some((o) => o.geometry.attributes.uv), color = P || mt.vertexColors;
    const eye = new THREE.Matrix4(), parts = L.map((o) => {
      const base = new THREE.Color(1, 1, 1); if (P) base.copy(o.material.color); const vertex = o.material.vertexColors, W = o.matrixWorld.equals(eye) ? null : o.matrixWorld.clone(), pieces = [];
      if (o.isInstancedMesh) for (let i = 0; i < o.count; i++) { const m = new THREE.Matrix4(); o.getMatrixAt(i, m); if (W) m.premultiply(W); const c = base.clone(); if (o.instanceColor) { c.r *= o.instanceColor.array[i * 3]; c.g *= o.instanceColor.array[i * 3 + 1]; c.b *= o.instanceColor.array[i * 3 + 2]; } c.vertex = vertex; pieces.push({ g: o.geometry, m, col: c }); }
      else { base.vertex = vertex; pieces.push({ g: o.geometry, m: W, col: base }); }
      if (sheet) pieces.push(...pieces.map((q) => ({ ...q, back: true })));
      const b = new THREE.Box3().setFromObject(o); drop.add(o);
      return { pieces, lim: lim.get(o), unseen: o.unseen, cast: o.castShadow, visible: true, name: o.name || o.parent?.name, order: roadOrder(course, (b.min.x + b.max.x) / 2, (b.min.z + b.max.z) / 2) };
    });
    parts.sort((a, b) => a.order - b.order);
    let mat = mt; if (P || sheet) { mat = mt.clone(); mat.onBeforeCompile = mt.onBeforeCompile; mat.customProgramCacheKey = mt.customProgramCacheKey; } if (P) { mat.color.set(0xffffff); mat.vertexColors = true; } if (sheet) mat.side = THREE.FrontSide;
    const B = new Bundle(write(parts, { uv, color }, mt), mat, parts); let q = first; while (q && !q.name) q = q.parent; B.name = q === G ? '' : q.name; B.receiveShadow = first.receiveShadow; B.renderOrder = first.renderOrder; B.castShadow = parts.some((p) => p.cast);
    course.bundles.push(B); B.root = root;
  }
  if (course.treeCells) { for (const B of treeBundles(course)) { B.root = G; course.bundles.push(B); } course.treeSupers = []; }
  for (const o of drop) { o.removeFromParent(); if (o.isInstancedMesh) o.dispose(); }
  // 高速道路：道が長くまっすぐ見通せるので、1.3km より先のガードレール・白線・舗装の重ね塗り・トンネルの内側まで毎コマ描いていた。1画素より細く、消しても絵が変わらない（v0.145.1、確認は tools/test_far.mjs）
  if (course.hwy) for (const B of course.bundles) if (!B.material.flatShading && !B.material.transparent) for (const p of B.parts) if (['路面', '白線', '橋・トンネル', '高速道路'].includes(p.name) && Math.max(p.flat[1] - p.flat[0], p.flat[3] - p.flat[2]) < 600) p.lim = Math.min(p.lim || 1e9, 1300);
  for (const B of course.bundles) B.root.add(B);
  course.lightCells = course.lightCells.filter((p) => !drop.has(p.m)); course.plainCells = course.plainCells.filter((m) => !drop.has(m));
}

// ---- 塗り方の調べ直しをなくす（v0.127）。three.js は、次の2つの時に、毎コマ・1つごとに塗り方を調べ直す ----
// 1. 透けた両面の物は、裏と表を別々に2回描く。金網や落ち葉の帯は1枚の板で、奥行きも書かないので、1回で描いても同じ
//    束にする物は、裏向きの面も形に入れて、片面の材質で1回に描く（影の位置のずらし方が、2回描く時とまったく同じになる）。ほかの物は1回で描く印を付ける
export function isSheet(m) { return m.transparent && m.side === THREE.DoubleSide && !m.depthWrite; }
// 2. 影を作る時、並べた物と普通の物が同じ材質を取り合う → 並べた物には別の材質を渡す（模様は影に関係ないので、読ませない）
const depth = () => { const m = new THREE.MeshDepthMaterial(); Object.defineProperty(m, 'map', { get: () => null, set() {} }); return m; };
let dPlain, dColor;
export function calmShadows(root) {
  root.traverse((o) => { if (o.isMesh && !Array.isArray(o.material)) { if (isSheet(o.material)) o.material.forceSinglePass = true; if (o.isInstancedMesh && o.castShadow && !o.customDepthMaterial && !o.material.alphaTest) o.customDepthMaterial = o.instanceColor ? (dColor ||= depth()) : (dPlain ||= depth()); } });
}

// 束にならなかった小さな物（トンネルの銘板など、1枚ごとに絵が違う物）：遠くて小さすぎる時・山の陰にある時は描かない
export function smallLeft(course, boxOf) {
  const reg = new Set([...course.lightCells.map((p) => p.m), ...course.plainCells, ...course.bundles]), s = new THREE.Vector3(); for (const t of course.treeCells || []) for (const h of t.hi || []) reg.add(h);
  for (const G of course.group.children) if (['橋・トンネル', '景色の目印', '道ばたの物'].includes(G.name)) G.traverse((o) => {
    if (!o.isMesh || o.isInstancedMesh || reg.has(o) || !o.visible || own(o, 'onBeforeRender') || o.geometry.attributes.position.count > 400) return;
    const d = new THREE.Box3().setFromObject(o).getSize(s).toArray().sort((a, b) => b - a); if (d[0] > 15) return;
    course.lightCells.push({ m: o, box: boxOf(o), lim: Math.max(100, 600 * Math.sqrt(d[0] * Math.max(d[1], 0.05))) }); course.unseen.add(o, boxOf(o), true);
  });
}
