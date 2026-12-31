// 街なかのコースの作り込み（善光寺周回、v0.52）。data.town があるコースだけで使う。data は tools/course/zenkoji/town.py が作る
//   setupTown = 当たりと高さに使う形（分かれ道・歩道・塀・案内のパイロンと看板）、buildTown = 見た目
//   航空写真で読んだ物以外（家の窓や格子、塀の種類、石の大きさなど）は [推]
import * as THREE from 'three';
import { buildZenkoji, ZK_WALLS } from './zenkoji.js';
const clamp = (v, a, b) => (v < a ? a : v > b ? b : v), smooth = (t) => { t = clamp(t, 0, 1); return t * t * (3 - 2 * t); };
const h32 = (i) => { i = (i ^ 61) ^ (i >>> 16); i = i + (i << 3); i = i ^ (i >>> 4); i = Math.imul(i, 0x27d4eb2d); i = i ^ (i >>> 15); return (i >>> 0) / 4294967296; };
const CURB = 0.09, GUT = 0.3; // 縁石の高さと側溝の幅 m [推]
const CELL = 8, key = (a, b) => a * 100003 + b;

export function setupTown(c) {
  const D = c.data.town, S0 = c.s[c.data.startIdx], N = c.lapN || c.n, T = c.town = { D, S0, N, side: [], grid: new Map(), mouths: [] };
  const range = (a, b) => { const L = []; for (let i = 0; i < N; i++) { const m = (c.s[i] - S0 + c.lapLen) % c.lapLen; if (m >= a && m < b) L.push(i); } return L; };
  T.range = range; T.mOf = (i) => (c.s[i % N] - S0 + c.lapLen) % c.lapLen;
  T.walk = [new Uint8Array(N), new Uint8Array(N)]; for (const [a, b, sd] of D.walk) for (const i of range(a, b)) T.walk[sd][i] = 1;
  T.open = [new Uint8Array(N), new Uint8Array(N)]; // 分かれ道の口
  T.stone = new Uint8Array(N); for (const [a, b] of D.stone) for (const i of range(a, b)) T.stone[i] = 1;
  // 分かれ道：コースの近くにある端を道の縁まで延ばす
  for (const r of c.data.side || []) {
    const P = []; for (let i = 1; i + 1 < r.length; i += 2) P.push([r[i], r[i + 1]]);
    let dMin = 1e9; for (const [x, z] of P) { const q = c.nearestRoad(x, z, null); if (q) dMin = Math.min(dMin, q.d - q.hw); }
    if (dMin > 45) continue; // コースから見えにくい道は、これまでの描き方のまま
    for (const end of [0, 1]) {
      if (end) P.reverse();
      const [x, z] = P[0], q = c.nearestRoad(x, z, null); if (q && q.d < q.hw + 4 && P.length > 1) {
        let k = 1; while (k < P.length - 1 && Math.hypot(P[k][0] - x, P[k][1] - z) < 5) k++;
        const dx = P[k][0] - x, dz = P[k][1] - z, L = Math.hypot(dx, dz) || 1, i = q.i % N, sg = Math.sign(dx * Math.cos(c.yawAt(i)) - dz * Math.sin(c.yawAt(i))) || 1;
        if (L > 1.5) {
          const ya = c.yawAt(i), nx = Math.cos(ya) * sg, nz = -Math.sin(ya) * sg, sin = Math.max(0.45, (dx * nx + dz * nz) / L), wd = Math.max(3.4, r[0]) / 2 / sin;
          T.mouths.push({ i, side: sg > 0 ? 1 : 0, sg, half: wd + 0.5, w: Math.max(3.4, r[0]), s: q.s % c.lapLen, dir: [dx / L, dz / L], long: P.length > 5 });
          P.unshift([x - dx / L * Math.max(0, q.d - q.hw + 1), z - dz / L * Math.max(0, q.d - q.hw + 1)]);
        }
      }
      if (end) P.reverse();
    }
    T.side.push({ w: Math.max(3.4, r[0]), P });
  }
  // 同じ側で近い口はまとめる
  T.mouths.sort((a, b) => a.s - b.s);
  for (let k = T.mouths.length - 1; k > 0; k--) { const a = T.mouths[k - 1], b = T.mouths[k]; for (let j = k - 1; j >= Math.max(0, k - 3); j--) { const e = T.mouths[j]; if (e.side === b.side && b.s - e.s < 5) { if (b.w > e.w) Object.assign(e, b, { half: Math.max(e.half, b.half) }); T.mouths.splice(k, 1); break; } } }
  for (const m of T.mouths) for (let i = 0; i < N; i++) { const u = Math.abs(((c.s[i] - m.s) % c.lapLen + c.lapLen * 1.5) % c.lapLen - c.lapLen / 2); if (u < m.half + 0.6) T.open[m.side][i] = 1; }
  for (const S of T.side) for (let k = 0; k < S.P.length - 1; k++) {
    const [a, b] = [S.P[k], S.P[k + 1]], e = [...a, ...b, S.w / 2];
    for (let x = Math.floor((Math.min(a[0], b[0]) - 4) / CELL); x <= Math.floor((Math.max(a[0], b[0]) + 4) / CELL); x++) for (let z = Math.floor((Math.min(a[1], b[1]) - 4) / CELL); z <= Math.floor((Math.max(a[1], b[1]) + 4) / CELL); z++) { const q = key(x, z); if (!T.grid.has(q)) T.grid.set(q, []); T.grid.get(q).push(e); }
  }
  T.lots = D.lots.map((l) => { const P = []; for (let i = 2; i + 1 < l.length; i += 2) P.push([l[i], l[i + 1]]); return { kind: l[0], k: l[1], P }; });
  for (const l of T.lots) for (let i = 0; i < N; i++) for (const sd of [0, 1]) { const ya = c.yawAt(i), o = (sd ? 1 : -1) * (c.hw[i] + 5); if (inPoly(l.P, c.px[i] + Math.cos(ya) * o, c.pz[i] - Math.sin(ya) * o)) (l.side ??= []).push([i, sd]); }
  // 塀：当たるのは道の端から shoulder + 0.05 の所（course.barrier の fence）
  T.fence = [new Array(N).fill(null), new Array(N).fill(null)];
  c.foff = [new Float32Array(c.n).fill(c.shoulder), new Float32Array(c.n).fill(c.shoulder)]; const fix = [new Uint8Array(N), new Uint8Array(N)]; // foff = 塀までの距離（道の端から m）、fix = 場所を決めた塀
  for (const [a, b, sd, k, o] of D.fence) for (const i of range(a, b)) { T.fence[sd][i] = k; fix[sd][i] = 1; if (o) c.foff[sd][i] = o; }
  for (const sd of [0, 1]) { const q = c.foff[sd].slice(); for (let i = 0; i < N; i++) { let v = 0; for (let j = -4; j <= 4; j++) v += q[(i + j + N) % N]; c.foff[sd][i] = v / 9; } for (let i = N; i < c.n; i++) c.foff[sd][i] = c.foff[sd][i - N]; } // 急に変わると車がひっかかるので、なめらかに
  const bl = new Set(); for (const b of c.data.bld) for (let i = 2; i + 1 < b.length; i += 2) { const j = i + 3 < b.length ? i + 2 : 2, L = Math.hypot(b[j] - b[i], b[j + 1] - b[i + 1]), n = Math.ceil(L); for (let u = 0; u <= n; u++) bl.add(key(Math.floor(b[i] + (b[j] - b[i]) * u / n), Math.floor(b[i + 1] + (b[j + 1] - b[i + 1]) * u / n))); }
  T.nearWall = (x, z, r) => { for (let a = -r; a <= r; a++) for (let b = -r; b <= r; b++) if (bl.has(key(Math.floor(x) + a, Math.floor(z) + b))) return true; return false; };
  const at = (i, o) => { const y = c.yawAt(i); return [c.px[i] + Math.cos(y) * o, c.pz[i] - Math.sin(y) * o]; }; T.at = at;
  for (const [a, b, only] of D.auto) for (const i of range(a, b)) for (const sd of only === undefined ? [0, 1] : [only]) { if (fix[sd][i]) continue; const h = h32(Math.floor(T.mOf(i) / 14) * 7 + sd * 3 + 11); if (h < 0.62) T.fence[sd][i] = h < 0.22 ? 'block' : h < 0.42 ? 'hedge' : 'wood'; }
  for (const sd of [0, 1]) for (let i = 0; i < N; i++) {
    const [x, z] = at(i, (sd ? 1 : -1) * (c.hw[i] + c.foff[sd][i] + 0.4)), lot = T.lots.some((l) => (l.side || []).some(([j, s]) => s === sd && Math.abs(j - i) < 3));
    if (T.open[sd][i] || T.nearWall(x, z, fix[sd][i] ? 0 : 1) || (lot && T.fence[sd][i] && !fix[sd][i])) T.fence[sd][i] = null;
  }
  for (const sd of [0, 1]) for (let i = 0; i < c.n; i++) { c.fence[sd][i] = T.fence[sd][i % N] ? 1 : 0; c.wallH[sd][i] = 0; c.rail[sd][i] = 0; }
}
export function inPoly(P, x, z) { let r = false; for (let i = 0, j = P.length - 1; i < P.length; j = i++) if ((P[i][1] > z) !== (P[j][1] > z) && x < (P[j][0] - P[i][0]) * (z - P[i][1]) / (P[j][1] - P[i][1]) + P[i][0]) r = !r; return r; }
const onSide = (T, x, z) => {
  for (const [ax, az, bx, bz, w] of T.grid.get(key(Math.floor(x / CELL), Math.floor(z / CELL))) || []) { const dx = bx - ax, dz = bz - az, t = clamp(((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz || 1), 0, 1); if (Math.hypot(ax + dx * t - x, az + dz * t - z) < w) return true; }
  return false;
};
// 道の外の高さ：分かれ道・駐車場は道の縁から 9m かけて地面へなじませる。歩道は縁石で一段上がる
const blendY = (c, r, tr, edgeY) => Math.max(tr + 0.05, edgeY + (tr + 0.05 - edgeY) * smooth((r.d - r.hw) / 9));
export function townGround(c, x, z, r, ct, tr, q) { // r = 道（道幅の外）。q に高さと路面を入れる
  const T = c.town, i = r.i % T.N, sd = r.lat > 0 ? 1 : 0, e = r.d - r.hw, edgeY = r.y + c.cross(Math.sign(r.lat) * r.hw, r.i, ct);
  if (T.open[sd][i] && e < c.shoulder + 0.3 || (e < 60 && onSide(T, x, z))) { q.h = blendY(c, r, tr, edgeY); q.surfKey = 'asphalt'; return; }
  for (const l of T.lots) if (e < 80 && inPoly(l.P, x, z)) { q.h = blendY(c, r, tr, edgeY); q.surfKey = 'asphalt'; return; }
  const up = T.walk[sd][i] ? CURB * clamp((e - GUT) / 0.12, 0, 1) : 0, w = c.shoulder;
  if (e <= w) { q.h = edgeY + up; q.surfKey = T.stone[i] ? 'stone' : 'asphalt'; return; }
  const k = (e - w) / 2.4; q.h = k < 1 ? edgeY + up + (tr - edgeY - up) * smooth(k) : tr; q.surfKey = 'gravel';
}

// ---------- 案内のパイロンと矢印看板 ----------
// 戻り値 [x, z, 持ち主(なし), 種類 0 パイロン／1 左矢印／2 右矢印／3 まっすぐ, 向き yaw]。看板は、その向きへ走って来る人から読める
export function townGuides(c) {
  const T = c.town, N = T.N, L = [], rev = c.reverse, dir = rev ? -1 : 1, at = T.at, cone = (x, z) => { if (!L.some((q) => q[3] === 0 && Math.hypot(q[0] - x, q[1] - z) < 0.75)) L.push([x, z, undefined, 0, 0]); };
  const head = (i) => c.yawAt(((i % N) + N) % N) + (rev ? Math.PI : 0), diff = (a, b) => { let d = a - b; while (d > Math.PI) d -= 2 * Math.PI; while (d < -Math.PI) d += 2 * Math.PI; return d; };
  // 曲がり角：前後 16m で向きが 45° 以上変わる所の山
  const turn = (i) => diff(head(i + dir * 8), head(i - dir * 8)), corners = [];
  for (let i = 0; i < N; i++) { const a = Math.abs(turn(i)); if (a < 0.78) continue; let top = true; for (let j = -14; j <= 14; j++) { const b = Math.abs(turn(i + j)); if (b > a || (b === a && j < 0)) top = false; } if (top) corners.push(i); }
  T.corners = corners;
  const byCorner = (i) => corners.find((k) => Math.min(Math.abs(k - i), N - Math.abs(k - i)) < 11);
  for (const m of T.mouths) { // 分かれ道の口を横切ってパイロンを並べる
    const n = Math.max(2, Math.ceil(m.half * 2 / 1.15));
    for (let k = 0; k <= n; k++) { const j = (c.idxAtS(((m.s + (k / n - 0.5) * 2 * m.half) % c.lapLen + c.lapLen) % c.lapLen)) % N, [x, z] = at(j, m.sg * (c.hw[j] + 0.85)); if (!T.nearWall(x, z, 0)) cone(x, z); }
    if (byCorner(m.i) === undefined && m.w > 4 && m.long) { const j = ((m.i + dir * 1) % N + N) % N, [x, z] = at(j, m.sg * (c.hw[j] + 2.0)); L.push([x, z, undefined, 3, head(m.i) - m.sg * dir * 0.6]); }
  }
  for (const k of corners) { // 角の外側に、入って来る人へ向けて矢印看板を並べる
    const t = turn(k), out = (t > 0 ? 1 : -1) * dir, kind = t > 0 ? 1 : 2, yIn = head(k - dir * 11); // yaw は左回りが正
    for (const q of [-3, 0, 3, 6]) { const j = ((k + dir * q) % N + N) % N; let o = c.hw[j] + 2.0, p = at(j, out * o); if (T.nearWall(p[0], p[1], 0)) p = at(j, out * (c.hw[j] + 1.0)); if (T.nearWall(p[0], p[1], 0)) continue; L.push([p[0], p[1], undefined, kind, yIn + diff(head(j), yIn) * 0.35]); }
    for (let q = -7; q <= 9; q++) { const j = ((k + dir * q) % N + N) % N, [x, z] = at(j, out * (c.hw[j] + 0.75)); if (!T.nearWall(x, z, 0)) cone(x, z); }
    const j = ((k - dir * 20) % N + N) % N, sd = -dir, p = at(j, sd * (c.hw[j] + 0.75)); if (!T.nearWall(p[0], p[1], 0)) L.push([p[0], p[1], undefined, kind, head(j)]); // 約40m 手前の左にも1枚
  }
  return L;
}
export function arrowTexture(kind) {
  const cv = document.createElement('canvas'); cv.width = 384; cv.height = 256; const k = cv.getContext('2d');
  k.fillStyle = '#f7c21a'; k.fillRect(0, 0, 384, 256); k.lineWidth = 12; k.strokeStyle = '#17181a'; k.strokeRect(10, 10, 364, 236);
  k.save(); k.translate(192, 128); k.rotate(kind === 1 ? Math.PI : kind === 3 ? -Math.PI / 2 : 0); k.scale(kind === 3 ? 0.78 : 1, kind === 3 ? 1.1 : 1);
  k.fillStyle = '#17181a'; k.beginPath(); for (const [x, y] of [[-140, -34], [22, -34], [22, -88], [140, 0], [22, 88], [22, 34], [-140, 34]]) k.lineTo(x, y); k.fill(); k.restore();
  const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t;
}

// ---------- 見た目 ----------
// 石敷き：100×50cm の石を互いちがいに（写真から [推]）。3m でくり返す
export function stoneTexture(anis) {
  const cv = document.createElement('canvas'); cv.width = cv.height = 512; const k = cv.getContext('2d'), u = 512 / 6; // 1つ = 50cm
  k.fillStyle = '#6f6a62'; k.fillRect(0, 0, 512, 512);
  for (let r = 0; r < 6; r++) for (let q = -1; q < 3; q++) { const h = h32(r * 31 + ((q + 3) % 3) * 7 + 3), v = Math.round(178 + h * 52), x = (q * 2 + (r % 2)) * u; k.fillStyle = `rgb(${v},${Math.round(v * (0.985 + h32(r * 13 + q) * 0.012))},${Math.round(v * 0.955)})`; k.fillRect(x + 1.5, r * u + 1.5, 2 * u - 3, u - 3); }
  let s = 5; const rnd = () => (s = (s * 16807) % 2147483647) / 2147483647; for (let i = 0; i < 9000; i++) { k.fillStyle = rnd() < 0.5 ? 'rgba(40,38,34,.16)' : 'rgba(255,255,250,.16)'; k.fillRect(rnd() * 512, rnd() * 512, 1.6, 1.6); }
  const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = anis; return t;
}
class Soup { // 色つきの三角形をためる
  constructor() { this.p = []; this.c = []; this.k = new THREE.Color(); }
  quad(a, b, d, e, hex, f = 1) { this.k.setHex(hex).multiplyScalar(f); const { r, g, b: bl } = this.k; for (const q of [a, b, d, a, d, e]) { this.p.push(q[0], q[1], q[2]); this.c.push(r, g, bl); } }
  mesh(o = {}) { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(this.p, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(this.c, 3)); g.computeVertexNormals(); const m = new THREE.Mesh(g, new THREE.MeshLambertMaterial({ vertexColors: true, flatShading: true, side: THREE.DoubleSide, ...o })); m.receiveShadow = true; return m; }
}
export function buildTown(c) {
  const T = c.town, D = T.D, N = T.N, g = new THREE.Group(), at = T.at, S0 = T.S0, near = {}, q = { h: 0 };
  const yAt = (x, z) => { near._ri = undefined; const r = c.nearestRoad(x, z, null), tr = c.terrainRaw(x, z); if (!r || r.d <= r.hw) return r ? r.y + c.cross(r.lat, r.i) : tr; townGround(c, x, z, r, clamp((r.s - c.s[r.i]) / Math.max(1e-3, c.s[r.i + 1] - c.s[r.i]), 0, 1), tr, q); return q.h; };
  const edge = (i, sg) => c.py[i] + c.cross(sg * c.hw[i], i);
  // 1) 側溝・縁石・歩道・その外のすりつけ
  const st = new Soup(), W = c.shoulder;
  for (const sd of [0, 1]) { const sg = sd ? 1 : -1;
    for (let i = 0; i < N; i++) { const j = (i + 1) % N, op = T.open[sd][i] && T.open[sd][j], w = T.walk[sd][i] && T.walk[sd][j] && !T.open[sd][i] && !T.open[sd][j], stn = T.stone[i];
      const P = (n, o, up) => { const [x, z] = at(n, sg * (c.hw[n] + o)); return [x, edge(n, sg) + up, z]; }, strip = (o0, u0, o1, u1, hex, f) => { const a = P(i, o0, u0), b = P(i, o1, u1), d = P(j, o1, u1), e = P(j, o0, u0); sd ? st.quad(a, b, d, e, hex, f) : st.quad(b, a, e, d, hex, f); };
      const v = 0.94 + h32(i * 5 + sd) * 0.1;
      if (op) { strip(0, 0, W + 0.1, 0, 0x55575a, v); }
      else if (w) { strip(0, 0, GUT, 0, 0x9d9a92, v); strip(GUT, 0, GUT + 0.03, CURB, 0xc6c3ba); strip(GUT + 0.03, CURB, GUT + 0.18, CURB, 0xc9c6bd, v); strip(GUT + 0.18, CURB, W, CURB, h32(i * 3) < 0.5 ? 0x8f8a82 : 0x98928a, v); }
      else if (stn) { const e = i % 3 ? 0xc9c4b8 : 0xbfbaae; strip(0, 0, 0.32, 0, 0xd3cec2, v); strip(0.32, 0, 0.36, 0, 0x8d887e); strip(0.36, 0, W, 0, e, v); } // 石畳の端の明るい帯と、段差のない石の歩道
      else { strip(0, 0, 0.1, 0, stn ? 0xaaa498 : 0x4c4e51, v); strip(0.1, 0.004, 0.5, 0.004, i % 5 === 0 ? 0x5c5f61 : 0xa5a299, v); strip(0.5, 0, W, 0, stn ? 0xada698 : 0x66686a, v); } // 側溝のふた（5枚に1枚は鉄の格子）
      if (!op) { const up = w ? CURB : 0, Q = (n, k) => { const [x, z] = at(n, sg * (c.hw[n] + W + 2.4 * k)); return [x, (edge(n, sg) + up) * (1 - smooth(k)) + (c.terrainRaw(x, z) + 0.01) * smooth(k), z]; }; for (const [k0, k1] of [[0, 0.5], [0.5, 1]]) st.quad(Q(i, k0), Q(i, k1), Q(j, k1), Q(j, k0), stn ? 0xb5b0a4 : D.g ? groundColor(c, ...at(i, sg * (c.hw[i] + W + 1))) : 0x8e8b84); }
    } }
  g.add(st.mesh());
  // 2) 分かれ道と駐車場の舗装。アスファルトの模様は本線と同じ
  const pos = [], uv = [], paint = [], tri = (a, b, d, e, out = pos) => { for (const k of [a, b, d, a, d, e]) { out.push(...k); if (out === pos) uv.push(k[0] / 3, k[2] / 3); } };
  const pt = (x, z, up = 0) => [x, yAt(x, z) + up, z];
  const strip = (ax, az, bx, bz, w, up, out) => { // 線に沿った帯
    const L = Math.hypot(bx - ax, bz - az); if (L < 0.05) return; const dx = (bx - ax) / L, dz = (bz - az) / L, n = Math.ceil(L / 2), m = Math.max(1, Math.ceil(w / 1.4)), R = (k, j) => { const s = L * k / n, o = -w / 2 + w * j / m; return pt(ax + dx * s - dz * o, az + dz * s + dx * o, up); };
    for (let k = 0; k < n; k++) for (let j = 0; j < m; j++) tri(R(k, j), R(k, j + 1), R(k + 1, j + 1), R(k + 1, j), out);
  };
  for (const S of T.side) for (let k = 0; k < S.P.length - 1; k++) {
    const [a, b] = [S.P[k], S.P[k + 1]], L = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, e = 0.25; strip(a[0] - (b[0] - a[0]) / L * e, a[1] - (b[1] - a[1]) / L * e, b[0] + (b[0] - a[0]) / L * e, b[1] + (b[1] - a[1]) / L * e, S.w, 0.012 + (T.side.indexOf(S) % 5) * 0.002);
    if (S.w >= 4) { const mx = (a[0] + b[0]) / 2, mz = (a[1] + b[1]) / 2, r = c.nearestRoad(mx, mz, null); if (r && r.d > r.hw + 2.5) for (const s of [-1, 1]) { const o = s * (S.w / 2 - 0.3), nx = -(b[1] - a[1]) / L * o, nz = (b[0] - a[0]) / L * o; strip(a[0] + nx, a[1] + nz, b[0] + nx, b[1] + nz, 0.13, 0.035, paint); } }
  }
  for (const m of T.mouths) { if (T.stone[m.i]) continue; // 止まれの線と、広い道の横断歩道
    const [mx, mz] = at(m.i, m.sg * c.hw[m.i]), [dx, dz] = m.dir, nx = -dz, nz = dx, P = (a, o) => [mx + dx * a + nx * o, mz + dz * a + nz * o], bar = (a, o0, o1, w) => strip(...P(a, o0), ...P(a, o1), w, 0.035, paint);
    if (m.w > 6) { for (let o = -m.w / 2 + 0.5; o < m.w / 2 - 0.2; o += 0.9) strip(...P(2.2, o), ...P(5.2, o), 0.45, 0.035, paint); bar(7, 0.2, m.w / 2 - 0.3, 0.45); } else if (m.w > 4) bar(2.2, 0.1, m.w / 2 - 0.25, 0.4);
  }
  const cars = [], buses = [];
  T.lots.forEach((l, li) => {
    const X = l.P.map((p) => p[0]), Z = l.P.map((p) => p[1]), x0 = Math.min(...X), x1 = Math.max(...X), z0 = Math.min(...Z), z1 = Math.max(...Z), s = 2.5;
    const free = (x, z) => inPoly(l.P, x, z) && !T.nearWall(x, z, 1);
    for (let x = x0 - s; x < x1; x += s) for (let z = z0 - s; z < z1; z += s) if (inPoly(l.P, x + s / 2, z + s / 2)) { const r = c.nearestRoad(x + s / 2, z + s / 2, null); if (!r || r.d > r.hw + W + 1.2) tri(pt(x, z, 0.01), pt(x + s, z, 0.01), pt(x + s, z + s, 0.01), pt(x, z + s, 0.01)); }
    const bus = l.kind === 'bus', bw = bus ? 3.6 : 2.5, bl = bus ? 11.5 : 5, aisle = bus ? 9 : 6;
    for (let z = z0 + 3, r = 0; z + bl < z1 - 1; z += bl + (r++ % 2 ? 0 : aisle)) for (let x = x0 + 1.5, k = 0; x + bw < x1 - 1; x += bw, k++) {
      const cx = x + bw / 2, cz = z + bl / 2, rd = c.nearestRoad(cx, cz, null); if (!free(cx, cz - bl / 2) || !free(cx, cz + bl / 2) || (rd && rd.d < rd.hw + 6)) continue;
      strip(x, z, x, z + bl, 0.11, 0.03, paint); const h = h32(li * 991 + r * 131 + k * 17); if (h < l.k) (bus ? buses : cars).push([cx, cz, (h32(k * 7 + r) - 0.5) * 0.06 + (h * 97 % 1 < 0.5 ? Math.PI : 0), Math.floor(h * 7919) % 8]);
    }
  });
  const flat = (p, mat, u) => { const G = new THREE.BufferGeometry(); G.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); if (u) G.setAttribute('uv', new THREE.Float32BufferAttribute(u, 2)); const n = new Float32Array(p.length); for (let i = 1; i < n.length; i += 3) n[i] = 1; G.setAttribute('normal', new THREE.BufferAttribute(n, 3)); const m = new THREE.Mesh(G, mat); m.receiveShadow = true; g.add(m); return m; };
  flat(pos, new THREE.MeshLambertMaterial({ color: 0x66696c, map: c.roadMat ? c.roadMat.map : null, side: THREE.BackSide, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -2 }), uv).material.side = THREE.DoubleSide;
  // 斜線の帯
  for (const [a, b, sd] of D.hatch || []) for (let m = a; m < b; m += 1.6) { const sg = sd ? 1 : -1, R = (s, o) => { const i = c.idxAtS((S0 + s) % c.lapLen), p = c.roadPoint((S0 + s) % c.lapLen, sg * (c.hw[i] - o)).pos; return [p.x, p.y + 0.03, p.z]; }; tri(R(m, 0.35), R(m + 1.1, 1.7), R(m + 1.55, 1.7), R(m + 0.45, 0.35), paint); }
  flat(paint, new THREE.MeshLambertMaterial({ color: 0xe6e6e0, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -4 }));
  // 3) 止まっている車とバス
  const im = (geo, list, col, y = 0) => { const m = new THREE.InstancedMesh(geo, new THREE.MeshLambertMaterial({ flatShading: true }), Math.max(1, list.length)), M = new THREE.Matrix4(), Q = new THREE.Quaternion(), Y = new THREE.Vector3(0, 1, 0), O = new THREE.Vector3(1, 1, 1), C = new THREE.Color(); list.forEach((e, i) => { m.setMatrixAt(i, M.compose(new THREE.Vector3(e[0], yAt(e[0], e[1]) + y, e[1]), Q.setFromAxisAngle(Y, e[2]), O)); m.setColorAt(i, C.setHex(col(e))); }); m.count = list.length; m.castShadow = m.receiveShadow = true; g.add(m); };
  const box = (w, h, l, y, z = 0) => new THREE.BoxGeometry(w, h, l).translate(0, y, z), CC = [0xe9e9e6, 0xf2f2ef, 0xb9bcc0, 0x2b2d31, 0x55595f, 0x34517a, 0x8c2f2b, 0xd8d3c4];
  im(box(1.7, 0.62, 4.1, 0.62), cars, (e) => CC[e[3]]); im(new THREE.CylinderGeometry(0.98, 1.2, 0.62, 4, 1).rotateY(Math.PI / 4).scale(0.94, 1, 1.5).translate(0, 1.22, 0.15), cars, () => 0x2a3138); im(box(1.42, 0.06, 1.9, 1.52, 0.15), cars, (e) => CC[e[3]]); im(box(1.72, 0.5, 2.7, 0.3).scale(1, 1, 1), cars, () => 0x18191b);
  im(box(2.45, 2.7, 11, 1.75), buses, (e) => [0xf0efea, 0xe2b52c, 0xf0efea, 0x7f9fb8][e[3] % 4]); im(box(2.5, 0.85, 10.2, 2.35), buses, () => 0x28303a); im(box(2.3, 0.5, 9, 0.35), buses, () => 0x18191b);
  // 4) 塀
  const f = new Soup();
  T.yAt = yAt; if (c.data.zk) buildZenkoji(c, g, c.anisotropy || 8);
  const KIND = { stone: [0.95, 0.5, 0x8d8a80, 0x9a978c], wall: [1.9, 0.35, 0xe6e0d2, 0x43474b], hedge: [1.35, 0.7, 0x3f5c33, 0x4a6a3a], block: [1.35, 0.14, 0xa7a49b, 0xb5b2a8], wood: [1.7, 0.1, 0x5a4635, 0x43352a] };
  for (const sd of [0, 1]) for (let i = 0; i < N; i++) {
    const sg = sd ? 1 : -1, k = T.fence[sd][i], j = (i + 1) % N; if (!k || T.fence[sd][j] !== k || (c.data.zk && ZK_WALLS.has(k))) continue; const [h, t, side, cap] = KIND[k], o = W + 0.12;
    const P = (n, a, y) => { const [x, z] = at(n, sg * (c.hw[n] + o + a)); return [x, edge(n, sg) + y, z]; }, v = 0.86 + h32(i * 7 + sd) * 0.22, hh = k === 'hedge' ? h * (0.94 + h32(i) * 0.12) : h;
    if (k === 'wall') { f.quad(P(i, 0, -0.6), P(j, 0, -0.6), P(j, 0, 0.45), P(i, 0, 0.45), 0x8d8a80, v); f.quad(P(i, 0, 0.45), P(j, 0, 0.45), P(j, 0, h), P(i, 0, h), side); f.quad(P(i, t, 0), P(j, t, 0), P(j, t, h), P(i, t, h), side); f.quad(P(i, -0.18, h - 0.02), P(j, -0.18, h - 0.02), P(j, t / 2, h + 0.28), P(i, t / 2, h + 0.28), cap); f.quad(P(i, t + 0.18, h - 0.02), P(j, t + 0.18, h - 0.02), P(j, t / 2, h + 0.28), P(i, t / 2, h + 0.28), cap); continue; }
    if (k === 'stone') for (let r = 0; r < 3; r++) f.quad(P(i, r * 0.05, h * r / 3 - (r ? 0 : 0.6)), P(j, r * 0.05, h * r / 3 - (r ? 0 : 0.6)), P(j, r * 0.05 + 0.04, h * (r + 1) / 3 - 0.02), P(i, r * 0.05 + 0.04, h * (r + 1) / 3 - 0.02), side, 0.72 + h32(i * 7 + r * 5 + sd) * 0.45);
    else f.quad(P(i, 0, -0.6), P(j, 0, -0.6), P(j, 0, hh), P(i, 0, hh), side, v);
    f.quad(P(i, 0.05, hh), P(j, 0.05, hh), P(j, t, hh), P(i, t, hh), cap, v); f.quad(P(i, t, -0.6), P(j, t, -0.6), P(j, t, hh), P(i, t, hh), side, v * 0.9);
    for (const n of [i, j]) f.quad(P(n, 0, -0.6), P(n, t, -0.6), P(n, t, hh), P(n, 0, hh), side, v * 0.95);
  }
  // 5) 石灯籠の並び
  const L = []; for (const [a, b, sd] of D.lamp) for (let m = a; m < b; m += 9) { const i = c.idxAtS((S0 + m) % c.lapLen) % N, sg = sd ? 1 : -1; if (T.open[sd][i]) continue; const [x, z] = at(i, sg * (c.hw[i] + W + 1.4)); if (!T.nearWall(x, z, 1)) L.push([x, z, 0, 0]); }
  im(new THREE.CylinderGeometry(0.16, 0.2, 1.3, 7).translate(0, 0.85, 0), L, () => 0x9b988f); im(box(0.8, 0.28, 0.8, 0.12), L, () => 0x8d8a82); im(box(0.46, 0.42, 0.46, 1.75), L, () => 0xd8cfa6); im(new THREE.ConeGeometry(0.6, 0.42, 6).translate(0, 2.18, 0), L, () => 0x8d8a82); im(box(0.62, 0.12, 0.62, 1.5), L, () => 0x8d8a82);
  const fm = f.mesh(); fm.castShadow = true; g.add(fm);
  c.townCount = { mouths: T.mouths.length, cars: cars.length, buses: buses.length, lamps: L.length }; return g;
}
export function groundColor(c, x, z) { // 航空写真から読んだ地面の色（範囲の外は null）
  const [gx, gz, nx, L] = c.data.town.g, T = c.T, ix = Math.floor((x - T.x0) / T.cell) - gx, iz = Math.floor((z - T.z0) / T.cell) - gz; return ix < 0 || ix >= nx || iz < 0 || iz * nx + ix >= L.length ? null : L[iz * nx + ix];
}

