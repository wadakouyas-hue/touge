// ボディカラーの確認：node tools/test_paint_ui.mjs <保存先> [phone]（要 http.server 8123）
import pw from './browser.mjs';
const out = process.argv[2] || '/tmp/paint', phone = process.argv[3] === 'phone', URL = 'http://localhost:8123/index.html';
const b = await pw.chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
const p = await b.newPage(phone ? { ...pw.devices['iPhone 13 landscape'], defaultBrowserType: undefined } : { viewport: { width: 1280, height: 720 } });
let ng = 0; const ok = (c, t) => { if (!c) ng++; console.log(c ? 'OK ' : 'NG ', t); };
p.on('pageerror', (e) => { ng++; console.log('ERR', e.message); });
await p.addInitScript(() => { if (!localStorage['touge.garage']) localStorage['touge.garage'] = JSON.stringify({ v: 1, m: 5000, used: 0, cars: ['ep3', 'nsx_na1'], courses: ['asakawa'], parts: { ep3: ['aero:gt'] }, fit: { ep3: { aero: 'gt' } } }); });
const G = () => p.evaluate(() => JSON.parse(localStorage['touge.garage']));
// 車体の材質（影を受ける面）の色と、羽など焼き込んだ色
const body = () => p.evaluate(() => { let c = null; __game.model.root.traverse((o) => { if (o.isMesh && o.receiveShadow && c === null) c = o.material.color.getHexString(); }); return c; });
const go = async (q = '') => { await p.goto(URL + q); await p.waitForFunction('window.__game', null, { timeout: 90000 }); await p.evaluate(() => __game.model.glbReady); };
const shop = async () => { if (!(await p.locator('#menu.open').count())) await p.click('#tSet'); await p.click('[data-tab=looks]'); await p.click('#mPaint'); await p.waitForSelector('.pkCard'); };
const pick = async (name) => { await p.locator('.pkCard', { hasText: name }).click(); await p.waitForTimeout(700); };
// 絵の真ん中あたりの平均の色
const avg = () => p.evaluate(() => { const c = document.querySelector('canvas.pkBig'), d = c.getContext('2d').getImageData(c.width * 0.3 | 0, c.height * 0.35 | 0, c.width * 0.4 | 0, c.height * 0.3 | 0).data, s = [0, 0, 0]; for (let i = 0; i < d.length; i++) if (i % 4 < 3) s[i % 4] += d[i]; return s.map((v) => Math.round(v / d.length * 4)); });
await go(); const stock = await body(); await shop();
ok(await p.locator('.pkCard').count() === 29, '純正＋28色'); await p.waitForTimeout(800);
await pick('りんごレッド'); const r = await avg(); await pick('湖の青'); const l = await avg();
ok(r[0] > r[2] * 1.5 && l[2] > l[0] * 1.2, `選ぶと絵の色が変わる 赤${r} 青${l}`); await p.screenshot({ path: out + '_pick.png' });
ok((await body()) === stock && (await G()).used === 0, '見るだけでは、車の色もチケットも変わらない');
await p.click('.pkClose'); ok((await body()) === stock, '閉じても元の色のまま');
await shop(); await pick('湖の青'); await p.click('.pkOk'); ok((await G()).used === 0, '1回目では使わない'); await p.click('.pkOk');
let g = await G(); ok(g.used === 1 && g.parts.ep3.includes('paint:lake') && g.fit.ep3.paint === 'lake', 'もう一度押すと1枚使って開放'); ok((await body()) === '1f74a8', '車がその場で塗り替わる ' + await body());
ok((await p.innerText('#mPaint')).includes('湖の青') && (await p.innerText('#mTicket')).trim() === '0', '設定の表示'); await p.screenshot({ path: out + '_menu.png' });
await shop(); await pick('さくらピンク'); ok((await p.innerText('.pkOk')).includes('不足'), 'チケットが無い時の案内'); await p.click('.pkOk'); ok((await G()).used === 1 && (await body()) === '1f74a8', '足りない時は変わらない'); await p.click('.pkClose');
await go(); ok((await body()) === '1f74a8', '読み直しても残る'); await p.waitForTimeout(1500); await p.screenshot({ path: out + '_title.png' });
await p.evaluate(() => document.querySelector('#tCar').click()); await p.waitForSelector('.pkCard'); ok(await p.locator('.pkDot').count() === 1, '車の一覧に色の印（塗った車だけ）'); await p.screenshot({ path: out + '_cars.png' }); await p.click('.pkClose');
await shop(); await pick('純正の色'); await p.click('.pkOk'); g = await G(); ok((await body()) === stock && g.used === 1, 'チケットなしで純正に戻る');
await shop(); await pick('湖の青'); await p.click('.pkOk'); g = await G(); ok((await body()) === '1f74a8' && g.used === 1, '開放した色は何度でも使える');
await go('?lesson=1'); ok(!(await p.locator('#mPaintRow').isVisible()) && (await body()) !== '1f74a8', 'レクチャーの車は黒のまま ' + await body());
await p.evaluate(() => { localStorage['touge.dev'] = '1'; }); await go(); await shop(); ok(await p.locator('.pkLock').count() === 0, 'デベロッパーモードでは全色使える'); await pick('ぶどう'); await p.click('.pkOk'); ok((await body()) === '54306e' && (await G()).used === 1, 'チケットは減らない');
await p.evaluate(() => { localStorage.removeItem('touge.dev'); }); await go(); ok((await body()) === stock, '終わると、開放していない色は純正に戻る ' + await body());
console.log(ng ? `NG ${ng}件` : '全部OK'); await b.close();
