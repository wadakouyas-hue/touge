// iPhone の発熱対策の確認：開始画面・走行中・30回の設定・設定画面・結果で、1秒に景色を描く回数。リプレイの道ばたのカメラの後に、隠した物が戻るか
//   node tools/test_heat.mjs [画像.png]（要 http.server 8123）
import pw from './browser.mjs'; const { chromium, devices } = pw; let bad = 0;
const ok = (c, t) => { if (!c) bad++; console.log(c ? 'OK ' : 'NG ', t); };
const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
const ctx = await b.newContext({ ...devices['iPhone 13 landscape'], defaultBrowserType: undefined }); const p = await ctx.newPage(); p.on('pageerror', (e) => { bad++; console.log('ERR', e.message); });
await p.addInitScript(() => { if (!localStorage['touge.settings']) localStorage['touge.settings'] = JSON.stringify({ course: 'gunsai_b', touchVer: 2, v53: true, weather: 'clear', v93: true, timeMode: 'fixed', time: 14, view: 'chase' }); });
await p.goto('http://localhost:8123/index.html?touch=1'); await p.waitForFunction('window.__game&&window.__game.course.group', null, { timeout: 60000 });
await p.evaluate(() => { const R = __game.renderer; window.__r = 0; R.render = () => { window.__r++; }; });
const rate = async () => { await p.waitForTimeout(400); return p.evaluate(async () => { const a = __r, t = performance.now(), T0 = document.querySelector('#time').textContent; await new Promise((r) => setTimeout(r, 2000)); return (__r - a) / (performance.now() - t) * 1000; }); };
let r = await rate(); ok(r > 10 && r < 25, `開始画面 ${r.toFixed(0)}回`);
await p.evaluate(() => document.querySelector('#startBtn').click()); r = await rate(); ok(r > 50 && r < 64, `走行中 ${r.toFixed(0)}回`);
await p.evaluate(() => document.querySelector('#menuBtn').click()); r = await rate(); ok(r < 4, `設定画面 ${r.toFixed(1)}回`);
await p.evaluate(() => document.querySelector('[data-tab=view]').click()); if (process.argv[2]) await p.screenshot({ path: process.argv[2] });
await p.selectOption('#mFps', '30'); await p.evaluate(() => document.querySelector('#mClose').click()); r = await rate(); ok(r > 25 && r < 33, `30回の設定 ${r.toFixed(0)}回`);
// 走行：30回でも車の進み方が同じ
const run = (f) => p.evaluate(async (f) => { const S = f; const g = __game, o = g.input.poll.bind(g.input); g.placeAtStart?.(); g.input.poll = (...a) => { const s = o(...a); s.throttle = 1; s.steer = 0; return s; }; const v0 = g.car.speed, t = performance.now(); await new Promise((r) => setTimeout(r, 1500)); const out = [v0, g.car.speed]; g.input.poll = o; return out; }, f);
const v = await run(30); ok(v[1] > v[0] + 2, `30回でも加速する ${v.map((x) => (x * 3.6).toFixed(0)).join('→')} km/h`);
const L = await p.evaluate(() => { const c = __game.course, cam = __game.camera.position, n = () => c.bundles.reduce((a, B) => a + B.parts.filter((q) => !q.tree && q.lim && q.visible).length, 0); c.updateDetail(cam, 16000); const a = n(); c.updateDetail(cam, 16000, 6); const z = n(); c.updateDetail(cam, 16000); return [a, z, n(), c.bundles.reduce((a, B) => a + B.parts.filter((q) => q.lim).length, 0)]; });
ok(L[0] < L[1] && L[2] === L[0], `遠い小物を隠す ${L}`);
console.log(bad ? `NG ${bad}` : '全部 OK'); await b.close(); process.exit(bad ? 1 : 0);
