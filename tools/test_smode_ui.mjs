// 画面のSボタンの確認：node tools/test_smode_ui.mjs <保存先> [phone]
import pw from './browser.mjs'; const { chromium, devices } = pw;
const out = process.argv[2], phone = process.argv[3] === 'phone'; let ng = 0; const ok = (c, m) => { if (!c) ng++; console.log(c ? 'OK ' : 'NG ', m); };
const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
const ctx = await b.newContext(phone ? { ...devices['iPhone 13 landscape'] } : { viewport: { width: 1440, height: 810 }, deviceScaleFactor: 2 }), p = await ctx.newPage();
p.on('pageerror', (e) => { ng++; console.log('エラー', e.message); });
await p.addInitScript(() => { if (!localStorage.getItem('touge.settings')) localStorage.setItem('touge.settings', JSON.stringify({ course: 'gunsai_b', v53: true, weather: 'clear', v93: true, timeMode: 'fixed', time: 14 })); });
const load = async () => { await p.goto('http://localhost:8123/index.html'); await p.waitForFunction(() => window.__game?.course?.group, null, { timeout: 40000 }); };
const st = () => p.evaluate(() => ({ s: __game.car.sMode, on: document.getElementById('sBtn').classList.contains('on'), save: JSON.parse(localStorage.getItem('touge.settings')).sMode, sel: document.getElementById('mSmode').value, vis: document.getElementById('sBtn').getClientRects().length > 0 }));
const press = async () => { if (phone) await p.tap('#sBtn'); else await p.click('#sBtn'); await p.waitForTimeout(400); };
await load(); ok(!(await st()).vis, '開始画面では出ない');
if (phone) await p.tap('#startBtn'); else await p.click('#startBtn'); await p.waitForTimeout(2500);
let q = await st(); ok(q.vis && !q.s && !q.on, '走行画面に出て、初めはオフ'); await p.screenshot({ path: `${out}_off.png` });
await press(); q = await st(); ok(q.s && q.on && q.save === true && q.sel === 'on', '押すとオン（設定と保存も）'); await p.screenshot({ path: `${out}_on.png` });
// ほかの表示・ボタンと重なっていないか
const hit = await p.evaluate(() => { const R = (e) => e.getBoundingClientRect(), a = R(document.getElementById('sBtn')), hits = []; for (const s of ['#menuBtn', '#bar', '#meter', '#minimap', '#minimapNear', '#gpanel', '#profile', '#tl', '#tl2', '#tSteer', '#tBrake', '#tAccel', '#touch .tbtns']) { const e = document.querySelector(s); if (!e || !e.getClientRects().length) continue; const r = R(e); if (r.width && a.left < r.right - 1 && a.right > r.left + 1 && a.top < r.bottom - 1 && a.bottom > r.top + 1) hits.push(s); } return hits; });
ok(!hit.length, 'ほかの表示と重ならない ' + hit);
await load(); q = await st(); ok(q.s, '読み直してもオンのまま'); if (phone) await p.tap('#startBtn'); else await p.click('#startBtn'); await p.waitForTimeout(1500);
await press(); ok(!(await st()).s, 'もう一度押すとオフ');
if (!phone) { await p.keyboard.press('KeyF', { delay: 250 }); await p.waitForTimeout(400); ok((await st()).s, 'F キーでオン');
  await p.keyboard.press('Escape', { delay: 250 }); await p.waitForTimeout(600); await p.screenshot({ path: `${out}_menu.png` });
  await p.selectOption('#mSmode', 'off'); ok(!(await st()).s, '設定からオフ'); await p.selectOption('#mShift', 'mt'); q = await st(); ok(q.sel === 'none' && !q.vis, '手動変速の時はボタンが消える'); }
await b.close(); console.log(ng ? `NG ${ng}件` : '全部OK'); process.exit(ng ? 1 : 0);
