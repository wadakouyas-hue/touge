// 測点を指定して画面を撮る（車は置かず、道の上のカメラから進む向きを見る）
// 使い方: node tools/shot_at.mjs togakushi /tmp/x '[{"m":100},{"m":8150,"h":3,"yaw":20,"off":2,"back":0}]'  → /tmp/x_100.png …
// REV=1 で逆走（高速道路は上り線）。CLEAN=1 で文字やメーターを消す。h=路面からの高さ、yaw=右向きの角度(度)、off=右への距離、pitch=上向きの角度(度)、look=[x,z] でその座標の方を見る、time・weather・season・rev も可
import pw from './browser.mjs';
const [course, out, list] = process.argv.slice(2);
const b = await pw.chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
const p = await b.newPage({ viewport: { width: 1280, height: 720 } });
p.on('pageerror', (e) => console.log('エラー', e.message));
await p.addInitScript((c) => localStorage.setItem('touge.settings', JSON.stringify({ course: c[0], reverse: c[1] })), [course, !!process.env.REV]);
await p.goto('http://localhost:8123/index.html');
await p.waitForFunction(() => window.__game && window.__game.course && window.__game.course.group, null, { timeout: 30000 });
await p.click('#startBtn');
for (const [k, q] of JSON.parse(list).entries()) {
  await p.evaluate((q) => {
    const g = window.__game, c = g.course, s = c.sOfPt(q.m), i = c.idxAtS(s), yaw = c.yawAt(i) + (q.rev ? Math.PI : 0);
    g.setSky({ weather: q.weather || 'clear', time: q.time ?? 14, flow: 0, auto: false, mist: q.mist || null, season: q.season }); // mist = 'valley' / 'mountain' でも可
    const y0 = c.yawAt(i), rx = Math.cos(y0), rz = -Math.sin(y0), off = q.off || 0;
    g.car.place(c.px[i], c.pz[i], y0);
    if (!g._r) g._r = g.renderer.render.bind(g.renderer);
    g.renderer.render = (sc, cam) => {
      if (cam.isPerspectiveCamera) {
        cam.position.set(c.px[i] + rx * off, c.py[i] + (q.h || 1.6), c.pz[i] + rz * off);
        const a = q.look ? Math.atan2(cam.position.x - q.look[0], cam.position.z - q.look[1]) : yaw - (q.yaw || 0) * Math.PI / 180, e = (q.pitch || 0) * Math.PI / 180;
        cam.up.set(0, 1, 0); cam.lookAt(cam.position.x - Math.sin(a) * Math.cos(e), cam.position.y + Math.sin(e), cam.position.z - Math.cos(a) * Math.cos(e));
        cam.fov = q.fov || 60; cam.updateProjectionMatrix(); cam.updateMatrixWorld();
      }
      g._r(sc, cam);
    };
  }, q);
  if (process.env.CLEAN) await p.addStyleTag({ content: '#hud, #message, .msg, #msg { visibility: hidden !important; } #hud * { visibility: hidden !important; }' });
  await p.waitForTimeout(1800);
  await p.screenshot({ path: `${out}_${k}.png` });
}
await b.close();
