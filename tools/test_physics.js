import { Vehicle } from '../js/car/vehicle.js';
import { EP3 } from '../js/car/specs.js';
const surf = { mu: 1, rough: 0, rolling: 0 };
const world = { ground: (x, z) => ({ h: 0, nx: 0, ny: 1, nz: 0, surf, bump: 0 }) };
const car = new Vehicle(EP3, world);
car.ambient = 50; // タイヤを温まった状態（約60℃）で測る
car.place(0, 0, 0);
const dt = 1 / 500;
let t = 0;
function run(sec, fn) { const n = Math.round(sec / dt); for (let i = 0; i < n; i++) { fn && fn(t); car.step(dt); t += dt; } }
run(2);
console.log('settle: y', car.pos.y.toFixed(3), 'loads', car.wheels.map(w => w.load.toFixed(0)).join(','), 'ext', car.wheels.map(w=>w.ext.toFixed(3)).join(','), 'rpm', car.rpm.toFixed(0), 'gear', car.gearLabel);
car.input.throttle = 1;
let t100 = null, t60 = null;
const t0 = t;
run(30, () => {
  const kmh = car.speed * 3.6;
  if (!t60 && kmh >= 60) t60 = t - t0;
  if (!t100 && kmh >= 100) t100 = t - t0;
});
console.log('0-60', t60?.toFixed(2), '0-100', t100?.toFixed(2), 'after30s kmh', (car.speed*3.6).toFixed(1), 'gear', car.gearLabel, 'rpm', car.rpm.toFixed(0), 'dist', car.odometer.toFixed(0));
// brake from current
car.place(0,0,0); run(1); car.input.throttle=1; run(30,()=>{ if (car.speed*3.6>100) car.input.throttle=0; });
// get to exactly ~100
console.log('speed before brake', (car.speed*3.6).toFixed(1));
car.input.throttle = 0; car.input.brake = 1;
const d0 = car.odometer; const v0 = car.speed*3.6;
run(8);
console.log('brake from', v0.toFixed(1), 'dist', (car.odometer - d0).toFixed(1), 'final', car.speed.toFixed(2), 'pitch', 'pos.y', car.pos.y.toFixed(3));
// skidpad: 60km/h steady with steer
car.place(0,0,0); run(1); car.input.brake=0;
let target = 50/3.6;
run(40, (tt) => {
  const err = target - car.speed; car.input.throttle = Math.max(0, Math.min(1, err * 0.5 + 0.3));
  car.input.steer = Math.min(0.25, (tt - 15) * 0.02 > 0 ? (tt-15)*0.02 : 0);
});
const latAcc = car.speed * car.angVel.y;
console.log('skidpad v', (car.speed*3.6).toFixed(1), 'yawrate', car.angVel.y.toFixed(3), 'lat g', (latAcc/9.81).toFixed(2), 'steer', car.input.steer, 'slipAngles', car.wheels.map(w=>(w.slipAngle*57.3).toFixed(1)).join(','), 'loads', car.wheels.map(w=>w.load.toFixed(0)).join(','));
console.log('NaN check', [car.pos.x, car.pos.y, car.vel.x].some(Number.isNaN));
