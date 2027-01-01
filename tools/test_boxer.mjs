// 水平対向の「ドロドロ」の量を測る：node tools/test_boxer.mjs [車id,…] [試す値のJSON]
//   むら = 等間隔の点火（2・4・6次）以外の成分が、全体に占める大きさ（dB、0 に近いほどドロドロ）。脈 = スマホで聞こえる150Hz以上の音の、1回転ごとの強弱（%）
globalThis.sampleRate = 48000; let Proc;
globalThis.AudioWorkletProcessor = class { constructor() { this.port = { postMessage() {} }; } }; globalThis.registerProcessor = (n, c) => { Proc = c; };
await import('../js/audio/engine-worklet.js'); const { carById } = await import('../js/car/cars.js'), { voiceOf } = await import('../js/audio/voice.js');
const ids = (process.argv[2] || 'sg9,impreza_22b,forester_sh5,zn8,levorg_vmg').split(','), T = process.argv[3] ? JSON.parse(process.argv[3]) : {};
const pow = (a, f) => { let c = 0, s = 0; for (let i = 0; i < a.length; i++) { const w = 0.5 - 0.5 * Math.cos(6.283185 * i / a.length), q = 6.283185307 * f * i / 48000; c += w * a[i] * Math.cos(q); s += w * a[i] * Math.sin(q); } return c * c + s * s; };
for (const id of ids) { const c = carById(id), V = { ...voiceOf(c), ...T.v }, out = [];
  for (const muffler of ['stock', 'sport']) for (const [rpm, load] of [[850, 0.05], [1500, 0.3], [2500, 0.4], [3500, 1], [5500, 1]]) {
    const p = new Proc(); p.setLayout(c.engineLayout); p.ex = { ...c.exhaust, ...T.x }; p.tune = { muffler, pop: 0, turbo: !!c.turbo }; p.setVoice(V);
    const n = 72000, e = new Float32Array(n), B = [new Float32Array(128), new Float32Array(128)], G = new Float32Array(128); for (let o = 0; o + 128 <= n; o += 128) { p.process([], [B, [G]], { rpm: [rpm], load: [load], vtec: [0], cut: [0] }); e.set(B[0], o); }
    const a = e.subarray(24000, 71936), f = rpm / 60; let odd = 0, even = 0; for (let k = 0.5; k <= 12; k += 0.5) { const q = pow(a, f * k); if (k % 2) odd += q; else even += q; }
    let l = 0, l2 = 0; const h = 1 - Math.exp(-6.283 * 150 / 48000), env = new Float32Array(a.length); let m = 0, rms = 0; for (let i = 0; i < a.length; i++) { l += h * (a[i] - l); const x = a[i] - l; l2 += h * (x - l2); env[i] = Math.abs(x - l2); m += env[i] / a.length; rms += a[i] ** 2 / a.length; }
    out.push(`${rpm}: むら${(10 * Math.log10(odd / (odd + even))).toFixed(1)} 脈${(100 * 4 * Math.sqrt(pow(env, f)) / a.length / m).toFixed(0)}% ${(10 * Math.log10(rms)).toFixed(0)}dB`); }
  console.log(id.padEnd(13), '純正 ', out.slice(0, 5).join(' | ')); console.log(' '.repeat(13), 'スポーツ', out.slice(5).join(' | ')); }
