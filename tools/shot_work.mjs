// 工事現場・除雪車を撮る：node tools/shot_work.mjs <保存先> <コース> '[{"k":"work","n":0,"u":-20,"o":-3,"h":1.6,"look":10,"lo":2,"time":14}]' [phone]
//   n = 候補の番号、カメラ = 始まりから道に沿って u m・道の端から外へ o m・高さ h、look・lo = 見る所。描く命令と面の数、作る時間も出す
import pw from './browser.mjs';
const [out, course, list, phone] = process.argv.slice(2), b = await pw.chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
const p = await b.newPage(phone ? { viewport: { width: 844, height: 390 }, hasTouch: true, isMobile: true } : { viewport: { width: 1280, height: 720 } }); p.on('pageerror', (e) => console.log('エラー', e.message)); p.on('console', (m) => m.type() === 'error' && !/404/.test(m.text()) && console.log(m.text().slice(0, 400)));
await p.addInitScript((c) => localStorage.setItem('touge.settings', JSON.stringify({ course: c })), course);
await p.goto(`http://localhost:8123/index.html${phone ? '?touch=1' : ''}`); await p.waitForFunction(() => window.__game?.course?.group, null, { timeout: 40000 });
for (const [k, q] of JSON.parse(list).entries()) {
  const r = await p.evaluate(async (q) => {
    const g = window.__game, R = g.roadwork, c = g.course, t0 = performance.now(); g.setSky({ weather: 'clear', time: q.time ?? 14, flow: 0, auto: false, mist: null, season: q.k === 'plow' ? 'winter' : q.season || 'summer', show: { work: { k: q.k, n: q.n || 0 } } }); const ms = performance.now() - t0;
    if (!R.key) return '置ける場所なし'; g.stopLoop = true; const V = (u, o, h) => { const m = R.spot(u, o), e = m.elements; return [e[12], e[13] + h, e[14]]; };
    await new Promise((r) => setTimeout(r, 300)); const cam = g.camera; cam.fov = q.fov || 60; cam.updateProjectionMatrix(); window.__shot = () => { cam.position.set(...V(q.u, q.o, q.h ?? 1.6)); cam.lookAt(...V(q.look ?? q.u + 20, q.lo ?? 1.5, q.lh ?? 1)); cam.updateMatrixWorld(); c.detailAt = null; c.updateDetail?.(cam); R.update(0.016, cam.position, g.sky.darkness); g.renderer.render(g.scene, cam); }; window.__shot();
    const i = g.renderer.info.render, w = [i.calls, i.triangles]; R.g.visible = false; g.renderer.render(g.scene, cam); const v = [i.calls, i.triangles]; window.__shot(); const url = g.renderer.domElement.toDataURL('image/jpeg', 0.92); return JSON.stringify({ spots: c.workSpots.length, at: Math.round(c.s[R.i] - c.s[c.startIdx]), side: R.sd ? '右' : '左', ms: +ms.toFixed(1), calls: w[0] - v[0], tris: w[1] - v[1] }) + '|' + url;
  }, q);
  const [t, url] = r.split('|'); console.log(k, t); if (url) (await import('fs')).writeFileSync(`${out}_${k}.jpg`, Buffer.from(url.split(',')[1], 'base64'));
}
await b.close();
