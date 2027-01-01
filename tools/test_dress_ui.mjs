// ホイールの形・色、タイヤの飾り、マッドテレーンの確認：PART=1（開放と見た目）/2（読み直しとスポーツカー） node tools/test_dress_ui.mjs <保存先> [phone]（要 http.server 8123。2つ同時に走らせる）
import pw from './browser.mjs';
const out = process.argv[2] || '/tmp/dress', phone = process.argv[3] === 'phone', PART = process.env.PART || '1';
const b = await pw.chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
const p = await b.newPage(phone ? { ...pw.devices['iPhone 13 landscape'], defaultBrowserType: undefined } : { viewport: { width: 1280, height: 720 } });
let ng = 0; const ok = (c, t) => { if (!c) ng++; console.log(c ? 'OK ' : 'NG ', t); }; p.on('pageerror', (e) => { ng++; console.log('ERR', e.message); });
await p.addInitScript((two) => { localStorage['touge.settings'] ||= JSON.stringify({ car: 'jimny_jb64' }); localStorage['touge.garage'] ||= JSON.stringify({ v: 1, m: 20000, used: 0, cars: ['ep3', 'jimny_jb64'], courses: ['asakawa'], parts: { ep3: ['tire:mud'], ...(two && { jimny_jb64: ['tire:mud', 'shape:mesh', 'rim:bronze', 'side:white'] }) }, fit: { ep3: { tire: 'mud' }, ...(two && { jimny_jb64: { tire: 'mud', shape: 'mesh', rim: 'bronze', side: 'white' } }) } }); }, PART === '2');
const go = async () => { await p.goto('http://localhost:8123/index.html'); await p.waitForFunction('window.__game', null, { timeout: 90000 }); await p.evaluate(() => __game.model.glbReady); };
const G = () => p.evaluate(() => JSON.parse(localStorage['touge.garage']));
// 車輪の形の指紋：点の数と、色の一覧（Mac = 部品ごと、iPhone = 頂点の色）
const wheel = () => p.evaluate(() => { const m = __game.model; if (m.wheelSet.length) { const g = m.wheelSet[0].geometry; return [g.attributes.position.count, [...new Set(Array.from({ length: g.attributes.color.count }, (_, i) => [0, 1, 2].map((k) => g.attributes.color.array[i * 4 + k] >> 8).join()))].length, g.attributes.color.array.reduce((a, v) => (a * 31 + v) % 1e9, 7)].join(); } return m.wheels[0].spinG.children.map((o) => o.geometry.attributes.position.count + o.material.color.getHexString()).join(); });
if (PART === '1') {
await go(); await p.click('#tSet'); await p.click('[data-tab=looks]'); const w0 = await wheel(), seen = [w0]; let used = 0;
for (const [id, k, v, name] of [['mShape', 'shape', 'mesh', 'メッシュ'], ['mRim', 'rim', 'bronze', 'ブロンズ'], ['mSide', 'side', 'white', 'ホワイトレター']]) {
  await p.click('#' + id); await p.waitForSelector('.pkCard'); await p.locator('.pkCard', { hasText: name }).first().click(); await p.waitForTimeout(1200); await p.screenshot({ path: `${out}_${k}.png` });
  ok((await wheel()) === seen.at(-1), name + '：見るだけでは変わらない'); await p.click('.pkOk'); await p.click('.pkOk'); used++; const g = await G(), w = await wheel();
  ok(g.used === used && g.fit.jimny_jb64[k] === v && !seen.includes(w) && (await p.innerText('#' + id)).includes(name), `${name}：1枚で開放、車輪の見た目が変わる`); seen.push(w);
}
await p.click('[data-tab=parts]'); await p.selectOption('#mTire', 'mud'); ok((await p.evaluate(() => __game.car.spec.tireType)) === 'comfort', 'マッドテレーンは開放するまで付かない');
await p.locator('.row:has(#mTire) .buy').click(); const w = await wheel(); ok((await p.evaluate(() => __game.car.spec.tireType)) === 'mud' && !seen.includes(w), 'マッドテレーンを付けると、走りと溝の形が変わる');
await p.screenshot({ path: out + '_menu.png' });
} else {
await go(); const w = await wheel(); await p.evaluate(() => __game.model.setWheels({ shape: null, rim: null, side: null, mud: false })); ok((await wheel()) !== w && (await p.evaluate(() => __game.car.spec.tireType)) === 'mud', '読み直しても残る'); await p.waitForTimeout(800); await p.screenshot({ path: out + '_title.png' });
await p.evaluate(() => { const s = JSON.parse(localStorage['touge.settings']); s.car = 'ep3'; localStorage['touge.settings'] = JSON.stringify(s); }); await go();
ok((await p.evaluate(() => __game.car.spec.tireType)) === 'sportRadial' && await p.locator('#mTire option[value=mud]').count() === 0, 'スポーツカーには付けられない');
}
console.log(ng ? `NG ${ng}件` : '全部OK'); await b.close();
