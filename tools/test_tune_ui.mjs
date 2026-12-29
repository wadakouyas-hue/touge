// 設定の「調整」の確認：動かす・計算に入る・読み直しても残る・車ごと・1つだけ戻す・全部戻す・羽の行・コントローラー。使い方: node tools/test_tune_ui.mjs <画像の保存先> [phone]
import pw from './browser.mjs'; import { openAll } from './garage_open.mjs';
const ph = process.argv[3] === 'phone', o = process.argv[2] + (ph ? '_p' : '_d'), b = await pw.chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
const p = await b.newPage(ph ? { viewport: { width: 844, height: 390 }, hasTouch: true, isMobile: true } : { viewport: { width: 1280, height: 720 } });
let ng = 0; const is = (n, a, w) => { const ok = JSON.stringify(a) === JSON.stringify(w); if (!ok) ng++; console.log(ok ? 'OK' : 'NG', n, JSON.stringify(a), ok ? '' : '期待 ' + JSON.stringify(w)); };
p.on('pageerror', (e) => { ng++; console.log('ERR', e.message); });
if (typeof openAll === 'function') await openAll(p);
const load = async () => { await p.goto('http://localhost:8123/index.html' + (ph ? '?touch=1' : '')); await p.waitForFunction(() => window.__game?.course?.group && window.__game?.car, null, { timeout: 60000 }); await p.waitForTimeout(500); };
const open = async () => { await p.click('#tSet'); await p.click('[data-tab=tune]'); await p.waitForTimeout(150); };
const set = (k, v) => p.evaluate(([k, v]) => { const e = document.querySelector(`[data-t=${k}] input`); e.dispatchEvent(new Event('pointerdown')); e.value = v; e.dispatchEvent(new Event('input')); }, [k, v]);
const st = () => p.evaluate(() => { const c = __game.car, s = c.spec; return { cg: +s.cgHeight.toFixed(3), camF: s.camberF, fd: +s.finalDrive.toFixed(3), kF: Math.round(c.wheels[0].susp.kMin), toe: +c.wheels[0].toe.toFixed(5), mu: +s.tire.mu.toFixed(3), tune: c.tune, n: document.getElementById('mTuneN').textContent }; });
await load(); await open();
// v0.150：サスペンションが純正の間は使えない。替えると使え、純正に戻すと値は残ったまま効かなくなる
const susp = (v) => p.evaluate((v) => { const e = document.getElementById('mSusp'); e.value = v; e.dispatchEvent(new Event('change')); }, v);
is('純正の足では使えない', [await p.isDisabled('[data-t=rideF] input'), await p.locator('#mTuneList .buy:visible').count(), await p.textContent('#mTuneN')], [true, 0, '純正のサスペンションでは使えません']); await p.screenshot({ path: o + 'stock.png' });
await p.evaluate(() => { const g = __game.garage; g.drive(5000); g.openPart(__game.car.spec.id, 'susp', 'sport'); }); await susp('sport'); const s0 = await st();
// v0.110：まとまりごとに、りんごチケット1枚で開放（車ごと）
const heads = () => p.$$eval('#mTuneList h3', (e) => e.filter((x) => x.offsetParent).map((x) => [x.dataset.g, !!x.querySelector('.buy').offsetParent, x.querySelector('.buy').disabled]).join('|'));
is('始めは全部に鍵', [await heads(), await p.isDisabled('[data-t=rideF] input')], ['ride,true,false|spring,true,false|angle,true,false|drive,true,false', true]); await p.screenshot({ path: o + 'lock.png' });
await p.evaluate(() => __game.garage.drive(5000 * 3)); const T0 = await p.evaluate(() => __game.garage.tickets);
await p.click('h3[data-g=ride] .buy'); is('1枚で車高だけ開く', [await p.isDisabled('[data-t=rideF] input'), await p.isDisabled('[data-t=springF] input'), await p.evaluate(() => __game.garage.tickets)], [false, true, T0 - 1]);
for (const g of ['spring', 'angle', 'drive']) await p.click(`h3[data-g=${g}] .buy`); is('全部開く', await heads(), 'ride,false,false|spring,false,false|angle,false,false|drive,false,false');
 is('始めは標準', [s0.n, s0.tune], ['すべて標準', {}]); await p.screenshot({ path: o + '0.png' });
