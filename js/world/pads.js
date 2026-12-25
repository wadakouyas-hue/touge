// 広い舗装面を自由に走る施設（エムウェーブの架空の走行練習場、data/mwave*.json、作り方は tools/course/mwave/make.py）
// 道（中心線）は計測・ゴースト・マップの基準に使うだけで、路面は舗装面（data.pads の長方形）そのもの
// pads = { o 角, u 横の向き, w 横の長さ, h 縦の長さ, y [a,b,c] 高さ = a*x + b*z + c }
import { retro } from './headbeam.js';
import * as THREE from 'three';
import { asphaltTexture } from './roadside.js';
import { bake } from './scenery.js';

const SKIRT = 1.5; // 舗装の外側の砂利の幅
const outOf = (p, x, z) => {
  const dx = x - p.o[0], dz = z - p.o[1], a = dx * p.u[0] + dz * p.u[1], b = -dx * p.u[1] + dz * p.u[0];
  return Math.hypot(Math.max(-a, 0, a - p.w), Math.max(-b, 0, b - p.h));
};
const at = (p, a, b) => [p.o[0] + p.u[0] * a - p.u[1] * b, p.o[1] + p.u[1] * a + p.u[0] * b];
const yOf = (p, x, z) => p.y[0] * x + p.y[1] * z + p.y[2];
// なめらかな乱数（路面の細かいうねり用）
const h2 = (i, j) => { let v = Math.imul(i, 73856093) ^ Math.imul(j, 19349663); v = Math.imul(v ^ (v >>> 13), 0x5bd1e995); v ^= v >>> 15; return (v & 0xffff) / 0xffff; };
const nz = (x, z) => { const i = Math.floor(x), j = Math.floor(z), u = x - i, v = z - j, a = u * u * (3 - 2 * u), b = v * v * (3 - 2 * v); return (h2(i, j) * (1 - a) + h2(i + 1, j) * a) * (1 - b) + (h2(i, j + 1) * (1 - a) + h2(i + 1, j + 1) * a) * b - 0.5; };

export const padMethods = {
  // 舗装面から外へどれだけ離れているか（中は 0）
  padOut(x, z) { let d = Infinity; for (const p of this.pads || []) d = Math.min(d, outOf(p, x, z)); return d; },

  heightAt(x, z) {
    const q = this._q; q.idx = 0; q.lat = z; q.sAlong = x; q.d = 0; q.hw = 0;
    for (const p of this.pads) {
      const d = outOf(p, x, z);
      if (d <= 0) { q.h = yOf(p, x, z); q.surfKey = 'asphalt'; return q; }
      if (d < SKIRT) { const t = d / SKIRT; q.h = yOf(p, x, z) * (1 - t) + this.terrainRaw(x, z) * t; q.surfKey = 'gravel'; return q; }
    }
    q.h = this.terrainRaw(x, z); q.surfKey = 'grass'; return q;
  },

  // 舗装の細かい凹凸：広い駐車場なので道よりおだやか。舗装を敷いた帯（6m おき）の継ぎ目のわずかな溝 [推]
  roadDetail(x, z) {
    const p = this.pads.find((k) => outOf(k, x, z) <= 0); if (!p) return 0;
    const a = (x - p.o[0]) * p.u[0] + (z - p.o[1]) * p.u[1], e = Math.abs(a / 6 - Math.round(a / 6)) * 6;
    return this.rough * (0.022 * nz(x / 17, z / 17) + 0.008 * nz(x / 5 + 40, z / 5) + 0.002 * nz(x / 1.2, z / 1.2 + 90) - (e < 0.03 ? 0.002 : 0));
  },

  barrier() { return null; },

  // 道筋の上の今の番号。前の番号の近くだけを探すので、同じ所を何周しても・道筋が交わっても取り違えない
  nearestRoad(x, z, hint) {
    const n = this.n, h = hint && hint._ri, all = h === undefined;
    const from = all ? 0 : Math.max(0, h - 10), to = all ? n - 2 : Math.min(n - 2, h + 10);
    let best = 1e18, bi = 0, bt = 0;
    for (let i = from; i <= to; i++) {
      const ax = this.px[i], az = this.pz[i], dx = this.px[i + 1] - ax, dz = this.pz[i + 1] - az;
      const t = Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz || 1e-9)));
      const d = (ax + dx * t - x) ** 2 + (az + dz * t - z) ** 2;
      if (d < best) { best = d; bi = i; bt = t; }
    }
    if (hint) hint._ri = bi;
    const dx = this.px[bi + 1] - this.px[bi], dz = this.pz[bi + 1] - this.pz[bi], L = Math.hypot(dx, dz) || 1e-9;
    return { i: bi, t: bt, d: Math.sqrt(best), lat: ((x - this.px[bi]) * -dz + (z - this.pz[bi]) * dx) / L, y: this.py[bi] + (this.py[bi + 1] - this.py[bi]) * bt, hw: this.hw[bi], s: this.s[bi] + L * bt, kind: 0 };
  },
};

