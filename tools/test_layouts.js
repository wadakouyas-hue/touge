// 駆動方式ごとの比較（平らな舗装）: 0-100、旋回中にアクセルを踏んだ時の向きの変わり方、ハンドルの手ごたえの向き
import { Vehicle } from '../js/car/vehicle.js';
import { EP3 } from '../js/car/specs.js';
const surf = { mu: 1, rough: 0, rolling: 0 };
const world = { ground: () => ({ h: 0, nx: 0, ny: 1, nz: 0, surf, bump: 0 }) };
const dt = 1 / 500;
for (const L of ['FF', 'FR', 'MR', 'RR', 'AWD']) {
  const car = new Vehicle({ ...EP3, tire: { ...EP3.tire } }, world);
  car.setLayout(L);
  car.place(0, 0, 0);
  let t = 0;
  const run = (sec, fn) => { const n = Math.round(sec / dt); for (let i = 0; i < n; i++) { fn && fn(t); car.step(dt); t += dt; } };
  run(1.5);
  const loads = car.wheels.map(w => w.load);
  const fw = (loads[0] + loads[1]) / loads.reduce((a, b) => a + b);
  car.input.throttle = 1; const t0 = t; let t100 = null, spin = 0;
  run(15, () => { if (!t100 && car.speed * 3.6 >= 100) t100 = t - t0; const dw = car.driveWheels(); for (const i of dw) spin = Math.max(spin, car.wheels[i].spin * 0.308 - car.speed); });
  // 定常旋回 50km/h → 2秒アクセル全開
  car.place(0, 0, 0); run(0.5); t = 0;
  const target = 50 / 3.6;
  run(14, (tt) => { const err = target - car.speed; car.input.throttle = Math.max(0, Math.min(1, err * 0.5 + 0.3)); car.input.steer = Math.min(0.22, tt * 0.03); });
  const yaw0 = car.angVel.y, feel = car.steerFeel;
  const lat0 = car.speed * car.angVel.y / 9.81;
  run(1.5, () => { car.input.throttle = 1; });
  const yaw1 = car.angVel.y;
  const beta = (() => { const q = car.quat; const fx = -2 * (q.x * q.z + q.w * q.y), fz = -(1 - 2 * (q.x * q.x + q.y * q.y)); const vx = car.vel.x, vz = car.vel.z; return (Math.atan2(vx, -vz) - Math.atan2(fx, -fz)) * 57.3; })();
  console.log(L.padEnd(4), 'front load', (fw * 100).toFixed(1) + '%', '0-100', t100?.toFixed(2), 'max wheelspin m/s', spin.toFixed(1),
    '| corner lat g', lat0.toFixed(2), 'yaw', yaw0.toFixed(3), '-> power on yaw', yaw1.toFixed(3), `(${yaw1 / yaw0 > 1 ? 'oversteer' : 'understeer'} ${(yaw1 / yaw0).toFixed(2)})`,
    'steerFeel', feel.toFixed(2), 'NaN', Number.isNaN(car.pos.x));
}
