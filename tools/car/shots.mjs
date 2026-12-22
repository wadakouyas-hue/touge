// 何台もまとめて撮り、1枚に並べる材料を作る: node tools/car/shots.mjs <glb のフォルダ> <保存先のフォルダ> id id ...（要 http.server 8123）
import fs from 'fs';
import pw from '/opt/node-tools/node_modules/playwright/index.js';
const [dir, out, ...ids] = process.argv.slice(2);
const b = await pw.chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
const p = await b.newPage(); p.on('pageerror', (e) => console.log('ERR', e.message));
await p.route('**/models/*.glb', (r) => { const f = dir + '/' + r.request().url().split('/').pop(); return fs.existsSync(f) ? r.fulfill({ body: fs.readFileSync(f), contentType: 'model/gltf-binary' }) : r.continue(); });
await p.goto('http://localhost:8123/tools/car/view.html'); await p.waitForFunction('window.ready');
for (const id of ids) for (const [d, w, h, s] of [['fq', 760, 500], ['rq', 760, 500], ['side', 760, 300, 145], ['front', 380, 300, 145], ['rear', 380, 300, 145]])
  fs.writeFileSync(`${out}/${id}_${d}.png`, Buffer.from((await p.evaluate((a) => shoot(...a), [id, d, w, h, s])).split(',')[1], 'base64'));
await b.close();
