// 滑った後に立て直せるか：80km/h で横滑りした状態から、ハンドルの力（ffb.js）と、遅れのある運転者のカウンターで落ち着くまでの秒数
// 使い方: node tools/test_slide.mjs [タイヤの温度 ℃]。v0.30 は 60℃ で 92/108・105℃ で 82/108、v0.31 は 99 と 95（少し長くかかる運転も含む）
// 運転者とハンコンの動き（手 3Nm、モーター 2.1Nm、回転の重さ 0.03、摩擦 0.25Nm）は [推]
globalThis.localStorage = { getItem: () => null, setItem() {} };
const { FFB } = await import('../js/ffb.js'); const { Vehicle } = await import('../js/car/vehicle.js'); const { CARS } = await import('../js/car/cars.js');
const TEMP = +(process.argv[2] || 60), dt = 1 / 500, surf = { mu: 1, rough: 0, rolling: 0 }, world = { ground: () => ({ h: 0, nx: 0, ny: 1, nz: 0, surf, bump: 0 }) };
function trial(id, beta, yaw, [gain, lead, delay]) {
  const s = JSON.parse(JSON.stringify(CARS.find((c) => c.id === id))), c = new Vehicle(s, world);
  c.setLayout(s.drive); c.setTire('sportRadial', s.tireWidth); c.place(0, 0, 0); for (let i = 0; i < 600; i++) c.step(dt);
  const V = 80 / 3.6, b = beta / 57.3; c.vel.set(-Math.sin(b) * V, 0, -Math.cos(b) * V); c.angVel.set(0, -yaw / 57.3, 0); c.gear = 4;
  for (const w of c.wheels) { w.spin = V * Math.cos(b) / s.tireRadius; w.temp = TEMP; }
  const ffb = new FFB(), q = []; ffb.strength = 1; let deg = 60, om = 0, F = 0; ffb.prevAngle = deg / 450;
  for (let i = 0; i < 500 * 8; i++) {
    const f = c.vel.clone().applyQuaternion(c.quat.clone().invert()), B = Math.atan2(f.x, -f.z);
    if (i > 5) { if (Math.abs(B) < .05 && Math.abs(c.angVel.y) < .12) return i * dt; if (Math.abs(B) > 1.6 || c.speed < 3) return null; }
    q.push(Math.max(-440, Math.min(440, (B * gain + c.angVel.y * lead) / s.maxSteer * s.steeringLockDeg)));
    const n = Math.round(delay * 500), want = q.length > n ? q[q.length - n] : 60, hand = Math.max(-3, Math.min(3, (want - deg) * .02 - om * .12));
    if (i % 8 === 0) F = ffb.compute(c, deg / 450, 8 * dt, false, s.steeringLockDeg / 450) * 2.1;
    om = Math.max(-26, Math.min(26, om + (F + hand - .25 * Math.tanh(om * 5) - .02 * om) / .03 * dt)); deg += om * 57.3 * dt;
    if (Math.abs(deg) > 450) { deg = Math.sign(deg) * 450; om = 0; }
    c.input.steer = Math.max(-1, Math.min(1, deg / s.steeringLockDeg)); c.step(dt);
  }
  return null;
}
let all = 0;
for (const d of [[.4, .1, .12], [.4, .1, .2], [.7, .1, .12], [.7, .1, .2], [1, .1, .12], [1, .1, .2]]) {
  const r = []; for (const id of ['ep3', 'zn8', 'er34', 'nsx_na1', 'sg9', 'alphard_agh40w']) for (const [b, y] of [[10, 20], [15, 30], [25, 30]]) r.push(trial(id, b, y, d));
  const ok = r.filter((v) => v !== null); all += ok.length;
  console.log(`カウンター ${d[0]}倍・遅れ ${d[2]}秒: 立て直せた ${ok.length}/${r.length}、平均 ${(ok.reduce((a, v) => a + v, 0) / ok.length).toFixed(2)}秒`);
}
console.log(TEMP + '℃ 合計', all + '/108', all >= 90 ? '合格' : '失敗'); process.exit(all >= 90 ? 0 : 1);
