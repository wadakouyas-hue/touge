// 車ごとの声の確認：node tools/test_voice.mjs [車id,…|all] [wavの保存先]
// 大きさ（前の作りの音との差）・最大値・数でない値・計算の量・似すぎた組。保存先を付けると、回転を上げて戻す音を wav で書き出す
import fs from 'fs';
globalThis.sampleRate = 48000; let Proc;
globalThis.AudioWorkletProcessor = class { constructor() { this.port = { postMessage() {} }; } };
globalThis.registerProcessor = (n, c) => { Proc = c; };
await import('../js/audio/engine-worklet.js');
const { CARS } = await import('../js/car/cars.js'), { voiceOf, hasVoice } = await import('../js/audio/voice.js'), { GAIN } = await import('../js/audio/voicegain.js');
let ng = 0; const CALM = []; const ok = (c, m) => { if (!c) ng++; console.log(c ? 'OK ' : 'NG ', m); };
const bayK = (v, inside) => (inside ? 0.9 : v.at === 'mid' ? 0.6 : 0.3); // sound.js の bayK と同じ
// 走らせた音。tune = パーツ
const render = (c, v, sec, f, { muffler = 'stock', inside = false, pop = 0, intake = 'stock', flat = false } = {}) => {
  const p = new Proc(); p.setLayout(c.engineLayout); p.ex = c.exhaust; p.tune = { muffler, flat, pop, intake, turbo: !!c.turbo }; p.inside = inside; if (v) p.setVoice(v);
  const N = Math.floor(48000 * sec / 128) * 128, E = new Float32Array(N), K = v ? bayK(v, inside) : 0, B = [new Float32Array(128), new Float32Array(128)], G = new Float32Array(128); let us = performance.now();
  for (let o = 0; o < N; o += 128) { const [rpm, load] = f(o / 48000); G.fill(0); p.process([], [B, [G]], { rpm: [rpm], load: [load], vtec: [c.vtecRpm && rpm > c.vtecRpm && load > 0.5 ? 1 : 0], cut: [0] }); for (let i = 0; i < 128; i++) E[o + i] = B[0][i] + K * G[i]; }
  return { E, us: (performance.now() - us) / sec };
};
const st = (a) => { let s = 0, d = 0, m = 0; for (let i = 12000; i < a.length; i++) { s += a[i] ** 2; d += (a[i] - a[i - 1]) ** 2; m = Math.max(m, Math.abs(a[i])); } return { db: 10 * Math.log10(s / (a.length - 12000)), hz: Math.sqrt(d / s) * 48000 / 6.283, max: m }; };
// 音色：高さの帯（1/2オクターブ、60Hz〜8kHz）ごとの大きさを、全体をそろえて並べた物
const BANDS = Array.from({ length: 15 }, (_, i) => 60 * 2 ** (i / 2));
const tone = (a) => { const x = a.subarray(12000), r = BANDS.map((f) => { const w = 2 * Math.PI * f / 48000, al = Math.sin(w) / 2.8, b0 = al / (1 + al), a1 = -2 * Math.cos(w) / (1 + al), a2 = (1 - al) / (1 + al); let x1 = 0, x2 = 0, y1 = 0, y2 = 0, s = 0; for (const v of x) { const y = b0 * (v - x2) - a1 * y1 - a2 * y2; x2 = x1; x1 = v; y2 = y1; y1 = y; s += y * y; } return Math.max(-70, 10 * Math.log10(s / x.length + 1e-12)); }), m = r.reduce((p, q) => p + q) / r.length; return r.map((q) => q - m); };
const all = !process.argv[2] || process.argv[2] === 'all', list = CARS.filter((c) => all || process.argv[2].split(',').includes(c.id)), T = [], cost = [0, 0]; let worst = 0, who = '';
for (const c of CARS) if (!hasVoice(c.id) || !GAIN[c.id]) ok(false, `${c.id} 声の値が無い`);
for (const c of list) {
  const v = voiceOf(c), P = [[0.13, -0.5], [0.33, 0.4], [0.55, 1], [0.78, 1], [0.97, 1], [0.6, -0.5]].map(([k, l]) => [Math.max(700, k * c.redline), l]), at = (q) => () => q, bad = [];
  let d = 0, hz = 0, hz0 = 0; const tn = [];
  for (const q of P) { const a = render(c, null, 0.7, at(q)), b = render(c, v, 0.7, at(q), { flat: true }), A = st(a.E), B = st(b.E); cost[0] += a.us; cost[1] += b.us; if (b.us > worst) { worst = b.us; who = `${c.id} ${Math.round(q[0])}rpm`; } d += (B.db - A.db) / P.length; hz += B.hz / P.length; hz0 += A.hz / P.length; if (!(B.max < 1.3) || !Number.isFinite(B.db)) bad.push(`${q} 最大${B.max}`); if (q[1] > 0) tn.push(...tone(b.E)); }
  const kits = []; for (const o of [{ muffler: 'sport', pop: 0.5 }, { muffler: 'straight', pop: 1, intake: 'sport' }, { inside: true }, { muffler: 'straight', inside: true }]) { const B = st(render(c, v, 0.8, (t) => (t < 0.5 ? [c.redline * 0.9, 1] : [c.redline * 0.7, -0.5]), o).E); kits.push(B.db); if (!(B.max < 1.6) || !Number.isFinite(B.db)) bad.push(`${JSON.stringify(o)} 最大${B.max}`); }
  if (!(kits[1] > kits[0] - 1)) bad.push('直管がスポーツより小さい');
  { // 純正の静かさ（v0.172）：下げる前との差と、スポーツとの差（巡航・全開）
    const g = (o, l) => st(render(c, v, 0.6, () => [c.redline * (l < 1 ? 0.4 : 0.8), l], o).E).db, r = [0.3, 1].flatMap((l) => { const n = g({}, l); return [n - g({ flat: true }, l), n - g({ muffler: 'sport' }, l)]; });
    CALM.push(r); if (r[0] > -1.5 || r[2] > -2.5 || r[3] > -2.5) bad.push('純正が静かでない ' + r.map((x) => x.toFixed(1)));
  }
  if (Math.abs(d + 1.8) > 1) bad.push(`大きさの差 ${d.toFixed(1)}dB`);
  T.push({ id: c.id, lay: c.engineLayout, tn, hz });
  if (!all || bad.length) console.log(c.id, `枝管${v.runner[0].toFixed(2)} 主管${v.main.toFixed(2)} φ${v.dia} タイコ${v.can.map((x) => +x.toFixed(2))}｜差${d.toFixed(1)}dB 明るさ${hz0.toFixed(0)}→${hz.toFixed(0)}Hz パーツ ${kits.map((x) => x.toFixed(1))}`);
  if (bad.length) ok(false, `${c.id} ${bad.join('、')}`);
  if (process.argv[3]) {
    const F = (t) => (t < 1.2 ? [c.idleRpm || 850, -0.5] : t < 5.7 ? [1500 + (c.redline - 1500) * ((t - 1.2) / 4.5), 1] : t < 8.2 ? [c.redline - (c.redline - 2500) * ((t - 5.7) / 2.5), -0.5] : [c.idleRpm || 850, -0.5]), a = render(c, v, 9, F).E;
    const b = Buffer.alloc(44 + a.length * 2); b.write('RIFF', 0); b.writeUInt32LE(36 + a.length * 2, 4); b.write('WAVEfmt ', 8); b.writeUInt32LE(16, 16); b.writeUInt16LE(1, 20); b.writeUInt16LE(1, 22); b.writeUInt32LE(48000, 24); b.writeUInt32LE(96000, 28); b.writeUInt16LE(2, 32); b.writeUInt16LE(16, 34); b.write('data', 36); b.writeUInt32LE(a.length * 2, 40);
    a.forEach((x, i) => b.writeInt16LE(Math.round(Math.max(-1, Math.min(1, x * 0.75)) * 32767), 44 + i * 2)); fs.mkdirSync(process.argv[3], { recursive: true }); fs.writeFileSync(`${process.argv[3]}/${c.id}.wav`, b);
  }
}
const n = list.length * 6; console.log(`${list.length}台　計算 1秒ぶんの平均 ${(cost[0] / n).toFixed(1)}→${(cost[1] / n).toFixed(1)}ms、いちばん重い所 ${worst.toFixed(1)}ms（${who}）`); ok(cost[1] < cost[0] * 1.35, '計算の量');
{ const m = (i) => { const a = CALM.map((r) => r[i]).sort((x, y) => x - y); return `${a[a.length >> 1].toFixed(1)}（${a[0].toFixed(1)}〜${a.at(-1).toFixed(1)}）`; }; console.log(`純正 dB：前の版との差 巡航 ${m(0)}・全開 ${m(2)}、スポーツとの差 巡航 ${m(1)}・全開 ${m(3)}`); }
if (all) { // 同じエンジンの形の中で、音色の差（dB）が小さい組
  const R = []; for (let i = 0; i < T.length; i++) for (let j = 0; j < i; j++) if (T[i].lay === T[j].lay) R.push([Math.sqrt(T[i].tn.reduce((s, x, k) => s + (x - T[j].tn[k]) ** 2, 0) / T[i].tn.length), T[j].id, T[i].id]);
  R.sort((a, b) => a[0] - b[0]); console.log('音色が近い組', R.slice(0, 14).map((r) => `${r[1]}・${r[2]} ${r[0].toFixed(1)}`).join('、')); console.log('まん中の差', R[R.length >> 1][0].toFixed(1), 'dB'); T.sort((a, b) => a.hz - b.hz); console.log('こもった音→明るい音', T.map((t) => `${t.id} ${t.hz.toFixed(0)}`).join('、'));
}
console.log(ng ? `NG ${ng}件` : '全部OK');