// 建物の壁：窓・戸・格子・ひさし・のれん・看板。quad(a,b,c,d,[r,g,b]) に足す。道から 45m 以内の壁だけ
const NOREN = [0x2f4a78, 0x7a2f35, 0x3f5b46, 0x6b4a86, 0xb8763a], col3 = new THREE.Color();
export function facade(c, quad, pts, top, k, flat) {
  const T = c.town, n = pts.length, C = (hex) => col3.setHex(hex).toArray(); let area = 0; for (let i = 0; i < n; i++) { const [a, b] = pts[i], [d, e] = pts[(i + 1) % n]; area += a * e - d * b; }
  for (let i = 0; i < n; i++) {
    const [ax, az] = pts[i], [bx, bz] = pts[(i + 1) % n], L = Math.hypot(bx - ax, bz - az); if (L < 2.2) continue;
    const ux = (bx - ax) / L, uz = (bz - az) / L, sg = area > 0 ? 1 : -1, nx = uz * sg, nz = -ux * sg, mx = (ax + bx) / 2, mz = (az + bz) / 2, r = c.nearestRoad(mx, mz, null); if (!r || r.d > r.hw + 45) continue;
    const yr = c.yawAt(r.i), s = r.lat > 0 ? -1 : 1, face = (nx * Math.cos(yr) - nz * Math.sin(yr)) * s, y0 = Math.max(c.terrainRaw(mx, mz), r.d < r.hw + 5 ? r.y - 0.25 : -1e9), H = top - y0; if (H < 2.2) continue;
    const m = T.mOf(r.i), old = T.D.old.some(([p, q]) => m >= p && m < q), front = face > 0.7 && r.d < r.hw + 9, hh = (j) => h32(k * 53 + i * 17 + j * 7);
    const Q = (u0, u1, v0, v1, o, cl) => { const P = (u, v) => [ax + ux * u + nx * o, y0 + v, az + uz * u + nz * o]; quad(P(u0, v0), P(u1, v0), P(u1, v1), P(u0, v1), cl); };
    const win = (u, v, w, h) => { Q(u - 0.07, u + w + 0.07, v - 0.07, v + h + 0.07, 0.03, C(old ? 0x4b3a2d : hh(1) < 0.5 ? 0xe9e8e2 : 0x6d7073)); Q(u, u + w, v, v + h, 0.05, C([0x55687a, 0x46586a, 0x6b7f8c, 0x8d9698][Math.floor(hh(u * 3 | 0) * 4)])); Q(u + w / 2 - 0.03, u + w / 2 + 0.03, v, v + h, 0.06, C(old ? 0x4b3a2d : 0xd8d8d2)); };
    let floor0 = 0;
    if (front && old && L > 3.2) { // 古い町並みの表：腰まで板、格子戸、のれん、ひさし
      const wood = C([0x4a3728, 0x5b4431, 0x3b2d23][Math.floor(hh(2) * 3)]), shop = hh(3) < 0.6, e = L - 0.35; Q(0.35, e, 0, 2.5, 0.04, wood); const bays = Math.max(1, Math.round((L - 0.7) / 1.8)), bw = (L - 0.9) / bays;
      for (let b = 0; b < bays; b++) { const u = 0.45 + b * bw, lat = hh(20 + b) < 0.45; Q(u + 0.06, u + bw - 0.06, lat ? 0.55 : 0.12, 2.25, 0.06, C(shop && !lat ? 0xd9b877 : lat ? 0xcfc3a2 : 0x59666e)); const N = lat ? Math.floor(bw / 0.17) : 2; for (let j = 1; j < N; j++) { const x = u + bw * j / N; Q(x - 0.03, x + 0.03, lat ? 0.55 : 0.12, 2.25, 0.09, wood); } }
      const tile = C(0x3f4448), P = (u, v, o) => [ax + ux * u + nx * o, y0 + v, az + uz * u + nz * o], dp = Math.min(0.95, Math.max(0.35, r.d - r.hw - 0.4)); quad(P(0.1, 3.05, 0), P(L - 0.1, 3.05, 0), P(L - 0.1, 2.68, dp), P(0.1, 2.68, dp), tile); quad(P(0.1, 2.68, dp), P(L - 0.1, 2.68, dp), P(L - 0.1, 2.58, dp), P(0.1, 2.58, dp), C(0x2e3134)); // ひさし
      if (shop) { const w = Math.min(2.6, L * 0.5), u = (L - w) / 2, cl = C(NOREN[Math.floor(hh(4) * NOREN.length)]); for (let j = 0; j < 4; j++) Q(u + w * j / 4 + 0.03, u + w * (j + 1) / 4 - 0.03, 1.75, 2.45, 0.16, cl); if (H > 5) { const sw = Math.min(3.4, L * 0.6); Q((L - sw) / 2, (L + sw) / 2, 3.2, 3.85, 0.12, C(hh(5) < 0.6 ? 0x5a4331 : 0xe5ddc8)); Q((L - sw) / 2 + 0.3, (L + sw) / 2 - 0.3, 3.45, 3.6, 0.14, C(hh(5) < 0.6 ? 0xe9dfc4 : 0x3a2d22)); } }
      floor0 = 1;
    } else if (front && L > 3.5) { // 表：玄関の戸と、大きな窓またはシャッター
      const u = 0.5 + hh(6) * Math.max(0, L - 2.6); Q(u, u + 1.0, 0.05, 2.1, 0.05, C([0x5b4432, 0x3f4549, 0x7a5a3d, 0x8d9092][Math.floor(hh(7) * 4)])); Q(u - 0.25, u + 1.25, 2.3, 2.42, 0.6, C(0x8a8d8f)); quad(...[[u - 0.25, 2.42, 0], [u + 1.25, 2.42, 0], [u + 1.25, 2.42, 0.6], [u - 0.25, 2.42, 0.6]].map(([a, v, o]) => [ax + ux * a + nx * o, y0 + v, az + uz * a + nz * o]), C(0x74787b));
      const v = u > L / 2 ? 0.5 : u + 1.5, room = (u > L / 2 ? u - 0.4 : L - 0.4) - v; if (room > 2.4 && hh(8) < 0.35) { Q(v, v + Math.min(room, 3), 0.05, 2.4, 0.04, C(0xa9acac)); for (let j = 1; j < 8; j++) Q(v, v + Math.min(room, 3), 0.05 + j * 0.3, 0.08 + j * 0.3, 0.05, C(0x8b8e8f)); } else if (room > 1.4) win(v, 0.75, Math.min(room, 1.9), 1.35);
      floor0 = 1;
    }
    const fl = Math.max(1, Math.floor((H - 0.1) / 2.75)), step = flat ? 2.3 : 2.7, cnt = Math.max(1, Math.floor((L - 0.6) / step));
    for (let f = floor0; f < fl; f++) for (let j = 0; j < cnt; j++) { if (hh(40 + f * 13 + j) < (flat ? 0.08 : 0.28)) continue; const w = flat ? 1.6 : 1.1 + hh(60 + j) * 0.6, u = (L - cnt * step) / 2 + j * step + (step - w) / 2; if (f * 2.75 + 2.1 < H) win(u, f * 2.75 + 0.95, w, 1.05); }
    if (!flat && !old && hh(9) < 0.5) Q(0, L, 0, 0.45, 0.02, C(0x8f8c85)); // 基礎
    if (old && !floor0 && hh(9) < 0.6) Q(0, L, 0, 1.0, 0.02, C(0x54422f)); // 腰板
  }
}