export function setupPads(c) {
  c.pads = c.data.pads;
  for (const k of ['heightAt', 'roadDetail', 'barrier', 'nearestRoad']) c[k] = padMethods[k];
  c.rail = [new Uint8Array(c.n), new Uint8Array(c.n)]; c.wallH = [new Float32Array(c.n), new Float32Array(c.n)];
  c.posts = c.data.poles.map(([x, z, r, h]) => [x, z, r, Math.max(h, 3)]); // 照明の柱と管理棟：当たると止まる（vehicle.js）
  c.stationIdx = [];
  // 地形を舗装面の少し下にそろえる（17m までは同じ高さ、その外 16m でもとの地形へなじませる）
  const T = c.T;
  for (let iz = 0; iz < T.nz; iz++) for (let ix = 0; ix < T.nx; ix++) {
    const x = T.x0 + ix * T.cell, z = T.z0 + iz * T.cell;
    for (const p of c.pads) {
      const d = outOf(p, x, z); if (d > 33) continue;
      const u = Math.max(0, (d - 17) / 16), k = iz * T.nx + ix, w = u * u * (3 - 2 * u);
      T.h[k] = (yOf(p, x, z) - 0.15) * (1 - w) + T.h[k] * w;
    }
  }
}

export function buildPads(c, scene) {
  const D = c.data, g = new THREE.Group(), anis = c.anisotropy || 8;
  const lam = (color, o = {}) => new THREE.MeshLambertMaterial({ color, flatShading: true, side: THREE.DoubleSide, ...o });
  const flat = (color, lift, o = {}) => new THREE.MeshBasicMaterial({ color, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -lift, polygonOffsetUnits: -lift * 4, ...o });
  const geo = (pos, uv) => { const q = new THREE.BufferGeometry(); q.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); if (uv) q.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); q.computeVertexNormals(); return q; };
  const padY = (x, z) => { let b = null, bd = 1e9; for (const p of c.pads) { const d = outOf(p, x, z); if (d < bd) { bd = d; b = p; } } return yOf(b, x, z); };
  g.add(c.buildTerrainMesh());
  if (D.far) g.add(c.buildFarMesh());

  // 舗装面と、まわりの砂利
  c.roadMat = new THREE.MeshLambertMaterial({ color: 0x6f7276, map: asphaltTexture(anis), side: THREE.DoubleSide });
  c.shoulderMat = lam(0x8b8272);
  {
    const pos = [], uv = [], sk = [];
    for (const p of c.pads) {
      const N = Math.ceil(p.w / 24), M = Math.ceil(p.h / 24);
      const v = (a, b) => { const [x, z] = at(p, a, b); pos.push(x, yOf(p, x, z), z); uv.push(a / 5, b / 5); };
      for (let i = 0; i < N; i++) for (let j = 0; j < M; j++) {
        const a0 = p.w * i / N, a1 = p.w * (i + 1) / N, b0 = p.h * j / M, b1 = p.h * (j + 1) / M;
        v(a0, b0); v(a0, b1); v(a1, b0); v(a1, b0); v(a0, b1); v(a1, b1);
      }
      const s = SKIRT, In = [[0, 0], [p.w, 0], [p.w, p.h], [0, p.h]], Out = [[-s, -s], [p.w + s, -s], [p.w + s, p.h + s], [-s, p.h + s]];
      for (let k = 0; k < 4; k++) {
        const e = (k + 1) % 4, n = 24, mix = (A, B, t) => [A[0] + (B[0] - A[0]) * t, A[1] + (B[1] - A[1]) * t];
        for (let j = 0; j < n; j++) {
          const q = [[In, j / n, 0], [In, (j + 1) / n, 0], [Out, (j + 1) / n, 1], [Out, j / n, 1]].map(([S, t, o]) => { const [x, z] = at(p, ...mix(S[k], S[e], t)); return [x, o ? c.terrainRaw(x, z) - 0.03 : yOf(p, x, z), z]; });
          for (const w of [0, 1, 2, 0, 2, 3]) sk.push(...q[w]);
        }
      }
    }
    const m = new THREE.Mesh(geo(pos, uv), c.roadMat), m2 = new THREE.Mesh(geo(sk), c.shoulderMat); m.receiveShadow = m2.receiveShadow = true; g.add(m, m2);
  }

  // 折れ線に沿った帯（白線・道筋）。角で切れないよう、点ごとに左右の向きをならす
  const strip = (P, w, lift, pos, dash) => {
    const S = P.map(([x, z], i) => { const a = P[Math.max(0, i - 1)], b = P[Math.min(P.length - 1, i + 1)], dx = b[0] - a[0], dz = b[1] - a[1], L = Math.hypot(dx, dz) || 1, y = padY(x, z) + lift; return [[x + dz / L * w / 2, y, z - dx / L * w / 2], [x - dz / L * w / 2, y, z + dx / L * w / 2]]; });
    for (let i = 0; i + 1 < S.length; i++) if (!dash || dash(i)) pos.push(...S[i][0], ...S[i][1], ...S[i + 1][0], ...S[i + 1][0], ...S[i][1], ...S[i + 1][1]);
  };
  const lineMat = retro(flat(0xeeeeea, 1));
  { const pos = []; for (const r of D.paint || []) { const P = []; for (let i = 1; i + 1 < r.length; i += 2) P.push([r[i], r[i + 1]]); strip(P, r[0], 0.02, pos); } g.add(new THREE.Mesh(geo(pos), lineMat)); }
  const guideMat = flat(0x2fe07a, 2, { transparent: true, opacity: 0.6, depthWrite: false });
  { // 走る道筋：破線と、10m おきの向きの印（メニューで消せる）
    const pos = [], P = [], end = Math.min(c.n - 1, D.guideTo ?? c.n - 1), dir = c.reverse ? -1 : 1;
    for (let i = 0; i <= end; i++) P.push([c.px[i], c.pz[i]]);
    strip(P, 0.16, 0.03, pos, (i) => i % 2 === 0);
    for (let i = 4; i < end - 2; i += 5) {
      const dx = (c.px[i + 1] - c.px[i - 1]), dz = (c.pz[i + 1] - c.pz[i - 1]), L = Math.hypot(dx, dz) || 1, fx = dx / L * dir, fz = dz / L * dir;
      const pt = (f, r) => { const x = c.px[i] + fx * f - fz * r, z = c.pz[i] + fz * f + fx * r; return [x, padY(x, z) + 0.032, z]; };
      pos.push(...pt(0.9, 0), ...pt(-0.4, 0.5), ...pt(-0.4, -0.5));
    }
    c.guide = new THREE.Mesh(geo(pos), guideMat); g.add(c.guide);
  }
  // スタート（緑）とゴール（赤）の線。定常円は同じ所なので、並べて2色にする
  const sigMats = [flat(0x2fe07a, 3), flat(0xff5a40, 3)];
  const same = Math.hypot(c.px[c.lineStart] - c.px[c.lineFinish], c.pz[c.lineStart] - c.pz[c.lineFinish]) < 3;
  [[c.lineStart, 0], [c.lineFinish, 1]].forEach(([i, k]) => {
    const ya = c.yawAt(i), rx = Math.cos(ya), rz = -Math.sin(ya), pos = [], a = same && k ? 0 : -3.4, b = same && !k ? 0 : 3.4;
    strip([[c.px[i] + rx * a, c.pz[i] + rz * a], [c.px[i] + rx * b, c.pz[i] + rz * b]], 0.45, 0.035, pos); g.add(new THREE.Mesh(geo(pos), sigMats[k]));
  });
  c.lineMats = [lineMat, guideMat, ...sigMats];

  if (D.bld && D.bld.length) g.add(c.buildBuildings());
  if (D.side && D.side.length) g.add(c.buildSideRoads());
  g.add(c.buildTrees());
  g.add(buildSite(c, lam));
  c.stationSigns = new THREE.Group(); g.add(c.stationSigns);
  scene.add(g); c.group = g; return g;
}

