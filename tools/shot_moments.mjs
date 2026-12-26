// 季節の一場面を撮る：node tools/shot_moments.mjs <保存先> <コース> '[{"m":1300,"kind":"fire","sec":12},…]' [phone]
//   kind = fire 花火・fly ホタル・star 流れ星・sea 雲海、sec = 始まってからの秒、yaw = 右向きの角度、time・season も可。描く命令の回数も出す
import pw from './browser.mjs';
const [out, course, list, phone] = process.argv.slice(2), b = await pw.chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
const p = await b.newPage(phone ? { viewport: { width: 844, height: 390 }, hasTouch: true, isMobile: true } : { viewport: { width: 1280, height: 720 } }); p.on('pageerror', (e) => console.log('エラー', e.message)); p.on('console', (m) => m.type() === 'error' && console.log(m.text().slice(0, 400)));
await p.addInitScript((c) => localStorage.setItem('touge.settings', JSON.stringify({ course: c })), course);
await p.goto(`http://localhost:8123/index.html${phone ? '?touch=1' : ''}`); await p.waitForFunction(() => window.__game?.course?.group, null, { timeout: 40000 }); await p.click('#startBtn');
for (const [k, q] of JSON.parse(list).entries()) {
  const r = await p.evaluate(async (q) => {
    const g = window.__game, c = g.course, M = g.moments, { seaOfClouds } = await import('/js/world/moments.js'), y = c.data.pts.map((v) => v[2]);
    g.setSky({ weather: 'clear', time: q.time ?? { fire: 20, fly: 20.5, star: 21, sea: 6.6 }[q.kind], flow: 0, auto: false, mist: q.kind === 'sea' ? seaOfClouds(Math.min(...y), Math.max(...y)) : null, season: q.season || { sea: 'autumn', star: 'winter' }[q.kind] || 'summer', show: { [q.kind]: 1 } });
    let i = c.idxAtS(c.sOfPt(q.m)); if (q.kind === 'fly') { const L = M.spots(); if (!L.length) return 'ホタルのいる所なし'; i = L.reduce((a, v) => (Math.abs(v[0] - i) < Math.abs(a - i) ? v[0] : a), L[0][0]) - (q.back ?? 14); }
    g.wild.left = 1e9; g.wild.list = []; g.setView('bonnet'); g.car.place(c.px[i], c.pz[i], c.yawAt(i) - (q.yaw || 0) * Math.PI / 180); g.car.input.brake = 1; await new Promise((r) => setTimeout(r, 700));
    M.k = -1; M.t = 0; M.next = 0; M.nextStar = 0; const o = g.renderer.info; for (let t = 0; t < (q.sec || 0); t += 0.05) M.update(0.05, g.skySt.show, g.sky.darkness, true, g.sky.time, g.camera, false, null);
    if (q.kind === 'star') { const R = Math.random; Math.random = () => 0.3; M.nextStar = M.t; M.update(0.02, g.skySt.show, 1, true, 21, g.camera, false, null); M.update(0.4, g.skySt.show, 1, true, 21, g.camera, false, null); Math.random = R; M.update = () => {}; g.moments.star.visible = true; } return JSON.stringify({ dark: g.sky.darkness.toFixed(2), spots: M.spots().length, site: M.site && { d: Math.round(M.site.d), up: M.site.up.toFixed(2) } });
  }, q);
  await p.waitForTimeout(q.kind === 'star' ? 420 : 300); await p.evaluate(() => { for (const e of document.querySelectorAll('#msg,.msg')) e.style.display = 'none'; }); await p.screenshot({ path: `${out}_${k}.png` }); console.log(k, q.kind, r, await p.evaluate(() => { const g = window.__game, r = g.renderer, M = g.moments; return `花火${M.fire.visible} ホタル${M.fly.visible} 流れ星${M.star.visible}`; }));
}
await b.close();
