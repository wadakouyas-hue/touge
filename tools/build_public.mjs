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
execFileSync('python3', ['tools/course/fake_names.py', 'check'], { cwd: root, stdio: 'inherit' }); // 道のデータに実名が残っていたら止まる（v0.182）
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
// 前の版と新しい版のファイルが混ざらないように、読み込む名前に版の印 ?v= を付ける（v0.152、yas の iPhone で古い本体＋新しい css になり画面が崩れた）。
// vendor は変わらないので付けない（付けると three.js が二重に読まれる）。字のファイルは中身の印。確かめは tools/test_mix.mjs
const { createHash } = await import('crypto'), hash = (t) => createHash('sha256').update(t).digest('hex').slice(0, 10), rd = (f) => fs.readFileSync(path.join(out, f)), wr = (f, t) => fs.writeFileSync(path.join(out, f), t);
const code = files.filter((f) => /^(js|css)\//.test(f)), v = hash(Buffer.concat([...code, 'index.html'].map(rd))); let links = 0;
for (const f of code) {
  let t = rd(f).toString();
  if (f.endsWith('.js')) t = t.replace(/((?:from|import)\s*\(?\s*|[[,(]\s*)(["'])(\.\.?\/[^"']+\.js)\2/g, (all, h, q, p) => { const to = path.posix.join(path.posix.dirname(f), p); if (to.startsWith('vendor/') || !files.includes(to)) return all; links++; return `${h}${q}${p}?v=${v}${q}`; }).replace('__BUILD__', v);
  else if (f.endsWith('.css')) t = t.replace(/url\((["']?)(\.\.\/fonts\/[^)"']+)\1\)/g, (all, q, p) => { links++; return `url(${p}?v=${hash(rd(path.posix.join('css', p)))})`; });
  wr(f, t);
}
wr('index.html', rd('index.html').toString().replace('<html lang="ja">', `<html lang="ja" data-v="${v}">`).replace('css/style.css"', `css/style.css?v=${v}"`).replace('js/main.js"', `js/main.js?v=${v}"`));
const left = code.filter((f) => f.endsWith('.js')).flatMap((f) => [...rd(f).toString().matchAll(/["'](\.\.?\/[^"'?]+\.js)["']/g)].filter((m) => !m[1].includes('vendor/')).map((m) => f + ' ' + m[1])); if (left.length || !rd('js/boot.js').includes(v) || (rd('index.html').toString().match(new RegExp(v, 'g')) || []).length !== 3) throw new Error('版の印の付け忘れ: ' + left.join(', '));
console.log('版の印 ' + v + '（' + links + 'か所）');
fs.writeFileSync(path.join(out, '.nojekyll'), '');
console.log(files.length + ' ファイル → ' + out);
