// 乗鞍エコーライン（県道84号、tools/course/norikura/town.py）：高い所の地面の種類・ハイマツの絨毯・三本滝のゲート・夏の残雪・春の雪の壁
// 見た目だけで、当たり判定はなし。地面の種類は航空写真の色から読んだ物。ハイマツの高さ・残雪・雪の壁の大きさと色は [推]
import * as THREE from 'three';
import { Bag, tint } from './usui.js';
import { seasonal, setHighSnow } from './season.js';

const H = (a, b) => { const v = Math.sin(a * 127.1 + b * 311.7) * 43758.5453; return v - Math.floor(v); };
const wave = (u) => { const i = Math.floor(u), f = u - i, e = f * f * (3 - 2 * f); return H(i, 7) * (1 - e) + H(i + 1, 7) * e; };
export const COVER = [0, 0x43582f, 0x8f897c, 0x84914f, 0xc2b9a4]; // 1 ハイマツ・2 岩くず・3 草・4 砂

// data.cover（8m マス、同じ種類の並びを「数＋文字」で縮めた文字列）→ その場所の種類（0 = 森林限界より下）
export function coverOf(D) {
  const q = D.cover; if (!q) return null;
  const a = new Uint8Array(q.nx * q.nz); let i = 0; for (const [, n, k] of q.k.matchAll(/(\d*)([a-e])/g)) { const e = i + (+n || 1); a.fill(k.charCodeAt(0) - 97, i, e); i = e; }
  return (x, z) => { const u = Math.floor((x - q.x0) / q.cell), v = Math.floor((z - q.z0) / q.cell); return u < 0 || v < 0 || u >= q.nx || v >= q.nz ? 0 : a[v * q.nx + u]; };
}

