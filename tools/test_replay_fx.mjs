// リプレイのタイヤ痕と小石（js/game/trackfx.js、v0.122）と、ハイブリッドのモーター音の大きさ: node tools/test_replay_fx.mjs <保存先> [phone]（要 http.server 8123。PART=1 音だけ・PART=2 絵だけ。同時に走らせると早い）
import pw from './browser.mjs';
const out = process.argv[2] || '/tmp/x', phone = process.argv[3] === 'phone', b = await pw.chromium.launch({ args: ['--no-sandbox', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--autoplay-policy=no-user-gesture-required'] });
const p = await b.newPage({ viewport: phone ? { width: 844, height: 390 } : { width: 1280, height: 720 } }), err = [];
p.on('pageerror', (e) => err.push(e.message)); p.on('console', (m) => { if (m.type() === 'error' && !/favicon|404/.test(m.text())) err.push(m.text()); });
let ng = 0; const ok = (c, m) => { if (!c) ng++; console.log(c ? 'OK ' : 'NG ', m); };
await p.addInitScript(() => localStorage.setItem('touge.settings', JSON.stringify({ v93: true, timeMode: 'fixed', time: 13, weather: 'clear' })));
const PART = process.env.PART;
if (PART !== '2') { await p.goto('http://localhost:8123/css/style.css');
// ① モーターの音：エンジンが止まっている間も聞こえるか（エンジン・タイヤ・風と、モーターだけを分けて測る）
const m = await p.evaluate(async () => {
  const { Sound } = await import('/js/audio/sound.js'), { carById } = await import('/js/car/cars.js'), sr = 44100, res = {};
  for (const id of ['prelude_bf1', 'vezel_rv5', 'ep3']) for (const view of ['chase', 'bonnet']) for (const [name, v, thr, brk, rpm] of [['EV 40km/h 巡航', 11, 0.12, 0, 0], ['EV 60km/h 足を離す', 17, 0, 0, 0], ['EV 60km/h ブレーキ', 17, 0, 0.4, 0], ['エンジンあり 80km/h 全開', 22, 1, 0, 5200]]) {
    const L = []; for (const only of [false, true]) {
      const OC = new OfflineAudioContext(2, 2 * sr, sr), AC = window.AudioContext; window.AudioContext = function () { return OC; }; const s = new Sound(); s.volume = 1; await s.start('i4'); window.AudioContext = AC;
      const car = { spec: carById(id), speed: v, rpm, gear: 2, range: 'D', boost: 0, soc: 0.6, hevMode: rpm ? 1 : 0, engLoad: rpm ? 1 : 0, input: { throttle: thr, brake: brk }, clutchLocked: true, wheels: [] };
      for (let T = 0.02; T < 1.9; T += 0.02) OC.suspend(T).then(() => { s.update(car, view, 'clear', undefined, 0.02, true); if (only && s.motor) s.motor.forEach((q) => { q.g.gain.cancelScheduledValues(0); q.g.gain.value = 0; }); OC.resume(); });
      const d = (await OC.startRendering()).getChannelData(0); let q = 0, pk = 0; for (let i = sr; i < 1.8 * sr; i++) { q += d[i] ** 2; pk = Math.max(pk, Math.abs(d[i])); } L.push(Math.sqrt(q / (0.8 * sr)), pk); }
    (res[id] ||= []).push([view, name, L[0], L[2], L[1]]);
  }
  return res;
});
for (const id in m) for (const [view, name, all, rest, pk] of m[id]) { const mo = Math.sqrt(Math.max(0, all * all - rest * rest)); console.log('  ', id.padEnd(12), view.padEnd(7), name.padEnd(16), `全体 ${all.toFixed(4)} モーター ${mo.toFixed(4)} ほか ${rest.toFixed(4)} 最大 ${pk.toFixed(2)}`); if (id !== 'ep3' && /EV/.test(name)) ok(mo > 0.012 && mo < 0.07 && mo > 2 * rest, 'EV でも聞こえる大きさ'); if (pk > 1) ok(false, '音が割れる'); }
}
if (PART !== '1') { await p.goto('http://localhost:8123/' + (phone ? '?touch=1' : '')); await p.waitForFunction(() => window.__game, null, { timeout: 60000 });
await p.evaluate(() => { const r = __game.renderer, f = r.render.bind(r); r.render = (...a) => { if (window.drawOn) f(...a); }; }); // 絵が要る時だけ描く（速く終わらせるため）
// ② 滑らせた走りを作り、再生する
await p.evaluate(() => document.getElementById('startBtn').click()); await p.waitForTimeout(800);
const n = await p.evaluate(async () => {
  const G = __game, w = (ms) => new Promise((r) => setTimeout(r, ms)), c = G.course, car = G.car, run = async (f, sec) => {
    const i = c.spawnIdx; car.place(c.px[i], c.pz[i], c.runYawAt(i)); car.autoShift = car.autoClutch = true; G.recorder.start(); const h = {};
    for (let k = 0; k < sec * 500; k++) { const t = k / 500, r = c.nearestRoad(car.pos.x, car.pos.z, h, car.pos.y), L = Math.min(c.n - 1, r.i + 5 + Math.round(car.speed * 0.3)), fx = -2 * (car.quat.x * car.quat.z + car.quat.w * car.quat.y), fz = -(1 - 2 * (car.quat.x ** 2 + car.quat.y ** 2));
      let dy = Math.atan2(-(c.px[L] - car.pos.x), -(c.pz[L] - car.pos.z)) - Math.atan2(-fx, -fz); dy -= 2 * Math.PI * Math.round(dy / 2 / Math.PI);
      Object.assign(car.input, { steer: Math.max(-1, Math.min(1, -dy * 2.2 - r.lat * 0.05)), clutch: 0, handbrake: 0 }, f(t, car)); car.step(0.002); if (k % 16 === 0) G.recorder.capture(t, car, 0); }
    G.recorder.stop(); return G.recorder.take({ course: c.data.id, car: G.ta.key, time: sec, h: car.spec.cgHeight, sky: { ...G.skySt } }); };
  const { saveReplay } = await import('/js/game/replay.js'), { markAt } = await import('/js/game/trackfx.js'), res = {}, count = (R) => { let q = 0; for (let i = 0; i < R.n; i++) for (let w = 0; w < 4; w++) if (markAt(R.data, i * R.stride + 24 + w * 12) > 0) q++; return (q / R.n / 4 * 100).toFixed(1); };

  const calm = await run((t, q) => ({ throttle: q.speed < 11 ? 0.35 : 0, brake: q.speed > 13 ? 0.2 : 0 }), 14); res.calm = count(calm);
  const slide = await run((t, q) => ({ throttle: t < 7 ? 1 : 0, brake: t > 7 && t < 10 ? 1 : 0, ...(t > 8.2 && t < 9.2 ? { handbrake: 1, steer: 0.7 } : {}) }), 14); res.slide = count(slide);
  G.testRep = slide; await saveReplay(G.ta.key + '.last', slide); await G.startReplay('last'); return res;
});
console.log('   痕の付く割合 %', JSON.stringify(n)); ok(+n.calm === 0 && +n.slide > 2, 'ふつうの走りでは付かず、滑らせると付く');
const at = async (t, name) => { await p.evaluate((t) => { const G = __game, q = G.player; q.playing = false; q.seek(q.t0 + t); }, t); await p.waitForTimeout(250); if (name) { await p.evaluate(() => new Promise((r) => { window.drawOn = true; requestAnimationFrame(() => requestAnimationFrame(() => { window.drawOn = false; r(); })); })); } if (name) await p.screenshot({ path: `${out}/${name}.png` }); return p.evaluate(() => { const f = __game.trackFx; return { mark: f.marks.visible ? f.nMark : 0, stone: f.stones.visible ? f.stones.count : 0 }; }); };
const L = {}; for (const [t, nm] of [[4, 'tv4'], [9.4, 'tv9'], [10.5, 'tv10']]) L[t] = await at(t, nm);
await p.evaluate(() => document.getElementById('rpCam').click()); L.chase = await at(9.6, 'chase9'); L.end = await at(13.9); L.back = await at(0);
await p.evaluate(() => { __game.freeCam = [6, 1.8, 6]; }); await at(8.7, 'free8'); await p.evaluate(() => { __game.freeCam = [7.5, 1.3, 5]; }); await at(6.5, 'free6'); await p.evaluate(() => { __game.freeCam = null; });
console.log('  ', JSON.stringify(L)); ok(L[9.4].mark > 20 && L[4].stone > 0, '痕と小石が出る'); ok(L.back.mark === 0, '巻き戻すと消える');
const ex = await p.evaluate(async () => { document.getElementById('rpExit').click(); await new Promise((r) => setTimeout(r, 500)); const f = __game.trackFx; return f.marks.visible || f.stones.visible; }); ok(!ex, 'リプレイを終えると消える');
}
ok(!err.length, 'エラーなし ' + err.slice(0, 3).join(' / ')); console.log(ng ? `NG ${ng}件` : '全部OK'); await b.close();
