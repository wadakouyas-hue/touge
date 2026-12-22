// 全車の停車時の重心の高さ：物理と諸元（cgHeight、見た目もこれに合わせる）の差。15mm を超えたら失敗。前後の傾きも見る
import { Vehicle } from '../js/car/vehicle.js';
import { CARS } from '../js/car/cars.js';
const surf = { mu: 1, rough: 0, rolling: 0 }, world = { ground: () => ({ h: 0, nx: 0, ny: 1, nz: 0, surf, bump: 0 }) };
let ng = 0;
for (const spec of CARS) {
  const s = JSON.parse(JSON.stringify(spec)), c = new Vehicle(s, world); c.setLayout(s.drive); c.setTire(s.tireType || 'sportRadial', s.tireWidth); c.place(0, 0, 0);
  for (let i = 0; i < 1500; i++) c.step(1 / 500);
  const d = (c.pos.y - s.cgHeight) * 1000, pitch = c.quat.x * 2 * 57.3, bad = !(Math.abs(d) <= 15 && Math.abs(pitch) < 0.4); if (bad) ng++;
  console.log(s.id.padEnd(16), '諸元', s.cgHeight.toFixed(2), '物理', c.pos.y.toFixed(3), '差', d.toFixed(0), 'mm、前後の傾き', pitch.toFixed(2), '°', bad ? '← 大きい' : '');
}
console.log(ng ? `失敗 ${ng}台` : '合格'); process.exit(ng ? 1 : 0);
