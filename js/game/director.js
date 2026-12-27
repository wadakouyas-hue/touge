// リプレイのカメラワーク（v0.128、yas「もっと充実させよう。足回りの動き、上から、三人称、すごく遠くから」）
// 走りの記録を先に読み、「どの撮り方で・いつからいつまで」を順番に決めていく。決め方は記録と時刻だけで決まるので、巻き戻しても同じ絵になる。
// どの撮り方も、カメラから車までの間に物が無いことを replaycam.js の Sight で確かめてから使う。長さ・距離・選ばれやすさはすべて [推]
import * as THREE from '../../vendor/three.module.js';
import { recordLift } from '../car/model.js';

const DT = 0.1; // 記録を読み直す間隔（秒）
const hash = (a, b = 0) => { const x = Math.sin(a * 127.1 + b * 311.7) * 43758.5453; return x - Math.floor(x); };
const clamp = (v, a, b) => Math.max(a, Math.min(b, v)), deg = 180 / Math.PI;
const ease = (k) => { k = clamp(k, 0, 1); return k * k * (3 - 2 * k); };

// w = 選ばれやすさ、min・max = 続ける長さ（秒）
const KINDS = {
  tv: { w: 30, min: 2.4, max: 7 }, // 道ばた
  pass: { w: 13, min: 2, max: 4.5 }, // 路面すれすれで通過を待つ
  chase: { w: 15, min: 3, max: 4.5 }, // 後ろから
  wheel: { w: 17, min: 2.4, max: 4 }, // 足回り
  side: { w: 15, min: 2.4, max: 4.5 }, // 並んで走る
  front: { w: 14, min: 2.4, max: 4.5 }, // 前から振り返る
  top: { w: 13, min: 2.4, max: 4.5 }, // 真上
  drone: { w: 15, min: 3, max: 6 }, // 斜め上をまわる
  heli: { w: 13, min: 3.5, max: 7 }, // 高い空から
  far: { w: 22, min: 4, max: 9 }, // すごく遠くから
  bonnet: { w: 6, min: 3, max: 4 },
};
// 画面の「カメラ」で選べる物。1つ目はおまかせ
export const RIGS = {
  mix: { name: 'おまかせ', kinds: Object.keys(KINDS) },
  wheel: { name: '足回り', kinds: ['wheel'] },
  near: { name: '並走・すれ違い', kinds: ['side', 'front', 'pass'] },
  air: { name: '上から', kinds: ['top', 'drone', 'heli'] },
  far: { name: '遠くから', kinds: ['far', 'heli'] },
};

