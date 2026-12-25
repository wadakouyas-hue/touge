// クラッチペダルとシフトの確認：node tools/test_clutch.mjs
import { Vehicle, clutchEngage } from '../js/car/vehicle.js';
import { carById } from '../js/car/cars.js';
const surf = { mu: 1, rough: 0, rolling: 0 }, world = { ground: () => ({ h: 0, nx: 0, ny: 1, nz: 0, surf, bump: 0 }) };
let bad = 0; const ok = (n, v, x = '') => { if (!v) bad++; console.log(v ? 'OK ' : 'NG ', n, x); };
console.log('踏みしろ→つながり', [1, 0.8, 0.6, 0.5, 0.4, 0.3, 0.2, 0.1, 0].map((c) => c * 100 + '%:' + clutchEngage(c).toFixed(2)).join(' '));
for (const id of ['ep3', 'er34', 'nsx_na1', 'supra_a90'].filter((i) => carById(i)?.id === i)) {
  const car = new Vehicle(carById(id), world); car.autoShift = car.autoClutch = false; car.place(0, 0, 0);
  const I = car.input, run = (s, f) => { for (let i = 0; i < s * 500; i++) { f?.(i / 500); car.step(1 / 500); } };
  run(1); ok(id + ' 踏まずに1速：入らない', !car.shiftUp() && car.gear === 1); I.clutch = 0.5; ok(id + ' 半分踏んで1速：入らない', !car.shiftUp() && car.gear === 1);
  I.clutch = 1; ok(id + ' 奥まで踏んで1速：入る', car.shiftUp() && car.gear === 2); I.throttle = 0.4; run(0.5); ok(id + ' 踏んでいる間は進まない', Math.abs(car.speed) < 0.1);
  run(1.2, (t) => { I.clutch = Math.max(0, 1 - t); }); ok(id + ' ゆっくり離すと発進', car.speed > 1.5, (car.speed * 3.6).toFixed(0) + 'km/h ' + car.rpm.toFixed(0) + 'rpm'); 
  I.throttle = 1; for (let k = 0; k < 9 && car.rpm < car.spec.redline * 0.88; k++) run(0.5);
  const r0 = car.rpm, v0 = car.speed; I.throttle = 0; I.clutch = 1; run(0.02); car.shiftUp(); run(0.1); const r1 = car.rpm; const next = v0 / (car.spec.tireRadiusR ?? car.spec.tireRadius) * car.totalRatio() * 30 / Math.PI;
  ok(id + ' 変速した瞬間に回転が落ちない', r0 - r1 < 450 && car.gear === 3, `${r0.toFixed(0)}→0.12秒後 ${r1.toFixed(0)}（2速に合う回転 ${next.toFixed(0)}）`);
  run(0.3); const r2 = car.rpm; I.throttle = 1; run(0.15); ok(id + ' 切っている間に吹かすと上がる', car.rpm > r2 + 300, `${r2.toFixed(0)}→${car.rpm.toFixed(0)}`);
  I.throttle = 0.3; run(0.5, (t) => { I.clutch = Math.max(0, 1 - t * 3); }); run(0.5); const m = car.speed / (car.spec.tireRadiusR ?? car.spec.tireRadius) * car.totalRatio() * 30 / Math.PI; ok(id + ' 離すと速度に合う回転でつながる', Math.abs(car.rpm - m) < 250, `${car.rpm.toFixed(0)} / ${m.toFixed(0)}`);
  I.clutch = 0; ok(id + ' シフター：踏まずに3速はニュートラルのまま', !car.selectGear(4) && car.gear === 1); I.throttle = 0; const r3 = car.rpm; run(0.2); ok(id + ' その間の回転も自由に下がる', car.rpm < r3); I.clutch = 0.8; ok(id + ' 踏めば入る', car.selectGear(4) && car.gear === 4);
  car.autoClutch = true; ok(id + ' クラッチ自動なら今まで通り', car.shiftDown() && car.shiftTimer > 0);
}
console.log(bad ? 'NG あり' : '全部OK');
