// 反響の画面試験：node tools/test_echo_ui.mjs <画像の先頭> [phone]（要 http.server 8123）
import pw from '/opt/node-tools/node_modules/playwright/index.js';
const [out = '/tmp/echo', mode] = process.argv.slice(2), phone = mode === 'phone';
const b = await pw.chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--no-sandbox', '--use-gl=swiftshader', '--enable-unsafe-swiftshader', '--autoplay-policy=no-user-gesture-required'] });
const p = await b.newPage({ viewport: phone ? { width: 844, height: 390 } : { width: 1280, height: 720 } }), err = [];
p.on('pageerror', (e) => err.push(e.message)); p.on('console', (m) => { if (m.type() === 'error' && !/favicon|404/.test(m.text())) err.push(m.text()); });
let ng = 0; const ok = (c, m) => { if (!c) ng++; console.log(c ? 'OK ' : 'NG ', m); };
await p.goto('http://localhost:8123/' + (phone ? '?touch=1' : '')); await p.waitForFunction(() => window.__game, null, { timeout: 60000 });
// 響きの部品だけを、画面なしで計算して測る
const r = await p.evaluate(async () => {
  const { Echo } = await import('/js/audio/surround.js'), sec = 6, sr = 48000;
  const go = async (E, noise) => {
    const c = new OfflineAudioContext(2, sr * sec, sr), B = c.createBuffer(1, sr * sec, sr), d = B.getChannelData(0);
    for (let i = 0; i < (noise ? d.length : sr * 0.5); i++) d[i] = (Math.random() * 2 - 1) * 0.3;
    const s = c.createBufferSource(); s.buffer = B; s.start(); const src = c.createGain(); s.connect(src);
    if (E) { const e = new Echo(c, src, c.destination); e.enable(true); e.set(E); } else src.connect(c.destination);
    const t = performance.now(), o = await c.startRendering(), ms = performance.now() - t, L = o.getChannelData(0);
    const rms = (a, z) => { let q = 0; for (let i = a * sr | 0; i < (z * sr | 0); i++) q += L[i] ** 2; return Math.sqrt(q / ((z - a) * sr)); };
    return { ms, on: rms(0.3, 0.5), t1: rms(0.9, 1.1), t2: rms(1.9, 2.1), end: rms(5.5, 5.9) };
  };
  const w = (g, d) => ({ g, d }), T = { hall: 0.5, T: 2.2, L: w(0.3, 4), R: w(0.3, 5) }, S = { hall: 0.28, T: 0.7, L: w(0.14, 4), R: w(0.14, 4) }, W = { hall: 0.05, T: 0.9, L: w(0.26, 4), R: w(0, 8) }, O = { hall: 0, T: 0.6, L: w(0, 8), R: w(0, 8) };
  return { dry: await go(null), tunnel: await go(T), shed: await go(S), wall: await go(W), open: await go(O), long: await go(T, true), cost: await (async () => { const m = [1e9, 1e9]; for (let k = 0; k < 6; k++) { m[0] = Math.min(m[0], (await go(null, true)).ms); m[1] = Math.min(m[1], (await go(T, true)).ms); } return { without: m[0], with: m[1] }; })() };
});
for (const [k, v] of Object.entries(r)) console.log('  ', k.padEnd(7), Object.entries(v).map(([a, x]) => `${a} ${x.toFixed(a === 'ms' ? 0 : 4)}`).join('  '));
ok(r.tunnel.on > r.shed.on && r.shed.on > r.open.on && r.open.on < 1e-4, '響きの強さ トンネル > スノーシェッド > 開けた所(0)');
ok(r.tunnel.t1 > 5 * r.shed.t1 && r.tunnel.end < r.tunnel.on * 0.02, 'トンネルの方が長く響き、鳴りやむ');
ok(r.long.end < r.dry.on * 1.5 && r.long.end < 2 * r.long.on + 0.2, '鳴らし続けても大きくなり続けない');
const cost = (r.cost.with - r.cost.without) / 6; ok(cost < 8, `反響で増える計算は、音1秒あたり ${cost.toFixed(1)}ms（反響の有無の差、各6回の最短どうし）`);
// ゲームの中で：設定の切り替え、音の部品のつながり
await p.evaluate(() => { __game.renderer.render = () => {}; });
await p.evaluate(() => __game.sound.start('i4')); await p.waitForFunction(() => __game.sound.ready);
ok(await p.evaluate(() => __game.sound.echo.on), '初めは反響あり');
for (const [id, k] of [['mEcho', 'echo'], ['mBubble', 'bubble']]) await p.evaluate((id) => { const e = document.getElementById(id); e.value = 'off'; e.onchange({ target: e }); }, id);
ok(await p.evaluate(() => !__game.sound.echo.on), '「なし」で切れる');
await p.evaluate(() => { const e = document.getElementById('mEcho'); e.value = 'on'; e.onchange({ target: e }); }); await p.waitForTimeout(1500);
console.log('   いまの返り', await p.evaluate(() => [__game.sound.echo.hall.gain.value, ...__game.sound.echo.side.map((s) => s.g.gain.value)].map((x) => +x.toFixed(3))));
await p.reload(); await p.waitForFunction(() => window.__game, null, { timeout: 60000 });
await p.click('#menuBtn').catch(() => {}); await p.evaluate(() => { document.getElementById('menu').classList.add('open'); document.querySelector('[data-tab=snd]').click(); });
ok(await p.evaluate(() => JSON.stringify(Object.values(localStorage)).includes('bubble')), '設定が残る'); await p.waitForTimeout(500);
await p.screenshot({ path: out + '.png' }); ok(!err.length, 'エラーなし ' + err.slice(0, 3).join(' / ')); console.log(ng ? `NG ${ng}件` : '全部OK'); await b.close();
