// 車の設定（タイヤの種類・幅、サスペンション）の確認：全車で停車時の高さ・旋回の限界・傾き・凸凹での安定を比べる
//   node tools/test_setup.mjs [分けて走らせる時の番号 0〜2]
import { Vehicle } from '../js/car/vehicle.js';
import { CARS } from '../js/car/cars.js';
import { TIRE_TYPES, widthFor } from '../js/car/tires.js';
const dt = 1 / 500, part = process.argv[2], surf = { mu: 1, rough: 0, rolling: 0 }; let bad = 0;
const flat = { ground: () => ({ h: 0, nx: 0, ny: 1, nz: 0, surf, bump: 0 }) }, bumpy = { ground: (x, z) => ({ h: 0, nx: 0, ny: 1, nz: 0, surf, bump: 0.012 * Math.sin(z * 0.9) + 0.006 * Math.sin(x * 2.1 + z * 2.7) }) };
const ok = (c, t) => { if (!c) { bad++; console.log('  NG', t); } };
function run(spec, tire, w, susp, world = flat) {
  const s = JSON.parse(JSON.stringify(spec)); s.stockTireWidth = s.tireWidth;
  const car = new Vehicle(s, world); car.autoShift = car.autoClutch = true; car.setLayout(s.drive); car.setTire(tire, widthFor(s, w)); car.setSuspension(susp); car.place(0, 0, 0);
  const warm = () => { for (const q of car.wheels) q.temp = s.tire.tempOpt; }, go = (sec, f) => { for (let i = 0; i < sec / dt; i++) { warm(); f && f(i * dt); car.step(dt); } };
  go(2); const h = car.pos.y, want = s.cgHeight, sag = car.wheels.map((q) => q.compression);
  let lat = 0, roll05 = null, up = 1; const v = 60 / 3.6;
  go(22, (t) => { car.input.throttle = Math.max(0, Math.min(1, (v - car.speed) * 0.5 + 0.25)); car.input.steer = t < 9 ? 0 : Math.min(0.5, (t - 9) * 0.04);
    const g = Math.abs(car.speed * car.angVel.y / 9.81), q = car.quat, r = Math.abs(Math.asin(2 * (q.x * q.y + q.z * q.w))) * 57.3; up = Math.min(up, 1 - 2 * (q.x * q.x + q.z * q.z)); if (up > 0.8) lat = Math.max(lat, g); if (roll05 === null && g >= 0.5) roll05 = r; });
  return { h, want, sag, lat, roll05, up, nan: Number.isNaN(car.pos.x + car.vel.y) };
}
const L = CARS.filter((_, i) => part === undefined || i % 3 === +part);
for (const spec of L) {
  const a = run(spec, 'sportRadial', 'auto', 'stock'), b = run(spec, 'sportRadial', 'auto', 'sport'), c = run(spec, 'flagship', 'auto', 'stock'), d = run(spec, 'sport', 'auto', 'stock'), e = run(spec, 'sportRadial', 'up', 'stock'), f = run(spec, 'sportRadial', 'down', 'stock'), g = run(spec, 'flagship', 'up', 'sport', bumpy);
  console.log(spec.id.padEnd(15), `高さ ${a.h.toFixed(3)}→${b.h.toFixed(3)}m 0.5Gの傾き ${a.roll05?.toFixed(1)}→${b.roll05?.toFixed(1)}° 限界G 純正${a.lat.toFixed(2)} スポーツ足${b.lat.toFixed(2)} ハイグリップ${d.lat.toFixed(2)} フラッグ${c.lat.toFixed(2)} 幅${widthFor({ stockTireWidth: spec.tireWidth }, 'down')}:${f.lat.toFixed(2)} ${widthFor({ stockTireWidth: spec.tireWidth }, 'up')}:${e.lat.toFixed(2)} 凸凹で全部のせ ${g.lat.toFixed(2)} 転倒 ${[a, b, c, d, e, f, g].map((q) => (q.up < 0.5 ? 1 : 0)).join('')}`);
  const tall = [a, b, c, d, g].some((q) => q.up < 0.5);
  ok(![a, b, c, d, e, f, g].some((q) => q.nan), '計算が壊れた'); ok(Math.abs(a.h - b.h - 0.02) < 0.006, '車高が約20mm 下がる'); ok(Math.abs(b.h - b.want) < 0.012, '重心の高さ');
  ok(b.roll05 < a.roll05, 'スポーツ足は傾きが小さい'); if (!tall) { ok(c.lat > d.lat && d.lat > a.lat, 'グリップの順'); ok(e.lat > f.lat, '幅が広いほど上'); }
}
console.log(Object.keys(TIRE_TYPES).join(' '), bad ? `NG ${bad}` : '全部 OK'); process.exit(bad ? 1 : 0);
