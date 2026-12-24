// リプレイの道ばたのカメラから、車が見える割合：node tools/test_replaycam.mjs <コースid,…> [画面の保存先]（要 http.server 8123）
// 見える・見えないは、カメラを決める計算とは別に three.js の Raycaster でも確かめる
import pw from '/opt/node-tools/node_modules/playwright/index.js';
import { openAll } from './garage_open.mjs';
const [list, out, old] = process.argv.slice(2); let bad = 0;
const b = await pw.chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
await Promise.all(list.split(',').map(async (id) => {
  const p = await b.newPage({ viewport: { width: 640, height: 360 } }); p.on('pageerror', (e) => { bad++; console.log('ERR', id, e.message); });
  await openAll(p); await p.addInitScript((c) => localStorage.setItem('touge.settings', JSON.stringify({ course: c, v53: true, weather: 'clear', timeMode: 'fixed', time: 12 })), id);
  await p.goto('http://localhost:8123/index.html'); await p.waitForFunction(() => window.__game?.course?.group, null, { timeout: 60000 });
  const r = await p.evaluate(async (old) => {
    const g = window.__game, C = g.course, T = await import('/vendor/three.module.js'), t0 = performance.now(), cams = new g.TrackCams(C), t1 = performance.now();
    while (cams.end < cams.L) cams.plan(); const t2 = performance.now();
    const O = old ? new (await import(old)).TrackCams(C) : null, res = { n: cams.cams.length, build: Math.round(t1 - t0), plan: Math.round((t2 - t1) / cams.cams.length * 10) / 10, tris: cams.sight.n };
    let see = 0, seeO = 0, ch = 0, N = 0, ray = 0, rn = 0; const rc = new T.Raycaster(), cs = cams.cams.filter((c) => !c.chase).map((c) => c.to - c.from);
    const top = C.group; for (const { lo, hi } of C.treeCells) { if (hi) { lo.visible = false; hi[0].visible = hi[1].visible = true; } } top.updateMatrixWorld(true);
    for (let u = 3; u < cams.L - 5; u += 6) {
      const s = C.runS(u), c = cams.pick(s); N++;
      if (c.chase) { ch++; see++; } else if (cams.sees(c.x, c.y, c.z, u)) see++;
      if (O) { const o = O.pick(s); if (cams.sees(o.x, o.y, o.z, u)) seeO++; }
      if (!c.chase && N % Math.ceil(cams.L / 6 / 24) === 0) {
        const q = cams.at(u), a = new T.Vector3(c.x, c.y, c.z), d = new T.Vector3(q.x, q.y + 1, q.z).sub(a), len = d.length(); rc.set(a, d.normalize()); rc.near = 0.3; rc.far = len - 0.8; rc.camera = g.camera;
        const h = rc.intersectObject(top, true).filter((e) => { return e.object.isMesh && e.object.visible; }); rn++; if (!h.length) ray++; else (res.さえぎる物 ||= []).push(`${u}:${h[0].object.material.name || h[0].object.material.color?.getHexString()}@${Math.round(h[0].distance)}/${Math.round(len)}`);
      }
    }
    return { ...res, 見える: +(see / N * 100).toFixed(1), 後ろから: +(ch / N * 100).toFixed(1), 前の版: O ? +(seeO / N * 100).toFixed(1) : undefined, 別の計算: `${ray}/${rn}`, 平均m: Math.round(cs.reduce((a, b) => a + b, 0) / cs.length), 最短m: Math.round(Math.min(...cs)) };
  }, old);
  if (r.見える < 93) { bad++; }
  console.log(id, JSON.stringify(r)); await p.close();
}));
console.log(bad ? 'NG あり' : '全部OK'); await b.close();
