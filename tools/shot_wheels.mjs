// ホイールの形・色とタイヤの飾りを並べて見る：node tools/shot_wheels.mjs <保存先.png> <車,車,…>（要 http.server 8123）。1台 = 2段（上 = 形、下 = 飾りとマッドテレーン）
import pw from './browser.mjs';
const [out, ids] = process.argv.slice(2), list = ids.split(',');
const b = await pw.chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
const p = await b.newPage({ viewport: { width: 1690, height: 390 * list.length } }); p.on('pageerror', (e) => console.log('エラー', e.message)); p.on('console', (m) => m.type() === 'error' && console.log(m.text()));
await p.route('**/kit.html', (r) => r.fulfill({ contentType: 'text/html', body: '<script type="importmap">{"imports":{"three":"./vendor/three.module.js"}}</script><body style="margin:0"><canvas id=c></canvas>' }));
await p.goto('http://localhost:8123/kit.html');
console.log(await p.evaluate(async (list) => {
  const THREE = await import('three'), { buildCarModel } = await import('./js/car/model.js'), { carById } = await import('./js/car/cars.js'), { SHAPES, RIM_COLORS, SIDES } = await import('./js/car/paints.js');
  const r = new THREE.WebGLRenderer({ canvas: document.getElementById('c'), antialias: true, preserveDrawingBuffer: true }), C = 13, Z = 130, H = 195; r.setSize(C * Z, H * 2 * list.length); r.setScissorTest(true); r.autoClear = false; const info = [];
  for (const [k, id] of list.entries()) {
    const s = carById(id), m = buildCarModel({ ...s, glb: false }), scene = new THREE.Scene(); scene.background = new THREE.Color(0x8f9aa0); scene.add(new THREE.HemisphereLight(0xffffff, 0x888888, 1.6)); const d = new THREE.DirectionalLight(0xffffff, 2); d.position.set(3, 5, -2); scene.add(d); const w = m.wheels[1]; scene.add(w.steerG);
    const cam = new THREE.PerspectiveCamera(20, Z / H, 0.1, 20), D = s.tireRadius * 7.5;
    const row = [[null, ...SHAPES].map((q, i) => ({ shape: q?.rim ?? null, rim: RIM_COLORS[i - 1]?.hex ?? null, side: null, mud: false })), [...SIDES, null, ...SIDES].map((q, i) => ({ shape: null, rim: null, side: q, mud: i > 5 }))];
    row.forEach((L, y) => L.forEach((q, i) => { m.setWheels(q); let n = 0; w.spinG.traverse((o) => { if (o.isMesh) n += o.geometry.attributes.position.count / 3; }); if (!k) info.push(n);
      const a = i % 2 ? 0.7 : 0.15; cam.position.set(D * Math.cos(a), 0.15, -D * Math.sin(a)); cam.lookAt(0, 0, 0); const Y = H * (2 * list.length - 1 - 2 * k - y); r.setViewport(i * Z, Y, Z, H); r.setScissor(i * Z, Y, Z, H); r.clear(); r.render(scene, cam); }));
  }
  return '面の数（1本）' + info.join(' ');
}, list));
await p.locator('#c').screenshot({ path: out }); await b.close();
