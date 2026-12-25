// 灯の見え方を撮る。使い方: node tools/shot_lights.mjs <車id> <コース> <保存先> '[{"m":1300,"time":22,"view":"chase"|"bonnet"|[右,上,後ろ],"brake":1,"kmh":50,"weather":"clear"}]' [phone]
import pw from './browser.mjs';
import { openAll } from './garage_open.mjs';
const [id, course, out, list, phone] = process.argv.slice(2);
const b = await pw.chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
const p = await b.newPage({ viewport: phone ? { width: 844, height: 390 } : { width: 960, height: 540 } });
p.on('pageerror', (e) => console.log('エラー', e.message)); p.on('console', (m) => /error|WebGL/i.test(m.type() + m.text()) && console.log(m.text().slice(0, 400)));
await openAll(p); await p.addInitScript(([c, id]) => { localStorage.setItem('touge.settings', JSON.stringify({ course: c, car: id, view: 'chase' })); }, [course, id]);
await p.goto('http://localhost:8123/index.html' + (phone ? '?touch=1' : ''));
await p.waitForFunction(() => window.__game?.course?.group && window.__game.model.lamp, null, { timeout: 40000 });
await p.evaluate(() => window.__game.model.glbReady); await p.click('#startBtn');
console.log(id, await p.evaluate(() => JSON.stringify([window.__game.car.spec.id, window.__game.model.lamp.front, window.__game.model.lamp.rear])));
await p.addStyleTag({ content: '#hud, #hud *, #message, #msg, #touch { visibility: hidden !important; }' });
for (const [k, q] of JSON.parse(list).entries()) {
  await p.evaluate((q) => {
    const g = window.__game, c = g.course, i = c.idxAtS(c.sOfPt(q.m)), y = c.yawAt(i);
    g.setSky({ weather: q.weather || 'clear', time: q.time ?? 22, flow: 0, auto: false, mist: q.mist || null, season: q.season }); g.car.place(c.px[i], c.pz[i], y);
    if (!g._step) g._step = g.car.step.bind(g.car);
    g.car.step = (dt, a) => { g.car.input.brake = q.brake || 0; }; // 車は止めたまま
    Object.defineProperty(g.car, 'speed', { value: (q.kmh ?? 0) / 3.6, configurable: true, writable: true });
    g.freeCam = Array.isArray(q.view) ? [q.view[0] * Math.cos(y) + q.view[2] * Math.sin(y), q.view[1], -q.view[0] * Math.sin(y) + q.view[2] * Math.cos(y)] : null;
    if (!g.freeCam) { const e = document.getElementById('mView'); e.value = q.view || 'chase'; e.dispatchEvent(new Event('change')); }
  }, q);
  await p.waitForTimeout(q.wait || 2500); console.log(k, await p.evaluate(() => { const g = window.__game, f = (v) => +v.toFixed(2); return JSON.stringify({ on: f(g.lit.on), hi: f(g.lit.hi), stop: f(g.lit.stop), brake: f(g.car.input.brake), I: f(g.headL.intensity) }); })); await p.screenshot({ path: `${out}_${k}.png` });
}
await b.close();
