// デベロッパーモードの確認：違うパスワードでは入れない → 入ると全部使える → 読み直しても続く → 終わると元の開放とチケットに戻る
//   PW=パスワード node tools/test_dev.mjs /tmp/x [phone]（要 http.server 8123。パスワードは repo に書かない）
import pw from '/opt/node-tools/node_modules/playwright/index.js';
const out = process.argv[2] || '/tmp/dev', phone = process.argv[3] === 'phone', PW = process.env.PW; let bad = 0;
const ok = (c, t) => { if (!c) bad++; console.log(c ? 'OK ' : 'NG ', t); };
const b = await pw.chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
const ctx = await b.newContext(phone ? { viewport: { width: 844, height: 390 }, hasTouch: true, isMobile: true } : { viewport: { width: 1280, height: 720 } });
const p = await ctx.newPage(); p.on('pageerror', (e) => { bad++; console.log('ERR', e.message); });
const ready = async () => { await p.waitForFunction('window.__game', null, { timeout: 60000 }); await p.waitForTimeout(400); };
const menu = async () => { await p.click('#startBtn'); await p.waitForTimeout(500); await p.evaluate(() => document.querySelector('#menuBtn').click()); await p.click('[data-tab=car]'); };
const state = () => p.evaluate(() => ({ car: __game.car.spec.id, garage: localStorage['touge.garage'], dev: localStorage['touge.dev'], tire: __game.car.spec.tireType, ticket: document.querySelector('#mTicket').textContent, view: JSON.parse(localStorage['touge.settings']).view }));
const locks = async (id) => { await p.evaluate((i) => document.querySelector(i).click(), id); await p.waitForTimeout(300); const n = await p.locator('.pkLock').count(); return n; };
await p.goto('http://localhost:8123/index.html' + (phone ? '?touch=1' : '')); await ready();
ok(await locks('#mCar') > 10, '初めは車に鍵'); await p.keyboard.press('Escape'); await p.waitForTimeout(200);
await menu(); const a = await state();
await p.fill('#mDevPw', '0000'); await p.click('#mDevBtn'); await p.waitForTimeout(200);
ok((await state()).dev === undefined && await p.innerText('#mDevMsg') === 'パスワードが違います', '違うパスワードでは入れない'); await p.screenshot({ path: `${out}_ng.png` });
await p.click('#mDevPw'); await p.keyboard.type(PW); await p.screenshot({ path: `${out}_pw.png` }); await p.keyboard.press('Enter'); await p.waitForTimeout(300);
const c = await state(); ok(c.dev === '1' && c.garage === a.garage && c.view === a.view, '入れる・チケットの記録は変わらない・打った数字で操作が起きない'); console.log(c.ticket);
await p.click('[data-tab=parts]'); await p.selectOption('#mTire', 'flagship'); ok((await state()).tire === 'flagship' && !await p.locator('.buy:visible').count(), 'パーツをそのまま付けられる'); await p.click('[data-tab=car]'); await p.locator('#mDevBtn').scrollIntoViewIfNeeded(); await p.screenshot({ path: `${out}_on.png` });
await p.reload(); await ready(); ok((await state()).tire === 'flagship', '読み直しても続く'); ok(await locks('#mCar') === 0, '車の鍵なし');
await p.keyboard.press('ArrowRight'); await p.keyboard.press('Enter'); await p.waitForTimeout(1500); await ready(); const d = await state(); ok(d.car !== 'ep3', '別の車に乗れる ' + d.car);
await menu(); await p.click('#mDevBtn'); await p.waitForTimeout(1500); await ready(); const e = await state(), g0 = JSON.parse(a.garage), g1 = JSON.parse(e.garage);
ok(e.dev === undefined && e.car === 'ep3' && e.tire !== 'flagship' && g1.used === 0 && JSON.stringify([g0.cars, g0.courses, g0.parts]) === JSON.stringify([g1.cars, g1.courses, g1.parts]), '終わると元の車・開放に戻る');
ok(await locks('#mCourse') > 5, 'コースにも鍵が戻る');
console.log(bad ? `NG ${bad}` : '全部 OK'); await b.close(); process.exit(bad ? 1 : 0);