export class Director {
  // cams = TrackCams、car = 車輪の取り付け位置を読む車、far = 遠くから見られる距離の上限(m)（霧・雨の日は短い）
  constructor(cams, rep, car, rig, far) {
    this.cams = cams; this.sight = cams.sight; this.course = cams.course; this.car = car; this.spec = car.spec; this.kinds = RIGS[rig].kinds; this.farMax = far;
    this.shots = []; this.cur = null; this.seed = Math.round((rep.time || 0) * 1000) % 997; // 走りごとに順番が変わる
    this.read(rep); this.end = this.t0;
  }
  // 記録を DT ごとに読み直し、向きと高さをならした物も作る（カメラが車の揺れと一緒に揺れないように）
  read(rep) {
    const d = rep.data, S = rep.stride, lift = recordLift(this.spec, rep), N = Math.max(2, Math.floor((d[(rep.n - 1) * S] - d[0]) / DT) + 1), mk = () => new Float32Array(N);
    this.t0 = d[0]; this.t1 = d[(rep.n - 1) * S]; this.N = N;
    const x = this.x = mk(), y = this.y = mk(), z = this.z = mk(), fx = mk(), fz = mk(), run = this.run = mk(); this.bump = mk(); this.slipF = mk(); this.slipR = mk(); this.brake = mk();
    for (let k = 0, i = 0; k < N; k++) {
      const t = this.t0 + k * DT; while (i < rep.n - 2 && d[(i + 1) * S] < t) i++;
      const a = i * S, b = a + S, u = clamp((t - d[a]) / Math.max(1e-4, d[b] - d[a]), 0, 1), L = (q) => d[a + q] + (d[b + q] - d[a + q]) * u;
      x[k] = L(1); y[k] = L(2) + lift; z[k] = L(3);
      const qx = d[a + 4], qy = d[a + 5], qz = d[a + 6], qw = d[a + 7], X = -2 * (qx * qz + qw * qy), Z = 2 * (qx * qx + qy * qy) - 1, l = Math.hypot(X, Z) || 1; fx[k] = X / l; fz[k] = Z / l;
      run[k] = k ? run[k - 1] + Math.hypot(x[k] - x[k - 1], z[k] - z[k - 1]) : 0;
      this.brake[k] = d[a + 17]; this.slipF[k] = Math.max(d[a + 32], d[a + 44]); this.slipR[k] = Math.max(d[a + 56], d[a + 68]); // 車輪ごとの sc（replay.js の並び）
      for (let w = 0; w < 4; w++) this.bump[k] += Math.abs(d[b + 29 + w * 12] - d[a + 29 + w * 12]) * 30;
    }
    const smooth = (v, r) => { for (let q = 0; q < 2; q++) { const c = Float64Array.from([0, ...v]); for (let i = 0; i < N; i++) c[i + 1] += c[i]; for (let i = 0; i < N; i++) { const a = Math.max(0, i - r), b = Math.min(N - 1, i + r); v[i] = (c[b + 1] - c[a]) / (b + 1 - a); } } return v; };
    this.fx = smooth(fx, 4); this.fz = smooth(fz, 4); this.sy = smooth(Float32Array.from(y), 4); smooth(this.bump, 8);
  }
  val(v, t) { const k = clamp((t - this.t0) / DT, 0, this.N - 1.001), i = Math.floor(k); return v[i] + (v[i + 1] - v[i]) * (k - i); }
  pose(t) {
    const fx = this.val(this.fx, t), fz = this.val(this.fz, t), l = Math.hypot(fx, fz) || 1;
    return { x: this.val(this.x, t), y: this.val(this.y, t), z: this.val(this.z, t), sy: this.val(this.sy, t), fx: fx / l, fz: fz / l };
  }
  // 走った跡に沿って、時刻 t の車から m メートル先（記録の終わりより先は、まっすぐ延ばす）
  ahead(t, m) {
    const want = this.val(this.run, t) + m; let a = Math.floor((t - this.t0) / DT), b = this.N - 1; a = clamp(a, 0, b - 1);
    if (this.run[b] <= want) { const p = this.pose(this.t1), r = want - this.run[b]; return { x: p.x + p.fx * r, y: p.sy, z: p.z + p.fz * r }; }
    while (b - a > 1) { const q = (a + b) >> 1; if (this.run[q] <= want) a = q; else b = q; }
    const u = (want - this.run[a]) / Math.max(1e-4, this.run[b] - this.run[a]), L = (v) => v[a] + (v[b] - v[a]) * u; return { x: L(this.x), y: L(this.sy), z: L(this.z) };
  }

  // 撮り方 s の、時刻 t のカメラ：[位置 x,y,z, 見る所 x,y,z, 上下の画角(度)]
  view(s, t, p = this.pose(t)) {
    const g = p.sy - this.spec.cgHeight, k = ease((t - s.from) / (s.want || 1)), rx = -p.fz, rz = p.fx; // g = 地面の高さ、r = 右の向き
    switch (s.kind) {
      case 'tv': { const d = Math.hypot(s.x - p.x, s.y - p.y, s.z - p.z); return [s.x, s.y, s.z, p.x, p.y + 0.6, p.z, clamp(2 * Math.atan(9 / d) * deg, 8, 60)]; }
      case 'pass': { const d = Math.hypot(s.x - p.x, s.y - p.y, s.z - p.z); return [s.x, s.y, s.z, p.x, p.y + 0.15, p.z, clamp(2 * Math.atan(3.4 / d) * deg, 9, 58)]; }
      case 'side': { const a = s.a0 + (s.a1 - s.a0) * k; return [p.x + rx * s.off + p.fx * a, g + s.h, p.z + rz * s.off + p.fz * a, p.x + p.fx * a * 0.35, g + 0.62, p.z + p.fz * a * 0.35, 46]; }
      case 'front': { const q = this.ahead(t, s.m0 + (s.m1 - s.m0) * k); return [q.x + rx * s.off, q.y - this.spec.cgHeight + s.h, q.z + rz * s.off, p.x, g + 0.7, p.z, 42]; }
      case 'top': return [p.x + p.fx * 2.5, g + s.h, p.z + p.fz * 2.5, p.x + p.fx * 2.5, g, p.z + p.fz * 2.5, 46];
      case 'drone': { const a = s.a0 + s.turn * (t - s.from), c = Math.cos(a), n = Math.sin(a); return [p.x + (p.fx * c + rx * n) * s.r, g + s.h, p.z + (p.fz * c + rz * n) * s.r, p.x + p.fx * 1.5, g + 0.6, p.z + p.fz * 1.5, 40]; }
      case 'heli': { const d = Math.hypot(s.dx, s.dz, s.h); return [p.x + s.dx, p.sy + s.h, p.z + s.dz, p.x + p.fx * 5, g, p.z + p.fz * 5, 2 * Math.atan((17 - 5 * k) / d) * deg]; }
      case 'far': { const d = Math.hypot(s.x - p.x, s.y - p.y, s.z - p.z); return [s.x, s.y, s.z, p.x + p.fx * 6, p.sy + 2, p.z + p.fz * 6, clamp(2 * Math.atan((s.v0 + (s.v1 - s.v0) * k) / d) * deg, 3, 40)]; }
    }
    return null; // 後ろから・ボンネット・足回りは main.js が、車そのものの位置と向きから決める
  }
  // 足回りのカメラ（車体に付いているので、車体から見た位置）：[位置, 見る所]
  wheelRig(s) {
    const h = this.car.wheels[s.i].hp, out = Math.sign(h.x), y = this.car.radius(this.car.wheels[s.i]) - this.spec.cgHeight;
    return [h.x + out * 1.15, y + 0.12, h.z + s.dz, h.x, y + 0.08, h.z + s.dz * 0.08];
  }

