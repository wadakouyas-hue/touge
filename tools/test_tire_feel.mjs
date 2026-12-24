// タイヤの滑りの知らせの確認：node tools/test_tire_feel.mjs
// ①ブレーキを踏む強さごとの、こすれ音・鳴き・ハンドルの振動 ②リプレイに書き出して読み戻しても同じか ③ふつうに走っている時に余計な振動・鳴きが出ないか
globalThis.localStorage = { getItem: () => null, setItem() {} };
import { Vehicle } from '../js/car/vehicle.js';
import { CARS, carById } from '../js/car/cars.js';
import { SURFACES } from '../js/world/course.js';
import { tireFeel } from '../js/car/tirefeel.js';
import { FFB } from '../js/ffb.js';
import { Recorder, Player } from '../js/game/replay.js';
let ng = 0; const ok = (c, m) => { if (!c) ng++; console.log(c ? 'OK ' : 'NG ', m); };
const world = (k) => ({ ground: () => ({ h: 0, nx: 0, ny: 1, nz: 0, surf: SURFACES[k] }), heightAt: () => ({ h: 0 }) });
const start = (id, v, k = 'asphalt') => { const c = new Vehicle(carById(id), world(k)); c.autoShift = true; c.place(0, 0, 0); for (let i = 0; i < 300; i++) c.step(0.002); c.vel.set(0, 0, -v); for (const w of c.wheels) w.spin = v / c.spec.tireRadius; return c; };
const run = (c, inp, sec, each) => { let fe = null; const f = new FFB(), out = []; for (let i = 0; i < sec * 500; i++) { Object.assign(c.input, { throttle: 0, brake: 0, steer: 0, handbrake: 0 }, inp(i * 0.002, c)); c.step(0.002); if (i % 8 === 0) { fe = tireFeel(c, 0.016, fe); c.feel = fe; out.push({ ...fe, buzz: f.slipBuzz(c, 0.016) * f.strength, sp: c.speed }); if (each) each(i * 0.002, c, fe); } } return out; };
const avg = (a, k) => a.reduce((s, x) => s + (typeof k === 'function' ? k(x) : x[k]), 0) / a.length, rms = (a) => Math.sqrt(avg(a, (x) => x.buzz ** 2));
console.log('① 100km/h から踏む強さごと（0.3〜1.2秒の平均）：こすれ音・前の鳴き・後ろの鳴き・ABS・ハンドルの振動（±1 が全力）');
for (const id of ['ep3', 'crx_ef8', 'supra_db02', 'canter_dump']) {
  const R = [0.2, 0.4, 0.6, 0.7, 0.8, 1].map((b) => { const o = run(start(id, 27.8), () => ({ brake: b }), 1.2).slice(19); return [b, avg(o, 'grind'), avg(o, (x) => x.F.sq), avg(o, (x) => x.R.sq), avg(o, 'abs'), rms(o)]; });
  for (const r of R) console.log('  ', id.padEnd(12), r.map((x) => x.toFixed(2)).join('  '), '振動', r[5].toFixed(3));
  if (id !== 'canter_dump') { ok(R[0][1] < R[1][1] && R[1][1] < R[2][1] && R[2][1] < R[5][1] + 0.02, id + ' 踏むほどこすれ音が大きくなる'); ok(R[1][2] < 0.02 && R[5][2] > 0.5, id + ' 軽いブレーキでは鳴かず、限界で鳴く'); ok(R[0][4] === 0 && R[5][4] > 0.8 && R[5][5] > 2 * R[2][5], id + ' ABS の脈は限界だけ、手前の震えより強い'); }
}
console.log('② リプレイ');
{ const c = start('ep3', 25), rec = new Recorder(); rec.start(); const live = []; run(c, (t) => ({ brake: t > 1 && t < 2 ? 1 : 0, steer: t > 2.2 ? 0.3 : 0, throttle: t > 2.2 ? 0.4 : 0 }), 3.5, (t, k, fe) => { rec.capture(t, k, 0); live.push([t, fe.F.sq, fe.abs, fe.F.brake]); });
  const rep = rec.take({ h: c.spec.cgHeight }), pl = new Player(rep), g = start('ep3', 0); let fe = null, e = 0, ea = 0, n = 0; const surfaces = Object.values(SURFACES);
  for (const [t, sq, abs] of live) { if (t < pl.t0 || t > pl.t1 - 0.05) continue; pl.seek(t); pl.apply(g, surfaces); fe = tireFeel(g, 0.016, fe); e += Math.abs(fe.F.sq - sq); ea += Math.abs(fe.abs - abs); n++; }
  ok(e / n < 0.12 && ea / n < 0.12, `走った時との差 鳴き ${(e / n).toFixed(3)}・ABS ${(ea / n).toFixed(3)}`); }
console.log('③ 直線を普通に走る（路面ごと）と、全車の値の誤り');
for (const k of ['asphalt', 'concrete', 'stone', 'gravel']) { const o = run(start('ep3', 16, k), () => ({ throttle: 0.15 }), 1.5); console.log('  ', k.padEnd(9), '振動', rms(o).toFixed(3), '鳴き', avg(o, (x) => x.F.sq + x.R.sq).toFixed(2)); if (k === 'asphalt') ok(rms(o) < 0.006 && avg(o, (x) => x.F.sq + x.R.sq) < 0.01, '舗装の直線は静か'); }
let bad = 0; for (const s of CARS) for (const x of run(start(s.id, 25), (t) => ({ brake: t < 0.6 ? 1 : 0, steer: 0.4, handbrake: t > 1 ? 1 : 0 }), 1.6)) if (![x.F.sq, x.F.hz, x.R.sq, x.R.hz, x.grind, x.abs, x.buzz, x.hum].every(Number.isFinite) || Math.abs(x.buzz) > 0.35) bad++;
ok(!bad, `全${CARS.length}台 値の誤り ${bad}`); console.log(ng ? `NG ${ng}件` : '全部OK');
