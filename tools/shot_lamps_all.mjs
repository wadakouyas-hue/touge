// 全車の灯を1枚ずつ並べて撮る（前 = 点灯、後ろ = 尾灯だけ、後ろ = 制動灯）。使い方: node tools/shot_lamps_all.mjs <保存先.png> [車id,…]（要 http.server 8123）
import pw from './browser.mjs';
const [out, ids] = process.argv.slice(2);
const b = await pw.chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
const p = await b.newPage({ viewport: { width: 1920, height: 1000 } }); p.on('pageerror', (e) => console.log('エラー', e.message));
await p.route('**/lampsheet.html', (r) => r.fulfill({ contentType: 'text/html', body: '<script type="importmap">{"imports":{"three":"./vendor/three.module.js"}}</script><body style="margin:0;background:#000">' }));
await p.goto('http://localhost:8123/lampsheet.html');
const info = await p.evaluate(async (ids) => {
  const THREE = await import('three'), { CARS } = await import('./js/car/cars.js'), { buildCarModel } = await import('./js/car/model.js'), L = await import('./js/car/lights.js');
  const list = CARS.filter((c) => !ids || ids.split(',').includes(c.id)), W = 160, H = 100, cols = 12, R = new THREE.WebGLRenderer({ antialias: true }), res = [];
  const cv = document.createElement('canvas'); cv.width = W * cols; cv.height = H * Math.ceil(list.length / 4); const g = cv.getContext('2d'); document.body.append(cv); R.setSize(W, H); g.font = '11px sans-serif'; g.fillStyle = '#fff';
  for (const [n, spec] of list.entries()) {
    const m = buildCarModel(spec); await m.glbReady; const s = new THREE.Scene(); s.background = new THREE.Color(0x10131c); s.add(m.root, new THREE.HemisphereLight(0x8899bb, 0x333333, 0.7)); if (m.lamp.pop) m.lamp.pop.visible = true;
    const fl = new L.Flares(m.root), col = L.kelvin(L.LAMPS[L.lampKind(spec.id)].k);
    for (let k = 0; k < 3; k++) {
      L.lightMats(Object.values(m.lampM), 1, k === 2 ? 1 : 0); const c = new THREE.PerspectiveCamera(34, W / H, 0.1, 100); c.position.set(1.7, 0.7, k ? 7.5 : -7.5); c.lookAt(0, 0, 0);
      m.root.updateMatrixWorld(true); fl.update(m.root, c.position, m.lamp.front, m.lamp.rear, col, 1, k === 2 ? 0.75 : 0.16); R.render(s, c); g.drawImage(R.domElement, ((n % 4) * 3 + k) * W, Math.floor(n / 4) * H);
    }
    g.fillText(`${spec.id} ${L.lampKind(spec.id)}`, (n % 4) * 3 * W + 3, Math.floor(n / 4) * H + 11);
    if (m.lamp.front[2] > -1 || m.lamp.rear[2] < 1) res.push(`${spec.id} 位置が変 ${m.lamp.front} / ${m.lamp.rear}`);
  }
  return res.concat(`${list.length}台`);
}, ids || null);
console.log(info.join('\n')); await p.locator('body > canvas').screenshot({ path: out }); await b.close();
