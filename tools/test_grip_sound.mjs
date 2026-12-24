// グリップの知らせ（音）の確認：node tools/test_grip_sound.mjs
//   ①ハンドルをゆっくり切り足した時、限界の手前・限界・滑りすぎで音がどう変わるか（車の計算 → tirefeel → tire-worklet） ②後輪が先に滑る時は高く鳴くか ③ふつうの走りで鳴かないか
import fs from 'fs'; globalThis.localStorage = { getItem: () => null, setItem() {} };
const { Vehicle } = await import('../js/car/vehicle.js'), { CARS, carById } = await import('../js/car/cars.js'), { SURFACES } = await import('../js/world/course.js'), { tireFeel } = await import('../js/car/tirefeel.js');
let ng = 0; const ok = (c, m) => { if (!c) ng++; console.log(c ? 'OK ' : 'NG ', m); }, sr = 48000;
const W = { ground: () => ({ h: 0, nx: 0, ny: 1, nz: 0, surf: SURFACES.asphalt }), heightAt: () => ({ h: 0 }) };
let C; new Function('sampleRate', 'AudioWorkletProcessor', 'registerProcessor', fs.readFileSync(new URL('../js/audio/tire-worklet.js', import.meta.url), 'utf8'))(sr, class {}, (_, c) => { C = c; });
const synth = () => { const p = new C(), P = {}; for (const d of C.parameterDescriptors) P[d.name] = [d.defaultValue]; P.cue[0] = 1; return { p, P, run(fe) { for (const [k, a] of [['f', fe.F], ['r', fe.R]]) { P[k + 'Amp'][0] = a.level; if (a.level > 0.01) { P[k + 'Hz'][0] = a.hz * (k === 'r' ? 1.18 : 1); P[k + 'Grip'][0] = a.grip; P[k + 'Brake'][0] = a.brake; P[k + 'Spin'][0] = a.spin; } } const b = new Float32Array(128), o = []; for (let i = 0; i < 6; i++) { p.process([], [[b]], P); o.push(...b); } return o; } }; };
const drive = (id, inp, sec, V) => { const c = new Vehicle(carById(id), W); c.autoShift = true; c.place(0, 0, 0); for (let i = 0; i < 300; i++) c.step(0.002); c.vel.set(0, 0, -V); for (const w of c.wheels) w.spin = V / c.spec.tireRadius;
  const s = synth(); let fe = null, g = 0; const R = []; for (let i = 0; i < sec * 500; i++) { Object.assign(c.input, { steer: 0, throttle: 0, brake: 0, handbrake: 0 }, inp(i / 500, c)); c.step(0.002); g += (Math.abs(c.angVel.y * c.speed) / 9.81 - g) * 0.01; if (i % 8 === 0) { fe = tireFeel(c, 0.016, fe); const x = s.run(fe), pk = Math.sqrt(x.reduce((a, v) => a + v * v, 0) / x.length); R.push({ t: i / 500, g, F: fe.F, R: fe.R, rms: pk, f: s.p.f, cg: s.p.cg }); } } return R; };
const avg = (a, k) => a.length ? a.reduce((s, x) => s + k(x), 0) / a.length : NaN;
console.log('① 80km/h でハンドルを切り足す');
for (const id of ['ep3', 'crx_ef8', 'zn8', 'alphard'].filter((i) => CARS.some((c) => c.id === i))) {
  const R = drive(id, (t, c) => ({ steer: Math.min(1, t / 9 * 0.75), throttle: c.speed < 22 ? 0.35 : 0 }), 9, 22), z = (a, b) => R.filter((x) => x.t > 0.4 && x.F.grip >= a && x.F.grip < b), Z = [z(0, 0.55), z(0.72, 0.85), z(1, 1.35), z(1.9, 9)];
  const L = Z.map((q) => [avg(q, (x) => x.g), avg(q, (x) => x.rms), avg(q, (x) => x.f)]), on = (q) => { let n = 0; for (let i = 1; i < q.length; i++) if (q[i - 1].cg < 0.6 && q[i].cg >= 0.6) n++; return n; };
  console.log('  ', id.padEnd(9), ['余裕', '手前', '限界', '滑りすぎ'].map((n, i) => `${n} ${L[i][0].toFixed(2)}G 音${L[i][1].toFixed(3)} ${i ? L[i][2].toFixed(0) + 'Hz' : ''}`).join(' / '), `手前で ${on(Z[1])} 回切れる`);
  ok(L[0][1] < 0.002 && L[1][1] > 0.02 && L[2][1] > L[1][1] * 1.5, `${id} 余裕がある間は無音、手前から小さく鳴き、限界で大きくなる`); ok(L[2][2] > L[1][2] * 1.05 && L[3][2] < L[2][2] * 0.92, `${id} 限界でいちばん高く、滑りすぎると低くなる`);
}
console.log('② 後輪だけ滑らせる（サイドブレーキ）'); { const f = drive('zn8', (t) => ({ steer: 0.5, throttle: 0.2 }), 2, 20).slice(-40), r = drive('zn8', () => ({ steer: 0.12, handbrake: 1 }), 0.7, 20).slice(-20); const hz = (q, k) => avg(q, (x) => x[k].hz * (k === 'R' ? 1.18 : 1)); console.log(`   前 ${avg(f, (x) => x.F.level).toFixed(2)}・後 ${avg(r, (x) => x.R.level).toFixed(2)}`); ok(hz(r, 'R') > hz(f, 'F') * 1.02, `後輪の方が高い ${hz(f, 'F').toFixed(0)} → ${hz(r, 'R').toFixed(0)}Hz`); }
console.log('③ 全車 0.4G くらいのカーブで鳴かない・値の誤り'); { let loud = [], bad = 0; for (const s of CARS) { const R = drive(s.id, (t, c) => ({ steer: Math.min(0.09, t * 0.1) , throttle: c.speed < 16 ? 0.25 : 0 }), 1.6, 16); if (Math.max(...R.map((x) => x.rms)) > 0.02) loud.push(`${s.id} ${Math.max(...R.map((x) => x.g)).toFixed(2)}G`); if (R.some((x) => !Number.isFinite(x.rms + x.f) || x.rms > 2)) bad++; } ok(!loud.length, '鳴いた車: ' + (loud.join('、') || 'なし')); ok(!bad, '値の誤り ' + bad); }
console.log(ng ? `NG ${ng}件` : '全部OK');
