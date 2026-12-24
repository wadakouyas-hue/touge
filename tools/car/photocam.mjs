// photocam.py が呼ぶ：求めたカメラで models の代わりに glb を撮る。node photocam.mjs <車id> <glb> <cams.json> <保存先>（要 http.server 8123）
import fs from 'fs';
import pw from '/opt/node-tools/node_modules/playwright/index.js';
const [id, glb, cams, out] = process.argv.slice(2), C = JSON.parse(fs.readFileSync(cams));
const b = await pw.chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
const p = await b.newPage(); p.on('pageerror', (e) => console.log('エラー', e.message));
await p.route(`**/models/${id}.glb`, (r) => r.fulfill({ body: fs.readFileSync(glb), contentType: 'model/gltf-binary' }));
await p.goto('http://localhost:8123/tools/car/view.html'); await p.waitForFunction('window.ready');
for (const k in C) {
  const url = await p.evaluate(([id, c]) => shoot(id, 'fq', c.W * 2, c.H * 2, 0, { ...c, f: c.f * 2 }), [id, C[k]]);
  fs.writeFileSync(`${out}/m_${k}.png`, Buffer.from(url.split(',')[1], 'base64'));
}
await b.close();
