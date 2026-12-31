// 車ごとの声（v0.170 試作）の確認：node tools/test_voice.mjs [wavの保存先]
// 今までの音と新しい音の、大きさ・高い音の割合・最大値・計算の時間。保存先を付けると、回転を上げて戻す音を wav で書き出す
import fs from 'fs';
globalThis.sampleRate = 48000; let Proc;
globalThis.AudioWorkletProcessor = class { constructor() { this.port = { postMessage() {} }; } };
globalThis.registerProcessor = (n, c) => { Proc = c; };
await import('../js/audio/engine-worklet.js');
const { CARS } = await import('../js/car/cars.js'), { voiceOf } = await import('../js/audio/voice.js');
let ng = 0; const ok = (c, m) => { if (!c) ng++; console.log(c ? 'OK ' : 'NG ', m); };
export const render = (c, on, sec, f, { muffler = 'stock', inside = false, pop = 0 } = {}) => {
  const p = new Proc(); p.setLayout(c.engineLayout); p.ex = c.exhaust; p.tune = { muffler, pop, turbo: !!c.turbo }; p.inside = inside; if (on) p.setVoice(voiceOf(c));
  const N = Math.floor(48000 * sec / 128) * 128, E = new Float32Array(N), Bq = new Float32Array(N); let us = performance.now();
  for (let o = 0; o < N; o += 128) { const B = [new Float32Array(128), new Float32Array(128)], G = new Float32Array(128), [rpm, load] = f(o / 48000); p.process([], [B, [G]], { rpm: [rpm], load: [load], vtec: [c.vtecRpm && rpm > c.vtecRpm && load > 0.5 ? 1 : 0], cut: [0] }); E.set(B[0], o); Bq.set(G, o); }
  return { E, B: Bq, us: (performance.now() - us) / sec };
};
export const mixBay = (c, inside) => (inside ? 0.9 : voiceOf(c).at === 'mid' ? 0.6 : 0.3); // sound.js の bayK と同じ
const st = (a) => { let s = 0, d = 0, m = 0, e = 0; for (let i = 12000; i < a.length; i++) { s += a[i] ** 2; d += (a[i] - a[i - 1]) ** 2; m = Math.max(m, Math.abs(a[i])); } const n = a.length - 12000; return { rms: Math.sqrt(s / n), hz: Math.sqrt(d / s) * 48000 / 6.283, max: m }; };
const mix = (r, k) => r.E.map((x, i) => x + r.B[i] * k), P = [[900, -0.5], [2500, 0.4], [4000, 1], [6000, 1], [7500, 1], [5000, -0.5]];
for (const id of ['ep3', 'sg9', 'nsx_na1']) {
  const c = CARS.find((x) => x.id === id), v = voiceOf(c); console.log(`${id}: 枝管${v.runner[0]}m 主管${v.main.toFixed(2)}m φ${v.dia} タイコ${v.can} 尾管${v.tail}m`);
  let r = 0, n = 0;
  for (const [mu, inside] of [['stock', false], ['stock', true], ['sport', false], ['straight', false]]) {
    const row = P.filter(([q]) => q <= c.redline).map(([q, l]) => { const f = () => [q, l], a = st(render(c, false, 1.2, f, { muffler: mu }).E), b = st(mix(render(c, true, 1.2, f, { muffler: mu, inside }), mixBay(c, inside))); if (mu === 'stock' && !inside) { r += 20 * Math.log10(b.rms / a.rms); n++; } if (!(b.max < 1.5)) ok(false, `${id} ${mu} ${q} 最大 ${b.max}`); return `${q}/${l} ${a.rms.toFixed(3)}→${b.rms.toFixed(3)} ${a.hz.toFixed(0)}→${b.hz.toFixed(0)}Hz`; });
    console.log('  ', mu, inside ? '車内' : '車外', row.join(' ｜ '));
  }
  console.log(`   大きさの差の平均 ${(r / n).toFixed(1)}dB`); ok(r / n > -3 && r / n < 0, `${id} 大きさは今までと同じくらい（明るい音は大きく聞こえるので、少し下げておく）`);
  const F = (t) => (t < 1.2 ? [c.idleRpm || 850, -0.5] : t < 5.7 ? [1500 + (c.redline - 1500) * ((t - 1.2) / 4.5), 1] : t < 8.2 ? [c.redline - (c.redline - 2500) * ((t - 5.7) / 2.5), -0.5] : [c.idleRpm || 850, -0.5]);
  const A = render(c, false, 9, F), B = render(c, true, 9, F); console.log(`   計算 1秒ぶん ${A.us.toFixed(1)}→${B.us.toFixed(1)}ms`); ok(B.us < A.us * 1.25, `${id} 計算の量`);
  if (process.argv[2]) for (const [k, a] of [['1今まで', A.E], ['2試作', mix(B, mixBay(c, false))]]) {
    const b = Buffer.alloc(44 + a.length * 2); b.write('RIFF', 0); b.writeUInt32LE(36 + a.length * 2, 4); b.write('WAVEfmt ', 8); b.writeUInt32LE(16, 16); b.writeUInt16LE(1, 20); b.writeUInt16LE(1, 22); b.writeUInt32LE(48000, 24); b.writeUInt32LE(96000, 28); b.writeUInt16LE(2, 32); b.writeUInt16LE(16, 34); b.write('data', 36); b.writeUInt32LE(a.length * 2, 40);
    a.forEach((x, i) => b.writeInt16LE(Math.round(Math.max(-1, Math.min(1, x * 0.75)) * 32767), 44 + i * 2)); fs.mkdirSync(process.argv[2], { recursive: true }); fs.writeFileSync(`${process.argv[2]}/${id}_${k}.wav`, b);
  }
}
console.log(ng ? `NG ${ng}件` : '全部OK');
