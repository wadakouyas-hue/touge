// コース（道路の中心線 + 地形の高さ）から、走れる地面と見た目を作る。
// コースデータの形:
//  { id, name, pts: [[x, z, y, 幅, 印], ...] (約2m間隔の道路中心線。印 1 = 橋・トンネル・ループ橋),
//    terrain: { x0, z0, cell, nx, nz, h }, startIdx, finishIdx, attribution }
// 座標: x = 東、z = 南（北が -z）、y = 標高 m
import { buildHighway, highwayLines, overHighway, under } from './highway.js';
import { retro } from './headbeam.js';
import { Unseen, boxOf } from './unseen.js';
import { lighten, cullSmall } from './lighten.js';
import { bundle, smallLeft } from './bundle.js'; import { Tubes } from './tube.js';
import { Land } from './land.js';
import * as THREE from 'three';
import { coverOf, COVER } from './norikura.js';
import { setupSpurs, spurAt, spurGuides } from './echo.js';
import { seasonal } from './season.js';
import { buildTunnels, TUNNEL_SIDE } from './tunnels.js';
import { planRoadside, buildRoadside, buildStations, asphaltTexture, gravelTexture, concreteTexture, ringTexture, snowRoofTexture, snowSignTexture } from './roadside.js';
import { buildScenery, bake } from './scenery.js';
import { blockTex, planWorks, workAt } from './works.js';
import { planWork, inWorkSpot } from './roadwork.js';
import { setupPads, padMethods, buildPads } from './pads.js';
import { serviceGuides } from './servicearea.js';
import { setupTown, buildTown, townGround, townGuides, stoneTexture, groundColor, facade } from './town.js';

const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);

export const SURFACES = {
  asphalt: { name: '舗装', mu: 1.0, rough: 0.08, rolling: 0.0, bumpAmp: 0.003 },
  gravel: { name: '砂利', mu: 0.62, rough: 0.6, rolling: 0.03, bumpAmp: 0.012 },
  grass: { name: '草地', mu: 0.48, rough: 0.8, rolling: 0.06, bumpAmp: 0.025 },
  leaves: { name: '落ち葉', mu: 0.78, rough: 0.12, rolling: 0.005, bumpAmp: 0.003 }, // 舗装の上にたまった落ち葉 [推]。リプレイが番号で覚えるので最後に足す
  concrete: { name: 'コンクリート舗装', mu: 0.97, rough: 0.1, rolling: 0.0, bumpAmp: 0.0035 }, // 戸隠の宝光社・中社。ほうき目があり少しざらつく [推]
  stone: { name: '石敷き', mu: 0.92, rough: 0.14, rolling: 0.0, bumpAmp: 0.0035 }, // 善光寺の東側と参道の横切り。石の目地で細かく揺れ、少し滑りやすい [推]
};

// 天気による路面の滑りやすさ
export const WEATHER_GRIP = {
  clear: { asphalt: 1.0, gravel: 1.0, grass: 1.0, leaves: 1.0, concrete: 1.0, stone: 1.0 },
  cloudy: { asphalt: 1.0, gravel: 1.0, grass: 1.0, leaves: 1.0, concrete: 1.0, stone: 1.0 },
  fog: { asphalt: 0.92, gravel: 0.95, grass: 0.9, leaves: 0.85, concrete: 0.92, stone: 0.88 },
  rain: { asphalt: 0.72, gravel: 0.85, grass: 0.7, leaves: 0.6, concrete: 0.72, stone: 0.62 },
  snow: { asphalt: 0.35, gravel: 0.4, grass: 0.35, leaves: 0.35, concrete: 0.35, stone: 0.32 },
};

// なめらかな疑似乱数ノイズ（路面の細かい凹凸用）
function hash(i) { i = (i ^ 61) ^ (i >>> 16); i = i + (i << 3); i = i ^ (i >>> 4); i = Math.imul(i, 0x27d4eb2d); i = i ^ (i >>> 15); return (i & 0xffff) / 0xffff; }
function noise1(x) { const i = Math.floor(x), f = x - i; const u = f * f * (3 - 2 * f); return hash(i) * (1 - u) + hash(i + 1) * u - 0.5; }
function noise2(x, y) {
  const ix = Math.floor(x), iy = Math.floor(y), fx = x - ix, fy = y - iy;
  const ux = fx * fx * (3 - 2 * fx), uy = fy * fy * (3 - 2 * fy);
  const h = (a, b) => hash(a * 73856093 ^ b * 19349663);
  const a = h(ix, iy), b = h(ix + 1, iy), c = h(ix, iy + 1), d = h(ix + 1, iy + 1);
  return (a * (1 - ux) + b * ux) * (1 - uy) + (c * (1 - ux) + d * ux) * uy - 0.5;
}

// いくつかの形を1つにまとめる（位置と法線だけ）
function mergeGeos(list) {
  const pos = [], nor = [];
  for (const g0 of list) {
    const g = g0.index ? g0.toNonIndexed() : g0;
    pos.push(...g.attributes.position.array); nor.push(...g.attributes.normal.array);
  }
  const out = new THREE.BufferGeometry();
  out.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  out.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  return out;
}

const CROWN = 0.06; // 橋の端の下がり m
const EMAX = 0.06; // 道路横断勾配の上限 6%（yas 2026-12-23「片勾配と両勾配で0〜6%」）

// 粗い面（n×n マスを1つに）の三角形。B マス角の区画のふちでは、となりがどの細かさでもぴったり合うよう、元のマスの点を全部使う
function fan(ix, iz, B, V, n = 2) {
  const u = ix % B, v = iz % B, ring = [], side = (edge, f) => { for (let k = 0; k < (edge ? n : 1); k++) ring.push(f(k)); };
  side(u === 0, (k) => V(ix, iz + k)); side(v === B - n, (k) => V(ix + k, iz + n)); side(u === B - n, (k) => V(ix + n, iz + n - k)); side(v === 0, (k) => V(ix + n - k, iz));
  if (ring.length === 4) return [[...ring[0], ...ring[1], ...ring[3]], [...ring[2], ...ring[3], ...ring[1]]];
  const m = V(ix + n / 2, iz + n / 2); return ring.map((p, k) => [...m, ...p, ...ring[(k + 1) % ring.length]]);
}
// 区画（B マス角）ごとの面の大きさ（何マスを1つにするか）。far = [[道からの距離 m, 大きさ], …]。格子のはしの半端な区画は細かいまま
function levels(course, G, B, far) {
  const S = B * G.cell, w = Math.ceil(G.nx / B), h = Math.ceil(G.nz / B), L = new Uint8Array(w * h).fill(1); if (!course.lowDetail) return () => 1;
  for (let bz = 0; (bz + 1) * B < G.nz; bz++) for (let bx = 0; (bx + 1) * B < G.nx; bx++) {
    const x = G.x0 + bx * S, z = G.z0 + bz * S; let d = 1e9;
    for (let i = 0; i < course.n; i += 5) d = Math.min(d, Math.hypot(Math.max(x - course.px[i], 0, course.px[i] - x - S), Math.max(z - course.pz[i], 0, course.pz[i] - z - S)));
    for (const [m, n] of far) if (d >= m) L[bz * w + bx] = n;
  }
  return (ix, iz) => L[Math.floor(iz / B) * w + Math.floor(ix / B)];
}

// 大きな面（地形）を cell(m) ごとの区画に分ける。形は同じで、画面に入らない区画を描かずに済む
function splitMesh(geo, mat, cell, receiveShadow) {
  if (geo.index) geo = geo.toNonIndexed();
  const names = Object.keys(geo.attributes), P = geo.attributes.position.array, cells = new Map();
  for (let t = 0; t < P.length; t += 9) {
    const key = `${Math.floor((P[t] + P[t + 3] + P[t + 6]) / 3 / cell)},${Math.floor((P[t + 2] + P[t + 5] + P[t + 8]) / 3 / cell)}`;
    if (!cells.has(key)) cells.set(key, []);
    cells.get(key).push(t / 3);
  }
  const g = new THREE.Group();
  for (const list of cells.values()) {
    const part = new THREE.BufferGeometry();
    for (const name of names) {
      const { array, itemSize: w } = geo.attributes[name], out = new Float32Array(list.length * 3 * w);
      list.forEach((v, j) => out.set(array.subarray(v * w, (v + 3) * w), j * 3 * w));
      part.setAttribute(name, new THREE.BufferAttribute(out, w));
    }
    const m = new THREE.Mesh(part, mat); m.receiveShadow = receiveShadow; g.add(m);
  }
  return g;
}

export class Course {
  constructor(data) {
    this.data = data;
    this.name = data.name;
    this.shoulder = 1.2;
    // 周回コース：1周の点の後ろに、最初の点を 300m 分つけ足す（つなぎ目を普通の道として扱うため）。
    // 見た目と道ばたの物は 1周分（lapN+1 点）だけ作り、つけ足した所は当たり判定と位置の計算だけに使う
    let P = data.pts;
    this.loop = !!data.loop;
    if (this.loop) {
      this.lapN = P.length;
      P = P.concat(P.slice(0, 151));
    }
    const n = this.n = P.length;
    this.px = new Float32Array(n); this.pz = new Float32Array(n); this.py = new Float32Array(n);
    this.hw = new Float32Array(n); this.flag = new Uint8Array(n); this.s = new Float32Array(n);
    const defW = data.width || 6.5;
    for (let i = 0; i < n; i++) {
      this.px[i] = P[i][0]; this.pz[i] = P[i][1]; this.py[i] = P[i][2];
      this.hw[i] = (P[i][3] || defW) / 2; this.flag[i] = P[i][4] || 0;
      if (i > 0) this.s[i] = this.s[i - 1] + Math.hypot(this.px[i] - this.px[i - 1], this.pz[i] - this.pz[i - 1]);
    }
    this.cover = coverOf(data); // 乗鞍：森林限界より上の地面の種類（航空写真）
    this.hwy = data.highway || null; // 高速道路の本線（highway.js）
    this.circuit = !!data.circuit; // 施設の中のコース（群サイ）
    // 路面の荒れが強い区間（data.roughZones = [測点の始まり, 終わり, 荒れの倍率の上乗せ, うねりの強さ, 横ひびの多さ]）。始まりと終わりは 25m でなじませる
    this.zones = (data.roughZones || []).map(([a, b, k, w, x]) => [this.s[data.startIdx] + a, this.s[data.startIdx] + b, k, w, x || 0]);
    if (this.circuit) this.addSwell((i) => 1);
    else if (this.zones.length) this.addSwell((i) => this.zoneAt(this.s[i], 3));
    this.posts = data.posts || []; // 道の中の動かない物 [x, z, 半径, 高さ]（七曲りの一本松の切り株）。当たりは vehicle.js
    this.halfW = this.hw.reduce((a, b) => Math.max(a, b), 0); // 最大の半幅（目安）
    this.length = this.s[n - 1];
    if (this.loop) this.lapLen = this.s[this.lapN];
    this.startIdx = data.startIdx ?? 20;
    this.finishIdx = data.finishIdx ?? n - 20;
    this.setReverse(false);
    this.setStations(false);
    // コンクリート舗装の区間（data.concrete = [測点の始まり, 終わり] の並び。戸隠の宝光社・中社）
    this.concS = (data.concrete || []).map(([a, b]) => [this.s[this.startIdx] + a, this.s[this.startIdx] + b]);
    // 道路の区間の空間インデックス（20m マス）
    this.setApron();
    this.cellSize = 20;
    this.grid = new Map();
    for (let i = 0; i < n - 1; i++) {
      for (const j of [i, i + 1]) {
        const k = this.key(this.px[j], this.pz[j]);
        if (!this.grid.has(k)) this.grid.set(k, []);
        const arr = this.grid.get(k);
        if (arr[arr.length - 1] !== i) arr.push(i);
      }
    }
    this.T = data.terrain;
    this.T0 = Float32Array.from(this.T.h); // 加工前の地形（橋・トンネルの判定用）
    this.weather = 'clear';
    this._out = { h: 0, nx: 0, ny: 1, nz: 0, surf: null, bump: 0, onRoad: false, idx: 0, lat: 0, s: 0 };
    this._q = { h: 0, surfKey: 'grass', idx: 0, lat: 0, d: 1e9, sAlong: 0, hw: 3 };
    this.surfCache = {};
    this.setWeather('clear');
    this.classify();
    this.buildProfile();
    if (data.pads) { setupPads(this); planWorks(this); return; } // 広い舗装面を自由に走る施設（エムウェーブ練習場）。道の代わりに pads.js の作りを使う
    this.withLap(() => planRoadside(this));
    if (data.isMate) return; // 高速道路の反対側の車線：見た目だけ。地形と法面は、走る側の Course がまとめて作る
    if (data.twinData) this.mate = new Course({ ...data.twinData, terrain: data.terrain, origin: data.origin, isMate: true }), this.mate.pair = this;
    this.mates = this.mate ? [this.mate] : []; // 走る道のほかの、舗装のある道：反対側の車線と、合流・分かれる道（data.extra。本線の手前や先、インターの輪）
    for (const e of this.mate && data.extra || []) { const m = new Course({ pts: e.pts, kinds: e.kinds, startIdx: 0, finishIdx: e.pts.length - 1, highway: { lines: e.lines, dir: '', extra: true }, terrain: data.terrain, origin: data.origin, isMate: true }); m.pair = this; this.mates.push(m); }
    if (this.mates.length > 1) this.joinRoads();
    if (this.loop) for (const side of [0, 1]) {
      const r = new Uint8Array(n), w = new Float32Array(n);
      for (let i = 0; i < n; i++) { const j = i < this.lapN ? i : i - this.lapN; r[i] = this.rail[side][j]; w[i] = this.wallH[side][j]; }
      this.rail[side] = r; this.wallH[side] = w;
    }
    if (data.town) setupTown(this); // 街なかの作り込み（善光寺周回）
    this.conformTerrain();
    if (data.spur) setupSpurs(this); // 走れる枝道（echo.js）
    this.withLap(() => planWorks(this)); // 擁壁の上の法面（works.js）
    planWork(this); // 工事現場・除雪車を置ける場所（roadwork.js）
  }

  // 高速道路の合流・分かれ道：となり合う舗装の高さをそろえ、間の柵・路肩・欄干をなくす（noEdge）
  joinRoads() {
    const all = [this, ...this.mates], edge = (R, i, o) => { const a = Math.max(0, i - 1), b = Math.min(R.n - 1, i + 1), dx = R.px[b] - R.px[a], dz = R.pz[b] - R.pz[a], L = Math.hypot(dx, dz) || 1; return [R.px[i] - dz / L * o, R.pz[i] + dx / L * o]; };
    const top = (Q, x, z, y, w, dy) => { const r = Q.nearestRoad(x, z, null, y); return r && r.d <= r.hw + w && Math.abs(r.y - y) < dy ? r.y + Q.cross(clamp(r.lat, -r.hw, r.hw), r.i, clamp((r.s - Q.s[r.i]) / Math.max(1e-3, Q.s[r.i + 1] - Q.s[r.i]), 0, 1)) : null; };
    for (let k = 2; k < all.length; k++) { // 足した道の側を、先にある道（コース → 反対側 → 前の道）に合わせる。離れたら約60mで元の高さへ
      const R = all[k], n = R.n, Y = new Float32Array(n), B = new Float32Array(n), has = [];
      for (let i = 0; i < n; i++) {
        const h = R.hw[i], e = [-1, 1].map((sg) => { const [x, z] = edge(R, i, sg * (h + 0.1)); for (const Q of all.slice(0, k)) { const v = top(Q, x, z, R.py[i], 0.7, 4); if (v !== null) return v; } return null; });
        if (e[0] === null && e[1] === null) continue;
        const both = e[0] !== null && e[1] !== null, b = both ? clamp((e[0] - e[1]) / (2 * h), -0.08, 0.08) : R.bank[i]; // bank は右が下がる = 正
        has.push(i); B[i] = b - R.bank[i]; Y[i] = (both ? (e[0] + e[1]) / 2 : e[0] !== null ? e[0] - b * h : e[1] + b * h) - R.py[i];
      }
      if (!has.length) continue;
      const y1 = new Float32Array(n), b1 = new Float32Array(n); let j = 0;
      for (let i = 0; i < n; i++) { while (j + 1 < has.length && Math.abs(has[j + 1] - i) <= Math.abs(has[j] - i)) j++; const d = Math.abs(has[j] - i), u = clamp(1 - d / 30, 0, 1), w = u * u * (3 - 2 * u); y1[i] = Y[has[j]] * w; b1[i] = B[has[j]] * w; }
      for (let i = 0; i < n; i++) { R.py[i] += y1[i]; R.bank[i] += b1[i]; if (y1[i]) R.crown[i] = 0; }
    }
    for (const R of all) {
      R.noEdge = [new Uint8Array(R.n), new Uint8Array(R.n)];
      for (const sd of [0, 1]) for (let i = 0; i < R.n; i++) {
        const sg = sd ? 1 : -1, y = R.py[i], hit = [0.5, 1.3].some((o) => { const [x, z] = edge(R, i, sg * (R.hw[i] + o)); return all.some((Q) => { if (Q === R) return false; if (top(Q, x, z, y, 0.05, 1.5) !== null) return true; if (!Q.apron) return false; const r = Q.nearestRoad(x, z, null, y); return r && r.d < r.hw + Q.apronAt(r.i, 0, r.lat) && Math.abs(r.y - y) < 1.5; }); });
        if (hit) { R.noEdge[sd][i] = 1; R.rail[sd][i] = 0; }
      }
    }
  }

  // 群サイの大きなうねり（走行記事「路面のうねりが大きく高低差も激しい」「ジャンピングスポットあり」）。大きさは [推]
  // 道の高さそのものを変えるので、見た目にも波打って見える。地図上の位置で決めるので、A と B が同じ道を通る所は同じ形になる
  addSwell(k) {
    const o = this.data.origin || { lon: 138.94, lat: 36.71 };
    const ox = (o.lon - 138.94) * 89250, oz = -(o.lat - 36.71) * 110950;
    const sw = (x, z) => 0.40 * noise2(x / 37, z / 37) + 0.45 * noise2(x / 16 + 31, z / 16 + 7) + 0.07 * noise2(x / 7 + 5, z / 7 + 63);
    for (let i = 0; i < this.n; i++) {
      if (this.flag[i]) continue;
      this.py[i] += sw(this.px[i] + ox, this.pz[i] + oz) * k(i);
    }
  }
  // 点 i が、測点の範囲の一覧 [[始まり, 終わり], …] に入っているか
  inRange(L, i) { const m = this.s[i] - this.s[this.startIdx]; for (const [a, b] of L || []) if (m >= a && m < b) return true; return false; }
  // 碓氷峠：路肩にたまった落ち葉の幅（見た目だけ。滑りやすさは変えない）
  leafLook(s, side) { return Math.max(0.05, 0.2 + 0.7 * noise1(s / 23 + side * 41.7 + 1.3) + 0.3 * noise1(s / 6 + side * 19)); }
  zoneAt(s, j) {
    let v = 0;
    for (const z of this.zones) if (s > z[0] && s < z[1]) v = Math.max(v, z[j] * Math.min(1, (s - z[0]) / 25, (z[1] - s) / 25));
    return v;
  }
  // 路肩にたまった落ち葉の帯が、道の端から内側へどこまで来ているか（m）。side: 0 左、1 右
  leafWidth(s, side) {
    return this.circuit ? Math.max(0, 0.45 + 1.7 * noise1(s / 19 + side * 57.3 + 3.1) + 0.5 * noise1(s / 5 + side * 31)) : 0;
  }

  // ---------- 測点（Pt.）：順走のスタートを 0 として、道に沿って測った m。逆走でも同じ場所は同じ番号 ----------
  // ptFlip = データの逆向きを順走とするコース（main.js の COURSES の flip）
  setStations(flip) {
    this.ptFlip = !!flip;
    this.ptS0 = this.s[flip ? Math.min(this.finishIdx, this.n - 26) : this.startIdx];
    this.ptMax = this.loop ? this.lapLen : Math.abs(this.s[flip ? this.startIdx : this.finishIdx] - this.ptS0);
  }
  ptOf(s) {
    const v = this.ptFlip ? this.ptS0 - s : s - this.ptS0;
    return this.loop ? ((v % this.lapLen) + this.lapLen) % this.lapLen : v;
  }
  sOfPt(pt) {
    const s = this.ptFlip ? this.ptS0 - pt : this.ptS0 + pt;
    return this.loop ? ((s % this.lapLen) + this.lapLen) % this.lapLen : s;
  }

  // 走る向き。道の形・凹凸・まわりの物は同じまま、スタートとゴールと「走った距離」だけを逆にする（buildMeshes の前に呼ぶ）
  setReverse(rev) {
    this.reverse = rev;
    if (this.data.pads) { // 施設：短い助走（約12m）から
      this.lineStart = rev ? this.finishIdx : this.startIdx; this.lineFinish = rev ? this.startIdx : this.finishIdx;
      this.spawnIdx = Math.max(2, Math.min(this.n - 3, this.lineStart + (rev ? 6 : -6))); return;
    }
    const swap = rev && !this.loop;
    this.lineStart = swap ? Math.min(this.finishIdx, this.n - 26) : this.startIdx; // 逆走は助走 36m が取れる所をスタートに
    this.lineFinish = swap ? this.startIdx : this.finishIdx;
    this.spawnIdx = rev ? Math.min(this.n - 3, this.lineStart + 18) : Math.max(2, this.lineStart - 18);
  }
  // 道に沿った距離 s → 走る向きに測った距離
  runS(s) { return !this.reverse ? s : this.loop ? this.lapLen - (s % this.lapLen) : this.length - s; }
  guides() { return this.town ? townGuides(this) : this.hwy?.guide ? serviceGuides(this) : this.spurs ? spurGuides(this) : null; } // 案内のパイロンと矢印看板（向きを決めた後に呼ぶ）
  runYawAt(idx) { return this.yawAt(idx) + (this.reverse ? Math.PI : 0); }

