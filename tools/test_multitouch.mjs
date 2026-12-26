// iPhone の画面で、ペダルとハンドルに指を置いたまま、別の指でボタンを押せるか（v0.97）：node tools/test_multitouch.mjs [画像の保存先] [port]
//   指の動きは CDP（ブラウザの操作口）から何本でも送れる。クリックは、本物の iPhone と同じくほかの指がある間は出ない
import pw from './browser.mjs'; const { chromium, devices } = pw;
const out = process.argv[2], port = process.argv[3] || 8123; let ng = 0; const ok = (c, m) => { if (!c) ng++; console.log(c ? 'OK ' : 'NG ', m); };
const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
const ctx = await b.newContext({ ...devices['iPhone 13 landscape'] }), p = await ctx.newPage(), cdp = await ctx.newCDPSession(p);
p.on('pageerror', (e) => { ng++; console.log('エラー', e.message); });
await p.addInitScript(() => { localStorage.setItem('touge.settings', JSON.stringify({ course: 'gunsai_b', v53: true, weather: 'clear', v93: true, timeMode: 'fixed', time: 14 })); window.__full = 0; Element.prototype.requestFullscreen = function () { window.__full++; window.__act = navigator.userActivation?.isActive; return Promise.resolve(); }; });
await p.goto(`http://localhost:${port}/index.html?touch=1`); await p.waitForFunction(() => window.__game?.course?.group, null, { timeout: 40000 });
const at = (s) => p.evaluate((q) => { const r = document.querySelector(q).getBoundingClientRect(); return { x: r.left + r.width / 2, y: r.top + r.height / 2, w: r.width, h: r.height }; }, s);
const send = (type, pts) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: pts.map((t) => ({ x: t.x, y: t.y, id: t.id })) });
// 開始画面の全画面ボタン（指1本）
const full = () => p.evaluate(() => window.__full);
if (await p.$('#tFullT')) { if (out) await p.screenshot({ path: `${out}_title.png` }); await p.tap('#tFullT'); await p.waitForTimeout(200); ok(await full() === 1, '開始画面の全画面ボタン（1回だけ動く）'); }
await p.tap('#startBtn'); await p.waitForTimeout(2000);
const st = () => p.evaluate(() => { const g = window.__game, t = g.input.touch; return { s: g.car.sMode, view: JSON.parse(localStorage.getItem('touge.settings')).view || 'bonnet', thr: t.throttle, steer: t.steer, menu: !document.getElementById('menu').hidden && document.getElementById('menu').getClientRects().length > 0 }; });
const A = await at('#tAccel'), S = await at('#tSteer');
const gas = { x: A.x, y: A.y - A.h * 0.2, id: 1 }, hand = { x: S.x + S.w * 0.2, y: S.y, id: 2 };
await send('touchStart', [{ x: A.x, y: A.y + A.h * 0.3, id: 1 }]); await send('touchMove', [gas]);
await send('touchStart', [gas, { x: S.x, y: S.y, id: 2 }]); await send('touchMove', [gas, hand]); await p.waitForTimeout(500);
let a = await st(); console.log('   ペダルとハンドルに指を置いた所:', JSON.stringify(a)); ok(a.thr > 0.2, 'アクセルが入っている');
// 3本目の指で押す。off = ボタンの端から外れた量（押しそこないの確認）
const push = async (sel, dx = 0, dy = 0) => { const c = await at(sel), t = { x: c.x + dx, y: c.y + dy, id: 3 }; await send('touchStart', [gas, hand, t]); await p.waitForTimeout(80); const down = await p.$eval(sel, (e) => e.classList.contains('down')); await send('touchEnd', [t]); await p.waitForTimeout(350); return down; };
const keep = async (q, m) => { const r = await st(); ok(Math.abs(r.thr - q.thr) < 0.02 && Math.abs(r.steer - q.steer) < 0.05, `${m}、アクセルとハンドルはそのまま（${r.thr?.toFixed(2)}・${r.steer?.toFixed(2)}）`); return r; };
const lit = await push('#sBtn'); let q = await st(); ok(q.s && lit, 'S MODE：運転中に押すとオン（押している間は明るくなる）'); await keep(a, 'S MODE の後も');
if (out) await p.screenshot({ path: `${out}_run.png` });
const sb = await at('#sBtn'); await push('#sBtn', -sb.w / 2 - 8, 0); q = await st(); ok(!q.s, 'S MODE：少し外れても反応して、オフ');
const v0 = q.view; await push('#tView'); q = await st(); ok(q.view !== v0, `視点：運転中に変わる（${v0} → ${q.view}）`); await push('#tView'); q = await st(); ok(q.view === v0, '視点：もう一度で戻る（2回分動かない）'); await keep(a, '視点の後も');
const f0 = await full(); await push('#tFull'); ok(await full() === f0 + 1 && await p.evaluate(() => window.__act), '全画面：運転中に1回動き、端末の許可の条件も満たす');
// サイドブレーキ（v0.125）：押している間だけ効き、指がずれても効いたまま、離すと必ず戻る
const hb = () => p.evaluate(() => { const g = window.__game; return [g.input.touch.handbrake, g.car.input.handbrake]; }), H = await at('#tHand');
await send('touchStart', [gas, hand, { x: H.x, y: H.y, id: 3 }]); await p.waitForTimeout(250); ok((await hb()).join() === '1,1', 'サイドブレーキ：運転中に押すと効く'); if (out) await p.screenshot({ path: `${out}_hand.png` });
await send('touchMove', [gas, hand, { x: H.x - 80, y: H.y + 30, id: 3 }]); await p.waitForTimeout(150); ok((await hb())[1] === 1, 'サイドブレーキ：指がずれても効いたまま'); await keep(a, 'サイドブレーキの間も');
await send('touchEnd', [{ x: H.x - 80, y: H.y + 30, id: 3 }]); await p.waitForTimeout(250); ok((await hb()).join() === '0,0', 'サイドブレーキ：離すと戻る');
await send('touchStart', [gas, hand, { x: H.x, y: H.y, id: 3 }]); await p.waitForTimeout(100); await p.evaluate(() => window.__game.input.touch.release()); await p.waitForTimeout(200); ok((await hb()).join() === '0,0', 'サイドブレーキ：別のアプリへ移ると解除');
await send('touchEnd', []); await p.waitForTimeout(100); await send('touchStart', [{ x: A.x, y: A.y + A.h * 0.3, id: 1 }]); await send('touchMove', [gas]); await send('touchStart', [gas, { x: S.x, y: S.y, id: 2 }]); await send('touchMove', [gas, hand]); await p.waitForTimeout(300);
await push('#tReset'); await p.waitForTimeout(400); await keep(a, '道に戻すの後も');
await push('#menuBtn'); q = await st(); ok(q.menu, '設定（≡）：運転中に開く'); await send('touchEnd', []); await p.waitForTimeout(300);
await b.close(); console.log(ng ? `NG ${ng}件` : '全部OK'); process.exit(ng ? 1 : 0);
