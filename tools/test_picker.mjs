// 選択画面の確認：実際にボタンを押して、全車・全コースが出るか、選んだものに切り替わるか
import pw from '/opt/node-tools/node_modules/playwright/index.js';
const out = process.argv[2] || '/tmp/pk', phone = process.argv[3] === 'phone';
const b = await pw.chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
const p = await b.newPage(phone ? { ...pw.devices['iPhone 13 landscape'], defaultBrowserType: undefined } : { viewport: { width: 1280, height: 720 } });
p.on('pageerror', (e) => console.log('ERR', e.message)); p.on('response', (r) => { if (r.status() >= 400) console.log(r.status(), r.url()); });
const saved = () => p.evaluate(() => { const s = JSON.parse(localStorage.getItem('touge.settings') || '{}'); return [s.car, s.course, window.__game.car.spec.id, window.__game.course.data.id, s.reverse ? '逆走' : '順走', window.__game.course.reverse]; });
const ready = () => p.waitForFunction('window.__game', null, { timeout: 60000 });
await p.goto('http://localhost:8123/index.html'); await ready();
await p.evaluate(() => localStorage.setItem('touge.best.gunsai_b-rev.nsx_na1', JSON.stringify({ time: 95.3, splits: [], ghost: [] })));
await p.click('#tCourse'); await p.waitForSelector('.pkCard'); console.log('コース', await p.locator('.pkCard').count());
await p.click('.pkCard:has-text("Bコース")'); await p.screenshot({ path: out + '_course.png' });
await p.click('.pkDir [data-rev="1"]'); await p.screenshot({ path: out + '_course_rev.png' }); await p.click('.pkDir [data-rev="0"]');
await Promise.all([p.waitForNavigation(), p.click('.pkOk')]); await ready();
await p.screenshot({ path: out + '_title.png' });
await p.click('#tCar'); console.log('車', await p.locator('.pkCard').count());
await p.click('.pkCard:has-text("NSX")'); await p.waitForTimeout(300); await p.screenshot({ path: out + '_car.png' });
await Promise.all([p.waitForNavigation(), p.click('.pkOk')]); await ready(); console.log(await saved());
const fast = () => p.evaluate(() => { __game.renderer.render = () => {}; });
if (!phone) { await fast(); // メニューから矢印キーと Enter でも選べるか
  await p.click('#startBtn'); await p.click('#menuBtn'); await p.click('#mCar'); await p.keyboard.press('ArrowRight');
  await Promise.all([p.waitForNavigation(), p.keyboard.press('Enter')]); await ready(); console.log('キー', await saved()); await fast();
}
// 向きだけを変えても切り替わるか
if (phone) { await p.click('#tCourse'); } else { await p.click('#startBtn'); await p.click('#menuBtn'); await p.click('[data-tab="road"]'); await p.click('#mCourse'); }
await p.click('.pkDir [data-rev="1"]'); await Promise.all([p.waitForNavigation(), p.click('.pkOk')]); await ready(); console.log('逆走に', await saved());
await p.screenshot({ path: out + '_title_rev.png' });
await b.close();
