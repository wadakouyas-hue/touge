// 車ごとの声の大きさをそろえる倍率 js/audio/voicegain.js を作る（v0.171）：node tools/make_voice.mjs [車id,…]
// 前の作りの音（v0.169 まで）より約1.8dB 小さい所にそろえる。車を足した時・voice.js の値を変えた時に作り直す（指定した車だけ書き換え）
import fs from 'fs';
globalThis.sampleRate = 48000; let Proc;
globalThis.AudioWorkletProcessor = class { constructor() { this.port = { postMessage() {} }; } };
globalThis.registerProcessor = (n, c) => { Proc = c; };
await import('../js/audio/engine-worklet.js');
const F = new URL('../js/audio/voicegain.js', import.meta.url); if (!fs.existsSync(F)) fs.writeFileSync(F, 'export const GAIN = {};\n');
const { CARS } = await import('../js/car/cars.js'), { voiceOf } = await import('../js/audio/voice.js'), { GAIN } = await import('../js/audio/voicegain.js');
const P = [[0.13, -0.5], [0.33, 0.4], [0.55, 1], [0.78, 1], [0.97, 1], [0.6, -0.5]];
const level = (c, v) => P.map(([k, load]) => {
  const p = new Proc(); p.setLayout(c.engineLayout); p.ex = c.exhaust; p.tune = { muffler: 'stock', flat: true, pop: 0, turbo: !!c.turbo }; if (v) p.setVoice(v);
  const rpm = Math.max(c.idleRpm || 700, k * c.redline), K = !v ? 0 : v.at === 'mid' ? 0.6 : 0.3; let s = 0, n = 0;
  for (let o = 0; o < 38400; o += 128) { const B = [new Float32Array(128), new Float32Array(128)], G = new Float32Array(128); p.process([], [B, [G]], { rpm: [rpm], load: [load], vtec: [c.vtecRpm && rpm > c.vtecRpm && load > 0.5 ? 1 : 0], cut: [0] }); if (o > 12000) for (let i = 0; i < 128; i++) { s += (B[0][i] + K * G[i]) ** 2; n++; } }
  return 10 * Math.log10(s / n);
});
const only = process.argv[2]?.split(','), out = { ...GAIN };
for (const c of CARS) {
  if (only && !only.includes(c.id)) continue;
  const old = level(c, null); let g = out[c.id] || 15, d = 0;
  for (let i = 0; i < 7; i++) { const now = level(c, { ...voiceOf(c), gain: g }); d = now.reduce((a, x, k) => a + x - old[k], 0) / P.length; if (Math.abs(d + 1.8) < 0.15) break; g = Math.max(2, Math.min(80, g * 10 ** (-(d + 1.8) / 16))); }
  out[c.id] = +g.toFixed(1); if (Math.abs(d + 1.8) > 0.4) console.log('そろわない', c.id, g.toFixed(1), d.toFixed(1));
}
fs.writeFileSync(F, `// 車ごとの声の大きさをそろえる倍率。tools/make_voice.mjs が作る（手で直さない）\nexport const GAIN = ${JSON.stringify(out)};\n`);
console.log(Object.entries(out).map(([k, v]) => k + ' ' + v).join('、'));
