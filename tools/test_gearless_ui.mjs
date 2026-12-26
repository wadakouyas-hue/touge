// CVT・ハイブリッドの画面の確認：メーター（D／S・電池・動き方）、Sモード、リプレイ。node tools/test_gearless_ui.mjs <保存先> <車id> [phone]
import pw from './browser.mjs'; const { chromium, devices } = pw;
const [out, id, ph] = process.argv.slice(2), phone = ph === 'phone'; let ng = 0; const ok = (c, m) => { if (!c) ng++; console.log(c ? 'OK ' : 'NG ', m); };
const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--autoplay-policy=no-user-gesture-required'] });
const ctx = await b.newContext(phone ? { ...devices['iPhone 13 landscape'] } : { viewport: { width: 1280, height: 720 }, deviceScaleFactor: 2 }), p = await ctx.newPage();
p.on('pageerror', (e) => { ng++; console.log('エラー', e.message); });
await p.addInitScript((car) => { localStorage.setItem('touge.dev', '1'); if (!localStorage.getItem('touge.settings')) localStorage.setItem('touge.settings', JSON.stringify({ course: 'mwave_gymkhana', car, v53: true, weather: 'clear', v93: true, timeMode: 'fixed', time: 14 })); }, id);
await p.goto('http://localhost:8123/index.html'); await p.waitForFunction(() => window.__game?.course?.group, null, { timeout: 60000 });
await p.evaluate(() => document.getElementById('startBtn').click()); await p.waitForTimeout(1500);
const st = () => p.evaluate(() => { const c = __game.car; return { id: c.spec.id, label: c.gearLabel, rpm: Math.round(c.rpm), kmh: Math.round(c.speed * 3.6), soc: c.soc, mode: c.hevMode, gears: c.spec.gears.length, vis: document.getElementById('sBtn').getClientRects().length > 0 }; });
const hyb = ['vezel_rv5', 'prelude_bf1'].includes(id); let q = await st(); console.log(JSON.stringify(q));
ok(q.id === id && q.label === 'N' || q.label === 'D', '停車'); if (hyb) ok(q.rpm === 0, 'ハイブリッドは止まっている時エンジンが止まる');
if (!phone) await p.keyboard.down('ArrowUp');
await p.evaluate(() => { const c = __game.car; c.gear = 2; c.vel.set(0, 0, -15).applyQuaternion(c.quat); for (const w of c.wheels) w.spin = 15 / c.radius(w); }); // 描画が遅い試験機では物理もゆっくり進むので、50km/h 台から始める
if (!phone) { await p.waitForTimeout(2500); q = await st(); console.log(JSON.stringify(q)); ok(q.label === 'D' && q.kmh > 5, '走り出して D'); await p.screenshot({ path: `${out}_D.png` });
  await p.evaluate(() => document.getElementById('sBtn').click()); await p.waitForTimeout(1500); q = await st(); console.log(JSON.stringify(q)); ok(id === 'prelude_bf1' ? /^[1-8]$/.test(q.label) : q.label === 'S', 'Sモードの表示'); await p.screenshot({ path: `${out}_S.png` });
  await p.keyboard.up('ArrowUp');
  // リプレイの記録と再生：段の字・電池・動き方が戻るか
  const r = await p.evaluate(async () => { const { Recorder, Player } = await import('./js/game/replay.js'), c = __game.car, R = new Recorder(); R.start(); const want = [c.gearLabel, c.soc, c.hevMode]; R.capture(0, c, 0); R.capture(1, c, 0); const rep = R.take({ h: c.spec.cgHeight }); const o = { range: c.range, gear: c.gear, soc: c.soc, m: c.hevMode }; c.range = null; c.gear = 1; if (c.spec.hybrid) { c.soc = 0; c.hevMode = 0; } new Player(rep).apply(c, [{ rough: 0.08 }]); const got = [c.gearLabel, c.soc, c.hevMode]; Object.assign(c, { range: o.range, gear: o.gear }); return [want, got]; });
  ok(r[0][0] === r[1][0] && (!hyb || Math.abs(r[0][1] - r[1][1]) < 1e-3 && r[0][2] === r[1][2]), 'リプレイ ' + JSON.stringify(r));
  await p.keyboard.press('Escape', { delay: 250 }); await p.waitForTimeout(500); await p.selectOption('#mShift', 'mt'); ok(await p.evaluate(() => document.getElementById('mShift').value === 'at' && __game.car.autoShift), '手動変速は選べない'); }
else { await p.waitForTimeout(800); await p.screenshot({ path: `${out}_p.png` }); }
await b.close(); console.log(ng ? `NG ${ng}件` : '全部OK'); process.exit(ng ? 1 : 0);
