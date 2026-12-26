// iPhone で別のアプリ（縦の画面）から戻った時に、ペダルとハンドルが残るか（v0.108）：node tools/test_return.mjs [port]
//   本物の iPhone で起きうる順番のずれを再現する：画面の数値だけ先に横へ変わり、並びはまだ縦、その後の知らせは来ない
import pw from './browser.mjs'; const { chromium, devices } = pw, port = process.argv[2] || 8123; let ng = 0; const ok = (c, m) => { if (!c) ng++; console.log(c ? 'OK ' : 'NG ', m); };
const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
for (const saved of [false, true]) for (const mode of ['swipe', 'tilt']) {
  const ctx = await b.newContext({ ...devices['iPhone 13 landscape'] }), p = await ctx.newPage(), name = `${saved ? '配置を変えた' : '元の配置'}・${mode}`; p.on('pageerror', (e) => { ng++; console.log('エラー', e.message); });
  await p.addInitScript(([sv, m]) => {
    const L = { x: -3, y: -4, k: 1.2, t: 0.5 }; localStorage.setItem('touge.settings', JSON.stringify({ course: 'gunsai_b', v53: true, weather: 'clear', v93: true, timeMode: 'fixed', time: 14, touchVer: 2, touchSteer: m, layout: sv ? { accel: L, brake: L, 'tilt.accel': L, 'tilt.brake': { ...L, x: 4 }, [m + '.steer']: { x: 3, y: -3, k: 1.1, t: 0.5 } } : undefined }));
    window.__mute = false; for (const e of ['resize', 'orientationchange']) { addEventListener(e, (x) => { if (window.__mute && x.isTrusted) x.stopImmediatePropagation(); }, true); visualViewport.addEventListener(e, (x) => { if (window.__mute && x.isTrusted) x.stopImmediatePropagation(); }, true); }
  }, [saved, mode]);
  await p.goto(`http://localhost:${port}/index.html?touch=1`); await p.waitForFunction(() => window.__game?.course?.group, null, { timeout: 40000 }); await p.tap('#startBtn'); await p.waitForTimeout(600);
  const at = () => p.evaluate(() => ['#tAccel', '#tBrake', '#tSteer'].map((q) => { const r = document.querySelector(q).getBoundingClientRect(); return [r.left, r.top, r.right, r.bottom].map(Math.round); })), a = await at(), V = p.viewportSize(), wh = await p.evaluate(() => [innerWidth, innerHeight]);
  await p.evaluate(() => { __game.input.touch.throttle = 1; });
  await p.setViewportSize({ width: 390, height: 664 }); await p.waitForTimeout(300);
  await p.evaluate(([w, h]) => { // 数値だけ先に横になり、知らせが1回来る
    window.__mute = true; for (const [k, v] of [['innerWidth', w], ['innerHeight', h]]) Object.defineProperty(window, k, { configurable: true, get: () => v }); dispatchEvent(new Event('resize'));
  }, wh);
  await p.setViewportSize(V); await p.evaluate(() => { document.dispatchEvent(new Event('visibilitychange')); }); await p.waitForTimeout(1600);
  const c = await at(), d = Math.max(...a.flat().map((v, i) => Math.abs(v - c.flat()[i]))); ok(d <= 2, `${name}：元の場所に戻る（ずれ ${d}px、アクセル ${a[0]} → ${c[0]}）`);
  ok(await p.evaluate(() => __game.input.touch.throttle === 0), `${name}：踏んだままにならない`);
  const g = await p.evaluate(() => { const q = document.querySelector('#game canvas').getBoundingClientRect(); return [Math.round(q.width), Math.round(q.height)]; }); ok(g[0] === wh[0] && g[1] === wh[1], `${name}：絵の大きさ ${g}`);
  // 何かの理由で外へ出たまま残っても、1秒ほどで戻る
  await p.evaluate(() => { for (const q of ['#tAccel', '#tBrake']) document.querySelector(q).style.translate = '0vw -85vh'; }); await p.waitForTimeout(1500); const e = await at(); ok(Math.max(...a.flat().map((v, i) => Math.abs(v - e.flat()[i]))) <= 2, `${name}：外へ出ても自分で戻る`);
  await ctx.close();
}
await b.close(); console.log(ng ? `NG ${ng}件` : '全部OK'); process.exit(ng ? 1 : 0);
