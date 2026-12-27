// 紹介動画（PV）の場面を撮る（v0.132、yas 2026-12-27）。場面の一覧は tools/pv/shots.mjs
//   絵を並べて見る: node tools/pv/film.mjs still <保存先フォルダ> <場面,…|all>
//   本番の動画    : node tools/pv/film.mjs video <保存先フォルダ> <場面,…>   → <場面>.mp4（音なし、1080×1920、30コマ/秒）
//   音だけ        : node tools/pv/film.mjs audio <保存先フォルダ> <場面,…>   → <場面>.wav（実際の時間で再生して録る。絵は描かない）
// 作り方：自動運転で走った記録を作り、リプレイとして再生する。動画の時は時計を止めて1コマずつ進めるので、描くのが遅くても動きはなめらか。要 http.server 8123（bash tools/car/serve.sh）
import pw from '../browser.mjs';
import { SHOTS } from './shots.mjs';
import { spawn } from 'node:child_process';
import { mkdirSync, writeFileSync } from 'node:fs';
const [mode, out, ids = 'all'] = process.argv.slice(2), FPS = 30, still = mode === 'still', audio = mode === 'audio';
const list = ids === 'all' ? SHOTS : ids.split(',').map((id) => SHOTS.find((s) => s.id === id) || (() => { throw Error('場面なし ' + id); })());
// EXTRA='[{"id":"x1","base":"n1","m":4900}]' = 表の場面を少し変えた候補を、下書きで見比べる
const EX = JSON.parse(process.env.EXTRA || '[]').map((e) => ({ ...SHOTS.find((s) => s.id === e.base), ...e })); if (EX.length) list.splice(0, list.length, ...EX);
mkdirSync(out, { recursive: true });
const b = await pw.chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--autoplay-policy=no-user-gesture-required'] });
const size = audio ? { width: 270, height: 480 } : still ? { width: 540, height: 960 } : { width: 1080, height: 1920 };
for (const q of list) {
  const T0 = Date.now(), p = await b.newPage({ viewport: size }); p.on('pageerror', (e) => console.log(q.id, 'エラー', e.message));
  await p.addInitScript(({ q, audio }) => {
    localStorage['touge.dev'] = '1'; localStorage['touge.settings'] = JSON.stringify({ course: q.course, car: q.car, reverse: !!q.rev, rival: 'off', v53: true, v93: true, weather: 'clear', timeMode: 'fixed', time: 13, view: 'chase', stations: false, tcs: !q.slide });
    localStorage['touge.garage'] = JSON.stringify({ v: 1, m: 0, used: 0, cars: ['ep3'], courses: ['asakawa'], parts: {}, fit: { [q.car]: q.fit || {} } });
    // 時計を手で進めるしくみ
    const now = performance.now.bind(performance), raf = window.requestAnimationFrame.bind(window), F = window.__F = { on: false, t: 0, q: [] };
    performance.now = () => (F.on ? F.t : now()); window.requestAnimationFrame = (f) => (F.on ? F.q.push(f) : raf(f));
    F.start = () => { F.t = now(); F.on = true; return new Promise((r) => setTimeout(r, 300)); }; F.tick = (ms) => { F.t += ms; const a = F.q; F.q = []; for (const f of a) f(F.t); };
    if (audio) { const C = window.AudioContext, cn = AudioNode.prototype.connect; window.AudioContext = function (o) { const c = new C(o); window.__ac = c; const g = c.createGain(); window.__tap = g; cn.call(g, c.destination); return c; }; window.AudioContext.prototype = C.prototype; AudioNode.prototype.connect = function (d, ...a) { return cn.call(this, d === window.__ac?.destination && this !== window.__tap ? window.__tap : d, ...a); }; }
  }, { q, audio });
  await p.goto('http://localhost:8123/index.html'); await p.waitForFunction(() => window.__game?.course?.group && window.__game.garage, null, { timeout: 90000 });
  await p.addStyleTag({ content: 'body > *:not(canvas) { visibility: hidden !important; } body > * * { visibility: hidden !important; }' });
  await p.evaluate(() => { const r = __game.renderer, f = r.render.bind(r); __F.gl = f; r.render = (...a) => { if (a[1] !== __game.camera || __F.draw) f(...a); }; document.getElementById('startBtn').click(); });
  await p.waitForTimeout(800);
  const info = await p.evaluate(async ({ q, still }) => {
    const G = __game, c = G.course, car = G.car, h = {}, dA = (a, b) => { let d = (a - b) % (2 * Math.PI); return d > Math.PI ? d - 2 * Math.PI : d < -Math.PI ? d + 2 * Math.PI : d; }, dir = c.reverse ? -1 : 1;
    let mist = null; if (q.mist === 'sea') { const y = c.data.pts.map((v) => v[2]); mist = (await import('/js/world/moments.js')).seaOfClouds(Math.min(...y), Math.max(...y)); }
    const sky = { weather: q.weather || 'clear', time: q.time ?? 13, flow: 0, auto: false, mist, season: q.season || 'summer', show: q.show || {}, flora: { seed: q.flora || 7, miss: [] } }; G.setSky(sky);
    // 自動運転：左の車線の真ん中を、決めた速さで走る（slide = 練習場で後ろを滑らせる）
    const i0 = c.idxAtS(c.sOfPt(q.m)), yaw0 = c.runYawAt(i0), side = q.center || c.loop ? 0 : 1, off = (i) => q.lat ?? -side * c.hw[i] * 0.48;
    const at = (i) => { const y = c.runYawAt(i); return [c.px[i] + Math.cos(y) * off(i), c.pz[i] - Math.sin(y) * off(i), y]; };
    { const [x, z, y] = at(i0); car.place(x, z, y); } car.autoShift = car.autoClutch = true; car.sMode = !!q.slide; G.wild.reset(); G.wild.left = 1e9;
    const sec = q.lead + q.sec + 0.6, v0 = q.v; car.vel.set(-Math.sin(yaw0) * v0, 0, -Math.cos(yaw0) * v0); car.wheels.forEach((w) => { w.spin = v0 / car.radius(w); });
    // 段：この速さで約2,300回転にいちばん近い段に固定する（1速から始めると、撮る間に高い回転のまま残る）
    if (!car.spec.cvt && !car.spec.hybrid) { const S = car.spec, toRpm = (g) => v0 / car.radius(car.wheels[car.driveWheels()[0]]) * S.gears[g] * S.finalDrive * 30 / Math.PI, top = S.gears.length - 1; let g = top; for (let k = 2; k <= top; k++) if (Math.abs(toRpm(k) - (q.rpm || 2300)) < Math.abs(toRpm(g) - (q.rpm || 2300))) g = k; car.gear = q.gear || g; car.autoShift = false; car.rpm = toRpm(car.gear); car.engW = car.rpm * Math.PI / 30; }
    if (car.spec.cvt) { const S = car.spec, k = v0 / car.radius(car.wheels[car.driveWheels()[0]]) * S.finalDrive * 30 / Math.PI, [lo, hi] = S.cvt.ratio; car.cvtR = Math.max(hi, Math.min(lo, 1800 / k)); car.gear = 2; car.rpm = k * car.cvtR; car.engW = car.rpm * Math.PI / 30; } // CVT も巡航の変速比から始める
    if (q.slide) car.tcsOn = false; G.recorder.start(); const log = [];
    for (let k = 0; k < sec * 500; k++) {
      const t = k / 500, r = c.nearestRoad(car.pos.x, car.pos.z, h, car.pos.y), u = car.quat, idx = (m) => Math.max(0, Math.min(c.n - 1, r.i + dir * Math.round(m / 2))), L = idx(5 + car.speed * 0.6), [lx, lz] = at(L), yaw = Math.atan2(2 * (u.x * u.z + u.w * u.y), 1 - 2 * (u.x ** 2 + u.y ** 2));
      const dy = dA(Math.atan2(-(lx - car.pos.x), -(lz - car.pos.z)), yaw); let inp;
      if (q.slide) { // 後ろを流しながら円を描く
        const f = car.vel.clone().applyQuaternion(car.quat.clone().invert()), g = car.speed, beta = Math.atan2(f.x, -f.z), S = q.slide, st = t < S.t0 ? 0 : t < S.t0 + 0.5 ? -1 : -0.15 + 1.5 * (beta - S.beta) + 0.6 * beta; // beta > 0 = 車が右へ流れている（左回り）
        inp = { steer: Math.max(-1, Math.min(1, st)), throttle: t < S.t0 ? 0.5 : beta < S.beta ? S.gas : S.gas * 0.6, brake: 0, handbrake: t > S.t0 && t < S.t0 + 0.4 ? 1 : 0 };
        if (k % 100 === 0) log.push(`${t.toFixed(1)}s ${(g * 3.6).toFixed(0)}km/h ${(beta * 57.3).toFixed(0)}°`);
      } else {
        let bend = 0; for (let m = 6; m < 60; m += 8) bend = Math.max(bend, Math.abs(dA(c.yawAt(idx(m + 10)), c.yawAt(idx(m)))) / 10);
        const want = Math.min(q.v, Math.sqrt((q.g || 4.5) / Math.max(0.004, bend))); inp = { steer: Math.max(-1, Math.min(1, -dy * 1.9)), throttle: Math.max(0, Math.min(0.6, (want - car.speed) * 0.4 + 0.15)), brake: car.speed > want + 1.5 ? 0.35 : 0, handbrake: 0 };
      }
      if (q.lift && t > q.lift[0] && t < q.lift[1]) { inp.throttle = 0; } if (q.full && t > q.full[0] && t < q.full[1]) { inp.throttle = 1; inp.brake = 0; }
      Object.assign(car.input, inp, { clutch: 0 }); car.step(0.002); if (k % 16 === 0) G.recorder.capture(t, car, inp.steer * 200);
    }
    G.recorder.stop(); let wild = [];
    if (q.wild) { const w = G.wild, wi = q.wild, i = c.idxAtS(c.sOfPt(wi.m)); w.reset(); w.left = 1e9; for (let n = 0; n < 200 && !w.list.length; n++) { w.make(wi.id, c.nearestRoad(c.px[i], c.pz[i], null, c.py[i]), !!wi.night, { m: wi.d + n % 20, dash: false }); if (wi.n && w.list[0]?.n < wi.n) w.list = []; } wild = w.list.map((e) => ({ ...e })); for (const e of wild) { if (e.t0 !== undefined) e.t0 = 0; } w.list = []; log.push('動物 ' + JSON.stringify(wild)); }
    const rep = G.recorder.take({ course: c.data.id, car: G.ta.key, time: sec, h: car.spec.cgHeight, sky, wild }); const { saveReplay } = await import('/js/game/replay.js'); await saveReplay(G.ta.key + '.last', rep);
    await G.startReplay('last'); G.setReplayView('chase'); const P = G.player, d = rep.data, S = rep.stride;
    // カメラ：fwd = 前後0.5秒でならした車の向き。from→to をなめらかに動かす
    const pos = (t) => { const i = Math.min(rep.n - 1, P.idx(Math.max(0, Math.min(P.t1, t)))), a = i * S; return [d[a + 1], d[a + 2], d[a + 3]]; }, V = G.camera.position.constructor;
    const heading = (t) => { const a = pos(t - 0.5), e = pos(t + 0.5); return Math.atan2(-(e[0] - a[0]), -(e[2] - a[2])); };
    const mix = (a, e, k) => a.map((v, i) => v + (e[i] - v) * k), cams = q.cams, cam = G.camera, up0 = Object.getPrototypeOf(cam).updateProjectionMatrix;
    const C0 = car.pos, sightAt = () => { const o = Object.values(G.sights?.on || {})[0]; return o && o.g.visible && o.g.position.lengthSq() ? o.g.position : null; }; const place = () => {
      const t = P.t - q.lead; let j = cams.findIndex((k, n) => !cams[n + 1] || t < cams[n + 1].t); if (j < 0) j = 0; const K = cams[j], end = cams[j + 1]?.t ?? q.sec; let k = Math.max(0, Math.min(1, (t - K.t) / (end - K.t))); if (K.ease !== 0) k = k * k * (3 - 2 * k) * 0.6 + k * 0.4;
      const sd = K.yaw === 'sun' ? G.sky.sunDirection(sky.time) : null, st = K.yaw === 'site' ? G.moments.site : K.yaw === 'stag' ? wild[0] : K.yaw === 'sight' ? sightAt() : null, y = (sd ? Math.atan2(-sd.x, -sd.z) : st ? Math.atan2(C0.x - st.x, C0.z - st.z) : heading(P.t)) + (K.turn || 0) / 57.3, F = [-Math.sin(y), -Math.cos(y)], R = [Math.cos(y), -Math.sin(y)], C = car.pos; let x;
      if (K.world) { const i = c.idxAtS(c.sOfPt(K.world)), Y = c.runYawAt(i), o = mix(K.p, K.p2 || K.p, k); x = [c.px[i] + Math.cos(Y) * o[0] - Math.sin(Y) * o[2], c.py[i] + o[1], c.pz[i] - Math.sin(Y) * o[0] - Math.cos(Y) * o[2]]; } else { const o = mix(K.p, K.p2 || K.p, k); x = [C.x + R[0] * o[0] + F[0] * o[2], C.y + o[1], C.z + R[1] * o[0] + F[1] * o[2]]; }
      const g = c.heightAt(x[0], x[2], null, x[1]); if (g && x[1] < g.h + 0.25 && !K.under) x[1] = g.h + 0.25;
      const l = mix(K.look || [0, 0.3, 0], K.look2 || K.look || [0, 0.3, 0], k); cam.position.set(...x); cam.up.set(0, 1, 0); cam.lookAt(C.x + R[0] * l[0] + F[0] * l[2], C.y + l[1], C.z + R[1] * l[0] + F[1] * l[2]);
      cam.fov = (K.fov || 50) + ((K.fov2 ?? K.fov ?? 50) - (K.fov || 50)) * k; const D = Math.hypot(x[0] - C.x, x[1] - C.y, x[2] - C.z); __F.ear = K.world || D > 9 ? { key: 'k' + j, d: Math.min(45, D), back: (-(x[0] - C.x) * F[0] - (x[2] - C.z) * F[1]) / Math.max(1, D), speed: 1 } : null; __F.where = [K, x];
    };
    cam.updateProjectionMatrix = function () { place(); up0.call(this); }; G.freeCam = [0, 0, 0]; const li = G.sound.listen.bind(G.sound); G.sound.listen = (e, dt) => li(__F.ear, dt); for (const l of G.model.lamps) l.visible = true;
    // 破裂音と火：抽選はやめ、決めた時刻に決めた出方で鳴らす（音と動画を別に撮っても合うように）
    const EF = G.sound.efeel; if (EF) { EF.quiet = 1e9; const u = G.sound.update.bind(G.sound), fire = G.carFx.fire.bind(G.carFx); let last = -1, kind = null; G.carFx.fire = (k, ...a) => fire(kind || k, ...a); G.sound.update = (...a) => { const t = P.t - q.lead; EF.quiet = 1e9; for (const [ft, by, k] of q.fire || []) if (last < ft && t >= ft) { EF.bangs.push({ t: 0, a: 1, by }); kind = k; } last = t; u(...a); }; }
    // 星・花火・雪の点は画素の数で大きさが決まっている。たて 1920 の絵では小さく見えるので、ふつうの画面（たて約900）と同じ見え方に広げる
    const big = innerHeight / 900; G.sky.starMat.size = 2 * big; if (G.moments) G.moments.fire.material.uniforms.px.value *= big;
    G.scene.traverse((o) => { const m = o.material; if (o.isPoints && m.vertexShader?.includes('clamp(size / max(-mv.z, 0.3), 1.0, 9.0)')) { m.vertexShader = m.vertexShader.replace('clamp(size / max(-mv.z, 0.3), 1.0, 9.0)', `clamp(${big.toFixed(3)} * size / max(-mv.z, 0.3), 1.0, ${(9 * big).toFixed(1)})`); m.needsUpdate = true; } });
    P.seek(0); if (q.fw !== undefined) { P.apply(car, []); place(); cam.updateMatrixWorld(); const M = G.moments; M.k = -1; M.t = 0; M.next = 0; for (let t = 0; t < q.fw; t += 0.05) M.update(0.05, sky.show, 1, true, sky.time, cam, false, null); }
    P.playing = true; const e = rep.n - 1; return { log, dist: Math.hypot(d[e * S + 1] - d[1], d[e * S + 3] - d[3]), rpm: (() => { let a = 1e9, b = 0; for (let k = 0; k < rep.n; k++) if (d[k * S] > q.lead) { a = Math.min(a, d[k * S + 14]); b = Math.max(b, d[k * S + 14]); } return [a, b, d[e * S + 18]]; })(), mean: d.filter((_, k) => k % S === 15).reduce((a, v) => a + v * 3.6, 0) / rep.n };
  }, { q, still });
  console.log(q.id, `平均 ${info.mean.toFixed(0)}km/h 回転 ${info.rpm.map(Math.round).join('〜').replace(/〜(\d+)$/, '（$1）')}`, info.log.join(' | ').slice(0, 700));
  if (audio) {
    const wav = await p.evaluate(async (q) => {
      const G = __game, P = G.player; if (!G.sound.ctx) return null; await G.sound.ctx.resume(); P.seek(0); const c = __ac, n = c.createScriptProcessor(4096, 2, 2), L = [], R = []; let on = false; n.onaudioprocess = (e) => { if (on) { L.push(e.inputBuffer.getChannelData(0).slice()); R.push(e.inputBuffer.getChannelData(1).slice()); } };
      __tap.connect(n); n.connect(c.createGain()).connect(__tap); while (P.t < q.lead) await new Promise((r) => setTimeout(r, 2)); on = true; while (P.t < q.lead + q.sec + 0.3) await new Promise((r) => setTimeout(r, 5)); on = false;
      const N = L.length * 4096, o = new Int16Array(N * 2); L.forEach((a, k) => a.forEach((v, i) => { o[(k * 4096 + i) * 2] = Math.max(-1, Math.min(1, v)) * 32767; o[(k * 4096 + i) * 2 + 1] = Math.max(-1, Math.min(1, R[k][i])) * 32767; }));
      let s = ''; const u = new Uint8Array(o.buffer); for (let i = 0; i < u.length; i += 32768) s += String.fromCharCode(...u.subarray(i, i + 32768)); return { sr: c.sampleRate, pcm: btoa(s) };
    }, q);
    if (!wav) { console.log(q.id, '音が始まっていない'); continue; }
    const D = Buffer.from(wav.pcm, 'base64'), H = Buffer.alloc(44); H.write('RIFF'); H.writeUInt32LE(36 + D.length, 4); H.write('WAVEfmt ', 8); H.writeUInt32LE(16, 16); H.writeUInt16LE(1, 20); H.writeUInt16LE(2, 22); H.writeUInt32LE(wav.sr, 24); H.writeUInt32LE(wav.sr * 4, 28); H.writeUInt16LE(4, 32); H.writeUInt16LE(16, 34); H.write('data', 36); H.writeUInt32LE(D.length, 40);
    writeFileSync(`${out}/${q.id}.wav`, Buffer.concat([H, D])); console.log(q.id, `音 ${(D.length / 4 / wav.sr).toFixed(2)}秒`);
  } else {
    await p.evaluate(() => __F.start());
    const grab = (n, draw = true) => p.evaluate(([n, draw, ms]) => { for (let k = 0; k < n; k++) { __F.draw = draw && k === n - 1; __F.tick(ms); } return draw ? __game.renderer.domElement.toDataURL('image/jpeg', 0.95).slice(23) : null; }, [n, draw, 1000 / FPS]);
    await grab(Math.round(q.lead * FPS), false); const N = Math.round(q.sec * FPS);
    if (still) { const at = q.still || [0.05, 0.5, 0.95]; let k = 0; for (const [j, f] of at.entries()) { const to = Math.max(k + 1, Math.round(f * N)); writeFileSync(`${out}/${q.id}_${j}.jpg`, Buffer.from(await grab(to - k), 'base64')); k = to; } } else {
      const ff = spawn('ffmpeg', ['-y', '-loglevel', 'error', '-f', 'image2pipe', '-c:v', 'mjpeg', '-r', String(FPS), '-i', '-', '-an', '-c:v', 'libx264', '-preset', 'veryfast', '-crf', '12', '-pix_fmt', 'yuv420p', `${out}/${q.id}.mp4`], { stdio: ['pipe', 'inherit', 'inherit'] });
      for (let k = 0; k < N; k++) { const j = Buffer.from(await grab(1), 'base64'); if (!ff.stdin.write(j)) await new Promise((r) => ff.stdin.once('drain', r)); } ff.stdin.end(); await new Promise((r) => ff.on('close', r));
    }
    console.log(q.id, `${N}コマ ${((Date.now() - T0) / 1000).toFixed(0)}秒`);
  }
  await p.close();
}
await b.close();
