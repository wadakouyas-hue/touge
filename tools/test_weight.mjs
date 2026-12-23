// 軽量化の確認（全車）：重さ・停車時の高さ・加速・ブレーキ・旋回の限界を純正と比べる。node tools/test_weight.mjs [分けて走らせる時の番号 0〜2]
import { Vehicle } from '../js/car/vehicle.js';
import { CARS } from '../js/car/cars.js';
const dt = 1 / 500, surf = { mu: 1, rough: 0, rolling: 0 }, world = { ground: () => ({ h: 0, nx: 0, ny: 1, nz: 0, surf, bump: 0 }) }, part = process.argv[2]; let bad = 0;
function run(spec, weight, susp) {
  const make = () => { const s = JSON.parse(JSON.stringify(spec)), c = new Vehicle(s, world); c.autoShift = c.autoClutch = true; c.setLayout(s.drive); c.setWeight(weight); c.setSuspension(susp); c.place(0, 0, 0); return c; };
  const go = (c, sec, f) => { for (let i = 0; i < sec / dt; i++) { for (const w of c.wheels) w.temp = c.spec.tire.tempOpt; if (f && f(i * dt)) break; c.step(dt); } };
  let c = make(); go(c, 2); const h = c.pos.y; let t100 = null; c.input.throttle = 1; let v400 = 0; go(c, 40, (t) => { if (t100 === null && c.speed * 3.6 >= 100) t100 = t; if (!v400 && c.odometer >= 400) v400 = c.speed * 3.6; return t100 !== null && v400; });
  c = make(); c.input.throttle = 1; go(c, 40, () => c.speed * 3.6 >= 100); // 止まる距離は 100km/h から
  c.input.throttle = 0; c.input.brake = 1; const o = c.odometer; go(c, 10, () => c.speed < 0.3); const stop = c.odometer - o;
  c = make(); let lat = 0, up = 1; const v = 60 / 3.6; go(c, 24, (t) => { c.input.throttle = Math.max(0, Math.min(1, (v - c.speed) * 0.5 + 0.25)); c.input.steer = t < 9 ? 0 : Math.min(0.5, (t - 9) * 0.035); const q = c.quat; up = Math.min(up, 1 - 2 * (q.x * q.x + q.z * q.z)); if (up > 0.8) lat = Math.max(lat, Math.abs(c.speed * c.angVel.y / 9.81)); });
  return { kg: c.spec.mass, h, t100, v400, stop, lat, up };
}
for (const spec of CARS.filter((_, i) => part === undefined || i % 3 === +part)) {
  const a = run(spec, 'stock', 'stock'), b = run(spec, 'light', 'stock'), c = run(spec, 'light', 'sport'), f = (k, d) => `${a[k].toFixed(d)}→${b[k].toFixed(d)}`;
  const ok = b.kg < a.kg && Math.abs(a.h - b.h) < 0.004 && Math.abs(a.h - c.h - 0.02) < 0.007 && b.v400 > a.v400 && b.t100 < a.t100 + 0.1 && /* 駆動輪が空転しやすい車は発進で差が出ないので、400m 地点の速さで見る */ b.stop < a.stop + 0.5 && (a.up < 0.5 || b.lat > a.lat - 0.01); if (!ok) bad++;
  console.log(spec.id.padEnd(15), `${a.kg}→${b.kg}kg 高さ ${f('h', 3)}（スポーツ足 ${c.h.toFixed(3)}） 0-100 ${f('t100', 2)} 400m地点 ${f('v400', 0)}km/h 100-0 ${f('stop', 1)}m 限界 ${f('lat', 3)}G`, ok ? '' : 'NG');
}
console.log(bad ? `NG ${bad}` : '全部 OK'); process.exit(bad ? 1 : 0);
