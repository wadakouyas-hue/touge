// リプレイ：走りの記録（1秒に約30回）と再生。保存は IndexedDB（ブラウザの中、数MB）に「直前」と「ベスト」の2本
import * as THREE from '../../vendor/three.module.js';
import { recordLift } from '../car/model.js';

// 1回分の記録の並び（Float32）
// 0 t, 1-3 pos, 4-7 quat, 8-10 vel, 11-13 accNG, 14 rpm, 15 speed, 16 throttle, 17 brake, 18 gear,
// 19 boost, 20 blowoff, 21 limiterCut, 22 surfaceRumble, 23 ハンドルの角度(度)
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
    b[o + 14] = car.rpm; b[o + 15] = car.speed; b[o + 16] = car.input.throttle; b[o + 17] = car.input.brake; b[o + 18] = car.gear;
    b[o + 19] = car.boost || 0; b[o + 20] = car.blowoff || 0; b[o + 21] = car.limiterCut ? 1 : 0; b[o + 22] = car.surfaceRumble || 0; b[o + 23] = steerDeg || 0;
    car.wheels.forEach((w, i) => {
      const k = o + BASE + i * PW;
      b[k] = w.center.x; b[k + 1] = w.center.y; b[k + 2] = w.center.z; b[k + 3] = w.steer; b[k + 4] = w.rot;
      b[k + 5] = w.compression || 0; b[k + 6] = w.contact ? 1 : 0; b[k + 7] = w.load || 0; b[k + 8] = w.sc || 0; b[k + 9] = w.slideSpeed || 0;
      b[k + 10] = w.temp; b[k + 11] = w.contact && w.surface ? w.surface.rough : -1;
    });
    this.n++;
  }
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
    car.gear = d[a + 18]; car.boost = L(19); car.limiterCut = d[a + 21] > 0.5; car.surfaceRumble = L(22);
    // ブローオフは「その瞬間」だけ鳴らす
    if (this.playing && this.speed > 0 && i !== this.lastI) { for (let k = this.lastI + 1; k <= i && k < this.n; k++) if (d[k * S + 20] > 0) car.blowoff = d[k * S + 20]; }
    this.lastI = i;
    this.steerDeg = L(23);
    car.wheels.forEach((w, n) => {
      const k = BASE + n * PW;
      w.center.set(L(k), L(k + 1), L(k + 2)); w.steer = L(k + 3); w.rot = L(k + 4);
      w.compression = L(k + 5); w.contact = d[a + k + 6] > 0.5; w.load = L(k + 7); w.sc = L(k + 8); w.slideSpeed = L(k + 9); w.temp = L(k + 10);
      const r = d[a + k + 11];
      w.surface = r < 0 ? null : (surfaces.find((s) => Math.abs(s.rough - r) < 1e-3) || surfaces[0]);
    });
  }
}

// 道ばたのカメラ：道の脇（左右交互）に 90〜140m ごとに置く。車が近づくと次のカメラに切りかわる
export class TrackCams {
  constructor(course) {
    this.cams = [];
    const L = course.loop ? course.lapLen : course.length;
    let s = 30, k = 0;
    const hash = (i) => { let x = Math.sin(i * 127.1) * 43758.5453; return x - Math.floor(x); };
    while (s < L) {
      const i = course.idxAtS(s), i1 = Math.min(course.n - 1, i + 1);
      const dx = course.px[i1] - course.px[i], dz = course.pz[i1] - course.pz[i], Ld = Math.hypot(dx, dz) || 1;
      const side = k % 2 ? 1 : -1, off = course.hw[i] + 3 + hash(k) * 5;
      const x = course.px[i] + (-dz / Ld) * off * side, z = course.pz[i] + (dx / Ld) * off * side;
      const g = course.heightAt(x, z, null, course.py[i]).h;
      this.cams.push({ s, x, y: Math.max(g, course.py[i]) + 1.6 + hash(k + 50) * 3, z });
      s += 90 + hash(k + 99) * 50; k++;
    }
    this.course = course; this.L = L; this.cur = -1;
    for (const c of this.cams) c.s = course.runS(c.s);
    this.cams.sort((a, b) => a.s - b.s);
  }
  // 車の位置 sCar（道に沿った距離）に合うカメラ：車がカメラの 60m 手前〜通り過ぎて 40m まで
  pick(sCar) {
    if (this.L && sCar >= this.L) sCar -= this.L;
    sCar = this.course.runS(sCar);
    let best = 0;
    for (let k = 0; k < this.cams.length; k++) if (this.cams[k].s - 60 <= sCar) best = k;
    if (sCar > this.cams[best].s + 40 && best + 1 < this.cams.length) best++;
    this.cur = best;
    return this.cams[best];
  }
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
