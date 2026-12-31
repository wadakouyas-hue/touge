// 設定「音」の「車の音と響き」（v0.170）：切り替えて音が変わるか、どの切り替えでも無音・誤りが無いか。node tools/test_voice_ui.mjs <車id> <保存先.png> [phone]
import pw from './browser.mjs';
const [car = 'ep3', shot = '/tmp/voice_ui.png', ph] = process.argv.slice(2);
const b = await pw.chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
const p = await b.newPage(ph ? { viewport: { width: 844, height: 390 }, hasTouch: true, isMobile: true } : { viewport: { width: 960, height: 540 } }); let ng = 0; const ok = (c, m) => { if (!c) ng++; console.log(c ? 'OK ' : 'NG ', m); };
p.on('pageerror', (e) => { ng++; console.log('NG', e.message); });
await p.addInitScript((k) => { if (!localStorage.getItem('touge.settings')) localStorage.setItem('touge.settings', JSON.stringify({ course: 'asakawa', car: k, view: 'chase' })); localStorage.setItem('touge.dev', '1'); }, car);
await p.goto('http://localhost:8123/index.html'); await p.waitForFunction(() => window.__game?.course?.group, null, { timeout: 60000 }); await p.mouse.click(5, 200); await p.waitForFunction(() => window.__game.sound?.ready, null, { timeout: 20000 });
const r = await p.evaluate(async () => {
  const G = __game, S = G.sound, s = document.getElementById('mVoice'), out = [], a = S.ctx.createAnalyser(); a.fftSize = 32768; const x = new Float32Array(32768); G.sound.setAmb(0);
  const go = async (v) => { s.value = v; s.onchange({ target: s }); a.disconnect(); S.engGain.connect(a); S.bayG.connect(a); const U = S.idle; S.idle = function () { const P = S.engine.parameters, t = S.ctx.currentTime; P.get('rpm').setValueAtTime(4500, t); P.get('load').setValueAtTime(1, t); S.engGain.gain.setValueAtTime(0.3, t); S.bayG.gain.setValueAtTime(0.3 * S.bayK(false), t); }; await new Promise((r) => setTimeout(r, 1800)); a.getFloatTimeDomainData(x); S.idle = U; let e = 0, d = 0; for (let i = 1; i < x.length; i++) { e += x[i] ** 2; d += (x[i] - x[i - 1]) ** 2; } out.push([v, +Math.sqrt(e / x.length).toFixed(3), Math.round(Math.sqrt(d / e) * S.ctx.sampleRate / 6.283), !!S.voice, !!S.bayOn]); };
  for (const v of ['old', 'new', 'old', 'new']) await go(v); S.rebuild(); await go('new'); return { out, saved: JSON.parse(localStorage.getItem('touge.settings')).voice };
}); console.log(JSON.stringify(r));
ok(r.out.every((o) => o[1] > 0.01 && Number.isFinite(o[2])), 'どの切り替えでも音が出る'); ok(r.saved === 'new', '選んだ音が保存される');
ok(r.out[1][3] ? Math.abs(r.out[1][2] / r.out[0][2] - 1) > 0.1 : r.out[1][2] / r.out[0][2] < 1.3, '試作の音で音色が変わる（3台以外は同じ）');
await p.evaluate(() => { document.getElementById('tSet')?.click(); document.querySelector('[data-tab="snd"]')?.click(); }); await p.waitForTimeout(700); await p.evaluate(() => document.getElementById('mVoice').focus()); await p.waitForTimeout(800); await p.screenshot({ path: shot });
console.log(ng ? 'NG' : 'OK'); await b.close();
