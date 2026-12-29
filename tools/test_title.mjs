// 開始画面「稜線」の確認（v0.148）：node tools/test_title.mjs [phone]（要 http.server 8123）。矢印キーで全部に届く・空模様の抽選・ゴーストの3つ・直前の走りのゴースト・前の版の設定・排気音のつまみ
import pw from './browser.mjs';
import { openAll } from './garage_open.mjs';
const phone = process.argv[2] === 'phone'; let bad = 0; const ok = (c, t) => { if (!c) bad++; console.log(c ? 'OK ' : 'NG ', t); };
const b = await pw.chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--autoplay-policy=no-user-gesture-required'] });
const p = await b.newPage(phone ? { ...pw.devices['iPhone 13 landscape'], defaultBrowserType: undefined } : { viewport: { width: 1280, height: 720 } }); p.on('pageerror', (e) => { bad++; console.log('ERR', e.message); });
await openAll(p); await p.addInitScript(() => { localStorage['touge.settings'] ||= JSON.stringify({ course: 'gunsai_b', car: 'ep3', weather: 'rain', rival: 'off', v53: true, v93: true, autoReturn: false }); });
const load = async () => { await p.waitForFunction('window.__game', null, { timeout: 60000 }); await p.evaluate(() => { __game.renderer.render = () => {}; }); await p.waitForSelector('#startBtn.foc', { timeout: 20000 }); await p.waitForTimeout(400); };
const set = () => p.evaluate(() => JSON.parse(localStorage['touge.settings'])), G = async () => (await p.innerText('#tGhost')).replace(/\s+/g, ' '), foc = () => p.evaluate(() => document.querySelector('.foc')?.id);
await p.goto('http://localhost:8123/index.html'); await load();
ok(/ベスト/.test(await G()), '「なし」だった設定はベストになる ' + await G()); ok(await p.evaluate(() => !document.querySelector('#mWeather, #mGhost, #tRival')), '天気とゴーストの選択欄が無い');
// 矢印キー：どの項目からも、どこかへ動いて、全部に届く
const ids = await p.$$eval('#title button:not(:disabled)', (L) => L.map((e) => e.id)), seen = new Set(['startBtn']), q = [['startBtn', []]];
for (; q.length && seen.size < ids.length;) { const [, path] = q.shift(); for (const k of ['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight']) { await p.evaluate(([P, k]) => { for (const x of [...P, k]) dispatchEvent(new KeyboardEvent('keydown', { key: x })); }, [path, k]); const f = await foc(); if (!seen.has(f)) { seen.add(f); q.push([f, [...path, k]]); } for (let i = 0; i < 30 && (await foc()) !== 'startBtn'; i++) await p.evaluate(() => { const a = document.activeElement; window.dispatchEvent(new KeyboardEvent('keydown', { key: ['tSky', 'tGhost', 'tLesson', 'tReplay', 'tRank', 'tSet', 'tFullT'].includes(document.querySelector('.foc').id) ? (document.querySelector('.foc').id === 'tSky' ? 'ArrowUp' : 'ArrowLeft') : 'ArrowDown' })); }); } }
ok(seen.size === ids.length, `矢印キーで届く ${seen.size}/${ids.length} ${ids.filter((i) => !seen.has(i))}`);
// 空模様
const S = new Set(), W = new Set(); for (let i = 0; i < 40; i++) { await p.click('#tSky'); S.add(await p.innerText('#tSky')); W.add(await p.evaluate(() => __game.skySt.weather)); } ok(S.size > 12 && W.size >= 3, `空模様：40回押して ${S.size}通り・天気 ${[...W]}`); ok((await set()).weather !== 'rain', '前の版で選んだ天気は残らない');
await p.click('#tSky'); const k0 = await p.evaluate(() => JSON.stringify([__game.skySt.season, __game.skySt.time, __game.skySt.weather]));
// ゴースト
await p.click('#tGhost'); await p.waitForFunction(() => __game.ta.rival?.ai); ok(/黒いCR-Y/.test(await G()), await G()); await p.click('#tGhost'); await p.waitForFunction(() => !__game.ta.rival); ok(/直前（まだなし）/.test(await G()), await G());
await p.click('#startBtn'); await p.waitForTimeout(600); ok(await p.evaluate((k) => JSON.stringify([__game.skySt.season, __game.skySt.time, __game.skySt.weather]) === k, k0), 'スタートを押しても、選んだ空のまま');
await p.waitForFunction(() => __game.sound.ready, null, { timeout: 15000 }); await p.waitForTimeout(800);
const g = () => p.evaluate(() => __game.sound.engGain.gain.value), a = await g(); await p.evaluate(() => { const e = document.getElementById('mEngVol'); e.value = 0.5; e.dispatchEvent(new Event('input')); }); await p.waitForTimeout(800); ok(a > 0.25 && a < 0.42 && Math.abs(await g() / a - 0.5) < 0.08, '排気音のつまみ');
// 直前の走り：道の上を 30m/s で動かして 6秒走り、ゴールさせる → 次の走りで同じ所にゴーストが出る
const run = () => p.evaluate(async () => {
  const { ta: T, course: C, car } = __game, w = (ms) => new Promise((r) => setTimeout(r, ms)), pos = [], t0 = T.time, step = car.step; let i = C.spawnIdx, d = C.reverse ? -1 : 1; car.step = () => { const k = i + d * Math.round(T.time * 15); car.pos.set(C.px[k], C.py[k] + 0.5, C.pz[k]); car.vel.set(0, 0, 0); };
  T.reset(); T.state = 'running'; T.time = 0; while (T.time < 6) { await w(16); if (T.time > 0) pos.push([T.time, car.pos.x, car.pos.z]); }
  const real = C.runS; T.lastS = T.sFinish - 1; C.runS = () => T.sFinish + 1; T.update(0, car, { s: 0, d: 0 }); C.runS = real; await w(6000); car.step = step; return { pos, time: T.result.time, best: T.result.isBest };
});
let r = await run(); await p.waitForFunction(() => document.getElementById('result').classList.contains('open'), null, { timeout: 30000 });
await p.evaluate((t) => { const T = __game.ta; T.best.time = 3; }, 0); await p.click('#rsAgain'); await p.waitForTimeout(300);
const chk = () => p.evaluate(({ pos, time }) => { const T = __game.ta, v = __game.car.pos.clone(), q = __game.car.quat.clone(); let m = 0, n = 0; for (const [t, x, z] of pos) if (t < time - 0.2 && T.ghostAt(t, v, q)) { n++; m = Math.max(m, Math.hypot(v.x - x, v.z - z)); } return [T.rival?.last, +Math.abs(T.rival.time - time).toFixed(3), +m.toFixed(2), n, T.rival.splits.length]; }, r);
let c = await chk(); ok(c[0] && c[1] < 0.02 && c[2] < 3 && c[3] > 20, '直前の走りがゴーストになる（ずれ m） ' + c);
await p.evaluate(() => { const T = __game.ta; T.state = 'running'; T.time = 2; T.say('', 0); }); await p.waitForTimeout(300); await p.evaluate(() => { __game.ta.reset(); });
await p.reload(); await load(); await p.waitForFunction(() => __game.ta.rival); c = await chk(); ok(c[0] && c[2] < 3 && /直前の走り/.test(await G()), '読み直しても残る ' + c); ok(!(await p.locator('#tReplay').isDisabled()), 'リプレイも選べる');
await p.click('#tGhost'); await p.waitForTimeout(200); ok(/ゴースト ベスト$/.test((await G()).trim()) && await p.evaluate(() => !__game.ta.rival && !!__game.ta.best), await G()); await p.click('#tGhost'); await p.waitForFunction(() => __game.ta.rival?.ai); ok(true, '黒いCR-Y に戻る');
await p.click('#startBtn'); await p.waitForTimeout(400); ok(await p.evaluate(() => __game.ta.rival.ai), '走り始めても AI のまま');
console.log(bad ? 'NG あり' : '全部 OK'); await b.close();
