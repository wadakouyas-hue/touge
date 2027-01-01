// ドレスアップを付けた車を並べる：node tools/shot_dress.mjs <保存先.png> <車,車,…> '[{"roof":"box","nose":"guard"},…]'（車1台 = 1段、組み合わせは車ごとに順に使う。要 http.server 8123）
import pw from './browser.mjs';
const [out, ids, sets = '[{}]', light = ''] = process.argv.slice(2);
const b = await pw.chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
const list = ids.split(','), p = await b.newPage({ viewport: { width: 3 * (+process.env.W || 400), height: (+process.env.H || 250) * list.length } }); p.on('pageerror', (e) => console.log('エラー', e.message)); p.on('console', (m) => (m.type() === 'error' || / \d+ms$/.test(m.text())) && console.log(m.text()));
await p.route('**/kit.html', (r) => r.fulfill({ contentType: 'text/html', body: '<script type="importmap">{"imports":{"three":"./vendor/three.module.js"}}</script><body style="margin:0"><canvas id=c></canvas>' }));
await p.goto('http://localhost:8123/kit.html');
await p.evaluate(async ([list, sets, light]) => {
  const THREE = await import('three'), { buildCarModel } = await import('./js/car/model.js'), { carById } = await import('./js/car/cars.js'), { Vehicle } = await import('./js/car/vehicle.js'), { widthFor } = await import('./js/car/tires.js'), { partFits } = await import('./js/car/driveparts.js'), { dressNow, dressOf, liftOf, leanOf } = await import('./js/car/dressparts.js'), { shapeById } = await import('./js/car/paints.js');
  const r = new THREE.WebGLRenderer({ canvas: document.getElementById('c'), antialias: true, preserveDrawingBuffer: true }), H = innerHeight / list.length, C = innerWidth / 3; r.setSize(C * 3, H * list.length); r.setScissorTest(true); r.autoClear = false;
  for (const [k, id] of list.entries()) {
    const s = carById(id), c = new Vehicle(s, { ground: () => ({ h: 0, nx: 0, ny: 1, nz: 0, surf: { mu: 1, rough: 0, rolling: 0 }, bump: 0 }) }); s.stockTireWidth = s.tireWidth; const tw = s.tireWidth;
    const scene = new THREE.Scene(); scene.background = new THREE.Color(0xb8c4cc); scene.add(new THREE.HemisphereLight(0xffffff, 0x888888, 1.6)); const d = new THREE.DirectionalLight(0xffffff, 2); d.position.set(-3, 5, -4); scene.add(d);
    const q = sets[k % sets.length], D = dressNow(s, q), m = buildCarModel(s, undefined, light); await m.glbReady; s.liftH = liftOf(D.lift); s.liftK = dressOf('lift', D.lift)?.k; c.setParts(q); c.setSuspension('stock'); c.setTire('sportRadial', widthFor(s, q.width || 'auto')); m.setWheels({ width: s.tireWidth, inch: s.inchUp, rimw: s.rimJ, shape: shapeById(q.shape)?.rim ?? null, rim: null, side: null, mud: !!q.mud }); const t0 = performance.now(); m.setKit({ wide: q.wide, aero: q.aero, ...D }); console.log(id, Math.round(performance.now() - t0) + 'ms'); m.root.position.y = s.cgHeight; scene.add(m.root); for (const w of m.wheelSet) scene.add(w);
    c.wheels.forEach((w, i) => { const [an, up] = leanOf(s.camX, w.left, c.radius(w), (s.tireWidth + (i > 1 ? s.tireStagger || 0 : 0)) / 1000); m.wheels[i].steerG.rotation.z = an; m.wheels[i].steerG.position.set(w.hp.x, c.radius(w) + up, w.hp.z); if (!w.left) m.wheels[i].spinG.rotation.y = 0; scene.add(m.wheels[i].steerG); });
    const S = Math.max(1, s.length / 4.4), at = new THREE.Vector3(0, s.height * 0.42, 0), y = H * (list.length - 1 - k);
    [[-3.6, 1.5, -4.4], [3.6, 1.8, 4.4], [6.4, 0.9, 0]].forEach((v, i) => { const cam = new THREE.PerspectiveCamera(30, C / H, 0.1, 50); cam.position.set(v[0] * S, v[1], v[2] * S); cam.lookAt(at); r.setViewport(i * C, y, C, H); r.setScissor(i * C, y, C, H); r.clear(); r.render(scene, cam); });
  }
}, [list, JSON.parse(sets), !!light]);
await p.locator('#c').screenshot({ path: out }); await b.close();
