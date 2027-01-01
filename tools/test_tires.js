// タイヤの種類・幅・温度・キャンバーの確認（平らな舗装）
import { Vehicle } from '../js/car/vehicle.js';
import { EP3 } from '../js/car/specs.js';
const surf = { mu: 1, rough: 0, rolling: 0 };
const world = { ground: () => ({ h: 0, nx: 0, ny: 1, nz: 0, surf, bump: 0 }) };
const dt = 1 / 500;
function make(type, width, camF = EP3.camberF, camR = EP3.camberR) {
  const car = new Vehicle({ ...EP3, camberF: camF, camberR: camR }, world); car.setTire(type, width); car.place(0, 0, 0); return car;
}
// 旋回の限界：一定速度でハンドルを少しずつ切り、最大の横G
function maxLat(car, warm) {
  const run = (sec, fn) => { for (let i = 0; i < sec / dt; i++) { fn(i * dt); car.step(dt); if (warm) for (const w of car.wheels) w.temp = car.spec.tire.tempOpt; } };
  let best = 0; const v = 60 / 3.6;
  run(30, (t) => { const err = v - car.speed; car.input.throttle = Math.max(0, Math.min(1, err * 0.5 + 0.25)); car.input.steer = Math.min(0.45, t * 0.015); best = Math.max(best, Math.abs(car.speed * car.angVel.y / 9.81)); });
  return best;
}
function brake(car, warm) {
  const run = (sec, fn) => { for (let i = 0; i < sec / dt; i++) { fn && fn(); car.step(dt); if (warm) for (const w of car.wheels) w.temp = car.spec.tire.tempOpt; } };
  run(1); car.input.throttle = 1; run(20, () => { if (car.speed > 100 / 3.6) car.input.throttle = 0; });
  car.input.throttle = 0; car.input.brake = 1; const d0 = car.odometer, v0 = car.speed; run(8);
  return (car.odometer - d0) * (100 / 3.6 / v0) ** 2;
}
for (const type of ['mud', 'comfort', 'sportRadial', 'sport']) for (const width of [195, 205, 225]) {
  console.log(type.padEnd(12), width, 'warm: lat', maxLat(make(type, width), true).toFixed(2), 'G, 100-0', brake(make(type, width), true).toFixed(1), 'm | cold(25℃): lat', maxLat(make(type, width), false).toFixed(2));
}
// 温まり方：スポーツラジアルで旋回を続けた時の温度
{ const car = make('sportRadial', 205); let t = 0; const v = 60 / 3.6; const out = [];
  for (let i = 0; i < 90 / dt; i++) { t = i * dt; const err = v - car.speed; car.input.throttle = Math.max(0, Math.min(1, err * 0.5 + 0.25)); car.input.steer = 0.30; car.step(dt); if (i % (15 / dt) === 0) out.push(`${t.toFixed(0)}s:${car.wheels.map(w => w.temp.toFixed(0)).join('/')}`); }
  console.log('warm-up on 0.9G circle (FL/FR/RL/RR ℃):', out.join('  '));
  console.log('camber now FL/FR/RL/RR', car.wheels.map(w => w.camber.toFixed(1)).join('/')); }
// キャンバーを変えた時の旋回の限界（温まった状態）
for (const cf of [0, -1, -2, -3]) console.log('front camber', cf, 'lat', maxLat(make('sportRadial', 205, cf, -1), true).toFixed(3));
