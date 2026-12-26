// 景色の一場面を撮り、図鑑に載るかも確かめる：node tools/shot_sights.mjs <保存先> <コース> '[{"k":"rainbow","m":1300},…]' [phone]
//   k = js/world/sights.js の名前、m = 測点（鯉のぼり・どんど焼きは空き地の番号 n）、t = 時刻、w = 天気、sec = 始まってからの秒、seed、up = 見上げる角度
import pw from './browser.mjs';
const [out, course, list, phone] = process.argv.slice(2), b = await pw.chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
const p = await b.newPage(phone ? { viewport: { width: 844, height: 390 }, hasTouch: true, isMobile: true } : { viewport: { width: 1280, height: 720 } }); p.on('pageerror', (e) => console.log('エラー', e.message)); p.on('console', (m) => m.type() === 'error' && !/404/.test(m.text()) && console.log(m.text().slice(0, 600))); p.on('response', (r) => r.status() === 404 && console.log('404', r.url()));
await p.addInitScript((c) => localStorage.setItem('touge.settings', JSON.stringify({ course: c })), course);
await p.goto(`http://localhost:8123/index.html${phone ? '?touch=1' : ''}`); await p.waitForFunction(() => window.__game?.course?.group, null, { timeout: 40000 }); await p.click('#startBtn');
// 名前 → [季節, 天気, 時刻]
const DEF = { rainbow: ['summer', 'rain', 16.6], halo: ['summer', 'clear', 9], ladder: ['autumn', 'cloudy', 15.2], contrail: ['summer', 'clear', 10], milky: ['summer', 'clear', 21.5], iss: ['summer', 'clear', 19.7], bolt: ['summer', 'cloudy', 20], pillar: ['winter', 'clear', 16.95], balloon: ['spring', 'clear', 6.4], para: ['summer', 'clear', 11], sakura: ['spring', 'clear', 11], leaf: ['autumn', 'clear', 13], kaza: ['winter', 'clear', 12], dust: ['winter', 'clear', 7.8], koi: ['spring', 'clear', 10], dondo: ['winter', 'clear', 17.8] };
for (const [i, q] of JSON.parse(list).entries()) {
  const [season, w, t] = DEF[q.k];
  const r = await p.evaluate(async ({ q, season, w, t }) => {
    const g = window.__game, c = g.course, S = g.sights; const st = { weather: q.w || w, time: q.t ?? t, flow: 0, auto: false, mist: null, season: q.season || season, show: { sights: { k: [q.k], seed: q.seed ?? 5 } } };
    g.setSky(st); S.set(st.show.sights); g.wild.left = 1e9; g.wild.list = []; g.setView('bonnet'); const near = q.k === 'koi' || q.k === 'dondo'; let L = c.workSpots, i = near ? (L.length ? L[(q.n || 0) % L.length][0] - (q.back ?? 6) : -1) : c.idxAtS(c.sOfPt(q.m ?? 1500)); if (i < 0) return '空き地なし';
    const place = (yaw) => { g.car.place(c.px[i], c.pz[i], yaw); g.car.input.brake = 1; }; place(c.yawAt(i)); await new Promise((r) => setTimeout(r, 500));
    let yaw = c.yawAt(i) - (q.yaw || 0) * Math.PI / 180; const o = S.on[q.k]; if (!o) return '作られていない'; S.met.clear(); // 見える向きへ車を向ける
    if (o.sky && q.yaw === undefined) { const a = o.g.material.uniforms.az.value; yaw = a + Math.PI + (q.off || 0); if (q.m === undefined) { let best = 9; for (let j = c.startIdx; j < c.n - 9; j += 30) { let up = 0; for (let m = 30; m < 2500; m *= 1.4) { const H = c.heightAt(c.px[j] + Math.sin(a) * m, c.pz[j] + Math.cos(a) * m, null, c.py[j]); if (H) up = Math.max(up, (H.h - c.py[j]) / m); } if (c.kind[j] === 0 && up < best) { best = up; i = j; } } } } place(yaw); q.sec && (window.__sec = q.sec);
    const u = S.update.bind(S); S.update = (x) => { S.last = { ...x, sec: q.sec ?? 60, meet: (id) => { window.__met = id; } }; u({ ...S.last, meet: null }); }; window.__met = null; window.__undo = () => { S.update = u; }; g.up = q.up; await new Promise((r) => setTimeout(r, 1500)); return JSON.stringify({ el: g.sky.sunElev?.toFixed(1), dark: g.sky.darkness.toFixed(2), vis: o.g.visible });
  }, { q, season, w, t });
  await p.waitForTimeout(q.wait ?? 2200); await p.evaluate(() => { for (const e of document.querySelectorAll('#msg,.msg')) e.style.display = 'none'; }); await p.screenshot({ path: `${out}_${q.k}${i}.png` });
  console.log(i, q.k, r, '図鑑:', await p.evaluate(() => { const S = window.__game.sights; window.__undo?.(); for (let i = 0; i < 50; i++) S.update({ ...S.last, dt: 0.1 }); return window.__met; }));
}
await b.close();
