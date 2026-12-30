// iPhone の画面の配置と、ハンドル3方式の確認： node tools/test_layout_ui.mjs /tmp/x（要 http.server 8123）
import pw from './browser.mjs';
import { openAll } from './garage_open.mjs';
const { chromium, devices } = pw, out = process.argv[2] || '/tmp/lay'; let bad = 0;
const ok = (v, t) => { if (!v) bad++; console.log(v ? 'OK' : 'NG', t); };
const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
const ctx = await b.newContext(devices['iPhone 13 landscape']), p = await ctx.newPage(), errs = [];
p.on('pageerror', (e) => errs.push(e.message)); await openAll(p);
await p.addInitScript(() => { if (!localStorage['touge.settings']) localStorage['touge.settings'] = JSON.stringify({ course: 'mw_gymkhana', touchVer: 2, v53: true, weather: 'clear', v93: true, timeMode: 'fixed', time: 14, view: 'cockpit' }); });
const load = async () => { await p.goto('http://localhost:8123/?touch=1'); await p.waitForFunction(() => window.__game && document.body.classList.contains('titling'), null, { timeout: 60000 }); };
await load();
const cdp = await ctx.newCDPSession(p), T = (type, pts) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: pts.map(([x, y], id) => ({ x, y, id })) });
const drag = async (from, to, n = 8, up = true) => { await T('touchStart', from); for (let i = 1; i <= n; i++) await T('touchMove', from.map((f, k) => [f[0] + (to[k][0] - f[0]) * i / n, f[1] + (to[k][1] - f[1]) * i / n])); if (up) await T('touchEnd', []); };
const box = (s) => p.evaluate((q) => { const r = document.querySelector(q).getBoundingClientRect(); return { x: r.left, y: r.top, w: r.width, h: r.height, cx: r.left + r.width / 2, cy: r.top + r.height / 2, o: getComputedStyle(document.querySelector(q)).opacity }; }, s);
const st = () => p.evaluate(() => window.__touch ?? null), shot = (n) => p.screenshot({ path: `${out}_${n}.png` });
const steer = () => p.evaluate(() => __game.input.touch.steer), near = (a, c, d = 2) => Math.abs(a - c) <= d;
ok(await p.evaluate(() => JSON.parse(localStorage['touge.settings']).view !== 'cockpit' || document.getElementById('mView').options.length === 2), '運転席の視点が選べない');
// 開始画面の設定から
const openCtl = async () => { await p.evaluate(() => { document.getElementById('tSet').click(); document.querySelector('[data-tab=ctl]').click(); }); };
await openCtl(); await p.locator('#mLay').scrollIntoViewIfNeeded(); await shot('menu'); await p.tap('#mLay'); await p.waitForSelector('#layEd'); await p.waitForTimeout(700); await shot('edit');
const b0 = await box('#tBrake'), n = await p.locator('.layBox:visible').count(); ok(n === 9, `動かせる物 ${n} 個（9）`);
await drag([[b0.cx, b0.cy]], [[b0.cx - 60, b0.cy - 50]]); let q = await box('#tBrake'); ok(near(q.cx, b0.cx - 60) && near(q.cy, b0.cy - 50), 'ブレーキを指で動かせる');
await drag([[q.cx - 15, q.cy], [q.cx + 15, q.cy]], [[q.cx - 21, q.cy], [q.cx + 21, q.cy]]); let r = await box('#tBrake'); ok(near(r.w / q.w, 1.4, 0.06) && near(r.cx, q.cx, 4), `2本の指で大きさ ${(r.w / q.w).toFixed(2)}倍（1.40）`);
await p.evaluate(() => { const e = document.getElementById('layT'); e.value = 40; e.dispatchEvent(new Event('input')); }); r = await box('#tBrake'); ok(near(+r.o, 0.6, 0.01), '透過 40%');
{ const f = await box('#tBrake'), wid = (v) => p.evaluate((v) => { const e = document.getElementById('layW'); e.value = v; e.dispatchEvent(new Event('input')); }, v); await wid(60); const g = await box('#tBrake'); ok(near(g.w / f.w, 0.6, 0.02) && near(g.h, f.h, 1) && near(g.cx, f.cx), `幅だけ 60%（${(g.w / f.w).toFixed(2)}、高さは同じ）`); await wid(130); r = await box('#tBrake'); ok(near(r.w / f.w, 1.3, 0.02) && near(r.h, f.h, 1), '幅 130%'); await shot('width'); }
const a0 = await box('#tAccel'); await drag([[a0.cx, a0.cy]], [[a0.cx + 400, a0.cy + 300]]); const a1 = await box('#tAccel'); ok(a1.x + a1.w <= 751 && a1.y + a1.h <= 343, '画面の外へは出ない'); 
const m0 = await box('#lensT'); await drag([[m0.cx, m0.cy]], [[m0.cx, m0.cy + 40]]); const m1 = await box('#lensT'); ok(near(m1.cy, m0.cy + 40), 'タイムを動かせる');
await p.evaluate(() => { const e = document.getElementById('layK'); e.value = 150; e.dispatchEvent(new Event('input')); }); const m2 = await box('#lensT'); ok(near(m2.w / m0.w, 1.5, 0.02) && near(m2.cx, m1.cx, 25), 'タイムの大きさ 150%');
await shot('moved'); await p.tap('#layOk'); ok(await p.evaluate(() => document.getElementById('menu').classList.contains('open') && !document.getElementById('layEd') && document.body.classList.contains('titling')), '保存すると設定の画面へ戻る');
await load(); await p.evaluate(() => document.getElementById('startBtn').click()); await p.waitForTimeout(800);
let s1 = await box('#tBrake'), s2 = await box('#lensT'); ok(near(s1.cx, r.cx) && near(s1.w, r.w) && near(+s1.o, 0.6, 0.01) && near(s2.cx, m2.cx) && near(s2.w, m2.w), '読み直しても配置が残る'); await shot('drive');
// なぞる
let w = await box('#tSteer'); await drag([[w.cx, w.cy]], [[w.cx + 105, w.cy]], 6, false); ok(await steer() > 0.97, 'なぞる：右いっぱい'); await shot('swipe'); await T('touchEnd', []); ok(await steer() === 0, 'なぞる：離すと中央');
await T('touchStart', [[s1.cx, s1.cy + 20]]); await T('touchMove', [[s1.cx, s1.cy - 30]]); ok(await p.evaluate(() => __game.input.touch.brake > 0.2), '動かしたブレーキが効く'); await T('touchEnd', []);
// 設定のボタンはいつも押せる
const mb = await box('#menuBtn'); await p.touchscreen.tap(mb.cx, mb.cy); await p.waitForTimeout(200); ok(await p.evaluate(() => document.getElementById('menu').classList.contains('open')), '設定のボタンが押せる');
await p.evaluate(() => { document.querySelector('[data-tab=ctl]').click(); const e = document.getElementById('mTouch'); e.value = 'wheel'; e.dispatchEvent(new Event('change')); }); await shot('menu2');
await p.evaluate(() => document.getElementById('mClose').click()); await p.waitForTimeout(400);
w = await box('#tSteer'); const R = w.w * 0.38, at = (d) => [w.cx + R * Math.sin(d * Math.PI / 180), w.cy - R * Math.cos(d * Math.PI / 180)];
const turn = async (from, to) => { await T('touchStart', [at(from)]); for (let i = 1; i <= 12; i++) await T('touchMove', [at(from + (to - from) * i / 12)]); };
await turn(0, 60); let ang = await p.evaluate(() => __game.input.touch.ang); ok(near(ang, 60, 4), `回す：指60°で絵 ${ang.toFixed(0)}°`); ok(await steer() > 0.2 && await steer() < 0.6, `その時の切れ ${(await steer()).toFixed(2)}`); await shot('wheel');
await T('touchEnd', []); await p.waitForTimeout(1200); ok(await steer() === 0 && await p.evaluate(() => __game.input.touch.ang) === 0, '回す：離すと中央へ戻る');
await turn(-90, -230); ok(await steer() < -0.97, '回す：左いっぱいで止まる'); await T('touchEnd', []);
await p.evaluate(() => { const e = document.getElementById('mTurn'); e.value = '180'; e.dispatchEvent(new Event('change')); }); await p.waitForTimeout(1200); await turn(0, 60); const s180 = await steer(); await T('touchEnd', []); ok(s180 < 0.3, `回す量「多め」では同じ動きで切れが小さい ${s180.toFixed(2)}`);
// 走行中の設定から。やめる・元に戻す・方式ごと
await p.evaluate(() => { document.getElementById('menuBtn').click(); document.querySelector('[data-tab=ctl]').click(); document.getElementById('mLay').click(); }); await p.waitForTimeout(700); await shot('edit2');
const x0 = await box('#tSteer'); await drag([[x0.cx, x0.cy]], [[x0.cx + 40, x0.cy - 20]]); ok(near((await box('#tSteer')).cx, x0.cx + 40), '走行中の設定からも動かせる');
await p.evaluate(() => document.getElementById('layNo').click()); ok(near((await box('#tSteer')).cx, x0.cx, 1), '「やめる」で前の配置に戻る');
await p.evaluate(() => { document.getElementById('mLay').click(); document.getElementById('layAll').click(); document.getElementById('layOk').click(); document.getElementById('mClose').click(); }); await p.waitForTimeout(300);
const z = await box('#lensT'), z2 = await box('#tBrake'); ok(near(z.w, m0.w, 1) && near(z.cx, m0.cx, 1) && near(z2.w, b0.w, 1) && +z2.o < 0.3, '「全部元に戻す」で初めの配置');
// 視点は2つ
const vs = []; for (let i = 0; i < 3; i++) { await p.evaluate(() => document.getElementById('tView').click()); await p.waitForTimeout(500); vs.push(await p.evaluate(() => ({ bonnet: 'ボンネット', chase: '後ろから' })[JSON.parse(localStorage['touge.settings']).view])); } ok(new Set(vs).size === 2 && !vs.includes('運転席'), '視点の切り替え ' + vs.join('→'));
ok(!errs.length, 'エラーなし ' + errs.join(' / '));
// Mac でも配置を変えられる（v0.153）。ペースノートとマップの両方を出して、マウスで動かす
const cx = await b.newContext({ viewport: { width: 1280, height: 720 } }), pc = await cx.newPage(); pc.on('pageerror', (e) => { bad++; console.log('NG ERR', e.message); }); await openAll(pc);
await pc.addInitScript(() => { if (!localStorage['touge.settings']) localStorage['touge.settings'] = JSON.stringify({ course: 'asakawa', lensGuide: 'both', v53: true, weather: 'clear', v93: true, timeMode: 'fixed', time: 14, layout: { pace: { x: 30, y: 30, k: 1, t: 0 } } }); });
const go = async () => { await pc.goto('http://localhost:8123/'); await pc.waitForFunction(() => window.__game && document.body.classList.contains('titling'), null, { timeout: 60000 }); await pc.evaluate(() => document.getElementById('startBtn').click()); await pc.waitForTimeout(600); }, B = (q) => pc.evaluate((q) => { const r = document.querySelector(q).getBoundingClientRect(); return { x: r.left, y: r.top, w: r.width, h: r.height, cx: r.left + r.width / 2, cy: r.top + r.height / 2 }; }, q);
await go(); const e0 = await B('#pace'), eT = await B('#lensT'); ok(near(e0.cx, 640) && e0.y >= eT.y + eT.h * 0.8 && e0.y < 80, `Mac：ペースノートは中央上部（${Math.round(e0.y)}px、iPhone の配置とは別）`);
await pc.evaluate(() => { document.getElementById('menuBtn').click(); document.querySelector('[data-tab=ctl]').click(); }); ok(await pc.locator('#mLayRow').isVisible(), 'Mac：配置の項目が出る'); await pc.locator('#mLay').click(); await pc.waitForSelector('#layEd'); await pc.waitForTimeout(700); await pc.screenshot({ path: `${out}_pc.png` });
ok(await pc.locator('#layMode').isHidden(), 'Mac：操作方法は出ない'); const nb = await pc.locator('.layBox:visible').count(); ok(nb === 5, `Mac：動かせる物 ${nb} 個（5）`);
await pc.mouse.move(e0.cx, e0.cy); await pc.mouse.down(); await pc.mouse.move(e0.cx - 100, e0.cy + 60, { steps: 5 }); await pc.mouse.up(); const e1 = await B('#pace'); ok(near(e1.cx, e0.cx - 100) && near(e1.cy, e0.cy + 60), 'Mac：ペースノートをマウスで動かせる');
await pc.evaluate(() => { const e = document.getElementById('layK'); e.value = 130; e.dispatchEvent(new Event('input')); }); const e2 = await B('#pace'); ok(near(e2.w / e1.w, 1.3, 0.02), 'Mac：大きさ 130%');
await pc.keyboard.press('Escape'); await pc.waitForTimeout(500); ok(near((await B('#pace')).cx, e0.cx) && !(await pc.locator('#layEd').count()), 'Mac：Esc でやめる');
await pc.evaluate(() => document.getElementById('mLay').click()); await pc.waitForTimeout(400); await pc.mouse.move(e0.cx, e0.cy); await pc.mouse.down(); await pc.mouse.move(e0.cx + 80, e0.cy + 20, { steps: 5 }); await pc.mouse.up(); await pc.evaluate(() => document.getElementById('layOk').click()); await go(); const e3 = await B('#pace'); ok(near(e3.cx, e0.cx + 80) && near(e3.cy, e0.cy + 20), 'Mac：読み直しても配置が残る');
ok(await pc.evaluate(() => JSON.parse(localStorage['touge.settings']).layout.pace.x === 30), 'iPhone 用の配置は変わらない');
await b.close(); console.log(bad ? `NG ${bad} 件` : '全部OK'); process.exit(bad ? 1 : 0);
