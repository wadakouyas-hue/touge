// 走り方のレクチャーの検算：node tools/test_lesson.mjs（画面なし）。文の中の数値が教材の記録と合っているか、場面の時刻が正しい順か
import fs from 'fs';
import { makeCourse } from './ai/driver.mjs';
const { SCENES } = await import('../js/game/lesson.js'), m = JSON.parse(fs.readFileSync('data/lesson/gunsai_b.json')), b = fs.readFileSync('data/lesson/gunsai_b.bin'), d = new Float32Array(b.buffer.slice(b.byteOffset, b.byteOffset + b.length)), S = m.stride;
let ng = 0; const ok = (c, t) => { if (!c) ng++; console.log(c ? 'OK ' : 'NG ', t); };
ok(d.length === m.n * S && d.every(Number.isFinite), `教材 ${m.n}件・${m.time}秒`);
const c = makeCourse('gunsai_b', true), h = {}, V = [];
for (let i = 0; i < m.n; i++) {
  const o = i * S, w = (k, j) => d[o + 24 + k * 12 + j], L = [0, 1, 2, 3].map((k) => w(k, 7)), r = c.nearestRoad(d[o + 1], d[o + 3], h, d[o + 2]), q = d.slice(o + 4, o + 8);
  const f = [-2 * (q[0] * q[2] + q[3] * q[1]), -2 * (q[1] * q[2] - q[3] * q[0]), -(1 - 2 * (q[0] ** 2 + q[1] ** 2))];
  V.push({ t: d[o], L, v: d[o + 15] * 3.6, thr: d[o + 16], brk: d[o + 17], gear: d[o + 18] - 1, steer: d[o + 23], lat: -r.lat, sc: [0, 1, 2, 3].map((k) => w(k, 8)), temp: [0, 1, 2, 3].map((k) => w(k, 10)), dec: -(d[o + 11] * f[0] + d[o + 12] * f[1] + d[o + 13] * f[2]) / 9.81, slope: (c.py[r.i - 5] - c.py[r.i + 5]) / (c.s[r.i + 5] - c.s[r.i - 5]) * 100 });
}
const F = {
  mean: (A, g) => A.reduce((s, q) => s + g(q), 0) / A.length, share: (A, ks) => A.reduce((s, q) => s + ks.reduce((a, k) => a + q.L[k], 0), 0) / A.reduce((s, q) => s + q.L.reduce((a, x) => a + x), 0),
};
const K = { front: (A) => F.share(A, [0, 1]), fl: (A) => F.share(A, [0]), vmax: (A) => Math.max(...A.map((q) => q.v)), vmin: (A) => Math.min(...A.map((q) => q.v)), brake: (A) => F.mean(A, (q) => q.brk), thr: (A) => F.mean(A, (q) => q.thr), thrmax: (A) => Math.max(...A.map((q) => q.thr)), decel: (A) => F.mean(A, (q) => q.dec), lat: (A) => F.mean(A, (q) => q.lat), load: (A) => F.mean(A, (q) => q.L.reduce((a, x) => a + x)) / 9.81, steer: (A) => F.mean(A, (q) => q.steer), rear: (A) => F.mean(A, (q) => (q.sc[2] + q.sc[3]) / 2), scfl: (A) => F.mean(A, (q) => q.sc[0]), slope: (A) => F.mean(A, (q) => q.slope), gear: (A) => F.mean(A, (q) => q.gear), tempF: (A) => F.mean(A, (q) => (q.temp[0] + q.temp[1]) / 2), tempR: (A) => F.mean(A, (q) => (q.temp[2] + q.temp[3]) / 2) };
const t0 = V[0].t, t1 = V.at(-1).t; let last = -99;
SCENES.forEach((s, i) => {
  ok(s.from >= Math.max(t0, last - 0.2) && s.from <= s.stop && s.stop <= s.to && s.to <= t1 && !!s.b && !!s.c && (s.stop === s.from || !!s.a), `${i + 1} ${s.title} ${s.from}〜${s.to}`); last = s.from;
  for (const [k, a, z, lo, hi] of s.check || []) { const v = K[k](V.filter((q) => q.t >= a && q.t <= z)); ok(v >= lo && v <= hi, `   ${k} ${v.toFixed(2)}（${lo}〜${hi}）`); }
});
const bad = /攻め|レース|最速|ドリフト|タイムアタック|バトル/; ok(!SCENES.some((s) => bad.test(s.title + s.a + s.b + s.c)), '使わない言葉が無い');
console.log(ng ? `NG ${ng}件` : '全部OK');
