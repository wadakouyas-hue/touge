// 天気・時刻の確認（v0.53）：抽選の割合、季節、5分で2時間、路面と気温が変わらないこと、設定の画面、リプレイの空
// 使い方: node tools/test_sky.mjs /tmp/x [phone] [コースid]
import pw from './browser.mjs';
import { openAll } from './garage_open.mjs';
const [out, dev, course = 'venus'] = process.argv.slice(2), phone = dev === 'phone';
const b = await pw.chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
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
  const g = window.__game, W = {}, N = {}, X = {}; let same = 0, prev = '', night = 0; const n = 4000;
  for (let i = 0; i < n; i++) {
    g.newSky(); const s = g.skySt; W[s.weather] = (W[s.weather] || 0) + 1 / n * 100; N[s.season] = (N[s.season] || 0) + 1 / n * 100; X[s.season + s.weather] = 1; same += s.season === prev; prev = s.season;
    if (Math.asin(g.sky.sunDirection(s.time).y) * 180 / Math.PI < -8) night += 1 / n * 100;
  }
  return { W, N, X: Object.keys(X), night, same, flow: g.skySt.flow, weather: g.course.weather, amb: g.car.ambient, wet: g.car.wet };
});
console.log(JSON.stringify(st));
ok('4つの季節がほぼ同じ割合', Object.values(st.N).length === 4 && Object.values(st.N).every((v) => Math.abs(v - 25) < 3)); ok('雨と雪がどちらも約6%', Math.abs(st.W.rain - 6) < 1.6 && Math.abs(st.W.snow - 6) < 1.6);
ok('雪は冬だけ・雨は冬以外', !st.X.includes('winterrain') && !['spring', 'summer', 'autumn'].some((k) => st.X.includes(k + 'snow'))); ok('夜も出る', st.night > 8 && st.night < 22, st.night.toFixed(1) + '%'); ok('時間の流れ 24倍', st.flow === 24);
ok('路面は晴れのまま・気温22', st.weather === 'clear' && st.amb === 22 && !st.wet);
await p.click('#tSky'); await p.waitForTimeout(300); await p.screenshot({ path: out + '_menu.png' });
ok('時刻と時間の流れの設定が無い', await p.evaluate(() => !document.querySelector('#mTimeMode, #mTime, #mFlow')));
await p.selectOption('#mWeather', 'snow'); await p.waitForTimeout(300); await p.screenshot({ path: out + '_menu2.png' });
const f = await p.evaluate(() => ({ ...window.__game.skySt })); ok('雪を選ぶと冬', f.weather === 'snow' && f.season === 'winter');
await p.click('#mClose'); await p.click('#startBtn');
// 走り始めてからの時計とリプレイ
const r = await p.evaluate(async () => {
  const g = window.__game, w = (ms) => new Promise((r) => setTimeout(r, ms));
  await w(300); const t0 = g.sky.time; await w(600); const t1 = g.sky.time;
  g.ta.state = 'running'; g.ta.time = 120; await w(400); const t2 = g.sky.time; const mu = g.course.weather; g.ta.reset();
  g.newSky(); return { t0, t1, d: (t2 - t1) * 60, mu };
});
ok('計測が始まるまで時計は止まる', r.t0 === r.t1); ok('2分で約48分進む（5分で2時間）', r.d > 46 && r.d < 52, r.d.toFixed(1)); ok('雪でも路面は晴れと同じ', r.mu === 'clear');
await p.waitForTimeout(500); await p.screenshot({ path: out + '_run.png' });
// リプレイは、走った時の空になる
await p.selectOption('#mWeather', 'auto', { force: true }).catch(() => {});
const q = await p.evaluate(async () => {
  const g = window.__game, T = g.ta, C = T.course, w = (ms) => new Promise((r) => setTimeout(r, ms));
  g.newSky({ weather: 'rain', season: 'autumn', time: 9, flow: 24, auto: false, mist: null }); T.reset(); await w(200); T.state = 'running'; await w(1500);
  T.lastS = T.sFinish - 1; const real = C.runS; C.runS = () => T.sFinish + 1; T.update(0, g.car, { s: 0, d: 0 }); C.runS = real;
  for (let i = 0; i < 40 && !g.lastRep; i++) await w(300);
  g.newSky({ weather: 'clear', season: 'spring', time: 15, flow: 10, auto: false, mist: null }); g.startReplay('last'); await w(700);
  const a = { s: g.sky.season, w: g.sky.weather, t: g.sky.time, on: !!g.player }; document.getElementById('rpExit').click(); await w(300); return { ...a, off: !g.player };
});
ok('リプレイの空は走った時と同じ', q.on && q.off && q.w === 'rain' && q.s === 'autumn' && q.t > 8.99 && q.t < 9.1, JSON.stringify(q));
console.log(bad ? `${bad} 件 NG` : '全部OK'); await b.close();
