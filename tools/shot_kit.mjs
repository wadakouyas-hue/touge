// 見た目のパーツ（エアロ・オーバーフェンダー）を付けた車の写真を並べる：node tools/shot_kit.mjs <保存先.png> <車,車,…> [aero = gt/sport/stock] [wide = wide/stock]（要 http.server 8123）
import pw from '/opt/node-tools/node_modules/playwright/index.js';
const [out, ids, aero = 'gt', wide = 'wide'] = process.argv.slice(2);
const b = await pw.chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
const list = ids.split(','), p = await b.newPage({ viewport: { width: 1200, height: 250 * list.length } }); p.on('pageerror', (e) => console.log('エラー', e.message)); p.on('console', (m) => m.type() === 'error' && console.log(m.text()));
await p.route('**/kit.html', (r) => r.fulfill({ contentType: 'text/html', body: '<script type="importmap">{"imports":{"three":"./vendor/three.module.js"}}</script><body style="margin:0"><canvas id=c></canvas>' }));
await p.goto('http://localhost:8123/kit.html');
await p.evaluate(async ([list, aero, wide]) => {
  const THREE = await import('three'), { buildCarModel } = await import('./js/car/model.js'), { carById } = await import('./js/car/cars.js'), { Vehicle } = await import('./js/car/vehicle.js'), { widthFor } = await import('./js/car/tires.js'), { partFits } = await import('./js/car/driveparts.js');
  const r = new THREE.WebGLRenderer({ canvas: document.getElementById('c'), antialias: true, preserveDrawingBuffer: true }), H = 250; r.setSize(1200, H * list.length); r.setScissorTest(true); r.autoClear = false;
  for (const [k, id] of list.entries()) {
    const s = carById(id), c = new Vehicle(s, { ground: () => ({ h: 0, nx: 0, ny: 1, nz: 0, surf: { mu: 1, rough: 0, rolling: 0 }, bump: 0 }) }); s.stockTireWidth = s.tireWidth; const tw = s.tireWidth;
    const scene = new THREE.Scene(); scene.background = new THREE.Color(0xb8c4cc); scene.add(new THREE.HemisphereLight(0xffffff, 0x888888, 1.6)); const d = new THREE.DirectionalLight(0xffffff, 2); d.position.set(-3, 5, -4); scene.add(d);
    const m = buildCarModel(s); await m.glbReady; c.setParts({ wide, aero }); c.setTire('sportRadial', widthFor(s, 'auto')); m.setKit({ aero: partFits(s, 'aero', aero) ? aero : 'stock', wide }); m.root.position.y = s.cgHeight; scene.add(m.root);
    c.wheels.forEach((w, i) => { m.wheels[i].steerG.position.set(w.hp.x, s.tireRadius, w.hp.z); if (!w.left) m.wheels[i].spinG.rotation.y = 0; scene.add(m.wheels[i].steerG); });
    const S = Math.max(1, s.length / 4.4), at = new THREE.Vector3(0, s.height * 0.42, 0), y = H * (list.length - 1 - k);
    [[-3.6, 1.5, -4.4], [3.6, 1.8, 4.4], [6.4, 0.9, 0]].forEach((v, i) => { const cam = new THREE.PerspectiveCamera(34, 400 / H, 0.1, 50); cam.position.set(v[0] * S, v[1], v[2] * S); cam.lookAt(at); r.setViewport(i * 400, y, 400, H); r.setScissor(i * 400, y, 400, H); r.clear(); r.render(scene, cam); });
  }
}, [list, aero, wide]);
await p.locator('#c').screenshot({ path: out }); await b.close();
