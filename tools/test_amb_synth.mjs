// 環境音の1つずつの検査（v0.162、画面なし・約10秒）。使い方: node tools/test_amb_synth.mjs [音の名前,…] [保存先フォルダー]
//   数でない値・無音・いきなり始まる/終わる音（プツッと鳴る）・続く音の細かい飛び（割れて聞こえる元）・作る時間・出番があるかを調べる
import fs from 'fs';
import { SR, peak } from '../js/audio/synth.js';
import { BEDS, LEVEL, CALLS } from '../js/audio/ambience.js';
const only = process.argv[2]?.split(','), dir = process.argv[3]; let bad = 0, bytes = 0; const ng = (...a) => { bad++; console.log('NG', ...a); };
const wav = (x) => { const b = Buffer.alloc(44 + x.length * 2); b.write('RIFF'); b.writeUInt32LE(36 + x.length * 2, 4); b.write('WAVEfmt ', 8); b.writeUInt32LE(16, 16); b.writeUInt16LE(1, 20); b.writeUInt16LE(1, 22); b.writeUInt32LE(SR, 24); b.writeUInt32LE(SR * 2, 28); b.writeUInt16LE(2, 32); b.writeUInt16LE(16, 34); b.write('data', 36); b.writeUInt32LE(x.length * 2, 40); x.forEach((v, i) => b.writeInt16LE(Math.round(Math.max(-1, Math.min(1, v)) * 32000), 44 + i * 2)); return b; };
// 出番：季節・時刻・場所をいろいろ変えて、いちばん出やすい時の値
const SC = []; for (const season of ['spring', 'summer', 'autumn', 'winter']) for (const night of [false, true]) for (const wet of [false, true]) for (const dusk of [false, true]) for (const y of [400, 900, 1400, 1900, 2500]) for (const w of [{ town: 1 }, { wood: 1, pine: 0.2 }, { wood: 1, pine: 1 }, { field: 1 }, { meadow: 1 }, { wood: 0.6, water: 1 }]) SC.push({ season, night, wet, dusk, y, town: 0, wood: 0, pine: 0, field: 0, meadow: 0, water: 0, pads: false, temple: !!w.town, high: Math.max(0, Math.min(1, (y - 1100) / 1400)), ...w });
for (const [k, fn] of [...Object.entries(BEDS).map(([k, f]) => [k, f]), ...Object.entries(CALLS).map(([k, c]) => [k, c[0]])]) {
  if (only?.[0] && !only.includes(k)) continue; const bed = k in BEDS, t0 = performance.now(), x = fn(), ms = performance.now() - t0; bytes += x.length * 4; if (!bed) peak(x);
  let e = 0, m = 0, nan = 0; for (const v of x) { if (!Number.isFinite(v)) nan++; e += v * v; m = Math.max(m, Math.abs(v)); } const rms = Math.sqrt(e / x.length);
  if (nan) ng(k, '数でない値', nan); if (!(rms > 0.01)) ng(k, '無音', rms); if (ms > 120) ng(k, '作るのが遅い', ms.toFixed(0), 'ms');
  if (!bed && (Math.abs(x[0]) > 0.05 || Math.abs(x.at(-1)) > 0.05)) ng(k, '始まりか終わりがいきなり', x[0].toFixed(2), x.at(-1).toFixed(2));
  const L = ['air', 'ridge', 'town'].includes(k) ? 600 : 120, E = []; for (let i = 0; i + L < x.length; i += L) { let q = 0; for (let j = 0; j < L; j++) q += x[i + j] ** 2; E.push(Math.sqrt(q / L)); } let jump = 0; for (let i = 1; i < E.length; i++) if (E[i] > 2.2 * Math.max(rms * 0.5, E[i - 1])) jump++;
  if (bed && ['air', 'leaves', 'pines', 'grass', 'ridge', 'town'].includes(k) && (jump > 2 || m / rms > 7)) ng(k, '割れて聞こえる', jump, (m / rms).toFixed(1));
  if (bed && Math.abs(x[0] - x.at(-1)) > 6 * rms) ng(k, '輪の継ぎ目');
  const use = Math.max(...SC.map((E) => (bed ? LEVEL[k](E) : CALLS[k][1](E)))); if (!(use > (bed ? 0.01 : 0.2)) || SC.some((E) => !Number.isFinite(bed ? LEVEL[k](E) : CALLS[k][1](E)))) ng(k, '出番が無い', use);
  console.log(`${bed ? '続く' : '時々'} ${k.padEnd(14)} ${(x.length / SR).toFixed(1)}秒 作る ${ms.toFixed(0)}ms 山/平均 ${(m / rms).toFixed(1)} 飛び ${jump} 出番 ${use.toFixed(2)}`); if (dir) fs.writeFileSync(`${dir}/${k}.wav`, wav(x));
}
console.log(`続く音 ${Object.keys(BEDS).length}・時々の音 ${Object.keys(CALLS).length}、全部で ${(bytes / 1e6).toFixed(0)}MB`); console.log(bad ? `NG ${bad}件` : 'すべて OK');
