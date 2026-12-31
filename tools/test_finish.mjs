// ゴール後のスローモーション → 結果で停止 → 景色を見る（v0.169）。使い方: node tools/test_finish.mjs <コース> <保存先の頭> [phone]（要 http.server 8123）
import pw from './browser.mjs';
const [course = 'venus', out = '/tmp/s/fin', phone] = process.argv.slice(2);
const b = await pw.chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--autoplay-policy=no-user-gesture-required'] });
const c = await b.newContext({ viewport: phone ? { width: 844, height: 390 } : { width: 560, height: 315 }, hasTouch: !!phone, isMobile: !!phone }), p = await c.newPage(); let bad = 0; const ok = (n, v, m = '') => { console.log(v ? 'OK' : 'NG', n, m); if (!v) bad++; }, wait = (ms) => p.waitForTimeout(ms);
p.on('pageerror', (e) => ok('エラーなし', false, e.message));
await p.addInitScript((c) => { localStorage.setItem('touge.settings', JSON.stringify({ course: c })); localStorage.setItem('touge.dev', '1'); }, course);
await p.goto('http://localhost:8123/index.html' + (phone ? '?touch=1' : '')); await p.waitForFunction(() => window.__game?.course?.group, null, { timeout: 60000 }); await wait(800);
await p.evaluate(async () => { const g = __game, T = g.ta, C = T.course, w = (ms) => new Promise((r) => setTimeout(r, ms)); document.getElementById('startBtn').click(); await w(500); g.newSky({ weather: 'clear', season: 'autumn', time: 14, flow: 24, auto: false });
  const f = C.runYawAt(C.lineStart); g.car.vel.set(-Math.sin(f) * 12, 0, -Math.cos(f) * 12); T.state = 'running'; T.time = 0; T.rec = []; await w(1500); T.splits = T.splitS.map((s, i) => 0.2 * (i + 1)); T.lastS = T.sFinish - 1; if (T.loop) { T.wraps = 0; T.rawS = T.sFinish + 1; } const real = C.runS; C.runS = () => T.sFinish + 1; T.update(0, g.car, { s: 0, d: 0 }); C.runS = real; });
const st = () => p.evaluate(() => { const g = __game, q = g.car.pos, m = g.camera.position; return { s: g.ta.state, k: g.slowK, x: q.x, y: q.y, z: q.z, v: g.car.speed, res: document.querySelector('#result').classList.contains('open'), cam: [m.x, m.y, m.z].map((e) => +e.toFixed(3)).join(), scene: g.scenery.on }; });
const a = await st(); ok('ゴールした', a.s === 'finished', JSON.stringify(a)); await p.waitForFunction(() => __game.slowK < 0.3, null, { timeout: 20000 }).catch(() => {}); const s = await st(); ok('スローモーションになる', Math.abs(s.k - 0.28) < 0.01 && !s.res, `速さ ${s.k.toFixed(2)}`);
await p.waitForFunction(() => document.querySelector('#result').classList.contains('open'), null, { timeout: 40000 }); await wait(900); const r1 = await st(); await wait(900); const r2 = await st();
ok('結果の画面で車とカメラが止まる', r1.k === 0 && r1.x === r2.x && r1.y === r2.y && r1.cam === r2.cam, `${r1.v.toFixed(1)}m/s のまま`); await p.screenshot({ path: out + '_res.jpg', type: 'jpeg' });
const rep = await p.evaluate(() => { const r = __game.lastRep, D = r.data, S = r.stride; return { slow: r.slow, end: r.end, last: D[(r.n - 1) * S] }; }); ok('リプレイの記録はゴールの先まで', rep.slow && rep.last > rep.end + 0.4, `${(rep.last - rep.end).toFixed(2)}秒`);
// 景色を見る
await p.evaluate(() => document.getElementById('rsClose').click()); await wait(1600); const e1 = await st(); await p.screenshot({ path: out + '_v0.jpg', type: 'jpeg' }); await wait(700); const e2 = await st(); ok('景色が映り、ゆっくり動く', e1.scene && e1.cam !== e2.cam && e1.x === r1.x);
const seen = await p.evaluate(() => ['result', 'lens', 'lensT', 'pace', 'menuBtn', 'msg', 'rsAgain', 'credit'].filter((i) => { const e = document.getElementById(i); return e && getComputedStyle(e).visibility !== 'hidden' && getComputedStyle(e).display !== 'none' && e.getClientRects().length; })); ok('ほかの表示は出ない', !seen.length, seen.join(' '));
const N = await p.evaluate(() => __game.scenery.spots.length); for (let k = 1; k < N; k++) { await p.evaluate((k) => { __game.scenery.n = k; __game.scenery.t = 4.5; }, k); await wait(phone ? 700 : 500); await p.screenshot({ path: `${out}_v${k}.jpg`, type: 'jpeg' }); } console.log('場所', N);
await (phone ? p.touchscreen.tap(400, 150) : p.mouse.click(400, 200)); await wait(500); const e3 = await st(); ok('触れると結果に戻る', !e3.scene && e3.res && await p.evaluate(() => getComputedStyle(document.getElementById('rsAgain')).visibility === 'visible'));
await wait(300); ok('カメラも元の所', (await st()).cam === r1.cam);
if (!phone) { await p.keyboard.press('Escape'); await wait(400); ok('Esc で景色', (await st()).scene); await p.keyboard.press('Escape'); await wait(400); ok('もう一度 Esc で結果', !(await st()).scene && (await st()).res); }
// リプレイも最後がゆっくり
await p.evaluate(async () => { await __game.startReplay('last'); __game.player.seek(__game.lastRep.end + 0.38); }); await wait(120); const k = (await st()).k; ok('リプレイもゴールの後はゆっくり', k < 0.5, `速さ ${k.toFixed(2)}`);
await p.evaluate(() => document.getElementById('rpExit').click()); await wait(600); const z = await st(); ok('終わると結果の画面', z.s === 'finished' && z.k === 0 && z.res && Math.hypot(z.x - r1.x, z.z - r1.z) < 0.01);
console.log(bad ? `NG ${bad}件` : '全部OK'); await b.close(); process.exit(bad ? 1 : 0);
