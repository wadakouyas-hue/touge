// 後輪が空転しやすい車は発進で損をするので、400m 地点の速さ（v400）で伸びを見る
// チケットと、エンジンのパーツ（マフラー・ECU・吸気）の確認：node tools/test_garage.mjs
import { Vehicle } from '../js/car/vehicle.js';
import { CARS } from '../js/car/cars.js';
import { Garage, TICKET_M } from '../js/game/garage.js';
import { Zukan, ALL } from '../js/game/zukan.js';
import { applyEngineParts, enginePower } from '../js/car/engineparts.js';
let bad = 0; const ok = (c, t) => { if (!c) bad++; console.log(c ? 'OK ' : 'NG ', t); };
const st = () => ({ d: {}, getItem(k) { return this.d[k] ?? null; }, setItem(k, v) { this.d[k] = v; } });
{ // v0.190：前の「エアロ」は、同じ大きさのフロントとウイングに引き継ぐ
  const s = st(); s.setItem('touge.garage', JSON.stringify({ v: 1, m: 50000, used: 2, cars: ['ep3', 'zn8'], courses: ['asakawa'], parts: { ep3: ['aero:gt'], zn8: ['aero:sport', 'aero:gt'] }, fit: { ep3: { aero: 'gt' }, zn8: { aero: 'sport' } } }));
  const g = new Garage({ car: 'ep3', course: 'asakawa' }, s), a = g.fit('ep3'), b = g.fit('zn8'); ok(a.lip === 'big' && a.wing === 'big' && a.skirt === 'stock' && b.lip === 'small' && b.wing === 'small' && g.hasPart('zn8', 'wing', 'big') && g.tickets === 14, '前のエアロの引き継ぎ');
}
{
  const s = st(); let g = new Garage({ car: 'zn8', course: 'togakushi' }, s);
  ok(g.has('cars', 'ep3') && g.has('cars', 'zn8') && !g.has('cars', 'er34') && g.has('courses', 'asakawa') && g.has('courses', 'togakushi') && g.tickets === 0, '初めの状態');
  let n = 0; for (let i = 0; i < 2999; i++) n += g.drive(1); ok(n === 0 && !g.open('cars', 'er34') && !g.has('cars', 'er34'), '3km 前は0枚・開放できない');
  n = g.drive(1.5); ok(n === 1 && g.tickets === 1 && Math.abs(g.nextKm - 2.9995) < 1e-9, '3km で1枚');
  ok(g.open('cars', 'er34') && g.tickets === 0 && !g.open('cars', 'er34'), '車の開放で1枚減る・2重には使わない');
  g.drive(TICKET_M * 2); ok(g.tickets === 2 && g.openPart('ep3', 'tire', 'sport') && g.hasPart('ep3', 'tire', 'sport') && !g.hasPart('zn8', 'tire', 'sport') && !g.hasPart('ep3', 'tire', 'flagship'), 'パーツは車ごと・1種類ごと');
  g.setFit('ep3', 'tire', 'sport'); g.setFit('ep3', 'ecu', 'sport'); g.setFit('ep3', 'width', 'up'); g = new Garage({ car: 'x', course: 'y' }, s); const f = g.fit('ep3');
  ok(f.tire === 'sport' && f.ecu === 'stock' && f.width === 'auto' && g.tickets === 1 && !g.has('cars', 'x'), '読み直しても残る・開放していない物は純正');
}
{ // v0.191：無料だった時に付けていたタイヤの幅は残る。ほかの幅はチケット1枚。めずらしい出会いのボーナス
  const s = st(); s.setItem('touge.garage', JSON.stringify({ v: 1, m: 6000, used: 0, cars: ['ep3'], courses: ['asakawa'], parts: {}, fit: { ep3: { width: 'up3' } } }));
  let g = new Garage({ car: 'ep3', course: 'asakawa' }, s); ok(g.fit('ep3').width === 'up3' && g.tickets === 2 && !g.hasPart('ep3', 'width', 'up2') && g.openPart('ep3', 'width', 'up2') && g.tickets === 1, 'タイヤの幅：付けていた物は残り、ほかは1枚');
  g.setFit('zn8', 'width', 'up'); g = new Garage({ car: 'ep3', course: 'asakawa' }, s); ok(g.fit('zn8').width === 'auto' && g.fit('ep3').width === 'up3', '開放していない幅は純正');
  const z = new Zukan(st()), of = (r) => ALL.filter((q) => q.r === r), m = (id) => { const n = z.bonus(id); z.meet(id, 'x'); return n; };
  ok([1, 2, 3, 4, 5].map((r) => m(of(r)[0].id)).join() === '0,1,1,2,5' && [1, 2, 3, 4, 5].map((r) => m(of(r)[0].id)).join() === '0,0,0,0,0', 'ボーナスは星ごと・同じ日は1回');
  for (const r of [3, 5]) z.d.seen[of(r)[0].id][3] = '2027-1-1'; ok(m(of(3)[0].id) === 1 && m(of(5)[0].id) === 5, '次の日は、またもらえる');
}
const surf = { mu: 1, rough: 0, rolling: 0 }, world = { ground: () => ({ h: 0, nx: 0, ny: 1, nz: 0, surf, bump: 0 }) }, dt = 1 / 500, S = { muffler: 'stock', ecu: 'stock', intake: 'stock' };
const run = (spec, p) => {
  const s = JSON.parse(JSON.stringify(spec)); applyEngineParts(s, p); const car = new Vehicle(s, world); car.ambient = 50; car.autoShift = car.autoClutch = true; car.setLayout(s.drive); car.place(0, 0, 0); car.input.throttle = 1;
  let t = 0, t100 = null, t400 = null, v400 = 0; while (t < 30 && !(t400 && t100)) { car.step(dt); t += dt; if (!t100 && car.speed * 3.6 >= 100) t100 = t; if (!t400 && car.odometer >= 400) { t400 = t; v400 = car.speed; } }
  const at = (r) => { const c = s.torqueCurve; for (let i = 1; i < c.length; i++) if (c[i][0] >= r) { const k = (r - c[i - 1][0]) / (c[i][0] - c[i - 1][0]); return c[i - 1][1] + (c[i][1] - c[i - 1][1]) * k; } return c.at(-1)[1]; };
  return { ...enginePower(s), t100, t400, v400, low: at(s.idleRpm + (spec.redline - s.idleRpm) * 0.2) };
};
for (const c of CARS) {
  const a = run(c, S), m = run(c, { ...S, muffler: 'sport' }), d = run(c, { ...S, muffler: 'straight' }), e = run(c, { ...S, ecu: 'sport' }), i = run(c, { ...S, intake: 'sport' }), z = run(c, { muffler: 'straight', ecu: 'sport', intake: 'sport' });
  const f = (q) => `${q.ps}PS/${q.nm}Nm 0-400 ${q.t400?.toFixed(2)}`;
  console.log(c.id.padEnd(15), `純正 ${f(a)} | スポーツ管 ${f(m)} | 直管 ${f(d)} | ECU ${f(e)} | 吸気 ${f(i)} | 全部 ${f(z)} 0-100 ${a.t100?.toFixed(2)}→${z.t100?.toFixed(2)}`);
  if (!(a.ps === Math.round(c.info.ps) && a.nm === Math.round(c.info.nm) && m.ps > a.ps && d.ps > m.ps && e.ps > a.ps && i.ps > a.ps && z.ps < a.ps * 1.25 && d.low < m.low && m.low < a.low && z.v400 > a.v400 && z.t400 < a.t400 + 0.15)) { bad++; console.log('  NG'); }
}
console.log(bad ? `NG ${bad}` : '全部 OK'); process.exit(bad ? 1 : 0);
