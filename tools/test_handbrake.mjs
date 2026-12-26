// サイドブレーキの確認（v0.125）：node tools/test_handbrake.mjs [車id,…|all]　HB=0 = ②だけ引かずに曲がる（比べる用）
//   荷台の重いキャンターと、前後の軸のつながりが強い4WDのパジェロは、後ろが出にくい（引いた力が前輪にも回る）
//   ①まっすぐ 60km/h から引く ②曲がりながら 60km/h で1秒引いて離す（向きが変わるか、離した後も走れるか） ③坂で止まっていられるか ④引いたまま発進しようとする
globalThis.localStorage = { getItem: () => null, setItem() {} };
const { Vehicle } = await import('../js/car/vehicle.js'); const { CARS } = await import('../js/car/cars.js');
const arg = process.argv[2] || 'ep3,zn8,er34,sg9,nsx_na1,prelude_bf1,crosstrek_tb,century_gzg50,canter_dump', ids = arg === 'all' ? CARS.map((c) => c.id) : arg.split(',');
const dt = 1 / 500, surf = { mu: 1, rough: 0, rolling: 0 }; let ng = 0;
const flat = { ground: () => ({ h: 0, nx: 0, ny: 1, nz: 0, surf, bump: 0 }) };
const G = 0.1, L = Math.hypot(1, G), hill = { ground: (x, z) => ({ h: -z * G, nx: 0, ny: 1 / L, nz: G / L, surf, bump: 0 }) }; // 10% の上り
function make(id, world = flat, auto = true, clutch = true) {
  const s = JSON.parse(JSON.stringify(CARS.find((c) => c.id === id))), c = new Vehicle(s, world);
  c.setLayout(s.drive); c.setTire('sportRadial', s.tireWidth); c.autoShift = auto || !!s.automatic || !!s.cvt || !!s.hybrid; c.autoClutch = clutch; c.sMode = false; c.place(0, 0, 0);
  for (let i = 0; i < 700; i++) c.step(dt); if (!c.autoShift) { c.selectGear(2); for (let i = 0; i < 200; i++) c.step(dt); } return c; // 段の番号 1 = N、2 = 1速
}
const fwd = (c) => { const f = c.vel.clone().applyQuaternion(c.quat.clone().invert()); return [-f.z, f.x]; };
const upTo = (c, k) => { c.input.throttle = 0.6; for (let i = 0; i < 500 * 40 && c.speed * 3.6 < k; i++) { c.step(dt); if (!c.autoShift && c.rpm > c.spec.redline * 0.8) c.shiftUp(); } c.input.throttle = 0; };
for (const id of ids) for (const auto of [true, false]) {
  let c = make(id, flat, auto); if (!auto && c.autoShift) continue;
  const bad = []; const rear = () => Math.max(Math.abs(c.wheels[2].spin), Math.abs(c.wheels[3].spin)) * c.spec.tireRadius * 3.6;
  const run = (k) => { upTo(c, k); };
  run(60); const v0 = c.speed * 3.6; let t = 0, lock = null, minR = 1e9; c.input.handbrake = 1;
  while (c.speed > 0.3 && t < 20) { c.step(dt); t += dt; if (lock === null && rear() < 2) lock = t; minR = Math.min(minR, c.rpm); if (!Number.isFinite(c.rpm + c.speed)) { bad.push('数でない値'); break; } }
  const g = v0 / 3.6 / 9.81 / t, tilt = Math.abs(c.quat.x) + Math.abs(c.quat.z);
  if (lock === null || lock > 0.6) bad.push('後輪が止まらない'); if (t >= 20) bad.push('止まらない');
  // ② 曲がりながら
  c = make(id, flat, auto); upTo(c, 60); const v1 = c.speed * 3.6; let yaw = 0, maxB = 0, rolled = false;
  c.input.steer = id === 'canter_dump' ? 0.12 : 0.35; // キャンターは、引かなくても 0.35 で転ぶ
  for (let i = 0; i < 250; i++) c.step(dt); const w0 = c.angVel.y;
  c.input.handbrake = +(process.env.HB ?? 1); c.input.throttle = 0; for (let i = 0; i < 500; i++) { c.step(dt); yaw += c.angVel.y * dt; const [f, x] = fwd(c); maxB = Math.max(maxB, Math.abs(Math.atan2(x, f)) * 57.3); }
  if (c.quat.clone().normalize() && Math.abs(c.quat.x) + Math.abs(c.quat.z) > 0.4) rolled = true;
  c.input.handbrake = 0; c.input.steer = 0; c.input.throttle = 0.6; for (let i = 0; i < 6000; i++) { if (!c.autoShift && c.gear > 2 && c.speed < 5) c.selectGear(2); c.step(dt); } const v2 = c.speed * 3.6;
  if (maxB < ({ canter_dump: 0.5, pajero_v55w: 5 }[id] ?? 8)) bad.push('後ろが出ない'); if (!(v2 > 20)) bad.push('離した後に走れない'); if (rolled) bad.push('転ぶ');
  // ③ 坂
  c = make(id, hill, auto); c.input.handbrake = 1; if (!auto) c.selectGear(1); for (let i = 0; i < 500; i++) c.step(dt); const z0 = c.pos.z; for (let i = 0; i < 2500; i++) c.step(dt); const roll = Math.abs(c.pos.z - z0); if (roll > 0.15) bad.push('坂で動く');
  // ④ 引いたまま踏む
  c = make(id, flat, auto); c.input.handbrake = 1; c.input.throttle = 1; let rm = 0; for (let i = 0; i < 1500; i++) { c.step(dt); rm = Math.max(rm, c.rpm); } const v4 = c.speed * 3.6, r4 = c.rpm;
  c.input.handbrake = 0; for (let i = 0; i < 1500; i++) c.step(dt); const v5 = c.speed * 3.6; if (v5 < 20) bad.push('離しても発進しない');
  if (bad.length) ng++;
  console.log(`${bad.length ? 'NG' : 'OK'} ${id.padEnd(14)} ${auto ? '自動' : '手動'} ①${v0.toFixed(0)}km/hから ${t.toFixed(1)}秒 ${g.toFixed(2)}G 後輪停止 ${lock?.toFixed(2)}秒 最低${minR.toFixed(0)}rpm ②${v1.toFixed(0)}km/h 横滑り角 最大${maxB.toFixed(0)}° 向き${(yaw * 57.3).toFixed(0)}° 12秒後 ${v2.toFixed(0)}km/h ③${(roll * 100).toFixed(1)}cm ④引いたまま${v4.toFixed(0)}km/h ${r4.toFixed(0)}rpm → 離して3秒 ${v5.toFixed(0)}km/h ${bad.join('・')}`);
}
console.log(ng ? `NG ${ng}件` : '全部OK'); process.exit(ng ? 1 : 0);
