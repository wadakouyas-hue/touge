// リプレイのカメラワーク（js/game/director.js、v0.128）: node tools/test_director.mjs <コースid> <保存先.png|-> [選ぶカメラ mix|wheel|near|air|far] [始まりm] [秒] [phone]（要 http.server 8123）
// 自動運転で走った記録を作り、撮り方の割合・1つ決めるのにかかる時間・車が隠れていないか（別の計算 Raycaster で）・巻き戻しても同じかを調べ、絵を並べる
import pw from './browser.mjs';
import { openAll } from './garage_open.mjs';
import { writeFileSync } from 'node:fs';
const [id, out = '-', rig = 'mix', at = 100, sec = 60, ph] = process.argv.slice(2), phone = ph === 'phone'; let bad = 0; const ok = (c, m) => { if (!c) bad++; console.log(c ? 'OK ' : 'NG ', m); };
const b = await pw.chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
const p = await b.newPage({ viewport: { width: 640, height: 360 } }); p.on('pageerror', (e) => { bad++; console.log('ERR', e.message); });
await openAll(p); await p.addInitScript(([c, car, season]) => { localStorage.setItem('touge.settings', JSON.stringify({ course: c, car, v53: true, weather: 'clear', v93: true, timeMode: 'fixed', time: 13, view: 'chase' })); }, [id, process.env.CAR || 'ep3']);
await p.goto('http://localhost:8123/index.html' + (phone ? '?touch=1' : '')); await p.waitForFunction(() => window.__game?.course?.group, null, { timeout: 90000 });
await p.evaluate(() => { const r = __game.renderer, f = r.render.bind(r); r.render = (...a) => { if (window.drawOn) f(...a); }; }); await p.click('#startBtn'); await p.waitForTimeout(500);
const R = await p.evaluate(async ([rig, at, sec]) => {
  const G = __game, c = G.course, car = G.car, h = {}, i0 = c.idxAtS(c.runS(at)); car.place(c.px[i0], c.pz[i0], c.runYawAt(i0)); car.autoShift = car.autoClutch = true; G.recorder.start(); const dir = c.reverse ? -1 : 1;
  for (let k = 0; k < sec * 500; k++) {
    const r = c.nearestRoad(car.pos.x, car.pos.z, h, car.pos.y), q = car.quat, idx = (m) => Math.max(0, Math.min(c.n - 1, r.i + dir * Math.round(m / 2))), L = idx(6 + car.speed * 0.55), yaw = Math.atan2(2 * (q.x * q.z + q.w * q.y), 1 - 2 * (q.x ** 2 + q.y ** 2)), dA = (a, b) => { const e = a - b; return e - 2 * Math.PI * Math.round(e / 2 / Math.PI); };
    const dy = dA(Math.atan2(-(c.px[L] - car.pos.x), -(c.pz[L] - car.pos.z)), yaw); let bend = 0; for (let m = 6; m < 60; m += 8) bend = Math.max(bend, Math.abs(dA(c.yawAt(idx(m + 10)), c.yawAt(idx(m)))) / 10);
    const want = Math.min(23, Math.sqrt(5.2 / Math.max(0.005, bend))); Object.assign(car.input, { steer: Math.max(-1, Math.min(1, -dy * 2)), clutch: 0, handbrake: 0, throttle: car.speed < want ? 0.7 : 0, brake: car.speed > want + 1.5 ? 0.45 : 0 }); car.step(0.002); if (k % 16 === 0) G.recorder.capture(k / 500, car, 0);
  }
  G.recorder.stop(); const rep = G.recorder.take({ course: c.data.id, car: G.ta.key, time: sec, h: car.spec.cgHeight, sky: { ...G.skySt, ...G.sky0 } });
  const { saveReplay } = await import('/js/game/replay.js'); await saveReplay(G.ta.key + '.last', rep); let t0 = performance.now(); await G.startReplay('last'); const start = performance.now() - t0; G.player.playing = false;
  G.setReplayView(rig); await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));
  const D = G.director, times = []; while (D.end < D.t1) { t0 = performance.now(); D.plan(); times.push(performance.now() - t0); }
  const kinds = {}; for (const s of D.shots) { const k = kinds[s.kind] ||= [0, 0]; k[0]++; k[1] += Math.min(s.to, D.t1) - s.from; }
  const E = new G.Director(D.cams, rep, car, rig, D.farMax); while (E.end < E.t1) E.plan(); const same = JSON.stringify(E.shots) === JSON.stringify(D.shots);
  return { start, dist: D.run[D.N - 1], times, kinds, same, shots: D.shots.map((s) => [s.kind, s.from, Math.min(s.to, D.t1)]) };
}, [rig, +at, +sec]);
console.log(id, rig, `走った距離 ${Math.round(R.dist)}m　開くまで ${Math.round(R.start)}ms　1つ決める時間 平均 ${(R.times.reduce((a, b) => a + b, 0) / R.times.length).toFixed(1)}ms 最大 ${Math.max(...R.times).toFixed(0)}ms`);
console.log('  ', Object.entries(R.kinds).sort((a, b) => b[1][1] - a[1][1]).map(([k, [n, t]]) => `${k} ${n}回 ${t.toFixed(0)}秒`).join('、'));
ok(R.same, '同じ記録なら同じカメラ'); ok(R.shots.every((s, i) => !i || Math.abs(s[1] - R.shots[i - 1][2]) < 0.01), 'すき間なし'); if (rig === 'mix') ok(Object.keys(R.kinds).length >= (sec >= 60 ? 6 : 3), '撮り方がまざる');
// 別の計算で、車が見えるか（各撮り方の始め・中ほど・終わり）
const pts = R.shots.filter((s) => s[0] !== 'chase' && s[0] !== 'bonnet').flatMap((s) => [0.1, 0.5, 0.9].map((k) => [s[0], s[1] + (s[2] - s[1]) * k]));
const V = await p.evaluate(async (pts) => {
  const G = __game, T = await import('/vendor/three.module.js'), rc = new T.Raycaster(), w = () => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r))), res = []; let n = 0;
  for (const [k, t] of pts) {
    G.player.seek(t); await w(); await w(); G.course.group.updateMatrixWorld(true); const a = G.camera.position.clone(), d = G.car.pos.clone(); d.y += 0.45; d.sub(a); const len = d.length(), v = d.clone().project ? G.car.pos.clone().project(G.camera) : null;
    rc.set(a, d.normalize()); rc.near = 0.2; rc.far = len - 1.2; rc.camera = G.camera; const hit = k === 'wheel' || rc.far < 0.3 ? [] : rc.intersectObject(G.course.group, true).filter((e) => e.object.visible && e.object.material.color?.getHexString() !== '2a2a2a'); n++; // 電線は細いので数えない
    if (hit.length) res.push(`${k} ${t.toFixed(1)}s ${Math.round(hit[0].distance)}/${Math.round(len)}m ${hit[0].object.isInstancedMesh ? "並べた物 " : ""}${hit[0].object.material.name || hit[0].object.material.color?.getHexString() || ""} ${hit[0].object.farTrees ? "遠い木" : ""} 前もっての判定 ${G.director.sees(G.director.pick(t), t)}`); if (k !== 'wheel' && (Math.abs(v.x) > 1.05 || Math.abs(v.y) > 1.05)) res.push(`${k} ${t.toFixed(1)}s 画面の外 ${v.x.toFixed(1)},${v.y.toFixed(1)}`);
  }
  return { n, res };
}, pts);
ok(V.res.length <= V.n * 0.05, `車が見える ${V.n - V.res.length}/${V.n}　${V.res.slice(0, 6).join(' / ')}`);
if (out !== '-') {
  const seen = {}, list = R.shots.map((s) => [s, seen[s[0]] = (seen[s[0]] || 0) + 1]).sort((a, b) => a[1] - b[1]).slice(0, 12).map((q) => q[0]).sort((a, b) => a[1] - b[1]);
  const url = await p.evaluate(async (list) => {
    const G = __game, cv = document.createElement('canvas'), x = cv.getContext('2d'); cv.width = 1920; cv.height = 1440; const f = G.renderer.render; let grab = null; G.renderer.render = (s, c) => { f(s, c); if (c === G.camera && grab) { grab(); grab = null; } };
    for (let k = 0; k < list.length; k++) { const [n, a, b] = list[k]; G.player.seek(a + (b - a) * 0.5); await new Promise((r) => setTimeout(r, 120)); window.drawOn = true; await new Promise((r) => { grab = () => { x.drawImage(G.renderer.domElement, k % 3 * 640, Math.floor(k / 3) * 360, 640, 360); r(); }; }); window.drawOn = false; x.fillStyle = '#fff'; x.font = '20px sans-serif'; x.fillText(`${n} ${a.toFixed(1)}s`, k % 3 * 640 + 10, Math.floor(k / 3) * 360 + 24); }
    return cv.toDataURL('image/jpeg', 0.85);
  }, list);
  writeFileSync(out, Buffer.from(url.split(',')[1], 'base64'));
}
console.log(bad ? 'NG あり' : '全部OK'); await b.close();
