// 紹介動画をつなぐ：node tools/pv/cut.mjs <場面の動画> <文字> <音> <できあがり.mp4>
//   場面の順番・文字の出る場面は下の表。音は場面ごとの wav をつなぎ目で少し重ね、全体の大きさを -16 LUFS にそろえる（2回計算）
import { SHOTS } from './shots.mjs';
import { execFileSync, spawnSync } from 'node:child_process';
const [V, T, A, out] = process.argv.slice(2), L = SHOTS.map((s) => s.id), len = Object.fromEntries(SHOTS.map((s) => [s.id, Math.round(s.sec * 30) / 30]));
let t = 0; const at = {}; for (const id of L) { at[id] = t; t += len[id]; } const total = t;
// [文字, 出始めの場面, ずらす秒, 消える場面（その場面の終わりまで）, ふわっと出る秒]
const TX = [['open', 'a1', 1.0, 'a1', 0.5], ['title', 'a2', 0.35, 'a3', 0.3], ['spring', 'sp1', 0.1, 'sp2', 0.2], ['summer', 'su1', 0.1, 'su2', 0.2], ['autumn', 'au1', 0.1, 'au2', 0.2], ['winter', 'wi1', 0.1, 'wi2', 0.2],
  ...L.filter((id) => /^[ct]\d/.test(id)).map((id) => [id, id, 0, id, 0]), ['m1', 'm1', 0.15, 'm1', 0.2], ['m2', 'm2', 0.15, 'm2', 0.2], ['m3', 'm3', 0, 'm3', 0], ['night', 'n1', 0.15, 'n1b', 0.2], ['zukan', 'n2', 0.15, 'n3', 0.2], ['practice', 'd1', 0.1, 'd2', 0.2], ['end', 'e1', 0.7, 'e1', 0.6]];
const vi = L.flatMap((id) => ['-i', `${V}/${id}.mp4`]), span = ([, a, o, b]) => [at[a] + o, at[b] + len[b]], ti = TX.flatMap((x) => { const [s, e] = span(x); return ['-loop', '1', '-framerate', '30', '-t', (e - s).toFixed(3), '-itsoffset', s.toFixed(3), '-i', `${T}/t_${x[0]}.png`]; }) /* 出ている間の分だけ読む（全部の長さ分読むと3倍遅い） */; let g = L.map((_, i) => `[${i}:v]`).join('') + `concat=n=${L.length}:v=1:a=0,fade=t=in:d=0.6,fade=t=out:st=${(total - 0.5).toFixed(3)}:d=0.5[v0];`;
TX.forEach((x, n) => { const [s] = span(x), f = x[4], i = L.length + n; g += `[${i}:v]format=rgba${f ? `,fade=t=in:st=${s.toFixed(3)}:d=${f}:alpha=1` : ''}[x${n}];[v${n}][x${n}]overlay=eof_action=pass[v${n + 1}];`; });
// 音：各場面の頭と終わりを 0.06秒でなめらかに。車や場面で大きさが最大25dB ちがうので、差を4分の1まで縮める（スマホでも聞こえるように）
const gain = process.env.LIST ? {} : Object.fromEntries(L.map((id) => { const o = spawnSync('ffmpeg', ['-hide_banner', '-i', `${A}/${id}.wav`, '-af', 'volumedetect', '-f', 'null', '-'], { encoding: 'utf8' }).stderr; return [id, 0.75 * (-26 - +o.match(/mean_volume: ([-\d.]+)/)[1])]; }));
const base = L.length + TX.length, ai = L.flatMap((id) => ['-i', `${A}/${id}.wav`]);
L.forEach((id, k) => { const d = len[id] + 0.06; g += `[${base + k}:a]atrim=0:${d.toFixed(3)},asetpts=PTS-STARTPTS,aresample=48000,volume=${(gain[id] || 0).toFixed(2)}dB,afade=t=in:d=${k ? 0.06 : 0.8},afade=t=out:st=${(d - 0.06).toFixed(3)}:d=0.06,adelay=${Math.round(at[id] * 1000)}:all=1[a${k}];`; });
g += L.map((_, k) => `[a${k}]`).join('') + `amix=inputs=${L.length}:normalize=0:duration=longest,atrim=0:${total.toFixed(3)},afade=t=out:st=${(total - 1.2).toFixed(3)}:d=1.2`;
if (process.env.LIST) { console.log(total.toFixed(2), at); process.exit(); }
// 1回目：音だけ計算して大きさを測る
const g1 = g.slice(g.indexOf(`[${base}:a]`)).replace(/\[(\d+):a\]/g, (_, n) => `[${n - base}:a]`), r = spawnSync('ffmpeg', ['-hide_banner', '-nostats', ...ai, '-filter_complex', g1 + ',loudnorm=I=-16:TP=-1.5:LRA=11:print_format=json[o]', '-map', '[o]', '-f', 'null', '-'], { encoding: 'utf8' }).stderr, m = JSON.parse(r.slice(r.lastIndexOf('{'), r.lastIndexOf('}') + 1)); console.log('もとの音の大きさ', m.input_i, 'LUFS、最大', m.input_tp);
g += `,loudnorm=I=-16:TP=-1.5:LRA=11:measured_I=${m.input_i}:measured_TP=${m.input_tp}:measured_LRA=${m.input_lra}:measured_thresh=${m.input_thresh}:offset=${m.target_offset}:linear=true,aresample=48000[a]`;
execFileSync('ffmpeg', ['-y', '-loglevel', 'error', ...vi, ...ti, ...ai, '-filter_complex', g, '-map', `[v${TX.length}]`, '-map', '[a]', '-r', '30', '-c:v', 'libx264', '-preset', 'fast', '-crf', '21', '-maxrate', '12M', '-bufsize', '24M', '-pix_fmt', 'yuv420p', '-profile:v', 'high', '-c:a', 'aac', '-b:a', '192k', '-movflags', '+faststart', '-t', total.toFixed(3), out], { stdio: 'inherit' });
console.log(out, total.toFixed(2), '秒');
