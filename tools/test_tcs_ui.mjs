// 設定「トラクションコントロール」の確認：付いている車だけ切り替えられ、車に効き、読み直しても残る（v0.84）
//   node tools/test_tcs_ui.mjs <保存先> [phone]（要 http.server 8123）
import pw from './browser.mjs';
import { openAll } from './garage_open.mjs';
const out = process.argv[2] || '/tmp/tcs', phone = process.argv[3] === 'phone'; let bad = 0; const ok = (c, t) => { if (!c) bad++; console.log(c ? 'OK ' : 'NG ', t); };
const b = await pw.chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
for (const [car, has] of [['alfa_8c', true], ['ep3', false]]) {
  const ctx = await b.newContext(phone ? { viewport: { width: 844, height: 390 }, hasTouch: true, isMobile: true } : { viewport: { width: 1280, height: 720 } }), p = await ctx.newPage();
  p.on('pageerror', (e) => { bad++; console.log('ERR', e.message); }); await openAll(p);
  await p.addInitScript((car) => { if (!localStorage['touge.settings']) localStorage['touge.settings'] = JSON.stringify({ course: 'mw_circle_s', car, v8: true, view: 'chase', touchVer: 2 }); }, car);
  const open = async () => { await p.goto('http://localhost:8123/index.html' + (phone ? '?touch=1' : '')); await p.waitForFunction('window.__game', null, { timeout: 60000 }); await p.waitForTimeout(500); await p.click('#startBtn'); await p.waitForTimeout(800); await p.evaluate(() => document.querySelector('#menuBtn').click()); await p.click('[data-tab=car]'); };
  await open();
  if (has) {
    ok(await p.inputValue('#mTcs') === 'on' && await p.isEnabled('#mTcs') && await p.evaluate(() => __game.car.tcsOn), car + ' 初めはオン');
    await p.selectOption('#mTcs', 'off'); ok(await p.evaluate(() => __game.car.tcsOn === false), car + ' オフが車に効く');
    await open(); ok(await p.inputValue('#mTcs') === 'off' && await p.evaluate(() => __game.car.tcsOn === false), car + ' 読み直しても残る');
  } else ok(await p.inputValue('#mTcs') === 'none' && await p.isDisabled('#mTcs'), car + ' 付いていない車は選べない');
  await p.screenshot({ path: `${out}_${car}${phone ? '_phone' : ''}.png` }); await ctx.close();
}
await b.close(); console.log(bad ? 'NG あり' : '全部OK'); process.exit(bad ? 1 : 0);
