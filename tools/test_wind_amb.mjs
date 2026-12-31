// 風の強さと、森のざわめき・風の音の大きさ（v0.168、yas 2026-12-31「その日の風の強さとざわめきが合うように」）。画面なし・数秒
//   使い方: node tools/test_wind_amb.mjs [コースのデータ名,…] [時速 km/h]
//   表 = 5分間の、風で鳴る音だけの大きさ（dB、つまみ・走行中の下げ方も込み）。「差」= いちばん静かな1割と、いちばん大きい1割の差 = 強弱
import { loadCourse } from './load_course.mjs';
import { Course } from '../js/world/course.js';
import { Ambience, BEDS } from '../js/audio/ambience.js';
const names = (process.argv[2] || 'togakushi,course,norikura,venus').split(','), kmh = +(process.argv[3] || 0), WIND = ['leaves', 'air', 'pines', 'grass', 'ridge'];
const P = () => ({ value: 0, setTargetAtTime(v) { this.value = v; } }), node = () => ({ gain: P(), frequency: P(), Q: P(), pan: P(), playbackRate: P(), connect: (x) => x, disconnect() {}, start() {}, stop() {} });
let bad = 0; const db = (e) => 10 * Math.log10(e + 1e-12);
for (const name of names) {
  const c = new Course(loadCourse(name)); console.log(`${name}${kmh ? ` 時速${kmh}km` : ' 停車中'}`); const all = [], leaf = [];
  for (const wind of [0, 0.06, 0.12, 0.4, 0.75, 1]) {
    const ctx = { currentTime: 0, createGain: node, createBiquadFilter: node, createChannelMerger: node, createBufferSource: node, createStereoPanner: node }, A = new Ambience(ctx, c); A.buffer = () => ({}); A.pick = () => {}; const now = {}; A.bed = (k, v) => { now[k] = v; };
    const L = [], S = {}; for (let t = 0, j = 0; t < 300; t += 0.05, j++) { ctx.currentTime = t; const i = Math.floor((0.1 + 0.8 * t / 300) * c.n); A.update(0.05, { pos: { x: c.px[i], y: c.py[i] + 1, z: c.pz[i] }, sky: { season: 'summer', night: false, dusk: false, wet: false, wind }, roofed: false, speed: kmh / 3.6, inside: false }); let e = 0; for (const k of WIND) { const v = (now[k] || 0) * 0.1 * A.out.gain.value; e += v * v; S[k] = (S[k] || 0) + v * v / 6000; } L.push(e); }
    L.sort((a, b) => a - b); const m = db(L.reduce((a, v) => a + v, 0) / L.length); all.push(m); leaf.push(db(S.leaves)); console.log(`  風 ${wind}: 全体 ${m.toFixed(1)}  差 ${(db(L[L.length * 0.9 | 0]) - db(L[L.length * 0.1 | 0])).toFixed(1)}  ` + WIND.filter((k) => S[k] > 1e-10).map((k) => `${k} ${db(S[k]).toFixed(1)}`).join('  '));
  }
  if (all[4] - all[1] < 12 || leaf[4] - leaf[1] < 20) { bad++; console.log('  NG 穏やかな日と強い日の差が小さい', (all[4] - all[1]).toFixed(1)); } else console.log('  ざわめきの差', (leaf[4] - leaf[1]).toFixed(1), 'dB');
  for (let k = 1; k < all.length; k++) if (all[k] < all[k - 1] - 0.8) { bad++; console.log('  NG 風が強いのに小さい'); }
}
console.log(bad ? `NG ${bad}件` : 'OK');
