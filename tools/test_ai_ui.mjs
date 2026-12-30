// AIのゴーストの確認：node tools/test_ai_ui.mjs <保存先> [phone]（要 http.server 8123）。選ぶ → 読み直しても残る → 走行中の表示と差 → 結果の勝ち負け → 自分のベストに戻す → 善光寺は2周
import pw from './browser.mjs';
import { openAll } from './garage_open.mjs';
const o = process.argv[2] || '/tmp/ai_ui', phone = process.argv[3] === 'phone'; let bad = 0; const ok = (c, t) => { if (!c) bad++; console.log(c ? 'OK ' : 'NG ', t); };
const b = await pw.chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
const p = await b.newPage(phone ? { ...pw.devices['iPhone 13 landscape'], defaultBrowserType: undefined } : { viewport: { width: 1280, height: 720 } }); p.on('pageerror', (e) => { bad++; console.log('ERR', e.message); });
const open = async (course) => { await p.evaluate((c) => { const s = JSON.parse(localStorage['touge.settings'] || '{}'); s.course = c; s.car = 'ep3'; s.view = 'chase'; s.touchVer = 2; s.meter = 'bar'; s.v147 = true; localStorage['touge.settings'] = JSON.stringify(s); sessionStorage['touge.mode'] = JSON.stringify({ c, rev: false, lv: 2 }); }, course); await p.reload(); await p.waitForFunction('window.__game', null, { timeout: 60000 }); await p.waitForTimeout(800); };
await openAll(p); await p.goto('http://localhost:8123/index.html'); await p.waitForFunction('window.__game', null, { timeout: 60000 }); await open('gunsai_b');
await p.waitForFunction(() => __game.ta.rival); ok(/CR-Y/.test(await p.innerText('#title h1')), '黒いCR-Y のモードで開く'); await p.screenshot({ path: o + '_title.png' });
await open('gunsai_b'); await p.waitForFunction(() => __game.ta.rival); ok(true, '読み直しても AI のまま');
await p.click('#startBtn'); await p.waitForTimeout(500);
// 走行中：AI の 12 秒後ろの場所に車を置き、AI が前に見えるか
const put = (gap) => p.evaluate((gap) => { const G = __game, T = G.ta, g = T.rival.ghost, a = 7 * 200, C = G.course; const r = C.nearestRoad(g[a], g[a + 2], {}, g[a + 1]); G.car.place(C.px[r.i], C.pz[r.i], C.runYawAt(r.i)); T.state = 'running'; T.time = 20 + gap; T.lastS = null; T.rec = []; }, gap);
await put(0.55); await p.waitForTimeout(phone ? 500 : 400); const s1 = await p.evaluate(() => __game.ta.liveDiff?.(__game.car) ?? null).catch(() => null); ok(s1 !== null && Math.abs(+(s1.d ?? s1)) < 3, `AI との差 ${JSON.stringify(s1)}`); // AI が少し前にいる絵：時計を止めて、カメラが追いつくのを待って撮る
await put(0.75); await p.evaluate(() => { window.__h = setInterval(() => { __game.ta.time = 20.75; }, 5); }); await p.waitForTimeout(1500); await p.screenshot({ path: o + '_run.png' }); await p.evaluate(() => clearInterval(window.__h));
const fin = (dt) => p.evaluate((dt) => { const T = __game.ta, C = T.course; T.reset(); T.state = 'running'; T.time = T.rival.time + dt; T.splits = T.rival.splits.map((v) => v + dt / 2); T.lastS = T.sFinish - 1; const real = C.runS; C.runS = () => T.sFinish + 1; T.update(0, __game.car, { s: 0, d: 0 }); C.runS = real; __game.showResult(); }, dt);
await fin(3.21); let R = await p.innerText('#result'); ok(R.includes('+3.21') && R.includes('黒いCR-Y'), '負けた時の結果'); await p.waitForTimeout(400); await p.screenshot({ path: o + '_lose.png' });
await fin(-1.5); R = await p.innerText('#result'); ok(R.includes('−1.50') && R.includes('CR-Yより先にゴール'), '勝った時の結果'); await p.waitForTimeout(300); await p.screenshot({ path: o + '_win.png' });
await open('zenkoji'); await p.waitForFunction(() => __game.ta.rival || __game.ta.loop); await p.waitForTimeout(800);
const L = await p.evaluate(() => [__game.ta.laps, __game.ta.rival && __game.ta.rival.time, __game.ta.rival && __game.ta.rival.splits.length, !!document.getElementById('mLaps')]); ok(L[0] === 2 && L[1] > 100 && L[1] < 200 && L[2] === 1 && !L[3], '善光寺は2周 ' + JSON.stringify(L)); await p.click('#startBtn'); await p.waitForTimeout(500); await p.screenshot({ path: o + '_lap.png' }); await p.reload(); await p.waitForFunction('window.__game && __game.ta.rival', null, { timeout: 60000 });
await p.evaluate(() => { delete sessionStorage['touge.mode']; const s = JSON.parse(localStorage['touge.settings']); s.rival = 'ai'; localStorage['touge.settings'] = JSON.stringify(s); }); await p.reload(); await p.waitForFunction('window.__game', null, { timeout: 60000 }); await p.waitForTimeout(500); ok((await p.innerText('#tGhost')).includes('ベスト') && await p.evaluate(() => !__game.ta.rival), '前の版で AI を選んでいた設定は、ベストになる');
await p.click('#tCourse'); await p.waitForSelector('.pkInfo h3'); await p.click('.pkI'); ok((await p.innerText('.pkInfo')).includes('黒いCR-Y'), 'コースの説明に AI のタイム'); ok(!/NSX|NSZ/.test(await p.innerText('.pkInfo')), 'NSX のタイムは出ない');
console.log(bad ? 'NG あり' : '全部 OK'); await b.close();
