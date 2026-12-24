// ハンコンの手ごたえのつなぎ方の確認（にせの WebHID とハンコンで試す）：node tools/test_ffb_ui.mjs [画面の保存先]
import pw from '/opt/node-tools/node_modules/playwright/index.js';
const b = await pw.chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
let bad = 0; const ok = (n, v, x = '') => { if (!v) bad++; console.log(v ? 'OK ' : 'NG ', n, x); };
const p = await b.newPage({ viewport: { width: 1280, height: 720 } }); p.on('pageerror', (e) => ok('エラー ' + e.message, false));
await p.addInitScript(() => {
  localStorage.setItem('touge.settings', JSON.stringify({ course: 'gunsai_b', v53: true, weather: 'clear', timeMode: 'fixed', autoReturn: false }));
  localStorage.setItem('touge.wheelMap.v1', JSON.stringify({ steer: { axis: 0, sign: 1 }, throttle: { axis: 2, rest: 1, full: -1 }, brake: { axis: 5, rest: 1, full: -1 }, buttons: { menu: 9 } }));
  const g = { id: 'G29 Driving Force Racing Wheel', axes: [0, 0, 1, 0, 0, 1, 0, 0, 0, 3.28], index: 0, connected: true, timestamp: 1, mapping: '', buttons: Array.from({ length: 25 }, () => ({ pressed: false, value: 0 })) };
  window.__pads = [g]; navigator.getGamepads = () => window.__pads;
  // Playwright の evaluate は「人の操作」とみなされるので、本物のクリックだけを数える
  let act = -1e9; addEventListener('pointerdown', (e) => { if (e.isTrusted) act = performance.now(); }, true);
  Object.defineProperty(navigator, 'userActivation', { value: { get isActive() { return performance.now() - act < 4000; } } });
  const H = window.__hid = { sent: [], granted: false, fail: false, asked: 0, L: {} };
  const d = H.dev = { vendorId: 0x046d, productId: 0xc24f, productName: 'G29', opened: false, collections: [{ usagePage: 1, usage: 4, outputReports: [{ reportId: 0, items: [{ reportSize: 8, reportCount: 7 }] }] }],
    async open() { this.opened = true; }, async close() { this.opened = false; }, async sendReport(i, a) { if (H.fail) throw new Error('失敗'); H.sent.push([...a]); } };
  // 実物の G29 と同じく、同じ名前の設定用の窓口（HID++）が先に並ぶ。ここへ送っても成功するが力は出ない（yas の Mac で実際に起きた）
  H.wrong = 0; const pp = { ...d, collections: [{ usagePage: 0xff00, usage: 1, outputReports: [{ reportId: 16, items: [{ reportSize: 8, reportCount: 6 }] }, { reportId: 17, items: [{ reportSize: 8, reportCount: 19 }] }] }], async sendReport() { H.wrong++; } };
  Object.defineProperty(navigator, 'hid', { value: { addEventListener: (t, f) => { (H.L[t] ||= []).push(f); }, getDevices: async () => (H.granted ? [pp, d] : []),
    requestDevice: async () => { if (!navigator.userActivation.isActive) throw new Error('Must be handling a user gesture'); H.asked++; H.granted = true; return [pp, d]; } } });
});
await p.goto('http://localhost:8123/index.html'); await p.waitForFunction('window.__game', null, { timeout: 60000 });
await p.waitForTimeout(3000);
ok('許可が無い時は案内が出る', await p.isVisible('#ffbAsk')); if (process.argv[2]) await p.screenshot({ path: process.argv[2] });
await p.evaluate(() => document.getElementById('startBtn').click()); await p.waitForTimeout(500); // ハンコンの × ボタンと同じ（人の操作とみなされない）
ok('ハンコンのボタンで始めても案内が残る', await p.isVisible('#ffbAsk') && await p.evaluate(() => __game.mode.started && !__hid.asked));
if (process.argv[2]) await p.screenshot({ path: process.argv[2].replace('.png', '_run.png') });
await p.evaluate(() => { __game.renderer.render = () => {}; });
await p.click('#ffbAsk'); await p.waitForTimeout(400);
ok('押すとつながり、案内が消える', !(await p.isVisible('#ffbAsk')) && await p.evaluate(() => !!__game.ffb.dev));
const force = () => p.evaluate(async () => { __hid.sent.length = 0; __pads[0].axes[0] = 0; await new Promise((r) => setTimeout(r, 150)); for (let k = 1; k <= 20; k++) { __pads[0].axes[0] = k * 0.02; await new Promise((r) => setTimeout(r, 25)); } const v = __hid.sent.filter((a) => a[0] === 0x11).map((a) => a[2]); return Math.max(0, ...v.map((x) => Math.abs(x - 128))); });
await p.evaluate(() => { Document.prototype.hasFocus = () => true; }); const st = await p.evaluate(() => __game.ffb.describe()); ok('力の窓口を選び、設定用の窓口へは送らない', await p.evaluate(() => __game.ffb.dev === __hid.dev && __game.ffb.reportId === 0 && __hid.wrong === 0), st);
let f = await force(); ok('回すと力が出る', f > 15, f);
await p.evaluate(() => { __hid.dev.opened = false; __hid.L.disconnect.forEach((q) => q({ device: __hid.dev })); __hid.L.connect.forEach((q) => q({ device: __hid.dev })); }); await p.waitForTimeout(600);
f = await force(); ok('抜き差しの後、自動でつながる', f > 15, f);
await p.evaluate(() => { __hid.fail = true; }); await force(); const cut = await p.evaluate(() => !__game.ffb.dev); await p.evaluate(() => { __hid.fail = false; }); await p.waitForTimeout(3000);
f = await force(); ok('送信の失敗が続いた後、自動でつながる', cut && f > 15, f);
ok('路面の振動のつまみが効き、保存される', await p.evaluate(() => { const e = document.getElementById('mFfbRoad'); e.value = 0.2; e.dispatchEvent(new Event('input')); return __game.ffb.road === 0.2 && JSON.parse(localStorage.getItem('touge.ffb')).road === 0.2; }));
if (process.argv[2]) { await p.evaluate(() => { document.getElementById('menuBtn').click(); document.querySelector('[data-tab=ctl]').click(); }); await p.waitForTimeout(500); await p.screenshot({ path: process.argv[2].replace('.png', '_menu.png') }); }
await p.evaluate(() => { const g = __game; g.ffb.enabled = false; g.ffb.dev = null; __hid.granted = false; }); await p.waitForTimeout(2800); ok('「なし」の時は案内を出さない', !(await p.isVisible('#ffbAsk')));
console.log(bad ? 'NG あり' : '全部OK'); await b.close();
