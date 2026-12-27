// iPhone：地面と遠くの山を、角を共有した形で描く（v0.127、yas 2026-12-27「徹底して動作軽くて処理負担少なるように」）。見え方は変えない
//   前は、三角形の1枚ごとに色が違うため、となりと角を共有できず、三角形1枚につき3つの角（位置・向き・色）を毎コマ計算していた。
//   ここでは、色を「マス目の表」（画像1枚）に入れ、画面の側で「この場所は、どのマスのどの三角形か」を求めて色を引く。
//   角は位置だけになり、となり合う三角形どうしで共有できる（角の数は約6分の1）
//   表の並び：格子の1マスに2つ（左上の三角形・右下の三角形）。n×n マスを1つにした面で、ふちがとなりに合わせて分かれている物（course.js の fan）は、
//   まん中から見てどのふちの向きかで引く。表の4つ目の値 = 255 ふつう、160 = 2×2 の fan、80 = 4×4 の fan
import * as THREE from 'three';

export class Land {
  constructor(G) { this.G = G; this.w = 2 * (G.nx - 1); this.h = G.nz - 1; this.a = new Uint8Array(this.w * this.h * 4); this.tri = []; this.gy = new Map(); this.fans = new Map(); }
  put(x, y, rgb, code) { const k = (y * this.w + x) * 4, a = this.a; a[k] = rgb[0]; a[k + 1] = rgb[1]; a[k + 2] = rgb[2]; a[k + 3] = code; }
  // マス (ix, iz) から n×n マスの面の、三角形1枚。p = 角3つの座標、c = 色
  add(ix, iz, n, p, c) {
    const { G } = this, g = [0, 3, 6].map((k) => [Math.round((p[k] - G.x0) / G.cell), Math.round((p[k + 2] - G.z0) / G.cell)]), rgb = [], q = c.clone().convertLinearToSRGB(); for (const v of [q.r, q.g, q.b]) rgb.push(Math.round(Math.min(1, Math.max(0, v)) * 255));
    const id = g.map(([a, b], k) => { const j = b * G.nx + a; this.gy.set(j, p[k * 3 + 1]); return j; }); this.tri.push(id[0], id[1], id[2]);
    const L = g.map(([a, b]) => [a - ix, b - iz]), has = (a, b) => L.some((q) => q[0] === a && q[1] === b), up = has(0, 0) && has(0, n) && has(n, 0), dn = has(n, n) && has(n, 0) && has(0, n);
    if (up || dn) { for (let v = 0; v < n; v++) for (let u = 0; u < n; u++) for (const t of [0, 1]) { const s = u + v - (n - 1); if (s === 0 ? t === (up ? 0 : 1) : s < 0 === up) this.put((ix + u) * 2 + t, iz + v, rgb, 255); } return; }
    // fan：まん中（角の1つ目）と、ふちの2点。ふちの番号 = 0 左・1 下・2 右・3 上 × その中の何番目か
    this.fans.set(iz * G.nx + ix, n); const [, A, B] = L, code = n === 2 ? 160 : 80, side = A[0] === 0 && B[0] === 0 ? 0 : A[1] === n && B[1] === n ? 1 : A[0] === n && B[0] === n ? 2 : 3, ax = side % 2 ? 0 : 1;
    for (let k = Math.min(A[ax], B[ax]); k < Math.max(A[ax], B[ax]); k++) { const s = side * n + k; this.put(ix * 2 + s % (2 * n), iz + Math.floor(s / (2 * n)), rgb, code); }
  }
  // cell(m) ごとの区画に分けて形を作る（区画の決め方は splitMesh と同じ）
  build(mat, cell, receiveShadow) {
    const { G, w, h, tri, gy } = this, cells = new Map(), X = (j) => G.x0 + (j % G.nx) * G.cell, Z = (j) => G.z0 + Math.floor(j / G.nx) * G.cell, out = new THREE.Group();
    for (const [j, n] of this.fans) for (let b = 0; b < n; b++) for (let a = 0; a < 2 * n; a++) this.a[((Math.floor(j / G.nx) + b) * w + (j % G.nx) * 2 + a) * 4 + 3] = n === 2 ? 160 : 80; // 余った所にも、種類の印を付ける
    for (let t = 0; t < tri.length; t += 3) {
      const [a, b, c] = [tri[t], tri[t + 1], tri[t + 2]], key = `${Math.floor((X(a) + X(b) + X(c)) / 3 / cell)},${Math.floor((Z(a) + Z(b) + Z(c)) / 3 / cell)}`; if (!cells.has(key)) cells.set(key, []); cells.get(key).push(a, b, c);
    }
    for (const L of cells.values()) {
      const at = new Map(), use = [], ix = new Uint32Array(L.length); L.forEach((j, k) => { let q = at.get(j); if (q === undefined) { q = use.length; at.set(j, q); use.push(j); } ix[k] = q; });
      const pos = new Float32Array(use.length * 3), N = new Float64Array(use.length * 3), nor = new Int8Array(use.length * 4); use.forEach((j, k) => { pos[k * 3] = X(j); pos[k * 3 + 1] = gy.get(j); pos[k * 3 + 2] = Z(j); });
      for (let t = 0; t < ix.length; t += 3) { // 角の向き = まわりの面の平均（影の位置を少しずらす計算だけに使う。明るさは面ごと）
        const [a, b, c] = [ix[t] * 3, ix[t + 1] * 3, ix[t + 2] * 3], ux = pos[b] - pos[a], uy = pos[b + 1] - pos[a + 1], uz = pos[b + 2] - pos[a + 2], vx = pos[c] - pos[a], vy = pos[c + 1] - pos[a + 1], vz = pos[c + 2] - pos[a + 2], n = [uy * vz - uz * vy, uz * vx - ux * vz, ux * vy - uy * vx];
        for (const q of [a, b, c]) for (let k = 0; k < 3; k++) N[q + k] += n[k];
      }
      for (let k = 0; k < use.length; k++) { const l = Math.hypot(N[k * 3], N[k * 3 + 1], N[k * 3 + 2]) || 1; for (let i = 0; i < 3; i++) nor[k * 4 + i] = Math.round(N[k * 3 + i] / l * 127); }
      const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.BufferAttribute(nor, 4, true)); g.setIndex(new THREE.BufferAttribute(use.length < 65536 ? new Uint16Array(ix) : ix, 1));
      const m = new THREE.Mesh(g, mat); m.receiveShadow = receiveShadow; out.add(m);
    }
    const tex = new THREE.DataTexture(this.a, w, h, THREE.RGBAFormat); tex.colorSpace = THREE.SRGBColorSpace; tex.needsUpdate = true; // 補間なし（初めの設定のまま）
    mat.land = true; const base = mat.onBeforeCompile, key = mat.customProgramCacheKey(), info = new THREE.Vector4(G.x0, G.z0, 1 / G.cell, 0); this.tri = this.gy = this.fans = null;
    mat.customProgramCacheKey = () => key + '-land';
    mat.onBeforeCompile = (s) => {
      base(s); s.uniforms.landT = { value: tex }; s.uniforms.landO = { value: info };
      s.fragmentShader = 'uniform sampler2D landT; uniform vec4 landO;\n' + s.fragmentShader.replace('#include <color_fragment>', `{
  vec2 u = ( vSeaW.xz - landO.xy ) * landO.z; ivec2 z = textureSize( landT, 0 ), c = clamp( ivec2( floor( u ) ), ivec2( 0 ), ivec2( z.x / 2, z.y ) - 1 ); vec2 f = u - vec2( c );
  vec4 q = texelFetch( landT, ivec2( c.x * 2 + ( f.x + f.y > 1.0 ? 1 : 0 ), c.y ), 0 );
  if ( q.a < 0.9 ) {
    int n = q.a > 0.5 ? 2 : 4; ivec2 b = c / n * n; float r = float( n ); vec2 d = u - vec2( b ) - r * 0.5, a = abs( d ), e = d / max( max( a.x, a.y ), 1e-5 ) * r * 0.5 + r * 0.5;
    int side = a.x >= a.y ? ( d.x < 0.0 ? 0 : 2 ) : ( d.y > 0.0 ? 1 : 3 ), s = side * n + clamp( int( floor( a.x >= a.y ? e.y : e.x ) ), 0, n - 1 );
    q = texelFetch( landT, ivec2( b.x * 2 + s % ( 2 * n ), b.y + s / ( 2 * n ) ), 0 );
  }
  diffuseColor.rgb *= q.rgb;
}`);
    };
    return out;
  }
}
