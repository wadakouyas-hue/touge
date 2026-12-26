// 変速・クラッチの音と、オートブリッピングの確認：node tools/test_shift_sound.mjs [比べる前の vehicle.js の絶対パス]
globalThis.localStorage = { getItem: () => null, setItem() {} };
import { Vehicle } from '../js/car/vehicle.js';
import { CARS, carById } from '../js/car/cars.js';
import { EngineFeel } from '../js/audio/enginefeel.js';
let ng = 0; const ok = (c, m) => { if (!c) ng++; console.log(c ? 'OK ' : 'NG ', m); };
const surf = { name: '舗装', mu: 1, rough: 0.08, rolling: 0, bumpAmp: 0 }, world = { ground: () => ({ h: 0, nx: 0, ny: 1, nz: 0, surf }), heightAt: () => ({ h: 0 }) };
const drive = (V, id, v0, gear, at, fn, sec) => {
  const c = new V(carById(id), world); c.autoShift = at; c.autoClutch = true; c.place(0, 0, 0); for (let i = 0; i < 300; i++) c.step(0.002);
  c.vel.set(0, 0, -v0); for (const w of c.wheels) w.spin = v0 / c.spec.tireRadius; c.gear = gear; c.engW = v0 / c.spec.tireRadius * c.spec.gears[gear] * c.spec.finalDrive; c.rpm = c.engW * 30 / Math.PI;
  const F = new EngineFeel(), log = []; let x = 0, yaw = 0, top = 0;
  for (let i = 0; i < sec * 500 && !(i > 10 && v0 > 5 && c.speed < 3); i++) { Object.assign(c.input, { throttle: 0, brake: 0, steer: 0 }, fn(i * 0.002, c)); c.step(0.002); x += c.speed * 0.002; if (c.gear !== 1) top = Math.max(top, c.rpm / c.spec.redline); yaw = Math.max(yaw, Math.abs(Math.atan2(c.quat.y, c.quat.w) * 114.6)); if (i % 8 === 0) log.push({ t: i * 0.002, gear: c.gear, rpm: c.rpm, ...F.update(c, 0.016) , real: c.rpm }); }
  return { log, x, yaw, top, c, t: log.at(-1).t };
};
const topGear = (s, v) => { let g = 2; while (g < s.gears.length - 1 && v / s.tireRadius * s.gears[g] * s.finalDrive * 30 / Math.PI > s.redline * 0.85) g++; return g; };
console.log('① 自動変速で 110km/h から強いブレーキ：変速の回数・いちばん高い回転・止まるまでの距離');
const Old = process.argv[2] ? (await import(process.argv[2])).Vehicle : null; let bad = [], far = [], turn = [], same = [];
for (const s of CARS) { if (s.cvt || s.hybrid) continue; // 段の無い車は tools/test_gearless.mjs
  const g = topGear(s, 30.5), a = drive(Vehicle, s.id, 30.5, g, true, () => ({ brake: 0.65 }), 8), b = Old && drive(Old, s.id, 30.5, g, true, () => ({ brake: 0.65 }), 8);
  const dn = a.log.filter((l, i) => i && l.gear < a.log[i - 1].gear).length, blips = a.log.filter((l, i) => i && l.load > 0 && a.log[i - 1].load < 0).length;
  if (a.top > 1.02 || blips < Math.min(1, g - 3)) bad.push(`${s.id}(${a.top.toFixed(2)},${blips})`); // 止まる距離は、限界の近くで数%ばらつくので、速さとペダルを変えた6回の平均で比べる
  if (Old) { let x1 = 0, x0 = 0; for (const v of [28, 29.5, 31]) for (const br of [0.5, 0.75]) { const f = () => ({ brake: br }); x1 += drive(Vehicle, s.id, v, topGear(s, v), true, f, 9).x; x0 += drive(Old, s.id, v, topGear(s, v), true, f, 9).x; } if (x1 > x0 * 1.02) far.push(`${s.id} ${(x0 / 6).toFixed(1)}→${(x1 / 6).toFixed(1)}`);
    // 手動変速（AI の走りと同じ条件）は、前とまったく同じ動きのまま
    const m = (V) => drive(V, s.id, 20, 3, false, (t, c) => { if (Math.abs(t - 1) < 1e-6) c.shiftUp(); if (Math.abs(t - 2) < 1e-6) c.shiftDown(); return { throttle: t < 1.5 ? 1 : 0, brake: t > 1.5 ? 0.6 : 0, steer: 0.05 }; }, 3).x; if (m(Vehicle) !== m(Old)) same.push(s.id); }
  const c1 = drive(Vehicle, s.id, 22, topGear(s, 22), true, (t) => ({ brake: 0.4, steer: Math.min(0.12, t * 0.2) }), 2.5), c0 = Old && drive(Old, s.id, 22, topGear(s, 22), true, (t) => ({ brake: 0.4, steer: Math.min(0.12, t * 0.2) }), 2.5);
  if (c0 && c1.yaw > c0.yaw * 1.25 + 5) turn.push(`${s.id} ${c0.yaw.toFixed(0)}→${c1.yaw.toFixed(0)}°`);
  console.log('  ', s.id.padEnd(15), `${g - 1}速から 変速${dn}回・空ぶかし${blips}回`, '最高回転', (a.top * 100).toFixed(0) + '%', '距離', a.x.toFixed(1) + 'm', b ? `（前 ${b.x.toFixed(1)}m）` : '');
}
ok(!bad.length, '空ぶかしが鳴り、回しすぎない ' + bad.join(' ')); if (Old) { ok(!same.length, '手動変速の動きは前とまったく同じ ' + same.join(' ')); ok(!far.length, '止まる距離（6回の平均）が 2% 以上のびた車なし ' + far.join(' ')); ok(!turn.length, '曲がりながらのブレーキで、向きの変わり方が大きく変わった車なし ' + turn.join(' ')); }
console.log('② 上の段へ：つながった後の回転のゆれ（音だけ）');
for (const [id, at] of [['ep3', false], ['crx_ef8', false], ['supra_db02', true]]) for (const k of [0.95, 0.4]) {
  const s = carById(id), v = s.redline * k / 30 * Math.PI / s.finalDrive / s.gears[3] * s.tireRadius; let done = false;
  const r = drive(Vehicle, id, v, 3, false, (t, c) => { if (!done && t > 0.4) { done = true; c.shiftUp(); } return { throttle: k > 0.5 ? 1 : 0.3 }; }, 1.6);
  if (at) { /* AT 車でも手動で上げた時の音 */ } const w = r.log.map((l) => Math.abs(l.rpm / l.real - 1)); const m = Math.max(...w); console.log('  ', id, `${Math.round(k * 100)}%の回転で変速`, 'ゆれ 最大', (m * 100).toFixed(1) + '%', '変速の音', Math.max(...r.log.map((l) => l.clack)).toFixed(2), '破裂', r.log.reduce((a, l) => a + l.burst, 0));
  ok(k > 0.5 ? m > 0.012 : m < 0.006, `${id} ${k > 0.5 ? '高い回転ではゆれる' : '低い回転ではゆれない'}`);
}
console.log('③ リプレイ（物理なし、段の変化だけ）でも鳴り、値がおかしくならない');
for (const s of CARS) { const F = new EngineFeel(); let sh = 0, bl = 0, bad = 0; for (let i = 0; i < 240; i++) { const g = i < 60 ? 3 : i < 140 ? 4 : 3, thr = i < 130 ? 1 : 0, e = F.update({ spec: s, gear: g, rpm: s.redline * 0.9, speed: 25, input: { throttle: thr }, autoShift: true, autoClutch: true }, i % 50 === 9 ? 0 : 0.016, false); sh = Math.max(sh, Math.abs(e.rpm / s.redline / 0.9 - 1)); if (!thr && e.load > 0.3) bl++; for (const v of [e.rpm, e.load, e.mod, ...e.whine]) if (!Number.isFinite(v)) bad++; } if (sh < 0.004 || !bl || bad) ok(false, `${s.id} ゆれ${sh.toFixed(3)} 空ぶかし${bl} 誤り${bad}`); }
ok(true, '全車を確認');
console.log(ng ? `NG ${ng}件` : '全部OK');