  // ---------- 路面の細かい形（実際の道のような、わずかなうねり）----------
  // 地図データには無いので、コース上の位置から決まった乱数で作る（毎回同じ形になる）。
  buildProfile() {
    const n = this.n;
    // カーブの片勾配（内側が低い）。曲率から決め、前後 ±16m でならす。橋の上は 0（構造物の形に合わせるため）
    const k = new Float32Array(n);
    for (let i = 3; i < n - 3; i++) {
      const ax = this.px[i] - this.px[i - 3], az = this.pz[i] - this.pz[i - 3];
      const bx = this.px[i + 3] - this.px[i], bz = this.pz[i + 3] - this.pz[i];
      const la = Math.hypot(ax, az) || 1, lb = Math.hypot(bx, bz) || 1;
      const c = (ax * bz - az * bx) / (la * lb); // 右カーブで正
      k[i] = Math.asin(Math.max(-1, Math.min(1, c))) / ((la + lb) / 2); // 1/R
    }
    this.bank = new Float32Array(n);  // 片勾配（右が下がる = 正）
    this.crown = new Float32Array(n); // 両勾配（中央が高く、両側へ同じ勾配で下がる）
    this.curv = new Float32Array(n); // なめらかにした曲率 1/R（右カーブが正）
    const W = 8;
    for (let i = 0; i < n; i++) {
      let sum = 0, cnt = 0;
      for (let j = Math.max(0, i - W); j <= Math.min(n - 1, i + W); j++) { sum += k[j]; cnt++; }
      this.curv[i] = sum / cnt;
      const k0 = sum / cnt, sm = this.s[i], n01 = (v) => Math.max(0, Math.min(1, 0.5 + v)); // noise1 は ±0.5 くらい
      // カーブ：内側へ下がる片勾配。強さは場所ごとに変える（R=60m で 2〜5%、上限 6%）[推]
      const e0 = Math.max(-EMAX, Math.min(EMAX, k0 * (1.2 + 1.8 * n01(noise1(sm / 230 + 13.3) * 1.5))));
      // 直線とゆるいカーブ：勾配の大きさ 0〜6%（多くは 1〜3%）と、両勾配・片勾配の割合を、道に沿ってなめらかに変える [推]
      const mag = EMAX * n01(noise1(sm / 140 + 88.1) * 1.9 - 0.12) ** 1.25;
      const t = Math.max(-1, Math.min(1, noise1(sm / 170 + 41.7) * 2.1)), calm = Math.max(0, 1 - Math.abs(e0) / 0.035);
      let ow = mag * t * calm; if (ow * k0 < 0) ow *= Math.max(0, 1 - Math.abs(k0) * 250); // カーブと逆の片勾配は、ほぼまっすぐな所だけ
      let e = Math.max(-EMAX, Math.min(EMAX, e0 + ow)), cr = Math.min(EMAX - Math.abs(e), mag * (1 - Math.abs(t)) * calm);
      if (this.hwy) { // 高速道路：車線の全部が左へ 2% 下がり、カーブでは内側へ最大 6% [推]
        const w = Math.min(1, Math.abs(k0) / 0.0006); e = -0.02 * (1 - w) + w * Math.sign(k0) * Math.min(EMAX, 0.01 + Math.abs(k0) * 24); cr = 0; const f = this.hwy.flat; if (f && i < f) e = 0; // 駐車場の中は平ら
      } else if (this.kind[i] === 1) { e = 0; cr = 0.015; } else if (this.kind[i] !== 0) cr = Math.min(cr, 0.02); // 橋・トンネル・洞門は控えめ
      if (!this.loop) { const u = Math.min(1, i / 30, (n - 1 - i) / 30); e *= u; cr = 0.015 + (cr - 0.015) * u; } // コースの始まりと終わり（交差点）はほぼ平ら
      this.crown[i] = cr;
      this.bank[i] = e;
    }
    // すりつけ：前後 10m の平均を2回とり、急に傾きが変わらないようにする
    const M = this.hwy ? 16 : 5; // 高速道路は 前後 32m でゆっくりすりつける
    for (const A of [this.bank, this.crown]) for (let k = 0; k < 2; k++) {
      const B = Float32Array.from(A); let q = 0;
      for (let i = -M; i < n + M; i++) { if (i + M < n) q += B[i + M]; if (i - M - 1 >= 0) q -= B[i - M - 1]; if (i >= 0 && i < n) A[i] = q / (Math.min(n - 1, i + M) - Math.max(0, i - M) + 1); }
    }
    for (let i = 0; i < n && !this.hwy; i++) if (this.kind[i] === 1) { this.bank[i] = 0; this.crown[i] = 0.015; }
    if (this.loop) for (let i = 0; i < 20; i++) { // 周回のつなぎ目：前後がそろった側の値を使う
      this.bank[i] = this.bank[i + this.lapN]; this.crown[i] = this.crown[i + this.lapN]; this.curv[i] = this.curv[i + this.lapN];
      const j = n - 1 - i; this.bank[j] = this.bank[j - this.lapN]; this.crown[j] = this.crown[j - this.lapN]; this.curv[j] = this.curv[j - this.lapN];
    }
    // 橋の前後はなめらかに 0 へ
    for (let i = 0; i < n && !this.hwy; i++) if (this.kind[i] === 1) for (let d = 1; d <= 10; d++) {
      for (const j of [i - d, i + d]) if (j >= 0 && j < n && this.kind[j] !== 1) { this.bank[j] *= Math.min(1, d / 10); this.crown[j] = 0.015 + (this.crown[j] - 0.015) * Math.min(1, d / 10); }
    }
    // マンホール（90m ごとの区切りに 55% の確率で 1 つ）
    this.manholes = new Map();
    // サーキット（this.circuit）：マンホール・水路のこぶ無し。群サイは「路面が荒れて凹凸と段差が多い」ので荒れは一般の道と同じ
    const cells = this.circuit || this.hwy ? 0 : Math.floor((this.loop ? this.lapLen - 20 : this.length) / 90);
    for (let c = 0; c < cells; c++) {
      if (hash(c * 31 + 7) > 0.55) continue;
      const sm = c * 90 + 10 + hash(c * 31 + 11) * 70;
      const i = this.idxAtS(sm);
      if (this.kind[i] !== 0 || this.cover && this.py[i] > 1800) continue; // 乗鞍の山の上にはマンホールなし
      const side = hash(c * 31 + 13);
      const lat = side < 0.4 ? 0 : (side < 0.7 ? -1 : 1) * this.hw[i] * 0.5; // 中央線の上か、車線の中央
      this.manholes.set(c, { s: sm, lat, i });
    }
    // 舗装の補修跡（70m の区切りごとに 0〜3 か所。大きさは3種類）[推]
    //  小：穴を埋めた跡 0.4〜1.2m 角（沈んでいることが多い）
    //  中：片側の車線 長さ 2〜7m
    //  大：道幅いっぱい 長さ 8〜25m（打ちかえた跡、段差は小さい）
    this.patches = new Map();
    const pc = Math.floor((this.loop ? this.lapLen - 20 : this.length) / 70);
    for (let c = 0; c < pc; c++) {
      const cnt = this.hwy ? 0 : Math.floor(hash(c * 53 + 1) * 3.4 + (this.data.hi ? 3 * Math.max(0, this.zoneAt(c * 70 + 35, 2) - 0.3) : 0)), arr = []; // 渋峠：荒れた区間は補修跡も多い
      for (let j = 0; j < cnt; j++) {
        const hh = (k) => hash(c * 53 + j * 977 + k);
        const kind = hh(8) < 0.45 ? 0 : hh(8) < 0.85 ? 1 : 2;
        const len = kind === 0 ? 0.4 + hh(2) * 0.8 : kind === 1 ? 2 + hh(2) * 5 : 8 + hh(2) * 17;
        const s0 = c * 70 + 3 + hh(3) * (64 - len);
        if (kind === 2 && this.data.rings && this.isConc(s0 + len / 2)) continue; // 七曲り：道幅いっぱいの打ちかえは無し（滑り止めの模様を残す）
        const i = this.idxAtS(s0 + len / 2);
        if (this.kind[i] !== 0) continue;
        const hw = this.hw[i];
        let wd, lat;
        if (kind === 2) { wd = hw * 2; lat = 0; }
        else {
          wd = kind === 0 ? 0.4 + hh(5) * 0.8 : 1.4 + hh(5) * 1.4;
          lat = (hh(4) < 0.5 ? -1 : 1) * Math.max(0.1, Math.min(hw - wd / 2 - 0.1, 0.3 + hh(6) * (hw - wd / 2)));
        }
        const h = kind === 0 ? (hh(7) < 0.7 ? -0.010 : 0.006) : kind === 1 ? (hh(7) < 0.6 ? 0.006 : -0.008) : (hh(7) - 0.5) * 0.006;
        arr.push({ s0, len, lat, wd, h, i, kind });
      }
      if (arr.length) this.patches.set(c, arr);
    }
    this.rough = 1; // 路面の荒れの倍率（メニュー）
    // 橋の継ぎ目（伸縮装置）と、その手前の道路の沈下
    this.joints = [];
    for (let i = 1; i < n; i++) if ((this.kind[i] === 1) !== (this.kind[i - 1] === 1)) this.joints.push({ s: this.s[i], bridgeAhead: this.kind[i] === 1 });
  }
  isConc(s) { for (const [a, b] of this.concS) if (s >= a && s < b) return true; return false; }
  isStone(s) { return !!this.town && this.town.stone[Math.min(this.town.N - 1, this.idxAtS(s % this.lapLen))] === 1; }
  idxAtS(sv) {
    let lo = 0, hi = this.n - 1;
    while (hi - lo > 1) { const m = (lo + hi) >> 1; if (this.s[m] < sv) lo = m; else hi = m; }
    return lo;
  }
  // 路面の横の形（両勾配 + 片勾配）。o = 中心からの横の位置（右が正）、i = 番号、t = 次の番号までの割合。中心の高さが 0
  cross(o, i, t = 0) {
    const j = Math.min(this.n - 1, i + 1), b = this.bank[i] + (this.bank[j] - this.bank[i]) * t, c = this.crown[i] + (this.crown[j] - this.crown[i]) * t;
    return -c * (Math.sqrt(o * o + 0.0144) - 0.12) - o * b; // 山の頂は少し丸める
  }
  // 舗装の細かい凹凸（m）。sAl = 道に沿った位置、lat = 横の位置
  roadDetail(sAl, lat, hw) {
    if (this.loop && sAl >= this.lapLen) sAl -= this.lapLen; // 周回のつけ足し部分は1周目と同じ凹凸
    if (this.hwy) { // 高速道路：平らに敷いた舗装。ゆるい波と、橋の継ぎ目（ゴトン）だけ [推]
      let d = this.rough * (0.009 * noise1(sAl / 34 + lat * 0.02) + 0.0035 * noise1(sAl / 11.3 + 17.1 + lat * 0.06) + 0.0012 * noise1(sAl / 3.7 + lat * 0.25 + 5.3) + 0.0005 * noise1(sAl / 1.1 + lat * 0.8 + 2.2));
      for (const j of this.joints) {
        const ds = sAl - j.s; if (Math.abs(ds) > 12) continue;
        if (Math.abs(ds) < 0.25) d += 0.007 * Math.cos(Math.PI * ds / 0.5);
        const off = j.bridgeAhead ? -ds : ds; if (off > 0.25) d -= 0.01 * (1 - off / 12) ** 2;
      }
      return d;
    }
    const R = this.rough * (this.circuit ? 1.25 : 1) * (this.zones.length ? 1 + this.zoneAt(sAl, 2) : 1), K = R * 1.6; // K = 窪み・沈下・補修跡の強さ（旧「多め」をふつうに）
    // 区間ごとの舗装の古さ（0.5 = 新しい舗装 〜 1.6 = 古くて荒れた舗装）[推]
    const age = 1.05 + 1.1 * noise1(sAl / 260 + 7.7);
    const ra = R * age;
    // 長い波のうねり（地盤の動き）。左右で少しずれるので車がゆっくり揺すられる
    let d = ra * (0.016 * noise1(sAl / 27 + lat * 0.04) + 0.009 * noise1(sAl / 11.3 + 17.1 + lat * 0.09) + 0.005 * noise1(sAl / 4.1 + lat * 0.25 + 5.3) + 0.0015 * noise1(sAl / 1.1 + lat * 0.8 + 2.2));
    // 群サイ：左右の高さが入れかわる「ねじれ」。車体が左右に揺すられる [推]
    if (this.circuit) d += R * 0.09 * noise1(sAl / 13 + 77.7) * lat / hw;
    // 舗装の打ちかえの継ぎ目（180m の区画ごとに1か所、高さの差 最大 6mm の段差）
    {
      const blk = Math.floor(sAl / 180), cut = blk * 180 + 20 + hash(blk * 29 + 3) * 140;
      const q = sAl < cut ? blk * 2 : blk * 2 + 1;
      d += (hash(q * 29 + 7) - 0.5) * 0.012 * R;
    }
    // コンクリート舗装：5m ごとの目地（幅 5cm・深さ 4mm）と、版ごとのわずかな段差（±1.5mm）[推]
    if (this.concS.length && this.isConc(sAl)) {
      const sl = Math.floor(sAl / 5), u = sAl - sl * 5, e = Math.min(u, 5 - u);
      d += (hash(sl * 13 + 5) - 0.5) * 0.003 * R;
      if (e < 0.025) d -= 0.004 * R;
      if (this.data.rings) d -= 0.0012 * (0.5 + 0.5 * Math.cos(2 * Math.PI * sAl / 0.25)); // 丸い滑り止めの溝の列（25cm おき）
    }
    // 石敷き：石ごとの高さのばらつき（±1.5mm）と 50cm ごとの目地（深さ 3mm）[推]
    if (this.town && this.isStone(sAl)) {
      const r = Math.floor(sAl / 0.5), u = sAl - r * 0.5, q = Math.floor((lat + (r % 2) * 0.5) / 1.0);
      d += (hash((r * 131 + q * 17 + 9000) | 0) - 0.5) * 0.003 * R - (Math.min(u, 0.5 - u) < 0.012 ? 0.003 * R : 0);
    }
    // 中央の縦の継ぎ目（舗装を半分ずつ敷いた跡、ところどころ 3mm の溝）
    if (noise1(sAl / 90 + 3.3) > 0.1) d -= 0.003 * R * Math.exp(-(lat * lat) / 0.004);
    // 路肩の沈下（端から 1m ほど、1〜5cm 下がる。区間と左右で深さが変わる）[推]
    {
      const e = Math.abs(lat) - (hw - 1.1);
      if (e > 0) {
        const dep = Math.max(0, 0.01 + 0.04 * (0.5 + noise1(sAl / 35 + (lat > 0 ? 9.1 : 3.4)))) * age * K;
        d -= dep * Math.min(1, e / 1.1) ** 2;
      }
    }
    // 道を横切る水路・管の上（250m ごとに 40%、長さ 4m の小さなこぶ、または沈み）
    {
      const cc = Math.floor(sAl / 250);
      if (!this.circuit && hash(cc * 71 + 1) < 0.55) {
        const cs = cc * 250 + 30 + hash(cc * 71 + 2) * 190, u = (sAl - cs) / 2;
        if (Math.abs(u) < 1) d += (hash(cc * 71 + 3) < 0.6 ? 0.025 : -0.03) * K * 0.5 * (1 + Math.cos(Math.PI * u));
      }
    }
    // 補修跡
    {
      const ps = this.patches.get(Math.floor(sAl / 70));
      if (ps) for (const p of ps) if (sAl > p.s0 && sAl < p.s0 + p.len && Math.abs(lat - p.lat) < p.wd / 2) {
        const ein = Math.min(sAl - p.s0, p.s0 + p.len - sAl, p.wd / 2 - Math.abs(lat - p.lat));
        d += p.h * K * Math.min(1, ein / 0.03);
      }
    }
    // ところどころの沈下（長さ 6〜16m、深さ 2〜5cm、片側に寄ることがある）
    const c = Math.floor(sAl / 120);
    for (const cc of [c - 1, c, c + 1]) {
      if (hash(cc * 17 + 3) > 0.62) continue;
      const cs = cc * 120 + hash(cc * 17 + 5) * 120, len = 6 + hash(cc * 17 + 7) * 10;
      const u = Math.abs(sAl - cs) / (len / 2);
      if (u < 1) {
        const tilt = (hash(cc * 17 + 9) - 0.5) * 1.2; // 横の偏り
        d -= age * K * (0.02 + 0.03 * hash(cc * 17 + 11)) * 0.5 * (1 + Math.cos(Math.PI * u)) * Math.max(0.2, 1 + tilt * lat / hw);
      }
    }
    // わだち（車輪がよく通る所がわずかに低い）
    const lane = Math.abs(lat) - hw * 0.5;
    const g = (x) => Math.exp(-(x * x) / 0.08);
    d -= (this.circuit ? 0.014 : 0.007) * ra * (g(lane - 0.75) + g(lane + 0.75));
    // マンホール（ふたは 1.2cm 沈み、まわりの補修跡が少し盛り上がる）
    const m = this.manholes.get(Math.floor((sAl - 10) / 90)) || this.manholes.get(Math.floor(sAl / 90));
    if (m) {
      const r = Math.hypot(sAl - m.s, lat - m.lat);
      if (r < 0.32) d -= 0.012 * Math.min(1, (0.32 - r) / 0.03);
      else if (r < 0.9) d += 0.004 * Math.sin(Math.PI * (r - 0.32) / 0.58);
    }
    // 橋の継ぎ目（鉄の継ぎ目の段差）と手前 12m の沈下
    for (const j of this.joints) {
      const ds = sAl - j.s;
      if (Math.abs(ds) > 14) continue;
      if (Math.abs(ds) < 0.25) d += 0.012 * Math.cos(Math.PI * ds / 0.5);
      const off = j.bridgeAhead ? -ds : ds; // 道路側の距離
      if (off > 0.25 && off < 12) d -= 0.03 * (1 - off / 12) ** 2;
    }
    return d;
  }

  key(x, z) { return Math.floor(x / this.cellSize) * 100003 + Math.floor(z / this.cellSize); }

  setWeather(w) {
    this.weather = w;
    const grip = WEATHER_GRIP[w] || WEATHER_GRIP.clear;
    for (const k in SURFACES) this.surfCache[k] = { ...SURFACES[k], mu: SURFACES[k].mu * grip[k] };
  }

  terrainRawFrom(h, x, z) {
    const T = this.T;
    let fx = (x - T.x0) / T.cell, fz = (z - T.z0) / T.cell;
    fx = clamp(fx, 0, T.nx - 1.001); fz = clamp(fz, 0, T.nz - 1.001);
    const ix = Math.floor(fx), iz = Math.floor(fz), tx = fx - ix, tz = fz - iz;
    const nx = T.nx;
    const a = h[iz * nx + ix], b = h[iz * nx + ix + 1], c = h[(iz + 1) * nx + ix], d = h[(iz + 1) * nx + ix + 1];
    // 三角形分割と同じ補間（見た目と一致させる）
    if (tx + tz <= 1) return a + (b - a) * tx + (c - a) * tz;
    return d + (c - d) * (1 - tx) + (b - d) * (1 - tz);
  }
  terrainRaw(x, z) { return this.terrainRawFrom(this.T.h, x, z); }

  // 印のある点を、元の地形との高さの差で「橋」か「トンネル」に分ける
  classify() {
    // data.kinds = [[始まり, 終わり, 種類], ...]：データの側で種類が決まっているコース（国道406号）。1 橋、2 トンネル、3 洞門
    // 洞門は地面のある普通の道として扱い、印 shed（山側が左なら 1、右なら 2）だけを付ける
    this.shed = new Uint8Array(this.n);
    if (this.data.kinds) {
      this.kind = new Uint8Array(this.n);
      for (const [a, b, k] of this.data.kinds) {
        if (k === 4) { this.shed.fill(3, a, b + 1); continue; } // 道の上だけをおおう雪よけの屋根（七曲り）
        if (k !== 3) { this.kind.fill(k, a, b + 1); continue; }
        let sum = 0; // 左右 15m の地面の高さの差から山側を決める
        for (let i = a; i <= b; i += 4) {
          const dx = this.px[i + 1] - this.px[i - 1], dz = this.pz[i + 1] - this.pz[i - 1], L = Math.hypot(dx, dz) || 1, rx = -dz / L * 15, rz = dx / L * 15;
          sum += this.terrainRawFrom(this.T0, this.px[i] + rx, this.pz[i] + rz) - this.terrainRawFrom(this.T0, this.px[i] - rx, this.pz[i] - rz);
        }
        this.shed.fill(sum > 0 ? 2 : 1, a, b + 1);
      }
      return;
    }
    const kind = new Uint8Array(this.n); // 0 普通、1 橋、2 トンネル
    for (let i = 0; i < this.n; i++) {
      if (!this.flag[i]) continue;
      const g = this.terrainRawFrom(this.T0, this.px[i], this.pz[i]);
      const dy = this.py[i] - g;
      kind[i] = dy > 2.0 ? 1 : dy < -6 ? 2 : 0;
    }
    // 短い切れ端をなくす（前後 6 点の多数決）
    const k2 = Uint8Array.from(kind);
    for (let i = 0; i < this.n; i++) {
      if (!this.flag[i]) continue;
      const cnt = [0, 0, 0];
      for (let j = Math.max(0, i - 6); j <= Math.min(this.n - 1, i + 6); j++) cnt[kind[j]]++;
      k2[i] = cnt.indexOf(Math.max(...cnt));
    }
    // 立体交差：上を通る側の前後 40m を橋にする
    for (let i = 0; i < this.n; i += 2) {
      for (let j = i + 30; j < this.n; j += 2) {
        if (Math.abs(this.px[i] - this.px[j]) > 4 || Math.abs(this.pz[i] - this.pz[j]) > 4) continue;
        const dy = this.py[j] - this.py[i];
        if (Math.abs(dy) < 4) continue;
        const up = dy > 0 ? j : i;
        for (let k = Math.max(0, up - 20); k <= Math.min(this.n - 1, up + 20); k++) k2[k] = 1;
      }
    }
    // トンネルの途中の切れ目（データの地物の継ぎ目、80m 未満）で、山の下にある所はトンネルにつなぐ
    for (let i = 0; i < this.n;) {
      if (k2[i] !== 2) { i++; continue; }
      let j = i; while (j < this.n && k2[j] === 2) j++;
      let e = j; while (e < this.n && k2[e] !== 2) e++;
      if (e < this.n && this.s[e] - this.s[j] < 80) {
        let deep = true;
        for (let k = j; k < e; k++) if (this.py[k] - this.terrainRawFrom(this.T0, this.px[k], this.pz[k]) > -6) { deep = false; break; }
        if (deep) for (let k = j; k < e; k++) k2[k] = 2;
      }
      i = j;
    }
    // 短すぎるトンネル（40m 未満）は切り通しにする
    for (let i = 0; i < this.n;) {
      if (k2[i] !== 2) { i++; continue; }
      let j = i; while (j < this.n && k2[j] === 2) j++;
      if (this.s[Math.min(j, this.n - 1)] - this.s[i] < 40) for (let k = i; k < j; k++) k2[k] = 0;
      i = j;
    }
    this.kind = k2;
  }

  // 周回コースでは、見た目を作る間だけ点の数を1周分にする
  withLap(fn) {
    if (!this.loop) return fn();
    const n = this.n; this.n = this.lapN + 1;
    try { return fn(); } finally { this.n = n; }
  }

