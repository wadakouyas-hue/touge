// 動物をゲームの中で撮る：node tools/shot_wildlife.mjs <コース> <保存先> '[{"m":3000,"what":"deer","d":18,"time":21}]' [phone]
//   m = 測点、what = zoo.js の id（stag・bear・crow など）、d = 車から先へ何m、time・season、run = 逃げ始めてからの秒、view = bonnet/chase
import pw from './browser.mjs';
const [course, out, list, phone] = process.argv.slice(2), b = await pw.chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
const p = await b.newPage(phone ? { viewport: { width: 844, height: 390 }, hasTouch: true, isMobile: true } : { viewport: { width: 1280, height: 720 } });
p.on('pageerror', (e) => console.log('エラー', e.message));
await p.addInitScript((c) => localStorage.setItem('touge.settings', JSON.stringify({ course: c })), course);
await p.goto(`http://localhost:8123/index.html${phone ? '?touch=1' : ''}`); await p.waitForFunction(() => window.__game?.course?.group, null, { timeout: 40000 }); await p.click('#startBtn');
for (const [k, q] of JSON.parse(list).entries()) {
  const r = await p.evaluate((q) => {
    const g = window.__game, c = g.course, i = c.idxAtS(c.sOfPt(q.m)); g.setSky({ weather: 'clear', time: q.time ?? 13, flow: 0, auto: false, mist: null, season: q.season || 'summer' }); g.setView(q.view || 'bonnet');
    g.car.place(c.px[i], c.pz[i], c.yawAt(i)); const w = g.wild; w.reset(); w.left = 1e9; g.car.input.brake = 1;
    for (let n = 0; n < 60 && !w.list.length; n++) { w.make(q.what, c.nearestRoad(c.px[i], c.pz[i], null, c.py[i]), (q.time ?? 13) > 19 || (q.time ?? 13) < 4, { m: q.d + (n % 20), road: q.road, dash: q.dash || false }); if (q.n && w.list[0]?.n < q.n || q.k !== undefined && w.list[0] && w.list[0].k !== q.k) w.list = []; }
    const e = w.list[0]; if (!e) return 'この場所には置けない'; if (q.run !== undefined) { const t0 = w.t; e.t1 = w.t; const u = w.update; w.update = function () { this.t = t0 + q.run; return null; }; w._u = u; } else if (w._u) { w.update = w._u; }
    if (q.fx) { e.met = 1; g.meet(q.what, () => w.where(e)); } // fx:1 = 出会いの光も出す
    return JSON.stringify({ k: e.k, n: e.n, D: e.D });
  }, q);
  await p.waitForTimeout(1500); await p.screenshot({ path: `${out}_${k}.png` }); console.log(k, q.what, r, await p.evaluate(() => { const g = window.__game; return `${g.wild.ni / 3}面 太陽 ${g.sky.sunElev.toFixed(0)}°`; }));
}
await b.close();
