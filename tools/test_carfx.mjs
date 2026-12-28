// 火花・マフラーの火と煙（js/game/carfx.js）の試験：node tools/test_carfx.mjs（計算だけ、数秒）
//   node tools/test_carfx.mjs ui <保存先> [phone]（ゲームの中で。要 http.server 8123）。底を擦る回数は FX=1 PARTS='{"susp":"sport"}' node tools/test_real.js <車>、絵は tools/shot_carfx.mjs
let ng = 0; const ok = (c, m) => { if (!c) ng++; console.log(c ? 'OK ' : 'NG ', m); };
const [mode, out, ph] = process.argv.slice(2);
if (mode !== 'ui') {
  const { CarFx, FIRE, pickFire, tipsOf } = await import('../js/game/carfx.js'), { CARS } = await import('../js/car/cars.js'), { Vehicle } = await import('../js/car/vehicle.js'), { EngineFeel } = await import('../js/audio/enginefeel.js'), { popAmount } = await import('../js/car/engineparts.js');
  const flat = { ground: () => ({ h: 0, nx: 0, ny: 1, nz: 0, surf: { mu: 1, rough: 0, rolling: 0 }, bump: 0 }), heightAt: () => ({ h: 0, surfKey: 'asphalt' }) }, env = { cold: 0, light: 1, H: 400 };
  const mk = (s, w = flat) => { const c = new Vehicle(s, w); c.place(0, 0, 0); c.rpm = 3000; return [c, new CarFx({ add() {} }, w, c)]; };
  const bad = CARS.filter((s) => tipsOf(s).some(([x, h, z]) => Math.abs(x) > s.width / 2 - 0.08 || h < 0.15 || h > (s.height > 1.9 ? 0.6 : 0.45) || z < s.wheelbase / 2 || z > s.length - s.frontOverhang - s.wheelbase / 2 + 0.06)).map((s) => s.id); ok(!bad.length, `全${CARS.length}台の出口が車体の後ろの下にある ${bad}`);
  const by = {}; for (const e of ['lift', 'up', 'down']) { by[e] = new Set(); for (let r = 0; r < 1; r += 0.01) by[e].add(pickFire(e, r)); } ok(new Set([...by.lift, ...by.up, ...by.down]).size === 5 && by.up.has('blue') && by.lift.has('ball'), '出方はきっかけで変わる ' + Object.entries(by).map(([k, v]) => `${k}: ${[...v].join('・')}`).join(' / '));
  { const [c, f] = mk(CARS[0]); c.speed = 25; c.vel.set(0, 0, -25); for (let i = 0; i < 300; i++) f.update(1 / 60, { bang: 0, burst: 0, pops: 0 }, env); ok(f.shown === 0 && !f.o.visible && f.nSpark === 0, '平らな道で音も鳴らない間は、何も描かない'); }
  let mx = 0, left = 0, t0 = performance.now(), n = 0;
  for (const s of CARS) for (const k in FIRE) { const [c, f] = mk(s); c.speed = 25; c.vel.set(0, 0, -25); for (let j = 0; j < 4; j++) f.fire(k, 1.3); for (let i = 0; i < 150; i++) { f.update(1 / 60, null, env); n++; mx = Math.max(mx, f.shown); for (let q = 0; q < f.n; q++) if (f.p[q].wait <= 0 && !(Math.abs(f.p[q].y) < 9)) ng++; } left += f.n; }
  ok(mx <= 110 && left === 0, `続けて出しても粒は最大 ${mx}、2.5秒後には全部消える。計算 ${((performance.now() - t0) / n).toFixed(4)}ms/コマ`);
  // 音のできごとと、火の回数: 3000回転以上で踏む→戻すを繰り返す
  const run = (id, muffler) => { const s = CARS.find((v) => v.id === id), [c, f] = mk(s), E = new EngineFeel(); E.pop = popAmount(s, { muffler }); let bangs = 0; for (let i = 0; i < 60 * 240; i++) { const u = (i / 60) % 4; c.input.throttle = u < 2 ? 1 : 0; c.rpm = u < 2 ? s.redline * 0.9 : s.redline * 0.6; c.speed = 25; c.gear = 4; const o = E.update(c, 1 / 60, false); if (o.bang) bangs++; f.update(1 / 60, { bang: o.bang, by: o.by, burst: 0, pops: 0 }, env); } return [bangs, Object.values(f.fires).reduce((a, b) => a + b, 0), JSON.stringify(f.fires)]; };
  for (const [id, m, want] of [['ep3', 'stock', 0], ['ep3', 'straight', 1], ['ep3', 'sport', 1], ['canter_dump', 'straight', 0], ['vezel_rv5', 'straight', 0]]) { const [b, k, d] = run(id, m); ok(want ? b > 5 && k === b : k === 0, `${id} ${m}: 破裂音 ${b}回・火 ${k}回 ${d}`); }
  // 煙
  const smoke = (id, cold, kmh, thr, rpm = 1500) => { const [c, f] = mk(CARS.find((s) => s.id === id)); c.speed = kmh / 3.6; c.vel.set(0, 0, -kmh / 3.6); c.input.throttle = thr; c.rpm = rpm; let m = 0; for (let i = 0; i < 40; i++) { f.update(1 / 60, null, { ...env, cold }); m = Math.max(m, f.shown); } return m; };
  ok(smoke('ep3', 1, 5, 0) > 0 && !smoke('ep3', 0, 5, 0) && !smoke('ep3', 1, 80, 0.3), '湯気は寒い時の低い速さだけ'); ok(smoke('canter_dump', 0, 30, 1) > 3 && !smoke('canter_dump', 0, 30, 0.3) && !smoke('cx5_kf', 0, 30, 1), '黒い煙はキャンターを深く踏んだ時だけ'); ok(!smoke('vezel_rv5', 1, 5, 0, 0), 'エンジンが止まっているハイブリッドは湯気なし');
  // 底
  const sp = (d, key = 'asphalt') => { const w = { ...flat, heightAt: () => ({ h: d, surfKey: key }) }, [c, f] = mk(CARS[0], w); c.speed = 25; c.vel.set(0, 0, -25); for (let i = 0; i < 60; i++) f.update(1 / 60, null, env); return f.nSpark; };
  ok(!sp(0.13) && sp(0.165) > 5 && !sp(0.165, 'grass') && !sp(0.6), `火花は底が舗装に触れた時だけ（1.5cm で1秒に ${sp(0.165)}粒）`);
} else {
  const pw = (await import('./browser.mjs')).default, { openAll } = await import('./garage_open.mjs'), phone = ph === 'phone';
  const b = await pw.chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--autoplay-policy=no-user-gesture-required'] }), p = await b.newPage({ viewport: phone ? { width: 844, height: 390 } : { width: 960, height: 540 } }), err = [];
  p.on('pageerror', (e) => err.push(e.message)); p.on('console', (m) => { if (m.type() === 'error' && !/404/.test(m.text())) err.push(m.text()); });
  await openAll(p); await p.addInitScript(() => { localStorage.setItem('touge.settings', JSON.stringify({ course: 'gunsai_b', car: 'ep3', view: 'chase' })); });
  await p.goto('http://localhost:8123/' + (phone ? '?touch=1' : '')); await p.waitForFunction(() => window.__game?.course?.group && __game.model.lamp, null, { timeout: 60000 }); await p.evaluate(() => __game.model.glbReady);
  await p.click('#startBtn'); await p.waitForFunction(() => __game.sound.ready, null, { timeout: 20000 }); await p.waitForTimeout(500);
  const w = (ms) => p.waitForTimeout(ms), n0 = await p.evaluate(() => __game.carFx.shown); console.log('   スタート前の粒', n0);
  const r = await p.evaluate(async () => { // 音が鳴った時に火が出る・描く命令の増え方
    const g = __game, F = g.carFx, W = (ms) => new Promise((r) => setTimeout(r, ms)), G = g.renderer.getContext(), at = async (c) => { const t = performance.now(); while (!c() && performance.now() - t < 4000) await new Promise(requestAnimationFrame); };
    const run = F.update; F.run = 1e4; const f0 = Object.keys(F.fires).length; g.sound.efeel.bangs.push({ t: 0, a: 1, by: 'lift' }); await at(() => F.shown > 0); const fires = { ...F.fires }, seen = F.shown;
    F.update = () => {}; const calls = () => { g.renderer.info.autoReset = false; g.renderer.info.reset(); g.renderer.render(g.scene, g.camera); const n = g.renderer.info.render.calls; g.renderer.info.autoReset = true; return n; };
    F.o.visible = true; const a = calls(); F.o.visible = false; const b = calls(); F.update = run; await W(2500); return { f0, fires, seen, plus: a - b, left: F.shown, vis: F.o.visible };
  });
  ok(Object.keys(r.fires).length > r.f0 && r.seen > 0, '破裂音と同時に火が出る ' + JSON.stringify(r.fires)); ok(r.plus === 1, `描く命令は +${r.plus}回`); ok(!r.vis || n0 > 0, '出終わると描かない');
  // 走った記録を作り、リプレイで確かめる
  const q = await p.evaluate(async () => {
    const g = __game, W = (ms) => new Promise((r) => setTimeout(r, ms)), F = g.carFx, c = g.car, R = g.recorder, i0 = g.course.spawnIdx; R.start(); let s = 0;
    for (let k = 0; k < 600; k++) { const t = k / 30; c.rpm = (t % 4) < 2 ? 7000 : 5000; c.input.throttle = (t % 4) < 2 ? 1 : 0; c.gear = 4; const i = i0 + (k >> 1); c.pos.x = g.course.px[i]; c.pos.z = g.course.pz[i]; c.speed = 25; R.nextT = 0; R.capture(t, c, 0); } R.stop();
    const { saveReplay } = await import('/js/game/replay.js'), rep = R.take({ time: 20, h: c.spec.cgHeight, sky: g.skySt }); await saveReplay(g.ta.key + '.best', rep); await g.startReplay('best'); if (!g.player) return { no: 1 };
    g.sound.efeel.pop = 1; g.setReplayView('chase'); await W(300); const a = { ...F.fires }; for (let k = 0; k < 6; k++) { g.sound.efeel.quiet = 0; g.sound.efeel.bangs.push({ t: 0, a: 1, by: 'up' }); await W(250); }
    const b = Object.values(F.fires).reduce((x, y) => x + y, 0) - Object.values(a).reduce((x, y) => x + y, 0); F.fire('ball', 1); F.fire('ball', 1); g.player.seek(g.player.t + 6); const t0 = performance.now(); while (F.n && performance.now() - t0 < 1500) await new Promise(requestAnimationFrame); const cut = performance.now() - t0;
    F.fire('ball', 1); g.player.playing = false; await W(400); const n1 = F.n, age = F.p[0].age; await W(400); return { b, cut, n1, same: F.n === n1 && F.p[0].age === age };
  });
  ok(!q.no && q.b >= 4, `リプレイでも出る（${q.b}回）`); ok(q.n1 > 0 && q.same, 'リプレイを止めると、火も止まる'); console.log(`   とばした時に消えるまで ${q.cut?.toFixed(0)}ms`);
  if (out) await p.screenshot({ path: out }); ok(!err.length, 'エラーなし ' + err.slice(0, 3).join(' / ')); await b.close();
}
console.log(ng ? `NG ${ng}件` : '全部OK'); process.exit(ng ? 1 : 0);