export function buildNorikura(c, g) {
  const D = c.data; if (!c.cover) return; const S0 = c.s[c.startIdx];
  // ハイマツの絨毯：道の近くだけ、格子の面を地面から 0.6〜1.3m 持ち上げる。ふちは地面へ下げる
  const S = c.lowDetail ? 5 : 3, R = c.lowDetail ? 26 : 38, cells = new Map(), key = (i, j) => i * 65536 + j, ox = c.T.x0, oz = c.T.z0;
  for (let i = 0; i < c.n; i += 2) { // どの区画（道 240m ごと）に入れるか
    if (c.py[i] < 2380 || c.kind[i]) continue; const a = Math.floor((c.px[i] - ox - R) / S), b = Math.ceil((c.px[i] - ox + R) / S), e = Math.floor((c.pz[i] - oz - R) / S), f = Math.ceil((c.pz[i] - oz + R) / S);
    for (let u = a; u <= b; u++) for (let v = e; v <= f; v++) { const k = key(u, v); if (!cells.has(k) && (ox + u * S - c.px[i]) ** 2 + (oz + v * S - c.pz[i]) ** 2 < R * R) cells.set(k, Math.floor(i / 120)); }
  }
  const boxes = (D.bld || []).filter((b) => c.terrainRaw(b[2], b[3]) > 2300).map((b) => { let x = 0, z = 0, n = 0; for (let k = 2; k < b.length; k += 2, n++) { x += b[k]; z += b[k + 1]; } return [x / n, z / n, 12]; }).concat((D.hi.house || []).map((h) => [h[0], h[1], Math.max(h[3], h[4]) / 2 + 3]), (D.open || []));
  const lift = new Map(), hAt = (u, v) => { // 格子の点の高さ（0 = ハイマツなし）
    const k = key(u, v); if (lift.has(k)) return lift.get(k); const x = ox + u * S, z = oz + v * S; let h = 0;
    { const r = c.nearestRoad(x, z, null), m = r ? r.d - r.hw - Math.max(0, c.apronAt ? c.apronAt(r.i, r.t, r.lat) : 0) : 99; const e = r && (D.echo?.pine || []).some(([a, b, sd]) => sd === (r.lat > 0 ? 1 : 0) && r.s - S0 >= a && r.s - S0 < b), ok = e && r.d < 16 || c.cover(x, z) === 1, q = e ? 0.75 : m / 5 + 0.2; if (ok && m > (e ? 1.1 : 2.1) && !boxes.some((b) => (x - b[0]) ** 2 + (z - b[1]) ** 2 < b[2] ** 2)) h = (0.4 + wave(x / 7 + z / 11) * 0.55 + H(u, v) * 0.85) * (e ? 1.35 : 1) * Math.min(1, q + (e ? m / 8 : 0)); }
    lift.set(k, h); return h;
  };
  const bags = new Map(), dark = new THREE.Color(0x46593a), lite = new THREE.Color(0x748a4c), k = new THREE.Color();
  for (const [q, part] of cells) {
    const u = Math.floor(q / 65536), v = q - u * 65536, hs = [hAt(u, v), hAt(u + 1, v), hAt(u + 1, v + 1), hAt(u, v + 1)], n = hs.filter((h) => h > 0).length; if (n < 2) continue;
    if (!cells.has(key(u + 1, v + 1)) || !cells.has(key(u + 1, v)) || !cells.has(key(u, v + 1))) continue;
    const P = [[0, 0], [1, 0], [1, 1], [0, 1]].map(([a, b], i) => { const x = ox + (u + a) * S + (hs[i] > 0 ? (H(u + a, v + b) - 0.5) * S * 0.6 : 0), z = oz + (v + b) * S + (hs[i] > 0 ? (H(v + b, u + a) - 0.5) * S * 0.6 : 0); return [x, c.terrainRaw(x, z) + (hs[i] || -0.25), z]; });
    if (!bags.has(part)) bags.set(part, new Bag()); const B = bags.get(part); k.copy(dark).lerp(lite, H(u * 3, v) * 0.6 + wave(u / 6 + v / 5) * 0.4); const a = [k.r, k.g, k.b]; k.multiplyScalar(0.86 + H(v, u) * 0.28);
    const w = P.map((p) => [p[0] / 2.6, p[2] / 2.6]); B.tri(P[0], P[3], P[1], a, w[0], w[3], w[1]); B.tri(P[1], P[3], P[2], [k.r, k.g, k.b], w[1], w[3], w[2]);
  }
  // 枝先の絵：上を向いた短い枝のかたまりと、すき間の影
  const cv = document.createElement('canvas'); cv.width = cv.height = 256; const q = cv.getContext('2d'); q.fillStyle = '#7d8a74'; q.fillRect(0, 0, 256, 256);
  for (let n = 0; n < 520; n++) { const x = H(n, 1) * 256, y = H(n, 2) * 256, l = 7 + H(n, 3) * 9, t = n / 520, f = 90 + t * 165; q.strokeStyle = `rgb(${f * 0.96 | 0},${f | 0},${f * 0.86 | 0})`; q.lineWidth = 2; for (const ox of [0, 256, -256]) for (const oy of [0, 256, -256]) { if (x + ox < -20 || x + ox > 276 || y + oy < -20 || y + oy > 276) continue; q.beginPath(); for (let e = 0; e < 7; e++) { const an = e * 0.9 + H(n, 4) * 6; q.moveTo(x + ox, y + oy); q.lineTo(x + ox + Math.cos(an) * l, y + oy + Math.sin(an) * l); } q.stroke(); } }
  const tx = new THREE.CanvasTexture(cv); tx.wrapS = tx.wrapT = THREE.RepeatWrapping; tx.colorSpace = THREE.SRGBColorSpace; tx.anisotropy = 4;
  const pine = seasonal(new THREE.MeshLambertMaterial({ map: tx, vertexColors: true, flatShading: true }), 'ground'); for (const B of bags.values()) { const m = B.mesh(pine); m.castShadow = false; m.name = 'haimatsu'; g.add(m); }
  // 三本滝のゲート：開いて、道の両側に沿わせた黄色と黒の柵
  const gate = new Bag();
  for (const [s] of D.gate || []) {
    const i = c.idxAtS(S0 + s), y = c.yawAt(i), fx = -Math.sin(y), fz = -Math.cos(y), rx = Math.cos(y), rz = -Math.sin(y);
    for (const sd of [-1, 1]) {
      const o = sd * (c.hw[i] + 1.1), at = (a, h, e = 0) => [c.px[i] + rx * (o + e) + fx * a, c.py[i] + h, c.pz[i] + rz * (o + e) + fz * a], bar = (a0, h0, a1, h1, w, col) => { const L = Math.hypot(a1 - a0, h1 - h0), p = -(h1 - h0) / L * w, q = (a1 - a0) / L * w, t = tint(col, 1); for (const e of [-w, w]) gate.quad(at(a0 - p, h0 - q, e), at(a1 - p, h1 - q, e), at(a1 + p, h1 + q, e), at(a0 + p, h0 + q, e), t); for (const f of [-1, 1]) gate.quad(at(a0 + p * f, h0 + q * f, -w), at(a1 + p * f, h1 + q * f, -w), at(a1 + p * f, h1 + q * f, w), at(a0 + p * f, h0 + q * f, w), t); };
      bar(0, -0.4, 0, 1.7, 0.1, 0xd9dadb); for (const h of [0.45, 1.25]) for (let u = 0; u < 7; u++) bar(u * 0.5, h, u * 0.5 + 0.5, h, 0.035, u % 2 ? 0x24262a : 0xe8b91f); for (const u of [1.2, 2.4, 3.5]) bar(u, 0.42, u, 1.28, 0.03, 0xe8b91f); bar(3.5, -0.3, 3.5, 0.45, 0.03, 0x8d9498);
    }
  }
  if (gate.p.length) g.add(gate.mesh(new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide })));
}

