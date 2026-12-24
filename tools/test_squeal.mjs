// スキール音の音色：node tools/test_squeal.mjs [比べる前の tire-worklet.js [前の高さの倍率]]（音を /tmp/squeal_*.f32 にも書く）
//   高い所(2〜5kHz)の割合が大きい・高さが動かない・風の音が少ない ほど「キー」、逆だと「ヒュー」に聞こえる
import fs from 'fs'; import vm from 'vm';
const sr = 48000, N = 16384; let ng = 0; const ok = (c, m) => { if (!c) ng++; console.log(c ? 'OK ' : 'NG ', m); };
function fft(re, im) { const n = re.length; for (let i = 1, j = 0; i < n; i++) { let b = n >> 1; for (; j & b; b >>= 1) j ^= b; j ^= b; if (i < j) { [re[i], re[j]] = [re[j], re[i]]; } } for (let L = 2; L <= n; L <<= 1) { const a = -2 * Math.PI / L; for (let i = 0; i < n; i += L) for (let k = 0; k < L / 2; k++) { const c = Math.cos(a * k), s = Math.sin(a * k), x = i + k, y = x + L / 2, r = re[y] * c - im[y] * s, q = re[y] * s + im[y] * c; re[y] = re[x] - r; im[y] = im[x] - q; re[x] += r; im[x] += q; } } }
const spec = (x, o, n = N) => { const r = new Float64Array(n), im = new Float64Array(n); for (let i = 0; i < n; i++) r[i] = x[o + i] * (0.5 - 0.5 * Math.cos(2 * Math.PI * i / n)); fft(r, im); return r.slice(0, n / 2).map((v, i) => v * v + im[i] ** 2); };
const aw = (f) => { const q = f * f; return (12194 ** 2 * q * q / ((q + 20.6 ** 2) * Math.sqrt((q + 107.7 ** 2) * (q + 737.9 ** 2)) * (q + 12194 ** 2))) ** 2; };
function render(file, set) { let C; vm.runInNewContext(fs.readFileSync(file, 'utf8'), { sampleRate: sr, AudioWorkletProcessor: class {}, registerProcessor: (_, c) => { C = c; }, Math, Float32Array, console });
  const p = new C(), P = {}; for (const d of C.parameterDescriptors) P[d.name] = [d.defaultValue]; const out = new Float32Array(sr * 1.5), t0 = performance.now();
  for (let i = 0; i + 128 <= out.length; i += 128) { for (const k in set) P[k][0] = set[k]; const b = new Float32Array(128); p.process([], [[b]], P); out.set(b, i); } return { out, ms: performance.now() - t0 }; }
function look(name, file, set) { const { out, ms } = render(file, set), S = spec(out, sr / 2), band = (a, b) => { let s = 0; for (let i = Math.ceil(a * N / sr); i < b * N / sr; i++) s += S[i]; return s; }, tot = band(100, 20000);
  let L = 0, c = 0; S.forEach((v, i) => { const f = i * sr / N; if (f > 50) { L += v * aw(f); c += v * f; } }); L = 10 * Math.log10(L / N / N * 8);
  const pk = []; for (let k = 0; k < 20; k++) { const s = spec(out, sr / 2 + k * 2048, 4096); let m = 0, lo = set.fHz * 0.8 * 4096 / sr | 0, hi = set.fHz * 1.2 * 4096 / sr; for (let i = lo; i < hi; i++) if (!m || s[i] > s[m]) m = i; const [a, b, d] = [s[m - 1], s[m], s[m + 1]].map(Math.log); pk.push((m + 0.5 * (a - d) / (a - 2 * b + d)) * sr / 4096); }
  const av = pk.reduce((a, b) => a + b) / 20, sd = Math.sqrt(pk.reduce((a, b) => a + (b - av) ** 2, 0) / 20) / av * 100;
  const r = { hi: band(2000, 6000) / tot * 100, vhi: band(9000, 20000) / tot * 100, c: c / S.reduce((a, b) => a + b), sd, L, peak: Math.max(...out.map(Math.abs)), ms };
  fs.writeFileSync(`/tmp/squeal_${name}.f32`, Buffer.from(out.buffer)); console.log(name.padEnd(10), `2〜6kHz ${r.hi.toFixed(0)}%  9kHz以上 ${r.vhi.toFixed(1)}%  重心 ${r.c.toFixed(0)}Hz  高さのゆれ ${sd.toFixed(2)}%  聞こえる大きさ ${L.toFixed(1)}dB  山 ${r.peak.toFixed(2)}  計算 ${ms.toFixed(0)}ms/1.5秒`); return r; }
const now = new URL('../js/audio/tire-worklet.js', import.meta.url).pathname, old = process.argv[2], K = +(process.argv[3] || 1);
for (const [n, s] of [['side', { fAmp: 1, fHz: 1060 }], ['brake', { fAmp: 1, fHz: 860, fBrake: 1 }], ['spin', { fAmp: 1, fHz: 1180, fSpin: 1 }]]) {
  const o = old && look('old_' + n, old, { ...s, fHz: s.fHz * K }), r = look(n, now, s);
  ok(r.hi > 35 && r.sd < 1.2 && r.vhi < 12 && Number.isFinite(r.L), `${n} 高い所が強く、高さが動かない`); if (o) ok(Math.abs(r.L - o.L) < 3, `${n} 聞こえる大きさは前とほぼ同じ`);
}
console.log(ng ? `NG ${ng}件` : '全部OK');
