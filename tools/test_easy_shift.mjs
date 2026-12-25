// 普段の走りの自動変速（v0.95、アクセルの量に合わせる）の確認：node tools/test_easy_shift.mjs [車id|all] [比べる前の vehicle.js]
//   PART=0/3・1/3・2/3 を同時に走らせると早い
//   軽いアクセルで巡航の回転、踏み込み、坂、止まるまで、上げ下げの繰り返し。前の vehicle.js を渡すと、Sモードが前と1桁も変わらないかも見る
globalThis.localStorage = { getItem: () => null, setItem() {} };
import path from 'node:path';
import { Vehicle } from '../js/car/vehicle.js';
import { CARS } from '../js/car/cars.js';
const only = process.argv[2] && process.argv[2] !== 'all' ? process.argv[2] : null, V0 = process.argv[3] ? (await import(path.resolve(process.argv[3]))).Vehicle : null;
let ng = 0; const bad = (m) => { ng++; console.log('NG ', m); };
const surf = { name: '舗装', mu: 1, rough: 0.08, rolling: 0, bumpAmp: 0 };
const slope = (k) => { const n = Math.hypot(1, k); return { ground: (x, z) => ({ h: -z * k, nx: 0, ny: 1 / n, nz: k / n, surf }), heightAt: (x, z) => ({ h: -z * k }) }; };
const make = (s, k = 0, V = Vehicle, S = false) => { const c = new V(JSON.parse(JSON.stringify(s)), slope(k)); c.autoShift = c.autoClutch = true; c.sMode = S; c.ambient = 50; c.place(0, 0, 0); for (let i = 0; i < 300; i++) c.step(0.002); return c; };
const kmh = (c) => c.speed * 3.6;
// fn(時刻, 車) = 操作。変速の記録 [時刻, 前の段, 後の段, 回転] を返す
const run = (c, fn, sec) => { const S = []; let g = c.gear; for (let i = 0; i < sec * 500; i++) { Object.assign(c.input, { throttle: 0, brake: 0, steer: 0 }, fn(i * 0.002, c)); c.step(0.002); if (c.gear !== g) { S.push([i * 0.002, g - 1, c.gear - 1, Math.round(c.rpm)]); g = c.gear; } } return S; };
// 決めた速さを保つ運転（人のように少しずつ踏み足す）
const hold = (v, mx = 0.35) => { let I = 0; return (t, c) => { const e = v - kmh(c); I = Math.max(0, Math.min(mx, I + e * 0.002 * 0.02)); return { throttle: Math.max(0, Math.min(mx, I + e * 0.03)) }; }; };
const flips = (S) => { let n = 0; for (let i = 1; i < S.length; i++) if (S[i][0] - S[i - 1][0] < 2.5 && Math.sign(S[i][2] - S[i][1]) !== Math.sign(S[i - 1][2] - S[i - 1][1])) n++; return n; };
console.log('車 | 40km/h 巡航 | 60km/h 巡航 | 60から踏み込み | 6%の上り50km/h | 止まった時 | 全開0-100 普段/S');
const [part, of] = (process.env.PART || '0/1').split('/').map(Number);
for (const [i, s] of CARS.entries()) {
  if (i % of !== part) continue;
  if (only && s.id !== only) continue;
  const out = [], heavy = s.mass > 3000;
  const c = make(s); let S = run(c, hold(40), heavy ? 45 : 25); out.push(`${c.gear - 1}速${Math.round(c.rpm)}`);
  if (c.rpm > s.redline * 0.42) bad(`${s.id} 40km/h の巡航で回転が高い ${Math.round(c.rpm)}`); if (flips(S)) bad(`${s.id} 40km/h までに上げ下げの繰り返し ${JSON.stringify(S)}`);
  S = run(c, hold(60), heavy ? 60 : 30); out.push(`${c.gear - 1}速${Math.round(c.rpm)}`); if (Math.abs(kmh(c) - 60) > 5) bad(`${s.id} 60km/h を保てない ${kmh(c).toFixed(0)}`);
  if (c.rpm > s.redline * 0.46) bad(`${s.id} 60km/h の巡航で回転が高い ${Math.round(c.rpm)}`); if (flips(S.filter((q) => q[0] > 3))) bad(`${s.id} 60km/h の巡航で上げ下げの繰り返し ${JSON.stringify(S)}`);
  const still = run(c, hold(60), 10); if (still.length > 1) bad(`${s.id} 60km/h の一定の速さで変速した ${JSON.stringify(still)}`);
  const g0 = c.gear; S = run(c, () => ({ throttle: 1 }), 1.2); out.push(`${g0 - 1}→${Math.min(...S.map((q) => q[2]), g0 - 1)}速${Math.round(c.rpm)}`); if (!S.some((q) => q[2] < q[1]) && g0 > 3) bad(`${s.id} 踏み込んでも下げない`); if (c.rpm > s.limiter + 200) bad(`${s.id} 踏み込みで回しすぎ`);
  const u = make(s, 0.06); S = run(u, hold(heavy ? 35 : 50, 0.95), 40); const S2 = run(u, hold(heavy ? 35 : 50, 0.95), 20); out.push(`${u.gear - 1}速${Math.round(u.rpm)}`); if (flips(S) || S2.length > 1) bad(`${s.id} 上り坂で上げ下げの繰り返し ${JSON.stringify([...S, ...S2])}`); if (kmh(u) < (heavy ? 25 : 45)) bad(`${s.id} 上り坂で失速 ${kmh(u).toFixed(0)}km/h ${u.gear - 1}速`);
  const b = make(s); run(b, hold(60), heavy ? 60 : 30); S = run(b, (t, c) => ({ brake: kmh(c) > 0.5 ? 0.25 : 0.2 }), heavy ? 14 : 12); out.push(`${b.gear - 1}速${Math.round(b.rpm)}`); if (S.some((q) => q[2] > q[1])) bad(`${s.id} ブレーキ中に上げた`); if (b.gear > 3) bad(`${s.id} 止まっても ${b.gear - 1}速`); if (b.rpm < s.idleRpm * 0.7) bad(`${s.id} エンスト気味 ${b.rpm}`);
  const zero = (S) => { const c = make(s, 0, Vehicle, S); let t = 0; for (; t < 40 && kmh(c) < 100; t += 0.002) { c.input.throttle = 1; c.step(0.002); } return t; }, a = zero(false), z = zero(true); out.push(`${a.toFixed(2)}/${z.toFixed(2)}`); if (a > z + 0.25) bad(`${s.id} 全開の加速がSモードより遅い ${a.toFixed(2)} / ${z.toFixed(2)}`);
  if (V0) { const A = make(s, 0.02, Vehicle, true), B = make(s, 0.02, V0, true), f = (t) => (t < 12 ? { throttle: 1 } : t < 15 ? { throttle: 0.4, steer: 0.1 } : t < 19 ? { brake: 0.5 } : { throttle: 0.7 }); run(A, f, 24); run(B, f, 24); if (A.pos.z !== B.pos.z || A.rpm !== B.rpm || A.gear !== B.gear) bad(`${s.id} Sモードが前の版と違う`); }
  console.log(s.id, '|', out.join(' | '));
}
console.log(ng ? `NG ${ng}件` : '全部OK');
