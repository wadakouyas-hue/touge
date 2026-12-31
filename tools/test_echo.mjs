// 反響とバブリングの確認：node tools/test_echo.mjs [比べる前の engine-worklet.js]
// ①まわりの様子（コースごとに、どんな反響が何 % の場所で付くか）②バブリング（全車×マフラー、回数・大きさ・最大値）③踏んでいる時の音が前と同じか・計算の時間
import fs from 'fs';
import { Course } from '../js/world/course.js';
import { loadCourse } from './load_course.mjs';
import { surround } from '../js/audio/surround.js';
import { CARS } from '../js/car/cars.js';
import { popAmount, applyEngineParts } from '../js/car/engineparts.js';
let ng = 0; const ok = (c, m) => { if (!c) ng++; console.log(c ? 'OK ' : 'NG ', m); };
console.log('① まわりの様子：強い響き(>0.2)・弱い響き・左の返り・右の返り の割合 %');
for (const id of ['course', 'togakushi', 'zenkoji', 'gunsai_b', 'kinasa', 'nana', 'sanada', 'venus', 'usui', 'azusa', 'shibu', 'norikura', 'obasute']) {
  const c = new Course(loadCourse(id)); let n = 0, a = 0, b = 0, l = 0, r = 0, bad = 0, tun = 0, sw = 0, us = 0;
  for (let i = 2; i < c.lapN - 2 || (!c.loop && i < c.n - 2); i += 5) {
    if (i >= c.n - 2) break;
    const f = [c.px[i + 1] - c.px[i], c.pz[i + 1] - c.pz[i]], R = { i, lat: 0, hw: c.hw[i] };
    const t0 = performance.now(), E = surround(c, R, c.px[i], c.pz[i], f[0], f[1]); us += performance.now() - t0;
    const B = surround(c, R, c.px[i], c.pz[i], -f[0], -f[1]);
    n++; if (E.hall > 0.2) a++; else if (E.hall > 0) b++; if (E.L.g > 0.02) l++; if (E.R.g > 0.02) r++;
    if (c.kind[i] === 2 && E.hall < 0.29) tun++; /* v0.170 から、口の近くは弱く（0.3〜）、奥ほど強い */ if (Math.abs(E.L.g - B.R.g) > 1e-9) sw++;
    for (const v of [E.hall, E.T, E.L.g, E.L.d, E.R.g, E.R.d]) if (!Number.isFinite(v) || v < 0) bad++;
  }
  const p = (x) => (100 * x / n).toFixed(0).padStart(3);
  console.log('  ', id.padEnd(10), p(a), p(b), p(l), p(r), `  1回 ${(us / n * 1000).toFixed(0)}µs`); if (bad || tun || sw) ok(false, `${id} 値の誤り ${bad}・トンネルで響かない ${tun}・逆向きの左右 ${sw}`);
}
globalThis.sampleRate = 48000; let Proc;
globalThis.AudioWorkletProcessor = class { constructor() { this.port = { postMessage() {} }; } };
globalThis.registerProcessor = (n, c) => { Proc = c; };
await import('../js/audio/engine-worklet.js'); const New = Proc;
let Old = null; if (process.argv[2]) { fs.copyFileSync(process.argv[2], '/tmp/_old_worklet.mjs'); await import('/tmp/_old_worklet.mjs'); Old = Proc; }
// 踏む1.5秒 → 戻す3秒（回転は1秒に900rpm ずつ下がる）
const run = (P, c, tune, off = true, sec = 4.5) => {
  const p = new P(); p.setLayout(c.engineLayout); p.ex = c.exhaust; p.tune = { muffle: 0, pitch: 1, ...tune };
  let pops = 0; if (p.pops) { const push = p.pops.push.bind(p.pops); p.pops.push = (x) => { pops++; return push(x); }; }
  const N = 48000 * sec | 0, out = new Float32Array(N), top = c.redline * 0.9;
  for (let o = 0; o + 128 <= N; o += 128) {
    const t = o / 48000, coast = off && t > 1.5, B = [new Float32Array(128), new Float32Array(128)];
    p.process([], [B], { rpm: [coast ? Math.max(1200, top - (t - 1.5) * 900) : top], load: [coast ? -0.5 : 1], vtec: [0], cut: [0] }); out.set(B[0], o);
  }
  const st = (a, b) => { let s = 0, m = 0; for (let i = a * 48000 | 0; i < (b * 48000 | 0); i++) { s += out[i] ** 2; m = Math.max(m, Math.abs(out[i])); } return [Math.sqrt(s / ((b - a) * 48000)), m]; };
  return { pops, out, on: st(0.5, 1.5), a: st(1.6, 2.6), b: st(3.5, Math.min(4.5, sec)) };
};
console.log('② バブリング：発数（戻して3秒）／踏んでいる時の大きさ／戻した直後の大きさ（鳴らさない時との比）／最大値');
let mx = 0;
for (const c of CARS) {
  const row = ['stock', 'sport', 'straight'].map((m) => { // 発数は偶然で変わるので、少ない時は3回の合計で見る
    const pop = popAmount(c, { muffler: m, ecu: 'stock' }), x = run(New, c, { muffler: m, pop }), z = run(New, c, { muffler: m, pop: 0 });
    mx = Math.max(mx, x.a[1], x.on[1]); if (!Number.isFinite(x.a[0])) ok(false, c.id + ' 値の誤り');
    if (!pop && x.pops) ok(false, c.id + ' 鳴らないはずが鳴った'); if (pop >= 0.4 && x.pops < 3 && x.pops + run(New, c, { muffler: m, pop }).pops + run(New, c, { muffler: m, pop }).pops < 4) ok(false, `${c.id} ${m} ほとんど鳴らない ${x.pops}`);
    return `${String(x.pops).padStart(3)}発 ${x.on[0].toFixed(2)}→${x.a[0].toFixed(3)}(${(x.a[0] / z.a[0]).toFixed(2)}倍) 最大${x.a[1].toFixed(2)}`;
  });
  console.log('  ', c.id.padEnd(15), row.join(' ｜ '));
}
ok(mx < 1.6, `最大値 ${mx.toFixed(2)}（この後 0.42〜0.55 倍して出すので 1.8 未満なら割れない）`);
if (Old) {
  console.log('③ 前の版との比べ'); let d = 0, t = [0, 0];
  for (const c of CARS) { let t0 = performance.now(); const a = run(Old, c, { muffler: 'stock' }, false, 2); t[0] += performance.now() - t0; t0 = performance.now(); const b = run(New, c, { muffler: 'stock', pop: 0 }, false, 2); t[1] += performance.now() - t0; for (let i = 0; i < a.out.length; i++) d = Math.max(d, Math.abs(a.out[i] - b.out[i])); }
  ok(d < 1e-3, `踏んでいる時の音の差 最大 ${d.toExponential(1)}`);
  console.log(`   計算の時間 全車2秒ずつ：前 ${t[0].toFixed(0)}ms → 今 ${t[1].toFixed(0)}ms`);
}
console.log(ng ? `NG ${ng}件` : '全部OK');
