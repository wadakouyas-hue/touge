// タイヤの幅・リムの径・リムの幅の走り（v0.189）：node tools/test_size.mjs [0〜2 分けて走らせる番号] [車,…]（画面なし）
//   車高が変わらないこと、転ばないこと、横G と 100-0km/h の距離 m
import { Vehicle } from '../js/car/vehicle.js';
import { sizeText, jText } from '../js/car/wheelsize.js';
import { CARS } from '../js/car/cars.js';
import { widthFor, WIDTHS, widthFits } from '../js/car/tires.js';
import { DRESSUP, dressFits, dressOf, liftOf } from '../js/car/dressparts.js';
const dt = 1 / 500, surf = { mu: 1, rough: 0, rolling: 0 }, flat = { ground: () => ({ h: 0, nx: 0, ny: 1, nz: 0, surf, bump: 0 }) }; let bad = 0;
const make = (spec, q) => { const s = JSON.parse(JSON.stringify(spec)); s.stockTireWidth = s.tireWidth; s.liftH = liftOf(q.lift); s.liftK = dressOf('lift', q.lift)?.k; const c = new Vehicle(s, flat); c.autoShift = c.autoClutch = true; c.ambient = 22; c.startTemp = 60; c.setLayout(s.drive); c.setParts(q); c.setTire('sport', widthFor(s, q.width || 'auto')); c.setWeight('stock'); c.setSuspension(q.susp || 'stock'); c.place(0, 0, 0); return c; };
const go = (c, v) => { let t = 0; while (c.speed < v / 3.6 && t < 40) { c.input.throttle = 1; c.step(dt); t += dt; } c.input.throttle = 0; };
function run(spec, q) {
  let c = make(spec, q); for (let i = 0; i < 1000; i++) c.step(dt); const h = c.pos.y, tr = c.spec.trackF;
  go(c, 84); let g = 0, a = Math.atan2(c.vel.x, -c.vel.z), turn = 0; for (let i = 0; i < 4 / dt; i++) { c.input.steer = i * dt * 0.14; c.input.throttle = c.speed < 78 / 3.6 ? 0.5 : 0; c.step(dt); if (i % 100 === 99) { const b = Math.atan2(c.vel.x, -c.vel.z); let d = b - a; d -= 2 * Math.PI * Math.round(d / 2 / Math.PI); a = b; g = Math.max(g, Math.abs(d) / 0.2 * c.speed / 9.807); } }
  const up = 1 - 2 * (c.quat.x ** 2 + c.quat.z ** 2); c = make(spec, q); go(c, 100); let d = 0, t = 0; while (c.speed > 0.3 && t < 15) { c.input.brake = 1; c.step(dt); d += c.speed * dt; t += dt; }
  return { h, tr, txt: sizeText(c.spec) + ' ' + jText(c.spec), kg: c.spec.mass, g, d, ok: Number.isFinite(h + g + d) && up > 0.5 };
}
const TALL = ['alphard_agh40w', 'pajero_v55w', 'jimny_jb64', 'defender_110', 'lc76_grj', 'sequoia_xk60', 'fj_cruiser', 'canter_dump']; // 背の高い車は、グリップの高いタイヤで大きく切ると転ぶ（前から）
const only = process.argv[3]?.split(','), P = process.argv[2]; console.log('左から: 純正 / 幅いちばん太い / 径いちばん大きい / さらに広め / 3つ全部＋ツライチ / 細い・小さい・細め');
for (const [i, s] of CARS.entries()) { if (only ? !only.includes(s.id) : P != null && i % 3 !== +P) continue;
  s.stockTireWidth ??= s.tireWidth; const W = Object.keys(WIDTHS).filter((k) => widthFits(s, k)), I = DRESSUP.inch.L.map((p) => p.id).filter((k) => dressFits(s, 'inch', k)), big = I.filter((k) => k[0] === 'p').at(-1) || 'stock', small = I.find((k) => k[0] === 'm') || 'stock';
  const R = [{}, { width: W.at(-1) }, { inch: big }, { rimw: 'wide2' }, { width: W.at(-1), inch: big, rimw: 'wide2', spacer: 'flush' }, { width: W[0], inch: small, rimw: 'narrow' }].map((q) => run(s, q)), e = [];
  if (!TALL.includes(s.id) && R.some((r) => !r.ok)) e.push('転倒 ' + R.map((r, k) => (r.ok ? '' : k)).join('')); if (R.some((r) => Math.abs(r.h - R[0].h) > 0.004)) e.push('車高 ' + R.map((r) => ((r.h - R[0].h) * 1000).toFixed(1)).join(' ')); if (R[1].g < R[5].g - 0.02 && R[1].ok) e.push('太い方が弱い');
  if (e.length) bad++; console.log(`${s.id.padEnd(16)}${[0, 4, 5].map((k) => R[k].txt).join(' → ')} | 横G ${R.map((r) => r.g.toFixed(2)).join(' ')} | 止まる ${R.map((r) => r.d.toFixed(1)).join(' ')} | kg ${R.map((r) => Math.round(r.kg)).join(' ')}${e.length ? '  NG ' + e.join('・') : ''}`); }
console.log(bad ? 'NG ' + bad : '全部OK');
