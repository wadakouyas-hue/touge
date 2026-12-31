// リプレイ：操作する所以外に触れると表示が消え、もう一度で戻る（v0.167）。使い方: node tools/test_replay_tap.mjs <保存先の頭> [phone]
import pw from './browser.mjs';
const [out = '/tmp/s/rt', phone] = process.argv.slice(2);
const b = await pw.chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
const c = await b.newContext({ viewport: phone ? { width: 844, height: 390 } : { width: 1280, height: 720 }, hasTouch: !!phone, isMobile: !!phone }), p = await c.newPage(); let bad = 0; const ok = (n, v, m = '') => { console.log(v ? 'OK' : 'NG', n, m); if (!v) bad++; };
p.on('pageerror', (e) => ok('エラーなし', false, e.message)); await p.addInitScript(() => { localStorage.setItem('touge.settings', JSON.stringify({ course: 'venus' })); localStorage.setItem('touge.dev', '1'); });
await p.goto('http://localhost:8123/index.html' + (phone ? '?touch=1' : '')); await p.waitForFunction(() => window.__game?.course?.group, null, { timeout: 40000 }); await p.waitForTimeout(800);
await p.evaluate(async () => { const g = __game, T = g.ta, C = T.course, w = (ms) => new Promise((r) => setTimeout(r, ms)); (document.getElementById('startBtn')).click(); await w(600); g.newSky({ weather: 'rain', season: 'summer', time: 11, flow: 24, auto: false, mist: null, wind: 0.1 }); T.reset(); await w(200); T.state = 'running'; await w(2500);
  T.lastS = T.sFinish - 1; const real = C.runS; C.runS = () => T.sFinish + 1; T.update(0, g.car, { s: 0, d: 0 }); C.runS = real; for (let i = 0; i < 40 && !g.lastRep; i++) await w(300); await g.startReplay('last'); await w(600); g.player.playing = false; });
const tap = async (x, y) => { await (phone ? p.touchscreen.tap(x, y) : p.mouse.click(x, y)); await p.waitForTimeout(350); };
// 見えている物（描画の画面 #game の外で、大きさのある物）
const seen = () => p.evaluate(() => ['lens', 'lensT', 'pace', 'replayBar', 'menuBtn', 'fps', 'credit', 'sBtn', 'touch', 'msg', 'rpCams'].filter((i) => { const e = document.getElementById(i); return e && e.offsetParent !== null || e && getComputedStyle(e).position === 'fixed' && e.getClientRects().length; }));
const mid = phone ? [420, 190] : [500, 330], a = await seen(); ok('始めは表示がある', a.includes('replayBar') && a.includes('lens'), a.join(' ')); await p.screenshot({ path: out + '_on.png' });
await tap(...mid); const h = await seen(); ok('触れると全部消える', h.length === 0, h.join(' ')); await p.screenshot({ path: out + '_off.png' }); await tap(...mid); ok('もう一度で戻る', (await seen()).join() === a.join());
const box = async (id) => { const r = await p.locator(id).boundingBox(); return [r.x + r.width / 2, r.y + r.height / 2]; };
await tap(...await box('#rpPlay')); ok('操作のボタンでは消えない', (await seen()).includes('replayBar') && await p.evaluate(() => __game.player.playing)); await tap(...await box('#rpSeek')); ok('再生位置のつまみでも消えない', (await seen()).includes('replayBar'));
await tap(...await box('#rpCam')); const o = (await seen()).includes('rpCams'); await tap(...mid); const s = await seen(); ok('カメラの一覧が開いている時は、一覧だけ閉じる', o && !s.includes('rpCams') && s.includes('replayBar'));
await tap(...mid); await p.evaluate(() => document.getElementById('rpExit').click()); await p.waitForTimeout(500); ok('消したまま終わっても、次の画面の表示は出る', (await seen()).includes('lens') || await p.evaluate(() => !document.body.classList.contains('rpClean')));
console.log(bad ? `NG ${bad}件` : '全部OK'); await b.close();
