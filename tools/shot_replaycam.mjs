// リプレイの道ばたのカメラの絵を1枚に並べる：node tools/shot_replaycam.mjs <コースid> <保存先.png> [始まりm] [間隔m]（12枚、要 http.server 8123）
import pw from '/opt/node-tools/node_modules/playwright/index.js';
import { openAll } from './garage_open.mjs';
const [id, out, a = 40, d = 70] = process.argv.slice(2);
const b = await pw.chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
const p = await b.newPage({ viewport: { width: 640, height: 360 } }); p.on('pageerror', (e) => console.log('ERR', e.message));
await openAll(p); await p.addInitScript((c) => localStorage.setItem('touge.settings', JSON.stringify({ course: c, v53: true, weather: 'clear', timeMode: 'fixed', time: 12, view: 'chase' })), id);
await p.goto('http://localhost:8123/index.html'); await p.waitForFunction(() => window.__game?.course?.group, null, { timeout: 60000 }); await p.click('#startBtn'); await p.waitForTimeout(500);
const url = await p.evaluate(async ([a, d]) => {
  const g = window.__game, C = g.course, cams = new g.TrackCams(C), cv = document.createElement('canvas'); cv.width = 1920; cv.height = 1440; const x = cv.getContext('2d'), R = g.renderer.render.bind(g.renderer);
  const wait = () => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));
  for (let k = 0; k < 12; k++) {
    const u = a + k * d, q = cams.at(u), c = cams.pick(C.runS(u)); g.car.place(q.x, q.z, C.runYawAt(q.i)); let done = false;
    g.renderer.render = (s, cam) => {
      if (cam === g.camera && !c.chase) { cam.position.set(c.x, c.y, c.z); cam.up.set(0, 1, 0); const l = g.car.pos.clone(); l.y += 0.6; cam.lookAt(l); cam.fov = Math.max(8, Math.min(60, 2 * Math.atan(9 / cam.position.distanceTo(l)) * 57.3)); cam.updateProjectionMatrix(); cam.updateMatrixWorld(); C.updateDetail(cam.position, 1e5); }
      R(s, cam); if (cam === g.camera) { x.drawImage(g.renderer.domElement, k % 3 * 640, Math.floor(k / 3) * 360, 640, 360); done = true; }
    };
    await wait(); while (!done) await wait();
    x.fillStyle = '#fff'; x.font = '20px sans-serif'; x.fillText(`${Math.round(u)}m ${c.chase ? '後ろから' : ''}`, k % 3 * 640 + 10, Math.floor(k / 3) * 360 + 24);
  }
  return cv.toDataURL('image/png');
}, [+a, +d]);
(await import('node:fs')).writeFileSync(out, Buffer.from(url.split(',')[1], 'base64')); await b.close();
