// ハイブリッドの音の確認（v0.122）: node tools/test_hybrid_sound.mjs [コースid] [秒]
//   いろいろな踏み方で長く走らせ、音に渡す値に NaN・無限大が無いか、エンジンが止まっている間の割合、モーターの音の大きさを見る
globalThis.localStorage = { getItem: () => null, setItem() {} };
import { Vehicle } from '../js/car/vehicle.js';
import { carById } from '../js/car/cars.js';
import { Course } from '../js/world/course.js';
import { loadCourse } from './load_course.mjs';
import { EngineFeel } from '../js/audio/enginefeel.js';
import { tireFeel } from '../js/car/tirefeel.js';
const course = new Course(loadCourse(process.argv[2] || 'course')), SEC = +(process.argv[3] || 240); let ng = 0;
const fin = (o, p, bad) => { for (const k in o) { const v = o[k]; if (typeof v === 'number') { if (!Number.isFinite(v)) bad.add(p + k); } else if (Array.isArray(v)) fin(v, p + k + '.', bad); else if (v && typeof v === 'object' && Object.getPrototypeOf(v) === Object.prototype) fin(v, p + k + '.', bad); } };
for (const id of ['prelude_bf1', 'vezel_rv5']) for (const S of [false, true]) {
  const car = new Vehicle(carById(id), course), F = new EngineFeel(), h = {}, bad = new Set(); car.autoShift = car.autoClutch = true; car.sMode = S;
  const si = course.spawnIdx; car.place(course.px[si], course.pz[si], course.runYawAt(si));
  let off = 0, n = 0, wh = [], sw = 0, was = null, seed = 7, thrK = 0.5; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  for (let i = 0; i < SEC * 500; i++) {
    if (i % 10 === 0) {
      const r = course.nearestRoad(car.pos.x, car.pos.z, h, car.pos.y); if (r.i >= course.n - 60 || Math.abs(r.lat) > r.hw + 4) { h._ri = undefined; car.place(course.px[si], course.pz[si], course.runYawAt(si)); continue; }
      const L = Math.min(course.n - 1, r.i + 4 + Math.round(car.speed * 0.3)), yaw = Math.atan2(-(course.px[L] - car.pos.x), -(course.pz[L] - car.pos.z)), fx = -2 * (car.quat.x * car.quat.z + car.quat.w * car.quat.y), fz = -(1 - 2 * (car.quat.x ** 2 + car.quat.y ** 2));
      let dy = yaw - Math.atan2(-fx, -fz); dy -= 2 * Math.PI * Math.round(dy / 2 / Math.PI); car.input.steer = Math.max(-1, Math.min(1, -dy * 2.2 - r.lat * 0.05));
      if (i % 1500 === 0) thrK = rnd(); const a = Math.abs(dy), t = i / 500 % 60, want = t > 55 ? 0 : (6 + 22 * thrK) * (1 - Math.min(0.6, a * 2));
      car.input.throttle = car.speed < want ? Math.min(1, thrK * 1.3) : 0; car.input.brake = car.speed > want + 1.5 ? 0.4 : 0;
    }
    car.step(0.002);
    if (i % 8 === 0) { const f = F.update(car, 0.016, true), tf = car.feel = tireFeel(car, 0.016, car.feel); fin(f, 'feel.', bad); fin(tf, 'tire.', bad); for (const k of ['rpm', 'speed', 'engineLoad', 'engLoad', 'soc', 'motorT', 'regen', 'surfaceRumble']) if (!Number.isFinite(car[k])) bad.add('car.' + k);
      n++; const o = car.rpm < 250; if (o) off++; if (was !== null && o !== was) sw++; was = o; if (car.speed > 6) wh.push(f.whine[1]); }
  }
  wh.sort((a, b) => a - b); console.log(id, S ? 'S' : 'D', `エンジン停止 ${(off / n * 100).toFixed(0)}% 切り替わり ${sw}回/${SEC}秒 モーター音 中央 ${wh[wh.length >> 1]?.toFixed(4)} 最大 ${wh.at(-1)?.toFixed(4)}`, bad.size ? 'NG 数でない値: ' + [...bad].join(' ') : 'OK 値はすべて正常'); if (bad.size) ng++;
}
console.log(ng ? `NG ${ng}件` : '全部OK');
