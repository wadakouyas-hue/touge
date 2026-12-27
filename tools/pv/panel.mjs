// 紹介動画の「チューニング」に重ねる、設定「調整」の画面を撮る：node tools/pv/panel.mjs <文字の保存先>  → panel_1〜4.png（要 http.server 8123）。titles.mjs より先に実行する
import pw from '../browser.mjs';
const [out] = process.argv.slice(2), VAL = [{}, { rideF: -25, rideR: -20 }, { rideF: -25, rideR: -20, springF: 30, springR: 20 }, { rideF: -25, rideR: -20, springF: 30, springR: 20, dampF: 25, dampR: 15, arbF: 20, arbR: 35 }];
const b = await pw.chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] }), p = await b.newPage({ viewport: { width: 900, height: 860 }, deviceScaleFactor: 2 });
await p.addInitScript(() => { localStorage['touge.dev'] = '1'; localStorage['touge.settings'] = JSON.stringify({ course: 'mw_circle_l', car: 'zn8', v53: true, v93: true }); });
await p.goto('http://localhost:8123/index.html'); await p.waitForFunction(() => window.__game?.course?.group && __game.garage, null, { timeout: 60000 });
await p.evaluate(() => { document.getElementById('startBtn').click(); __game.renderer.render = () => {}; }); await p.keyboard.press('Escape'); await p.waitForTimeout(400);
await p.evaluate(() => { document.querySelector('[data-tab="tune"]').click(); document.querySelectorAll('canvas').forEach((c) => (c.style.visibility = 'hidden')); });
for (const [k, v] of VAL.entries()) {
  const box = await p.evaluate((v) => {
    // 上から8本のつまみ = 前後の車高・ばね・減衰・スタビ
    const r = [...document.querySelectorAll('input[type=range]')].filter((e) => e.offsetParent && e.closest('[data-sec="tune"]')).slice(0, 8);
    ['rideF', 'rideR', 'springF', 'springR', 'dampF', 'dampR', 'arbF', 'arbR'].forEach((id, i) => { if (id in v) { r[i].value = v[id]; r[i].dispatchEvent(new Event('input', { bubbles: true })); } });
    const R = [...document.querySelectorAll('input[type=range]')].filter((e) => e.offsetParent && e.closest('[data-sec="tune"]')).slice(0, 8), a = R[0].getBoundingClientRect(), z = R[7].getBoundingClientRect(); return { top: a.top, bottom: z.bottom, n: R.map((e) => [e.min, e.max, e.value].join('/')) };
  }, v);
  await p.waitForTimeout(200); if (!k) console.log(JSON.stringify(box)); await p.screenshot({ path: `${out}/panel_${k + 1}.png`, clip: { x: 393, y: box.top - 57, width: 460, height: box.bottom - box.top + 76 } });
}
await b.close();
