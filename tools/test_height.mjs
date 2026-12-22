// 全車の停車時の車体の高さ：見た目（model.js restHeight）と物理の差。15mm を超えたら失敗
import fs from 'fs';
import { Vehicle } from '../js/car/vehicle.js';
import { CARS } from '../js/car/cars.js';
const src = fs.readFileSync(new URL('../js/car/model.js', import.meta.url), 'utf8').match(/restHeight = \(s\) => (.*);/)[1];
const restHeight = new Function('s', 'return ' + src);
const surf = { mu: 1, rough: 0, rolling: 0 }, world = { ground: () => ({ h: 0, nx: 0, ny: 1, nz: 0, surf, bump: 0 }) };
let ng = 0;
for (const spec of CARS) {
  const s = JSON.parse(JSON.stringify(spec)), c = new Vehicle(s, world); c.setLayout(s.drive); c.setTire(s.tireType || 'sportRadial', s.tireWidth); c.place(0, 0, 0);
  for (let i = 0; i < 1500; i++) c.step(1 / 500);
  const d = (c.pos.y - restHeight(s)) * 1000; if (Math.abs(d) > 15) ng++;
  console.log(s.id.padEnd(16), '物理', c.pos.y.toFixed(3), '見た目との差', d.toFixed(0), 'mm', Math.abs(d) > 15 ? '← 大きい' : '');
}
console.log(ng ? `失敗 ${ng}台` : '合格'); process.exit(ng ? 1 : 0);
