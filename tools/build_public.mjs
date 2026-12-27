// 公開用の中身を作る（yas 2026-12-27「公開URLをゲーム用の名前に変える」）。
// 作業メモ・道具・説明の書き込みを除き、遊ぶのに要るファイルだけを保存先へ写す。動きは元と同じ。
// 使い方: node tools/build_public.mjs <保存先> <esbuild を入れたフォルダー>   （esbuild は npm i esbuild で入れる）
import fs from 'fs';
import path from 'path';
import { execFileSync } from 'child_process';
import { createRequire } from 'module';
const [out, esb] = process.argv.slice(2);
if (!out || !esb) throw new Error('保存先と esbuild のフォルダーを指定してください');
const root = path.resolve(import.meta.dirname, '..');
const { transformSync } = createRequire(path.resolve(esb) + '/')('esbuild');
const KEEP = /^(css|js|vendor|fonts|img|models|data)\/|^(index\.html|manifest\.json|apple-touch-icon\.png|icon-512\.png|README\.md)$/;
const files = execFileSync('git', ['-c', 'core.quotepath=off', 'ls-files', '-z'], { cwd: root, encoding: 'utf8', maxBuffer: 1e8 }).split('\0').filter((f) => KEEP.test(f) && f !== 'js/moved.js');
// 諸元の中の実車名（画面には出ない name）を、画面と同じ架空の名前に置き換える。id は記録と開放のキーなのでそのまま
const { CAR_INFO } = await import('../js/car/info.js');
const rename = (code) => code.replace(/name:\s*(['"])(Honda|Toyota|Nissan|Subaru|Mazda|BMW|Alfa Romeo|Lotus|Mercedes[^'" ]*|Suzuki|Mitsubishi|Daihatsu|Fuso|[A-Z])[^'"]*\1/g, (all, q, mk, at) => {
  const ids = [...code.slice(Math.max(0, at - 400), at + 400).matchAll(/\bid:\s*['"](\w+)['"]/g)].map((m) => [m[1], Math.abs(m.index - Math.min(400, at))]).filter(([id]) => CAR_INFO[id]).sort((a, b) => a[1] - b[1]);
  return ids.length ? `name:${q}${CAR_INFO[ids[0][0]].maker} ${CAR_INFO[ids[0][0]].jp}${q}` : all;
});
// 前に作った分を消す（.git は残す）
fs.mkdirSync(out, { recursive: true });
for (const f of fs.readdirSync(out)) if (f !== '.git') fs.rmSync(path.join(out, f), { recursive: true });
for (const f of files) {
  const to = path.join(out, f);
  fs.mkdirSync(path.dirname(to), { recursive: true });
  const loader = { '.js': 'js', '.css': 'css' }[path.extname(f)];
  if (loader && !f.startsWith('vendor/')) {
    const r = transformSync(fs.readFileSync(path.join(root, f), 'utf8'), { loader, charset: 'utf8', minifyWhitespace: true, legalComments: 'none', target: 'esnext' });
    fs.writeFileSync(to, /^js\/car\/(cars\d*|specs)\.js$/.test(f) ? rename(r.code) : r.code);
  } else if (f === 'index.html') fs.writeFileSync(to, fs.readFileSync(path.join(root, f), 'utf8').replace('<script type="module" src="js/moved.js"></script>\n', ''));   // 前のURLだけの案内
  else fs.copyFileSync(path.join(root, f), to);
}
fs.writeFileSync(path.join(out, '.nojekyll'), '');
console.log(files.length + ' ファイル → ' + out);
