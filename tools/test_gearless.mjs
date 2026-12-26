// CVT とハイブリッド（js/car/gearless.js、v0.111）の確認。node tools/test_gearless.mjs [車id|all] [比べる前の版のフォルダー] ／ 秒ごとの表は LOG=1
//   加速・巡航の回転・踏み込み・坂・エンジンブレーキ・電池・止まる・後退。前の版を渡すと、ほかの車の計算が前と1桁も変わらないかも見る
globalThis.localStorage = { getItem: () => null, setItem() {} };
import path from 'node:path';
import { Vehicle } from '../js/car/vehicle.js';
import { CARS } from '../js/car/cars.js';
const id = process.argv[2] && process.argv[2] !== 'all' ? process.argv[2] : null, OLD = process.argv[3]; let ng = 0; const ok = (c, m) => { if (!c) { ng++; console.log('  NG', m); } };
const surf = { name: '舗装', mu: 1, rough: 0.08, rolling: 0, bumpAmp: 0 }, slope = (k) => { const n = Math.hypot(1, k); return { ground: (x, z) => ({ h: -z * k, nx: 0, ny: 1 / n, nz: k / n, surf }), heightAt: (x, z) => ({ h: -z * k }) }; };
const make = (s, S, k = 0, V = Vehicle) => { const c = new V(JSON.parse(JSON.stringify(s)), slope(k)); c.autoShift = c.autoClutch = true; c.sMode = S; c.ambient = 50; c.place(0, 0, 0); for (let i = 0; i < 300; i++) c.step(0.002); return c; };
const run = (c, sec, f, each) => { for (let i = 0; i < sec * 500; i++) { Object.assign(c.input, { throttle: 0, brake: 0, steer: 0 }, f(i / 500, c)); c.step(0.002); each?.(i / 500); } return c; }, kmh = (c) => c.speed * 3.6;
const hold = (v) => { let I = 0; return (t, c) => { const e = v - kmh(c); I = Math.max(0, Math.min(1, I + e * 0.00005)); const u = I + e * 0.04; return { throttle: Math.max(0, Math.min(1, u)), brake: Math.max(0, Math.min(0.3, -u * 0.3 - 0.05)) }; }; };
const HM = ['EV', '発電', '直結'];
for (const s of CARS.filter((q) => (q.cvt || q.hybrid) && (!id || q.id === id))) {
  console.log(`\n${s.id}`); const H = !!s.hybrid, st = (c) => `${c.gearLabel} ${Math.round(c.rpm)}rpm${H ? ` ${HM[c.hevMode]} 電池${Math.round(c.soc * 100)}%` : ''}`;
  for (const S of [false, true]) {
    const c = make(s, S), T = {}; let mx = 0, back = 0, last = 0; run(c, 45, () => ({ throttle: 1 }), (t) => { for (const v of [30, 60, 97, 100, 120]) if (!T[v] && kmh(c) >= v) T[v] = t; mx = Math.max(mx, c.rpm); if (process.env.LOG && Math.abs(t * 1 - Math.round(t)) < 1e-6 && t < 20) console.log(`   ${t}s ${kmh(c).toFixed(0)}km/h ${st(c)} R${(c.cvtR || 0).toFixed(2)}`); });
    console.log(` 全開${S ? 'S' : 'D'} 0-30 ${T[30]?.toFixed(2)} 0-60 ${T[60]?.toFixed(2)} 0-97 ${T[97]?.toFixed(2)} 0-100 ${T[100]?.toFixed(2)} 80%${T[120]?.toFixed(1)} 45秒後 ${kmh(c).toFixed(0)}km/h ${st(c)} 最大${Math.round(mx)}`); ok(mx <= s.limiter + 60, '回転の上がりすぎ'); ok(T[100] < 25, '遅すぎ');
    const L = []; for (const v of [40, 60, 80, 100]) { const q = make(s, S); const hv = hold(v); run(q, 90, hv); let a = 1e9, b = 0; run(q, 5, hv, () => { a = Math.min(a, q.rpm); b = Math.max(b, q.rpm); }); L.push(`${v}: ${st(q)}`); ok(Math.abs(kmh(q) - v) < 3, `${v}km/h を保てない ${kmh(q).toFixed(1)}`); ok(S || H || b - a < 150, `${v}km/h で回転がふらつく ${Math.round(a)}〜${Math.round(b)}`); ok(S || q.rpm < s.redline * 0.55, `${v}km/h の巡航で回転が高い`); }
    console.log(' 巡航', L.join(' / '));
    { const q = make(s, S); run(q, 25, hold(50)); const r0 = q.rpm, L = []; run(q, 2.5, () => ({ throttle: 1 }), (t) => { if (Math.abs(t * 2 - Math.round(t * 2)) < 1e-6) L.push(Math.round(q.rpm)); }); console.log(' 50km/h から踏み込み', Math.round(r0), '→', L.join(' ')); ok(q.rpm > s.redline * 0.55, '踏み込んでも回転が上がらない'); }
    { const q = make(s, S, 0.08); run(q, 40, hold(45)); console.log(' 8%の上り45km/h', kmh(q).toFixed(0), st(q), 'アクセル', q.input.throttle.toFixed(2)); ok(Math.abs(kmh(q) - 45) < 4, '上り坂で速さを保てない'); }
    { const q = make(s, S, -0.06); run(q, 15, hold(50)); const v = kmh(q); run(q, 10, () => ({})); console.log(' 6%の下り、足を離して10秒', v.toFixed(0), '→', kmh(q).toFixed(0), st(q)); }
    { const q = make(s, S); run(q, 20, hold(60)); const v = q.speed; run(q, 1, () => ({})); const g = (v - q.speed) / 9.81; run(q, 8, () => ({ brake: 0.35 })); console.log(' 足を離した時の減速', g.toFixed(3) + 'G', ' 止まった時', st(q), kmh(q).toFixed(1)); ok(kmh(q) < 0.5, '止まらない'); ok(g > 0.01 && g < 0.2, '離した時の減速'); run(q, 3, () => ({ throttle: 0.3 })); ok(kmh(q) > 5, '走り出さない'); run(q, 6, () => ({ brake: 0.4 })); q.gear = 0; run(q, 4, () => ({ throttle: 0.3 })); const f = q.vel.z; ok(f > 0.5, `後退しない ${f.toFixed(2)}`); }
  }
  if (H) { const q = make(s, false, 0.07); const L = []; run(q, 240, hold(95), (t) => { if (Math.abs(t / 40 - Math.round(t / 40)) < 1e-6) L.push(`${t}s ${kmh(q).toFixed(0)}km/h ${Math.round(q.soc * 100)}%`); }); console.log(' 7%の上り95km/hを4分', L.join(' ')); ok(kmh(q) > 60, '長い上りで失速'); }
}
if (OLD) { const { Vehicle: V0 } = await import(path.resolve(OLD, 'js/car/vehicle.js')), { CARS: C0 } = await import(path.resolve(OLD, 'js/car/cars.js')); let n = 0;
  for (const s of CARS) { if (s.cvt || s.hybrid) continue; const o = C0.find((q) => q.id === s.id); for (const [S, a] of [[true, true], [false, true], [true, false]]) { const A = make(s, S), B = make(o, S, 0, V0), f = (t) => (t < 9 ? { throttle: 1 } : t < 12 ? { throttle: 0.3, steer: 0.1 } : { brake: 0.5 }); A.autoShift = B.autoShift = a; if (!a) A.gear = B.gear = 3; run(A, 15, f); run(B, 15, f); n++; ok(A.pos.z === B.pos.z && A.rpm === B.rpm && A.pos.x === B.pos.x, `${s.id} が前の版と違う`); } } console.log('前の版と同じ計算か', n, '通り'); }
console.log(ng ? `NG ${ng}件` : '全部OK');
