// 車の選択画面の絵を作る。車を足したら実行: python3 -m http.server 8123 & node tools/make_thumbs.mjs
import fs from 'fs';
import { execFileSync } from 'child_process';
import pw from '/opt/node-tools/node_modules/playwright/index.js';
const b = await pw.chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
const p = await b.newPage(); p.on('pageerror', (e) => console.log('ERR', e.message));
await p.goto('http://localhost:8123/tools/make_thumbs.html'); await p.waitForFunction('window.ready');
fs.mkdirSync('img/cars', { recursive: true });
for (const id of await p.evaluate('ids')) fs.writeFileSync(`img/cars/${id}.png`, Buffer.from((await p.evaluate((i) => shoot(i), id)).split(',')[1], 'base64'));
fs.writeFileSync('img/cars/crx_ef8_ai.png', Buffer.from((await p.evaluate(() => shoot('crx_ef8', 0x141519))).split(',')[1], 'base64')); execFileSync('python3', ['-c', "from PIL import Image; p='img/cars/crx_ef8_ai.png'; i=Image.open(p); i.crop(i.getbbox()).save(p)"]); // 開始画面の黒い CR-X（AI）
await b.close();