await set('rideF', -20); await set('rideR', -20); await set('springF', 20); await set('camF', -1); await set('final', 10); await set('toeF', 0.2); await set('presF', 50); const s1 = await st();
is('計算に入る', [+(s0.cg - s1.cg).toFixed(3), +(s1.camF - s0.camF).toFixed(1), +(s1.fd / s0.fd).toFixed(2), +(s1.kF / s0.kF).toFixed(2), s1.toe > 0, s1.mu < s0.mu, s1.n], [0.02, -1, 1.1, 1.2, true, true, '7か所を変更中']); await p.screenshot({ path: o + '1.png' });
is('羽の行は無い', await p.locator('[data-t=wingR]').isVisible(), false);
await load(); is('読み直しても残る', (await st()).tune, s1.tune); is('読み直しても同じ計算', { ...(await st()), n: '' }, { ...s1, n: '' }); await open();
await p.locator('[data-t=final] output').click(); const s2 = await st(); is('1つだけ標準に戻る', [s2.fd, s2.tune.final ?? null, s2.n], [s0.fd, null, '6か所を変更中']);
if (!ph) { await p.locator('[data-t=springF]').scrollIntoViewIfNeeded(); await p.click('[data-t=springF] label'); await p.waitForTimeout(80); await p.keyboard.press('ArrowRight'); await p.waitForTimeout(80); is('矢印キーで1目盛り', (await st()).tune.springF, 25); }
await p.locator('#mTuneList .row:visible').last().scrollIntoViewIfNeeded(); await p.screenshot({ path: o + '2.png' });
const fit = await p.evaluate(() => { const m = document.querySelector('.mnR').getBoundingClientRect(), n = document.getElementById('mTuneNote').getBoundingClientRect(), t = [...document.querySelectorAll('.tabs button')].map((b) => b.getBoundingClientRect()); return [m.right <= innerWidth + 1, n.bottom <= innerHeight + 1, t.every((r) => r.right <= innerWidth && r.height < 60 && r.bottom <= innerHeight), [...document.querySelectorAll('.tabs button')].every((b) => b.scrollWidth <= b.clientWidth + 1)]; }); is('画面に収まる', fit, [true, true, true, true]);
await susp('stock'); is('純正に戻すと効かない・値は残る', [(await st()).tune, await p.evaluate(() => Object.keys(__game.garage.rawTune(__game.car.spec.id)).length > 3)], [{}, true]); await susp('sport'); is('また替えると効く', (await st()).tune.rideF, -20);
await p.click('#mTuneReset'); const s3 = await st(); is('全部戻す', s3, s0);
await set('arbR', 50); await p.evaluate(() => { const e = document.getElementById('mAero'); e.value = 'gt'; e.dispatchEvent(new Event('change')); e.parentNode.querySelector('.buy').click(); }); await p.waitForTimeout(100); is('羽を付けると行が出る', await p.locator('[data-t=wingR]').isVisible(), true);
is('空気の力は別に開放', await p.isDisabled('[data-t=wingR] input'), true); await p.click('h3[data-g=air] .buy');
await set('wingR', 50); is('羽の効き', (await st()).tune.wingR, 50); await p.screenshot({ path: o + '3.png' });
await p.click('#mClose'); await p.click('#startBtn'); await p.waitForTimeout(1500); is('走り出せる', await p.evaluate(() => Number.isFinite(__game.car.pos.y) && Math.abs(__game.car.wheels[0].compression) < 0.3), true); await p.screenshot({ path: o + '4.png' });
console.log(ng ? `NG ${ng}件` : '全部OK'); await b.close(); process.exit(ng ? 1 : 0);
