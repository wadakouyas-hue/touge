// リプレイ：走りの記録（1秒に約30回）と再生。保存は IndexedDB（ブラウザの中、数MB）に「直前」と「ベスト」の2本
import * as THREE from '../../vendor/three.module.js';
import { recordLift } from '../car/model.js';

// 1回分の記録の並び（Float32）
// 0 t, 1-3 pos, 4-7 quat, 8-10 vel, 11-13 accNG, 14 rpm, 15 speed, 16 throttle, 17 brake, 18 gear,
// 19 boost, 20 blowoff, 21 limiterCut（1 = 回転の上限、2 = 自動変速の人の操作でアクセルを戻している）, 22 surfaceRumble, 23 ハンドルの角度(度)
// 段の無い車（v0.111、gearless.js）: 18 は段の代わりに D = +100・S = +200。ハイブリッドは 19 = 電池の残り、20 = 0 EV・1 発電・2 直結
// 24〜: 車輪ごと12個 × 4 = center xyz, steer, rot, compression, contact, load, sc, slideSpeed, temp, 路面の rough（-1 = 浮いている）
const BASE = 24, PW = 12, STRIDE = BASE + PW * 4;
const HZ = 30;
const UP = new THREE.Vector3();

export class Recorder {
  constructor() { this.buf = new Float32Array(STRIDE * HZ * 60); this.n = 0; this.on = false; this.nextT = 0; }
  start() { this.n = 0; this.on = true; this.nextT = 0; }
  stop() { this.on = false; }
  // t = 計測の時間（秒）。前の記録から 1/30 秒たっていれば記録する
  capture(t, car, steerDeg) {
    if (!this.on || t < this.nextT) return;
    this.nextT = t + 1 / HZ - 1e-4;
    if ((this.n + 1) * STRIDE > this.buf.length) { const nb = new Float32Array(this.buf.length * 2); nb.set(this.buf); this.buf = nb; }
    const b = this.buf, o = this.n * STRIDE;
    const p = car.pos, q = car.quat, v = car.vel, a = car.accNG;
    b[o] = t; b[o + 1] = p.x; b[o + 2] = p.y; b[o + 3] = p.z; b[o + 4] = q.x; b[o + 5] = q.y; b[o + 6] = q.z; b[o + 7] = q.w;
    b[o + 8] = v.x; b[o + 9] = v.y; b[o + 10] = v.z; b[o + 11] = a.x; b[o + 12] = a.y; b[o + 13] = a.z;
    b[o + 14] = car.rpm; b[o + 15] = car.speed; b[o + 16] = car.input.throttle; b[o + 17] = car.input.brake; b[o + 18] = car.gear + (car.range === 'S' ? 200 : car.range ? 100 : 0);
    b[o + 19] = car.boost || 0; b[o + 20] = car.blowoff || 0; b[o + 21] = car.handCut ? 2 : car.limiterCut ? 1 : 0; b[o + 22] = car.surfaceRumble || 0; b[o + 23] = steerDeg || 0;
    if (car.spec.hybrid) { b[o + 19] = car.soc; b[o + 20] = car.hevMode; }
    car.wheels.forEach((w, i) => {
      const k = o + BASE + i * PW;
      b[k] = w.center.x; b[k + 1] = w.center.y; b[k + 2] = w.center.z; b[k + 3] = w.steer; b[k + 4] = w.rot;
      b[k + 5] = w.compression || 0; b[k + 6] = w.contact ? 1 : 0; b[k + 7] = w.load || 0; b[k + 8] = w.sc || 0; b[k + 9] = w.slideSpeed || 0;
      b[k + 10] = w.temp; b[k + 11] = w.contact && w.surface ? w.surface.rough : -1;
    });
    this.n++;
  }
  // 今から sec 秒前までの記録（走行中に止めた時のリプレイ、v0.177）
  tail(sec, meta) { let a = this.n - 1; const t = this.buf[a * STRIDE] - sec; while (a > 0 && this.buf[(a - 1) * STRIDE] >= t) a--; return { ...meta, stride: STRIDE, n: this.n - a, data: this.buf.slice(a * STRIDE, this.n * STRIDE) }; }
  take(meta) { return { ...meta, stride: STRIDE, n: this.n, data: this.buf.slice(0, this.n * STRIDE) }; }
}

