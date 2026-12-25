// リプレイの「道ばた」のカメラで聞く音：node tools/test_listen.mjs [phone]（要 http.server 8123）
import pw from '/opt/node-tools/node_modules/playwright/index.js';
const phone = process.argv[2] === 'phone', b = await pw.chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--no-sandbox', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--autoplay-policy=no-user-gesture-required'] });
const p = await b.newPage({ viewport: phone ? { width: 844, height: 390 } : { width: 1280, height: 720 } }), err = [];
p.on('pageerror', (e) => err.push(e.message)); p.on('console', (m) => { if (m.type() === 'error' && !/favicon|404/.test(m.text())) err.push(m.text()); });
let ng = 0; const ok = (c, m) => { if (!c) ng++; console.log(c ? 'OK ' : 'NG ', m); };
await p.goto('http://localhost:8123/' + (phone ? '?touch=1' : '')); await p.waitForFunction(() => window.__game, null, { timeout: 60000 });
await p.evaluate(() => { __game.renderer.render = () => {}; });
const r = await p.evaluate(async () => {
  const { Sound } = await import('/js/audio/sound.js'), { carById } = await import('/js/car/cars.js'), sp = carById('ep3'), sr = 44100, sec = 7, out = {};
  // ① 決まった高さの音（600Hz）を車の音の代わりに入れて、時速108km で横8m を通り過ぎる ② 途中でカメラが替わる ③ 本物のエンジン音
  for (const mode of ['tone', 'cut', 'engine', 'off']) {
    const OC = new OfflineAudioContext(2, sec * sr, sr), AC = window.AudioContext; window.AudioContext = function () { return OC; }; const s = new Sound(); s.volume = 1; await s.start('i4'); window.AudioContext = AC;
    if (mode === 'tone' || mode === 'cut') { s.outside.disconnect(); for (const k of ['roadG', 'roadBoomG', 'treadG', 'windG', 'clackG', 'thumpG']) s[k].disconnect(); s.whine.forEach((w) => w.g.disconnect()); const o = OC.createOscillator(), g = OC.createGain(); g.gain.value = 0.3; o.frequency.value = 600; o.connect(g).connect(s.cabin); o.start(); }
    const car = { spec: sp, speed: 30, rpm: 5500, gear: 4, boost: 0, input: { throttle: 1 }, clutchLocked: true, wheels: [] }, tt = [];
    let now = 0; while (now < sec - 0.05) { now += 0.0167 + 0.003 * Math.sin(now * 91); tt.push(now); } // 画面のコマの長さは少しばらつく
    tt.forEach((T, k) => OC.suspend(T).then(() => {
      const z = -105 + 30 * T, d = Math.hypot(8, z), second = mode === 'cut' && T > 2.5;
      s.listen(mode === 'off' ? null : second ? { key: 2, d: Math.hypot(8, z - 60), back: 0, speed: 1 } : { key: 1, d, back: z / d, speed: 1 }, k ? T - tt[k - 1] : 0.016); s.update(car, 'chase', 'clear', undefined, 0.016, false); OC.resume();
    }));
    const t0 = performance.now(), d = (await OC.startRendering()).getChannelData(0), ms = performance.now() - t0, rms = (a) => { let q = 0; for (let i = a * sr | 0; i < (a + 0.2) * sr; i++) q += d[i] ** 2; return Math.sqrt(q / (0.2 * sr)); };
    const hz = (a) => { let f = 0, l = 0, n = 0; for (let i = a * sr | 0; i < (a + 0.3) * sr; i++) if (d[i] < 0 && d[i + 1] >= 0) { const x = i + d[i] / (d[i] - d[i + 1]); if (!n) f = x; l = x; n++; } return (n - 1) * sr / (l - f); };
    let jump = 0, pk = 0; for (let i = sr * 0.3 | 0; i < d.length - 3; i++) { jump = Math.max(jump, Math.abs(d[i + 1] - 2 * d[i] + d[i - 1])); pk = Math.max(pk, Math.abs(d[i])); }
    // 音の高さのふるえ：1周期ごとの長さのばらつき（近づいている間）
    let q = [], last = 0; for (let i = sr | 0; i < 2 * sr; i++) if (d[i] < 0 && d[i + 1] >= 0) { const x = i + d[i] / (d[i] - d[i + 1]); if (last) q.push(x - last); last = x; } const m = q.reduce((a, x) => a + x, 0) / q.length, dev = Math.sqrt(q.reduce((a, x) => a + (x - m) ** 2, 0) / q.length) / m;
    out[mode] = { ms, lv: [0.6, 2, 2.8, 3.5, 4.2, 5, 6.6].map(rms), f: [hz(0.7), hz(6.2)], jump, pk, dev };
  }
  return out;
});
const base = r.off.lv[3];
console.log('   距離     87  45  22   8  22  46  93 m'); for (const k of ['tone', 'engine']) console.log('  ', k.padEnd(7), r[k].lv.map((x) => x.toFixed(3)).join(' '), `最大 ${r[k].pk.toFixed(2)} 計算 ${r[k].ms.toFixed(0)}ms`); console.log('   車について行く視点', base.toFixed(3), `計算 ${r.off.ms.toFixed(0)}ms`);
ok(r.engine.lv[0] < 0.35 * r.engine.lv[3] && r.engine.lv[6] < 0.35 * r.engine.lv[3] && r.engine.lv[1] < r.engine.lv[2], '遠いほど小さい'); ok(Math.abs(r.engine.lv[3] / base - 1) < 0.4, 'いちばん近い時は、車について行く視点と同じくらい');
ok(Math.abs(r.tone.f[0] / 600 - 1.097) < 0.02 && Math.abs(r.tone.f[1] / 600 - 0.919) < 0.02, `近づく時は高く、離れる時は低い ${r.tone.f.map((x) => x.toFixed(0)).join('→')}Hz（計算上 658→551）`);
ok(r.tone.dev < 0.01, `音の高さがふるえない ${(r.tone.dev * 100).toFixed(2)}%`); ok(r.cut.jump < 0.02, `カメラが替わる時に「プツッ」と鳴らない ${r.cut.jump.toFixed(4)}（音そのもの ${r.tone.jump.toFixed(4)}）`); ok(r.engine.pk < 1, '割れない');
// ゲームの中：少し走った記録を作って再生し、視点を切り替える
await p.evaluate(() => document.getElementById('startBtn').click()); await p.waitForFunction(() => __game.sound.ready); await p.waitForTimeout(500);
const g = await p.evaluate(async () => {
  const G = __game, w = (ms) => new Promise((r) => setTimeout(r, ms)), c = G.course, car = G.car, S = G.sound, log = [];
  G.recorder.start(); const i0 = c.idxAtS(c.runS(60)), dir = c.runS(c.s ? c.s[0] : 0) < 1 ? 1 : -1; car.gear = 4; car.rpm = 5000; car.speed = 25; car.input.throttle = 1;
  for (let k = 0; k < 600; k++) { const x = k * 0.0333 * 25 / 2, i = i0 + Math.floor(x) * dir, f = x % 1, j = i + dir; car.pos.set(c.px[i] + (c.px[j] - c.px[i]) * f, c.py[i] + car.spec.cgHeight, c.pz[i] + (c.pz[j] - c.pz[i]) * f); G.recorder.capture(k * 0.0333, car, 0); }
  G.recorder.stop(); const rep = G.recorder.take({ course: c.data.id, car: G.ta.key, time: 20, h: car.spec.cgHeight, sky: { ...G.skySt } });
  const { saveReplay } = await import('/js/game/replay.js'); await saveReplay(G.ta.key + '.last', rep); await G.startReplay('last'); const n = { min: 9, max: 0, keys: new Set() };
  for (let k = 0; k < 70; k++) { await w(100); if (S.ear) { const v = S.taps[S.tap].g.gain.value; n.min = Math.min(n.min, v); n.max = Math.max(n.max, v); n.keys.add(S.ear.key); } }
  document.getElementById('rpCam').click(); await w(400); const chase = [!!S.ear, S.taps[S.tap].g.gain.value, S.taps[S.tap].d.delayTime.value]; document.getElementById('rpCam').click(); await w(400); const inside = S.cabin.frequency.value;
  for (let k = 0; k < 1; k++) document.getElementById('rpCam').click(); await w(300); const tv = [!!S.ear, S.cabin.frequency.value]; document.getElementById('rpExit').click(); await w(400); return { min: n.min, max: n.max, keys: n.keys.size, chase, inside, tv, end: [!!S.ear, S.taps[S.tap].g.gain.value] };
});
console.log('  ', JSON.stringify(g)); ok(g.max > 1.8 * g.min && g.max <= 1.26, '再生中、音の大きさがカメラとの距離で変わる'); ok(!g.chase[0] && g.chase[1] > 0.98 && g.chase[2] < 1e-3, '後ろからの視点では今まで通り'); ok(g.inside < 4000 && g.tv[1] > 9000, 'ボンネットの再生だけ、車内のこもった音'); ok(!g.end[0] && g.end[1] > 0.98, '終わると元に戻る');
ok(!err.length, 'エラーなし ' + err.slice(0, 3).join(' / ')); console.log(ng ? `NG ${ng}件` : '全部OK'); await b.close();
