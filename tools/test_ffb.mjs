globalThis.localStorage = { getItem: () => null, setItem() {} };
const { FFB } = await import('../js/ffb.js');
const f = new FFB();
const car = (v) => ({ speed: v, steerFeel: 0, surfaceRumble: 0, wheels: [{ contact: true }, { contact: true }] });
for (const v of [0, 2, 5, 10, 20]) {
  f.prevAngle = 0.1; const hold = f.compute(car(v), 0.1, 1 / 60);            // 45°で止めている
  f.prevAngle = 0.1; const turn = f.compute(car(v), 0.1 + 0.2 / 60, 1 / 60); // 90°/s で回している
  console.log('v', v, 'hold45deg', hold.toFixed(2), 'turning90deg/s', turn.toFixed(2));
}
