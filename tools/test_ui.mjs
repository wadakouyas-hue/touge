// 画面の確認：PS4／G29 のつもりの入力だけで、開始→設定→走行→ゴール→結果→リプレイ→もう一度 ができるか
// 使い方: node tools/test_ui.mjs /tmp/ui1 [pad|wheel] [コース]（要 http.server 8123）
import pw from './browser.mjs';
const out = process.argv[2] || '/tmp/ui1', kind = process.argv[3] || 'pad', course = process.argv[4] || 'gunsai_b';
const b = await pw.chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
const p = await b.newPage({ viewport: { width: 1280, height: 720 } });
p.on('pageerror', (e) => console.log('ERR', e.message)); p.on('response', (r) => { if (r.status() >= 400) console.log(r.status(), r.url()); });
await p.addInitScript(([kind, course]) => {
  if (!localStorage.getItem('touge.settings')) localStorage.setItem('touge.settings', JSON.stringify({ course, car: 'er34', view: 'chase', time: 15, autoReturn: false, v150: true }));
  if (kind === 'wheel') localStorage.setItem('touge.wheelMap.v1', JSON.stringify({ steer: { axis: 0, sign: 1 }, throttle: { axis: 2, rest: 1, full: -1 }, brake: { axis: 5, rest: 1, full: -1 }, buttons: { up: 4, down: 5, menu: 9, camera: 3 } }));
  const g = window.__pad = { id: kind === 'wheel' ? 'G29 Driving Force Racing Wheel' : 'DUALSHOCK 4', mapping: kind === 'wheel' ? '' : 'standard', connected: true, timestamp: 1, axes: kind === 'wheel' ? [0, 0, 1, 0, 0, 1, 0, 0, 0, 3.28] : [0, 0, 0, 0], buttons: Array.from({ length: 25 }, () => ({ pressed: false, value: 0 })) };
  navigator.getGamepads = () => [g];
}, [kind, course]);
await p.goto('http://localhost:8123/index.html'); await p.waitForFunction('window.__game', null, { timeout: 60000 }); await p.waitForTimeout(900);
const frames = (n = 2) => p.evaluate((n) => new Promise((ok) => { const f = () => (n-- > 0 ? requestAnimationFrame(f) : ok()); f(); }), n);
// 待つ間は3Dを描かずに速く進め、写真の時だけ描く
const draw = (on) => p.evaluate((on) => { const r = __game.renderer; window.__r ||= r.render; r.render = on ? window.__r : () => {}; }, on);
const shot = async (n) => { await draw(true); await frames(2); await p.screenshot({ path: out + n + '.png' }); await draw(false); };
const btn = async (i) => { await p.evaluate((i) => { __pad.buttons[i] = { pressed: true, value: 1 }; }, i); await frames(); await p.evaluate((i) => { __pad.buttons[i] = { pressed: false, value: 0 }; }, i); await frames(); };
const HAT = { up: -1, right: -0.43, down: 0.14, left: 0.71 }, DP = { up: 12, down: 13, left: 14, right: 15 };
const dir = async (d) => { if (kind !== 'wheel') return btn(DP[d]); await p.evaluate((v) => { __pad.axes[9] = v; }, HAT[d]); await frames(); await p.evaluate(() => { __pad.axes[9] = 3.28; }); await frames(); };
const [OK, BACK] = kind === 'wheel' ? [0, 2] : [0, 1], MENU = 9;
const foc = () => p.evaluate(() => { const e = document.querySelector('.foc'); return e ? e.id || e.dataset.tab || e.textContent : null; });
let bad = 0; const is = (name, a, w) => { const ok = JSON.stringify(a) === JSON.stringify(w); if (!ok) bad++; console.log(ok ? 'OK ' : 'NG ', name, JSON.stringify(a), ok ? '' : '← ' + JSON.stringify(w)); };
const mode = () => p.evaluate(() => { const m = __game.mode; return [m.started, m.paused, m.result]; });
await shot('_title');
is('開始画面の初め', await foc(), 'startBtn');
for (let i = 0; i < 4; i++) await dir('up'); is('上へ4つ', await foc(), 'tCourse');
await btn(OK); is('コースの選択画面', await p.locator('#picker.open').count(), 1); await btn(BACK); is('もどる', await p.locator('#picker.open').count(), 0);
if (kind === 'wheel') { await btn(4); is('右パドル = 次へ', await foc() !== 'startBtn', true); }
await p.evaluate(() => document.querySelector('#tSet').click()); await frames(3); is('設定を開く', await mode(), [false, true, false]);
await dir('down'); is('目次', await foc(), 'car'); await dir('down'); await dir('down'); await dir('down'); is('目次を画面へ', await foc(), 'view');
await dir('right'); is('項目へ', await foc(), 'mView'); await dir('up'); is('目次へもどる', await foc(), 'view'); await dir('right'); await dir('down'); await dir('right'); is('案内をマップに', await p.evaluate(() => JSON.parse(localStorage['touge.settings']).lensGuide), 'map'); await dir('right'); is('案内をペースノートに', await p.evaluate(() => JSON.parse(localStorage['touge.settings']).lensGuide), 'pace');
await shot('_menu');
await dir('left'); is('案内をマップに戻す', await p.evaluate(() => JSON.parse(localStorage['touge.settings']).lensGuide), 'map');
await dir('left'); is('案内を両方へ', await p.evaluate(() => JSON.parse(localStorage['touge.settings']).lensGuide), 'both');
await btn(BACK); is('設定を閉じる', await mode(), [false, false, false]);
await p.evaluate(() => document.querySelector('#startBtn').classList.contains('foc')); while (await foc() !== 'startBtn') await dir('down');
await btn(OK); await frames(3); is('走行開始', await mode(), [true, false, false]);
await btn(MENU); await frames(2); is('走行中にメニュー', await mode(), [true, true, false]); await btn(MENU); is('メニューを閉じる', await mode(), [true, false, false]);
// 計測を始め、ベスト（5秒遅い仮の記録）を入れてゴール直前へ
await p.evaluate(() => {
  const g = __game, C = g.course, T = g.ta, L = T.sFinish - T.sStart, ghost = []; const n = 900, d = C.reverse ? -1 : 1, N = C.loop ? C.lapN : Math.abs(C.lineFinish - C.lineStart);
  for (let k = 0; k <= n; k++) { let i = C.lineStart + d * Math.round(k / n * N); if (C.loop) i = (i + N) % N; ghost.push(C.px[i], C.py[i] + 0.5, C.pz[i], 0, 0, 0, 1); }
  T.best = { time: 90, splits: T.splitS.map((_, k) => 90 * (k + 1) / (T.splitS.length + 1)), ghost, date: new Date().toISOString() };
  window.C_LEN = () => Math.abs(C.s[C.finishIdx] - C.s[C.startIdx]) || 1e4; window.__go = (f, t, splits) => { let i = C.lineStart + d * Math.round(f * N); const over = C.loop && (i >= N || i < 0) ? 1 : 0; if (C.loop) i = (i + N) % N; g.car.place(C.px[i], C.pz[i], C.runYawAt(i)); const h = f > 0.99 && Math.abs(C.curv?.[i + d * 10] || 0) > 0.015 ? 11 : 26; g.car.vel.set(-Math.sin(C.runYawAt(i)) * h, 0, -Math.cos(C.runYawAt(i)) * h); T.state = 'running'; T.time = t; T.splits = splits; T.lastS = null; T.rawS = null; T.wraps = C.loop && f > 0.9 ? T.laps - 1 + over : 0; };
  __go(0.45, 39.5, [22]);
});
await p.waitForFunction(() => __game.ta.time > 40.6, null, { timeout: 15000 }); console.log('差の表示', await p.evaluate(() => __game.meter.tw)); await shot('_drive');
await p.evaluate(() => { const T = __game.ta; T.messageT = 0; __go(Math.max(0.992, 1 - 40 / C_LEN()), 84, T.splitS.map((_, k) => 84 * (k + 1) / (T.splitS.length + 1) + (k % 2 ? 1 : -1.3))); });
await p.waitForFunction(() => __game.mode.result, null, { timeout: 30000 }).catch(() => {}); await frames(3);
is('結果画面', [await mode(), await foc()], [[true, false, true], 'rsAgain']); await shot('_result');
await dir('right'); await btn(OK); await p.waitForFunction(() => __game.player, null, { timeout: 8000 }).catch(() => {}); is('リプレイ', await p.evaluate(() => !!__game.player && !__game.mode.result), true);
await frames(8); await shot('_replay'); await p.click('#rpExit'); await frames(2); is('リプレイを終わる', await p.evaluate(() => [!!__game.player, __game.ta.state]), [false, 'finished']);
console.log(bad ? `NG が ${bad} 件` : '全部 OK'); await b.close(); process.exit(bad ? 1 : 0);