// エムウェーブの建物・照明の柱・管理棟とテント。建物の平面は地理院の建物の形、15枚の屋根がM字に連なり中央ほど高いのは実物の特徴、高さと色は [推]
function buildSite(c, lam) {
  const D = c.data, g = new THREE.Group(), all = new THREE.Group();
  const mesh = (q, m, x = 0, y = 0, z = 0) => { const o = new THREE.Mesh(q, m); o.position.set(x, y, z); return o; };
  const M = { roof: lam(0xe3e7e9), wall: lam(0xc3c9cb), glass: lam(0x7f949c), pole: lam(0xa9adb0), lamp: lam(0xf4f2e6), tower: lam(0xe9e6dc), win: lam(0x3b4a52), tent: lam(0xf2f2ee), leg: lam(0x8c9094), trim: lam(0x2f8f5b) };
  if (D.hall) {
    const h = new THREE.Group(), N = 15, w = D.hall.w / N, base = c.terrainRaw(...D.hall.c) - 2;
    for (let k = 0; k < N; k++) {
      const u = Math.abs(k - 7) / 7, H = 43 - 17 * u ** 1.3 - (k % 2) * 1.2, R = 75 - 15 * u; // 高さ・南北の半分の長さ
      const prof = [[-R, 9], [-R * 0.66, H * 0.97], [-R * 0.6, H], [-R * 0.3, H * 0.8], [0, H * 0.72], [R * 0.3, H * 0.8], [R * 0.6, H], [R * 0.66, H * 0.97], [R, 9]];
      const sh = new THREE.Shape([[-R, 0], ...prof, [R, 0]].map(([a, b]) => new THREE.Vector2(a, b)));
      const body = mesh(new THREE.ExtrudeGeometry(sh, { depth: w, bevelEnabled: false }).rotateY(-Math.PI / 2), k === 0 || k === N - 1 ? M.glass : M.wall, -D.hall.w / 2 + (k + 1) * w, 0, 0); h.add(body);
      const pos = []; // 屋根の板（壁より少し外へ出す）
      const x0 = -D.hall.w / 2 + k * w - 0.2, x1 = x0 + w + 0.4;
      for (let i = 0; i + 1 < prof.length; i++) { const [a, b] = prof[i], [d, e] = prof[i + 1]; pos.push(x0, b + 0.5, a, x0, e + 0.5, d, x1, b + 0.5, a, x1, b + 0.5, a, x0, e + 0.5, d, x1, e + 0.5, d); }
      const q = new THREE.BufferGeometry(); q.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); h.add(mesh(q, M.roof));
    }
    h.position.set(D.hall.c[0], base, D.hall.c[1]); h.rotation.y = D.hall.yaw; all.add(h);
  }
  for (const [x, z, r, H] of D.poles || []) {
    if (H < 0) continue;
    const y = c.terrainRaw(x, z);
    all.add(mesh(new THREE.CylinderGeometry(0.09, r * 0.8, H, 7), M.pole, x, y + H / 2, z), mesh(new THREE.BoxGeometry(1.5, 0.28, 0.5), M.lamp, x, y + H, z));
  }
  for (const [x, z, yaw, kind] of D.camp || []) {
    const t = new THREE.Group();
    if (kind === 'tower') { // 管理棟：1階は箱、2階はガラス張りで見晴らしの台
      t.add(mesh(new THREE.BoxGeometry(14, 3.4, 6), M.tower, 0, 1.7, 0), mesh(new THREE.BoxGeometry(14.2, 0.4, 6.2), M.trim, 0, 3.5, 0), mesh(new THREE.BoxGeometry(6, 2.4, 5), M.win, -3, 4.9, 0), mesh(new THREE.BoxGeometry(7.4, 0.3, 6.4), M.tower, -3, 6.25, 0));
      for (const a of [-4.5, -1.5, 1.5, 4.5]) t.add(mesh(new THREE.BoxGeometry(1.8, 1.2, 0.1), M.win, a, 1.9, 3.03));
    } else {
      for (const a of [-2.8, 2.8]) for (const b of [-1.7, 1.7]) t.add(mesh(new THREE.CylinderGeometry(0.04, 0.04, 2.2, 5), M.leg, a, 1.1, b));
      t.add(mesh(new THREE.ConeGeometry(4.2, 1.1, 4).rotateY(Math.PI / 4).scale(1, 1, 0.62), M.tent, 0, 2.75, 0));
    }
    t.position.set(x, c.heightAt(x, z).h, z); t.rotation.y = yaw; all.add(t);
  }
  g.add(bake(all)); return g;
}