  // 最寄りの道路区間。yRef があれば高さの合う区間を選ぶ（立体交差のため）
  nearestRoad(x, z, hint, yRef) {
    if (this.loop && hint && hint._ri >= this.lapN) hint._ri -= this.lapN; // つけ足した所を過ぎたら1周目の番号に戻す
    if (this.loop && this.reverse && hint && hint._ri < 13) hint._ri += this.lapN; // 逆走：1周目の最初の手前は、つけ足した所で続きを探す
    let best = 1e18, bi = -1, bt = 0;
    const hasY = yRef !== undefined && yRef !== null;
    const test = (i) => {
      if (i < 0 || i >= this.n - 1) return;
      const ax = this.px[i], az = this.pz[i], bx = this.px[i + 1], bz = this.pz[i + 1];
      const dx = bx - ax, dz = bz - az;
      const L2 = dx * dx + dz * dz || 1e-9;
      let t = ((x - ax) * dx + (z - az) * dz) / L2;
      t = clamp(t, 0, 1);
      const qx = ax + dx * t - x, qz = az + dz * t - z;
      let d2 = qx * qx + qz * qz;
      if (hasY) {
        const ry = this.py[i] + (this.py[i + 1] - this.py[i]) * t;
        const dy = ry - yRef;
        if (dy > 3 || dy < -8) d2 += 1e6; // 高さが合わない区間は使わない
      }
      if (d2 < best) { best = d2; bi = i; bt = t; }
    };
    let usedHint = false;
    if (hint && hint._ri !== undefined) {
      const h = hint._ri, K = hint._near; let done = false;
      // 前に調べた場所の近くなら、その時に近かった区間だけを調べる（v0.127、計算を減らすため。答えは全部調べた時と1桁も変わらない）
      //   控えていない区間は、控えた時に R より遠かった。そこから e 動いただけなら、今も R - e より遠い ＝ それより近い答えが出れば、それがいちばん近い
      if (K && K.c === this && h - K.h <= 4 && K.h - h <= 4) {
        const ex = x - K.x, ez = z - K.z, lim = K.R - Math.sqrt(ex * ex + ez * ez) - 1e-6;
        if (lim > 0) { const L = K.L; for (let j = 0; j < K.n; j++) { const i = L[j]; if (i >= h - 12 && i <= h + 12) test(i); } if (best < lim * lim) done = true; else { best = 1e18; bi = -1; bt = 0; } }
      }
      if (!done) { for (let i = h - 12; i <= h + 12; i++) test(i); if (best < 625) this.keepNear(hint, h, x, z); }
      usedHint = !(best > 25 * 25 || bi <= h - 12 || bi >= h + 11);
    }
    if (!usedHint) {
      const cx = Math.floor(x / this.cellSize), cz = Math.floor(z / this.cellSize);
      for (let gx = cx - 1; gx <= cx + 1; gx++) for (let gz = cz - 1; gz <= cz + 1; gz++) {
        const arr = this.grid.get(gx * 100003 + gz);
        if (arr) for (const i of arr) test(i);
      }
    }
    if (bi < 0 || best >= 1e6) return null;
    if (hint) hint._ri = bi;
    const ax = this.px[bi], az = this.pz[bi], bx = this.px[bi + 1], bz = this.pz[bi + 1];
    const dx = bx - ax, dz = bz - az, L = Math.hypot(dx, dz) || 1e-9;
    // 右方向 = 進行方向 × 上 = (-dz, dx)/L
    const rx = -dz / L, rz = dx / L;
    const lat = (x - (ax + dx * bt)) * rx + (z - (az + dz * bt)) * rz;
    return {
      i: bi, t: bt, d: Math.sqrt(best), lat,
      y: this.py[bi] + (this.py[bi + 1] - this.py[bi]) * bt,
      hw: this.hw[bi] + (this.hw[bi + 1] - this.hw[bi]) * bt,
      s: this.s[bi] + L * bt, kind: Math.max(this.kind[bi], this.kind[bi + 1]),
    };
  }

  // 今の場所の近くの区間を控える。次からの nearestRoad は、ここに控えた区間だけを調べる
  keepNear(hint, h, x, z) {
    const K = hint._near ||= { L: new Int32Array(33), D: new Float64Array(33) }, px = this.px, pz = this.pz, i0 = Math.max(0, h - 16), i1 = Math.min(this.n - 2, h + 16); let m = 1e18;
    for (let i = i0; i <= i1; i++) {
      const ax = px[i], az = pz[i], dx = px[i + 1] - ax, dz = pz[i + 1] - az, t = clamp(((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz || 1e-9), 0, 1), qx = ax + dx * t - x, qz = az + dz * t - z, d = Math.sqrt(qx * qx + qz * qz);
      K.D[i - i0] = d; if (d < m) m = d;
    }
    K.c = this; K.h = h; K.x = x; K.z = z; K.R = m + 2.5; K.n = 0;
    for (let i = i0; i <= i1; i++) if (K.D[i - i0] <= K.R) K.L[K.n++] = i;
  }

  // 待避所・駐車場（data.apron = [左 0／右 1, 舗装 0／砂利 1, 測点, 幅, 測点, 幅, …]。幅は道の端から外へ m、間は直線でつなぐ）。車が走れる面になる
  setApron() {
    const L = this.data.apron; if (!L) return;
    const n = this.n, s0 = this.s[this.startIdx];
    this.apron = [new Float32Array(n), new Float32Array(n)]; this.apronK = [new Uint8Array(n), new Uint8Array(n)];
    for (const [sd, k, ...q] of L) for (let i = 0; i < n; i++) {
      const s = this.s[i] - s0;
      for (let j = 0; j + 3 < q.length; j += 2) if (s >= q[j] && s < q[j + 2]) { const w = q[j + 1] + (q[j + 3] - q[j + 1]) * (s - q[j]) / (q[j + 2] - q[j]); if (w > this.apron[sd][i]) { this.apron[sd][i] = w; this.apronK[sd][i] = k; } }
    }
  }
  // 道の端から外へ、待避所・駐車場が何 m 続いているか
  apronAt(i, t, lat) { if (!this.apron) return 0; const a = this.apron[lat > 0 ? 1 : 0]; return a[i] + (a[Math.min(this.n - 1, i + 1)] - a[i]) * t; }

  // 高さだけ（法線計算用）
  heightAt(x, z, hint, yRef) {
    const r = this.nearestRoad(x, z, hint, yRef);
    const q = this._q;
    if (r) {
      const hw = r.hw, ad = r.d;
      q.idx = r.i; q.lat = r.lat; q.d = ad; q.sAlong = r.s; q.hw = hw;
      const bridge = r.kind === 1;
      const ct = clamp((r.s - this.s[r.i]) / Math.max(1e-3, this.s[r.i + 1] - this.s[r.i]), 0, 1);
      if (ad <= hw) {
        q.h = r.y + this.cross(r.lat, r.i, ct);
        q.surfKey = this.circuit && !bridge && hw - ad < this.leafWidth(r.s, r.lat > 0 ? 1 : 0) ? 'leaves' : this.concS.length && !bridge && this.isConc(r.s) ? 'concrete' : this.town && this.town.stone[r.i % this.town.N] ? 'stone' : 'asphalt';
        return q;
      }
      if (this.mates?.length) for (const m of this.mates) { // となりの道の舗装の上
        const e = m.nearestRoad(x, z, null, yRef); if (!e || e.d > e.hw || Math.abs(e.y - (yRef ?? r.y)) > 3) continue;
        q.h = e.y + m.cross(e.lat, e.i, clamp((e.s - m.s[e.i]) / Math.max(1e-3, m.s[e.i + 1] - m.s[e.i]), 0, 1)); q.surfKey = 'asphalt'; return q;
      }
      if (bridge) {
        // 橋：欄干の下までは路面、その外は地形（落ちる）
        if (ad <= hw + 0.5) { q.h = this.hwy ? r.y + this.cross(Math.sign(r.lat) * hw, r.i, ct) : r.y - CROWN; q.surfKey = 'asphalt'; return q; }
        q.h = this.terrainRaw(x, z); q.surfKey = 'grass'; return q;
      }
      const tr = this.terrainRaw(x, z);
      const ap = this.apronAt(r.i, ct, r.lat);
      if (ap > 0 && ad < hw + ap + this.shoulder) {
        const y0 = r.y + this.cross(Math.sign(r.lat) * hw, r.i, ct), u = Math.max(0, (ad - hw - ap) / this.shoulder);
        q.h = y0 + (tr - y0) * u * u * 0.3; q.surfKey = (u > 0 && !this.data.pave) || this.apronK[r.lat > 0 ? 1 : 0][r.i] ? 'gravel' : 'asphalt'; return q;
      }
      if (this.town) { townGround(this, x, z, r, ct, tr, q); return q; }
      if (this.spurs && spurAt(this, x, z, tr, q)) return q;
      if (ad <= hw + this.shoulder) {
        const u = (ad - hw) / this.shoulder;
        const edgeY = r.y + this.cross(Math.sign(r.lat) * hw, r.i, ct);
        q.h = edgeY + (tr - edgeY) * u * u * 0.3;
        q.surfKey = this.data.pave ? 'asphalt' : 'gravel'; // 国道406号の路肩は舗装（yas 2026-12-31）
        return q;
      }
      q.h = tr; q.surfKey = 'grass';
      return q;
    }
    q.h = this.terrainRaw(x, z); q.surfKey = 'grass'; q.d = 1e9; q.hw = 0;
    if (this.spurs) spurAt(this, x, z, q.h, q); // 枝道の奥は、コースから離れて「道なし」と判定される
    return q;
  }

  ground(x, z, hint) {
    const o = this._out;
    const e = 0.25;
    const yRef = hint && hint._y !== undefined ? hint._y : undefined;
    const c = this.heightAt(x, z, hint, yRef);
    const h0 = c.h, sk = c.surfKey, idx = c.idx, lat = c.lat, sAl = c.sAlong, onRoad = c.d <= c.hw;
    const hx1 = this.heightAt(x + e, z, hint, yRef).h, hx0 = this.heightAt(x - e, z, hint, yRef).h;
    const hz1 = this.heightAt(x, z + e, hint, yRef).h, hz0 = this.heightAt(x, z - e, hint, yRef).h;
    let nx = -(hx1 - hx0) / (2 * e), nz = -(hz1 - hz0) / (2 * e), ny = 1;
    // 橋の端などの段差で法線が寝すぎないように
    const L = Math.hypot(nx, ny, nz); nx /= L; ny /= L; nz /= L;
    o.h = h0; o.nx = nx; o.ny = ny; o.nz = nz;
    o.surf = this.surfCache[sk];
    o.onRoad = onRoad; o.idx = idx; o.lat = lat; o.s = sAl;
    // 細かい凹凸：道路は進行方向の位置で、その他は場所で決める
    const amp = SURFACES[sk].bumpAmp;
    if (sk === 'asphalt' || sk === 'leaves' || sk === 'concrete' || sk === 'stone') {
      o.bump = amp * (noise1(sAl * 0.35) * 1.2 + noise1(sAl * 1.7 + lat * 0.8) * 0.5 + noise2(sAl * 4, lat * 4) * 0.25);
      if (onRoad) o.bump += this.roadDetail(sAl, lat, c.hw);
    } else {
      o.bump = amp * (noise2(x * 0.9, z * 0.9) + noise2(x * 3.1, z * 3.1) * 0.5);
    }
    return o;
  }

  // 一番近い橋までの点の数（8以上は 8）
  // トンネルまでの点の数（0 = 中、9 = 近くに無い）
  tunnelDist(i) { for (let k = 0; k < 9; k++) if (this.kind[i - k] === 2 || this.kind[i + k] === 2) return k; return 9; }
  bridgeDist(i) { for (let d = 1; d < 8; d++) if (this.kind[i + d] === 1 || this.kind[i - d] === 1) return d - 1; return 8; }

  // 橋の欄干（車が落ちないように押し戻す）。戻り値: 押し戻す向きと量
  barrier(x, z, hint, yRef) {
    const r = this.nearestRoad(x, z, hint, yRef);
    if (!r) return null;
    if (this.mates?.length > 1 && r.d > r.hw && this.noEdge[r.lat > 0 ? 1 : 0][r.i]) { // 仕切りのない所を越えて、となりの道にいる：その道の柵に当たる
      let best = null; for (const m of this.mates) { const e = m.nearestRoad(x, z, null, yRef); if (e && Math.abs(e.y - (yRef ?? r.y)) < 3 && (!best || e.d - e.hw < best[1])) best = [m, e.d - e.hw]; }
      return best && best[1] > 0 && best[1] < r.d - r.hw ? best[0].barrier(x, z, null, yRef) : null;
    }
    // トンネル：監査廊の縁石か壁。手前16mから、なめらかに寄せる（v0.92。前は壁をすり抜けられた）
    const td = r.kind === 1 ? 9 : this.tunnelDist(r.i);
    if (td < 9 && r.kind !== 1) {
      const over = r.d - (r.hw + TUNNEL_SIDE + td * 0.16);
      if (over > 0 && over <= 1.5 && !(yRef !== undefined && yRef > r.y + 4)) {
        const i = r.i, dx = this.px[i + 1] - this.px[i], dz = this.pz[i + 1] - this.pz[i], L = Math.hypot(dx, dz) || 1, s = r.lat > 0 ? -1 : 1;
        return { pen: over, nx: s * (-dz / L), nz: s * (dx / L) };
      }
      if (r.kind === 2) return null;
    }
    if (r.kind === 0 && this.rail) {
      // ガードレールと擁壁
      const side = r.lat > 0 ? 1 : 0;
      let lim = null, top = 0;
      if (this.shed[r.i] && this.shed[r.i] !== 3) { lim = r.hw + 0.95; top = 5; } // 洞門の壁と柱
      else if (this.rail[side][r.i]) { lim = r.hw + 0.5; top = 1.0; }
      else if (this.wallH[side][r.i] > 0) { lim = r.hw + this.shoulder; top = this.wallH[side][r.i]; }
      else if (this.fence && this.fence[side][r.i]) { lim = r.hw + (this.foff ? this.foff[side][r.i] : this.shoulder) + 0.05; top = 1.5; }
      if (lim === null && this.data.walk) { const m = r.s - this.s[this.startIdx]; for (const [a, b, sd, w] of this.data.walk) if (sd === side && m >= a && m < b) { lim = r.hw + w + 0.1; top = 1; } if (lim !== null && r.d > lim && this.spurs?.some((p) => (p.sg > 0) === (side === 1) && Math.abs(this.s[p.i] - r.s) < p.w / 2 + 2)) return null; } // 浅川：歩道の外の柵
      if (lim === null) return null;
      // 橋の手前15mで、橋の欄干の位置までなめらかに寄せる（急に0.35m内側へ変わると、こすっていた車がはね上げられて転ぶ）
      const bd = this.bridgeDist(r.i);
      if (bd < 8) lim = Math.min(lim, r.hw + 0.15 + (lim - r.hw - 0.15) * bd / 8);
      const over = r.d - lim;
      if (over <= 0 || over > 1.5) return null;
      if (yRef !== undefined && yRef > r.y + top) return null;
      const i = r.i;
      const dx = this.px[i + 1] - this.px[i], dz = this.pz[i + 1] - this.pz[i], L = Math.hypot(dx, dz) || 1;
      const s = r.lat > 0 ? -1 : 1;
      return { pen: over, nx: s * (-dz / L), nz: s * (dx / L) };
    }
    if (r.kind !== 1) return null;
    if (this.noEdge && this.noEdge[r.lat > 0 ? 1 : 0][r.i]) return null;
    const over = r.d - (r.hw + 0.15);
    if (over <= 0 || over > 1.5) return null;
    if (yRef !== undefined && yRef > r.y + 0.9) return null; // 欄干より上
    const i = r.i;
    const dx = this.px[i + 1] - this.px[i], dz = this.pz[i + 1] - this.pz[i], L = Math.hypot(dx, dz) || 1;
    const s = r.lat > 0 ? -1 : 1; // 内側へ
    return { pen: over, nx: s * (-dz / L), nz: s * (dx / L) };
  }

  // 地形を道路に合わせて切り盛りする。橋の所は盛らずに削るだけ、トンネルの所は地形をそのまま残す
  // 横断勾配で道の端が中央より下がる分（10cm までは元のすき間に収まる）
  edgeDrop(i) { return Math.max(0, (Math.abs(this.bank[i]) + this.crown[i]) * this.hw[i] - 0.1); }
  conformTerrain() {
    const T = this.T, roads = [this, ...this.mates || []]; // 高速道路は、上り・下りの両方に合わせる
    const blend = 16;
    const pad = 9; // 地形のマス目（12m）の三角形が路面にかぶらないよう、道の外 9m までは道の高さにそろえる
    for (let iz = 0; iz < T.nz; iz++) for (let ix = 0; ix < T.nx; ix++) {
      const x = T.x0 + ix * T.cell, z = T.z0 + iz * T.cell;
      const k = iz * T.nx + ix;
      const cx = Math.floor(x / this.cellSize), cz = Math.floor(z / this.cellSize);
      const h = T.h[k];
      let bestW = 1, bestH = h, cutTo = Infinity, dTun = Infinity, dNorm = Infinity, tunTop = -Infinity, nearRoad = Infinity, nearD = Infinity, nearY = 0, bestD = Infinity, deck = false;
      const cand = [];
      for (const R of roads) for (let gx = cx - 2; gx <= cx + 2; gx++) for (let gz = cz - 2; gz <= cz + 2; gz++) {
        const arr = R.grid.get(gx * 100003 + gz), dam = R.data.noPier || [];
        if (!arr) continue;
        for (const i of arr) {
          const ax = R.px[i], az = R.pz[i], bx = R.px[i + 1], bz = R.pz[i + 1];
          const dx = bx - ax, dz = bz - az, L2 = dx * dx + dz * dz || 1e-9;
          const tRaw = ((x - ax) * dx + (z - az) * dz) / L2, t = clamp(tRaw, 0, 1);
          const d = Math.hypot(ax + dx * t - x, az + dz * t - z);
          const ry = R.py[i] + (R.py[i + 1] - R.py[i]) * t - 0.25 - R.edgeDrop(i);
          const edge = R.hw[i] + R.shoulder + (R.apron ? R.apronAt(i, t, dx * (z - az) - dz * (x - ax)) : 0);
          const kind = R.kind[i];
          if (kind === 2) {
            dTun = Math.min(dTun, d);
            if (d < edge + 4) tunTop = Math.max(tunTop, ry + 7.5); // トンネルの上は土をかぶせる
            continue;
          }
          if (kind === 0) { dNorm = Math.min(dNorm, d); nearRoad = Math.min(nearRoad, d - edge); }
          if (kind === 1 && dam.some(([a, b]) => i >= a && i <= b)) { if (d < edge + 1) cutTo = Math.min(cutTo, ry - 1.5); continue; } // ダムの堤の上の道：まわりの地形はデータの側で作ってある
          if (kind === 1 && this.hwy && d < edge + 3 && tRaw >= 0 && tRaw <= 1) deck = true;
          if (kind === 1) { if (d < edge + 30) cutTo = Math.min(cutTo, ry - 1.5 - Math.max(0, d - edge - 2) * 0.6); continue; }
          if (d < edge + pad && tRaw >= 0 && tRaw <= 1) cand.push(ry); // 真横に当たる区間だけ（坂の後ろ側の低い点は数えない）
          if (d < nearD) { nearD = d; nearY = ry; }
          if (d > edge + pad + blend) continue;
          const u = clamp((d - edge - pad) / blend, 0, 1);
          const w = u * u * (3 - 2 * u); // 0 = 道路に合わせる、1 = 元の地形
          if (w < bestW || (w === bestW && d < bestD)) { bestW = w; bestH = ry; bestD = d; } // 同じなら近い方の道
        }
      }
      const onRoad = nearRoad < pad; // 普通の道のすぐ脇（トンネルの口の外など）は道を優先する
      let nh = (dTun < dNorm && !onRoad) ? h : bestH + (h - bestH) * bestW;
      // 近くの道（ヘアピンの別の脚など高さの違う道は除く）の一番低い所より少し下げる
      let lowH = Infinity;
      for (const y of cand) if (y > nearY - 1.5 && y < lowH) lowH = y;
      if (nh > lowH - 0.35) nh = lowH - 0.35; // 坂やカーブで三角形が路面より上に出ないよう少し下げる
      if (nh > cutTo) nh = cutTo;
      if (nh < tunTop && !onRoad && !deck) nh = tunTop; // deck：口のすぐ手前が橋の時、橋の上まで土を盛らない（盛ると、とがった山が口をふさぐ。v0.145.1）
      T.h[k] = nh;
    }
    // 仕上げ：つづら折りで高さの違う道どうしが近い所など、まだ路面より上に出ている三角形の角を下げる
    for (let it = 0; it < 6; it++) {
      let bad = 0;
      for (const R of roads) for (let i = 1; i < R.n - 1; i++) {
        if (R.kind[i] !== 0) continue;
        const ya = R.yawAt(i), cs = Math.cos(ya), sn = Math.sin(ya), e = R.hw[i] + R.shoulder, dr = R.edgeDrop(i);
        for (let o = -e; o <= e; o += e / 5) {
          const x = R.px[i] + cs * o, z = R.pz[i] - sn * o, ex = R.terrainRaw(x, z) - R.py[i] - R.cross(clamp(o, -R.hw[i], R.hw[i]), i) + 0.1;
          if (ex <= 0) continue;
          bad++;
          const fx = clamp((x - T.x0) / T.cell, 0, T.nx - 1.001), fz = clamp((z - T.z0) / T.cell, 0, T.nz - 1.001), ix = Math.floor(fx), iz = Math.floor(fz), tx = fx - ix, tz = fz - iz, k = iz * T.nx + ix;
          const w = tx + tz <= 1 ? [[k, 1 - tx - tz], [k + 1, tx], [k + T.nx, tz]] : [[k + T.nx + 1, tx + tz - 1], [k + T.nx, 1 - tx], [k + 1, 1 - tz]];
          // 路面より高い角だけを、重みに応じて下げる
          const up = w.filter(([q]) => T.h[q] > R.py[i] - 0.35 - dr), W = up.reduce((q, [, v]) => q + v * v, 0);
          if (W > 1e-6) for (const [q, v] of up) T.h[q] = Math.max(T.h[q] - (ex + 0.05) * v / W, R.py[i] - 0.4 - dr);
        }
      }
      if (!bad) break;
    }
  }

  // ---------- 見た目 ----------
  buildMeshes(scene) { return this.withLap(() => this._buildMeshes(scene)); }
  _buildMeshes(scene) {
    if (this.pads) return buildPads(this, scene);
    const group = new THREE.Group(), put = (name, o) => { o.name ||= name; group.add(o); }; // 名前は、描く量を種類ごとに調べる時に使う（tools/draw_parts.mjs）
    put('地形', this.buildTerrainMesh());
    if (this.data.far) put('遠くの山', this.buildFarMesh());
    for (const c of [this, ...this.mates || []]) { // 高速道路は、反対側の車線と、つながる道も描く
      if (c !== this) { c.lowDetail = this.lowDetail; c.anisotropy = this.anisotropy; c.holes = this.holes; }
      put('路面', c.buildRoadMesh()); put('白線', c.buildLines()); put('橋・トンネル', c.buildStructures());
    }
    if (this.data.bld && this.data.bld.length) put('建物', this.buildBuildings());
    if (this.data.side && this.data.side.length) put('横道', this.buildSideRoads());
    if (this.town) put('街なか', buildTown(this));
    put('木', this.buildTrees());
    put('景色の目印', buildScenery(this));
    put('門', this.buildMarkers());
    put('測点の札', this.stationSigns = buildStations(this));
    put('道ばたの物', buildRoadside(this, this.anisotropy || 8));
    if (this.hwy) put('高速道路', buildHighway(this));
    scene.add(group);
    this.group = group;
    if (this.lowDetail) {
      lighten(this);
      // 山の陰で見えない物を隠す（unseen.js）。区画ごとの物だけ登録する
      const U = this.unseen = new Unseen(this); group.traverse((o) => { if (o.isMesh && (o.material === this.terrainMat || o.material === this.farMat)) this.plainCells.push(o); });
      for (const m of this.plainCells) U.add(m, boxOf(m), m.material !== this.terrainMat && m.material !== this.farMat);
      for (const { m } of this.lightCells) U.add(m, boxOf(m), true);
      for (const t of this.treeCells) U.add(t, t.box, true); bundle(this); smallLeft(this, boxOf); this.tubes = new Tubes(this); // 同じ塗り方の物を1つにまとめて、見える範囲だけ描く
    }
    return group;
  }

  // トンネルの所は地形に穴をあける
  inTunnel(x, z) {
    const r = this.nearestRoad(x, z, null);
    return r && r.kind === 2 && r.d < r.hw + 2;
  }

  // いちばん近い道（高速道路は、反対側の車線も含める）
  roadAt(x, z) {
    let a = this.nearestRoad(x, z, null);
    for (const m of this.mates || []) { const b = m.nearestRoad(x, z, null); if (b && !(a && a.d - a.hw <= b.d - b.hw)) a = { ...b, mate: true }; }
    return a;
  }

  buildTerrainMesh() {
    const T = this.T;
    const geo = new THREE.BufferGeometry();
    const pos = [], col = [];
    const c1 = new THREE.Color(0x7c9a58), c2 = new THREE.Color(0x4a6a3c), c3 = new THREE.Color(0x8a8064), c = new THREE.Color();
    const cForest = new THREE.Color(0x34492c), cField = new THREE.Color(0x9aab62), cLeaf = new THREE.Color(0x6b5638), cSlope = new THREE.Color(0x66683c), cBush = new THREE.Color(0x587040) /* 浅川：急な斜面も草と低い木の緑（写真） */, cMeadow = new THREE.Color(0x9fae5c), cTown = new THREE.Color(0x8e8b84), cStone = new THREE.Color(0xb3ab9a);
    let hmin = 1e9, hmax = -1e9;
    for (const v of T.h) { hmin = Math.min(hmin, v); hmax = Math.max(hmax, v); }
    // iPhone：道から離れた区画（192m角）は、24m・48m の粗い面にする（区画のふちは細かいままにして、すき間を作らない）
    const holes = this.holes = []; // 描かなかったマス（トンネルの入口のすき間。奥が見えるので unseen.js が使う）
    const B = 16, level = levels(this, T, B, this.cover ? [[100, 2], [300, 4]] : [[120, 2], [600, 4]]), land = this.lowDetail ? new Land(T) : null;
    const TB = new Map(), none = [], thinAt = (x, z) => TB.get(Math.floor(x / 100) * 100000 + Math.floor(z / 100)) || none; // 木を減らした所は数百か所あるので、100m のマスに分けて探す
    for (const q of this.data.thin || []) for (let i = Math.floor((q[0] - q[2]) / 100); i <= Math.floor((q[0] + q[2]) / 100); i++) for (let j = Math.floor((q[1] - q[2]) / 100); j <= Math.floor((q[1] + q[2]) / 100); j++) { const k = i * 100000 + j; if (TB.has(k)) TB.get(k).push(q); else TB.set(k, [q]); }
    for (let iz = 0; iz < T.nz - 1; iz++) for (let ix = 0; ix < T.nx - 1; ix++) {
      const lv = level(ix, iz), big = lv > 1; if (big && (iz % lv || ix % lv)) continue;
      const x0 = T.x0 + ix * T.cell, z0 = T.z0 + iz * T.cell, x1 = x0 + T.cell, z1 = z0 + T.cell;
      const a = T.h[iz * T.nx + ix], b = T.h[iz * T.nx + ix + 1], cc = T.h[(iz + 1) * T.nx + ix], d = T.h[(iz + 1) * T.nx + ix + 1];
      const tri = (p, salt) => {
        // トンネルの中に入り込む地形は描かない（入口付近）
        const cxm = (p[0] + p[3] + p[6]) / 3, czm = (p[2] + p[5] + p[8]) / 3, cym = Math.min(p[1], p[4], p[7]);
        const rt = this.roadAt(cxm, czm);
        if (rt && rt.kind === 2 && rt.d < rt.hw + 8 && cym < rt.y + 7) { holes.push(ix, iz); return; }
        if (this.hwy && rt && rt.kind !== 2 && rt.d < rt.hw + 8 && Math.max(p[1], p[4], p[7]) > rt.y + 1 && [0, 3, 6].some((k) => { const e = this.roadAt(p[k], p[k + 2]); return e && e.kind === 2 && e.d < e.hw + 9; })) { holes.push(ix, iz); return; } // 坑口の上から手前の道へ下りてくる大きな面（道幅が広いと口をふさぐ）
        // 傾きと高さで色を変える（平らな所は明るい緑、急な所は茶色）
        const ux = p[3] - p[0], uy = p[4] - p[1], uz = p[5] - p[2], vx = p[6] - p[0], vy = p[7] - p[1], vz = p[8] - p[2];
        const ny = Math.abs(uz * vx - ux * vz) / Math.hypot(uy * vz - uz * vy, uz * vx - ux * vz, ux * vy - uy * vx);
        const hh = (p[1] + p[4] + p[7]) / 3;
        const t = (hh - hmin) / Math.max(1, hmax - hmin);
        c.copy(c1).lerp(c2, Math.min(1, t * 1.3));
        const vg = this.vegAt(cxm, czm);
        if (vg === 1 || vg === 2) c.lerp(cForest, 0.55); // 森の地面は暗く
        else if (vg === 3) c.lerp(cField, 0.5); // 田畑は明るい黄緑
        else if (vg === 4 && this.data.meadow) c.lerp(cMeadow, 0.72); // 高原の草原（ビーナスライン）
        for (const [sx, sz, sr] of [...(this.data.sacred || []), ...(this.data.yard || [])]) if ((cxm - sx) ** 2 + (czm - sz) ** 2 < sr * sr) c.lerp(cStone, 0.7); // 境内は石敷き・砂利
        for (const [sx, sz, sr] of thinAt(cxm, czm)) if ((cxm - sx) ** 2 + (czm - sz) ** 2 < sr * sr) { c.lerp(cField, 0.45); break; } // 木を減らした所は明るい草地
        if (this.data.look) { // 碓氷峠：林の地面は落ち葉の茶色、めがね橋の足もとは明るい草の斜面
          if (rt && rt.d < (this.data.look.tall ? 34 : 70) && (vg === 1 || vg === 2)) c.lerp(cLeaf, 0.5); else if (this.data.look.tall && vg < 3) c.lerp(cForest, 0.55); // 梓川：道から離れた山は、木におおわれた濃い緑
          for (const [sx, sz, sr] of this.data.look.grassy || []) if ((cxm - sx) ** 2 + (czm - sz) ** 2 < sr * sr) c.copy(cField).multiplyScalar(1.3);
        }
        const tn = this.townAt(cxm, czm), kv = this.cover ? this.cover(cxm, czm) : 0;
        if (tn >= 12) c.lerp(cTown, Math.min(0.75, (tn - 12) / 30 + 0.4)); // 街の地面は灰色（舗装・砂利）
        if (ny < 0.8 && !(this.data.look?.tall && !(rt && rt.d < 34))) c.lerp(this.data.asa ? cBush : this.data.look ? cSlope : c3, clamp((0.8 - ny) * 3, 0, 1));
        if (kv) c.setHex(COVER[kv]);
        if (this.town) { const q = groundColor(this, x0 + 1, z0 + 1); if (q !== null) c.setHex(q); } // 航空写真から読んだ色
        c.multiplyScalar(0.94 + hash((ix * 7919 + iz * 104729 + salt) | 0) * 0.1);
        if (land) return land.add(ix, iz, lv, p, c);
        for (let k = 0; k < 9; k++) pos.push(p[k]);
        for (let k = 0; k < 3; k++) col.push(c.r, c.g, c.b);
      };
      if (big) { fan(ix, iz, B, (i, j) => [T.x0 + i * T.cell, T.h[j * T.nx + i], T.z0 + j * T.cell], lv).forEach(tri); continue; }
      tri([x0, a, z0, x0, cc, z1, x1, b, z0], 1);
      tri([x1, d, z1, x1, b, z0, x0, cc, z1], 2);
    }
    const mat = new THREE.MeshLambertMaterial({ vertexColors: !land, flatShading: true });
    this.terrainMat = seasonal(mat, 'ground'); if (land) return land.build(mat, 384, true);
    geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    geo.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
    geo.computeVertexNormals();
    return splitMesh(geo, mat, 800, true); // 見えている区画だけ描く
  }

  // 遠くの山（粗い地形）。詳しい地形の範囲は抜く
  buildFarMesh() {
    const F = this.data.far, T = this.T;
    const ix0 = T.x0 + T.cell, ix1 = T.x0 + (T.nx - 2) * T.cell, iz0 = T.z0 + T.cell, iz1 = T.z0 + (T.nz - 2) * T.cell;
    const pos = [], col = [];
    const c = new THREE.Color(), cLow = new THREE.Color(0x6d8a52), cMid = new THREE.Color(0x4d6640), cRock = new THREE.Color(0x7d7668), cSnow = new THREE.Color(0xe8ecef);
    const H = (ix, iz) => F.h[iz * F.nx + ix] - 4;
    // iPhone：遠い山ほど大きな面にする（4km の120mは約9画素、9km の240mは約8画素）
    const FB = 16, level = levels(this, F, FB, this.cover ? [[2200, 2], [6000, 4]] : [[4000, 2], [9000, 4]]), land = this.lowDetail ? new Land(F) : null;
    for (let iz = 0; iz < F.nz - 1; iz++) for (let ix = 0; ix < F.nx - 1; ix++) {
      const lv = level(ix, iz), big = lv > 1; if (big && (ix % lv || iz % lv)) continue;
      const x0 = F.x0 + ix * F.cell, z0 = F.z0 + iz * F.cell, x1 = x0 + F.cell, z1 = z0 + F.cell;
      if (x0 >= ix0 && x1 <= ix1 && z0 >= iz0 && z1 <= iz1) continue;
      const a = H(ix, iz), b = H(ix + 1, iz), cc = H(ix, iz + 1), d = H(ix + 1, iz + 1);
      const V = (i, j) => [F.x0 + i * F.cell, H(i, j), F.z0 + j * F.cell];
      for (const p of big ? fan(ix, iz, FB, V, lv) : [[x0, a, z0, x0, cc, z1, x1, b, z0], [x1, d, z1, x1, b, z0, x0, cc, z1]]) {
        const hh = (p[1] + p[4] + p[7]) / 3;
        if (hh < 700) c.copy(cLow); else if (hh < 1500) c.copy(cLow).lerp(cMid, (hh - 700) / 800);
        else if (this.cover && hh >= 2350) c.copy(cLow).lerp(cMid, 0.6).lerp(cRock, clamp((hh - 2560) / 260, 0, 1)); // 乗鞍：ハイマツの緑から、頂上の岩へ
        else if (this.data.alpine && hh < 2450) c.copy(cMid).lerp(cLow, clamp((hh - 1900) / 400, 0, 0.6)); // 渋峠のまわりは、2300m の頂上まで森とササ原
        else if (this.data.meadow && hh < 1950) c.copy(cMid).lerp(cLow, (hh - 1500) / 450 * 0.8); // 霧ヶ峰のまわりは高い所も草原
        else if (hh < 1900) c.copy(cMid).lerp(cRock, (hh - 1500) / 400); else c.copy(cRock).lerp(cSnow, Math.min(1, (hh - 1900) / 250));
        c.multiplyScalar(0.95 + hash(ix * 31 + iz * 977 + p.length) * 0.08);
        if (land) { land.add(ix, iz, lv, p, c); continue; }
        for (let k = 0; k < 9; k++) pos.push(p[k]);
        for (let k = 0; k < 3; k++) col.push(c.r, c.g, c.b);
      }
    }
    this.farMat = seasonal(new THREE.MeshLambertMaterial({ vertexColors: !land, flatShading: true }), 'ground'); if (land) return land.build(this.farMat, 1920, false);
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    geo.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
    geo.computeVertexNormals();
    return splitMesh(geo, this.farMat, 4000, false);
  }

  // 道に沿った位置 sm・横の位置 lat の、路面の上の点（ribbon と同じ形になるよう、点ごとの右方向でつなぐ）
  // frame=true なら、坂と横の傾きに合わせた向き quat（-Z = 進む向き、+X = 右）と up も返す
  roadPoint(sm, lat, frame) {
    const i = Math.max(0, Math.min(this.n - 2, this.idxAtS(sm)));
    const t = clamp((sm - this.s[i]) / Math.max(1e-3, this.s[i + 1] - this.s[i]), 0, 1);
    const at = (j, o) => {
      const a = Math.max(0, j - 1), b = Math.min(this.n - 1, j + 1), dx = this.px[b] - this.px[a], dz = this.pz[b] - this.pz[a], L = Math.hypot(dx, dz) || 1;
      const la = clamp(o, -this.hw[j], this.hw[j]);
      return new THREE.Vector3(this.px[j] - dz / L * la, this.py[j] + this.cross(la, j), this.pz[j] + dx / L * la);
    };
    const A = at(i, lat), B = at(i + 1, lat), pos = A.clone().lerp(B, t);
    if (!frame) return { pos };
    const f = B.clone().sub(A).normalize();
    const right = at(i, lat + 0.3).sub(at(i, lat - 0.3)).normalize();
    const up = new THREE.Vector3().crossVectors(right, f).normalize();
    right.crossVectors(f, up);
    const quat = new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(right, up, f.clone().negate()));
    return { pos, up, quat };
  }

