// 車のモデルを撮る: node tools/car/shot_car.mjs <車id> <保存先の頭> [glb（まだ models/ に入れていない物）]（要 http.server 8123）
import fs from 'fs';
import pw from '/opt/node-tools/node_modules/playwright/index.js';
const [id, out, glb] = process.argv.slice(2);
const b = await pw.chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
const p = await b.newPage(); p.on('pageerror', (e) => console.log('ERR', e.message));
if (glb) await p.route('**/models/' + id + '.glb', (r) => r.fulfill({ body: fs.readFileSync(glb), contentType: 'model/gltf-binary' }));
await p.goto('http://localhost:8123/tools/car/view.html'); await p.waitForFunction('window.ready');
for (const [d, w, h, s] of [['fq', 900, 560], ['rq', 900, 560], ['fr', 900, 560], ['z1', 900, 700], ['z2', 900, 700], ['side', 900, 340, 200], ['front', 450, 340, 200], ['rear', 450, 340, 200], ['top', 450, 900, 200]])
  fs.writeFileSync(`${out}_${d}.png`, Buffer.from((await p.evaluate((a) => shoot(...a), [id, d, w, h, s])).split(',')[1], 'base64'));
await b.close();
