// 音が全部消えた時に、自動で戻るか（sound.js の watch、v0.124）: node tools/test_sound_watch.mjs（要 http.server 8123、約40秒）
//   ① ふだんは作り直さない（EP3・プレリュードの EV 走行） ② 数でない値で壊す ③ つなぎを切って無音にする ④ 再生そのものを止める ⑤ エンジンが止まっている間の計算の重さ
import fs from 'node:fs'; import vm from 'node:vm'; import pw from './browser.mjs';
const b = await pw.chromium.launch({ args: ['--no-sandbox', '--autoplay-policy=no-user-gesture-required'] }), p = await b.newPage(); let ng = 0; const ok = (c, m) => { if (!c) ng++; console.log(c ? 'OK ' : 'NG ', m); };
p.on('pageerror', (e) => ok(false, e.message));
await p.goto('http://localhost:8123/css/style.css');
const r = await p.evaluate(async () => {
  const { Sound } = await import('/js/audio/sound.js'), { carById } = await import('/js/car/cars.js'), w = (ms) => new Promise((q) => setTimeout(q, ms)), res = [];
  for (const light of [false, true]) {
    const s = new Sound(light); s.volume = 0.8; await s.start('i4'); s.setTune({ pop: 0 });
    const car = { spec: carById('prelude_bf1'), speed: 15, rpm: 0, gear: 2, boost: 0, soc: 0.6, hevMode: 0, engLoad: 0, input: { throttle: 0.1, brake: 0 }, clutchLocked: true, wheels: [] };
    const id = setInterval(() => s.update(car, 'chase', 'clear', undefined, 1 / 60, true), 1000 / 60);
    const level = () => { if (!s.ears) return null; const a = new Float32Array(2048); s.ears.getFloatTimeDomainData(a); return Math.sqrt(a.reduce((q, x) => q + x * x, 0) / 2048); }, L = { light };
    await w(5000); L.normal = [s.fixes || 0, level()];
    const bad = () => { const B = s.ctx.createBuffer(1, 128, s.ctx.sampleRate); B.getChannelData(0).fill(NaN); const q = s.ctx.createBufferSource(); q.buffer = B; q.connect(s.cabin); q.start(); };
    bad(); await w(150); L.broken = level(); await w(3000); L.nan = [s.fixes || 0, level(), s.fault?.why];
    s.airF.disconnect(s.ears); s.taps.forEach((q) => q.g.disconnect()); s.airF.connect(s.ears); await w(4500); L.cut = [s.fixes || 0, level(), s.fault?.why];
    await s.ctx.suspend(); await w(4500); L.stop = [s.ctx.state, level(), s.fault?.why];
    await w(3000); L.end = [s.fixes, level()]; clearInterval(id); await s.ctx.close(); res.push(L);
  }
  return res;
});
for (const L of r) { console.log('  ', JSON.stringify(L)); const on = (x) => x > 1e-4;
  ok(L.normal[0] === 0 && on(L.normal[1]), 'ふだんは作り直さず、鳴っている'); ok(!on(L.broken), '数でない値が入ると音が全部消える（わざと壊した）');
  ok(L.nan[0] === 1 && on(L.nan[1]), '数でない値 → 戻る'); ok(L.cut[0] === 2 && on(L.cut[1]), '無音 → 戻る'); ok(L.stop[0] === 'running' && on(L.stop[1]), '再生の停止 → 戻る'); ok(L.end[0] === 3, '戻った後は作り直しをくり返さない'); }
await b.close();
let P; vm.runInNewContext(fs.readFileSync(new URL('../js/audio/engine-worklet.js', import.meta.url), 'utf8').replace(/^export /gm, ''), { sampleRate: 48000, AudioWorkletProcessor: class { constructor() { this.port = {}; } }, registerProcessor: (_, c) => { P = c; }, Math, Number, Object, Float32Array });
const e = new P(), O = [[new Float32Array(128), new Float32Array(128)]], run = (rpm, load, sec) => { const A = { rpm: [rpm], load: [load], vtec: [0], cut: [0] }, n = Math.round(sec * 375), t = performance.now(); let top = 0; for (let i = 0; i < n; i++) { O[0].forEach((c) => c.fill(0)); e.process([], O, A); for (const x of O[0][0]) top = Math.max(top, Math.abs(x)); } return [(performance.now() - t) / n / 2.667 * 100, top]; };
const a = run(3000, 0.6, 10); run(0, 0, 2); const c = run(0, 0, 20), d = run(3000, 0.6, 3); console.log(`   エンジンの音の計算 回っている時 ${a[0].toFixed(2)}% 止まっている時 ${c[0].toFixed(2)}% かけ直し後の大きさ ${d[1].toFixed(2)}`); ok(c[0] < a[0] * 0.5, '止まっている間は軽い'); ok(d[1] > 0.3, 'エンジンがかかると、また鳴る');
console.log(ng ? `NG ${ng}件` : '全部OK'); process.exit(ng ? 1 : 0);