// 再生：記録の時刻 t の状態を車に書き込む（物理の計算はしない）
export class Player {
  constructor(rep) {
    this.rep = rep; this.d = rep.data; this.n = rep.n; this.S = rep.stride;
    this.t0 = this.d[0]; this.t1 = this.d[(this.n - 1) * this.S];
    this.t = this.t0; this.speed = 1; this.playing = true; this.lastI = 0;
    this.q1 = new THREE.Quaternion(); this.q2 = new THREE.Quaternion();
  }
  get length() { return this.t1 - this.t0; }
  idx(t) { // t を挟む記録の番号
    let lo = 0, hi = this.n - 1;
    while (hi - lo > 1) { const m = (lo + hi) >> 1; if (this.d[m * this.S] <= t) lo = m; else hi = m; }
    return lo;
  }
  step(dt) {
    if (this.playing) this.t += dt * this.speed;
    if (this.t > this.t1) { this.t = this.t1; this.playing = false; }
    if (this.t < this.t0) { this.t = this.t0; }
  }
  seek(t) { this.t = Math.max(this.t0, Math.min(this.t1, t)); }
  apply(car, surfaces) {
    const S = this.S, d = this.d, i = this.idx(this.t), j = Math.min(this.n - 1, i + 1);
    const a = i * S, b = j * S, ta = d[a], tb = d[b];
    const u = tb > ta ? Math.max(0, Math.min(1, (this.t - ta) / (tb - ta))) : 0;
    const L = (k) => d[a + k] + (d[b + k] - d[a + k]) * u;
    car.pos.set(L(1), L(2), L(3));
    this.q1.set(d[a + 4], d[a + 5], d[a + 6], d[a + 7]); this.q2.set(d[b + 4], d[b + 5], d[b + 6], d[b + 7]);
    car.quat.copy(this.q1).slerp(this.q2, u);
    car.pos.addScaledVector(UP.set(0, 1, 0).applyQuaternion(car.quat), recordLift(car.spec, this.rep));
    car.vel.set(L(8), L(9), L(10)); car.accNG.set(L(11), L(12), L(13));
    car.rpm = L(14); car.speed = L(15); car.input.throttle = L(16); car.input.brake = L(17);
    { const g = d[a + 18]; car.gear = g % 100; car.range = g >= 200 ? 'S' : g >= 100 ? 'D' : null; } if (car.spec.hybrid) { car.soc = L(19); car.hevMode = d[a + 20]; } car.boost = car.spec.hybrid ? 0 : L(19); car.limiterCut = d[a + 21] === 1; car.handCut = d[a + 21] === 2; car.surfaceRumble = L(22);
    // ブローオフは「その瞬間」だけ鳴らす
    if (!car.spec.hybrid && this.playing && this.speed > 0 && i !== this.lastI) { for (let k = this.lastI + 1; k <= i && k < this.n; k++) if (d[k * S + 20] > 0) car.blowoff = d[k * S + 20]; }
    this.lastI = i;
    this.steerDeg = L(23);
    car.wheels.forEach((w, n) => {
      const k = BASE + n * PW;
      w.center.set(L(k), L(k + 1), L(k + 2)); w.steer = L(k + 3); w.rot = L(k + 4);
      w.compression = L(k + 5); w.contact = d[a + k + 6] > 0.5; w.load = L(k + 7); w.sc = L(k + 8); w.slideSpeed = L(k + 9); w.temp = L(k + 10);
      const r = d[a + k + 11], span = tb - ta; // 前後の滑り率は記録に無いので、車輪の回った量と車の速さから戻す
      w.slipRatio = span > 0.005 && w.contact ? Math.max(-1, Math.min(1, ((d[b + k + 4] - d[a + k + 4]) / span * car.radius(w) - car.speed) / Math.max(3, car.speed))) : 0;
      w.surface = r < 0 ? null : (surfaces.find((s) => Math.abs(s.rough - r) < 1e-3) || surfaces[0]);
    });
  }
}

