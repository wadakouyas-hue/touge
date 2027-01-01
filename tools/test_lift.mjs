// リフトアップの転びやすさ：node tools/test_lift.mjs [0〜2 分けて走らせる番号]（画面なし）
//   平らな舗装で、ハンドルを大きく切り続ける・左右に振る、を 50・70km/h で試し、車体の傾きの最大を見る（60°以上 = 転んだ）。何もしない時の車高と 100-0km/h も見る
import { Vehicle } from '../js/car/vehicle.js';
import { CARS } from '../js/car/cars.js';
import { widthFor } from '../js/car/tires.js';
import { dressFits, DRESSUP } from '../js/car/dressparts.js';
const dt = 1 / 500, surf = { mu: 1, rough: 0, rolling: 0 }, flat = { ground: () => ({ h: 0, nx: 0, ny: 1, nz: 0, surf, bump: 0 }) }; let bad = 0;
const make = (spec, m, tire) => { const s = JSON.parse(JSON.stringify(spec)); s.stockTireWidth = s.tireWidth; s.liftH = m; const c = new Vehicle(s, flat); c.autoShift = c.autoClutch = true; c.ambient = 22; c.setLayout(s.drive); c.setParts({}); c.setTire(tire, widthFor(s, 'auto')); c.setWeight('stock'); c.setSuspension('stock'); c.place(0, 0, 0); return c; };
const tilt = (c) => { const q = c.quat; return Math.acos(Math.max(-1, Math.min(1, 1 - 2 * (q.x * q.x + q.z * q.z)))) * 180 / Math.PI; };
function swing(spec, m, tire, v, weave) { const c = make(spec, m, tire); let t = 0, mx = 0; while (c.speed < v / 3.6 && t < 25) { c.input.throttle = 1; c.step(dt); t += dt; } for (let i = 0; i < 6 / dt; i++) { const u = i * dt; c.input.throttle = c.speed < v / 3.6 ? 0.5 : 0; c.input.steer = weave ? (Math.sin(u * 3.6) > 0 ? 0.5 : -0.5) : Math.min(0.6, u); c.step(dt); mx = Math.max(mx, tilt(c)); if (mx > 60) return 99; } return Math.round(mx); }
const L = CARS.filter((c) => dressFits(c, 'lift', 'up40')), P = process.argv[2]; for (const [i, s] of L.entries()) { if (P != null && i % 3 !== +P) continue;
  const row = [0, ...DRESSUP.lift.L.map((q) => q.m)].map((m) => { const c = make(s, m, 'comfort'); for (let k = 0; k < 1500; k++) c.step(dt); const h = c.pos.y; return { h, t: ['comfort', 'sport'].map((t) => [50, 70].flatMap((v) => [swing(s, m, t, v, 0), swing(s, m, t, v, 1)]).join('/')) }; });
  row.forEach((r, k) => { if (k && Math.abs(r.h - row[0].h - DRESSUP.lift.L[k - 1].m) > 0.004) { bad++; console.log('NG 車高', r.h - row[0].h); } }); console.log(s.id.padEnd(16), row.map((r) => r.t.join(' ')).join(' | ')); }
console.log(bad ? 'NG' : '車高OK');
