import { Vehicle } from '../js/car/vehicle.js';
import { carById } from '../js/car/cars.js';
const EP3 = carById(process.argv[2] || 'ep3'); // 車: node tools/test_real.js er34
import { Course } from '../js/world/course.js';
import { loadCourse } from './load_course.mjs';
let t0 = Date.now();
const data = loadCourse(process.env.COURSE || 'course');
const course = new Course(data);
const REV = !!process.env.REV, D = REV ? -1 : 1; course.setReverse(REV); // REV=1 で道のデータと逆向きに走る
const GL = +(process.env.G || 0.55); // カーブで使う横G。背の高い車や滑りやすい車は G=0.3 などで試す（曲がる手前をよく見て、早めにブレーキ）
const wrapI = (i) => (course.loop ? ((i % course.lapN) + course.lapN) % course.lapN : Math.max(0, Math.min(course.n - 1, i)));
const kinds = [0,0,0]; for (const k of course.kind) kinds[k]++;
console.log('course', course.n, 'len', course.length.toFixed(0), 'build ms', Date.now() - t0, 'kinds(normal,bridge,tunnel)', kinds);
// 種類の区間
let cur = -1; const runs = [];
for (let i = 0; i < course.n; i++) if (course.kind[i] !== cur) { runs.push([course.s[i].toFixed(0), course.kind[i]]); cur = course.kind[i]; }
console.log('runs', runs.filter(r=>r[1]!==0 || true).map(r=>r.join(':')).join(' '));
// 立体交差: 下の道で上の道を拾わないか
const hint = {};
for (const sAt of [1130, 1506, 5402, 5698].filter((v) => v / 2 < course.n - 2)) {
  const i = Math.round(sAt / 2);
  hint._ri = i;
  const r = course.nearestRoad(course.px[i] + 0.3, course.pz[i], hint, course.py[i] + 0.5);
  const r2 = course.nearestRoad(course.px[i] + 0.3, course.pz[i], null, course.py[i] + 0.5);
  const g = course.ground(course.px[i], course.pz[i], { _ri: i, _y: course.py[i] + 0.4 });
  console.log('at s', sAt, 'roadY', course.py[i].toFixed(1), 'hint->', r.s.toFixed(0), 'noHint->', r2.s.toFixed(0), 'groundH', g.h.toFixed(2), 'kind', course.kind[i]);
}
// 自動運転で全区間
const car = new Vehicle(EP3, course); if (process.env.TIRE) car.setTire(process.env.TIRE, car.spec.tireWidth); if (process.env.TUNE) car.setTune(JSON.parse(process.env.TUNE)); if (process.env.TUNE) { car.setParts({}); car.setTire(process.env.TIRE || "sportRadial", car.spec.tireWidth); } if (process.env.SUSP || process.env.TUNE) car.setSuspension(process.env.SUSP || "stock"); // 例 TIRE=flagship SUSP=sport
if (process.env.LIFT) { car.spec.liftH = +process.env.LIFT; car.spec.liftK = car.spec.liftH < -0.05 ? 2.1 : 1.5; car.setSuspension('stock'); } // リフトアップ m（例 LIFT=0.075）
if (process.env.PARTS) { const P = JSON.parse(process.env.PARTS), { applyEngineParts } = await import('../js/car/engineparts.js'); car.setParts(P); car.setTire(P.tire || 'sportRadial', car.spec.tireWidth); car.setWeight(P.weight || 'stock'); car.setSuspension(P.susp || 'stock'); applyEngineParts(car.spec, P); } // 例 PARTS='{"charger":"turbo","rev":"high"}'
const si = course.spawnIdx;
if (process.env.EASY) car.sMode = false; // 普段の走りの自動変速（v0.95）。アクセルも人のように少しずつ踏む
let shifts = 0, flips = 0, lastG = 1, lastT = -9, lastD = 0, rpmSum = 0, rpmN = 0;
car.place(course.px[si], course.pz[si], course.runYawAt(si));
const dt = 1 / 500; let t = 0; const rh = {};
let maxIdx = 0, minClear = 1e9, resets = 0, wraps = 0, lastS = null, lapT = 0;
let fx = null, fxS = [], fxN = 0, fxMs = 0; if (process.env.FX) { const { CarFx } = await import('../js/game/carfx.js'); fx = new CarFx({ add() {} }, course, car); } // FX=1 で、底を擦って火花が出た場所と回数を数える
t0 = Date.now();
for (let i = 0; i < 500 * 1500; i++) {
  if (fx && i % 8 === 0) { const n0 = fx.nSpark, a = performance.now(); fx.update(8 / 500, null, { cold: 0, light: 1, H: 400 }); fxMs += performance.now() - a; fxN++; if (fx.nSpark > n0) { const l = fxS[fxS.length - 1]; if (l && t - l[1] < 0.3) { l[1] = t; l[2] += fx.nSpark - n0; } else fxS.push([t, t, fx.nSpark - n0, rh._ri ? course.s[rh._ri] : 0]); } }
  if (i % 10 === 0) {
    const r = course.nearestRoad(car.pos.x, car.pos.z, rh, car.pos.y);
    if (!r) { console.log('lost road at', t.toFixed(1)); break; }
    maxIdx = Math.max(maxIdx, r.i);
    const look = wrapI(r.i + D * ((GL < 0.5 ? 3 : 4) + Math.round(car.speed * (GL < 0.5 ? 0.2 : 0.3))));
    // 道の中の切り株（course.posts）の前後では、右へ 2.2m ずれて通る
    let ofs = 0; for (const [ox, oz] of course.posts) { const k = Math.hypot(course.px[look] - ox, course.pz[look] - oz), k2 = Math.hypot(car.pos.x - ox, car.pos.z - oz); if (Math.min(k, k2) < 24) ofs = 2.2; }
    const ya = course.yawAt(look), tx = course.px[look] + Math.cos(ya) * ofs - car.pos.x, tz = course.pz[look] - Math.sin(ya) * ofs - car.pos.z;
    const yaw = Math.atan2(-tx, -tz);
    const fx = -2 * (car.quat.x * car.quat.z + car.quat.w * car.quat.y), fz = -(1 - 2 * (car.quat.x ** 2 + car.quat.y ** 2));
    let dy = yaw - Math.atan2(-fx, -fz); while (dy > Math.PI) dy -= 2 * Math.PI; while (dy < -Math.PI) dy += 2 * Math.PI;
    car.input.steer = Math.max(-1, Math.min(1, -dy * 2.2 - D * (r.lat - ofs) * 0.05));
    let target = 25;
    for (let q = 0; q < 40; q++) {
      const [k0, k1, k3] = [0, 1, 3].map((v) => wrapI(r.i + D * (q + v))); if (k3 === k1) break;
      const a1 = Math.atan2(course.px[k1]-course.px[k0], course.pz[k1]-course.pz[k0]);
      const a2 = Math.atan2(course.px[k3]-course.px[k1], course.pz[k3]-course.pz[k1]);
      let da = Math.abs(a2 - a1); if (da > Math.PI) da = 2*Math.PI - da;
      const R = 4 / Math.max(da, 1e-4);
      target = Math.min(target, Math.sqrt(Math.sqrt(GL * 9.81 * R) ** 2 + 2 * 4 * q * 2));
    }
    car.input.throttle = process.env.EASY ? Math.max(0, Math.min(0.6, (Math.min(target, 60 / 3.6) - car.speed) * 0.12 + 0.12)) : car.speed < target ? 0.8 : 0; car.input.brake = car.speed > target + (GL < 0.5 ? 0.5 : 2) ? 0.5 : 0;
    if (Math.abs(r.lat) > r.hw + 3 || car.pos.y < r.y - 3) { resets++; console.log("RESET s", r.s.toFixed(0), "lat", r.lat.toFixed(1), "hw", r.hw.toFixed(1), "y", (car.pos.y-r.y).toFixed(1), "v", (car.speed*3.6).toFixed(0), "kind", r.kind); const j = Math.max(2, Math.min(course.n - 3, r.i - 2 * D)); car.place(course.px[j], course.pz[j], course.runYawAt(j)); rh._ri = j; }
    if (course.loop) { // 周回：3周したら終わり
      const rs = course.runS(r.s); if (lastS !== null && rs - lastS < -course.lapLen / 2) { wraps++; console.log('lap', wraps, (t - lapT).toFixed(1), 's'); lapT = t; }
      lastS = rs;
      if (wraps >= 3) { console.log('FINISHED 3 laps t', t.toFixed(1), 's'); break; }
    } else if (REV ? r.i <= course.lineFinish : r.i >= course.lineFinish) { console.log('FINISHED t', t.toFixed(1), 's'); break; }
  }
  car.step(dt); t += dt;
  // 変速の数え方：flips = 2.5秒以内に上げてすぐ下げた（または逆）、平均の回転は走っている間
  if (car.speed > 5) { rpmSum += car.rpm; rpmN++; }
  if (car.gear !== lastG) { const d = Math.sign(car.gear - lastG); shifts++; if (process.env.LOG && t > +process.env.LOG) console.log(t.toFixed(1), lastG - 1, car.gear - 1, 'rpm', Math.round(car.rpm), 'kmh', (car.speed * 3.6).toFixed(0), 'thr', car.input.throttle.toFixed(2), 'foot', car.foot.toFixed(2), 'br', car.input.brake); if (d !== lastD && t - lastT < 2.5) flips++; lastD = d; lastT = t; lastG = car.gear; }
  if (Number.isNaN(car.pos.x)) { console.log('NaN', t); break; }
}
console.log('sim', t.toFixed(0), 's cpu', Date.now() - t0, 'ms maxIdx', maxIdx, '/', course.n, 'resets', resets, 'v', (car.speed*3.6).toFixed(0), '変速', shifts, '回 すぐ戻した', flips, '回 平均', Math.round(rpmSum / rpmN), '回転');

if (fx) console.log(`火花 ${fxS.length}回 粒 ${fx.nSpark} 1kmあたり ${(fxS.length / course.length * 1000).toFixed(2)}回 計算 ${(fxMs / fxN).toFixed(4)}ms/コマ 場所 ${fxS.slice(0, 12).map((e) => Math.round(e[3]) + 'm:' + e[2]).join(' ')}`);
