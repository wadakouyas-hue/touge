// 公開用の中身で、前の版の画面と新しい版の本体が混ざっても自分で直るか： node tools/test_mix.mjs <build_public の出力フォルダー> [絵.png]
import http from 'http'; import fs from 'fs'; import path from 'path'; import pw from './browser.mjs';
const [, , dir, png] = process.argv, V = fs.readFileSync(dir + '/index.html', 'utf8').match(/data-v="(\w+)"/)[1], OLD = '0123456789', MIME = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.woff2': 'font/woff2', '.png': 'image/png' };
let mixed = false, htmls = 0, reqs = [];
const srv = http.createServer((q, r) => {
  const u = new URL(q.url, 'http://x'), f = u.pathname === '/' ? '/index.html' : decodeURIComponent(u.pathname); reqs.push(q.url); let b; try { b = fs.readFileSync(path.join(dir, path.normalize(f))); } catch (e) { r.writeHead(404); return r.end(); }
  if (f === '/index.html' && ++htmls === 1 && mixed) b = b.toString().replaceAll(V, OLD); // 1回目だけ前の版の画面
  r.writeHead(200, { 'content-type': MIME[path.extname(f)] || 'application/octet-stream', 'cache-control': 'max-age=600' }); r.end(b);
}).listen(0); await new Promise((r) => srv.once('listening', r));
const b = await pw.chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] }); let ng = 0; const ok = (t, v, x = '') => { console.log((v ? 'OK ' : 'NG ') + t, x); if (!v) ng++; };
for (const m of [false, true]) {
  mixed = m; htmls = 0; reqs = []; const p = await (await b.newContext(pw.devices['iPhone 13 landscape'])).newPage(), err = []; p.on('pageerror', (e) => err.push(e.message));
  await p.goto(`http://localhost:${srv.address().port}/?touch=1`); await p.waitForFunction((v) => document.documentElement.dataset.v === v && window.__game && document.body.classList.contains('titling'), V, { timeout: 60000 }).catch(() => {}); await p.waitForTimeout(1500);
  const n = m ? '前の版の画面が残っている時：' : 'ふつうに開いた時：', js = reqs.filter((u) => /^\/(js|css)\//.test(u)), last = js.filter((u) => u.includes(V)).map((u) => u.split('?')[0]);
  ok(n + '新しい版でそろう', await p.evaluate((v) => document.documentElement.dataset.v === v && !!window.__game, V), `画面の取得 ${htmls}回`); ok(n + '誤りなし', !err.length, err.slice(0, 2).join(' ')); ok(n + '印の無い本体を読んでいない', js.every((u) => u.includes('?v=')), js.length + 'ファイル'); ok(n + '読み直しの回数', m ? htmls >= 2 && htmls <= 3 : htmls === 1);
  if (!m) ok(n + '同じ物を二重に読んでいない', new Set(reqs.map((u) => u.split('?')[0])).size === new Set(reqs).size); if (png && m) await p.screenshot({ path: png });
}
await b.close(); srv.close(); console.log(ng ? 'NG ' + ng : 'すべて OK'); process.exit(ng ? 1 : 0);
