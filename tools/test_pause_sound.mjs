// 走行中に止めた時（設定画面）の音の大きさ（v0.163）。使い方: node tools/test_pause_sound.mjs <コース> [port] [phone]
//   雨の中を走っている状態 → 設定を開いて12秒 → 閉じる。止めている間に、音が走行中より大きくならず、だんだん大きくもならないこと
import pw from './browser.mjs';
const [course = 'togakushi', port = '8123', phone] = process.argv.slice(2);
const b = await pw.chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--autoplay-policy=no-user-gesture-required'] });
const p = await b.newPage({ viewport: phone ? { width: 844, height: 390 } : { width: 640, height: 360 }, hasTouch: !!phone, isMobile: !!phone }); let bad = 0; const ng = (t) => { bad++; console.log('NG', t); };
p.on('pageerror', (e) => ng(e.message));
await p.addInitScript((c) => { localStorage.setItem('touge.settings', JSON.stringify({ course: c, timeMode: 'fixed', v93: true, time: 14, weather: 'rain', season: 'summer' })); localStorage.setItem('touge.dev', '1'); }, course);
await p.goto(`http://localhost:${port}/index.html` + (phone ? '?touch=1' : '')); await p.waitForFunction(() => window.__game?.course?.group && window.__game.sound?.ready, null, { timeout: 40000 });
await p.mouse.click(5, 200); await p.evaluate(() => { __game.sound.amb.pick = () => {}; const S = __game.sound, mk = (n) => { const a = S.ctx.createAnalyser(); a.fftSize = 32768; n.connect(a); return a; }; window.A = { amb: mk(S.amb.out), rain: mk(S.rainG), all: mk(S.master) };
  window.dB = () => { const o = {}, x = new Float32Array(32768); for (const k in A) { A[k].getFloatTimeDomainData(x); let e = 0; for (const v of x) e += v * v; o[k] = +(10 * Math.log10(e / x.length + 1e-12)).toFixed(1); } return o; }; });
await p.evaluate(() => document.getElementById('startBtn').click()); await p.waitForTimeout(1000);
await p.evaluate(() => Object.defineProperty(__game.sky, 'weather', { get: () => 'rain', set() {} })); const st = await p.evaluate(() => ({ w: __game.sky?.weather, sp: __game.car.speed })); console.log(JSON.stringify(st));
await p.keyboard.down('ArrowUp'); await p.waitForTimeout(6000); await p.evaluate(() => { const c = __game.car, v = c.vel, h = Math.hypot(v.x, v.z); if (h > 1) v.multiplyScalar(19 / h); }); await p.waitForTimeout(2200);
const run = await p.evaluate(() => ({ ...dB(), v: Math.round(__game.car.speed * 3.6) })); console.log('走行中', JSON.stringify(run));
await p.keyboard.up('ArrowUp'); await p.evaluate(() => document.getElementById('menuBtn').click());
const L = []; for (let i = 0; i < 6; i++) { await p.waitForTimeout(2000); L.push(await p.evaluate(() => ({ ...dB(), open: document.getElementById('menu').classList.contains('open') }))); } for (const r of L) console.log('停止中', JSON.stringify(r));
if (!L[0].open) ng('設定が開いていない'); if (L.some((r) => r.all > run.all)) ng('走行中より大きい'); if (L.slice(1).some((r) => r.rain > run.rain - 6 || r.amb > run.amb + 1)) ng('雨・環境音が小さくなっていない'); if (L[5].all > L[1].all + 3) ng('だんだん大きくなる');
await p.evaluate(() => document.getElementById('mClose').click()); await p.waitForTimeout(3500); const back = await p.evaluate(() => ({ ...dB(), v: Math.round(__game.car.speed * 3.6), open: document.getElementById('menu').classList.contains('open') })); console.log('戻った後', JSON.stringify(back)); if (back.open) ng('閉じない'); else if (back.rain < run.rain - 4) ng('雨の音が戻らない');
console.log(bad ? `NG ${bad}件` : 'OK'); await b.close();
