// 1台をゲームの中で確かめる絵：開始画面・後ろからの視点・ボンネット視点・選択画面のその車（PC と iPhone）
//   node tools/car/game.mjs <車id> <保存先フォルダ>（要 http.server 8123）。画面の誤りがあれば NG で終わる
import fs from 'node:fs';
import pw from '../browser.mjs';
import { openAll } from '../garage_open.mjs';
const [id, out] = process.argv.slice(2), err = []; fs.mkdirSync(out, { recursive: true });
const b = await pw.chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--autoplay-policy=no-user-gesture-required'] });
const ready = (p) => p.waitForFunction('window.__game', null, { timeout: 60000 });
for (const phone of [false, true]) {
  const c = await b.newContext(phone ? { ...pw.devices['iPhone 13 landscape'] } : { viewport: { width: 1280, height: 720 } }), p = await c.newPage(), n = phone ? 'iphone' : 'pc';
  p.on('pageerror', (e) => err.push(e.message)); p.on('response', (r) => { if (r.status() >= 400) err.push(r.status() + ' ' + r.url()); });
  await openAll(p); await p.goto('http://localhost:8123/index.html'); await ready(p);
  await p.evaluate((car) => { const s = JSON.parse(localStorage.getItem('touge.settings') || '{}'); Object.assign(s, { car, v8: true, view: 'chase', sky: 'manual' }); localStorage.setItem('touge.settings', JSON.stringify(s)); }, id);
  await p.reload(); await ready(p); await p.waitForTimeout(2500);
  if (await p.evaluate(() => __game.car.spec.id) !== id) err.push('選んだ車になっていない');
  await p.screenshot({ path: `${out}/${n}_開始画面.png` });
  await p.click('#tCar'); await p.waitForSelector('.pkCard'); const now = p.locator('.pkCard:has(.pkNow)').first(); if (await now.count()) await now.scrollIntoViewIfNeeded(); await p.waitForTimeout(500); await p.screenshot({ path: `${out}/${n}_選択画面.png` });
  if (!phone) {
    await p.reload(); await ready(p); await p.waitForTimeout(1500); await p.click('#startBtn'); await p.waitForTimeout(1500); await p.keyboard.down('ArrowUp'); await p.waitForTimeout(5000); await p.screenshot({ path: `${out}/後ろから.png` });
    await p.evaluate(() => __game.setView('bonnet')); await p.waitForTimeout(700); await p.screenshot({ path: `${out}/ボンネット.png` }); await p.keyboard.up('ArrowUp');
  }
  await c.close();
}
await b.close(); console.log(err.length ? 'NG ' + [...new Set(err)].join('\n') : 'OK 画面の誤りなし'); process.exit(err.length ? 1 : 0);