  // 中心線に沿った帯。offA/offB は (半幅, i) → 横位置、yOff は数値
  ribbon(offA, offB, yOff, filter) {
    const pos = [], idx = [], uv = [];
    let vi = 0;
    for (let i = 0; i < this.n; i++) {
      const i0 = Math.max(0, i - 1), i1 = Math.min(this.n - 1, i + 1);
      const dx = this.px[i1] - this.px[i0], dz = this.pz[i1] - this.pz[i0];
      const L = Math.hypot(dx, dz) || 1;
      const rightX = -dz / L, rightZ = dx / L; // 右方向
      const y = this.py[i], hw = this.hw[i];
      const a = offA(hw, i), b = offB(hw, i);
      const crown = (o) => this.cross(Math.max(-hw, Math.min(hw, o)), i) - (Math.abs(o) > hw ? (Math.abs(o) - hw) * 0.02 : 0);
      pos.push(this.px[i] + rightX * a, y + crown(a) + yOff, this.pz[i] + rightZ * a);
      pos.push(this.px[i] + rightX * b, y + crown(b) + yOff, this.pz[i] + rightZ * b);
      uv.push(a / 3, this.s[i] / 3, b / 3, this.s[i] / 3); // 模様は 3m ごとにくり返す
      if (i > 0 && (!filter || filter(i))) idx.push(vi - 2, vi - 1, vi, vi - 1, vi + 1, vi);
      vi += 2;
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
    geo.setIndex(idx);
    geo.computeVertexNormals();
    return geo;
  }

  // 中心線に沿った縦の壁（橋の側面、欄干、トンネルの壁）
  wall(offFn, y0, y1, filter, mat) {
    const pos = [], idx = [];
    let vi = 0;
    for (let i = 0; i < this.n; i++) {
      const i0 = Math.max(0, i - 1), i1 = Math.min(this.n - 1, i + 1);
      const dx = this.px[i1] - this.px[i0], dz = this.pz[i1] - this.pz[i0], L = Math.hypot(dx, dz) || 1;
      const o = offFn(this.hw[i]);
      const hw = this.hw[i];
      const x = this.px[i] + (-dz / L) * o, z = this.pz[i] + (dx / L) * o, y = this.py[i] + this.cross(Math.max(-hw, Math.min(hw, o)), i);
      pos.push(x, y + (typeof y0 === 'function' ? y0(i) : y0), z, x, y + y1, z);
      if (i > 0 && filter(i)) idx.push(vi - 2, vi - 1, vi, vi - 1, vi + 1, vi);
      vi += 2;
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    geo.setIndex(idx); geo.computeVertexNormals();
    const m = new THREE.Mesh(geo, mat); m.castShadow = true; m.receiveShadow = true;
    return m;
  }

  buildApron(g) {
    const pos = [[], []], uv = [[], []], N = 5, s0 = this.s[this.startIdx];
    const at = (i, sg, off, y) => { const ya = this.yawAt(i), o = sg * (this.hw[i] + off); return [this.px[i] + Math.cos(ya) * o, this.py[i] + this.cross(sg * this.hw[i], i) + y, this.pz[i] - Math.sin(ya) * o]; };
    for (const sd of [0, 1]) for (let i = 0; i < this.n - 1; i++) {
      const w0 = this.apron[sd][i], w1 = this.apron[sd][i + 1]; if (w0 <= 0 && w1 <= 0) continue;
      const k = this.apronK[sd][w0 > 0 ? i : i + 1], sg = sd ? 1 : -1;
      const quad = (a, b, c, d) => { for (const p of sg > 0 ? [a, b, c, a, c, d] : [a, c, b, a, d, c]) { pos[k].push(...p); uv[k].push(p[0] / 4, p[2] / 4); } };
      for (let j = 0; j < N; j++) quad(at(i, sg, w0 * j / N, 0.012), at(i, sg, w0 * (j + 1) / N, 0.012), at(i + 1, sg, w1 * (j + 1) / N, 0.012), at(i + 1, sg, w1 * j / N, 0.012));
      quad(at(i, sg, w0, 0.012), at(i, sg, w0 + 1.6, -0.9), at(i + 1, sg, w1 + 1.6, -0.9), at(i + 1, sg, w1, 0.012)); // 外のふち：地面まで下ろす
    }
    pos.forEach((p, k) => {
      if (!p.length) return;
      const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv[k], 2)); geo.computeVertexNormals();
      const m = new THREE.Mesh(geo, new THREE.MeshLambertMaterial({ color: k ? 0xa8a294 : this.data.hi ? 0x9c9c9d : 0x7f8286, map: (k ? this.shoulderMat : this.roadMat).map, side: THREE.DoubleSide })); m.receiveShadow = true; g.add(m);
    });
  }
  buildRoadMesh() {
    const g = new THREE.Group();
    const anis = this.anisotropy || 8;
    this.roadMat = new THREE.MeshLambertMaterial({ color: this.circuit ? 0x8d8c88 : this.data.look ? (this.data.look.tall ? 0x84878c : 0x969698) : this.data.hi ? 0xa2a2a3 : this.data.jizo ? 0x98999a : 0x6a6d71, map: asphaltTexture(anis), side: THREE.DoubleSide, vertexColors: true });
    const conc = this.concS.length ? (i) => this.isConc(this.s[i]) : null;
    const dim = (i) => { if (this.kind[i] !== 2) return 1; let d = 0; while (d < 8 && this.kind[i - d] === 2 && this.kind[i + d] === 2) d++; return 1 - 0.5 * d / 8; }; // トンネルの中は日が届かないので、口から16mかけて暗くする
    const tint = (geo) => { const cl = []; for (let i = 0; i < this.n; i++) { const v = dim(i); cl.push(v, v, v, v, v, v); } geo.setAttribute('color', new THREE.Float32BufferAttribute(cl, 3)); return geo; };
    // 横に4分割して、中央の盛り上がりも形にする（補修跡などの高さと合わせる）
    const surface = (mat, filter) => {
      for (const [a, b] of [[-1, -0.5], [-0.5, 0], [0, 0.5], [0.5, 1]]) {
        const geo = this.ribbon((hw) => hw * a, (hw) => hw * b, 0.01, filter);
        if (mat === this.roadMat) { // 片車線ずつ敷いた時期の差：打ちかえの区画ごとに、左右の車線の色を少し変える
          const cl = []; for (let i = 0; i < this.n; i++) { const s = this.s[i], blk = Math.floor(s / 180), q = s < blk * 180 + 20 + hash(blk * 29 + 3) * 140 ? blk * 2 : blk * 2 + 1, v = 0.965 + (hash(q * 41 + 11) - 0.5) * 0.1 + (this.hwy ? 0 : (hash(q * 41 + (a < 0 ? 17 : 23)) - 0.5) * 0.13), w = v * dim(i); cl.push(w, w, w, w, w, w); }
          geo.setAttribute('color', new THREE.Float32BufferAttribute(cl, 3));
        }
        else tint(geo);
        const m = new THREE.Mesh(geo, mat); m.receiveShadow = true; g.add(m);
      }
    };
    const stone = this.town ? (i) => this.town.stone[i % this.town.N] === 1 : null;
    surface(this.roadMat, stone ? (i) => !stone(i) : conc ? (i) => !conc(i) : undefined);
    if (stone) surface(this.stoneMat = new THREE.MeshLambertMaterial({ color: 0xcfccc5, map: stoneTexture(anis), vertexColors: true, side: THREE.DoubleSide }), stone);
    if (conc) {
      this.concMat = new THREE.MeshLambertMaterial({ color: 0xcbc6ba, map: this.data.rings ? ringTexture(anis) : concreteTexture(anis), vertexColors: true, side: THREE.DoubleSide });
      surface(this.concMat, conc);
    }
    const sh = new THREE.MeshLambertMaterial({ color: this.data.pave ? 0x63666a : this.circuit ? 0x5d6440 : 0x8b8272, map: this.data.pave ? this.roadMat.map : gravelTexture(anis), vertexColors: true, side: THREE.DoubleSide });
    this.shoulderMat = sh;
    const notBridge = (i) => this.kind[i] !== 1 && this.kind[i - 1] !== 1;
    const l = new THREE.Mesh(tint(this.ribbon((hw) => -hw - this.shoulder, (hw) => -hw, -0.02, (i) => notBridge(i) && !this.noEdge?.[0][i])), sh);
    const r = new THREE.Mesh(tint(this.ribbon((hw) => hw, (hw) => hw + this.shoulder, -0.02, (i) => notBridge(i) && !this.noEdge?.[1][i])), sh);
    l.receiveShadow = r.receiveShadow = true;
    if (this.apron) this.buildApron(g);
    if (!this.town) g.add(l, r); // 街なかは town.js が側溝・歩道を作る
    // マンホールのふた（見た目）
    if (this.manholes.size) {
      const mh = new THREE.InstancedMesh(new THREE.CircleGeometry(0.32, 14).rotateX(-Math.PI / 2), new THREE.MeshLambertMaterial({ color: 0x27282a }), this.manholes.size);
      const patch = new THREE.InstancedMesh(new THREE.CircleGeometry(0.85, 16).rotateX(-Math.PI / 2), new THREE.MeshLambertMaterial({ color: 0x66676a }), this.manholes.size); // まわりの補修跡
      const m4 = new THREE.Matrix4(), one = new THREE.Vector3(1, 1, 1); let k = 0;
      for (const m of this.manholes.values()) {
        const o = this.roadPoint(m.s, m.lat, true);
        const at = (lift) => m4.compose(o.pos.clone().addScaledVector(o.up, lift), o.quat, one);
        mh.setMatrixAt(k, at(0.018));
        patch.setMatrixAt(k++, at(0.014));
      }
      mh.receiveShadow = patch.receiveShadow = true;
      g.add(patch, mh);
    }
    // 補修跡（少し色の違う四角）と、舗装の打ちかえの継ぎ目（道を横切る細い線）
    {
      const L = this.loop ? this.lapLen - 20 : this.length;
      const cuts = [];
      for (let b = 0; b * 180 < L; b++) { const c = b * 180 + 20 + hash(b * 29 + 3) * 140; if (c < L) cuts.push(c); }
      const geo = new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2);
      const mat = (color, off) => new THREE.MeshLambertMaterial({ color, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: off });
      const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), turn = new THREE.Quaternion(), sc = new THREE.Vector3(), pv = new THREE.Vector3(), up = new THREE.Vector3(0, 1, 0), col = new THREE.Color();
      // 小さい物（ひび割れ）：道に沿った位置 sm・横の位置 lat に、長さ len・幅 wd の四角を、道の向きから ang だけ回して置く
      const place = (mesh, k, sm, lat, len, wd, lift, ang = 0) => {
        if (sm < 0 || sm > L || this.kind[Math.min(this.n - 2, this.idxAtS(sm))] !== 0) return k;
        const o = this.roadPoint(sm, lat, true);
        q.copy(o.quat).multiply(turn.setFromAxisAngle(up, ang));
        m4.compose(pv.copy(o.pos).addScaledVector(o.up, lift), q, sc.set(wd, 1, len));
        mesh.setMatrixAt(k, m4);
        return k + 1;
      };
      // --- 補修跡（新しいほど黒く、古いほど灰色）と打ちかえの継ぎ目 ---
      const slabs = []; // コンクリート舗装の目地
      for (const [a, b] of this.concS) for (let s = Math.ceil(a / 5) * 5; s < b; s += 5) slabs.push(s);
      // 路面に貼りつく面：縦 2m・横 0.8m 以下に分け、坂・カーブ・横の傾き・中央の盛り上がりに沿わせる
      const pos = [], cols = [], idx = [];
      const drape = (s0, len, lat, wd, lift) => {
        const mid = s0 + len / 2;
        if (mid < 0 || mid > L || this.kind[Math.min(this.n - 2, this.idxAtS(mid))] !== 0) return;
        // 縦の区切りは、路面の点（2m ごと）と同じ所に置いて、折れ目をそろえる
        const cut = [s0];
        for (let i = this.idxAtS(s0) + 1; i < this.n && this.s[i] < s0 + len; i++) if (this.s[i] > cut[cut.length - 1] + 0.01) cut.push(this.s[i]);
        cut.push(s0 + len);
        // 横の区切りは、路面の横4分割の折れ目（中央と半幅の半分）にも置く
        const hm = this.hw[this.idxAtS(mid)], l0 = lat - wd / 2, n0 = Math.max(1, Math.ceil(wd / 0.8)), lats = [];
        for (let b = 0; b <= n0; b++) lats.push(l0 + wd * b / n0);
        for (const e of [-hm / 2, 0, hm / 2]) if (e > l0 + 0.02 && e < l0 + wd - 0.02 && !lats.some((v) => Math.abs(v - e) < 0.02)) lats.push(e);
        lats.sort((a, b) => a - b);
        const ns = cut.length - 1, nl = lats.length - 1, v0 = pos.length / 3;
        for (let a = 0; a <= ns; a++) for (let b = 0; b <= nl; b++) {
          const o = this.roadPoint(cut[a], lats[b]).pos;
          pos.push(o.x, o.y + lift, o.z); cols.push(col.r, col.g, col.b);
        }
        for (let a = 0; a < ns; a++) for (let b = 0; b < nl; b++) {
          const v = v0 + a * (nl + 1) + b;
          idx.push(v, v + 1, v + nl + 1, v + 1, v + nl + 2, v + nl + 1);
        }
      };
      // data.wear = 路面の傷みの見た目の量（0〜1、無いコースは全部描く）。25m ごとに、傷んだ所と、きれいな所に分ける。凹凸は変えない（乗鞍、yas 2026-12-30「写真を見ると少なめ」）
      const wear = this.data.wear ?? 1, worn = (sm, k = 7) => wear >= 1 || hash(Math.floor(sm / 25) * 91 + k) < wear;
      for (const a of this.patches.values()) for (const p of a) {
        const hc = hash(Math.floor(p.s0 * 10)); if (!worn(p.s0, 3)) continue;
        // 群サイ：はがれた所にコンクリートを流して固めた跡（白っぽい）が混じる
        if (this.circuit && p.kind < 2 && hc < 0.45) col.setHex(0xb5b1a6);
        else if (this.isStone(p.s0)) continue; // 石敷きに補修跡は描かない
        else if (this.isConc(p.s0)) col.setHex(0x8f8c84).lerp(new THREE.Color(0xc2beb3), hc);
        else col.setHex(0x232528).lerp(new THREE.Color(0x6a6c70), hc * 0.8);
        drape(p.s0, p.len, p.lat, p.wd, 0.016 - p.kind * 0.0015); // 小さい跡ほど上に重ねる
      }
      const across = (c, w) => drape(c - w / 2, w, 0, this.hw[this.idxAtS(c)] * 2, 0.018);
      col.setHex(0x2e3033); for (const c of cuts) across(c, 0.06);
      col.setHex(0x5d5a53); for (const c of slabs) across(c, 0.05);
      // 道路の中心の舗装の打ち継ぎ目（片車線ずつ敷いた跡。yas 2026-12-26）：中央線のすぐ横を細く続き、ところどころ開き、一部はシール材（黒い帯）で埋めてある
      for (let i = 1, on = false; i < this.n && this.s[i] < L; i++) {
        const s = this.s[i], skip = this.kind[i] !== 0 || this.kind[i - 1] !== 0 || this.isConc(s) || this.isStone(s); if (skip || !worn(s, 5)) { on = false; continue; }
        if (this.hwy) break; // 高速道路は全幅を一度に敷く
        const lane = this.hw[i] >= 2.75 && !this.circuit, mid = (lane ? 0.115 : 0) + 0.035 * noise1(s / 7.3 + 4) + 0.02 * noise1(s / 1.9), open = noise1(s / 23 + 31) + 0.5, seal = noise1(s / 110 + 57) > 0.27, w = seal ? 0.032 + 0.012 * noise1(s / 1.3) : 0.007 + 0.02 * Math.max(0, open - 0.35);
        if (seal) col.setHex(0x26272a); else col.setHex(0x303235).lerp(new THREE.Color(0x4c4e50), 1 - Math.min(1, open * 1.4));
        for (const e of [-w, w]) { const o = this.roadPoint(s, mid + e).pos; pos.push(o.x, o.y + 0.0185, o.z); cols.push(col.r, col.g, col.b); }
        const v = pos.length / 3; if (on) idx.push(v - 4, v - 3, v - 2, v - 3, v - 1, v - 2); on = true;
      }
      // 渋峠：車線の中を長く続く縦のひび（yas の写真）。敷きならしの継ぎ目と、わだちの外側が割れた物。場所は [推]
      if (this.data.hi) for (const [k, u] of [[1, -0.56], [2, 0.52], [3, -0.24], [4, 0.27]]) for (let i = 1, on = false; i < this.n && this.s[i] < L; i++) {
        const s = this.s[i], w = 0.026 * (noise1(s / (k < 3 ? 70 : 38) + k * 19.3) + (k < 3 ? 0.12 : -0.08) + 0.15 * noise1(s / 3.1 + k * 7)); if (w < 0.004 || !worn(s, 11) || this.kind[i] !== 0 || this.kind[i - 1] !== 0) { on = false; continue; }
        const mid = u * this.hw[i] + 0.16 * noise1(s / 9 + k * 3) + 0.07 * noise1(s / 2.3 + k * 5); col.setHex(0x26272a);
        for (const e of [-w, w]) { const o = this.roadPoint(s, mid + e).pos; pos.push(o.x, o.y + 0.0185, o.z); cols.push(col.r, col.g, col.b); }
        const v = pos.length / 3; if (on) idx.push(v - 4, v - 3, v - 2, v - 3, v - 1, v - 2); on = true;
      }
      if (this.data.rings) for (const [a, b] of this.concS) {
        // 七曲り：中央の縦の目地と、下り車線（データの向きの右側）の赤い滑り止めの帯。帯はすり減ってまだら（写真による。場所は折り返しの手前と下の直線 [推]）
        col.setHex(0x4b463e); drape(a + 0.5, b - a - 1, 0, 0.05, 0.018);
        const near = (i) => { for (let j = i - 22; j <= i + 2; j++) if (Math.abs(this.curv[clamp(j, 0, this.n - 1)]) > 1 / 17) return true; return false; };
        for (let s = a + 6, k = 0; s < b - 4; s += 1.9, k++) {
          const i = this.idxAtS(s), hw = this.hw[i], h1 = hash(k * 7 + 5), h2 = hash(k * 7 + 9), h3 = hash(k * 7 + 13);
          if (!(near(i) || s < a + 260) || Math.abs(this.curv[i]) > 1 / 14 || h1 < 0.12) continue;
          for (let j = 0; j < 4; j++) { // 1本の帯を、ふちがそろわない4つの四角で描く
            const hj = hash(k * 31 + j * 11); if (hj < 0.1) continue;
            col.setHex(0x86463d).lerp(new THREE.Color(0xa9988a), h2 * 0.35 + hj * 0.2);
            drape(s + (hj - 0.5) * 0.25, 0.55 + h3 * 0.3 - (j === 0 || j === 3 ? 0.25 : 0), 0.5 + (j + 0.5) * (hw - 0.9) / 4, (hw - 0.9) / 4 + 0.02, 0.0165);
          }
        }
      }
      const pg = new THREE.BufferGeometry();
      pg.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
      pg.setAttribute('color', new THREE.Float32BufferAttribute(cols, 3));
      pg.setIndex(idx); pg.computeVertexNormals();
      const pmat = mat(0xffffff, -2); pmat.vertexColors = true;
      const pm = new THREE.Mesh(pg, pmat); pm.receiveShadow = true;
      this.patchMesh = pm; g.add(pm);

