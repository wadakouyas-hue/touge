// エムウェーブ練習場の5コース × 両向き：自動運転で完走、通り間違い0・加算・倒れるパイロン・記録・リプレイ用の記録を確かめる
//   node tools/test_mwave.mjs [G=0.35] [車のid]
globalThis.localStorage = { d: {}, getItem(k) { return this.d[k] ?? null; }, setItem(k, v) { this.d[k] = v; }, removeItem(k) { delete this.d[k]; } };
const { Vehicle } = await import('../js/car/vehicle.js'), { carById } = await import('../js/car/cars.js'), { Course } = await import('../js/world/course.js');
const { TimeAttack, fmt } = await import('../js/game/timeattack.js'), { Cones, DriftMeter } = await import('../js/game/cones.js'), { AutoReturn } = await import('../js/game/autoreturn.js'), { loadCourse } = await import('./load_course.mjs');
const G = +(process.argv[2] || 0.35), ID = process.argv[3] || 'ep3'; let bad = 0;
const ok = (c, t) => { if (!c) { bad++; console.log('  NG', t); } };
function run(name, rev, ofs = 0, cheat = null) {
  const c = new Course(loadCourse(name)); c.setReverse(rev);
  const car = new Vehicle(carById(ID), c), ta = new TimeAttack(c, ID), cones = new Cones(c, { add() {} }), dm = new DriftMeter(), ar = new AutoReturn(c), h = {}, D = rev ? -1 : 1;
  car.place(c.px[c.spawnIdx], c.pz[c.spawnIdx], c.runYawAt(c.spawnIdx)); h._ri = c.spawnIdx; ar.reset(c.spawnIdx);
  let t = 0, back = 0; const cl = (i) => Math.max(0, Math.min(c.n - 1, i));
  while (t < 200 && ta.state !== 'finished') {
    const r = c.nearestRoad(car.pos.x, car.pos.z, h), L = cl(r.i + (rev ? 1 : 0) + D * (2 + Math.round(car.speed * 0.13))); // r.i は順走で見た区間の手前の点なので、逆走は1つ足して先読みの距離をそろえる
    let tx = c.px[L], tz = c.pz[L]; const ya = c.yawAt(L); tx += Math.cos(ya) * ofs; tz -= Math.sin(ya) * ofs;
    if (cheat) [tx, tz] = cheat(tx, tz, r.i, c);
    const fx = -2 * (car.quat.x * car.quat.z + car.quat.w * car.quat.y), fz = -(1 - 2 * (car.quat.x ** 2 + car.quat.y ** 2));
    let dy = Math.atan2(-(tx - car.pos.x), -(tz - car.pos.z)) - Math.atan2(-fx, -fz); dy = Math.atan2(Math.sin(dy), Math.cos(dy));
    car.input.steer = Math.max(-1, Math.min(1, -dy * 2.6 - (cheat ? 0 : D * r.lat * 0.35)));
    let v = 22; for (let q = 0; q < 30; q++) { const a = cl(r.i + D * q), b = cl(a + D), e = cl(b + D * 2); if (e === b) break; let da = Math.atan2(c.px[b] - c.px[a], c.pz[b] - c.pz[a]) - Math.atan2(c.px[e] - c.px[b], c.pz[e] - c.pz[b]); da = Math.abs(Math.atan2(Math.sin(da), Math.cos(da))); v = Math.min(v, Math.sqrt(G * 9.81 * 3 / Math.max(da, 1e-4) + 2 * 3.5 * q * 2)); }
    car.input.throttle = car.speed < v ? 0.7 : 0; car.input.brake = car.speed > v + 0.7 ? 0.5 : 0;
    for (let k = 0; k < 8; k++) car.step(1 / 500); t += 0.016;
    const n = cones.update(0.016, car, ta.state === 'running' ? ta.time : null); if (n.own) ta.addCone(n.own); dm.update(0.016, car, ta.state);
    if (ar.update(0.016, car, r) !== null) back++;
    ta.update(0.016, car, c.nearestRoad(car.pos.x, car.pos.z, h));
  }
  console.log(name, rev ? '逆走' : '順走', cheat || ofs ? '(わざと違う走り)' : '', ta.state, 'タイム', fmt(ta.total), 'パイロン', ta.cones, '通り間違い', ta.miss, '/', ta.gates.length, '途中', ta.splits.map((s) => s.toFixed(1)).join(' '), '復帰', back);
  return { ta, cones, car, c, dm };
}
for (const n of ['mwave_circle_s', 'mwave_circle_l', 'mwave_slalom', 'mwave_gymkhana', 'mwave_drift']) for (const rev of [false]) { // v0.157 から順走だけ
  const { ta, cones, c } = run(n, rev);
  ok(ta.state === 'finished' && ta.miss === 0 && ta.cones === 0, '完走・加算なしのはず'); ok(ta.best && Math.abs(ta.best.time - ta.total) < 1e-9, 'ベスト');
  ok(c.data.cones.every(([x, z]) => c.padOut(x, z) === 0), 'パイロンが舗装の外');
  // 道筋の線がパイロンに近すぎないか（車の半分の幅 0.9m ＋ 0.3m）
  let m = 9; for (const [x, z, e] of c.data.cones) if (e === c.data.event) for (let i = Math.min(c.lineStart, c.lineFinish); i <= Math.max(c.lineStart, c.lineFinish); i++) m = Math.min(m, Math.hypot(c.px[i] - x, c.pz[i] - z));
  console.log('  道筋とパイロンの近い所', m.toFixed(2), 'm'); ok(m > 1.2, '道筋とパイロンの間 ' + m.toFixed(2));
}
{ // 円の中を突っ切る・スラロームをまっすぐ走る・パイロンに当てる
  const a = run('mwave_slalom', false, 0, (x, z, i, c) => { const p = c.pads[1], q = c.px.length, k = Math.min(q - 1, i + 6), b = -(c.px[k] - p.o[0]) * p.u[1] + (c.pz[k] - p.o[1]) * p.u[0], m = 14; return [p.o[0] + p.u[0] * m - p.u[1] * b, p.o[1] + p.u[1] * m + p.u[0] * b]; });
  ok(a.ta.miss >= 5 && a.ta.total > a.ta.time + 49, 'まっすぐ走ると半分は通り間違い');
  const b = run('mwave_slalom', false, 0, (x, z, i, c) => { const p = c.pads[1], k = Math.min(c.n - 1, i + 6), bb = -(c.px[k] - p.o[0]) * p.u[1] + (c.pz[k] - p.o[1]) * p.u[0]; return [p.o[0] + p.u[0] * 10.5 - p.u[1] * bb, p.o[1] + p.u[1] * 10.5 + p.u[0] * bb]; });
  ok(b.ta.cones >= 10, '真ん中を走るとパイロンに当たる'); ok(b.cones.hits().length === b.ta.cones && b.cones.hits().every((h) => h[1] >= 0 && h[1] <= b.ta.time + 0.1), 'リプレイ用の記録');
  b.cones.replay(b.cones.hits(), -1); b.cones.replay(b.cones.hits(), 99); b.cones.reset(); ok(b.cones.hits().length === 0, 'やり直しで元に戻る');
}
{ // 自動復帰：舗装の上なら道筋から離れても戻さない、外へ10m以上が1秒続くと戻す
  const c = new Course(loadCourse('mwave_circle_s')), ar = new AutoReturn(c), h = { _ri: 15 }, p = c.pads[0]; ar.reset(15);
  const at = (a, b) => ({ x: p.o[0] + p.u[0] * a - p.u[1] * b, y: 339, z: p.o[1] + p.u[1] * a + p.u[0] * b }), go = (q) => { let r = null; ar.pos = null; for (let k = 0; k < 90 && r === null; k++) r = ar.update(1 / 60, { pos: q, quat: { x: 0, z: 0 }, speed: 5 }, c.nearestRoad(q.x, q.z, h)); return r; };
  ok(go(at(115, 290)) === null, '舗装の上では戻さない'); ok(go(at(115, -14)) !== null, '外れたら戻す');
}
console.log(bad ? `NG ${bad}` : '全部 OK'); process.exit(bad ? 1 : 0);
