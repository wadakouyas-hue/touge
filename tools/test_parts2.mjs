// v0.110 で足したパーツ（過給機・排気量・高回転化・補強・軽量ホイール・クイックシフト・足回り2種・大径ブレーキ・徹底した軽量化）の確認
//   node tools/test_parts2.mjs [分けて走らせる番号 0〜2]
//   ①それぞれのねらいどおりに変わるか ②全部付けて走っても計算が壊れない・転ばない ③純正に戻すと元の値
import { Vehicle } from '../js/car/vehicle.js';
import { CARS } from '../js/car/cars.js';
import { widthFor } from '../js/car/tires.js';
import { KIT, applyEngineParts, enginePower } from '../js/car/engineparts.js';
import { partFits, SHIFT_K } from '../js/car/driveparts.js';
import { weightCut } from '../js/car/suspension.js';
const part = process.argv[2], dt = 1 / 500, surf = { mu: 1, rough: 0, rolling: 0 }; let bad = 0; const ok = (c, t) => { if (!c) { bad++; console.log('  NG', t); } }, f = (v, n = 2) => (v == null ? '-' : v.toFixed(n));
const flat = { ground: () => ({ h: 0, nx: 0, ny: 1, nz: 0, surf, bump: 0 }) }, rough = { ground: (x, z) => ({ h: 0, nx: 0, ny: 1, nz: 0, surf, bump: 0.012 * Math.sin(z * 0.9 + x) + 0.006 * Math.sin(z * 3.1) }) };
function set(c, p) { const s = c.spec; c.setParts(p); c.setTire(p.tire || 'sportRadial', widthFor(s, 'auto')); c.setWeight(p.weight || 'stock'); c.setSuspension(p.susp || 'stock'); applyEngineParts(s, p); }
function make(spec, p, world = flat) { const s = JSON.parse(JSON.stringify(spec)); s.stockTireWidth = s.tireWidth; const c = new Vehicle(s, world); c.autoShift = c.autoClutch = true; c.ambient = 22; c.setLayout(s.drive); set(c, p); c.place(0, 0, 0); return c; }
const warm = (c) => { for (const q of c.wheels) q.temp = c.spec.tire.tempOpt; };
function accel(spec, p) { const c = make(spec, p); let t = 0, t100 = null, t400 = null, v400 = 0, rpm = 0, b60 = null; c.input.throttle = 1; while (t < 45 && !(t400 && t100)) { warm(c); c.step(dt); t += dt; rpm = Math.max(rpm, c.rpm); if (!t100 && c.speed > 27.78) t100 = t; if (!t400 && c.odometer >= 400) { t400 = t; v400 = c.speed * 3.6; } } return { t100, t400, v400, rpm }; }
function corner(spec, p) { const c = make(spec, p); let g = 0, mx = 0, roll = 0; c.gear = 3; c.vel.z = -19; for (const w of c.wheels) w.spin = 19 / c.radius(w); for (let i = 0; i < 9 / dt; i++) { warm(c); const vx = c.vel.x, vz = c.vel.z; c.input.throttle = Math.max(0, Math.min(1, (19 - c.speed) * 0.4 + 0.15)); c.input.steer = Math.min(0.5, i * dt * 0.035); c.step(dt); const a = (vx * c.vel.z - vz * c.vel.x) / (Math.hypot(vx, vz) * dt * 9.81); g += (a - g) * dt / 0.15; mx = Math.max(mx, g); if (!roll && g > 0.4) roll = Math.abs(c.wheels[0].compression - c.wheels[1].compression) * 57.3 / c.spec.trackF; } return { mx, roll }; }
function mix(spec, p) { const c = make(spec, p, rough); for (let i = 0; i < 14 / dt; i++) { const t = i * dt; c.input.throttle = t < 8 ? 1 : 0; c.input.brake = t > 10 ? 0.9 : 0; c.input.steer = t > 4 && t < 10 ? 0.12 * Math.sin((t - 4) * 1.6) : 0; c.step(dt); } return c; }
const key = (c) => JSON.stringify([c.spec, c.sprungMass, c.inertiaBody, c.wheels.map((w) => [w.hp, w.susp])]).replaceAll('-0,', '0,');
for (const spec of CARS.filter((_, i) => part === undefined || i % 3 === +part)) {
  const fits = (p) => Object.entries(p).every(([k, v]) => partFits(spec, k, v)), id = spec.id, T = spec.turbo && !spec.turbo.sc, S = accel(spec, {}), o = [];
  const run = (name, p, chk) => { if (!fits(p)) return; const a = accel(spec, p); o.push(`${name} ${f(a.t100)}/${f(a.t400)}/${f(a.v400, 0)}`); ok(chk(a), `${id} ${name} ${JSON.stringify(a)}`); return a; };
  run('排気量', { disp: 'up' }, (a) => a.v400 > S.v400); run('高回転', { rev: 'mid' }, (a) => a.v400 > S.v400 - 0.8); run('高回転2', { rev: 'high' }, (a) => a.v400 > S.v400 - 1.5);
  run('大タービン', { charger: 'big' }, (a) => a.v400 > S.v400); run('後付ターボ', { charger: 'turbo' }, (a) => a.v400 > S.v400 + 2); run('後付SC', { charger: 'sc' }, (a) => a.v400 > S.v400 + 2);
  run('ホイール', { wheel: 'light' }, (a) => a.t400 < S.t400 + 0.08); run('クイック', { shift: 'quick' }, (a) => a.t400 < S.t400 + 0.03); run('軽量max', { weight: 'max' }, (a) => a.t400 < S.t400); run('補強', { body: 'full' }, (a) => a.t400 < S.t400 * 1.012);
  for (const v of ['mid', 'high']) if (fits({ rev: v })) { const s = make(spec, { rev: v }).spec; ok(s.limiter === spec.limiter + KIT.rev[v].rev && s.redline === spec.redline + KIT.rev[v].rev, `${id} 回転の上限`); }
  const c0 = corner(spec, {}), cb = corner(spec, { body: 'full' }), cs = corner(spec, { susp: 'soft' }), ch = corner(spec, { susp: 'hard' }); ok(cb.roll < c0.roll && cs.roll > c0.roll && ch.roll < c0.roll, `${id} 傾き`); if (!['canter_dump', 'pajero_v55w', 'sambar_tt2', 'alphard_agh40w'].includes(id)) ok(cb.mx > c0.mx - 0.005 && ch.mx > c0.mx, `${id} 限界`);
  const w = make(spec, { weight: 'max', wheel: 'light', body: 'full' }), dw = 4 * spec.wheelMass * 0.14; ok(Math.abs(w.spec.mass - (spec.mass - weightCut(spec.mass, 'max') + 20 - dw)) < 0.01, id + ' 重さ');
  { const c = make(spec, { wheel: 'light', body: 'full' }); for (let i = 0; i < 3 / dt; i++) c.step(dt); ok(Math.abs(c.pos.y - c.spec.cgHeight) < 0.008, `${id} 停車の高さ ${c.pos.y - c.spec.cgHeight}`); }
  const all = { muffler: 'straight', ecu: 'sport', intake: 'sport', boost: 'up', disp: 'up', rev: 'high', charger: T ? 'big' : 'turbo', body: 'full', wheel: 'light', shift: 'quick', gear: 'cross', flywheel: 'light', lsd: 'sport', brake: 'big', lip: 'big', wing: 'big', wide: 'wide', weight: 'max', susp: 'hard', tire: 'flagship', steer: 'wide' };
  const fa = accel(spec, all), m = mix(spec, all), m2 = mix(spec, { ...all, susp: 'soft', charger: T ? 'big' : 'sc' }), tall = ['pajero_v55w', 'canter_dump', 'defender_110', 'sequoia_xk60', 'fj_cruiser', 'lc76_grj', 'voxy_zrr80'].includes(id);
  ok(fa.t400 < S.t400 && fa.v400 > S.v400, id + ' 全部付けて速く'); for (const c of [m, m2]) ok(Number.isFinite(c.pos.x + c.pos.y + c.angVel.y) && (tall || Math.abs(c.pos.y - c.spec.cgHeight) < 0.25), `${id} 全部付けて y=${f(c.pos.y - c.spec.cgHeight)}`);
  { const a = make(spec, {}), b = make(spec, all); set(b, {}); ok(key(a) === key(b), id + ' 純正に戻らない'); }
  const q = make(spec, all).spec; console.log(id.padEnd(15), `純正 ${f(S.t100)}/${f(S.t400)}/${f(S.v400, 0)} | ${o.join(' | ')} | 全部 ${enginePower(q).ps}PS ${f(q.mass, 0)}kg ${f(fa.t100)}/${f(fa.t400)}/${f(fa.v400, 0)} | 限界G ${f(c0.mx)} 補強${f(cb.mx)} 柔${f(cs.mx)} 硬${f(ch.mx)}`);
}
console.log(bad ? `NG ${bad}` : '全部OK'); process.exit(bad ? 1 : 0);
