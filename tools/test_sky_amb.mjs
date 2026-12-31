// 空模様を変えた時の環境音と、風の強さの割合（v0.167）。使い方: node tools/test_sky_amb.mjs <コースid> [phone]
import pw from './browser.mjs';
const [course = 'togakushi', phone] = process.argv.slice(2);
const b = await pw.chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
const p = await b.newPage({ viewport: phone ? { width: 844, height: 390 } : { width: 640, height: 360 }, hasTouch: !!phone, isMobile: !!phone }); let bad = 0; const ok = (n, v, m = '') => { console.log(v ? 'OK' : 'NG', n, m); if (!v) bad++; };
p.on('pageerror', (e) => ok('エラーなし', false, e.message));
await p.addInitScript((c) => { localStorage.setItem('touge.settings', JSON.stringify({ course: c })); localStorage.setItem('touge.dev', '1'); }, course);
await p.goto('http://localhost:8123/index.html' + (phone ? '?touch=1' : '')); await p.waitForFunction(() => window.__game?.course?.group && window.__game.sound?.ready, null, { timeout: 40000 }); await p.mouse.click(5, 200); await p.waitForTimeout(800);
const W = await p.evaluate(async () => { const { rollSky } = await import('./js/world/climate.js'), G = __game, L = []; const keep = { ...G.skySt }; for (let k = 0; k < 3000; k++) L.push(rollSky(G.sky || { setSeason() {}, sunTimes: () => ({ sr: 6, ss: 18 }), sunDirection: () => ({ y: 0.5 }) }, G.course, { weather: 'auto' }).wind); G.newSky(keep); return [L.filter((v) => v < 0.15).length, L.filter((v) => v >= 0.15 && v < 0.55).length, L.filter((v) => v >= 0.55).length].map((n) => n / 30); });
ok('風：穏やか・そよ風・強い (%)', W[0] > 50 && W[2] < 18 && W[2] > 3, W.map((v) => v.toFixed(0)).join(' / '));
const lv = () => p.evaluate(async () => { const A = __game.sound.amb, o = {}; for (const k in A.beds) o[k] = +A.beds[k].g.gain.value.toFixed(3); return { o, log: A.log.slice(-3), E: `${A.E.season} 夜${A.E.night} 雨${A.E.wet} 風${A.E.wind}` }; });
const seen = new Set(); for (const s of [{ weather: 'clear', season: 'summer', time: 12, wind: 0.05 }, { weather: 'clear', season: 'summer', time: 12, wind: 0.95 }, { weather: 'rain', season: 'autumn', time: 12, wind: 0.05 }, { weather: 'clear', season: 'autumn', time: 22, wind: 0.05 }]) {
  await p.evaluate((s) => { __game.sound.amb.log.length = 0; __game.newSky({ flow: 24, auto: false, mist: null, ...s }); }, s); await p.waitForTimeout(2600); const r = await lv(); console.log(' ', JSON.stringify(r)); seen.add(JSON.stringify(r.o)); ok('2.6秒で、鳴き声などが新しい空の物になる', r.log.length > 0);
}
ok('4つの空で環境音が全部違う', seen.size === 4);
await p.evaluate(() => { __game.sound.amb.log.length = 0; }); await p.evaluate(() => document.getElementById('tSky').click()); await p.waitForTimeout(2600); const r = await lv(); ok('ボタンでも変わる', r.log.length > 0, JSON.stringify(r));
console.log(bad ? `NG ${bad}件` : '全部OK'); await b.close();
