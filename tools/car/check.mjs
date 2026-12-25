// 車を1台足した後の確認をまとめて走らせる：node tools/car/check.mjs <車id> [記録の保存先フォルダ]（要 http.server 8123、3〜6分）
//   NG・失敗・エラーがあれば番号と最後の数行を出して終わる。数値（0-100km/h など）はこの車の行だけを出すので、公表値と見比べる
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
const [id, out = '/tmp/check'] = process.argv.slice(2); fs.mkdirSync(out, { recursive: true });
const J = [
  ['加速とブレーキ', 'tools/test_cars.js'], ['重心の高さ', 'tools/test_height.mjs'],
  ...[0, 1, 2].map((k) => ['設定 ' + k, 'tools/test_setup.mjs', k]), ...[0, 1, 2].map((k) => ['走りのパーツ ' + k, 'tools/test_drive_parts.mjs', k]),
  ['完走 浅川', 'tools/test_real.js', id], ['完走 戸隠 逆向き', 'tools/test_real.js', id, { COURSE: 'togakushi', REV: '1' }], ['完走 ビーナスライン', 'tools/test_real.js', id, { COURSE: 'venus' }],
  ['自動変速', 'tools/test_hand_shift.mjs'], ['変速の音', 'tools/test_shift_sound.mjs'], ['オーバーフェンダーの表', 'tools/make_widefit.mjs', 'check'],
  ['選択画面 選ぶ', 'tools/test_picker.mjs', out + '/pk', 'pc', 'pick'], ['選択画面 開放', 'tools/test_picker.mjs', out + '/pl', 'pc', 'lock'], ['選択画面 絞り込み', 'tools/test_picker_tools.mjs', out + '/pt'],
];
let bad = 0;
const run = ([name, file, ...a]) => new Promise((done) => {
  const env = typeof a.at(-1) === 'object' ? a.pop() : {}, c = spawn('node', [file, ...a.map(String)], { env: { ...process.env, ...env } }); let t = '';
  c.stdout.on('data', (d) => (t += d)); c.stderr.on('data', (d) => (t += d));
  c.on('close', (code) => {
    fs.writeFileSync(`${out}/${name.replace(/ /g, '_')}.txt`, t); const ng = code !== 0 || /\bNG\b|失敗|ERR|エラー|← 大きい/.test(t) || (file.endsWith('test_real.js') && !DONE.test(t)); if (ng) bad++;
    console.log(ng ? 'NG ' : 'OK ', name); if (ng) console.log(t.trimEnd().split('\n').slice(-12).join('\n')); else for (const l of t.split('\n')) if (/^tools\/test_(cars|height)/.test(file) && l.includes(id)) console.log('    ', l); done();
  });
});
const DONE = /FINISHED/, Q = [...J]; await Promise.all(Array.from({ length: Math.min(4, os.cpus().length) }, async () => { while (Q.length) await run(Q.shift()); }));
console.log(bad ? `不合格 ${bad}件（記録 ${out}）` : `全部合格（記録 ${out}）`); process.exit(bad ? 1 : 0);
