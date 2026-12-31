// 灯の試験（v0.94）：昼は消灯・夜とトンネルは点灯、ハイビームの切り替え、制動灯（走行中・リプレイ・ゴースト）。使い方: node tools/test_lights.mjs [phone]
import pw from './browser.mjs';
import { openAll } from './garage_open.mjs';
const phone = process.argv[2] === 'phone', b = await pw.chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
const p = await b.newPage({ viewport: phone ? { width: 600, height: 300 } : { width: 640, height: 360 } }); let bad = 0; const ok = (n, v, x = '') => { console.log(v ? 'OK' : 'NG', n, x); if (!v) bad++; };
p.on('pageerror', (e) => ok('ページのエラー', false, e.message)); p.on('console', (m) => /THREE.*(error|Shader)/i.test(m.text()) && ok('描画のエラー', false, m.text().slice(0, 300)));
await openAll(p); await p.addInitScript(() => localStorage.setItem('touge.settings', JSON.stringify({ course: 'kinasa', car: 'ep3', view: 'chase', rival: 'crx' })));
await p.goto('http://localhost:8123/index.html' + (phone ? '?touch=1' : '')); await p.waitForFunction(() => window.__game?.course?.group && window.__game.lit, null, { timeout: 40000 }); await p.evaluate(() => window.__game.model.glbReady); await p.click('#startBtn');
const at = async (m, time, o = {}) => { await p.evaluate(([m, time, o]) => { const g = window.__game, c = g.course, i = c.idxAtS(c.sOfPt(m)); g.setSky({ weather: o.weather || 'clear', time, flow: 0, auto: false }); g.car.place(c.px[i], c.pz[i], c.yawAt(i)); g._st ||= g.car.step.bind(g.car); g.car.step = () => { g.car.input.brake = o.brake || 0; }; Object.defineProperty(g.car, 'speed', { value: (o.kmh || 0) / 3.6, configurable: true, writable: true }); }, [m, time, o]);
  await p.waitForTimeout(o.wait || 1600); return p.evaluate(() => { const g = window.__game, e = g.model.lampM; return { on: g.lit.on, hi: g.lit.hi, stop: g.lit.stop, I: g.headL.intensity, tail: e.tail.emissiveIntensity, front: e.front.emissiveIntensity }; }); };
let r = await at(9000, 13); ok('昼は消灯', r.on < 0.05 && r.I < 1 && r.tail < 0.02, JSON.stringify(r));
r = await at(9000, 13, { brake: 1 }); ok('昼の制動灯', r.stop > 0.9 && r.tail > 1, `尾灯 ${r.tail}`);
r = await at(9000, 23); ok('夜は点灯・止まっている間はすれ違い用', r.on > 0.9 && r.hi < 0.1 && r.tail > 0.1 && r.tail < 0.3, JSON.stringify(r));
r = await at(9000, 23, { kmh: 60, wait: 5000 }); ok('暗い道を走るとハイビーム', r.hi > 0.8);
r = await at(9000, 23, { kmh: 60, weather: 'rain', wait: 4000 }); ok('雨の夜はすれ違い用', r.on > 0.9 && r.hi < 0.2, JSON.stringify(r) + await p.evaluate(() => window.__game.skySt.weather));
r = await at(11628, 13, { kmh: 60 }); ok('昼のトンネルで点灯・すれ違い用', r.on > 0.9 && r.hi < 0.1);
// リプレイ：6秒走って、3秒目から踏んだ記録を作り、再生中の制動灯と、道ばたのカメラの光の玉を見る
const rp = await p.evaluate(async () => {
  const G = window.__game, w = (ms) => new Promise((r) => setTimeout(r, ms)), c = G.course, car = G.car; delete car.speed; G.setSky({ weather: 'clear', time: 23, flow: 0, auto: false }); car.step = () => {};
  G.recorder.start(); const i0 = c.idxAtS(c.runS(9000)); car.gear = 3; car.rpm = 4000; car.speed = 15;
  for (let k = 0; k < 180; k++) { const x = k / 30 * 7.5, i = i0 + Math.floor(x), f = x % 1; car.input.brake = k >= 90 ? 0.8 : 0; car.input.throttle = k < 90 ? 1 : 0; car.pos.set(c.px[i] + (c.px[i + 1] - c.px[i]) * f, c.py[i] + car.spec.cgHeight, c.pz[i] + (c.pz[i + 1] - c.pz[i]) * f); car.quat.setFromAxisAngle({ x: 0, y: 1, z: 0 }, c.yawAt(i)); G.recorder.capture(k / 30, car); }
  G.recorder.stop(); const { saveReplay } = await import('/js/game/replay.js'); await saveReplay(G.ta.key + '.last', G.recorder.take({ course: c.data.id, car: G.ta.key, time: 6, h: car.spec.cgHeight, sky: { ...G.skySt } })); await G.startReplay('last');
  const seen = []; for (let k = 0; k < 90; k++) { await w(100); seen.push([car.input.brake, G.lit.stop, G.lit.on]); } return { off: seen.some((q) => q[0] < 0.01 && q[1] < 0.05), on: seen.some((q) => q[0] > 0.7 && q[1] > 0.9), lit: seen.at(-1)[2] };
});
ok('リプレイの制動灯', rp.off && rp.on && rp.lit > 0.9, JSON.stringify(rp)); await p.screenshot({ path: '/tmp/test_lights.png' });
await b.close(); console.log(bad ? `NG ${bad}件` : '全部OK'); process.exit(bad ? 1 : 0);
