// 車ごとの声（v0.171）が、ゲームの中で無音・誤りなく鳴るか。1台ごとに読み直す。node tools/test_voice_ui.mjs <車id,…> [phone]
import pw from './browser.mjs';
const [cars = 'ep3', ph] = process.argv.slice(2);
const b = await pw.chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] }); let ng = 0;
for (const car of cars.split(',')) {
  const x = await b.newContext(ph ? { viewport: { width: 844, height: 390 }, hasTouch: true, isMobile: true } : { viewport: { width: 640, height: 360 } }), p = await x.newPage(), er = []; p.on('pageerror', (e) => er.push(e.message));
  await p.addInitScript((k) => { localStorage.setItem('touge.settings', JSON.stringify({ course: 'asakawa', car: k, view: 'chase' })); localStorage.setItem('touge.dev', '1'); }, car);
  await p.goto('http://localhost:8123/index.html'); await p.waitForFunction(() => window.__game?.course?.group, null, { timeout: 60000 }); await p.mouse.click(5, 200); await p.waitForFunction(() => window.__game.sound?.ready, null, { timeout: 20000 });
  const r = await p.evaluate(async () => {
    const S = __game.sound, a = S.ctx.createAnalyser(); a.fftSize = 32768; const x = new Float32Array(32768), out = []; S.setAmb(0); let q = [4000, 1]; S.idle = function () { const P = S.engine.parameters, t = S.ctx.currentTime; P.get('rpm').setValueAtTime(q[0], t); P.get('load').setValueAtTime(q[1], t); S.engGain.gain.setValueAtTime(0.3, t); S.bayG.gain.setValueAtTime(0.3 * S.bayK(false), t); };
    const go = async () => { a.disconnect(); S.engGain.connect(a); S.bayG.connect(a); await new Promise((r) => setTimeout(r, 1300)); a.getFloatTimeDomainData(x); out.push(+Math.sqrt(x.reduce((s, v) => s + v * v, 0) / x.length).toFixed(3)); };
    await go(); S.rebuild(); await go(); return { out, voice: !!S.voice, bay: !!S.bayOn, id: __game.car?.spec.id };
  });
  const good = !er.length && r.voice && r.bay && r.out.every((v) => v > 0.01 && v < 1); if (!good) ng++; console.log(good ? 'OK ' : 'NG ', car, JSON.stringify(r), er.join(' ')); await x.close();
}
console.log(ng ? 'NG' : '全部OK'); await b.close();