  // 時刻 t に、カメラから車が見えるか
  sees(s, t) {
    const p = this.pose(t), S = this.sight;
    if (s.kind === 'chase' || s.kind === 'bonnet') return true;
    if (s.kind === 'wheel') { const [a, b, c, e, f] = this.wheelRig(s), rx = -p.fz, rz = p.fx; return S.clear(p.x + rx * a - p.fx * c, p.y + b, p.z + rz * a - p.fz * c, p.x + rx * e * 0.9 - p.fx * c, p.y + f + 0.3, p.z + rz * e * 0.9 - p.fz * c); }
    const v = this.view(s, t, p), far = s.kind === 'far' || s.kind === 'heli';
    if (far && !this.overLand(v, p)) return false;
    return S.clear(v[0], v[1], v[2], p.x, p.y + 0.45, p.z) && (far || S.clear(v[0], v[1] + 0.25, v[2], p.x, p.y + 0.75, p.z));
  }
  // 地面と、そこに立つ木の高さ（田畑・草原には高い木がほとんど無い）
  top(x, z) { return this.course.terrainRaw(x, z) + (this.course.vegAt(x, z) >= 3 ? 6 : 24); }
  // 道から離れた所（Sight が面を集めていない所）の山と林の上を、見通しの線が通っているか
  overLand(v, p) {
    const T = this.course.T, d = Math.hypot(p.x - v[0], p.z - v[2]), n = Math.ceil(d / 12);
    if (v[0] < T.x0 + 5 || v[2] < T.z0 + 5 || v[0] > T.x0 + (T.nx - 1) * T.cell - 5 || v[2] > T.z0 + (T.nz - 1) * T.cell - 5) return false;
    for (let i = 0; i < n; i++) { const k = i / n, x = v[0] + (p.x - v[0]) * k, z = v[2] + (p.z - v[2]) * k; if (!this.sight.covers(x, z) && v[1] + (p.y - v[1]) * k < this.top(x, z)) return false; }
    return true;
  }
  // 撮り方 s を何秒続けられるか。遠くからの物は、木が一瞬よぎるくらいはよい
  hold(s, K) {
    const from = s.from, end = Math.min(this.t1, from + K.max), far = s.kind === 'far' || s.kind === 'heli', step = far ? 0.2 : 0.1, soft = far ? 1 : 0; let miss = 0, all = 0;
    if (soft) for (const q of [0.5, 0.95]) if (!this.sees(s, from + (end - from) * q * 0.6)) return 0;
    for (let t = from; t <= end; t += step) {
      if (this.sees(s, t)) { miss = 0; continue; }
      miss++; all++; if (miss > soft || all * step > (t - from) * 0.1 + step) return Math.max(0, t - miss * step - from);
    }
    return end - from;
  }

