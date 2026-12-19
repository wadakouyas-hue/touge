import { Vehicle } from '../js/car/vehicle.js';
import { EP3 } from '../js/car/specs.js';
const surf = { mu: 1, rough: 0, rolling: 0 };
const world = { ground: () => ({ h: 0, nx: 0, ny: 1, nz: 0, surf, bump: 0 }) };
for (const [kmh, steer, thr] of [[40,1,0.3],[40,0.5,0.3],[60,0.3,0.3],[80,0.2,0.3],[100,0.15,0.3],[60,0.4,0]]) {
  const car = new Vehicle(EP3, world); car.place(0,0,0);
  const dt=1/500; let t=0;
  for (let i=0;i<500*60;i++){ const err=kmh/3.6-car.speed; car.input.throttle=Math.max(0,Math.min(1,err*0.8+0.2)); car.step(dt); t+=dt; }
  let maxRoll=0, lat=0;
  for (let i=0;i<500*8;i++){ car.input.steer=Math.min(steer, i/500*steer*2); car.input.throttle=thr; car.step(dt);
    const up = {x:2*(car.quat.x*car.quat.y-car.quat.w*car.quat.z), y:1-2*(car.quat.x**2+car.quat.z**2)}; maxRoll=Math.max(maxRoll, Math.acos(Math.min(1,up.y))*57.3); }
  lat = car.speed*car.angVel.y/9.81;
  console.log(`start ${kmh}km/h steer ${steer} thr ${thr}: end v ${(car.speed*3.6).toFixed(0)} latg ${lat.toFixed(2)} maxTilt ${maxRoll.toFixed(1)}° front slip ${(car.wheels[0].slipAngle*57.3).toFixed(1)}/${(car.wheels[1].slipAngle*57.3).toFixed(1)} rear ${(car.wheels[2].slipAngle*57.3).toFixed(1)}/${(car.wheels[3].slipAngle*57.3).toFixed(1)} loads ${car.wheels.map(w=>w.load.toFixed(0)).join(',')}`);
}
