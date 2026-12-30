// 新しい走行画面の絵： node tools/shot_lens.mjs <保存先> '[{"car":"ep3","course":"venus","m":3000,"kmh":70,"in":{"throttle":1},"set":{}}]' [phone]（要 http.server 8123）
import pw from './browser.mjs';
import { openAll } from './garage_open.mjs';
const { chromium, devices } = pw, [, , out = '/tmp/lens', list = '[{}]', dev] = process.argv, phone = dev === 'phone';
const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--autoplay-policy=no-user-gesture-required'] });
for (const [n, o] of JSON.parse(list).entries()) {
  const ctx = await b.newContext(phone ? devices['iPhone 13 landscape'] : { viewport: { width: 1280, height: 760 } }), p = await ctx.newPage(); p.on('pageerror', (e) => console.log('ERR', e.message)); await openAll(p);
  const st = { car: o.car || 'ep3', course: o.course || 'asakawa', view: 'chase', touchVer: 2, v53: true, v8: true, v93: true, weather: o.weather || 'clear', timeMode: 'fixed', time: 13, rival: 'crx', v147: true, v1471: true, meter: 'lens', ...o.set };
  await p.addInitScript((v) => { localStorage['touge.settings'] = JSON.stringify(v); sessionStorage['touge.mode'] = JSON.stringify({ c: v.course, rev: !!v.reverse, lv: 2 }); }, st);
  await p.goto('http://localhost:8123/' + (phone ? '?touch=1' : '')); await p.waitForFunction(() => window.__game && document.body.classList.contains('titling'), null, { timeout: 60000 });
  await p.evaluate(() => document.getElementById('startBtn').click()); await p.waitForTimeout(400);
  const r = await p.evaluate(async (o) => {
    const G = __game, C = G.course, c = G.car, d = C.reverse ? -1 : 1, i = C.loop || C.pads ? C.spawnIdx + d * 20 : C.stationIdx[Math.round((o.m || 1000) / 100)] , j = Math.min(C.n - 2, i);
    const yaw = Math.atan2(-(C.px[j + d] - C.px[j]) * 1, -(C.pz[j + d] - C.pz[j])); const v = (o.kmh || 60) / 3.6;
    if (!C.pads) c.place(C.px[j], C.pz[j], yaw); c.gear = Math.min(c.spec.gears.length - 1, o.gear || 4); c.vel.set(-Math.sin(yaw) * v, 0, -Math.cos(yaw) * v); for (const w of c.wheels) w.omega = v / (w.radius || 0.3);
    if (G.input.touch) Object.assign(G.input.touch, o.in || {}); if (o.start) { c.vel.set(0, 0, 0); G.restart?.(); } if (o.none) G.meter.met = { id: null, list: [], paint() {} }; for (const id of o.met || []) G.meet(id); await new Promise((r) => setTimeout(r, o.wait || 2500)); return [Math.round(c.speed * 3.6), Math.round(c.rpm), c.gearLabel, G.meter.vmax, G.meter.max, 'steer ' + c.wheels[0].steer.toFixed(2), 'stop ' + (G.ta?.state ?? '')];
  }, o); console.log(n, r.join(' ')); await p.screenshot({ path: `${out}_${n}.png` }); await ctx.close();
}
await b.close();
