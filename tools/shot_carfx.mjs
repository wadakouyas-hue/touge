// 火花・マフラーの火・煙の見え方を、1コマずつ進めて並べて撮る（要 http.server 8123）
//   node tools/shot_carfx.mjs <車id> <コース> <保存先.jpg> '[{"fx":"tongue","t":0.05,"time":22,"view":[1.2,0.9,5]}]' [phone]
//   fx = lick・tongue・blue・ball・spit・twin（火）、spark（底の火花）、steam（湯気）、soot（黒い煙）。t = 出てからの秒、kmh、view = [右, 上, 後ろ] m、at = 見る高さ、fov
import { writeFileSync, mkdirSync } from 'node:fs'; import { execFileSync } from 'node:child_process';
import pw from './browser.mjs'; import { openAll } from './garage_open.mjs';
const [id, course, out, list, phone] = process.argv.slice(2), L = JSON.parse(list);
const b = await pw.chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
const p = await b.newPage({ viewport: phone ? { width: 844, height: 390 } : { width: 800, height: 450 } }); p.on('pageerror', (e) => console.log('エラー', e.message)); p.on('console', (m) => /error|WebGL/i.test(m.type() + m.text()) && !/404/.test(m.text()) && console.log(m.text().slice(0, 600)));
await openAll(p); await p.addInitScript(([c, id]) => localStorage.setItem('touge.settings', JSON.stringify({ course: c, car: id, view: 'chase' })), [course, id]);
await p.goto('http://localhost:8123/index.html' + (phone ? '?touch=1' : '')); await p.waitForFunction(() => window.__game?.course?.group && window.__game.model.lamp, null, { timeout: 40000 }); await p.evaluate(() => window.__game.model.glbReady);
await p.evaluate(() => { window._raf = window.requestAnimationFrame.bind(window); window.requestAnimationFrame = (f) => { window._f = f; return 0; }; }); await p.click('#startBtn'); await p.waitForTimeout(400);
const dir = out.replace(/\.\w+$/, '') + '_parts'; mkdirSync(dir, { recursive: true }); const files = [];
for (const [k, q] of L.entries()) {
  const url = await p.evaluate((q) => {
    const g = __game, c = g.course, F = g.carFx, i = c.idxAtS(c.sOfPt(q.m ?? 40)), y = c.yawAt(i), v = (q.kmh ?? 60) / 3.6, S = g.car.spec, fx = -Math.sin(y), fz = -Math.cos(y);
    g.setSky({ weather: 'clear', time: q.time ?? 22, flow: 0, auto: false, mist: null, season: q.season || 'summer' }); g._step ||= g.car.step.bind(g.car); delete g.car.speed; g.car.speed = 0; g.car.place(c.px[i], c.pz[i], y); g.car.step = () => {};
    let n = window._n = (window._n || performance.now()); for (let j = 0; j < 2; j++) { n = window._n += 16.7; window._f(n); } // 空・灯を今の時刻に
    F.clear(); F.run = 0; F.lastLick = 9; const seed = Math.random; let r = (q.seed ?? 7) * 7919; Math.random = () => (r = (r * 16807) % 2147483647) / 2147483647;
    g.car.vel.set(fx * v, 0, fz * v); g.car.rpm = q.rpm ?? 3000; g.car.input.throttle = q.fx === 'soot' ? 1 : 0; F.thr = 0; Object.defineProperty(g.car, 'speed', { value: v, configurable: true, writable: true });
    const dt = 1 / 60, env = { cold: q.fx === 'steam' ? 1 : 0, light: 1 - 0.85 * g.sky.darkness, H: g.renderer.domElement.height / 2 }, N = Math.max(1, Math.round((q.t ?? 0.05) / dt)); let made = 0;
    for (let j = 0; j < N; j++) { g.car.pos.x += fx * v * dt; g.car.pos.z += fz * v * dt; g.car.pos.y = c.heightAt(g.car.pos.x, g.car.pos.z, null, g.car.pos.y).h + S.cgHeight;
      if (j === 0 && F.constructor && ['lick', 'tongue', 'blue', 'ball', 'spit', 'twin'].includes(q.fx)) { F.back.set(-fx, 0, -fz); F.fire(q.fx, q.a ?? 1); }
      if (q.fx === 'spark') for (let e = 0; e < 2; e++) { const P = F.at(F.belly[e], F.v); F.spark(P, c.heightAt(P.x, P.z, {}, P.y).h, 0.7); }
      F.update(dt, null, env); }
    Math.random = seed; { const P = g.car.pos.clone(), tick = F.update; F.update = () => {}; g.car.place(P.x, P.z, y); delete g.car.speed; g.car.speed = 0; for (let j = 0; j < 150; j++) g._step(1 / 500); window._n += 40; window._f(window._n); F.update = tick; F.o.visible = F.shown > 0; } // 車輪と車体を今の場所に置き直す
    const w = q.view || [1.3, 0.9, 5], cam = g.camera, s = Math.sin(y), o = Math.cos(y); 
    cam.position.set(g.car.pos.x + w[0] * o + w[2] * s, g.car.pos.y - S.cgHeight + w[1], g.car.pos.z - w[0] * s + w[2] * o); cam.up.set(0, 1, 0); cam.fov = q.fov || 45; const z = q.back ?? S.wheelbase / 2; cam.lookAt(g.car.pos.x + z * s, g.car.pos.y - S.cgHeight + (q.at ?? 0.55), g.car.pos.z + z * o); cam.updateProjectionMatrix(); cam.updateMatrixWorld();
    g.renderer.render(g.scene, cam); return [g.renderer.domElement.toDataURL('image/jpeg', 0.92), F.shown];
  }, q);
  const f = `${dir}/${k}.jpg`; writeFileSync(f, Buffer.from(url[0].split(',')[1], 'base64')); files.push(f); console.log(k, q.fx, '粒', url[1]);
}
await b.close();
execFileSync('python3', ['-c', `import sys
from PIL import Image
I=[Image.open(f) for f in sys.argv[2:]]; I=[i.resize((640,round(640*i.height/i.width))) for i in I]; w,h=I[0].size; n=3 if len(I)>2 else len(I); S=Image.new('RGB',(w*n,h*-(-len(I)//n)))
for k,i in enumerate(I): S.paste(i,(k%n*w,k//n*h))
S.save(sys.argv[1],quality=90)`, out, ...files]);
