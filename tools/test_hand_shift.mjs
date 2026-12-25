// 自動変速の「人の操作の間」（v0.75）の確認：node tools/test_hand_shift.mjs
//   MT 車だけ：上の段・下の段の変速にかかる時間、つなぐ時の空転、むだな上げ下げ、音（アクセルを戻す・変速音・空ぶかし）、リプレイ。AT 車と手動変速は前のまま
globalThis.localStorage = { getItem: () => null, setItem() {} };
import { Vehicle } from '../js/car/vehicle.js';
import { CARS, carById } from '../js/car/cars.js';
import { EngineFeel } from '../js/audio/enginefeel.js';
import { Recorder, Player } from '../js/game/replay.js';
let ng = 0; const ok = (c, m) => { if (!c) ng++; console.log(c ? 'OK ' : 'NG ', m); };
const surf = { name: '舗装', mu: 1, rough: 0.08, rolling: 0, bumpAmp: 0 }, world = { ground: () => ({ h: 0, nx: 0, ny: 1, nz: 0, surf }), heightAt: () => ({ h: 0 }) };
const make = (id) => { const c = new Vehicle(carById(id), world); c.autoShift = c.autoClutch = true; c.ambient = 50; c.place(0, 0, 0); for (let i = 0; i < 300; i++) c.step(0.002); return c; };
// 走らせて、変速ごとの時間（アクセルを戻し始めてから、つながり切るまで）を集める
const run = (c, fn, sec, F = null) => { const S = [], E = []; let h = null; for (let i = 0; i < sec * 500; i++) { Object.assign(c.input, { throttle: 0, brake: 0 }, fn(i * 0.002, c)); c.step(0.002);
  if (c.hand && c.hand !== h) { h = c.hand; S.push({ up: h.up, t: 0, slip: 0 }); } if (c.hand && S.length) S.at(-1).t += 0.002; if (S.length && !c.hand && h) { const s = S.at(-1); s.after = (s.after || 0) + 0.002; if (s.after < 0.15) for (const k of c.driveWheels()) s.slip = Math.max(s.slip, Math.abs(c.wheels[k].slipRatio)); }
  if (F && i % 8 === 0) E.push({ cut: c.handCut, gear: c.gear, rpm: c.rpm, thr: c.input.throttle, ...F.update(c, 0.016), }); } return { S, E }; };
const f2 = (A) => A.length ? `${Math.min(...A).toFixed(2)}〜${Math.max(...A).toFixed(2)}秒` : 'なし';
const bad = [], hunt = [], spin = [], at = [];
for (const s of CARS) {
  const c = make(s.id), hard = run(c, () => ({ throttle: 1 }), 14).S, stop = run(c, () => ({ brake: 0.65 }), 5).S, soft = run(make(s.id), () => ({ throttle: 0.4 }), 20).S;
  if (s.automatic) { if (hard.length + stop.length + soft.length) at.push(s.id); continue; }
  for (const A of [hard, stop, soft]) if (A.length && !A.at(-1).after) A.pop(); // 測り終わりで途中だった変速は数えない
  const T = (A) => A.map((x) => x.t), all = [...T(hard), ...T(soft)];
  console.log('  ', s.id.padEnd(15), '全開', f2(T(hard)), ' 4割のアクセル', f2(T(soft)), ' ブレーキ中に下げる', f2(T(stop)));
  if (!hard.length || !stop.length || Math.min(...all) < 0.35 || Math.max(...all) > 1) bad.push(s.id); if (hard.some((x) => !x.up)) hunt.push(s.id); if (soft.some((x) => x.slip > 0.12)) spin.push(s.id);
}
ok(!bad.length, 'MT の車は 0.35〜1秒の間がある ' + bad.join(' ')); ok(!at.length, 'AT・CVT・DCT・AGS の車は前のまま ' + at.join(' '));
ok(!hunt.length, '全開の加速中に、むだに下の段へ戻らない ' + hunt.join(' ')); ok(!spin.length, 'ふつうの加速で、つないだ時に空転しない ' + spin.join(' '));
{ const c = make('ep3'), F = new EngineFeel(), a = run(c, () => ({ throttle: 1 }), 6, F).E, b = run(c, () => ({ brake: 0.65 }), 4, F).E, cut = a.filter((e) => e.cut);
  ok(cut.length > 8 && cut.every((e) => e.load <= 0), '変速の間は、踏んだままでもアクセルを戻した音になる'); ok(a.some((e) => e.clack > 0.8), '変速の「コッ」が鳴る'); ok(b.some((e) => e.load > 0.6 && e.cut), '下げる時の空ぶかしが鳴る'); }
{ const c = make('sg9'); let n = 0; for (let i = 0; i < 4000; i++) { c.input.throttle = 1; c.step(0.002); if (c.blowoff) { n++; c.blowoff = 0; } } ok(n >= 2, `ターボの車は変速で過給が抜ける（${n}回）`); }
{ const c = make('ep3'); c.autoShift = false; c.gear = 3; c.shiftUp(); ok(!c.hand && c.shiftTimer === 0.12, '手動変速（AI の走りも）は前のまま'); c.autoShift = true; c.gear = 3; c.startHand(4); c.gear = 0; c.step(0.002); ok(!c.hand && c.gear === 0, '途中で後退などに入れたら、やめる'); c.gear = 3; c.startHand(4); c.place(0, 0, 0); c.step(0.002); ok(!c.hand && c.gear === 1, '道に戻した時は途中の変速を消す'); }
{ const c = make('ep3'), R = new Recorder(); R.start(); let live = 0; for (let i = 0; i < 6 * 500; i++) { c.input.throttle = 1; c.step(0.002); if (c.handCut) live += 0.002; R.capture(i * 0.002, c, 0); }
  const P = new Player({ ...R.take({}), h: c.spec.cgHeight }), F = new EngineFeel(); let rep = 0, wrong = 0; while (P.playing) { P.step(1 / 60); P.apply(c, [surf]); const e = F.update(c, 1 / 60, false); if (c.handCut) { rep += 1 / 60; if (e.load > 0) wrong++; } }
  ok(Math.abs(rep - live) < 0.12 && !wrong, `リプレイでも同じ間になる（走行中 ${live.toFixed(2)}秒・リプレイ ${rep.toFixed(2)}秒）`); }
console.log(ng ? `NG ${ng}件` : '全部OK'); process.exit(ng ? 1 : 0);
