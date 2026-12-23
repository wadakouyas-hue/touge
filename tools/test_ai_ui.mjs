// AIのゴーストの確認：node tools/test_ai_ui.mjs <保存先> [phone]（要 http.server 8123）。選ぶ → 読み直しても残る → 走行中の表示と差 → 結果の勝ち負け → 自分のベストに戻す → 周回数ごとのタイム
import pw from '/opt/node-tools/node_modules/playwright/index.js';
import { openAll } from './garage_open.mjs';
const o = process.argv[2] || '/tmp/ai_ui', phone = process.argv[3] === 'phone'; let bad = 0; const ok = (c, t) => { if (!c) bad++; console.log(c ? 'OK ' : 'NG ', t); };
const b = await pw.chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
const p = await b.newPage(phone ? { ...pw.devices['iPhone 13 landscape'], defaultBrowserType: undefined } : { viewport: { width: 1280, height: 720 } }); p.on('pageerror', (e) => { bad++; console.log('ERR', e.message); });
const open = async (course) => { await p.evaluate((c) => { const s = JSON.parse(localStorage['touge.settings'] || '{}'); s.course = c; s.car = 'ep3'; s.view = 'chase'; s.touchVer = 2; localStorage['touge.settings'] = JSON.stringify(s); }, course); await p.reload(); await p.waitForFunction('window.__game', null, { timeout: 60000 }); await p.waitForTimeout(800); };
await openAll(p); await p.goto('http://localhost:8123/index.html'); await p.waitForFunction('window.__game', null, { timeout: 60000 }); await open('gunsai_b');
ok((await p.innerText('#tGhost')).includes('自分のベスト'), '初めは自分のベスト'); await p.click('#tGhost'); await p.waitForFunction(() => __game.ta.rival); const t = await p.innerText('#tGhost'); ok(/AI（黒いNSX） \d:\d\d/.test(t), t.replace(/\n/g, ' ')); await p.screenshot({ path: o + '_title.png' });
await open('gunsai_b'); await p.waitForFunction(() => __game.ta.rival); ok(true, '読み直しても AI のまま');
await p.click('#startBtn'); await p.waitForTimeout(500);
// 走行中：AI の 12 秒後ろの場所に車を置き、AI が前に見えるか
const put = (gap) => p.evaluate((gap) => { const G = __game, T = G.ta, g = T.rival.ghost, a = 7 * 200, C = G.course; const r = C.nearestRoad(g[a], g[a + 2], {}, g[a + 1]); G.car.place(C.px[r.i], C.pz[r.i], C.runYawAt(r.i)); T.state = 'running'; T.time = 20 + gap; T.lastS = null; T.rec = []; }, gap);
await put(0.55); await p.waitForTimeout(phone ? 500 : 400); const s1 = await p.evaluate(() => ({ d: document.getElementById('diffL').textContent, v: document.getElementById('diff').textContent })); ok(s1.d === 'AIとの差' && /^[+−]\d/.test(s1.v), `差の表示 ${s1.d} ${s1.v}`); // AI が少し前にいる絵：時計を止めて、カメラが追いつくのを待って撮る
await put(0.75); await p.evaluate(() => { window.__h = setInterval(() => { __game.ta.time = 20.75; }, 5); }); await p.waitForTimeout(1500); await p.screenshot({ path: o + '_run.png' }); await p.evaluate(() => clearInterval(window.__h));
const fin = (dt) => p.evaluate((dt) => { const T = __game.ta, C = T.course; T.reset(); T.state = 'running'; T.time = T.rival.time + dt; T.splits = T.rival.splits.map((v) => v + dt / 2); T.lastS = T.sFinish - 1; const real = C.runS; C.runS = () => T.sFinish + 1; T.update(0, __game.car, { s: 0, d: 0 }); C.runS = real; __game.showResult(); }, dt);
await fin(3.21); let R = await p.innerText('#result'); ok(R.includes('+3.21') && R.includes('AI（黒いNSX）'), '負けた時の結果'); await p.waitForTimeout(400); await p.screenshot({ path: o + '_lose.png' });
await fin(-1.5); R = await p.innerText('#result'); ok(R.includes('−1.50') && R.includes('AIより速くゴール'), '勝った時の結果'); await p.waitForTimeout(300); await p.screenshot({ path: o + '_win.png' });
await open('zenkoji'); await p.waitForFunction(() => __game.ta.rival || __game.ta.loop); await p.waitForTimeout(800);
const L = await p.evaluate(() => { const e = document.getElementById('mLaps'); return [1, 3, 10].map((n) => { e.value = n; e.onchange({ target: e }); return __game.ta.rival && [__game.ta.rival.time, __game.ta.rival.splits.length]; }); }); ok(L.every((q, i) => q && q[1] === [0, 2, 9][i]) && L[0][0] < L[1][0] && L[1][0] < L[2][0], '周回数ごと ' + JSON.stringify(L));
await p.click('#tGhost'); await p.waitForFunction(() => __game.ta.rival && document.getElementById('tGhost').textContent.includes('CR-X')); const cr = await p.evaluate(() => __game.ta.rival.time); ok(cr > L[2][0], 'AI（黒いCR-X）は NSX より遅い ' + cr); await p.screenshot({ path: o + '_crx.png' }); await p.click('#tGhost'); ok((await p.innerText('#tGhost')).includes('なし'), 'ゴーストなし'); await p.click('#tGhost'); ok(await p.evaluate(() => !__game.ta.rival), '自分のベストに戻る');
await p.click('#tCourse'); await p.waitForSelector('.pkInfo h3'); ok((await p.innerText('.pkInfo')).includes('AI（黒いNSX）'), 'コースの説明に AI のタイム'); ok((await p.innerText('.pkInfo')).includes('AI（黒いCR-X）'), 'CR-X のタイムも');
console.log(bad ? 'NG あり' : '全部 OK'); await b.close();