// 再生は車の状態を書きかえるので、走っている途中や結果の画面から再生する時は、先に控えて後で戻す（v0.177）
const KEEP = ['rpm', 'speed', 'gear', 'range', 'soc', 'hevMode', 'boost', 'limiterCut', 'handCut', 'blowoff'], KEEPW = ['steer', 'rot', 'compression', 'contact', 'load', 'sc', 'slideSpeed', 'temp', 'slipRatio', 'surface'], KEEPV = ['pos', 'quat', 'vel', 'accNG'];
export function snapCar(car) {
  const pick = (o, L) => Object.fromEntries(L.map((k) => [k, o[k]])), a = pick(car, KEEP), v = KEEPV.map((k) => car[k].clone()), inp = { ...car.input }, W = car.wheels.map((w) => [pick(w, KEEPW), w.center.clone()]);
  return () => { Object.assign(car, a); KEEPV.forEach((k, i) => car[k].copy(v[i])); Object.assign(car.input, inp); car.wheels.forEach((w, i) => { Object.assign(w, W[i][0]); w.center.copy(W[i][1]); }); };
}

// --- 保存（IndexedDB） ---
const DB = 'touge', STORE = 'replays';
function open() {
  return new Promise((res, rej) => {
    const r = indexedDB.open(DB, 1);
    r.onupgradeneeded = () => r.result.createObjectStore(STORE);
    r.onsuccess = () => res(r.result); r.onerror = () => rej(r.error);
  });
}
// リプレイの記録 → ゴーストの記録（0.1秒ごとの位置と向き、timeattack.js の best と同じ並び）。「直前の走り」と走る時に使う（v0.148）
export function ghostOfReplay(rep) {
  if (!rep || rep.n < 10) return null;
  const D = rep.data, S = rep.stride, end = rep.end ?? rep.time, g = []; let a = 0;
  for (let k = 0; ; k++) {
    const t = k * 0.1; if (t > end) break; while (a < rep.n - 2 && D[(a + 1) * S] <= t) a++; if (D[(a + 1) * S] < t) break;
    const o = a * S, p = o + S, u = Math.max(0, Math.min(1, (t - D[o]) / Math.max(1e-6, D[p] - D[o]))), dot = D[o + 4] * D[p + 4] + D[o + 5] * D[p + 5] + D[o + 6] * D[p + 6] + D[o + 7] * D[p + 7], sg = dot < 0 ? -1 : 1;
    for (let j = 1; j <= 7; j++) g.push(D[o + j] + (D[p + j] * (j > 3 ? sg : 1) - D[o + j]) * u);
  }
  return { time: rep.time, splits: rep.splits || [], pens: rep.pens, ghost: g, h: rep.h, last: true };
}

export async function saveReplay(key, rep) {
  const db = await open();
  await new Promise((res, rej) => { const tx = db.transaction(STORE, 'readwrite'); tx.objectStore(STORE).put(rep, key); tx.oncomplete = res; tx.onerror = () => rej(tx.error); });
  db.close();
}
export async function loadReplay(key) {
  const db = await open();
  const v = await new Promise((res, rej) => { const r = db.transaction(STORE).objectStore(STORE).get(key); r.onsuccess = () => res(r.result || null); r.onerror = () => rej(r.error); });
  db.close();
  return v;
}
export async function deleteReplay(key) {
  const db = await open();
  await new Promise((res) => { const tx = db.transaction(STORE, 'readwrite'); tx.objectStore(STORE).delete(key); tx.oncomplete = res; tx.onerror = res; });
  db.close();
}