// 季節で出したり消したりする雪（course.group に入れると束にまとめられて消せなくなるので、scene に直接入れる）
//   春：除雪した道の両側の雪の壁（山側 2〜6m、谷側は低い）。春と夏：大雪渓の残雪。描くのは近い区画だけ
export class HighSnow {
  constructor(c, scene) {
    setHighSnow(!!c.data.snowWall); if (!c.data.snowWall) return;
    this.walls = []; this.firn = []; this.season = ''; const S0 = c.s[c.startIdx], N = 60, st = c.lowDetail ? 2 : 1;
    const mat = new THREE.MeshLambertMaterial({ vertexColors: true, flatShading: true, side: THREE.DoubleSide }), put = (B, L, x, z, far, shadow) => { if (!B.p.length) return; const m = B.mesh(mat); m.castShadow = shadow; m.visible = false; m.geometry.computeBoundingSphere(); scene.add(m); L.push({ m, x, z, far }); };
    const lay = [0xf1f4f6, 0xdfe6ea, 0xeef2f4, 0xd3dce2, 0xf6f8f9].map((h) => tint(h, 0.94)), BANDS = c.lowDetail ? 3 : 5;
    const tall = [0, 1].map((sd) => { // 壁の高さ：山側ほど高い。前後 30m をならして、急な段を作らない
      const h = Float32Array.from({ length: c.n }, (_, i) => { const y = c.yawAt(i), o = (sd ? 1 : -1) * (c.hw[i] + 7), u = c.terrainRaw(c.px[i] + Math.cos(y) * o, c.pz[i] - Math.sin(y) * o) - c.py[i]; return 2.1 + Math.max(-1.2, Math.min(3.6, u * 0.8)); });
      return h.map((_, i) => { let q = 0, n = 0; for (let j = Math.max(0, i - 15); j <= Math.min(c.n - 1, i + 15); j++, n++) q += h[j]; return q / n; });
    });
    for (const [a, b] of c.data.snowWall) for (let i0 = c.idxAtS(S0 + a), e = c.idxAtS(S0 + b); i0 < e; i0 += N) {
      const B = new Bag();
      for (const sd of [0, 1]) {
        const sg = sd ? 1 : -1; let prev = null;
        for (let i = i0; i <= Math.min(e, i0 + N); i += st) {
          let P = null;
          if (c.kind[i] === 0 && !c.shed[i]) {
            const y = c.yawAt(i), rx = Math.cos(y), rz = -Math.sin(y), ap = Math.max(0, c.apron?.[sd][i] || 0), o0 = c.hw[i] + ap + 0.45, pt = (o) => [c.px[i] + rx * sg * o, c.pz[i] + rz * sg * o];
            const m = c.s[i] - S0, fade = Math.min(1, (m - a) / 260, (b - m) / 60), hi = tall[sd][i] * (0.65 + wave(m / 37 + sd * 9) * 0.7) * Math.max(0, fade) * (ap > 1.5 ? 0.7 : 1), top = Math.max(c.py[i] + hi, c.terrainRaw(...pt(o0 + 0.6)) + 0.25);
            const [fx, fz] = pt(o0 + 3.4), r = c.nearestRoad(fx, fz, null), free = !r || r.d > r.hw + 1.2 + Math.max(0, c.apronAt ? c.apronAt(r.i, r.t, r.lat) : 0) * (ap ? 0 : 1);
            if (hi > 0.25 && free) { P = []; const y0 = c.py[i] - 0.4; for (let k = 0; k <= BANDS; k++) { const t = k / BANDS, [x, z] = pt(o0 + t * 0.35 + (H(i, k + sd * 11) - 0.5) * 0.16); P.push([x, y0 + (top - y0) * t + (k === BANDS ? (wave(m / 5 + sd * 3) - 0.5) * 0.35 : 0), z]); } for (const [q, d] of [[2.2, 0.15], [7, -0.3]]) { const [x, z] = pt(o0 + q); P.push([x, Math.max(c.terrainRaw(x, z) + d, d > 0 ? top - 0.1 : -1e9), z]); } }
          }
          if (P && prev) for (let k = 0; k + 1 < P.length; k++) B.quad(prev[k], P[k], P[k + 1], prev[k + 1], k < BANDS ? lay[(k + sd + Math.floor(wave(i / 40) * 3)) % 5] : lay[4]);
          prev = P;
        }
      }
      const j = Math.min(c.n - 1, i0 + (N >> 1)); put(B, this.walls, c.px[j], c.pz[j], 900, !c.lowDetail);
    }
    for (const q of c.data.firn || []) { // 残雪：地面に沿わせた、少しよごれた雪
      const P = []; for (let k = 0; k < q.length; k += 2) P.push([q[k], q[k + 1]]); const n = P.length, cx = P.reduce((s, p) => s + p[0], 0) / n, cz = P.reduce((s, p) => s + p[1], 0) / n, B = new Bag(), RG = 8;
      const V = (r, j) => { const p = P[j % n], t = r / RG, x = cx + (p[0] - cx) * t, z = cz + (p[1] - cz) * t; return [x, c.terrainRaw(x, z) + (r === RG ? -0.5 : 0.9 * (1 - t * t) + 0.25), z]; };
      for (let r = 0; r < RG; r++) for (let j = 0; j < n; j++) { const t = tint(0xeef1f1, 0.86 + H(r * 7 + j, n) * 0.1); if (r) B.quad(V(r, j), V(r + 1, j), V(r + 1, j + 1), V(r, j + 1), t); else B.tri(V(0, j), V(1, j), V(1, j + 1), t); }
      put(B, this.firn, cx, cz, 5000, false);
    }
  }
  update(season, cam) {
    if (!this.walls) return; const sp = season === 'spring', fi = sp || season === 'summer';
    for (const [L, on] of [[this.walls, sp], [this.firn, fi]]) for (const o of L) o.m.visible = on && (o.x - cam.x) ** 2 + (o.z - cam.z) ** 2 < o.far ** 2;
  }
}
