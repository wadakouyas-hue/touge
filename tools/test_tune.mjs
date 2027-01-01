// 細かい調整（tuning.js）の確認。node tools/test_tune.mjs [分けて走らせる番号 0〜2|-] [比べる前の版のフォルダー（js/ のある所）]
//   ①何も変えない時は前の版と1桁も同じ ②車高が指定どおり ③それぞれのつまみの向き ④極端な組み合わせでも計算が壊れない・転ばない ⑤標準に戻すと元の値
import { Vehicle } from '../js/car/vehicle.js';
import { CARS } from '../js/car/cars.js';
import { widthFor } from '../js/car/tires.js';
import { TUNE, cleanTune, tuneFits } from '../js/car/tuning.js';
import path from 'path';
const part = process.argv[2] ?? '-', oldDir = process.argv[3], OLD = oldDir ? (await import(path.resolve(oldDir, 'js/car/vehicle.js'))).Vehicle : null;
const dt = 1 / 500, G = 9.807; let bad = 0; const ok = (c, t) => { if (!c) { bad++; console.log('  NG', t); } };
const surf = { mu: 1, rough: 0, rolling: 0 }, flat = { ground: () => ({ h: 0, nx: 0, ny: 1, nz: 0, surf, bump: 0 }) }, rough = { ground: (x, z) => ({ h: 0, nx: 0, ny: 1, nz: 0, surf, bump: 0.012 * Math.sin(z * 0.9 + x) + 0.006 * Math.sin(z * 3.1) }) };
function make(V, spec, p = {}, tune = null, world = flat) {
  const s = JSON.parse(JSON.stringify(spec)); s.stockTireWidth = s.tireWidth; const c = new V(s, world); c.autoShift = c.autoClutch = true; c.ambient = 22; c.setLayout(s.drive);
  if (tune) c.setTune(tune); c.setParts(p); c.setTire(p.tire || 'sportRadial', widthFor(s, 'auto')); c.setWeight(p.weight || 'stock'); c.setSuspension(p.susp || 'stock'); c.place(0, 0, 0); return c;
}
const warm = (c) => { for (const q of c.wheels) q.temp = c.spec.tire.tempOpt; };
// 加速・曲がる・ブレーキをまぜた12秒
function mix(V, spec, p, tune) { const c = make(V, spec, p, tune, rough); for (let i = 0; i < 12 / dt; i++) { const t = i * dt; c.input.throttle = t < 7 ? 1 : 0; c.input.brake = t > 9 ? 0.8 : 0; c.input.steer = t > 4 && t < 9 ? 0.12 * Math.sin((t - 4) * 1.6) : 0; c.step(dt); } return c; }
const sig = (c) => [c.pos.x, c.pos.y, c.pos.z, c.vel.x, c.vel.z, c.angVel.y, c.rpm, ...c.wheels.map((w) => w.temp)].join();
// 止まった時の、前と後ろの車体の高さ（取付点の高さ）
function rest(spec, tune) { const c = make(Vehicle, spec, {}, tune); for (let i = 0; i < 3 / dt; i++) c.step(dt); const q = c.wheels.map((w) => w.hp.clone().sub({ x: 0, y: w.hp.y, z: 0 }).applyQuaternion(c.quat).y + c.pos.y); return [(q[0] + q[1]) / 2, (q[2] + q[3]) / 2]; }
// 70km/h・横G 一定（G0）で曲がり続ける：前後の滑り角の差 us（正 = 前が先に逃げる、大きいほど曲がりにくい）と、傾き。その後ハンドルを切り足して、限界の横G（進む向きの変わり方から）
function corner(spec, tune, p, limit = true) {
  const c = make(Vehicle, spec, p, tune), v = 19.4, heavy = ['canter_dump', 'sambar_tt2'].includes(spec.id), G0 = heavy ? 0.4 : 0.65; c.gear = 2; let st = 0, us = 0, roll = 0, n = 0, sn = 0, cs = 1, mx = 0, g = 0; c.vel.z = -v; for (const w of c.wheels) w.spin = v / c.radius(w);
  for (let i = 0; i < (limit ? 15 : 9) / dt; i++) {
    const t = i * dt; warm(c); const vx = c.vel.x, vz = c.vel.z; c.input.throttle = Math.max(0, Math.min(1, (v - c.speed) * 0.4 + 0.15)); st += t < 9 ? Math.max(-0.002, Math.min(0.002, (G0 * Math.min(1, t / 2) - g) * 0.004)) : 0.0002; c.input.steer = st = Math.max(0, Math.min(1, st)); c.step(dt);
    const a = (vx * c.vel.z - vz * c.vel.x) / (Math.hypot(vx, vz) * dt * G); g += (a - g) * dt / 0.15;
    if (t > 6 && t < 9) { const w = c.wheels, q = (a, b) => (Math.abs(w[a].slipAngle) + Math.abs(w[b].slipAngle)) / 2; us += 57.3 * (q(0, 1) - q(2, 3)); roll += 57.3 * Math.abs(w[0].compression - w[1].compression) / c.spec.trackF; n++; } if (t > 9) mx = Math.max(mx, g);
  }
  return { g: mx, us: us / n, roll: roll / n, g0: g };
}
function run(spec, tune, p) { const c = make(Vehicle, spec, p, tune); let t = 0, t100 = 0; c.input.throttle = 1; while (t < 45) { c.step(dt); t += dt; if (!t100 && c.speed > 27.78) t100 = t; } return { t100: t100 || 99, top: c.speed * 3.6 }; }
let seed = 7; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
const f = (v, n = 2) => v.toFixed(n);
for (const spec of CARS.filter((_, i) => part === '-' || i % 3 === +part)) {
  const S = make(Vehicle, spec);
  if (OLD) for (const p of [{}, { susp: 'sport', lsd: 'sport', gear: 'final', brake: 'sport', wide: 'wide', weight: 'light', tire: 'sport' }]) ok(sig(mix(OLD, spec, p)) === sig(mix(Vehicle, spec, p)), spec.id + ' 標準なのに前の版と違う');
  const h0 = rest(spec, null), h1 = rest(spec, { rideF: -30, rideR: 10 }), d = [1000 * (h1[0] - h0[0]), 1000 * (h1[1] - h0[1])]; ok(Math.abs(d[0] + 30) < 4 && Math.abs(d[1] - 10) < 4, `${spec.id} 車高 ${d.map((x) => f(x, 1))}`);
  const b = corner(spec, {}), aF = corner(spec, { arbF: 100, springF: 50 }), aR = corner(spec, { arbR: 100, springR: 50 }), cam = corner(spec, { camF: -1.5, camR: -1.5 }), r0 = run(spec, {}), r1 = run(spec, { final: 10 });
  ok(aF.roll < b.roll, spec.id + ' 硬く→傾きが減る');
  ok(Math.abs(make(Vehicle, spec, {}, { final: 10 }).spec.finalDrive / S.spec.finalDrive - 1.1) < 1e-9, spec.id + ' 最終減速比');
  let worst = 0; for (let n = 0; n < 4; n++) { const t = Object.fromEntries(TUNE.map((q) => [q.k, rnd() < 0.5 ? q.min : q.max])), c = mix(Vehicle, spec, n % 2 ? { susp: 'sport', lip: 'big', wing: 'big', lsd: 'sport', weight: 'light', wide: 'wide' } : {}, t); ok(Number.isFinite(c.pos.x + c.pos.y + c.angVel.y) && (['pajero_v55w', 'canter_dump', 'fj_cruiser', 'lc76_grj'].includes(spec.id) || Math.abs(c.pos.y - c.spec.cgHeight) < 0.25), `${spec.id} 極端な組み合わせ y=${c.pos.y} ${JSON.stringify(t)}`); worst = Math.max(worst, Math.abs(c.pos.y - c.spec.cgHeight)); }
  { const t = Object.fromEntries(TUNE.map((q) => [q.k, q.max])), c = make(Vehicle, spec, {}, t), key = (c) => JSON.stringify([c.spec, c.wheels.map((w) => [w.hp, w.susp, w.toe])]).replaceAll('-0,', '0,').replaceAll('-0]', '0]'); c.setTune({}); c.setParts({}); c.setTire('sportRadial', c.spec.stockTireWidth); c.setSuspension('stock'); ok(key(c) === key(S), spec.id + ' 標準に戻らない'); }
  console.log(spec.id.padEnd(16), `限界G ${f(b.g)} キャンバー-1.5° ${f(cam.g)} | 前後の逃げ ${f(b.us)}° 前硬 ${f(aF.us)} 後硬 ${f(aR.us)} | 0-100 ${f(r0.t100)}→${f(r1.t100)} 45秒後 ${f(r0.top, 0)}→${f(r1.top, 0)} | つまみ ${TUNE.filter((q) => tuneFits(S, q.k)).length}`);
}
if (part === '-' || part === 'x') { // つまみごとの細かい効き（EP3・ZN8）
  for (const id of (process.env.IDS || 'ep3,zn8').split(',')) { const sp = CARS.find((c) => c.id === id), b = corner(sp, {}, { lip: 'big', wing: 'big', lsd: 'sport' }); for (const q of TUNE) { const o = [q.min, q.max].map((v) => corner(sp, { [q.k]: v }, { lip: 'big', wing: 'big', lsd: 'sport' })); console.log(' ', id, q.name.padEnd(9, '　'), `限界G ${f(o[0].g, 3)} / ${f(b.g, 3)} / ${f(o[1].g, 3)}  前後の逃げ ${f(o[0].us)} / ${f(b.us)} / ${f(o[1].us)}`); } }
  ok(JSON.stringify(cleanTune({ rideF: -33, camF: 9, xx: 1, final: 'a', toeF: 0.1 })) === JSON.stringify({ rideF: -35, camF: 1, toeF: 0.1 }), 'cleanTune');
}
console.log(bad ? `NG ${bad}` : '全部OK'); process.exit(bad ? 1 : 0);