      // --- ひび割れ：沈下・継ぎ目・補修跡・水路のこぶ・路肩の沈下・マンホールのまわりにだけ出す [推] ---
      const cracks = [];
      let seed = 1;
      const rnd = () => hash((seed = (seed * 1103515245 + 12345) >>> 0) >>> 8);
      const seg = (sm, lat, len, ang) => { if (!this.isStone(Math.max(0, sm)) && worn(sm)) cracks.push([sm, lat, len, ang]); };
      // ひびの線：向き ang0 を中心に少しずつ曲がりながら n 本つなぐ
      const line = (sm, lat, n, ang0, step) => {
        let a = ang0;
        for (let j = 0; j < n; j++) {
          a += (rnd() - 0.5) * 0.7;
          const l = step * (0.6 + rnd() * 0.8);
          seg(sm + Math.cos(a) * l / 2, lat + Math.sin(a) * l / 2, l, a);
          sm += Math.cos(a) * l; lat += Math.sin(a) * l;
        }
      };
      // 亀の甲のようなひび（網目）：中心 (sm, lat)、長さ ls・幅 ll の範囲
      const alligator = (sm, lat, ls, ll, dens) => {
        if (this.isConc(sm)) { line(sm - ls / 2, lat + (rnd() - 0.5) * ll, 6, (rnd() - 0.5) * 1.2, 0.5); return; } // コンクリートは網目でなく長い1本のひび
        const n = Math.round(ls * ll * dens);
        for (let j = 0; j < n; j++) {
          const a = (rnd() < 0.5 ? 0 : Math.PI / 2) + (rnd() - 0.5) * 0.9;
          seg(sm + (rnd() - 0.5) * ls, lat + (rnd() - 0.5) * ll, 0.15 + rnd() * 0.35, a);
        }
      };
      // 沈下（roadDetail と同じ決め方）
      for (let cc = 0; cc * 120 < L; cc++) {
        if (this.hwy || hash(cc * 17 + 3) > 0.62) continue;
        seed = cc * 7 + 1;
        const cs = cc * 120 + hash(cc * 17 + 5) * 120, len = 6 + hash(cc * 17 + 7) * 10;
        const hw = this.hw[this.idxAtS(Math.min(L, cs))], tilt = (hash(cc * 17 + 9) - 0.5) * 1.2;
        const lc = Math.sign(tilt) * hw * Math.min(0.6, Math.abs(tilt));
        alligator(cs, lc, len * 0.6, Math.min(hw * 1.4, 2.6), 9);
        for (let j = 0; j < 3; j++) line(cs + (rnd() - 0.5) * len * 0.6, lc + (rnd() - 0.5) * 1.5, 6, rnd() < 0.5 ? 0 : Math.PI, 0.5);
      }
      // 打ちかえの継ぎ目：道を横切るひび
      for (const c of cuts) { seed = Math.floor(c * 13); if (!this.hwy && rnd() < 0.7) { const hw = this.hw[this.idxAtS(c)]; line(c + 0.05, -hw + 0.2, Math.ceil(hw * 2 / 0.5), Math.PI / 2, 0.5); } }
      // 補修跡のふち
      for (const a of this.patches.values()) for (const p of a) {
        seed = Math.floor(p.s0 * 31) + 3;
        if (p.kind === 0) { for (let j = 0; j < 3; j++) seg(p.s0 + p.len / 2 + (rnd() - 0.5) * 1.6, p.lat + (rnd() - 0.5) * 1.6, 0.2 + rnd() * 0.4, rnd() * 3.14); continue; }
        const nEdge = Math.round(p.len * 0.6);
        for (let j = 0; j < nEdge; j++) {
          const side = rnd() < 0.5 ? -1 : 1, sm = p.s0 + rnd() * p.len;
          seg(sm, p.lat + side * (p.wd / 2 + 0.05 + rnd() * 0.3), 0.3 + rnd() * 0.6, (rnd() - 0.5) * 0.6);
        }
        if (p.kind === 2 || rnd() < 0.5) alligator(p.s0 - 1.2, p.lat, 1.8, Math.min(p.wd, 3), 8);
      }
      // 水路のこぶ：前後に横のひび
      for (let cc = 0; cc * 250 < L; cc++) {
        if (this.circuit || this.hwy || hash(cc * 71 + 1) >= 0.55) continue;
        seed = cc * 5 + 9;
        const cs = cc * 250 + 30 + hash(cc * 71 + 2) * 190, hw = this.hw[this.idxAtS(Math.min(L, cs))];
        for (const e of [-2, 2]) if (rnd() < 0.8) line(cs + e, -hw + 0.3 + rnd(), Math.ceil(hw * 1.5 / 0.5), Math.PI / 2, 0.5);
      }
      // 路肩の沈下が深い所：道に沿ったひび
      for (let sm = 2; sm < L && !this.hwy; sm += 3) {
        const i = this.idxAtS(sm), hw = this.hw[i];
        for (const side of [-1, 1]) {
          const dn = 0.5 + noise1(sm / 35 + (side > 0 ? 9.1 : 3.4));
          if (dn > 0.72) { seed = Math.floor(sm * 7 + side * 3 + 100); line(sm, side * (hw - 0.9 - rnd() * 0.3), 3, (rnd() - 0.5) * 0.3, 1.0); }
        }
      }
      // マンホールのまわり：放射状の短いひび
      for (const m of this.manholes.values()) { seed = Math.floor(m.s * 17); for (let j = 0; j < 4; j++) { const a = rnd() * 6.28; seg(m.s + Math.cos(a) * 0.9, m.lat + Math.sin(a) * 0.9, 0.3 + rnd() * 0.4, a); } }
      // 荒れが強い区間：長いひびを 5m に3本くらい、アスファルトには網目のひびも足す
      for (const [za, zb, k, , x] of this.zones) for (let sm = za + 5; sm < Math.min(zb, L) - 5; sm += 5) {
        seed = Math.floor(sm * 3) + 41; const hw = this.hw[this.idxAtS(sm)];
        for (let j = 0; j < 3; j++) if (rnd() < 0.45 + k * 0.3) line(sm + rnd() * 4, (rnd() - 0.5) * hw * 1.4, 4 + Math.floor(rnd() * 5), rnd() < 0.55 ? (rnd() - 0.5) : Math.PI / 2, 0.5);
        if (!this.isConc(sm) && rnd() < 0.3) alligator(sm, (rnd() < 0.5 ? -1 : 1) * hw * 0.5, 2.5, 1.4, 9);
        // 寒い土地の道に出る、道をまっすぐ横切るひび（枝分かれつき）と、わだちに沿った長いひび [推]
        if (x && rnd() < x) { const at = sm + rnd() * 4; line(at, -hw + 0.15, Math.ceil(hw * 2 / 0.5), Math.PI / 2, 0.5); if (rnd() < 0.5) line(at, (rnd() - 0.5) * hw, 5, rnd() < 0.5 ? 0.6 : 2.5, 0.4); }
        if (x && rnd() < x) line(sm, (rnd() < 0.5 ? -1 : 1) * hw * (0.3 + rnd() * 0.4), 10, 0, 0.6);
      }
      // ひびの描き方：幅 1.5cm の黒い細い四角（ふちに当たる部分は道幅の中に収める）
      const cm = new THREE.InstancedMesh(geo, mat(0x1c1d1f, -3), cracks.length);
      let kc = 0;
      // ang は道の向きからの角度（0 = 道に沿う）。place は「道の向き + ang」で回すので、横向きを正とする座標から合わせる
      for (const [sm, lat, len, ang] of cracks) kc = place(cm, kc, sm, lat, len, 0.015, 0.021, -ang);
      cm.count = kc; cm.receiveShadow = true;
      g.add(cm);
      this.crackCount = kc;
    }
    // 路肩の外側に下向きの土手（地形を少し下げた所のすき間をふさぐ）
    const normal = (i) => this.kind[i] === 0 || this.kind[i - 1] === 0;
    const foot = (u) => { const f = []; for (let i = 0; i < this.n; i++) { const o = u * (this.hw[i] + this.shoulder), ya = this.yawAt(i); f.push(Math.min(-1.2, Math.max(-7, this.terrainRaw(this.px[i] + Math.cos(ya) * o, this.pz[i] - Math.sin(ya) * o) - this.py[i] - 0.5))); } return f; };
    // 低い所は土の色、高い所（谷側の落差 約1.3m 以上）は積みブロックの擁壁に見せる
    const soil = new THREE.MeshLambertMaterial({ color: 0x5b5344, side: THREE.DoubleSide }), blocks = new THREE.MeshLambertMaterial({ color: 0xd8d6cf, map: blockTex(anis), side: THREE.DoubleSide });
    for (const u of [-1, 1]) {
      const f = foot(u), off = (hw) => u * (hw + this.shoulder), tall = (i) => Math.min(f[i], f[i - 1] ?? 0) < -1.8, open = (i) => !this.noEdge?.[u > 0 ? 1 : 0][i];
      g.add(this.wall(off, (i) => f[i], -0.02, (i) => normal(i) && !tall(i) && open(i), soil));
      const w = this.wall(off, (i) => f[i], -0.02, (i) => normal(i) && tall(i) && open(i), blocks), uv = [];
      for (let i = 0; i < this.n; i++) uv.push(this.s[i] / 3, f[i] / 3, this.s[i] / 3, 0);
      w.geometry.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); if (w.geometry.index.count) g.add(w);
    }
    return g;
  }

  buildLines() {
    const mat = retro(new THREE.MeshBasicMaterial({ color: 0xeeeeea, side: THREE.DoubleSide }));
    const g = new THREE.Group();
    if (this.hwy) return highwayLines(this, g, mat);
    // 群サイ：外側の線は古くてところどころ消えている [推]。車線（中央線）は無い
    const worn = this.circuit ? (i) => noise1(i * 0.11 + 5) + 0.3 * noise1(i * 0.9) > -0.12 : undefined;
    if (this.circuit) mat.color.setHex(0xb9b8b0);
    const hl = this.data.hi, bare = (i) => (hl?.noEdge && (this.inRange(hl.noEdge, i) || (this.inRange(hl.faint, i) && hash(i * 7 + 3) < 0.35))) || (this.data.rings && this.isConc(this.s[i])) || (this.town && this.town.stone[i % this.town.N] === 1); // 七曲り：舗装の中に白線は無い（中央は目地の溝だけ）
    g.add(new THREE.Mesh(this.ribbon((hw) => -hw + 0.15, (hw) => -hw + 0.30, 0.025, worn || ((i) => !bare(i))), mat));
    g.add(new THREE.Mesh(this.ribbon((hw) => hw - 0.30, (hw) => hw - 0.15, 0.025, worn || ((i) => !bare(i))), mat));
    // 中央線（破線）：道幅 5.5m 以上の所だけ
    const cm = retro(new THREE.MeshBasicMaterial({ color: 0xf2f2ee, side: THREE.DoubleSide }));
    const look = this.data.look; // 碓氷峠：オレンジの実線。横断歩道の前後だけ白の実線（yas の写真）
    if (look) {
      const om = retro(new THREE.MeshBasicMaterial({ color: 0xd8893a, side: THREE.DoubleSide })), white = (i) => this.inRange(look.centerWhite, i), worn = (i) => this.inRange(look.worn, i), chip = (i) => hash(i * 13 + 5) > (worn(i) ? 0.12 : 0.012), twin = (i) => this.inRange(look.twin, i); // 所々はがれている [推]。worn = すり切れた所、twin = 2本線（奈川渡ダムの堤の上）
      for (const o of look.twin ? [-0.13, 0.13] : []) g.add(new THREE.Mesh(this.ribbon(() => o - 0.05, () => o + 0.05, 0.03, (i) => twin(i) && chip(i)), om));
      g.add(new THREE.Mesh(this.ribbon(() => -0.085, () => 0.085, 0.03, (i) => !white(i) && !twin(i) && !worn(i) && chip(i)), om), new THREE.Mesh(this.ribbon(() => -0.08, () => 0.08, 0.03, (i) => white(i) && chip(i)), cm));
      const fm = look.worn && retro(new THREE.MeshBasicMaterial({ color: 0x84694a, side: THREE.DoubleSide })); if (fm) g.add(new THREE.Mesh(this.ribbon(() => -0.07, () => 0.07, 0.03, (i) => worn(i) && !twin(i) && chip(i)), fm));
      this.lineMats = fm ? [mat, cm, om, fm] : [mat, cm, om]; return g;
    }
    const hi = this.data.hi; // 渋峠：白の破線と、オレンジの実線（写真の場所の前後だけ。ほかの範囲は [推]）
    if (hi) {
      if (hi.cl) { // 乗鞍：中央線の種類 [始, 終, 1 薄れたオレンジの破線・2 オレンジの実線・3 白の破線・4 白の実線]、ほかは中央線なし
        const kind = Uint8Array.from({ length: this.n }, (_, i) => { const m = this.s[i] - this.s[this.startIdx]; return (hi.cl.find(([a, b]) => m >= a && m < b) || [0, 0, 0])[2]; }), ms = [[0xc9925a, 0.3, 1], [0xd8893a, 0.05, 0], [0xf2f2ee, 0.06, 1], [0xf2f2ee, 0.04, 0]].map(([col, gone, dash], k) => {
          const m = retro(new THREE.MeshBasicMaterial({ color: col, side: THREE.DoubleSide })); g.add(new THREE.Mesh(this.ribbon(() => -0.075, () => 0.075, 0.03, (i) => kind[i] === k + 1 && (!dash || Math.floor(this.s[i] / 5) % 2 === 0) && hash(i * 13 + 5) > gone), m)); return m;
        });
        this.lineMats = [mat, ...ms]; return g;
      }
      const om = retro(new THREE.MeshBasicMaterial({ color: 0xd99a52, side: THREE.DoubleSide })), or = (i) => this.inRange(hi.orange, i), chip = (i) => hash(i * 13 + 5) > 0.06;
      g.add(new THREE.Mesh(this.ribbon(() => -0.075, () => 0.075, 0.03, (i) => or(i) && chip(i)), om), new THREE.Mesh(this.ribbon(() => -0.075, () => 0.075, 0.03, (i) => !or(i) && !this.inRange(hi.plain, i) && Math.floor(this.s[i] / 5) % 2 === 0 && chip(i)), cm));
      this.lineMats = [mat, cm, om]; return g;
    }
    if (!this.circuit) g.add(new THREE.Mesh(this.ribbon(() => -0.075, () => 0.075, 0.03, (i) => Math.floor(this.s[i] / 5) % 2 === 0 && this.hw[i] >= 2.75 && !bare(i) && !(this.town && this.town.D.noCenter.some(([a, b]) => this.town.mOf(i) >= a && this.town.mOf(i) < b))), cm));
    this.lineMats = [mat, cm];
    return g;
  }

  // 橋（側面・欄干・橋脚）とトンネル
  buildStructures() {
    const g = new THREE.Group();
    const concrete = new THREE.MeshLambertMaterial({ color: 0xa9a59c, flatShading: true, side: THREE.DoubleSide });
    this.structMats = [concrete];
    const isB = (i) => this.kind[i] === 1 && this.kind[i - 1] === 1, low = this.data.look?.brown || this.data.echo?.white || this.data.r406?.bar || this.data.asa?.bar.filter((q) => q[2] !== 1), brown = this.data.look || low ? (i) => this.inRange(low, i) : null, crest = (i) => this.data.look?.tall && (this.data.noPier || []).some(([a, b]) => i > a && i <= b), isQ = brown ? (i) => isB(i) && !brown(i) && !crest(i) : isB; // crest = 奈川渡ダムの堤の上（歩道と欄干は azusa.js）
    for (const sgn of [-1, 1]) {
      const isP = this.noEdge ? (i) => isQ(i) && !this.noEdge[sgn > 0 ? 1 : 0][i] : isQ; // 合流する所は欄干なし
      if (brown) g.add(this.wall((hw) => sgn * (hw + 0.4), -1.2, 0.12, (i) => isB(i) && brown(i), concrete)); // 欄干の代わりに茶色の柵を付ける所（usui.js）は、低い縁だけ
      g.add(this.wall((hw) => sgn * (hw + 0.4), -1.2, 0.9, isP, concrete)); // 側面 + 欄干の外側
      g.add(this.wall((hw) => sgn * (hw + 0.15), 0, 0.9, isP, concrete));   // 欄干の内側
      g.add(new THREE.Mesh(this.ribbon((hw) => sgn * (hw + 0.15), (hw) => sgn * (hw + 0.4), 0.9 + CROWN, isP), concrete)); // 欄干の上面
      if (brown) g.add(new THREE.Mesh(this.ribbon((hw) => sgn * hw, (hw) => sgn * (hw + 0.4), 0.12, (i) => isB(i) && brown(i)), concrete));
    }
    g.add(new THREE.Mesh(this.ribbon((hw) => -hw - 0.4, (hw) => hw + 0.4, -1.2, isB), concrete)); // 橋の裏
    // 橋脚（30m ごと、地面との差が 3m 以上の所）
    const piers = [];
    for (let i = 1; i < this.n; i += 15) {
      if (this.kind[i] !== 1 || [...(this.data.arch || []), ...(this.data.noPier || [])].some(([a, b]) => i >= a && i <= b)) continue; // アーチ橋と、ダムの堤の上の道（noPier）は橋脚なし
      const gy = this.terrainRaw(this.px[i], this.pz[i]);
      const top = this.py[i] - 1.2;
      if (top - gy < 3) continue;
      if ([this.pair, ...(this.pair || this).mates || []].some((m) => m && m !== this && under(m, this.px[i], this.pz[i], this.py[i]))) continue; // 下を通る道の上には立てない
      { const r = this.hwy && this.nearestRoad(this.px[i], this.pz[i], null, gy); if (r && Math.abs(r.i - i) > 40) continue; }
      piers.push([this.px[i], (top + gy) / 2 - 0.5, this.pz[i], top - gy + 1]);
    }
    const pm = new THREE.InstancedMesh(new THREE.BoxGeometry(1.6, 1, 1.6), concrete, Math.max(1, piers.length));
    const m4 = new THREE.Matrix4();
    piers.forEach((p, k) => { m4.makeScale(1, p[3], 1).setPosition(p[0], p[1], p[2]); pm.setMatrixAt(k, m4); });
    pm.count = piers.length; pm.castShadow = true;
    g.add(pm);
    for (const q of this.data.arch || []) this.buildArch(g, q);
    this.buildSheds(g, concrete);
    this.tunnelLamps = buildTunnels(this, g, this.anisotropy || 8); // トンネル（tunnels.js）
    return g;
  }

  // 鋼の上路式アーチ橋：赤い弓形の桁2本と、路面を支える柱、赤い高欄（裾花大橋）。弓の深さなどは [推]
  buildArch(g, [a, b, color]) {
    const mat = new THREE.MeshLambertMaterial({ color, flatShading: true, side: THREE.DoubleSide });
    this.structMats.push(mat);
    const on = (i) => i > a && i <= b;
    for (const sg of [-1, 1]) g.add(this.wall((hw) => sg * (hw + 0.43), 0.15, 1.05, on, mat), this.wall((hw) => sg * (hw + 0.12), 0.15, 1.05, on, mat), this.wall((hw) => sg * (hw + 0.45), -1.3, -0.5, on, mat));
    const parts = new THREE.Group(), box = new THREE.BoxGeometry(1, 1, 1), at = (t, sg) => {
      const f = a + (b - a) * t, i = Math.floor(f), u = f - i, j = Math.min(this.n - 1, i + 1), dx = this.px[j] - this.px[i], dz = this.pz[j] - this.pz[i], L = Math.hypot(dx, dz) || 1, w = sg * (this.hw[i] - 0.6);
      return new THREE.Vector3(this.px[i] + dx * u - dz / L * w, this.py[i] + (this.py[j] - this.py[i]) * u - 1.3, this.pz[i] + dz * u + dx / L * w);
    };
    const beam = (p, q, w) => { const m = new THREE.Mesh(box, mat), d = q.clone().sub(p); m.scale.set(w, w, d.length()); m.position.copy(p).addScaledVector(d, 0.5); m.lookAt(q); parts.add(m); };
    const len = this.s[b] - this.s[a], N = 16, t0 = 0.08, deep = len * 0.17;
    const rib = (k, sg) => { const u = k / N, p = at(t0 + (1 - 2 * t0) * u, sg); p.y -= 0.7 + deep * (2 * u - 1) ** 2; return p; };
    for (let k = 0; k <= N; k++) {
      for (const sg of [-1, 1]) { if (k < N) beam(rib(k, sg), rib(k + 1, sg), 1.1); const p = rib(k, sg), q = at(t0 + (1 - 2 * t0) * k / N, sg); if (q.y - p.y > 1.5) beam(p, q, 0.45); }
      beam(rib(k, -1), rib(k, 1), 0.4);
    }
    g.add(bake(parts));
  }

  // 洞門（落石や雪よけの、片側があいたコンクリートの屋根）：山側は壁、谷側は 4m ごとの柱、上は平らな屋根。山側のすき間は土で埋める [推]
  buildSheds(g, concrete) {
    const n = this.n, posts = [], lay = (i, o) => {
      const p = Math.max(0, i - 1), q = Math.min(n - 1, i + 1), dx = this.px[q] - this.px[p], dz = this.pz[q] - this.pz[p], L = Math.hypot(dx, dz) || 1;
      return [this.px[i] - dz / L * o, this.pz[i] + dx / L * o];
    };
    const earth = new THREE.MeshLambertMaterial({ color: 0x5f6c48, flatShading: true, side: THREE.DoubleSide });
    for (let a = 1; a < n;) {
      if (!this.shed[a]) { a++; continue; }
      let b = a; while (b + 1 < n && this.shed[b + 1]) b++;
      if (this.shed[a] === 3) { this.buildSnowRoof(g, a, b, lay); a = b + 1; continue; }
      const u = this.shed[a] === 2 ? 1 : -1, on = (i) => i > a && i <= b;
      const pos = [], strip = (list, mat) => { // list(i) = 断面の点 [横, 高さ]。順につないで面にする
        const v = [], idx = []; let m = 0;
        for (let i = a; i <= b; i++) { const L = list(i); m = L.length; for (const [o, y] of L) { const [x, z] = lay(i, o); v.push(x, y, z); } }
        for (let i = 0; i < b - a; i++) for (let k = 0; k < m - 1; k++) { const p = i * m + k; idx.push(p, p + 1, p + m, p + 1, p + m + 1, p + m); }
        const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.Float32BufferAttribute(v, 3)); geo.setIndex(idx); geo.computeVertexNormals();
        const me = new THREE.Mesh(geo, mat); me.castShadow = me.receiveShadow = true; g.add(me);
      };
      // 屋根（下・谷側の縁・上）と、山側の壁、谷側の低い壁
      strip((i) => { const w = this.hw[i] + 1.7, y = this.py[i]; return [[u * w, y + 5.2], [-u * w, y + 5.2], [-u * w, y + 6.1], [u * w, y + 6.1], [u * w, y + 5.2]]; }, concrete);
      strip((i) => { const w = this.hw[i] + 1.1, y = this.py[i]; return [[u * w, y - 0.4], [u * w, y + 5.2]]; }, concrete);
      strip((i) => { const w = this.hw[i] + 1.0, y = this.py[i]; return [[-u * w, y - 1.5], [-u * w, y + 0.7], [-u * (w + 0.5), y + 0.7], [-u * (w + 0.5), y - 1.5]]; }, concrete);
      const back = (i) => { const o = u * (this.hw[i] + 17), [x, z] = lay(i, o); return [[u * (this.hw[i] + 1.7), this.py[i] + 6.1], [o, Math.max(this.py[i] + 2, this.terrainRaw(x, z) + 0.3)]]; };
      strip(back, earth);
      for (let i = a + 1; i < b; i += 2) { const [x, z] = lay(i, -u * (this.hw[i] + 1.25)); posts.push([x, this.py[i] + 2.6, z, this.yawAt(i)]); }
      for (const i of [a, b]) { // 出入口：山側の土の断面をふさぐ壁
        const [[o0, y0], [o1, y1]] = back(i), [x0, z0] = lay(i, o0), [x1, z1] = lay(i, o1), y = this.py[i] - 1;
        const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.Float32BufferAttribute([x0, y, z0, x1, y, z1, x1, y1, z1, x0, y, z0, x1, y1, z1, x0, y0, z0], 3)); geo.computeVertexNormals();
        g.add(new THREE.Mesh(geo, concrete));
      }
      a = b + 1;
    }
    if (!posts.length) return;
    const im = new THREE.InstancedMesh(new THREE.BoxGeometry(0.5, 5.4, 0.7), concrete, posts.length), m4 = new THREE.Matrix4();
    posts.forEach((p, k) => im.setMatrixAt(k, m4.makeRotationY(p[3]).setPosition(p[0], p[1], p[2])));
    im.castShadow = im.receiveShadow = true; g.add(im);
  }

  // 七曲りのスノーシェッド：こげ茶の鉄骨を 4m おきに立て、山側が高い片流れの波板屋根（光を通す）をのせた形。山側は緑の網、谷側は横棒だけ。
  // 形・色は yas の写真3枚（2026-12-23）による。高さなどの寸法は [推]
  buildSnowRoof(g, a, b, lay) {
    const LM = (color, o = {}) => new THREE.MeshLambertMaterial({ color, ...o }), DS = { side: THREE.DoubleSide };
    const steelOld = LM(0x5a4a40), steelNew = LM(0x8f979b), fresh = (i) => this.s[i] > this.s[b] - 110; // 上の端は新しい灰色の鉄骨（写真による。長さは [推]）
    // 山側の向き（+1 = 右が高い）。左右 10m の地面の差から決め、折り返しでは平らを通ってなめらかに入れかわる
    const raw = [], m = [];
    for (let i = a; i <= b; i++) { const [rx, rz] = lay(i, 10), [lx, lz] = lay(i, -10); raw.push(clamp((this.terrainRawFrom(this.T0, rx, rz) - this.terrainRawFrom(this.T0, lx, lz)) / 1.5, -1, 1)); }
    for (let i = 0; i < raw.length; i++) { let q = 0, c = 0; for (let k = Math.max(0, i - 5); k <= Math.min(raw.length - 1, i + 5); k++) { q += raw[k]; c++; } m.push(q / c); }
    for (let i = 0; i < m.length; i++) { const f = clamp(1.6 - Math.min(i, m.length - 1 - i) / 20, 0, 1); m[i] += (1 - m[i]) * f; } // 両端の入口は、写真のとおり上りで見て右が高い
    const W = (i) => this.hw[i] + 1.4, Y = (i, o) => 4.75 + 1.05 * m[i - a] * o / W(i);
    const P = (i, o, y) => { const [x, z] = lay(i, o); return new THREE.Vector3(x, this.py[i] + y, z); };
    const hole = (i) => this.posts.some(([x, z]) => Math.hypot(this.px[i] - x, this.pz[i] - z) < 5.5); // 一本松の所は屋根が開いている
    const V = { roof: [], net: [] }, U = [];
    const quad = (list, p0, p1, p2, p3) => { for (const p of [p0, p1, p2, p0, p2, p3]) list.push(p.x, p.y, p.z); };
    for (let i = a; i < b; i++) {
      const w0 = W(i) + 0.35, w1 = W(i + 1) + 0.35;
      if (!hole(i)) { quad(V.roof, P(i, -w0, Y(i, -w0) + 0.24), P(i, w0, Y(i, w0) + 0.24), P(i + 1, w1, Y(i + 1, w1) + 0.24), P(i + 1, -w1, Y(i + 1, -w1) + 0.24)); const s0 = this.s[i] / 4, s1 = this.s[i + 1] / 4; U.push(0, s0, 1, s0, 1, s1, 0, s0, 1, s1, 0, s1); }
      for (const sg of [-1, 1]) if (sg * m[i - a] > 0.25) { const o0 = sg * (W(i) + 0.12), o1 = sg * (W(i + 1) + 0.12); quad(V.net, P(i, o0, 0.5), P(i, o0, Y(i, o0)), P(i + 1, o1, Y(i + 1, o1)), P(i + 1, o1, 0.5)); }
    }
    const face = (v, mat, uv) => { const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.Float32BufferAttribute(v, 3)); if (uv) geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); geo.computeVertexNormals(); const me = new THREE.Mesh(geo, mat); me.castShadow = false; me.receiveShadow = !uv; g.add(me); };
    face(V.roof, new THREE.MeshBasicMaterial({ map: snowRoofTexture(this.anisotropy || 8), ...DS }), U);
    this.snowRoofMat = g.children[g.children.length - 1].material;
    face(V.net, LM(0x4f5b3c, { ...DS, transparent: true, opacity: 0.72, depthWrite: false }));
    const old = [], neu = []; let bars = old; const bar = (A, B, tx, ty = tx) => bars.push([A, B, tx, ty]);
    for (let i = a; i <= b; i += 2) {
      bars = fresh(i) ? neu : old;
      const w = W(i), open = hole(i), i2 = Math.min(b, i + 2), w2 = W(i2);
      for (const sg of [-1, 1]) {
        bar(P(i, sg * w, -0.6), P(i, sg * w, Y(i, sg * w)), 0.2, 0.26);
        if (i2 > i) { bar(P(i, sg * w, Y(i, sg * w)), P(i2, sg * w2, Y(i2, sg * w2)), 0.18); bar(P(i, sg * w, 2.1), P(i2, sg * w2, 2.1), 0.06); }
      }
      if (!open) bar(P(i, -w - 0.3, Y(i, -w - 0.3)), P(i, w + 0.3, Y(i, w + 0.3)), 0.16, 0.3);
      if (!this.lowDetail && !open && i2 > i && !hole(i2)) for (const f of [-0.6, -0.2, 0.2, 0.6]) bar(P(i, f * w, Y(i, f * w) + 0.17), P(i2, f * w2, Y(i2, f * w2) + 0.17), 0.07);
    }
    const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), d = new THREE.Vector3(), up = new THREE.Vector3(), rt = new THREE.Vector3(), one = new THREE.BoxGeometry(1, 1, 1);
    for (const [bars, steel] of [[old, steelOld], [neu, steelNew]]) for (let k = 0; k < bars.length; k += 260) { // 260 本ごとに分けて、画面に入らない所は描かない
      const part = bars.slice(k, k + 260), im = new THREE.InstancedMesh(one, steel, part.length);
      part.forEach(([A, B, tx, ty], j) => {
        d.copy(B).sub(A); const len = d.length(); d.divideScalar(len); up.set(0, 1, 0); if (Math.abs(d.y) > 0.9) up.set(1, 0, 0);
        rt.crossVectors(up, d).normalize(); up.crossVectors(d, rt); m4.makeBasis(rt.multiplyScalar(tx), up.multiplyScalar(ty), d.multiplyScalar(len)); m4.setPosition((A.x + B.x) / 2, (A.y + B.y) / 2, (A.z + B.z) / 2); im.setMatrixAt(j, m4);
      });
      im.castShadow = im.receiveShadow = true; im.computeBoundingSphere(); g.add(im);
    }
    // 両端の看板（三角の茶色い板に「七曲り」）
    const board = snowSignTexture();
    for (const [i, dir] of [[a, -1], [b, 1]]) {
      const w = W(i) + 0.3, sg = m[i - a] >= 0 ? 1 : -1, [dx, dz] = [Math.sin(this.yawAt(i)) * -dir * 0.25, Math.cos(this.yawAt(i)) * -dir * 0.25];
      const lo = P(i, -sg * w, Y(i, -sg * w)), hiB = P(i, sg * w, Y(i, -sg * w) - 0.05), hiT = P(i, sg * w, Y(i, sg * w) + 0.05);
      const v = [lo, hiB, hiT], seen = sg * -dir; // 外から見て、高い方が右なら 1
      const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.Float32BufferAttribute(v.flatMap((p) => [p.x + dx, p.y, p.z + dz]), 3));
      const u = seen > 0 ? [0, 1, 1] : [1, 0, 0]; geo.setAttribute('uv', new THREE.Float32BufferAttribute([u[0], 0, u[1], 0, u[2], 1], 2)); geo.computeVertexNormals();
      const me = new THREE.Mesh(geo, new THREE.MeshLambertMaterial({ map: board[seen > 0 ? 0 : 1], emissive: 0x4a4a4a, emissiveMap: board[seen > 0 ? 0 : 1], ...DS })); me.castShadow = true; g.add(me);
    }
  }

  // 横道（交差点の先の道）。見た目だけで、走れる路面ではない
  buildSideRoads() {
    const pos = [], uv = [];
    for (const r of this.data.side) {
      if (this.town) { let dm = 1e9; for (let i = 1; i + 1 < r.length; i += 2) { const q = this.nearestRoad(r[i], r[i + 1], null); if (q) dm = Math.min(dm, q.d - q.hw); } if (dm <= 45) continue; } // コースから見える道は town.js が作る
      const w = r[0] / 2, P = [];
      for (let i = 1; i + 1 < r.length; i += 2) P.push([r[i], r[i + 1]]);
      let along = 0;
      for (let i = 0; i < P.length - 1; i++) {
        const [ax, az] = P[i], [bx, bz] = P[i + 1];
        const dx = bx - ax, dz = bz - az, L = Math.hypot(dx, dz) || 1, nx = -dz / L * w, nz = dx / L * w;
        const ya = this.terrainRaw(ax, az) + 0.08, yb = this.terrainRaw(bx, bz) + 0.08;
        const q = [[ax - nx, ya, az - nz], [ax + nx, ya, az + nz], [bx + nx, yb, bz + nz], [bx - nx, yb, bz - nz]];
        const u0 = along / 6, u1 = (along + L) / 6; along += L;
        for (const k of [0, 1, 2, 0, 2, 3]) { pos.push(...q[k]); uv.push(k === 1 || k === 2 ? 1 : 0, k < 2 ? u0 : u1); }
      }
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
    geo.computeVertexNormals();
    const mat = new THREE.MeshLambertMaterial({ color: 0x5c5e61, map: this.roadMat ? this.roadMat.map : null, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -4 });
    const m = new THREE.Mesh(geo, mat); m.receiveShadow = true;
    return m;
  }

  // 建物（地理院の建物の形を上に伸ばした単色の箱。高さは推定）。1つの形にまとめて描く
  buildBuildings() {
    // 家・店：壁＋切妻屋根（いぶし銀・黒・こげ茶の瓦色）。大きな建物・形が四角でない建物は平らな屋根。
    // 寺（善光寺の本堂・門・堂、種類 9001〜9003）：濃い木の壁＋入母屋の大屋根（門は2段）[推]
    const pos = [], col = [];
    const c = new THREE.Color();
    const WALL = [0xd9d4c7, 0xcfc9bb, 0xe3ded2, 0xbfb8a8, 0xd4cfc4, 0xa9a397, 0xc8bfae, 0x9c958a];
    const TWALL = [0xe8e3d6, 0xddd6c6, 0xefebe1, 0xcfc4b0, 0xd9cdb8, 0xb9a88f, 0xe3dccb, 0xa58f78, 0xc9c6bf, 0xf0ede5]; // 街なか：白いしっくい・ベージュ・木の茶 [推]
    const FLAT = [0x5a5f66, 0x6b6f73, 0x4d5866, 0x7a7d80];
    const TILE = [0x3d4248, 0x45494e, 0x2f3236, 0x4f4a45, 0x3a3f47, 0x553f33];
    const tri3 = (a, b, d, cl) => { pos.push(...a, ...b, ...d); col.push(...cl, ...cl, ...cl); };
    const quad = (a, b, d, e, cl) => { tri3(a, b, d, cl); tri3(a, d, e, cl); };
    // 一番小さい外接長方形（中心、長い向き u、短い向き v、半分の長さ A・B）
    const obb = (pts) => {
      let best = null;
      for (let i = 0; i < pts.length; i++) {
        const [ax, az] = pts[i], [bx, bz] = pts[(i + 1) % pts.length];
        const L = Math.hypot(bx - ax, bz - az); if (L < 0.5) continue;
        const ux = (bx - ax) / L, uz = (bz - az) / L;
        let u0 = Infinity, u1 = -Infinity, v0 = Infinity, v1 = -Infinity;
        for (const [x, z] of pts) { const u = x * ux + z * uz, v = -x * uz + z * ux; u0 = Math.min(u0, u); u1 = Math.max(u1, u); v0 = Math.min(v0, v); v1 = Math.max(v1, v); }
        const area = (u1 - u0) * (v1 - v0);
        if (!best || area < best.area) best = { area, ux, uz, u0, u1, v0, v1 };
      }
      let { ux, uz, u0, u1, v0, v1 } = best;
      if (u1 - u0 < v1 - v0) { [ux, uz] = [-uz, ux]; [u0, u1, v0, v1] = [v0, v1, -u1, -u0]; } // u を長い向きに
      const cu = (u0 + u1) / 2, cv = (v0 + v1) / 2;
      return { area: best.area, ux, uz, A: (u1 - u0) / 2, B: (v1 - v0) / 2, cx: cu * ux - cv * uz, cz: cu * uz + cv * ux };
    };
    // 長方形の中の点 (u, v) と高さ y → 世界の座標
    const P = (o, u, v, y) => [o.cx + u * o.ux - v * o.uz, y, o.cz + u * o.uz + v * o.ux];
    // 入母屋の屋根：軒 (A,B,eaveY) から、途中までは四方に下る屋根、上は切妻（妻は縦の三角）
    const irimoya = (o, A, B, eaveY, ridgeY, cl, clGable) => {
      const k = (ridgeY - eaveY) / B, midY = eaveY + (ridgeY - eaveY) * 0.5, d = (midY - eaveY) / k;
      const a2 = A - d, b2 = B - d;
      const e = [P(o, -A, -B, eaveY), P(o, A, -B, eaveY), P(o, A, B, eaveY), P(o, -A, B, eaveY)];
      const m = [P(o, -a2, -b2, midY), P(o, a2, -b2, midY), P(o, a2, b2, midY), P(o, -a2, b2, midY)];
      for (let i = 0; i < 4; i++) quad(e[i], e[(i + 1) % 4], m[(i + 1) % 4], m[i], cl);
      const r0 = P(o, -a2, 0, ridgeY), r1 = P(o, a2, 0, ridgeY);
      quad(m[0], m[1], r1, r0, cl); quad(m[2], m[3], r0, r1, cl);
      tri3(m[3], m[0], r0, clGable); tri3(m[1], m[2], r1, clGable);
    };
    const walls = (pts, y0, y1, cl) => {
      for (let i = 0; i < pts.length; i++) {
        const [ax, az] = pts[i], [bx, bz] = pts[(i + 1) % pts.length];
        quad([ax, y0, az], [bx, y0, bz], [bx, y1, bz], [ax, y1, az], cl);
      }
    };
    this.bldCells = new Set();
    let k = 0, bi = -1;
    for (const b of this.data.bld) {
      bi++;
      const h = b[0], code = b[1], pts = [];
      for (let i = 2; i + 1 < b.length; i += 2) pts.push([b[i], b[i + 1]]);
      if (pts.length < 3) continue;
      let lo = Infinity, hi = -Infinity, x0 = Infinity, x1 = -Infinity, z0 = Infinity, z1 = -Infinity;
      for (const [x, z] of pts) {
        const g = this.terrainRaw(x, z); lo = Math.min(lo, g); hi = Math.max(hi, g);
        x0 = Math.min(x0, x); x1 = Math.max(x1, x); z0 = Math.min(z0, z); z1 = Math.max(z1, z);
      }
      for (let gx = Math.floor((x0 - 2) / 4); gx <= Math.floor((x1 + 2) / 4); gx++)
        for (let gz = Math.floor((z0 - 2) / 4); gz <= Math.floor((z1 + 2) / 4); gz++) this.bldCells.add(gx * 100000 + gz);
      const y0 = lo - 0.6;
      k++;
      let fArea = 0;
      for (let i = 0; i < pts.length; i++) { const [ax, az] = pts[i], [bx, bz] = pts[(i + 1) % pts.length]; fArea += ax * bz - bx * az; }
      fArea = Math.abs(fArea) / 2;
      if (code >= 9001 && code <= 9003) {
        // 寺：壁は濃い木の色、屋根は檜皮（こげ茶）[推]
        const o = obb(pts);
        const wood = c.setHex(0x5e4330).toArray(), roof = c.setHex(code === 9001 ? 0x3e3029 : 0x433329).toArray(), gable = c.setHex(0x4a3628).toArray();
        const top = hi + h;
        if (code === 9002) { // 門（2階建て）：下に裳階の屋根、上に入母屋
          const e1 = hi + h * 0.28, e2 = hi + h * 0.58;
          walls(pts, y0, e1, wood);
          irimoya({ ...o }, o.A + 1.6, o.B + 1.6, e1, e1 + (o.B + 1.6) * 0.35, roof, gable);
          const o2 = { ...o }; const s2 = 0.82;
          walls(pts.map(([x, z]) => [o.cx + (x - o.cx) * s2, o.cz + (z - o.cz) * s2]), e1, e2, wood);
          irimoya(o2, o.A * 0.95 + 1.8, o.B * 0.95 + 1.8, e2, top, roof, gable);
        } else {
          const eave = hi + h * (code === 9001 ? 0.36 : 0.42);
          walls(pts, y0, eave, wood);
          irimoya(o, o.A + (code === 9001 ? 3.0 : 1.5), o.B + (code === 9001 ? 3.0 : 1.5), eave, top, roof, gable);
        }
        continue;
      }
      if (code >= 9021 && code <= 9024) {
        // 雲上殿・活禅寺：白っぽい壁の堂。9021 緑の銅板屋根、9022 灰色の瓦屋根、9023 六角・八角の堂（とがった屋根）。色は航空写真、高さと細部は [推]
        const o = obb(pts), wl = c.setHex(0xe6dfcf).toArray(), rf = c.setHex(code === 9021 ? 0x6f8f7d : 0x4a5057).toArray(), dk = c.setHex(0x55402f).toArray(), gb = c.setHex(0xd8cfbb).toArray(), post = c.setHex(0x8c4a35).toArray();
        const eave = hi + h * (code === 9023 ? 0.55 : 0.5), top = hi + h;
        walls(pts, y0, eave, wl); if (code === 9024) walls(pts.map(([x, z]) => [o.cx + (x - o.cx) * 1.003, o.cz + (z - o.cz) * 1.003]), y0, hi + 1.9, dk); // 腰から下は濃い木
        walls(pts.map(([x, z]) => [o.cx + (x - o.cx) * 1.004, o.cz + (z - o.cz) * 1.004]), eave - 0.9, eave - 0.45, post);
        if (code === 9023) { const s = (x, z) => [o.cx + (x - o.cx) * 1.25, eave, o.cz + (z - o.cz) * 1.25]; pts.forEach(([x, z], i) => { const [p, q] = pts[(i + 1) % pts.length]; tri3(s(x, z), s(p, q), [o.cx, top, o.cz], rf); }); }
        else irimoya(o, o.A + 1.6, o.B + 1.6, eave, top, rf, gb);
        continue;
      }
      if (code === 9011 || code === 9012) {
        // 宿坊：急な勾配の入母屋の大屋根（9011=茅葺き、9012=茅葺きに金属板をかぶせたもの）、白い漆喰の壁と木の腰壁 [推]
        const o = obb(pts), eave = hi + 3.0, B = o.B + 1.1, ridge = eave + Math.min(8.5, B * 0.95);
        const roof = c.setHex(code === 9011 ? [0x6f6350, 0x665b4a, 0x786b56][k % 3] : [0x5d3a31, 0x4a3e37, 0x474e55, 0x43524a, 0x6a4436][k % 5]).toArray();
        const wood = c.setHex(0x54443a).toArray(), plaster = c.setHex(0xe4ded0).toArray(), gable = c.setHex(0x5f4d3e).toArray(), cap = c.setHex(code === 9011 ? 0x4b4136 : 0x34302d).toArray();
        walls(pts, y0, hi + 1.3, wood); walls(pts, hi + 1.3, eave + 0.3, plaster);
        irimoya(o, o.A + 1.1, B, eave, ridge, roof, gable);
        // 棟の飾り（細長い箱）
        const a2 = o.A + 1.1 - B * 0.5 + 0.3, bx = [[-a2, -0.45], [a2, -0.45], [a2, 0.45], [-a2, 0.45]].map(([u, v]) => { const q = P(o, u, v, 0); return [q[0], q[2]]; });
        walls(bx, ridge - 0.5, ridge + 0.35, cap);
        quad([bx[0][0], ridge + 0.35, bx[0][1]], [bx[1][0], ridge + 0.35, bx[1][1]], [bx[2][0], ridge + 0.35, bx[2][1]], [bx[3][0], ridge + 0.35, bx[3][1]], cap);
        continue;
      }
      const rf = this.town ? this.town.D.roof[bi] : undefined; // 屋根の色（航空写真から）
      const wall = c.setHex(this.town?.D.wall?.[bi] ? this.town.D.wall[bi] : this.town ? TWALL[Math.floor(hash(k * 7 + 1) * TWALL.length)] : code === 3111 ? 0x8a8478 : WALL[k % WALL.length]).toArray();
      const o = obb(pts);
      const boxy = fArea / o.area > 0.72;
      if (code !== 3102 && fArea < 450 && boxy && o.B > 1.5) {
        // 切妻屋根：棟は長い向き。軒の出 0.45m、勾配は約 4.5寸 [推]
        const tile = c.setHex(rf ?? TILE[(k * 7) % TILE.length]).toArray();
        const ov = 0.45, rh = Math.min(3.2, (o.B + ov) * 0.45);
        const eave = hi + Math.max(2.4, h - rh * 0.6);
        walls(pts, y0, eave, wall);
        if (this.town) facade(this, quad, pts, eave, k, false);
        const A = o.A + ov, B = o.B + ov;
        const e = [P(o, -A, -B, eave), P(o, A, -B, eave), P(o, A, B, eave), P(o, -A, B, eave)];
        const r0 = P(o, -A, 0, eave + rh), r1 = P(o, A, 0, eave + rh);
        quad(e[0], e[1], r1, r0, tile); quad(e[2], e[3], r0, r1, tile);
        const g0 = P(o, -o.A, -o.B, eave), g1 = P(o, -o.A, o.B, eave), g2 = P(o, o.A, o.B, eave), g3 = P(o, o.A, -o.B, eave);
        tri3(g0, g1, P(o, -o.A, 0, eave + rh * (o.B / B)), wall); tri3(g2, g3, P(o, o.A, 0, eave + rh * (o.B / B)), wall);
        continue;
      }
      // 平らな屋根（ビル・大きな建物・形が複雑な建物）
      const y1 = hi + h;
      const roof = c.setHex(rf ?? FLAT[(k * 7) % FLAT.length]).toArray();
      walls(pts, y0, y1, wall);
      if (this.town) facade(this, quad, pts, y1, k, fArea > 160);
      const tri = THREE.ShapeUtils.triangulateShape(pts.map(([x, z]) => new THREE.Vector2(x, z)), []);
      for (const t of tri) for (const i of t) { pos.push(pts[i][0], y1, pts[i][1]); col.push(...roof); }
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    geo.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
    geo.computeVertexNormals();
    const mat = new THREE.MeshLambertMaterial({ vertexColors: true, flatShading: true, side: THREE.DoubleSide });
    const m = new THREE.Mesh(geo, mat); m.castShadow = true; m.receiveShadow = true;
    this.bldMat = seasonal(mat, 'roof');
    return m;
  }

  // 建物の多さ：60m マスとまわり8マスの建物の数（12 以上を街とみなす）
  townAt(x, z) {
    if (!this._bc) {
      this._bc = new Map();
      for (const b of this.data.bld || []) { const k = Math.floor(b[2] / 60) * 100000 + Math.floor(b[3] / 60); this._bc.set(k, (this._bc.get(k) || 0) + 1); }
    }
    const cx = Math.floor(x / 60), cz = Math.floor(z / 60); let c = 0;
    for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) c += this._bc.get((cx + i) * 100000 + cz + j) || 0;
    return c;
  }

  // 植生：地理院の地図記号（植生の範囲の中に点で置かれている）の、いちばん近いものをその場所の植生とみなす [推]
  // 戻り値 0=不明（地図記号が遠い） 1=針葉樹林 2=広葉樹林 3=田・畑・果樹園（木なし） 4=荒地・笹地（まばら）
  vegAt(x, z) {
    if (!this._veg) {
      const G = new Map(), C = 130;
      for (const [code, vx, vz] of this.data.veg || []) {
        const t = code === 6322 || code === 6323 ? 1 : code === 6321 || code === 6324 ? 2 : code === 6326 || code === 6327 ? 4 : 3;
        const k = Math.floor(vx / C) * 100000 + Math.floor(vz / C);
        if (!G.has(k)) G.set(k, []);
        G.get(k).push([vx, vz, t]);
      }
      this._veg = { G, C };
    }
    const { G, C } = this._veg;
    // 境目を少し揺らして、まっすぐな境界にならないようにする
    x += noise2(x * 0.02, z * 0.02) * 60; z += noise2(x * 0.02 + 7, z * 0.02) * 60;
    const cx = Math.floor(x / C), cz = Math.floor(z / C);
    let best = 0, bd = 260 * 260;
    for (let i = -2; i <= 2; i++) for (let j = -2; j <= 2; j++) {
      const L = G.get((cx + i) * 100000 + cz + j); if (!L) continue;
      for (const [vx, vz, t] of L) { const d = (vx - x) ** 2 + (vz - z) ** 2; if (d < bd) { bd = d; best = t; } }
    }
    return best;
  }

  buildTrees() {
    // 森：針葉樹（杉のような細長い形）と広葉樹（丸い形）。植生の地図記号で種類と量を変える
    const T = this.T;
    const leaf1 = (kind) => seasonal(new THREE.MeshLambertMaterial({ color: 0xffffff, flatShading: true }), kind), leafMats = [leaf1('cedar'), leaf1('broad')]; leafMats.push(leafMats[1]); const larch = this.data.larch; if (larch) leafMats.push(leaf1('larch')); // 白樺は広葉樹と同じ。カラマツは data.larch の列のある時だけ
    const matT = new THREE.MeshLambertMaterial({ color: 0x4e3d30, flatShading: true });
    this.treeMat = leafMats[1];
    const look = this.data.look, jz = this.data.jizo, leafy = look || jz, matB = leafy ? new THREE.MeshLambertMaterial({ color: 0x7c7466, flatShading: true }) : matT; // 碓氷峠の広葉樹は、幹が明るい灰色
    // 針葉樹：高さ1あたりの形（細い円すいを2段）。広葉樹：丸い冠
    const cedar = mergeGeos([
      new THREE.ConeGeometry(0.22, 0.62, 6).translate(0, 0.53, 0),
      new THREE.ConeGeometry(0.16, 0.42, 6).translate(0, 0.79, 0),
    ]);
    // 碓氷峠：道をおおう林。小さな葉のかたまりに分けて、間から日が差す（木もれ日）ようにする
    const broad = leafy ? mergeGeos([[0, 0.8, 0, 0.17], [0.2, 0.68, 0.07, 0.14], [-0.17, 0.7, -0.13, 0.15], [-0.05, 0.62, 0.22, 0.13], [0.08, 0.56, -0.22, 0.13], [-0.24, 0.53, 0.1, 0.11]].slice(0, this.lowDetail ? 3 : 6).map(([x, y, z, r]) => new THREE.IcosahedronGeometry(this.lowDetail ? r * 1.25 : r, 0).scale(1, 0.72, 1).translate(x, y, z))) : mergeGeos([
      new THREE.IcosahedronGeometry(0.3, 0).scale(1, 0.8, 1).translate(0, 0.68, 0),
      new THREE.IcosahedronGeometry(0.2, 0).translate(0.14, 0.52, 0.05),
    ]);
    const trunk = new THREE.CylinderGeometry(0.012, 0.02, 0.4, 5).translate(0, 0.2, 0);
    // 白樺：細い冠と、上まで見える白い幹
    const birch = mergeGeos([
      new THREE.IcosahedronGeometry(0.2, 0).scale(1, 1.35, 1).translate(0, 0.72, 0),
      new THREE.IcosahedronGeometry(0.15, 0).translate(0.08, 0.5, 0.05),
    ]);
    const spots = larch ? [[], [], [], []] : [[], [], []]; // [x, y, z, 高さ, 色の番号]
    let seed = 12345;
    const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
    const nearBld = (x, z) => this.bldCells && this.bldCells.has(Math.floor(x / 4) * 100000 + Math.floor(z / 4));
    const town = (x, z) => this.townAt(x, z) >= 12; // 街（建物が多い所）は木を少なく
    const kindAt = (v, x, z) => (v === 1 ? 0 : v === 2 ? 1 : noise2(x * 0.004 + 3, z * 0.004) > 0 ? 0 : 1);
    // 池の中・境内や駐車場・参道・池がよく見える区間には木を置かない
    const W0 = (this.data.water || []).map((w) => { const X = w.filter((_, i) => i % 2 === 1), Z = w.filter((_, i) => i > 0 && i % 2 === 0); return { X, Z, b: [Math.min(...X), Math.max(...X), Math.min(...Z), Math.max(...Z)] }; });
    const sSt = this.s[this.startIdx], inR = (L, s) => { for (const [a, b] of L || []) if (s - sSt >= a && s - sSt < b) return true; return false; };
    // 川・湖とグラウンド（data.river・field）：40m マスごとに形を持っておく
    const wet = new Map();
    const poly = (X, Z) => { const e = { X, Z }; for (let i = Math.floor(Math.min(...X) / 40); i <= Math.floor(Math.max(...X) / 40); i++) for (let j = Math.floor(Math.min(...Z) / 40); j <= Math.floor(Math.max(...Z) / 40); j++) { const k = i * 100000 + j; if (!wet.has(k)) wet.set(k, []); wet.get(k).push(e); } };
    for (const w of this.data.river || []) poly(w.filter((_, i) => i % 3 === 0), w.filter((_, i) => i % 3 === 2));
    for (const w of this.data.frames || []) poly(w.map((q) => q[0]), w.map((q) => q[1])); // 法枠の中
    for (const w of this.data.field || []) poly(w.filter((_, i) => i % 2 === 1), w.filter((_, i) => i > 0 && i % 2 === 0));
    const mouth = (i) => { for (const [a, b, k] of this.data.kinds || []) if (k === 4 && (i > a - 14 && i < a || i > b && i < b + 14)) return true; return false; }; // スノーシェッドの入口の前
    const blocked = (x, z, r) => {
      if (r && this.data.rings && r.d < r.hw + 7 && mouth(r.i)) return true; // 入口の看板が見えるように
      if (r && this.shed[r.i] && r.d < r.hw + (this.shed[r.i] === 3 ? 3.2 : 19)) return true; // 洞門の上
      for (const { X, Z } of wet.get(Math.floor(x / 40) * 100000 + Math.floor(z / 40)) || []) {
        let c = false;
        for (let i = 0, j = X.length - 1; i < X.length; j = i++) if ((Z[i] > z) !== (Z[j] > z) && x < (X[j] - X[i]) * (z - Z[i]) / (Z[j] - Z[i]) + X[i]) c = !c;
        if (c) return true;
      }
      for (const { X, Z, b } of W0) {
        if (x < b[0] || x > b[1] || z < b[2] || z > b[3]) continue;
        let c = false;
        for (let i = 0, j = X.length - 1; i < X.length; j = i++) if ((Z[i] > z) !== (Z[j] > z) && x < (X[j] - X[i]) * (z - Z[i]) / (Z[j] - Z[i]) + X[i]) c = !c;
        if (c) return true;
      }
      for (const [sx, sz, sr] of [...(this.data.yard || []), ...(this.data.open || [])]) if ((x - sx) ** 2 + (z - sz) ** 2 < sr * sr) return true; // open = 木だけ置かない（ダムのまわり）
      for (const [ax, az, bx, bz, w] of this.data.clear || []) {
        const dx = bx - ax, dz = bz - az, t = Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz)));
        if (Math.hypot(x - ax - dx * t, z - az - dz * t) < w) return true;
      }
      return !!(r && this.data.openView && r.d < 45 && inR(this.data.openView, r.s));
    };
    // 見晴らしのために木を減らす範囲（data.thin = [x, z, 半径, 残す割合]）。残す木も低い広葉樹にする
    const alp = this.data.alpine, pineAt = (i) => { const s = this.s[i] - sSt; for (const [a, b, k] of this.data.pines || []) if (s >= a && s < b) return k; return 0; }; // 高い山：木は低い
    const jwAt = (m) => jz.wood.find(([a, b]) => m >= a && m < b);
    const thinAt = (x, z) => { let k = 1; for (const [a, b, r, q] of this.data.thin || []) if ((x - a) ** 2 + (z - b) ** 2 < r * r) k = Math.min(k, q); return k; };
    const add = (x, z, v, near, r) => {
      const th = thinAt(x, z);
      if (th < 1) { if (rnd() > th) return; const w = workAt(this, r), e = [3.5 + rnd() * 4, rnd()]; if (!w || w.ok) spots[1].push([x, w ? w.y : this.terrainRaw(x, z), z, ...e]); return; }
      const ya = alp && this.terrainRaw(x, z);
      if (alp && v === 4) { const w = workAt(this, r); if (!w || w.ok) spots[0].push([x, w ? w.y : ya, z, 4 + rnd() * 5, rnd()]); return; } // 渋峠：ササ原に立つ低いオオシラビソ
      if (this.cover && ya > 2480) return; // 森林限界より上
      let k = kindAt(v, x, z);
      if (near && this.data.birch && k === 1 && rnd() < 0.4) { const r = this.nearestRoad(x, z, null); if (r && inR(this.data.birch, r.s)) k = 2; }
      const jw = jz && r && r.d < r.hw + 45 && v < 3 ? jwAt(r.s - sSt) : null; if (jw) k = rnd() < jw[r.lat > 0 ? 3 : 2] ? 0 : 1; // 地蔵峠：道の左右ごとの、杉と広葉樹の割合
      if (larch && k < 2 && r && r.d < 60 && inR(larch, r.s) && rnd() < 0.92) k = 3;
      const wood = look && r && r.d < r.hw + 30 && v < 3; if (wood) k = r.d < r.hw + 14 || rnd() < 0.9 ? 1 : 0; // 道のまわりは、ほとんどが広葉樹
      const H = jw ? (k ? 11 + rnd() * 6 : 19 + rnd() * 8) : wood && k === 1 ? 12 + rnd() * 6 : k === 0 ? 14 + rnd() * 12 : k === 3 ? 17 + rnd() * 7 : k === 2 ? 11 + rnd() * 6 : 8 + rnd() * 7; // 杉 14〜26m・広葉樹 8〜15m [推]
      const H1 = (alp ? clamp(1 - (ya - (this.data.treeBase || 1750)) / 500, 0.5, 1) : 1) * (v === 4 ? (mead ? 0.35 : 0.5) : near ? 0.8 + rnd() * 0.25 : 1) * H, w = workAt(this, r), e = rnd();
      if (!w) spots[k].push([x, this.terrainRaw(x, z), z, H1, e]); else if (w.ok) spots[k].push([x, w.y, z, H1, e]); // 擁壁の上の法面：吹付・法枠の中には植えない
    };
    // 1) 遠くの森（地形の上にばらまく）
    const W = (T.nx - 1) * T.cell, D = (T.nz - 1) * T.cell;
    const tries = (this.pads ? 0.25 : 1) * Math.min(90000, Math.floor(W * D / 220)) * (this.lowDetail ? this.cover ? 0.16 : 0.3 : 1) | 0; // iPhone などは少なく
    const mead = !!this.data.meadow, keep = [0.75, 0.9, 0.8, 0.02, mead ? 0.012 : 0.15]; // 草原には、ぽつんと立つ低い木だけ
    const seen = (x, z) => this.town && groundColor(this, x, z) !== null; // 航空写真から木の場所を読んだ範囲。ばらまかない
    for (let k = 0; k < tries; k++) {
      const x = T.x0 + rnd() * W, z = T.z0 + rnd() * D; if (seen(x, z)) continue;
      const v = this.vegAt(x, z);
      const forest = noise2(x * 0.008, z * 0.008);
      if (rnd() > (alp && v === 4 ? (this.cover ? 0 : 0.02) + 0.5 * pineAt((this.nearestRoad(x, z, null) || { i: 0 }).i) : keep[v]) * (v === 1 || v === 2 ? 1 : forest > -0.05 ? 1 : 0.1) * (town(x, z) ? 0.04 : 1)) continue;
      const r = this.nearestRoad(x, z, null);
      if (this.pads ? this.padOut(x, z) < 45 : r && r.d < r.hw + 9) continue;
      if (nearBld(x, z) || blocked(x, z, r)) continue;
      add(x, z, v, false, r);
    }
    // 2) 道ぞいの森。区間ごとに密度を変え、森の区間は道の両側に何列も並べる（木のトンネル）
    for (const [x, z, h] of this.data.trees || []) spots[this.town && h > 11 && rnd() < 0.3 ? 0 : 1].push([x, this.terrainRaw(x, z), z, h, rnd()]); // 場所の決まった立ち木
    for (let i = 2; i < this.n - 2 && !this.pads; i += 2) {
      if (this.kind[i] !== 0 || this.town) continue;
      const dx = this.px[i + 1] - this.px[i - 1], dz = this.pz[i + 1] - this.pz[i - 1], L = Math.hypot(dx, dz) || 1;
      const sect = noise1(i * 0.004 + 11) + 0.5; // 0〜1：区間ごとの密さ
      for (const side of [0, 1]) {
        if (this.wallH && this.wallH[side][i] > 0) continue;
        const sg = side ? 1 : -1;
        const base = this.hw[i] + this.shoulder + (this.rail && this.rail[side][i] ? 3.2 : this.circuit ? 0.7 : 2.0);
        const v = this.vegAt(this.px[i] + (-dz / L) * sg * 15, this.pz[i] + (dx / L) * sg * 15);
        let dens = v === 1 || v === 2 ? 0.35 + sect * 0.65 : v === 0 ? 0.15 + sect * 0.35 : v === 4 ? (alp ? pineAt(i) : mead ? 0.006 : 0.1) : 0.02;
        if (this.circuit && v !== 3) dens = Math.max(dens, 0.45 + sect * 0.5); // 群サイ：立ち木が道のすぐそばまで迫る
        if (look && v < 3) dens = Math.max(dens, 0.72 + sect * 0.28); // 碓氷峠：谷側も、道の上まで枝がおおう
        const jw = jz && v < 3 ? jwAt(this.s[i] - sSt) : null; if (jw) dens = jw[4 + side];
        if (town(this.px[i], this.pz[i])) dens = 0.03;
        for (let row = 0; row < (this.lowDetail ? 3 : 6); row++) {
          if (rnd() > dens * (1 - row * 0.08)) continue;
          const off = sg * (base + row * 4.2 + rnd() * 3);
          const x = this.px[i] + (-dz / L) * off + (rnd() - 0.5) * 3, z = this.pz[i] + (dx / L) * off + (rnd() - 0.5) * 3;
          const r = this.nearestRoad(x, z, null);
          if (r && r.d < r.hw + this.shoulder + (this.circuit ? 0.6 : 1.5)) continue;
          if (nearBld(x, z) || blocked(x, z, r)) continue;
          add(x, z, v, true, r);
        }
      }
    }
    // 2b) 擁壁と切土の上の森（草の法面の上のほうと、切土の外の元の山）
    for (let i = 2; i < this.n - 2 && this.works; i += this.lowDetail ? 4 : 2) for (const side of [0, 1]) {
      const p = this.works[side][i]; if (!p) continue;
      const a = this.px[i + 1] - this.px[i - 1], b = this.pz[i + 1] - this.pz[i - 1], L = Math.hypot(a, b) || 1, u = (k) => hash(i * 37 + side * 5 + k * 101), jw = jz ? jwAt(this.s[i] - sSt) : null, o0 = look || jw && p.type !== 1 ? p.o2 + 2.6 : p.oc + 1.8;
      for (let row = 0; row < ((look || jw) && !this.lowDetail ? 5 : 3); row++) {
        const o = o0 + row * 4.5 + u(row) * 3.5; if (o > p.E - 0.5) break;
        const sg = side ? 1 : -1, x = this.px[i] - b / L * sg * o + (u(row + 10) - 0.5) * 2, z = this.pz[i] + a / L * sg * o + (u(row + 20) - 0.5) * 2, v = this.vegAt(x, z);
        if ((v > 2 && !jw) || u(row + 30) > (jw ? jw[4 + side] : look ? 0.8 : v === 0 ? 0.22 : 0.6) * thinAt(x, z) || town(x, z)) continue;
        const r = this.nearestRoad(x, z, null), w = workAt(this, r); if (!w || !w.ok || nearBld(x, z) || blocked(x, z, r)) continue;
        const k = jw ? (u(row + 60) < jw[2 + side] ? 0 : 1) : look ? (row < 2 || u(row + 60) < 0.92 ? 1 : 0) : larch && inR(larch, this.s[i]) && u(row + 70) < 0.9 ? 3 : kindAt(v, x, z); spots[k].push([x, w.y, z, jw && !k ? 18 + u(row + 40) * 8 : (look || jw) && k ? 11 + u(row + 40) * 6 : k === 3 ? 16 + u(row + 40) * 6 : k === 0 ? 11 + u(row + 40) * 11 : 6 + u(row + 40) * 7, u(row + 50)]);
      }
    }
    // 3) 境内（data.sacred の円）：太く背の高い杉とケヤキ（20〜32m）[推]
    for (const [sx, sz, sr] of this.town ? [] : this.data.sacred || []) {
      const tries = Math.floor(Math.PI * sr * sr / 160);
      for (let t = 0; t < tries; t++) {
        const a = rnd() * 6.283, r = Math.sqrt(rnd()) * sr, x = sx + Math.cos(a) * r, z = sz + Math.sin(a) * r;
        if (nearBld(x, z)) continue;
        const rr = this.nearestRoad(x, z, null);
        if (rr && rr.d < rr.hw + this.shoulder + 7) continue;
        if (Math.abs(x - sx) < 28) continue; // 本堂の前後（参道と広場）は空ける
        if (this.bldCells && [[-8, 0], [8, 0], [0, -8], [0, 8]].some(([dx, dz]) => nearBld(x + dx, z + dz))) continue; // 建物のすぐそばは避ける
        const kk = rnd() < 0.6 ? 0 : 1;
        spots[kk].push([x, this.terrainRaw(x, z), z, kk === 0 ? 20 + rnd() * 8 : 15 + rnd() * 6, rnd()]);
      }
    }
    // 4) 神木・参道の杉（data.giant = x, z, 高さ）
    for (const [x, z, h] of this.data.giant || []) spots[0].push([x, this.terrainRaw(x, z), z, h, rnd()]);
    if (this.mate) spots.forEach((L, k) => { spots[k] = L.filter((t) => { const r = this.roadAt(t[0], t[2]), q = this.nearestRoad(t[0], t[2], null); return !(r && r.kind !== 2 && r.d < r.hw + 9) && !(q && q.kind !== 2 && q.d < q.hw + 9) && !overHighway(this, t[0], t[2]); }); }); // 反対側の車線・新幹線の高架・上を渡る橋
    if (this.workSpots?.length) spots.forEach((L, k) => { spots[k] = L.filter((t) => !inWorkSpot(this, t[0], t[2])); }); // 工事現場・除雪車の場所はあけておく
    // 色：針葉樹は暗い緑、広葉樹は明るめの緑（季節感は後で）
    const COL = [[0x2f4a2c, 0x34502f, 0x29432a, 0x3a5533], [0x4f7a3a, 0x5d8540, 0x46703a, 0x6a8a45], [0x7fa04c, 0x8aa850, 0x739648, 0x95ad58], [0x5f8a42, 0x6b9548, 0x557f3e, 0x76a050]];
    if (leafy) COL[1] = [0x6d9440, 0x7ea548, 0x618a3c, 0x90b450]; // 日の通る若い葉の明るさ
    // 木もれ日：広葉樹の影に、葉のすき間の穴をあける（影を作る計算の中だけ。描く回数は同じ）
    const leafShade = leafy ? new THREE.MeshDepthMaterial({ side: THREE.DoubleSide }) : null;
    if (leafShade) leafShade.onBeforeCompile = (sh) => {
      sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vLeaf;').replace('#include <project_vertex>', '#include <project_vertex>\n#ifdef USE_INSTANCING\nvLeaf = (instanceMatrix * vec4(transformed, 1.0)).xyz;\n#else\nvLeaf = transformed;\n#endif');
      sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vLeaf;').replace('void main() {', 'void main() {\n vec3 lq = vLeaf * 2.1; if (sin(lq.x + sin(lq.z * 0.7 + lq.y)) * sin(lq.z * 1.13 + sin(lq.y * 0.8 + lq.x * 0.6)) + 0.45 * sin(lq.x * 2.7 + lq.y * 1.9) * sin(lq.z * 2.9) > -0.04) discard;');
    };
    const g = new THREE.Group();
    const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), sc = new THREE.Vector3(), p = new THREE.Vector3(), c = new THREE.Color();
    const up = new THREE.Vector3(0, 1, 0);
    // 描き方：地図を区画に分け、画面に入る区画だけ描く。近い区画は細かい形＋幹＋影、遠い区画は簡単な形（面の数は約1/4、影なし）
    // 道から離れた区画は近くならないので、大きくまとめて簡単な形だけにする
    const NEAR = this.treeNear = this.lowDetail ? 110 : 450, CELL = this.lowDetail ? 200 : 300, BIG = 2000;
    const whiteMat = new THREE.MeshLambertMaterial({ color: 0xe6e2d8, flatShading: true });
    const birchTrunk = new THREE.CylinderGeometry(0.007, 0.012, 0.8, 5).translate(0, 0.4, 0);
    const farBall = (rx, y0, y1) => new THREE.OctahedronGeometry(1, 0).scale(rx, (y1 - y0) / 2, rx).translate(0, (y0 + y1) / 2, 0);
    const near = [[cedar, trunk, matT], [broad, trunk, matB], [birch, birchTrunk, whiteMat]];
    const far = [new THREE.ConeGeometry(0.21, 0.92, 5, 1, true).translate(0, 0.54, 0), farBall(0.36, 0.22, 0.97), farBall(0.25, 0.25, 1.0)];
    if (larch) { // カラマツ：下枝の無いまっすぐな幹と、上半分の細い冠
      near.push([mergeGeos([[0.15, 0.3, 0.5], [0.12, 0.3, 0.68], [0.075, 0.3, 0.85]].map(([r, h, y], i) => new THREE.ConeGeometry(r, h, 5, 1, true).rotateY(i).translate(0, y, 0))), new THREE.CylinderGeometry(0.006, 0.014, 0.85, 5).translate(0, 0.42, 0), new THREE.MeshLambertMaterial({ color: 0x6b5a4c, flatShading: true })]);
      far.push(new THREE.ConeGeometry(0.14, 0.66, 5, 1, true).translate(0, 0.66, 0));
    }
    const roadCells = new Set(), reach = Math.ceil(NEAR / CELL);
    for (let i = 0; i < this.n; i += 10) {
      const cx = Math.floor(this.px[i] / CELL), cz = Math.floor(this.pz[i] / CELL);
      for (let ix = -reach; ix <= reach; ix++) for (let iz = -reach; iz <= reach; iz++) roadCells.add(`${cx + ix},${cz + iz}`);
    }
    this.treeCells = [];
    spots.forEach((L, k) => {
      const cells = new Map();
      L.forEach((s, i) => {
        let key = `${Math.floor(s[0] / CELL)},${Math.floor(s[2] / CELL)}`;
        if (!roadCells.has(key)) key = `B${Math.floor(s[0] / BIG)},${Math.floor(s[2] / BIG)}`;
        if (!cells.has(key)) cells.set(key, []);
        cells.get(key).push(i);
      });
      for (const [key, idx] of cells) {
        const lo = new THREE.InstancedMesh(far[k], leafMats[k], idx.length);
        const box = [1e9, -1e9, 1e9, -1e9];
        idx.forEach((i, j) => {
          const s = L[i], w = k === 0 ? 0.85 + s[4] * 0.3 : 0.9 + s[4] * 0.5; // 幅のばらつき
          p.set(s[0], s[1] - 0.3, s[2]); sc.set(s[3] * w, s[3], s[3] * w);
          q.setFromAxisAngle(up, s[4] * 6.28);
          lo.setMatrixAt(j, m4.compose(p, q, sc));
          lo.setColorAt(j, c.setHex(COL[k][Math.floor(s[4] * 4) % 4]).multiplyScalar(0.9 + hash(i * 7 + k) * 0.2));
          box[0] = Math.min(box[0], s[0]); box[1] = Math.max(box[1], s[0]); box[2] = Math.min(box[2], s[2]); box[3] = Math.max(box[3], s[2]);
        });
        lo.receiveShadow = true; g.add(lo);
        let hi = null;
        if (key[0] !== 'B') {
          const [leaf, tr, tm] = near[k];
          hi = [new THREE.InstancedMesh(leaf, leafMats[k], 0), new THREE.InstancedMesh(tr, tm, 0)];
          for (const m of hi) { m.instanceMatrix = lo.instanceMatrix; m.count = idx.length; m.castShadow = true; m.visible = false; g.add(m); } // 位置の表は共用
          if (leafShade && k === 1) hi[0].customDepthMaterial = leafShade;
          hi[0].instanceColor = lo.instanceColor; hi[0].receiveShadow = true;
        }
        this.treeCells.push({ box, lo, hi });
      }
    });
    if (this.lowDetail && this.pads) { // iPhone：4×4区画をまとめた遠くの木。まわり全部が遠い時は、こちらを1回で描く
      this.treeSupers = []; const S = new Map(), C3 = CELL * 4;
      for (const t of this.treeCells) { if (!t.hi) continue; const k = [t.lo.geometry.uuid, Math.floor((t.box[0] + t.box[1]) / 2 / C3), Math.floor((t.box[2] + t.box[3]) / 2 / C3)].join(); if (!S.has(k)) S.set(k, []); S.get(k).push(t); }
      for (const L of S.values()) {
        if (L.length < 2) continue;
        const m = new THREE.InstancedMesh(L[0].lo.geometry, L[0].lo.material, L.reduce((a, t) => a + t.lo.count, 0)); m.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(m.count * 3), 3); let at = 0;
        for (const { lo } of L) { m.instanceMatrix.array.set(lo.instanceMatrix.array, at * 16); m.instanceColor.array.set(lo.instanceColor.array.subarray(0, lo.count * 3), at * 3); at += lo.count; }
        m.receiveShadow = true; g.add(m); this.treeSupers.push({ m, L, box: L.reduce((b, t) => [Math.min(b[0], t.box[0]), Math.max(b[1], t.box[1]), Math.min(b[2], t.box[2]), Math.max(b[3], t.box[3])], [1e9, -1e9, 1e9, -1e9]) });
      }
    }
    this.treeCount = spots.reduce((a, L) => a + L.length, 0);
    return g;
  }


  // 毎コマ：カメラからの距離で、木の区画の細かい形と簡単な形を切り替える。霧で見えない区画は描かない
  // car = 影の範囲（140m角）の中心。リプレイの道ばたのカメラは車から離れているので、影を作る木は車からの距離で決める
  updateDetail(cam, fogFar, zoom = 1, car = cam) {
    const out = (b, p) => Math.hypot(Math.max(b[0] - p.x, 0, p.x - b[1]), Math.max(b[2] - p.z, 0, p.z - b[3])), NEAR = this.lowDetail ? this.treeNear * Math.min(2, zoom) * (this.wide || 1) : this.treeNear; // 望遠では、その分だけ遠くの木まで細かい形
    if (this.unseen) this.unseen.update(cam);
    // iPhone：カメラが 1.5m 動くまで（または山の陰の調べが進むまで）は、どの区画を描くかを決め直さない
    if (this.lowDetail && this.bundles) { const D = this.detailAt, u = this.unseen; if (D && D.u === u && D.at === u.at && D.zoom === zoom && D.fog === fogFar && Math.abs(D.x - cam.x) + Math.abs(D.z - cam.z) + Math.abs(D.cx - car.x) + Math.abs(D.cz - car.z) < 1.5) return; this.detailAt = { u, at: u.at, zoom, fog: fogFar, x: cam.x, z: cam.z, cx: car.x, cz: car.z }; }
    if (this.lightCells) cullSmall(this, cam, zoom);
    if (this.tubes) this.tubes.update(cam);
    for (const { box: b, lo, hi, unseen } of this.treeCells || []) {
      if (unseen?.off) { lo.visible = false; if (hi) hi[0].visible = hi[1].visible = false; continue; }
      const d = out(b, cam), near = !!hi && d < NEAR;
      lo.visible = !near && d < fogFar + 30;
      if (hi) hi[0].visible = hi[1].visible = near && d < fogFar + 30;
      if (near && this.lowDetail) hi[0].castShadow = hi[1].castShadow = out(b, car) < 85; // 影の範囲（140m角）に届く区画だけ
    }
    for (const { m, L, box: b, unseen } of this.treeSupers || []) {
      if (unseen?.off) { m.visible = false; continue; }
      const d = out(b, cam), far = d >= NEAR;
      m.visible = far && d < fogFar + 30; if (far) for (const t of L) t.lo.visible = false;
    }
  }

  buildMarkers() {
    // スタートとゴールの門
    const g = new THREE.Group();
    const mk = (idx, color) => {
      const hw = this.hw[idx];
      const gate = new THREE.Group();
      const mat = new THREE.MeshLambertMaterial({ color });
      const postG = new THREE.BoxGeometry(0.25, 4.2, 0.25);
      const p1 = new THREE.Mesh(postG, mat), p2 = new THREE.Mesh(postG, mat);
      p1.position.set(-hw - 0.6, 2.1, 0); p2.position.set(hw + 0.6, 2.1, 0);
      const bar = new THREE.Mesh(new THREE.BoxGeometry(hw * 2 + 1.45, 0.5, 0.2), mat);
      bar.position.set(0, 4.1, 0);
      gate.add(p1, p2, bar);
      for (const m of gate.children) m.castShadow = true;
      const line = new THREE.Mesh(new THREE.PlaneGeometry(hw * 2, 0.5), retro(new THREE.MeshBasicMaterial({ color: 0xffffff })));
      line.rotation.x = -Math.PI / 2; line.position.y = 0.04;
      gate.add(line);
      gate.position.set(this.px[idx], this.py[idx], this.pz[idx]);
      gate.rotation.y = this.yawAt(idx);
      g.add(gate);
    };
    mk(this.lineStart, 0x2c7be5);
    mk(this.lineFinish, 0xd64545);
    return g;
  }

  // 道路上の位置 idx での向き（yaw）
  yawAt(idx) {
    const i0 = Math.max(0, idx - 2), i1 = Math.min(this.n - 1, idx + 2);
    const dx = this.px[i1] - this.px[i0], dz = this.pz[i1] - this.pz[i0];
    return Math.atan2(-dx, -dz);
  }
}
Object.assign(Course.prototype, { padOut: padMethods.padOut });
