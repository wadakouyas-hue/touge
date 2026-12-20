// ハンドルの手ごたえの値の確認（G29 なしで計算だけ）
globalThis.localStorage = { getItem: () => null, setItem() {} };
const { FFB } = await import('../js/ffb.js');
const car = (v) => ({ speed: v, steerFeel: 0, surfaceRumble: 0, wheels: [{ contact: true, load: 3000 }, { contact: true, load: 3000 }] });
const dt = 1 / 60;
for (const v of [0, 2, 5, 10, 20]) {
  let f = new FFB(); f.prevAngle = 0.1; let hold; for (let k = 0; k < 30; k++) hold = f.compute(car(v), 0.1, dt);
  f = new FFB(); let a = 0.1; f.prevAngle = a; let turn; for (let k = 0; k < 30; k++) { a += 0.2 * dt; turn = f.compute(car(v), a, dt); }
  console.log('v', v, 'hold45deg', hold.toFixed(2), 'turning90deg/s', turn.toFixed(2));
}
// 止まっていて手を離している時（角度がほぼ 0 で細かく揺れる）に力が暴れないか
const f = new FFB(); let mx = 0, flips = 0, prev = 0;
for (let k = 0; k < 600; k++) { const a = (Math.random() - 0.5) * 0.002; const o = f.compute(car(0.3), a, dt); if (Math.sign(o) !== Math.sign(prev)) flips++; prev = o; mx = Math.max(mx, Math.abs(o)); }
console.log('near-center noise: max force', mx.toFixed(3), 'sign flips per 10s', flips);
// 段差：左前輪だけ荷重が急に増えた時
const g = new FFB(); const c = car(15); for (let k = 0; k < 20; k++) g.compute(c, 0, dt);
c.wheels[0].load = 5500; const kick = g.compute(c, 0, dt); console.log('bump kick', kick.toFixed(2));
