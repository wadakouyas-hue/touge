// 選択画面の確認：実際にボタンを押して、全車・全コースが出るか、選んだものに切り替わるか
import pw from './browser.mjs';
import { openAll } from './garage_open.mjs';
const out = process.argv[2] || '/tmp/pk', phone = process.argv[3] === 'phone';
const b = await pw.chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
const p = await b.newPage(phone ? { ...pw.devices['iPhone 13 landscape'], defaultBrowserType: undefined } : { viewport: { width: 1280, height: 720 } });
p.on('pageerror', (e) => console.log('ERR', e.message)); p.on('response', (r) => { if (r.status() >= 400) console.log(r.status(), r.url()); });
const saved = () => p.evaluate(() => { const s = JSON.parse(localStorage.getItem('touge.settings') || '{}'); return [s.car, s.course, window.__game.car.spec.id, window.__game.course.data.id, s.reverse ? '逆走' : '順走', window.__game.course.reverse]; });
const ready = () => p.waitForFunction('window.__game', null, { timeout: 60000 });
const part = process.argv[4] || 'all'; // pick = 選ぶ所だけ、lock = 開放の流れだけ（2つ同時に走らせると早い）
if (part !== 'lock') {
await openAll(p); await p.goto('http://localhost:8123/index.html'); await ready();
await p.evaluate(() => localStorage.setItem('touge.best.gunsai_b-rev.nsx_na1', JSON.stringify({ time: 95.3, splits: [], ghost: [] })));
await p.click('#tCourse'); await p.waitForSelector('.pkCard'); console.log('コース', await p.locator('.pkCard').count());
await p.click('.pkCard:has-text("Bコース")'); await p.screenshot({ path: out + '_course.png' });
if (await p.locator('.pkDir').count()) { console.log('NG 練習コースに逆走が出ている'); process.exitCode = 1; } // 群サイと練習コースは順走だけ（v0.157）
await p.click('.pkCard:has-text("戸隠")'); await p.click('.pkDir [data-rev="1"]'); await p.screenshot({ path: out + '_course_rev.png' }); await p.click('.pkCard:has-text("Bコース")'); // 逆走を選んだまま練習コースへ移っても、順走になる
await Promise.all([p.waitForNavigation(), p.click('.pkOk')]); await ready();
await p.screenshot({ path: out + '_title.png' });
await p.click('#tCar'); console.log('車', await p.locator('.pkCard').count());
await p.click('.pkCard:has-text("NSZ")'); await p.waitForTimeout(300); await p.screenshot({ path: out + '_car.png' });
await Promise.all([p.waitForNavigation(), p.click('.pkOk')]); await ready(); console.log(await saved());
const fast = () => p.evaluate(() => { __game.renderer.render = () => {}; });
if (!phone) { await fast(); // メニューから矢印キーと Enter でも選べるか
  await p.click('#startBtn'); await p.click('#menuBtn'); await p.click('#mCar'); await p.keyboard.press('ArrowRight');
  await Promise.all([p.waitForNavigation(), p.keyboard.press('Enter')]); await ready(); console.log('キー', await saved()); await fast();
}
// 向きだけを変えても切り替わるか
await p.click('#tCourse'); await p.click('.pkCard:has-text("戸隠")');
await p.click('.pkDir [data-rev="1"]'); await Promise.all([p.waitForNavigation(), p.click('.pkOk')]); await ready(); console.log('逆走に', await saved());
await p.screenshot({ path: out + '_title_rev.png' });
}
if (part !== 'pick') {
// 開放していない車：0枚なら押しても何も起きない、1枚あれば2回押して開放して乗り換える
const p2 = await (await b.newContext(phone ? { ...pw.devices['iPhone 13 landscape'], defaultBrowserType: undefined } : { viewport: { width: 1280, height: 720 } })).newPage(); let bad = 0; const ok = (c, t) => { if (!c) bad++; console.log(c ? 'OK ' : 'NG ', t); };
p2.on('pageerror', (e) => { bad++; console.log('ERR', e.message); }); const rdy = () => p2.waitForFunction('window.__game', null, { timeout: 60000 }), cars = () => p2.evaluate(() => [__game.car.spec.id, __game.garage.tickets, __game.garage.d.cars.length]);
await p2.goto('http://localhost:8123/index.html'); await rdy(); await p2.waitForTimeout(400); await p2.screenshot({ path: out + '_first.png' });
await p2.click('#tCar'); await p2.click('.pkCard:has-text("NSZ")'); console.log(await p2.innerText('.pkOk')); await p2.click('.pkOk'); await p2.click('.pkOk'); ok(await p2.locator('#picker.open').count() === 1 && (await cars())[0] === 'ep3', '0枚では開放できない'); await p2.screenshot({ path: out + '_lock.png' }); await p2.evaluate(() => { __game.renderer.render = () => {}; });
await p2.evaluate(() => { __game.garage.drive(5000); __game.garage.save(); }); await p2.click('.pkCard:has-text("RG68")'); await p2.click('.pkCard:has-text("NSZ")'); console.log(await p2.innerText('.pkOk')); await p2.click('.pkOk'); ok((await cars())[1] === 1, '1回目では減らない ' + await p2.innerText('.pkOk'));
await Promise.all([p2.waitForNavigation(), p2.click('.pkOk')]); await rdy(); const r = await cars(); ok(r[0] === 'nsx_na1' && r[1] === 0 && r[2] === 2, '2回目で開放 ' + r);
await p2.click('#tCourse'); await p2.waitForSelector('#picker.open .pkCard'); ok(await p2.locator('.pkLock').count() === await p2.locator('.pkCard').count() - 1, 'コースの鍵');
console.log(bad ? 'NG あり' : '開放の流れ OK');
}
await b.close();
