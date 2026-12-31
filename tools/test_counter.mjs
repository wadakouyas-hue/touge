// iPhone のカウンターの手助け（js/car/counter.js）の効き。使い方: node tools/test_counter.mjs
// ①横滑りした状態から、反応の遅れる指の操作で立て直せるか ②低い速さから滑らせ続けやすいか。運転者の動き（遅れ・指の速さ）は [推]
globalThis.localStorage = { getItem: () => null, setItem() {} };
const { counterSteer } = await import('../js/car/counter.js'); const { Vehicle } = await import('../js/car/vehicle.js'); const { CARS } = await import('../js/car/cars.js');
const dt = 1 / 500, surf = { mu: 1, rough: 0, rolling: 0 }, world = { ground: () => ({ h: 0, nx: 0, ny: 1, nz: 0, surf, bump: 0 }) }, cl = (x, a, b) => Math.max(a, Math.min(b, x));
function make(id, V, beta, yaw, gear) {
  const s = JSON.parse(JSON.stringify(CARS.find((c) => c.id === id))), c = new Vehicle(s, world); c.setLayout(s.drive); c.setTire('sportRadial', s.tireWidth); c.tcsOn = false; c.sMode = false; c.place(0, 0, 0); for (let i = 0; i < 600; i++) c.step(dt);
  const b = beta / 57.3; c.vel.set(-Math.sin(b) * V, 0, -Math.cos(b) * V); c.angVel.set(0, -yaw / 57.3, 0); c.gear = gear; for (const w of c.wheels) { w.spin = V * Math.cos(b) / s.tireRadius; w.temp = 70; } return [c, s];
}
const slip = (c) => { const f = c.vel.clone().applyQuaternion(c.quat.clone().invert()); return Math.atan2(f.x, -f.z); };
const drive = (c, s, st, help, tv, h) => { const q = c.slideInfo(), D = q.dir / s.maxSteer, n = q.k * D, sp = c.vel.length(), l0 = 1 / (1 + sp / 25), lim = tv * n > 0 ? Math.max(l0, Math.min(1, Math.abs(n) * 1.15)) : l0; c.input.steer = counterSteer(st, q.k, D, help, tv, lim, h, false); };
// ① [速さ, 角度, 回る速さ]。指は、遅れて、大まかな位置（0.25 刻み）へ動く
function save(id, [V, beta, yaw], help, [gain, delay]) {
  const [c, s] = make(id, V / 3.6, beta, yaw, V > 60 ? 4 : 3), st = { g: 0, m: 0, side: 0 }, q = []; let tv = 0;
  let back = 0; c.input.throttle = .35;
  for (let i = 0; i < 4000; i++) {
    const B = slip(c); back = Math.max(back, B); if (i > 5 && Math.abs(B) < .05 && Math.abs(c.angVel.y) < .12) return [i * dt, back * 57.3]; if (Math.abs(B) > 1.6 || c.vel.length() < 2) return null;
    q.push(Math.round(cl((B * gain + c.angVel.y * .1) / s.maxSteer * 1.4, -1, 1) * 4) / 4); const n = Math.round(delay * 500), w = q.length > n ? q[q.length - n] : 0; tv += cl(w - tv, -6 * dt, 6 * dt);
    if (i % 8 === 0) drive(c, s, st, help, tv, 8 * dt); c.step(dt);
  } return null;
}
const ids = ['ep3', 'zn8', 'er34', 'nsx_na1', 'sg9', 's2000_ap1'], cases = [[80, 15, 60], [80, 25, 60], [100, 15, 50], [45, 25, 80], [45, 35, 60]], men = { '何もしない': [0, .2], 'ひかえめ・遅れ0.2秒': [.5, .2], 'ひかえめ・遅れ0.35秒': [.5, .35], '強め・遅れ0.2秒': [1, .2], '強め・遅れ0.35秒': [1, .35] }, sum = {};
for (const help of [0, 0.6, 1]) { let line = `手助け ${help}：`, all = 0; for (const [n, m] of Object.entries(men)) { const r = ids.flatMap((id) => cases.map((q) => save(id, q, help, m))), ok = r.filter(Boolean); all += ok.length; line += ` ${n} ${ok.length}/${r.length}（${(ok.reduce((a, v) => a + v[0], 0) / Math.max(1, ok.length)).toFixed(2)}秒・振り返し ${(ok.reduce((a, v) => a + v[1], 0) / Math.max(1, ok.length)).toFixed(0)}°）`; } sum[help] = all; console.log(line, '計', all); }
// ② 滑らせ続けやすさ：左へ滑った状態から、指を同じ所に止め、アクセルも一定にして7秒。x = 回ってしまった、数字 = 最後の3秒の滑る角度
let kept = {};
for (const help of [0, 0.6, 1]) for (const id of ['zn8', 's2000_ap1', 'er34', 'nsx_na1']) { const L = []; let n1 = 0;
  for (const th of [0.75, 1]) for (const tv of [0, -0.2, -0.4, -0.7]) { const [c, s] = make(id, 9, 20, 0, 3); c.vel.set(3, 0, -8.5); c.angVel.set(0, 0.75, 0); c.autoShift = true; const st = { g: 0, m: 0, side: 0 }; let sum = 0, n = 0, t = 0;
    for (; t < 7; t += dt) { const B = slip(c); if (Math.abs(B) > 1.6 || c.vel.length() < 1.5) break; if (t > 4) { sum += B * 57.3; n++; } if (c.gear === 2) n1 += dt; c.input.throttle = th; if (Math.round(t / dt) % 8 === 0) drive(c, s, st, help, tv, 8 * dt); c.step(dt); }
    const on = t > 6.9; if (on) kept[help] = (kept[help] || 0) + 1; L.push(on ? (sum / n).toFixed(0) + '°' : 'x'); }
  console.log(`手助け ${help} ${id}：アクセル75%・100% × 指 0,-20,-40,-70% → ${L.join(' ')}　1速 ${n1.toFixed(1)}秒`); }
const good = sum[1] > sum[0] && kept[1] > (kept[0] || 0) + 6;
console.log(`立て直せた ${sum[0]} → ${sum[1]}、回らずに続いた ${kept[0] || 0} → ${kept[1]}（32のうち） ${good ? 'OK' : 'NG'}`); process.exit(good ? 0 : 1);
