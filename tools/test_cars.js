// 全車の確認：静止時の沈み、0-100km/h、0-400m、40秒後の速度、ブレーキ、ターボの効き
import { Vehicle } from '../js/car/vehicle.js';
import { CARS } from '../js/car/cars.js';
const surf = { mu: 1, rough: 0, rolling: 0 };
const world = { ground: () => ({ h: 0, nx: 0, ny: 1, nz: 0, surf, bump: 0 }) };
const dt = 1 / 500;
for (const spec of CARS) {
  const s = JSON.parse(JSON.stringify(spec)); // 元を変えない
  const car = new Vehicle(s, world); car.ambient = 50; car.autoShift = true; car.autoClutch = true;
  car.setLayout(s.drive); car.setTire(s.tireType || 'sportRadial', s.tireWidth);
  car.place(0, 0, 0);
  const run = (sec, fn) => { for (let i = 0, n = Math.round(sec / dt); i < n; i++) { fn && fn(); car.step(dt); } };
  run(2);
  const sag = car.wheels.map((w) => (w.compression * 100).toFixed(1)).join('/');
  car.input.throttle = 1;
  let t = 0, t100 = null, t400 = null, boost3 = null; const d0 = car.odometer;
  run(40, () => { t += dt; const k = car.speed * 3.6; if (!t100 && k >= 100) t100 = t; if (!t400 && car.odometer - d0 >= 400) t400 = t; if (boost3 === null && t >= 3) boost3 = car.boost; });
  const vmax = car.speed * 3.6, rpm = car.rpm, gear = car.gearLabel;
  car.place(0, 0, 0); run(1); car.input.throttle = 1; run(30, () => { if (car.speed * 3.6 > 100) car.input.throttle = 0; });
  car.input.throttle = 0; car.input.brake = 1; const v0 = car.speed * 3.6, b0 = car.odometer; run(8);
  const bd = (car.odometer - b0) * (100 / v0) ** 2;
  const nan = [car.pos.x, car.pos.y, car.vel.x].some(Number.isNaN);
  console.log(s.id.padEnd(7), 'sag cm', sag, '| 0-100', t100?.toFixed(2), '| 0-400m', t400?.toFixed(2), '| 40s', vmax.toFixed(0), 'km/h', gear, rpm.toFixed(0), '| 100-0', bd.toFixed(1), 'm', s.turbo ? '| boost@3s ' + boost3.toFixed(2) : '', nan ? 'NaN!' : '');
}
