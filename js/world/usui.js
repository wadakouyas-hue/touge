// 碓氷峠（国道18号 旧道、tools/course/usui/town.py）：旧線のレンガのアーチ橋と坑口・熊ノ平の駅の跡・湖の橋・鉄塔・カーブ番号の標識
// 見た目だけで、当たり判定はなし。めがね橋は長さ91m・高さ31m・4連（公表値）、ほかの寸法と色は [推]
import * as THREE from 'three';
import { retro } from './headbeam.js';

const DS = { side: THREE.DoubleSide };
export const tint = (h, k) => { const c = new THREE.Color(h).multiplyScalar(k); return [c.r, c.g, c.b]; };
// 面をためて1つの形にする入れ物（色は頂点、絵は uv）
export class Bag {
  constructor() { this.p = []; this.c = []; this.u = []; }
  tri(a, b, c, col, ua, ub, uc) { this.p.push(...a, ...b, ...c); this.c.push(...col, ...col, ...col); this.u.push(...(ua || [0, 0]), ...(ub || [0, 0]), ...(uc || [0, 0])); }
  quad(a, b, c, d, col, ua, ub, uc, ud) { this.tri(a, b, c, col, ua, ub, uc); this.tri(a, c, d, col, ua, uc, ud); }
  mesh(mat) {
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(this.p, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(this.c, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(this.u, 2)); g.computeVertexNormals();
    const m = new THREE.Mesh(g, mat); m.castShadow = m.receiveShadow = true; return m;
  }
}
// レンガ：1枚 = 2.4m × 1.2m。1段おきに長い面と小口を並べたイギリス積み（碓氷線の積み方）
function brickTex(anis) {
  const cv = document.createElement('canvas'); cv.width = 512; cv.height = 256; const k = cv.getContext('2d'); let s = 7; const r = () => (s = (s * 16807) % 2147483647) / 2147483647;
  k.fillStyle = '#b3a79c'; k.fillRect(0, 0, 512, 256); const H = 256 / 16;
  for (let y = 0; y < 16; y++) { const L = y % 2 ? 512 / 10 : 512 / 20; for (let x = -1; x < 512 / L; x++) { const v = 0.8 + r() * 0.3; k.fillStyle = `rgb(${172 * v | 0},${122 * v | 0},${106 * v | 0})`; k.fillRect(x * L + (y % 2 ? 0 : L / 2) + 1, y * H + 1, L - 2, H - 2.4); } }
  for (let q = 0; q < 34; q++) { k.fillStyle = `rgba(${r() < 0.4 ? '52,46,40' : '214,208,198'},${0.05 + r() * 0.13})`; k.fillRect(r() * 512, 0, 6 + r() * 34, 256); } // 雨だれの黒ずみと、石灰の白いしみ（写真）
  for (let q = 0; q < 46; q++) { const x = r() * 512, y = r() * 256, e = 14 + r() * 40; for (const a of [0, 512, -512]) for (const b of [0, 256, -256]) { k.fillStyle = `rgba(${q % 3 ? '206,200,190' : '70,62,54'},.13)`; k.beginPath(); k.ellipse(x + a, y + b, e, e * 0.6, 0, 0, 7); k.fill(); } }
  const t = new THREE.CanvasTexture(cv); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = anis; return t;
}
const UV = (x, y) => [x / 2.4, y / 1.2], STONE = 0xb9b0a0;

export function buildUsui(c, g, anis = 8) {
  const D = c.data, ground = (x, z) => c.terrainRaw(x, z), brick = new Bag(), plain = new Bag(), W1 = [1, 1, 1];
  const box = (bag, F, x0, x1, y0, y1, z0, z1, col, uv) => { // F(x, y, z) = 橋・坑口の座標から世界の座標へ
    const P = (x, y, z) => F(x, y, z), q = (a, b, d, e, k, U) => bag.quad(P(...a), P(...b), P(...d), P(...e), uv ? W1 : tint(col, k), ...(uv ? [U(a), U(b), U(d), U(e)] : []));
    const sx = (v) => UV(v[0], v[1]), sz = (v) => UV(v[2], v[1]), sy = (v) => UV(v[0], v[2]);
    q([x0, y0, z1], [x1, y0, z1], [x1, y1, z1], [x0, y1, z1], 1, sx); q([x1, y0, z0], [x0, y0, z0], [x0, y1, z0], [x1, y1, z0], 1, sx);
    q([x1, y0, z1], [x1, y0, z0], [x1, y1, z0], [x1, y1, z1], 0.94, sz); q([x0, y0, z0], [x0, y0, z1], [x0, y1, z1], [x0, y1, z0], 0.94, sz); q([x0, y1, z1], [x1, y1, z1], [x1, y1, z0], [x0, y1, z0], 1.05, sy);
  };
  // ---- レンガのアーチ橋 ----
  for (const [x0, z0, ya, x1, z1, yb, N] of D.brick || []) {
    const L = Math.hypot(x1 - x0, z1 - z0), ux = (x1 - x0) / L, uz = (z1 - z0) / L, deck = (x) => ya + (yb - ya) * x / L, F = (x, y, z) => [x0 + ux * x - uz * z, y, z0 + uz * x + ux * z], G = (x, y, z) => F(x, y + deck(x), z), big = N > 1, ov = big ? 9.5 : 4; // 橋の両端を、坑口や山の斜面までのばす長さ
    const w = big ? 2.6 : 2.2, pier = big ? 3.6 : 0, span = big ? 18.3 : Math.min(L - 5, 11), R = span / 2, crown = big ? 2.3 : 1.6, m0 = (L - N * span - (N - 1) * pier) / 2, oe = big ? 13.5 : ov; // oe = 始まりの側（東） // 径間18.3m（60フィート）
    const cx = (k) => m0 + R + k * (span + pier), spring = (k) => deck(cx(k)) - crown - R, low = (x) => Math.min(ground(...((q) => [q[0], q[2]])(F(x, 0, -w))), ground(...((q) => [q[0], q[2]])(F(x, 0, w)))) - 1.5;
    const face = (xa, xb, la, lb, ha, hb) => { for (const s of [-1, 1]) { const q = [[xa, la], [xb, lb], [xb, hb], [xa, ha]]; if (s < 0) q.reverse(); brick.quad(...q.map(([x, y]) => F(x, y, s * w)), W1, ...q.map(([x, y]) => UV(x, y))); } };
    for (let k = 0; k < N; k++) { // アーチの上の壁と、内側の丸い面、縁の石
      const n = 18, X = cx(k), y0 = spring(k), pt = (i, r = R) => [X - Math.cos(Math.PI * i / n) * r, y0 + Math.sin(Math.PI * i / n) * r];
      for (let i = 0; i < n; i++) {
        const [xa, a] = pt(i), [xb, b] = pt(i + 1); face(xa, xb, a, b, deck(xa), deck(xb));
        brick.quad(F(xa, a, -w), F(xa, a, w), F(xb, b, w), F(xb, b, -w), tint(0xffffff, 0.86), UV(-w, i * 1.6), UV(w, i * 1.6), UV(w, i * 1.6 + 1.6), UV(-w, i * 1.6 + 1.6));
        const [ea, fa] = pt(i, R + 0.75), [eb, fb] = pt(i + 1, R + 0.75); for (const s of [-1, 1]) { const q = [[xa, a], [xb, b], [eb, fb], [ea, fa]]; if (s < 0) q.reverse(); brick.quad(...q.map(([x, y]) => F(x, y, s * (w + 0.06))), tint(0xffffff, 1.16), UV(i * 0.8, 0), UV(i * 0.8 + 0.8, 0), UV(i * 0.8 + 0.8, 0.75), UV(i * 0.8, 0.75)); }
      }
    }
    const P = []; // 橋脚と、両端の橋台 [左, 右]
    P.push([-oe, m0]); for (let k = 0; k + 1 < N; k++) P.push([cx(k) + R, cx(k + 1) - R]); P.push([L - m0, L + ov]);
    P.forEach(([a, b], k) => {
      const mid = (a + b) / 2, y0 = Math.min(low(a), low(b)), top = k === 0 ? spring(0) : k === P.length - 1 ? spring(N - 1) : (spring(k - 1) + spring(k)) / 2;
      face(a, b, top - 0.4, top - 0.4, deck(a), deck(b));
      if (k > 0 && k < P.length - 1) { // 下へ行くほど太くなる橋脚（根元は約5.5m）。三段に分ける
        const H = Math.max(1, top - y0), S = 4; for (let q = 0; q < S; q++) { const e0 = (q + 1) / S * Math.min(1, H / 20), y1 = top - H * q / S, y2 = top - H * (q + 1) / S; box(brick, F, a - e0 * 0.85, b + e0 * 0.85, y2, y1, -w - e0 * 0.9, w + e0 * 0.9, 0, true); }
        box(brick, F, mid - 1.1, mid + 1.1, y0, deck(mid) - 1.6, -w - 0.75, w + 0.75, 0, true); // 側面の控え壁
        box(plain, F, mid - 1.35, mid + 1.35, deck(mid) - 1.6, deck(mid) - 1.25, -w - 0.95, w + 0.95, STONE);
        box(plain, F, a - 0.35, b + 0.35, top - 0.45, top, -w - 0.3, w + 0.3, STONE);
      } else box(brick, F, a, b, y0, top - 0.4, -w, w, 0, true);
    });
    const seg = Math.max(2, Math.round(L / 6)); // 床版の石の帯・道・手すり
    for (let i = 0; i < seg; i++) {
      const a = -oe + (L + ov + oe) * i / seg, b = -oe + (L + ov + oe) * (i + 1) / seg;
      box(plain, G, a, b, -0.35, 0, -w - 0.35, w + 0.35, STONE); box(plain, G, a, b, 0, 0.04, -w + 0.3, w - 0.3, 0xcfc7b6);
      for (const s of [-1, 1]) { box(brick, G, a, b, 0, 0.75, s > 0 ? w - 0.25 : -w - 0.1, s > 0 ? w + 0.1 : -w + 0.25, 0, true); box(plain, G, a, b, 1.12, 1.2, s * w - 0.05, s * w + 0.05, 0x5d5a52); box(plain, G, a, a + 0.08, 0.7, 1.2, s * w - 0.05, s * w + 0.05, 0x5d5a52); }
    }
  }
  // ---- レンガの坑口（馬てい形の口・石の縁・笠石） ----
  for (const [x, z, y, yaw] of D.portal || []) {
    const F = (a, b, d) => [x + Math.cos(yaw) * a - Math.sin(yaw) * d, y + b, z - Math.sin(yaw) * a - Math.cos(yaw) * d], n = 14, pt = (i, r) => { const t = Math.PI * i / n; return [-Math.cos(t) * r, 2.3 + Math.sin(t) * r]; }, R = 2.1; // d = 山の中へ
    const wall = (q) => brick.quad(...q.map(([a, b]) => F(a, b, 0)), W1, ...q.map(([a, b]) => UV(a, b)));
    wall([[-4.4, -2], [-R, -2], [-R, 6.2], [-4.4, 6.2]]); wall([[R, -2], [4.4, -2], [4.4, 6.2], [R, 6.2]]);
    for (let i = 0; i < n; i++) {
      const [a, b] = pt(i, R), [e, f] = pt(i + 1, R), [a2, b2] = pt(i, R + 0.55), [e2, f2] = pt(i + 1, R + 0.55); wall([[a, b], [e, f], [e, 6.2], [a, 6.2]]);
      plain.quad(F(a, b, -0.08), F(e, f, -0.08), F(e2, f2, -0.08), F(a2, b2, -0.08), tint(STONE, 0.9 + (i % 2) * 0.12)); plain.quad(F(a, b, 0), F(a, b, 5), F(e, f, 5), F(e, f, 0), tint(0x6d4a3e, 0.55));
      plain.tri(F(0, 1, 4.6), F(a, b, 4.6), F(e, f, 4.6), tint(0x0c0b0a, 1));
    }
    for (const s of [-1, 1]) brick.quad(F(s * 4.8, -7, 0), F(s * 4.8, -7, 6), F(s * 4.8, 6.2, 6), F(s * 4.8, 6.2, 0), W1, UV(0, -7), UV(6, -7), UV(6, 6.2), UV(0, 6.2)); // 山から出ている所の外側
    plain.quad(F(-4.8, 6.2, 0), F(4.8, 6.2, 0), F(4.8, 6.2, 6), F(-4.8, 6.2, 6), tint(0x6f7a4a, 0.8)); plain.quad(F(4.8, -7, 6), F(-4.8, -7, 6), F(-4.8, 6.2, 6), F(4.8, 6.2, 6), tint(0x5d5a44, 0.8)); wall([[-4.8, -7], [4.8, -7], [4.8, -2], [-4.8, -2]]);
    for (const s of [-1, 1]) { plain.quad(F(s * R, -2, 0), F(s * R, -2, 5), F(s * R, 2.3, 5), F(s * R, 2.3, 0), tint(0x6d4a3e, 0.55)); box(brick, F, s * 4.4 - 0.5, s * 4.4 + 0.5, -2, 6.6, -0.4, 0.6, 0, true); }
    plain.quad(F(-R, -2, 4.6), F(R, -2, 4.6), F(R, 2.4, 4.6), F(-R, 2.4, 4.6), tint(0x0c0b0a, 1)); box(plain, F, -5.1, 5.1, 6.2, 6.65, -0.35, 0.8, STONE);
  }
  // ---- 熊ノ平：線路4本と、架線の門形の柱 ----
  const strip = (A, B, w, y0, y1, col) => { const L = Math.hypot(B[0] - A[0], B[2] - A[2]) || 1, nx = -(B[2] - A[2]) / L * w / 2, nz = (B[0] - A[0]) / L * w / 2, q = (p, s, y) => [p[0] + nx * s, p[1] + y, p[2] + nz * s]; for (const s of [-1, 1]) plain.quad(q(A, s, y0), q(B, s, y0), q(B, s, y1), q(A, s, y1), tint(col, 0.8)); plain.quad(q(A, -1, y1), q(A, 1, y1), q(B, 1, y1), q(B, -1, y1), tint(col, 1)); };
  const yard = (D.railyard || []).map((q) => { const P = []; for (let i = 0; i + 3 < q.length; i += 2) { const L = Math.hypot(q[i + 2] - q[i], q[i + 3] - q[i + 1]), n = Math.ceil(L / 9); for (let k = 0; k < n; k++) P.push([q[i] + (q[i + 2] - q[i]) * k / n, 0, q[i + 1] + (q[i + 3] - q[i + 1]) * k / n]); } P.push([q.at(-2), 0, q.at(-1)]); for (const p of P) p[1] = ground(p[0], p[2]) + 0.5; return P; });
  for (const P of yard) for (let i = 0; i + 1 < P.length; i++) {
    const A = P[i], B = P[i + 1], L = Math.hypot(B[0] - A[0], B[2] - A[2]), nx = -(B[2] - A[2]) / L, nz = (B[0] - A[0]) / L; for (const s of [-0.53, 0.53]) strip([A[0] + nx * s, A[1], A[2] + nz * s], [B[0] + nx * s, B[1], B[2] + nz * s], 0.07, 0, 0.17, 0x7a5a45); // 1067mm
    strip([A[0], A[1] + 5.2, A[2]], [B[0], B[1] + 5.2, B[2]], 0.03, 0, 0.03, 0x33302c);
  }
  if (yard.length) for (let i = 1; i < yard[0].length; i += 4) {
    const A = yard[0][i], B = yard.at(-1)[Math.min(i, yard.at(-1).length - 1)], L = Math.hypot(B[0] - A[0], B[2] - A[2]), ux = (B[0] - A[0]) / L, uz = (B[2] - A[2]) / L, y = Math.min(A[1], B[1]) - 1, F = (a, b, d) => [A[0] + ux * a - uz * d, y + b, A[2] + uz * a + ux * d];
    for (const a of [-2.4, L + 2.4]) box(plain, F, a - 0.15, a + 0.15, 0, 7.6, -0.15, 0.15, 0x6d6a63); box(plain, F, -2.4, L + 2.4, 7.1, 7.4, -0.12, 0.12, 0x6d6a63);
  }
  // ---- 湖の橋・桟橋・ダムの天端 [x0, z0, x1, z1, 幅, 色, 高さ] ----
  for (const [x0, z0, x1, z1, w, col, y] of D.deck || []) {
    const L = Math.hypot(x1 - x0, z1 - z0), ux = (x1 - x0) / L, uz = (z1 - z0) / L, F = (a, b, d) => [x0 + ux * a - uz * d, y + b, z0 + uz * a + ux * d], n = Math.max(2, Math.round(L / 14));
    box(plain, F, 0, L, -0.7, 0, -w / 2, w / 2, col); for (const s of [-1, 1]) { box(plain, F, 0, L, 1, 1.1, s * w / 2 - 0.05, s * w / 2 + 0.05, col); for (let a = 0; a <= L; a += 2.5) box(plain, F, a - 0.05, a + 0.05, 0, 1.05, s * w / 2 - 0.05, s * w / 2 + 0.05, col); }
    for (let k = 0; k <= n; k++) box(plain, F, L * k / n - 0.4, L * k / n + 0.4, -14, -0.7, -w * 0.4, w * 0.4, 0x9a958a);
  }
  // ---- 送電線の鉄塔（赤と白）と電線 ----
  const T = (D.pylon || []).map(([x, z, h]) => ({ x, z, h, y: ground(x, z) - 1 }));
  if (T.length === 2) {
    const [A, B] = T, L = Math.hypot(B.x - A.x, B.z - A.z), ux = (B.x - A.x) / L, uz = (B.z - A.z) / L, bar = (p, q, w, col) => { const d = new THREE.Vector3(...q).sub(new THREE.Vector3(...p)), l = d.length(), m = new THREE.Vector3(-uz, 0, ux), a = d.clone().normalize(), s = Math.abs(a.y) > 0.6 ? new THREE.Vector3(ux, 0, uz) : new THREE.Vector3(0, 1, 0); if (Math.abs(a.y) <= 0.6 && Math.abs(a.dot(m)) > 0.9) m.set(ux, 0, uz); const n = (v, o, k) => [v[0] + o.x * k, v[1] + o.y * k, v[2] + o.z * k]; if (l) for (const o of [m, s]) plain.quad(n(p, o, -w), n(p, o, w), n(q, o, w), n(q, o, -w), tint(col, 1)); };
    for (const t of T) {
      const at = (k, sx, sz) => { const r = 5.5 * (1 - k * 0.86); return [t.x + (ux * sx - uz * sz) * r, t.y + t.h * k, t.z + (uz * sx + ux * sz) * r]; }, C4 = [[-1, -1], [1, -1], [1, 1], [-1, 1]], N = 9;
      for (let i = 0; i < N; i++) { const k0 = i / N, k1 = (i + 1) / N, col = i % 2 ? 0xe9e7e0 : 0xd0492f; C4.forEach((p, j) => { const q = C4[(j + 1) % 4]; bar(at(k0, ...p), at(k1, ...p), 0.16, col); bar(at(k0, ...p), at(k1, ...q), 0.08, col); bar(at(k1, ...p), at(k1, ...q), 0.08, col); }); }
      for (const [k, w] of [[0.7, 8], [0.82, 9.5], [0.94, 7]]) for (const s of [-1, 1]) { const y = t.y + t.h * k, q = [t.x - uz * w * s, y, t.z + ux * w * s]; bar([t.x, y + 1.6, t.z], q, 0.12, 0xd0492f); bar([t.x, y - 0.2, t.z], q, 0.12, 0xd0492f); }
    }
    for (const [k, w] of [[0.7, 8], [0.82, 9.5], [0.94, 7]]) for (const s of [-1, 1]) for (let e = -0.5; e < 1.5; e += 0.05) { // 電線：たるみつき。鉄塔の先は同じ向きへ続ける
      const pt = (u) => { const v = u - Math.floor(u), x = A.x + (B.x - A.x) * u - uz * w * s, z = A.z + (B.z - A.z) * u + ux * w * s; return [x, A.y + (B.y - A.y) * u + A.h * k - 1.6 - 4 * v * (1 - v) * 11, z]; }; bar(pt(e), pt(e + 0.05), 0.045, 0x2e3032);
    }
  }
  if (brick.p.length) g.add(brick.mesh(new THREE.MeshLambertMaterial({ map: brickTex(anis), vertexColors: true, ...DS })));
  if (plain.p.length) g.add(plain.mesh(new THREE.MeshLambertMaterial({ vertexColors: true, flatShading: true, ...DS })));
  if (D.look) buildBridgeSide(c, g, D.look, box);
  // ---- カーブ番号の標識：C-1 から。順走の番号だけで、裏表に同じ番号（絵の色と形は [推]） ----
  const NO = D.curveNo || []; if (!NO.length) return;
  const cv = document.createElement('canvas'), COL = 16, ROW = Math.ceil(NO.length / COL); cv.width = COL * 128; cv.height = 1024; const k = cv.getContext('2d'), rh = cv.height / ROW; k.textAlign = 'center'; k.textBaseline = 'middle';
  const sign = new Bag(), plainSign = new Bag(), S0 = c.s[c.startIdx];
  NO.forEach(([s, sd], n) => {
    const u = (n % COL) * 128, v = Math.floor(n / COL) * rh; k.fillStyle = '#1b2a55'; k.fillRect(u, v, 128, rh); k.fillStyle = '#f6f6f1'; k.fillRect(u + 4, v + 4, 120, rh - 8); k.fillStyle = '#14161c'; k.font = `bold ${n > 98 ? 42 : 48}px sans-serif`; k.fillText('C-' + (n + 1), u + 64, v + rh / 2 + 3, 114);
    const i = c.idxAtS(S0 + s), y = c.yawAt(i), rx = Math.cos(y), rz = -Math.sin(y), wall = c.wallH[sd > 0 ? 1 : 0][i] > 0, off = sd * (c.hw[i] + c.shoulder + (wall ? -0.35 : 0.55)), x = c.px[i] + rx * off, z = c.pz[i] + rz * off, h = c.py[i] + c.cross(sd * c.hw[i], i), F = (a, b, d) => [x + rx * a - Math.sin(y) * d, h + b, z + rz * a - Math.cos(y) * d];
    box(plainSign, F, -0.03, 0.03, -0.6, 1.95, -0.03, 0.03, 0xb9bcbd);
    const U0 = (u + 1) / cv.width, U1 = (u + 127) / cv.width, V1 = 1 - (v + 1) / cv.height, V0 = 1 - (v + rh - 1) / cv.height;
    for (const f of [-1, 1]) sign.quad(...[[-0.36, 1.4], [0.36, 1.4], [0.36, 1.86], [-0.36, 1.86]].map(([a, b]) => F(-f * a, b, f * 0.05)), W1, [U0, V0], [U1, V0], [U1, V1], [U0, V1]);
  });
  const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4;
  g.add(plainSign.mesh(new THREE.MeshLambertMaterial({ vertexColors: true })), sign.mesh(retro(new THREE.MeshBasicMaterial({ map: t }), 0.7)));
}

// ---- めがね橋のまわりの道ばた（yas の写真 2024年9月）：茶色の柵、歩道のたまりと車止め、バス停、ひし形の路面標示。寸法は [推] ----
function buildBridgeSide(c, g, L, box) {
  const bag = new Bag(), S0 = c.s[c.startIdx], DK = 0x4a3a30, at = (i, sd, o) => { // 道の端から外へ o m の座標（a = 外へ、b = 上へ、d = 進む向き）
    const y = c.yawAt(i), rx = Math.cos(y) * sd, rz = -Math.sin(y) * sd, w = c.hw[i] + o, h = c.py[i] + c.cross(sd * c.hw[i], i); return (a, b, d) => [c.px[i] + rx * (w + a) - Math.sin(y) * d, h + b, c.pz[i] + rz * (w + a) - Math.cos(y) * d];
  };
  const rail = (i, sd, o, o2, base, ys) => { const A = at(i - 1, sd, o), B = at(i, sd, o2); for (const [y, t] of ys) { bag.quad(A(0, base + y, 0), B(0, base + y, 0), B(0, base + y + t, 0), A(0, base + y + t, 0), tint(DK, 1)); bag.quad(A(0, base + y + t, 0), B(0, base + y + t, 0), B(0.07, base + y + t, 0), A(0.07, base + y + t, 0), tint(DK, 1.25)); } };
  for (let i = 1; i < c.n; i++) if (c.kind[i] === 1 && c.kind[i - 1] === 1 && c.inRange(L.brown, i)) for (const sd of [-1, 1]) { // 橋の柵：柱と横木、間に細い縦格子
    box(bag, at(i, sd, 0.27), -0.05, 0.05, 0.1, 1.12, -0.05, 0.05, DK); rail(i, sd, 0.25, 0.25, 0.1, [[0.12, 0.06], [0.48, 0.05], [0.95, 0.09]]);
    const A = at(i - 1, sd, 0.27), B = at(i, sd, 0.27); for (let k = 1; k < (c.lowDetail ? 4 : 10); k++) { const t = k / (c.lowDetail ? 4 : 10), m = (y) => A(0, y, 0).map((v, q) => v + (B(0, y, 0)[q] - v) * t), a = m(0.25), b = m(1.05), e = (at(i, sd, 0)(0, 0, 0.012)), f = at(i, sd, 0)(0, 0, 0), dx = e[0] - f[0], dz = e[2] - f[2]; bag.quad([a[0] - dx, a[1], a[2] - dz], [a[0] + dx, a[1], a[2] + dz], [b[0] + dx, b[1], b[2] + dz], [b[0] - dx, b[1], b[2] - dz], tint(DK, 0.8)); }
  }
  for (const [s0, s1, sd, W] of L.apron || []) { // 歩道のたまり：道と同じ高さのコンクリート、縁に車止めのポール、奥に横木の柵
    const a = c.idxAtS(S0 + s0), b = c.idxAtS(S0 + s1), wd = (i) => W * Math.min(1, (i - a) / 5 + 0.12, (b - i) / 5 + 0.12);
    for (let i = a + 1; i <= b; i++) {
      const P = at(i - 1, sd, 0.1), Q = at(i, sd, 0.1); bag.quad(P(0, 0.03, 0), Q(0, 0.03, 0), Q(wd(i), 0.05, 0), P(wd(i - 1), 0.05, 0), tint(0xb7b1a3, i % 5 ? 1 : 0.93)); bag.quad(P(wd(i - 1), 0.05, 0), Q(wd(i), 0.05, 0), Q(wd(i), -1.5, 0), P(wd(i - 1), -1.5, 0), tint(0x8f8a7e, 1));
      if (i % 2 === 0) box(bag, at(i, sd, wd(i)), -0.05, 0.05, 0, 0.85, -0.05, 0.05, DK); rail(i, sd, wd(i - 1), wd(i), 0, [[0.3, 0.07], [0.55, 0.07], [0.78, 0.08]]);
      if ((i - a) % 2 === 1 && i > a + 1 && i < b - 1) { const F = at(i, sd, 0.4); box(bag, F, -0.045, 0.045, 0, 0.82, -0.045, 0.045, 0x6a5344); for (const y of [0.56, 0.7]) box(bag, F, -0.052, 0.052, y, y + 0.06, -0.052, 0.052, 0xf0efe8); }
    }
  }
  for (const [s, sd, o] of L.busStop || []) { // バス停：丸い頭の標柱と時刻表（会社名は入れない）
    const F = at(c.idxAtS(S0 + s), sd, o); box(bag, F, -0.2, 0.2, 0.03, 0.18, -0.2, 0.2, 0x9a968c); box(bag, F, -0.03, 0.03, 0.1, 2.0, -0.03, 0.03, 0xd9dadb); box(bag, F, -0.19, 0.19, 0.85, 1.5, -0.02, 0.02, 0xf3f3ee); box(bag, F, -0.15, 0.15, 1.0, 1.4, -0.026, 0.026, 0xb9c2c8);
    for (const [r, d, col] of [[0.27, 0.02, 0x3f6f9a], [0.21, 0.03, 0xf3f3ee]]) for (const e of [-1, 1]) for (let k = 0; k < 14; k++) { const p = (q) => F(Math.cos(q * Math.PI / 7) * r, 2.05 + Math.sin(q * Math.PI / 7) * r, d * e); bag.tri(F(0, 2.05, d * e), p(k), p(k + 1), tint(col, 1)); }
  }
  if (bag.p.length) g.add(bag.mesh(new THREE.MeshLambertMaterial({ vertexColors: true, flatShading: true, ...DS })));
  const mark = new Bag(); // ひし形（この先に横断歩道）：長さ5m・幅1.5m
  for (const [s, sd] of L.diamond || []) {
    const mid = sd * c.hw[c.idxAtS(S0 + s)] * 0.48, P = (u, v) => { const p = c.roadPoint(S0 + s + u, mid + v).pos; return [p.x, p.y + 0.022, p.z]; }, o = [[-2.5, 0], [0, 0.75], [2.5, 0], [0, -0.75]], n = [[-1.65, 0], [0, 0.45], [1.65, 0], [0, -0.45]];
    for (let k = 0; k < 4; k++) mark.quad(P(...o[k]), P(...o[(k + 1) % 4]), P(...n[(k + 1) % 4]), P(...n[k]), [1, 1, 1]);
  }
  if (mark.p.length) { const m = mark.mesh(retro(new THREE.MeshBasicMaterial({ color: 0xe6e6e0, ...DS }))); m.castShadow = false; g.add(m); }
}
