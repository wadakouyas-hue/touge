// クラッチペダルとシフターを、にせの G29 で画面から確かめる：node tools/test_clutch_ui.mjs [画像.png]
import pw from '/opt/node-tools/node_modules/playwright/index.js';
const b = await pw.chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
let bad = 0; const ok = (n, v, x = '') => { if (!v) bad++; console.log(v ? 'OK ' : 'NG ', n, x); };
const p = await b.newPage({ viewport: { width: 1280, height: 720 } }); p.on('pageerror', (e) => ok('エラー ' + e.message, false));
await p.addInitScript(() => {
  localStorage.setItem('touge.settings', JSON.stringify({ course: 'gunsai_b', v53: true, weather: 'clear', timeMode: 'fixed', autoReturn: false, autoShift: false, hShifter: true, autoClutch: false }));
  const mk = (id, axes, mapping) => ({ id, axes, index: 0, connected: true, timestamp: 1, mapping, buttons: Array.from({ length: 25 }, () => ({ pressed: false, value: 0 })) });
  window.__wheel = mk('G29 Driving Force Racing Wheel', [0, 1, 1, 0, 0, 1, 0, 0, 0, 3.28], ''); window.__ps4 = mk('DUALSHOCK 4', [0, 0, 0, 0], 'standard');
  window.__pads = [__wheel]; navigator.getGamepads = () => window.__pads;
  localStorage.setItem('touge.wheelMap.v1', JSON.stringify({ pad: __wheel.id + '|10', steer: { axis: 0, sign: 1 }, throttle: { axis: 2, rest: 1, full: -1 }, brake: { axis: 5, rest: 1, full: -1 }, clutch: { axis: 1, rest: 1, full: -1 }, shifter: { 1: 12, 2: 13, 3: 14, 4: 15, 5: 16, 6: 17, R: 18 }, buttons: { up: 4, down: 5, menu: 9 } }));
});
await p.goto('http://localhost:8123/index.html'); await p.waitForFunction('window.__game', null, { timeout: 60000 }); await p.waitForTimeout(2000);
await p.evaluate(() => { Document.prototype.hasFocus = () => true; document.getElementById('startBtn').click(); }); await p.waitForTimeout(500);
if (!process.argv[2]) await p.evaluate(() => { __game.renderer.render = () => {}; });
const set = (o) => p.evaluate((o) => { if ('c' in o) __wheel.axes[1] = 1 - 2 * o.c; if ('t' in o) __wheel.axes[2] = 1 - 2 * o.t; if ('g' in o) for (let i = 12; i < 19; i++) __wheel.buttons[i] = { pressed: i === 11 + o.g, value: +(i === 11 + o.g) }; }, o);
const g = () => p.evaluate(() => [__game.car.gearLabel, Math.round(__game.car.rpm), document.getElementById('msg').textContent]);
await set({ c: 0, g: 1 }); await p.waitForTimeout(500); let r = await g(); ok('踏まずに1速へ：ニュートラルのまま、案内が出る', r[0] === 'N' && r[2].includes('クラッチ'), r.join(' '));
if (process.argv[2]) { await p.waitForTimeout(300); await p.screenshot({ path: process.argv[2] }); await p.evaluate(() => { __game.renderer.render = () => {}; }); }
await set({ c: 1 }); await p.waitForTimeout(400); r = await g(); ok('踏むと入る', r[0] === '1', r.join(' '));
await set({ t: 1 }); await p.evaluate(() => { __wheel.axes[5] = -1; }); /* 坂で動かないようブレーキ */ await p.waitForTimeout(1500); r = await g(); ok('踏んだまま吹かせる', r[1] > 5000 && await p.evaluate(() => __game.car.speed < 0.3), r.join(' '));
await set({ g: 0 }); await p.waitForTimeout(150); await set({ g: 2 }); await p.waitForTimeout(150); r = await g(); ok('踏んだまま2速へ、回転は落ちない', r[0] === '2' && r[1] > 5000, r.join(' '));
await set({ t: 0, c: 0 }); await p.waitForTimeout(300);
await p.evaluate(() => { __pads = [__ps4]; }); await p.waitForTimeout(400); ok('コントローラーではクラッチ自動', await p.evaluate(() => __game.car.autoClutch));
ok('設定の表示は「ペダルを使う」のまま', await p.evaluate(() => { document.getElementById('menuBtn').click(); return document.getElementById('mClutch').value === 'pedal'; }));
console.log(bad ? 'NG あり' : '全部OK'); await b.close();
