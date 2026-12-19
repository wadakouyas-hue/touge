import { Vehicle } from '../js/car/vehicle.js';
import { EP3 } from '../js/car/specs.js';
import { Course } from '../js/world/course.js';
import { makeTestCourse } from '../js/world/testcourse.js';
let t0 = Date.now();
const data = makeTestCourse();
const course = new Course(data);
console.log('course pts', course.n, 'len', course.length.toFixed(0), 'grid', data.terrain.nx, data.terrain.nz, 'build ms', Date.now() - t0);
const car = new Vehicle(EP3, course);
const si = course.startIdx - 15;
car.place(course.px[si], course.pz[si], course.yawAt(si));
const dt = 1 / 500; let t = 0; const hint = {};
let maxLat = 0, offroad = 0; t0 = Date.now();
let lastIdx = 0;
for (let i = 0; i < 500 * 240; i++) {
  if (i % 10 === 0) {
    const r = course.nearestRoad(car.pos.x, car.pos.z, hint);
    lastIdx = r.i;
    const look = Math.min(course.n - 1, r.i + 6 + Math.round(car.speed * 0.4));
    const tx = course.px[look] - car.pos.x, tz = course.pz[look] - car.pos.z;
    // 車の座標へ
    const yaw = Math.atan2(-tx, -tz);
    const fwd = { x: 0, z: -1 }; // car yaw
    const e = new (car.quat.constructor)();
    const carFwdX = -2 * (car.quat.x * car.quat.z + car.quat.w * car.quat.y), carFwdZ = -(1 - 2 * (car.quat.x ** 2 + car.quat.y ** 2));
    const carYaw = Math.atan2(-carFwdX, -carFwdZ);
    let dy = yaw - carYaw; while (dy > Math.PI) dy -= 2 * Math.PI; while (dy < -Math.PI) dy += 2 * Math.PI;
    car.input.steer = Math.max(-1, Math.min(1, -dy * 2.5));
    let target = 30;
    for (let k = r.i; k < Math.min(course.n - 3, r.i + 40); k++) {
      const a1 = Math.atan2(course.px[k+1]-course.px[k], course.pz[k+1]-course.pz[k]);
      const a2 = Math.atan2(course.px[k+3]-course.px[k+1], course.pz[k+3]-course.pz[k+1]);
      let da = Math.abs(a2 - a1); if (da > Math.PI) da = 2*Math.PI - da;
      const R = 4 / Math.max(da, 1e-4);
      const vlim = Math.sqrt(0.75 * 9.81 * R);
      const dist = (k - r.i) * 2;
      target = Math.min(target, Math.sqrt(vlim*vlim + 2 * 6 * dist));
    }
    car.input.throttle = car.speed < target ? 0.7 : 0; car.input.brake = car.speed > target + 3 ? 0.4 : 0;
    maxLat = Math.max(maxLat, Math.abs(r.lat));
    if (r.d > course.halfW) offroad++;
    if (r.i >= course.finishIdx) { console.log('finished at t', t.toFixed(1)); break; }
  }
  car.step(dt); t += dt;
  if (i % 1000 === 0 && t < 400 && i % 5000 === 0) { const g = course.ground(car.pos.x, car.pos.z); console.log(t.toFixed(1), "idx", lastIdx, "v", (car.speed*3.6).toFixed(0), "g", car.gearLabel, "rpm", car.rpm.toFixed(0), "steer", car.input.steer.toFixed(2), "dyH", (car.pos.y-g.h).toFixed(2), "surf", g.surf.name, "loads", car.wheels.map(w=>w.load.toFixed(0)).join(","), "spin", car.wheels.map(w=>w.spin.toFixed(0)).join(",")); }
  if (Number.isNaN(car.pos.x)) { console.log('NaN at', t); break; }
}
console.log('sim time', t.toFixed(1), 'cpu ms', Date.now() - t0, 'idx', lastIdx, '/', course.n, 'maxLat', maxLat.toFixed(2), 'offroad samples', offroad, 'speed', (car.speed*3.6).toFixed(0), 'gear', car.gearLabel, 'y-ground', (car.pos.y - course.ground(car.pos.x, car.pos.z).h).toFixed(2));
