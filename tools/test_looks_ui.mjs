// ドレスアップ（設定「外見」）の確認：CAR=forester_sh5 node tools/test_looks_ui.mjs <保存先> [phone]（要 http.server 8123）（PART=0〜2 を3つ同時に）
//   見るだけでは変わらない → 1枚で開放して付く → 読み直しても残る → 外すと元の形に戻る。車高だけ走りの値も変わる
import pw from './browser.mjs';
const out = process.argv[2] || '/tmp/looks', phone = process.argv[3] === 'phone', CAR = process.env.CAR || 'forester_sh5';
const b = await pw.chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
const p = await b.newPage(phone ? { ...pw.devices['iPhone 13 landscape'], defaultBrowserType: undefined } : { viewport: { width: 1280, height: 720 } });
let ng = 0; const ok = (c, t) => { if (!c) ng++; console.log(c ? 'OK ' : 'NG ', t); }; p.on('pageerror', (e) => { ng++; console.log('ERR', e.message); });
await p.addInitScript((c) => { localStorage['touge.settings'] ||= JSON.stringify({ car: c }); localStorage['touge.garage'] ||= JSON.stringify({ v: 1, m: 200000, used: 0, cars: ['ep3', c], courses: ['asakawa'], parts: {}, fit: {} }); }, CAR);
const go = async () => { await p.goto('http://localhost:8123/index.html'); await p.waitForFunction('window.__game', null, { timeout: 90000 }); await p.evaluate(() => __game.model.glbReady); };
const cnt = (a) => a.split('/')[0], look = () => p.evaluate(() => { let n = 0, c = 0; const skip = new Set(), q = (o) => { if (skip.has(o)) return; if (o.geometry && o.visible) { n += o.geometry.attributes.position.count; const k = o.geometry.attributes.color; if (k) for (let i = 0; i < k.array.length; i += 7) c = (c * 31 + k.array[i]) % 1e9; if (!k && !o.material.emissive?.getHex()) c = (c + (o.material.color?.getHex() || 0)) % 1e9; } o.children.forEach(q); }; for (const o of __game.model.root.children) if (o.isPoints || o.isSprite || o.material?.blending === 2) skip.add(o); q(__game.model.root); return n + '/' + c; });
const G = () => p.evaluate(() => JSON.parse(localStorage['touge.garage'])), H = () => p.evaluate(() => __game.car.spec.cgHeight);
await go(); await p.click('#tSet'); await p.click('[data-tab=looks]'); await p.waitForTimeout(300); await p.screenshot({ path: out + '_tab.png' });
const base = await look(), h0 = await H(), kinds = await p.evaluate(() => [...document.querySelectorAll('[data-sec=looks] .row')].filter((r) => r.offsetParent).map((r) => r.querySelector('button').id)); console.log(kinds.join(' ')); let used = 0;
const HALF = process.env.PART; const TRY = kinds.filter((k) => !['mPaint', 'mShape', 'mRim', 'mSide'].includes(k)).filter((k, i) => !HALF || i % 3 === +HALF); for (const id of TRY) {
  const k = id.slice(1).toLowerCase(), a = await look(), h = await H(); await p.click('#' + id); await p.waitForSelector('.pkCard'); const n = await p.locator('.pkCard').count(), C = p.locator('.pkCard').nth(Math.min(n - 1, 1)), name = await C.locator('.pkName').innerText();
  await C.click(); await p.waitForTimeout(500); await p.screenshot({ path: `${out}_${k}.jpg`, type: 'jpeg' }); ok(cnt(await look()) === cnt(a) && (await H()) === h, name.trim() + '：見るだけでは変わらない');
  await p.click('.pkOk'); await p.click('.pkOk'); used++; const g = await G(); ok(g.used === used && g.fit[CAR][k] && (k === 'lift' ? Math.abs((await H()) - h) > 0.039 : ['camber', 'spacer', 'neon'].includes(k) ? (await p.evaluate((k) => k === 'neon' ? __game.scene.getObjectByName('neon')?.visible !== false : !!__game.car.spec[k === 'camber' ? 'camX' : 'spacer'], k)) : (await look()) !== a && (await H()) === h) && (await p.innerText('#' + id)).includes(name.trim().split('\n')[0]), `${name.trim()}：1枚で付く`);
}
const on = await look(), h1 = await H(); await go(); ok(Math.abs((await H()) - h1) < 1e-9 && (await look()).split('/')[0] === on.split('/')[0], '読み直しても残る'); await p.evaluate(() => __game.newSky({ weather: 'clear', time: 12, flow: 0, auto: false, mist: null, season: 'summer' })); await p.waitForTimeout(700); await p.screenshot({ path: out + '_title.png' });
await p.click('#tSet'); await p.click('[data-tab=looks]'); for (const id of TRY) { await p.click('#' + id); await p.waitForSelector('.pkCard'); await p.locator('.pkCard').first().click(); await p.click('.pkOk'); await p.waitForTimeout(60); }
ok(cnt(await look()) === cnt(base) && Math.abs((await H()) - h0) < 1e-9 && (await G()).used === used, '全部外すと、初めの形と車高に戻る ' + [base, await look()]);
console.log(ng ? `NG ${ng}件` : '全部OK'); await b.close();
