// タイヤの音と滑りの手ごたえの画面試験：node tools/test_tire_ui.mjs <画像の先頭> [phone]（要 http.server 8123）
import pw from '/opt/node-tools/node_modules/playwright/index.js';
const [out = '/tmp/tire', mode] = process.argv.slice(2), phone = mode === 'phone';
const b = await pw.chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--no-sandbox', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--autoplay-policy=no-user-gesture-required'] });
const p = await b.newPage({ viewport: phone ? { width: 844, height: 390 } : { width: 1280, height: 720 } }), err = [];
p.on('pageerror', (e) => err.push(e.message)); p.on('console', (m) => { if (m.type() === 'error' && !/favicon|404/.test(m.text())) err.push(m.text()); });
let ng = 0; const ok = (c, m) => { if (!c) ng++; console.log(c ? 'OK ' : 'NG ', m); };
// にせの PS4 コントローラー（振動の命令を数える）
await p.addInitScript((phone) => { if (phone) return; window.__fx = []; window.__pad = { id: 'DUALSHOCK 4', axes: [0, 0, 0, 0], index: 0, connected: true, timestamp: 1, mapping: 'standard', buttons: Array.from({ length: 18 }, () => ({ pressed: false, value: 0 })), vibrationActuator: { playEffect: (t, o) => { __fx.push(o); return Promise.resolve(); } } }; navigator.getGamepads = () => [__pad]; localStorage.setItem('touge.settings', JSON.stringify({ course: 'gunsai_b', v53: true, weather: 'clear', timeMode: 'fixed' })); }, phone);
await p.goto('http://localhost:8123/' + (phone ? '?touch=1' : '')); await p.waitForFunction(() => window.__game, null, { timeout: 60000 });
await p.evaluate(() => { __game.renderer.render = () => {}; Document.prototype.hasFocus = () => true; document.getElementById('startBtn').click(); }); await p.waitForFunction(() => __game.sound.ready); await p.waitForTimeout(800);
ok(await p.evaluate(() => !!__game.car.feel && __game.car.feel.F.sq === 0), '止まっている時は鳴かない');
if (!phone) {
  const r = await p.evaluate(async () => { const c = __game.car, f = new (c.vel.constructor)(0, 0, -1).applyQuaternion(c.quat); c.vel.copy(f.multiplyScalar(22)); for (const w of c.wheels) w.spin = 22 / c.spec.tireRadius; __pad.buttons[6] = { pressed: true, value: 1 }; let abs = 0, sq = 0, amp = 0; const t0 = performance.now(); while (performance.now() - t0 < 900) { await new Promise((r) => setTimeout(r, 15)); abs = Math.max(abs, c.feel.abs); sq = Math.max(sq, c.feel.F.sq); amp = Math.max(amp, __game.sound.tire.parameters.get('fAmp').value); } __pad.buttons[6] = { pressed: false, value: 0 }; return { abs, sq, amp, n: __fx.length, strong: Math.max(0, ...__fx.map((x) => x.strongMagnitude)) }; });
  ok(r.abs > 0.8 && r.sq > 0.4 && r.amp > 0.3, `強いブレーキ：ABS ${r.abs.toFixed(2)}・鳴き ${r.sq.toFixed(2)}・音へ ${r.amp.toFixed(2)}`); ok(r.n > 2 && r.strong > 0.2, `コントローラーの振動 ${r.n}回・強さ ${r.strong.toFixed(2)}`);
}
await p.evaluate(() => { document.getElementById('menuBtn').click(); document.querySelector('[data-tab=ctl]').click(); }); await p.waitForTimeout(400);
ok(await p.evaluate(() => { const e = document.getElementById('mFfbSlip'), was = e.value; e.value = 0.3; e.dispatchEvent(new Event('input')); return was === '0.6' && __game.ffb.slip === 0.3 && JSON.parse(localStorage['touge.ffb']).slip === 0.3; }), '「滑りの手ごたえ」のつまみが効き、保存される');
ok(await p.evaluate(() => __game.car.feel.F.sq === 0 && __game.car.feel.abs === 0), 'メニューを開いている間は鳴らさない');
await p.screenshot({ path: out + '.png' }); ok(!err.length, 'エラーなし ' + err.slice(0, 3).join(' / ')); console.log(ng ? `NG ${ng}件` : '全部OK'); await b.close();
