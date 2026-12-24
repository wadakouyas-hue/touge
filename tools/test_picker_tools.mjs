// 車の選択画面の絞り込み・並べ替えの確認：node tools/test_picker_tools.mjs <保存先> [phone]（要 http.server 8123）
import pw from '/opt/node-tools/node_modules/playwright/index.js';
const out = process.argv[2] || '/tmp/pt', phone = process.argv[3] === 'phone';
const b = await pw.chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
const p = await b.newPage(phone ? { ...pw.devices['iPhone 13 landscape'], defaultBrowserType: undefined } : { viewport: { width: 1280, height: 720 } });
let ng = 0; const ok = (c, t) => { if (!c) ng++; console.log(c ? 'OK ' : 'NG ', t); };
p.on('pageerror', (e) => { ng++; console.log('ERR', e.message); });
await p.goto('http://localhost:8123/index.html'); await p.waitForFunction('window.__game', null, { timeout: 60000 }); await p.evaluate(() => { __game.renderer.render = () => {}; });
const open = () => p.click('#tCar'), n = () => p.locator('.pkCard').count(), set = (f, v) => p.selectOption(`[data-f=${f}]`, v), names = () => p.locator('.pkCard .pkName').allInnerTexts();
await open(); const all = await n(); ok(all >= 32, `全車 ${all}台`); await p.screenshot({ path: out + '_all.png' });
await set('maker', 'ホンダ'); let t = await names(); ok(t.length > 1 && t.every((x) => x.includes('ホンダ')), `ホンダだけ ${t.length}台`); ok((await p.innerText('.pkCount')) === t.length + '台', '台数の表示');
await set('drive', 'MR'); t = await names(); ok(t.length === 2 && t.every((x) => x.includes('MR')), 'ホンダの MR ' + t.length + '台'); await p.screenshot({ path: out + '_mr.png' });
await set('maker', 'スズキ'); ok(await p.inputValue('[data-f=drive]') === '' && (await n()) > 1, '1台も無い組み合わせは、後から選んだ方を残す');
await set('maker', ''); await set('own', '1'); ok(await n() === 1, '開放済みは1台（EP3）'); await set('own', '');
await set('sort', 'mass'); const kg = (await names()).map((x) => +x.match(/([\d,]+)kg/)[1].replace(',', '')); ok(kg.every((v, i) => !i || v >= kg[i - 1]), `軽い順 ${kg.slice(0, 4)}…${kg.at(-1)}`);
if (!phone) { await p.keyboard.press('ArrowRight'); ok(await p.locator('.pkCard.on').count() === 1, '矢印キーで選べる'); }
await p.click('.pkClose'); await open(); ok(await n() === all && (await p.innerText('.pkCard.on')).includes('EP3'), '開き直すと全車に戻り、使用中の車を選んでいる'); await p.click('.pkClose');
await p.click('#tCourse'); await p.waitForSelector('.pkCard'); ok(!(await p.locator('.pkTools').isVisible()), 'コースの画面には出ない');
console.log(ng ? `NG ${ng}件` : '全部OK'); await b.close();
