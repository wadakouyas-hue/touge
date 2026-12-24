// 天気・時刻の確認（v0.53）：抽選の割合、真っ暗にならないこと、路面と気温が変わらないこと、設定の画面、リプレイの空
// 使い方: node tools/test_sky.mjs /tmp/x [phone] [コースid]
import pw from '/opt/node-tools/node_modules/playwright/index.js';
import { openAll } from './garage_open.mjs';
const [out, dev, course = 'venus'] = process.argv.slice(2), phone = dev === 'phone';
const b = await pw.chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
const p = await b.newPage(phone ? { viewport: { width: 844, height: 390 }, hasTouch: true, isMobile: true } : { viewport: { width: 1280, height: 720 } });
let bad = 0; const ok = (n, v, x = '') => { console.log(v ? 'OK' : 'NG', n, x); if (!v) bad++; };
p.on('pageerror', (e) => ok('ページのエラー ' + e.message, false));
p.on('console', (m) => { if (m.type() === 'error' && /shader|THREE/i.test(m.text())) ok('描画のエラー ' + m.text().slice(0, 300), false); });
await openAll(p);
await p.addInitScript((c) => { if (!localStorage.getItem('touge.settings')) localStorage.setItem('touge.settings', JSON.stringify({ course: c, timeSpeed: 1 })); }, course);
await p.goto('http://localhost:8123/index.html');
await p.waitForFunction(() => window.__game?.course?.group, null, { timeout: 40000 });
await p.waitForTimeout(500); await p.screenshot({ path: out + '_title.png' });
ok('開始画面の空', /:\d\d .+・/.test(await p.textContent('#tSky')), await p.textContent('#tSky'));
const st = await p.evaluate(() => {
  const g = window.__game, W = {}, M = {}, T = []; let low = 99, same = 0, prev = '';
  for (let i = 0; i < 1500; i++) {
    g.newSky(); const s = g.skySt; W[s.weather] = (W[s.weather] || 0) + 1; if (s.mist) M[s.mist.kind] = (M[s.mist.kind] || 0) + 1; T.push(s.time);
    const end = Math.min(s.time + s.flow * 600 / 3600, g.sky.sunTimes(-1.5).ss);
    for (const t of [s.time, end]) low = Math.min(low, Math.asin(g.sky.sunDirection(t).y) * 180 / Math.PI);
  }
  return { W, M, min: Math.min(...T), max: Math.max(...T), low, sun: g.sky.sunTimes(), mu: g.course.surfCache.asphalt?.mu, weather: g.course.weather, amb: g.car.ambient, wet: g.car.wet };
});
console.log(JSON.stringify(st));
ok('4つの天気が出る', ['clear', 'cloudy', 'rain', 'snow'].every((k) => st.W[k] > 100));
ok('太陽の高さは -3度より上', st.low > -3, st.low.toFixed(1));
ok('路面は晴れのまま・気温22', st.weather === 'clear' && st.amb === 22 && !st.wet);
await p.click('#tSky'); await p.waitForTimeout(300); await p.screenshot({ path: out + '_menu.png' });
await p.selectOption('#mTimeMode', 'fixed'); await p.selectOption('#mWeather', 'snow');
await p.evaluate(() => { const e = document.getElementById('mTime'); e.value = 22; e.dispatchEvent(new Event('input')); });
await p.waitForTimeout(300); await p.screenshot({ path: out + '_menu2.png' });
const f = await p.evaluate(() => ({ ...window.__game.skySt }));
ok('自分で選ぶ：22時・雪', f.weather === 'snow' && Math.abs(f.time - 22) < 0.01 && !f.auto);
await p.click('#mClose'); await p.click('#startBtn');
// 走り始めてからの時計とリプレイ
const r = await p.evaluate(async () => {
  const g = window.__game, w = (ms) => new Promise((r) => setTimeout(r, ms));
  await w(300); const t0 = g.sky.time; await w(600); const t1 = g.sky.time;
  g.ta.state = 'running'; g.ta.time = 120; await w(400); const t2 = g.sky.time; const mu = g.course.weather; g.ta.reset();
  g.newSky(); return { t0, t1, d: (t2 - t1) * 60, mu };
});
ok('計測が始まるまで時計は止まる', r.t0 === r.t1); ok('2分で約20分進む', r.d > 19 && r.d < 22, r.d.toFixed(1)); ok('雪でも路面は晴れと同じ', r.mu === 'clear');
await p.waitForTimeout(500); await p.screenshot({ path: out + '_run.png' });
// リプレイは、走った時の空になる
await p.selectOption('#mWeather', 'auto', { force: true }).catch(() => {});
const q = await p.evaluate(async () => {
  const g = window.__game, T = g.ta, C = T.course, w = (ms) => new Promise((r) => setTimeout(r, ms));
  g.newSky({ weather: 'rain', time: 9, flow: 10, auto: false, mist: null }); T.reset(); await w(200); T.state = 'running'; await w(1500);
  T.lastS = T.sFinish - 1; const real = C.runS; C.runS = () => T.sFinish + 1; T.update(0, g.car, { s: 0, d: 0 }); C.runS = real;
  for (let i = 0; i < 40 && !g.lastRep; i++) await w(300);
  g.newSky({ weather: 'clear', time: 15, flow: 10, auto: false, mist: null }); g.startReplay('last'); await w(700);
  const a = { w: g.sky.weather, t: g.sky.time, on: !!g.player }; document.getElementById('rpExit').click(); await w(300); return { ...a, off: !g.player };
});
ok('リプレイの空は走った時と同じ', q.on && q.off && q.w === 'rain' && q.t > 8.99 && q.t < 9.1, JSON.stringify(q));
console.log(bad ? `${bad} 件 NG` : '全部OK'); await b.close();
