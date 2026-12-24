// 路面の振動がハンドルにどれだけ出るか：node tools/test_ffb_road.mjs <コース> [比べる前の ffb.js]
// 自動運転の走りを1秒60回記録し、同じ走りから手ごたえの力を計算する。
//   速い揺れ = 0.15秒より速く変わる分（沈下・段差の振動）、ゆっくり = カーブの重さ
globalThis.localStorage = { getItem: () => null, setItem() {} };
import { Vehicle } from '../js/car/vehicle.js';
import { carById } from '../js/car/cars.js';
import { Course } from '../js/world/course.js';
import { tireFeel } from '../js/car/tirefeel.js';
import { loadCourse } from './load_course.mjs';
let feel = null;
const id = process.argv[2] || 'course', course = new Course(loadCourse(id)); course.setReverse(false);
const car = new Vehicle(carById('ep3'), course), si = course.spawnIdx, rh = {}, tape = [], wrapI = (i) => Math.max(0, Math.min(course.n - 1, i));
car.place(course.px[si], course.pz[si], course.runYawAt(si));
for (let i = 0; i < 500 * 150; i++) {
  if (i % 10 === 0) {
    const r = course.nearestRoad(car.pos.x, car.pos.z, rh, car.pos.y); if (!r || r.i >= course.lineFinish) break;
    const L = wrapI(r.i + 4 + Math.round(car.speed * 0.3)), tx = course.px[L] - car.pos.x, tz = course.pz[L] - car.pos.z, q = car.quat;
    const fx = -2 * (q.x * q.z + q.w * q.y), fz = -(1 - 2 * (q.x ** 2 + q.y ** 2)); let dy = Math.atan2(-tx, -tz) - Math.atan2(-fx, -fz); dy = Math.atan2(Math.sin(dy), Math.cos(dy));
    car.input.steer = Math.max(-1, Math.min(1, -dy * 2.2 - r.lat * 0.05));
    let tg = 22; for (let k = 0; k < 40; k++) { const a = wrapI(r.i + k), b = wrapI(a + 1), c = wrapI(a + 3); if (c === b) break; let d = Math.abs(Math.atan2(course.px[b] - course.px[a], course.pz[b] - course.pz[a]) - Math.atan2(course.px[c] - course.px[b], course.pz[c] - course.pz[b])); if (d > Math.PI) d = 2 * Math.PI - d; tg = Math.min(tg, Math.sqrt(0.5 * 9.81 * 4 / Math.max(d, 1e-4) + 16 * k)); }
    car.input.throttle = car.speed < tg ? 0.8 : 0; car.input.brake = car.speed > tg + 2 ? 0.5 : 0;
  }
  car.step(1 / 500);
  if (i % 8 === 0) tape.push({ speed: car.speed, steerFeel: car.steerFeel, surfaceRumble: car.surfaceRumble, spec: car.spec, wheels: car.wheels.slice(0, 2).map((w) => ({ contact: w.contact, load: w.load })), feel: (feel = tireFeel(car, 0.016, feel)), sl: car.slideInfo(), a: car.input.steer * car.spec.steeringLockDeg / 450 });
}
const run = async (path) => {
  const { FFB } = await import(path), f = new FFB(), dt = 0.016, F = tape.map((c) => f.compute({ ...c, slideInfo: () => c.sl }, c.a, dt, false, car.spec.steeringLockDeg / 450));
  const n = 9, slow = F.map((_, i) => { const w = F.slice(Math.max(0, i - n >> 0), i + n + 1); return w.reduce((x, y) => x + y, 0) / w.length; }), hi = F.map((v, i) => Math.abs(v - slow[i])).sort((x, y) => x - y);
  const rms = (l) => Math.sqrt(l.reduce((x, y) => x + y * y, 0) / l.length), q = (p) => hi[Math.floor(hi.length * p)];
  console.log(id, path.includes('old') ? '前' : '今', '速い揺れ 平均', rms(hi).toFixed(3), '強い所(99%)', q(0.99).toFixed(3), '最大', hi.at(-1).toFixed(3), '｜カーブの重さ', rms(slow).toFixed(3));
};
if (process.argv[3]) await run(process.argv[3]);
await run('../js/ffb.js');
