// 枝道（data.spur）の試験：口から奥まで走って、沈まない・つまずかないか。口のパイロンの数と、道をふさいでいないか
//   node tools/test_spurs.mjs norikura
import { Vehicle } from '../js/car/vehicle.js'; import { carById } from '../js/car/cars.js'; import { Course } from '../js/world/course.js'; import { loadCourse } from './load_course.mjs';
const c = new Course(loadCourse(process.argv[2] || 'norikura')), D = c.data; let ng = 0; const say = (ok, t) => { if (!ok) ng++; console.log(ok ? 'OK' : 'NG', t); };
for (const [k, w, m, ...q] of D.spur) {
  const P = []; for (let i = 0; i < q.length; i += 2) P.push([q[i], q[i + 1]]); let worst = 0, step = 0, last = null;
  for (let i = 0; i + 1 < P.length; i++) { const L = Math.hypot(P[i + 1][0] - P[i][0], P[i + 1][1] - P[i][1]); for (let t = 0; t < L; t += 0.25) { const x = P[i][0] + (P[i + 1][0] - P[i][0]) * t / L, z = P[i][1] + (P[i + 1][1] - P[i][1]) * t / L, h = c.heightAt(x, z, null).h; worst = Math.max(worst, c.terrainRaw(x, z) - h); if (last !== null) step = Math.max(step, Math.abs(h - last)); last = h; } }
  const car = new Vehicle(carById('ep3'), c), a = P[0], b = P[1]; car.place(a[0], a[1], Math.atan2(-(b[0] - a[0]), -(b[1] - a[1]))); let low = 9, up = 0;
  for (let i = 0; i < 500 * 6; i++) { const far = Math.min(P.length - 1, 1 + P.findIndex((p, j) => j && Math.hypot(p[0] - car.pos.x, p[1] - car.pos.z) < 6)) || 1; let j = 0, bd = 1e9; P.forEach((p, n) => { const e = Math.hypot(p[0] - car.pos.x, p[1] - car.pos.z); if (e < bd) { bd = e; j = n; } }); const T = P[Math.min(P.length - 1, j + 2)]; if (j >= P.length - 2) break;
    const f = [-2 * (car.quat.x * car.quat.z + car.quat.w * car.quat.y), -(1 - 2 * (car.quat.x ** 2 + car.quat.y ** 2))]; let dy = Math.atan2(-(T[0] - car.pos.x), -(T[1] - car.pos.z)) - Math.atan2(-f[0], -f[1]); dy = Math.atan2(Math.sin(dy), Math.cos(dy)); car.input.steer = Math.max(-1, Math.min(1, -dy * 2)); car.input.throttle = car.speed < 5 ? 0.35 : 0; car.input.brake = car.speed > 7 ? 0.3 : 0; car.step(1 / 500);
    const h = car.pos.y - c.heightAt(car.pos.x, car.pos.z, null).h; if (i > 300) { low = Math.min(low, h); up = Math.max(up, h); } }
  say(worst < 0.12 && step < 0.25 && low > 0.2 && up < 1, `枝道 ${m}m 幅${w} ${k ? '砂利' : '舗装'}：地形の出っ張り ${worst.toFixed(2)}m 段差 ${step.toFixed(2)}m 車の高さ ${low.toFixed(2)}〜${up.toFixed(2)}m`);
}
let mn = 9; const G = c.guides(); for (const [x, z] of G) { const r = c.nearestRoad(x, z, null); mn = Math.min(mn, Math.abs(r.lat) - r.hw); }
say(G.length > 20 && mn > -0.3, `パイロン ${G.length}本、道の端から ${mn.toFixed(2)}m 以上外`); console.log(ng ? `NG ${ng}件` : '全部OK');
