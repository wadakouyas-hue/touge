// 破裂音の、混ぜた後の大きさとゲームの中での動き：node tools/test_bang_ui.mjs [phone]（要 http.server 8123）
import pw from '/opt/node-tools/node_modules/playwright/index.js';
const phone = process.argv[2] === 'phone', b = await pw.chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--no-sandbox', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--autoplay-policy=no-user-gesture-required'] });
const p = await b.newPage({ viewport: phone ? { width: 844, height: 390 } : { width: 1280, height: 720 } }), err = [];
p.on('pageerror', (e) => err.push(e.message)); p.on('console', (m) => { if (m.type() === 'error' && !/favicon|404/.test(m.text())) err.push(m.text()); });
let ng = 0; const ok = (c, m) => { if (!c) ng++; console.log(c ? 'OK ' : 'NG ', m); };
await p.goto('http://localhost:8123/' + (phone ? '?touch=1' : '')); await p.waitForFunction(() => window.__game, null, { timeout: 60000 });
await p.evaluate(() => { __game.renderer.render = () => {}; });
// 全開の音の中で、1.5秒に鳴らす（いちばん強い条件：音量 最大・直管・0.1秒後に小さい2発目）
const r = await p.evaluate(async () => {
  const { Sound } = await import('/js/audio/sound.js'), { carById } = await import('/js/car/cars.js'), sp = carById('ep3'), out = {};
  for (const view of ['chase', 'cockpit']) for (const n of [0, 1, 2]) {
    const OC = new OfflineAudioContext(2, 3 * 44100, 44100), AC = window.AudioContext; window.AudioContext = function () { return OC; }; const s = new Sound(); s.volume = 1; await s.start('i4'); window.AudioContext = AC; s.setTune({ muffler: 'straight', intake: 'stock', pop: 1 });
    const car = { spec: sp, speed: 25, rpm: 6500, gear: 3, boost: 0, input: { throttle: 1 }, clutchLocked: true, wheels: [] };
    for (let k = 1; k < 180; k++) OC.suspend(k * 0.016).then(() => { car.input.throttle = k < 90 ? 1 : 0; s.efeel.quiet = 9; const g = view === 'chase' ? 0.6 : 0.72; if (k === 94 && n) s.bang(g); if (k === 100 && n > 1) s.bang(g * 0.45); s.update(car, view, 'clear', undefined, 0.016, true); OC.resume(); });
    const t0 = performance.now(), B = await OC.startRendering(), d = B.getChannelData(0), pk = (a, z) => { let m = 0; for (let i = a * 44100 | 0; i < z * 44100; i++) m = Math.max(m, Math.abs(d[i])); return m; };
    out[view + n] = { on: pk(0.8, 1.4), bang: pk(1.5, 1.75), ms: performance.now() - t0 };
  }
  return out;
});
for (const [k, v] of Object.entries(r)) console.log('  ', k.padEnd(9), `踏んでいる時の最大 ${v.on.toFixed(2)}  破裂の時 ${v.bang.toFixed(2)}  計算 ${v.ms.toFixed(0)}ms`);
ok(r.chase1.bang > 1.3 * r.chase0.on && r.cockpit1.bang > 1.15 * r.cockpit0.on, '破裂音が、踏んでいる時の音よりはっきり大きい'); ok(Math.max(r.chase1.bang, r.chase2.bang, r.cockpit1.bang, r.cockpit2.bang) < 1, '音量を最大にしても割れない（1 未満）');
await p.evaluate(() => document.getElementById('startBtn').click()); await p.waitForFunction(() => __game.sound.ready); await p.waitForTimeout(600);
const n = await p.evaluate(async () => { const s = __game.sound, w = (ms) => new Promise((r) => setTimeout(r, ms)); s.efeel.bangs.push({ t: 0, a: 1 }); await w(500); return s.bangN; }); ok(n === 1, 'ゲームの中で鳴る ' + n);
ok(await p.evaluate(() => { const e = document.getElementById('mBubble'); s(e, 'off'); const a = __game.sound.efeel.pop; s(e, 'on'); return a === 0; function s(e, v) { e.value = v; e.onchange({ target: e }); } }), '設定「バブリング」なし で鳴らない');
ok(!err.length, 'エラーなし ' + err.slice(0, 3).join(' / ')); console.log(ng ? `NG ${ng}件` : '全部OK'); await b.close();
