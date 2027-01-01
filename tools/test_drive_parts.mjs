// 走りのパーツ（LSD・変速比・フライホイール・ブーストアップ・ブレーキ・エアロ・切れ角・オーバーフェンダー）の確認
//   node tools/test_drive_parts.mjs [分けて走らせる時の番号 0〜2]
import { Vehicle } from '../js/car/vehicle.js';
import { CARS } from '../js/car/cars.js';
import { widthFor } from '../js/car/tires.js';
import { applyEngineParts, enginePower } from '../js/car/engineparts.js';
import { partFits, downforceAt150 } from '../js/car/driveparts.js';
const dt = 1 / 500, part = process.argv[2], surf = { mu: 1, rough: 0, rolling: 0 }; let bad = 0;
const flat = { ground: () => ({ h: 0, nx: 0, ny: 1, nz: 0, surf, bump: 0 }) }, sl = 0.08, nl = Math.hypot(1, sl), hill = { ground: (x, z) => ({ h: z * sl, nx: 0, ny: 1 / nl, nz: -sl / nl, surf, bump: 0 }) }; // -Z へ8%の下り
const ok = (c, t) => { if (!c) { bad++; console.log('  NG', t); } }, f2 = (v) => (v == null ? '-' : v.toFixed(2));
function make(spec, p, world = flat, tire) {
  const s = JSON.parse(JSON.stringify(spec)); s.stockTireWidth = s.tireWidth; const c = new Vehicle(s, world); c.autoShift = c.autoClutch = true; c.ambient = 22; c.setLayout(s.drive);
  c.setParts(p); c.setTire(tire || 'sportRadial', widthFor(s, 'auto')); c.setWeight('stock'); applyEngineParts(s, p); c.place(0, 0, 0); return c;
}
const warm = (c) => { for (const q of c.wheels) q.temp = c.spec.tire.tempOpt; };
function accel(spec, p) { const c = make(spec, p); let t = 0, t100 = null, v = 0, v400 = 0; c.input.throttle = 1; while (t < 40) { warm(c); c.step(dt); t += dt; if (!t100 && c.speed > 27.78) t100 = t; if (c.odometer >= 400 && !v) { v = t; v400 = c.speed; } } return { t100, t400: v, v400, top: c.speed * 3.6 }; }
// 速さ v で曲がり続けて、限界の横G（進む向きの変わり方から、0.2秒ならす。車の向きの速さで測ると、一瞬の揺れを限界と読み違える車があった）。acc = 曲がりながら全開にした時に前へ進めた速さの伸び
function corner(spec, p, v) { const c = make(spec, p); let lat = 0, g = 0, up = 1; for (let i = 0; i < 26 / dt; i++) { const t = i * dt; warm(c); c.input.throttle = t < 14 ? Math.min(1, (v / 3.6 - c.speed) * 0.5 + 0.25) : Math.max(0, Math.min(1, (v / 3.6 - c.speed) * 0.5 + 0.3)); if (c.input.throttle < 0) c.input.throttle = 0; c.input.steer = t < 14 ? 0 : Math.min(0.5, (t - 14) * 0.03) * c.spec.stockDrive.maxSteer / c.spec.maxSteer; const a0 = Math.atan2(c.vel.x, -c.vel.z); c.step(dt); const a = Math.atan2(c.vel.x, -c.vel.z) - a0, q = c.quat; g = t > 14 ? g * 0.99 + Math.abs(c.speed * Math.atan2(Math.sin(a), Math.cos(a)) / dt / 9.81) * 0.01 : 0; up = Math.min(up, 1 - 2 * (q.x * q.x + q.z * q.z)); if (t > 14 && up > 0.8) lat = Math.max(lat, g); } return { lat, up }; }
// 曲がりながら踏んだ時の伸び：踏む量をいくつか試して、いちばん前へ進んだもの（踏みすぎると左右とも空転する）
const exit = (spec, p) => [0.3, 0.5, 0.7, 1].map((k) => exit1(spec, p, k)).sort((a, b) => b.dv - a.dv)[0];
function exit1(spec, p, thr) { const c = make(spec, p); let t = 0; while (c.speed < 9 && t < 20) { c.input.throttle = 0.6; warm(c); c.step(dt); t += dt; } c.input.steer = 0.3; c.input.throttle = 0.15; for (let i = 0; i < 1 / dt; i++) { warm(c); c.step(dt); } const v0 = c.speed; c.input.throttle = thr; let spin = 0; for (let i = 0; i < 1.5 / dt; i++) { warm(c); c.step(dt); const W = c.wheels, d = c.driveWheels(); spin = Math.max(spin, ...d.map((k) => W[k].slipRatio)); } return { dv: c.speed - v0, spin }; }
function stop(spec, p) { const c = make(spec, p); c.vel.z = -100 / 3.6; for (const w of c.wheels) w.spin = 27.78 / c.spec.tireRadius; c.gear = 1; c.autoShift = false; let d = 0; c.speed = 27.78; for (let i = 0; i < 4000 && c.speed > 0.5; i++) { warm(c); c.input.brake = 1; c.step(dt); d += c.speed * dt; } return d; }
// 8%の下りを、60〜90km/h で踏んだり離したりして3分
function fade(spec, p) { const c = make(spec, p, hill); c.gear = 1; c.autoShift = false; c.vel.set(0, -5 * sl, -20); for (const w of c.wheels) w.spin = 20 / c.spec.tireRadius; let on = false, mx = 0, one = 0; for (let i = 0; i < 120 / dt; i++) { if (c.speed > 25) on = true; if (c.speed < 16.7) on = false; c.input.brake = on ? 0.35 : 0; warm(c); c.step(dt); mx = Math.max(mx, c.brakeTemp[0]); } return { mx, g: 1 - 0 }; }
const radius = (spec, p) => { const c = make(spec, p); let t = 0; while (t < 14) { c.input.throttle = c.speed < 2.2 ? 0.25 : 0; c.input.steer = t > 2 ? 1 : 0; warm(c); c.step(dt); t += dt; } return Math.abs(c.speed / c.angVel.y); };
for (const spec of CARS.filter((_, i) => part === undefined || i % 3 === +part)) {
  const S = {}, a = accel(spec, S), g = accel(spec, { gear: 'final' }), x = partFits(spec, 'gear', 'cross') ? accel(spec, { gear: 'cross' }) : null, fl = accel(spec, { flywheel: 'light' }), bo = partFits(spec, 'boost', 'up') ? accel(spec, { boost: 'up' }) : null;
  const tall = ['canter_dump', 'sambar_tt2', 'alphard_agh40w', 'pajero_v55w', 'defender_110', 'sequoia_xk60', 'fj_cruiser', 'lc76_grj', 'voxy_zrr80'].includes(spec.id), V = Math.min(130, a.top * 0.8), c0 = corner(spec, S, V), c1 = corner(spec, { lip: 'big', wing: 'big' }, V), w1 = corner(spec, { wide: 'wide' }, 60), w0 = corner(spec, S, 60);
  const e0 = exit(spec, S), e1 = exit(spec, { lsd: 'sport' }), b0 = stop(spec, S), b1 = stop(spec, { brake: 'sport' }), h0 = fade(spec, S), h1 = fade(spec, { brake: 'sport' }), r0 = radius(spec, S), r1 = radius(spec, { steer: 'wide' });
  const all = make(spec, { lsd: 'sport', gear: 'cross', flywheel: 'light', boost: 'up', brake: 'sport', lip: 'big', wing: 'big', steer: 'wide', wide: 'wide' }), dn = (p) => downforceAt150(make(spec, p).spec).toFixed(0);
  console.log(spec.id.padEnd(15), `400m ${f2(a.t400)} ファイナル${f2(g.t400)} クロス${f2(x?.t400)} FW${f2(fl.t400)} 過給${f2(bo?.t400)} | 40秒後 ${a.top.toFixed(0)}→${g.top.toFixed(0)} | 空力150km/h ${dn(S)}→${dn({ lip: 'small', wing: 'small' })}→${dn({ lip: 'big', wing: 'big' })}kg ${V.toFixed(0)}km/hの限界 ${f2(c0.lat)}→${f2(c1.lat)} | 幅広 ${f2(w0.lat)}→${f2(w1.lat)} | LSD 伸び ${f2(e0.dv)}→${f2(e1.dv)} | 停止 ${b0.toFixed(1)}→${b1.toFixed(1)}m 下り ${h0.mx.toFixed(0)}→${h1.mx.toFixed(0)}℃ | 半径 ${r0.toFixed(1)}→${r1.toFixed(1)}m`);
  ok([a, g, fl].every((q) => q.t400 > 5) && [c0, c1, w0, w1].every((q) => Number.isFinite(q.lat)), '計算が壊れた');
  if (bo) ok(bo.t400 < a.t400, 'ブーストアップで速く'); ok(fl.v400 > a.v400 - 0.15, 'フライホイール'); ok(h1.mx < h0.mx, 'ブレーキの熱'); ok(b1 < b0 * 1.05, '止まる距離'); ok(r1 < r0, '小回り');
  if (partFits(spec, 'wing', 'big') && !tall) ok(c1.lat > c0.lat, '大型の羽で限界が上がる'); ok(Math.abs(w1.lat - w0.lat) < 0.02, 'オーバーフェンダーは見た目だけ'); ok(e1.dv > e0.dv - 0.15, 'LSD');
  const st = JSON.stringify(spec.gears); all.setParts({}); ok(JSON.stringify(all.spec.gears) === st && Math.abs(all.spec.finalDrive - spec.finalDrive) < 1e-9 && all.spec.cdA === spec.cdA && all.spec.maxSteer === spec.maxSteer && all.spec.trackF === spec.trackF && all.spec.brakeF === spec.brakeF, '純正に戻る');
}
console.log(bad ? `NG ${bad}` : '全部 OK'); process.exit(bad ? 1 : 0);