  // 撮り方ごとの、カメラの置き場所の候補
  *spots(kind, from, n) {
    const p = this.pose(from), N = n + this.seed, r = (q) => hash(N, q), flip = r(1) < 0.5 ? 1 : -1, s = { kind, from }, v = (this.val(this.run, Math.min(this.t1, from + 2)) - this.val(this.run, from)) / 2;
    if (kind === 'chase' || kind === 'bonnet') yield s;
    else if (kind === 'wheel') {
      // ブレーキ・ハンドルの時は前、後ろが流れている時は後ろ。左右は、外からの眺めが続かないように交互
      const k = clamp(Math.round((from - this.t0) / DT) + 5, 0, this.N - 1), rear = this.slipR[k] > 1.05 && this.slipR[k] > this.slipF[k] || (this.brake[k] < 0.1 && r(2) < 0.4), dz = r(3) < 0.6 ? 1.2 : -1.2;
      for (const [L, D] of [[flip, dz], [-flip, dz], [flip, -dz], [-flip, -dz]]) yield { ...s, i: (rear ? 2 : 0) + (L > 0 ? 1 : 0), dz: D };
    } else if (kind === 'side') for (const L of [flip, -flip]) for (const off of [4.4, 3.3]) yield { ...s, off: off * L, h: 0.7 + r(4) * 0.6, a0: -2.6 * flip, a1: 3 * flip };
    else if (kind === 'front') for (const off of [1.1 * flip, -1.1 * flip, 0]) yield { ...s, off, h: 0.75 + r(4) * 0.7, m0: r(5) < 0.5 ? 6.5 : 10, m1: r(5) < 0.5 ? 9.5 : 6 };
    else if (kind === 'top') for (const h of [26, 19, 13]) yield { ...s, h };
    else if (kind === 'drone') for (const a of [0.8, 0.5, 0.25]) for (const L of [flip, -flip]) for (const [rr, h] of [[16, 6.5], [10, 5]]) yield { ...s, a0: Math.PI * (1 + a * L), turn: 0.16 * L, r: rr, h };
    else if (kind === 'heli') for (let q = 0; q < 8; q++) { const a = r(6) * 6.28 + q * 2.4, R = 62 + 26 * hash(N, q + 20), h = 46 + 22 * hash(N, q + 30); yield { ...s, dx: Math.cos(a) * R, dz: Math.sin(a) * R, h }; }
    else if (kind === 'far') {
      const T = this.course.T, m = this.pose(Math.min(this.t1, from + 4)); // 4秒後の車を中心に、まわりを見渡す
      const L = []; for (const R of [620, 460, 330, 220]) if (R <= this.farMax) for (let q = 0; q < 9; q++) {
        const a = r(7) * 6.28 + q * 6.283 / 9, x = m.x + Math.cos(a) * R, z = m.z + Math.sin(a) * R; if (x < T.x0 || z < T.z0 || x > T.x0 + T.nx * T.cell || z > T.z0 + T.nz * T.cell) continue;
        const y = Math.max(this.top(x, z) + 2, m.y + R * 0.12); if (y - m.y > R * 0.75) continue; // 見下ろしすぎない
        L.push([(y - m.y) / R - (R > 400 ? 0.12 : 0) + hash(N, q + R) * 0.15, { ...s, x, y, z, v0: 46, v1: 15 }]);
      }
      for (const q of L.sort((a, b) => a[0] - b[0])) yield q[1]; // 低い所・遠い所から眺める物を先に試す
    } else { // 道ばた・路面すれすれ
      const near = this.course.nearestRoad(p.x, p.z, null, p.y); if (!near) return;
      const u = this.course.runS(near.s), list = kind === 'pass' ? [[0.25, 0.34], [0.5, 0.42], [-0.35, 0.3]] : [[2.5, 1.7], [2.5, 3.2], [5, 2.4], [5, 5], [8, 3.5], [8, 7], [13, 6]];
      for (const a of kind === 'pass' ? [v * 1.5, v * 2.2] : [v * 1.2, v * 2.2, v * 3.4]) for (const [off, h] of list) for (const L of [flip, -flip]) {
        const c = this.cams.at(this.course.loop ? (u + a) % this.cams.L : u + a), x = c.x + c.rx * L * (c.hw + off), z = c.z + c.rz * L * (c.hw + off);
        yield { ...s, x, y: (kind === 'pass' ? this.course.heightAt(x, z, null, c.y).h : Math.max(this.course.heightAt(x, z, null, c.y).h, c.y)) + h, z };
      }
    }
  }
  // 1つの撮り方で、いちばん長く見える置き場所
  *best(kind, from, n) {
    const K = KINDS[kind], room = this.t1 - from; let top = null;
    for (const s of this.spots(kind, from, n)) {
      yield; const h = this.hold(s, K); if (h < Math.min(K.min, room - 0.01)) continue;
      s.want = h; const q = h + (kind === 'far' ? hash(n, s.x) * 1.5 : hash(n, s.x || 0) * 2); if (!top || q > top.q) top = { ...s, q };
      if (h > K.max - 0.2 && kind !== 'tv') break; // 十分に長い
    }
    return top;
  }
  // 次の撮り方を1つ決める。走りの場面に合う物・しばらく出ていない物ほど選ばれやすい
  // 計算は置き場所1つごとに区切れる（走りながら少しずつ進めて、画面が引っかからないようにするため）
  *planning() {
    const from = this.end, n = this.shots.length, last = this.shots[n - 1], k0 = clamp(Math.round((from - this.t0) / DT), 0, this.N - 1), k1 = Math.min(this.N - 1, k0 + 25);
    let slip = 0, slipR = 0, brk = 0, bump = 0; for (let k = k0; k <= k1; k++) { slip = Math.max(slip, this.slipF[k]); slipR = Math.max(slipR, this.slipR[k]); brk = Math.max(brk, this.brake[k]); bump = Math.max(bump, this.bump[k]); }
    const speed = (this.run[k1] - this.run[k0]) / Math.max(DT, (k1 - k0) * DT);
    const plus = { wheel: (speed < 3 ? -20 : 0) + (brk > 0.35 ? 9 : 0) + clamp(bump * 8, 0, 12), side: slipR > 1.05 ? 10 : 0, drone: slipR > 1.05 ? 10 : 0, top: slip > 1 ? 5 : 0, pass: speed > 14 ? 5 : -30, tv: speed < 3 ? -20 : 0, far: speed < 6 ? -30 : 0 };
    const order = this.kinds.map((kind, i) => {
      let q = KINDS[kind].w + (plus[kind] || 0) + hash(n + this.seed, i + 50) * 26; const ago = n - 1 - this.shots.findLastIndex((s) => s.kind === kind);
      if (this.kinds.length > 1 && ago < n) q -= ago === 0 ? 100 : 26 / ago; // 同じ撮り方は続けない
      return [q, kind];
    }).sort((a, b) => b[0] - a[0]);
    let s = null; for (const [, kind] of order) if (s = yield* this.best(kind, from, n)) break;
    s ||= { kind: 'chase', from, want: 2 }; // どの撮り方もできない所（せまいトンネルなど）
    s.to = Math.min(this.t1, from + s.want); if (this.t1 - s.to < 1.2) s.to = this.t1 + 1;
    if (last && s.kind === 'chase' && last.kind === 'chase') last.to = s.to; else this.shots.push(s);
    this.end = s.to;
  }
  plan(ms = Infinity) {
    const t = performance.now(), j = this.job ||= this.planning(); do if (j.next().done) { this.job = null; return; } while (performance.now() - t < ms);
  }
  pick(t) {
    while (this.end <= t && this.end < this.t1) this.plan();
    const c = this.cur; if (c && c.from <= t && t < c.to) return c;
    return this.cur = this.shots.find((s) => t < s.to) || this.shots[this.shots.length - 1];
  }
  // この先の分を、1コマに約2ミリ秒ずつ決めておく
  prepare(t) { if (this.end < this.t1 && this.end < t + 25) this.plan(2); }

