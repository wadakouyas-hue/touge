// セーブデータの保護の確認：ゴーストの引っ越し・上限5MB・控え・自動で戻す・ファイルの保存と読み込み・自動保存
//   node tools/test_save.mjs /tmp/x [phone]（要 http.server 8123）
import pw from '/opt/node-tools/node_modules/playwright/index.js';
import { readFileSync, writeFileSync } from 'node:fs';
const out = process.argv[2] || '/tmp/save', phone = process.argv[3] === 'phone'; let bad = 0;
const ok = (c, t) => { if (!c) bad++; console.log(c ? 'OK ' : 'NG ', t); };
const b = await pw.chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
const ctx = await b.newContext({ acceptDownloads: true, ...(phone ? { viewport: { width: 844, height: 390 }, hasTouch: true, isMobile: true } : { viewport: { width: 1280, height: 720 } }) });
const p = await ctx.newPage(); p.on('console', (m) => { if (m.type() === 'warning' && /保存|Error/.test(m.text())) console.log('WARN', m.text().slice(0, 200)); }); p.on('pageerror', (e) => { bad++; console.log('ERR', e.message); });
await p.addInitScript(() => { window.showDirectoryPicker = () => navigator.storage.getDirectory(); });
const ready = async () => { await p.waitForFunction('window.__game', null, { timeout: 60000 }); await p.waitForTimeout(500); await p.evaluate(() => { const r = __game.renderer; if (r) r.render = () => {}; }); };
const url = 'http://localhost:8123/index.html' + (phone ? '?touch=1' : '');
// 前の版のデータ：ゴースト入りのベスト 18本（約4.4MB）
await p.goto('http://localhost:8123/manifest.json');
const size = await p.evaluate(() => {
  const g = []; for (let i = 0; i < 5000; i++) g.push(+(1234.56 + i * 0.31).toFixed(2), +(800 + i * 0.01).toFixed(2), +(-2345.67 - i * 0.27).toFixed(2), 0.0123, -0.7071, 0.0045, 0.7071);
  const cars = ['ep3', 'ek9', 'sg9', 'zn8', 'er34', 'nsx_na1'], cs = ['asakawa_loop', 'gunsai_b', 'zz']; let n = 0;
  localStorage['touge.garage'] = JSON.stringify({ v: 1, m: 123456, used: 3, cars: ['ep3', 'zn8'], courses: ['asakawa', 'togakushi'], parts: { ep3: ['tire:sport'] }, fit: { ep3: { tire: 'sport' } } });
  for (const c of cs) for (const k of cars) { try { localStorage[`touge.best.${c}.${k}`] = JSON.stringify({ time: 500 + n, splits: [1, 2, 3], ghost: g, h: 0.5, date: `2026-12-0${1 + (n % 9)}T00:00:00.000Z` }); n++; } catch (e) { return n; } }
  return n;
}); console.log('前の版の形で入ったベスト', size, '本（18本中）');
await p.goto(url); await ready();
const st = () => p.evaluate(() => ({ len: Object.entries(localStorage).reduce((a, [k, v]) => a + k.length + v.length, 0), garage: localStorage['touge.garage'], best: Object.keys(localStorage).filter((k) => k.startsWith('touge.best.')).length, inl: Object.entries(localStorage).filter(([k, v]) => k.startsWith('touge.best.') && v.includes('ghost')).length }));
const a = await st(); ok(a.best === size && a.inl === 0 && a.len < 60000, `ゴーストを移した：${(a.len / 1000).toFixed(0)}KB、ベスト ${a.best}本`);
const M = "const S = await import('/js/game/save.js');";
const g1 = await p.evaluate(`(async()=>{${M} const t={key:'touge.best.gunsai_b.ep3',best:JSON.parse(localStorage['touge.best.gunsai_b.ep3'])}; await S.attachGhost(t); return [t.best.ghost?.length, t.best.ghost?.[7*100], t.best.ghost?.[7*100+3], t.best.time]})()`);
ok(g1[0] === 35000 && Math.abs(g1[1] - 1265.56) < 0.01 && Math.abs(g1[2] - 0.0123) < 1e-5, 'ゴーストの中身が同じ ' + g1);
// ベストを新しくする（計測の部品をそのまま使う）
const nb = await p.evaluate(`(async()=>{${M} const ok=await S.saveBest('touge.best.gunsai_b.ep3',{time:400,splits:[1],ghost:[1,2,3,4,5,6,7],h:.5,date:'x1'}); const t={key:'touge.best.gunsai_b.ep3',best:JSON.parse(localStorage['touge.best.gunsai_b.ep3'])}; const inl=!!t.best.ghost; await S.attachGhost(t); return [ok,inl,t.best.time,t.best.ghost.length]})()`);
ok(nb[0] && !nb[1] && nb[2] === 400 && nb[3] === 7, '新しいベストとゴーストが保存される');
const menu = async () => { await p.evaluate(() => { document.querySelector('#startBtn').click(); }); await p.waitForTimeout(600); await p.evaluate(() => document.querySelector('#menuBtn').click()); await p.click('[data-tab=save]'); await p.waitForTimeout(700); };
await menu(); await p.screenshot({ path: `${out}_menu.png` }); console.log(await p.innerText('#mSafe'), '|', await p.innerText('#mAutoMsg'), '|', await p.locator('#mSnap option').allInnerTexts());
ok((await p.locator('#mSnap option').count()) === 1, '控えが1つある');
const [dl] = await Promise.all([p.waitForEvent('download'), p.click('#mFileSave')]); const f = out + '_save.json'; await dl.saveAs(f); const J = JSON.parse(readFileSync(f, 'utf8'));
ok(J.app && Object.keys(J.ghosts).length === size && !J.ls['touge.dev'], `ファイル ${dl.suggestedFilename()} ${(readFileSync(f).length / 1e6).toFixed(1)}MB ゴースト${Object.keys(J.ghosts).length}本`);
// 自動保存（ブラウザの中の仮のフォルダーで試す）
await p.click('#mAuto'); await p.waitForFunction(() => /^(使用中|保存)/.test(document.querySelector('#mAutoMsg').textContent), null, { timeout: 15000 }).catch(() => {}); ok((await p.innerText('#mAutoMsg')).startsWith('使用中'), '自動保存 ' + await p.innerText('#mAutoMsg')); await p.screenshot({ path: `${out}_auto.png` });
const rd = () => p.evaluate(`(async()=>{${M} const d=await navigator.storage.getDirectory(); const o=[]; for await (const k of d.keys()) o.push(k); const x=await (await (await d.getFileHandle(S.FILE)).getFile()).text(); return [S.summary(S.readFile(x).ls), o]})()`);
console.log(JSON.stringify(await rd())); ok(Math.abs((await rd())[0].km - 123.456) < 1, '自動保存のファイルの中身');
await p.reload(); await ready(); await menu(); await p.waitForFunction(() => /^(使用中|保存)/.test(document.querySelector('#mAutoMsg').textContent), null, { timeout: 15000 }).catch(() => {}); ok((await p.innerText('#mAutoMsg')).startsWith('使用中'), '読み直しても自動保存が続く');
// 控えから戻す：ベストを消してから
await p.evaluate(() => { for (const k of Object.keys(localStorage)) if (k.startsWith('touge.best.')) localStorage.removeItem(k); });
await p.click('#mSnapGo'); await p.waitForTimeout(300); ok(await p.innerText('#mSnapGo') === 'もう一度押すと戻す', '2回押し'); await p.click('#mSnapGo'); await p.waitForTimeout(2500); await ready(); ok((await st()).best === size, '控えからベストが戻る');
// localStorage だけ消えた
await p.evaluate(() => { const o = Storage.prototype.setItem; localStorage.clear(); Storage.prototype.setItem = () => {}; }); await p.goto('http://localhost:8123/manifest.json'); await p.evaluate(() => localStorage.clear());
await p.goto(url); await ready(); const c = await st(); ok(c.best === size && JSON.parse(c.garage).m >= 123456, '保存が消えても自動で戻る'); await menu(); console.log(await p.innerText('#mSaveMsg'));
// 全部消えた端末で、ファイルから戻す
await p.goto('http://localhost:8123/manifest.json'); await p.evaluate(async () => { localStorage.clear(); for (const d of await indexedDB.databases()) await new Promise((r) => { const q = indexedDB.deleteDatabase(d.name); q.onsuccess = q.onerror = q.onblocked = r; }); });
await p.goto(url); await ready(); ok((await st()).best === 0, '空の端末'); await menu();
writeFileSync(out + '_bad.json', readFileSync(f, 'utf8').slice(0, 5000)); await p.setInputFiles('#mFile', out + '_bad.json'); await p.waitForTimeout(500); ok((await p.innerText('#mSaveMsg')).includes('読み取れません') && !await p.isVisible('#mFileGo'), '壊れたファイルは断る');
// 少ない記録で自動保存を始めても、前のファイルを上書きしない
await p.click('#mAuto'); await p.waitForFunction(() => /^(使用中|保存)/.test(document.querySelector('#mAutoMsg').textContent), null, { timeout: 15000 }).catch(() => {}); const k = await rd(); ok(k[1].some((x) => x.includes('_old_')), '前の記録を別の名前で残す ' + k[1]);
await p.setInputFiles('#mFile', f); await p.waitForTimeout(500); console.log(await p.innerText('#mSaveMsg')); await p.screenshot({ path: `${out}_file.png` }); await p.click('#mFileGo'); await p.waitForTimeout(2500); await ready();
const e = await st(), g2 = await p.evaluate(`(async()=>{${M} const t={key:'touge.best.asakawa_loop.ek9',best:JSON.parse(localStorage['touge.best.asakawa_loop.ek9'])}; await S.attachGhost(t); return t.best.ghost?.length})()`);
ok(e.best === size && JSON.parse(e.garage).cars.includes('zn8') && g2 === 35000, 'ファイルから全部戻る（ゴーストも）');
console.log(bad ? `NG ${bad}` : '全部 OK'); await b.close(); process.exit(bad ? 1 : 0);
