// 車の選択画面の絵を作る。車を足したら実行: python3 -m http.server 8123 & node tools/make_thumbs.mjs
import fs from 'fs';
import pw from '/opt/node-tools/node_modules/playwright/index.js';
const b = await pw.chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
const p = await b.newPage(); p.on('pageerror', (e) => console.log('ERR', e.message));
await p.goto('http://localhost:8123/tools/make_thumbs.html'); await p.waitForFunction('window.ready');
fs.mkdirSync('img/cars', { recursive: true });
for (const id of await p.evaluate('ids')) fs.writeFileSync(`img/cars/${id}.png`, Buffer.from((await p.evaluate((i) => shoot(i), id)).split(',')[1], 'base64'));
await b.close();