  // カメラを置く。戻り値 = 音を聞く場所（車に付いている時は null）
  shoot(cam, s, t, car) {
    cam.up.set(0, 1, 0);
    if (s.kind === 'wheel') {
      const [a, b, c, d, e, f] = this.wheelRig(s); cam.position.set(a, b, c).applyQuaternion(car.quat).add(car.pos);
      cam.up.applyQuaternion(car.quat); cam.lookAt(V.set(d, e, f).applyQuaternion(car.quat).add(car.pos)); cam.fov = 37; cam.updateProjectionMatrix(); return null;
    }
    const p = this.pose(t), v = this.view(s, t, p); cam.position.set(v[0], v[1], v[2]); if (s.kind === 'top') cam.up.set(p.fx, 0, p.fz);
    cam.lookAt(V.set(v[3], v[4], v[5])); cam.fov = v[6]; cam.updateProjectionMatrix();
    const d = cam.position.distanceTo(car.pos), bk = V.set(0, 0, 1).applyQuaternion(car.quat); // 音はマフラー側の方が大きい
    return { key: s.from, d: s.kind === 'far' || s.kind === 'heli' ? Math.min(d, 45) : d, back: (bk.x * (v[0] - car.pos.x) + bk.y * (v[1] - car.pos.y) + bk.z * (v[2] - car.pos.z)) / Math.max(1, d) }; // 遠くからは、音が消えないように 45m で止める
  }
}
const V = new THREE.Vector3();
