// iPhone の画面で、道ぞいの何か所かについて、何をどれだけ描いているか（面の数・描く回数）を種類ごとに出す
//   node tools/draw_parts.mjs <コースid,…> [port] [場所の数]
import pw from './browser.mjs'; const { chromium, devices } = pw; import { openAll } from './garage_open.mjs';
const [,, ids = 'togakushi', port = '8123', N = '12'] = process.argv;
const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
await Promise.all(ids.split(',').map(async (cid) => {
  const ctx = await b.newContext({ ...devices['iPhone 13 landscape'], defaultBrowserType: undefined }), p = await ctx.newPage(); p.on('pageerror', (e) => console.log('ERR', e.message)); await openAll(p);
  await p.addInitScript((c) => localStorage.setItem('touge.settings', JSON.stringify({ course: c, touchVer: 2, v53: true, weather: 'clear', v93: true, timeMode: 'fixed', time: 14, view: 'chase', rival: 'off' })), cid);
  const t0 = Date.now(); await p.goto(`http://localhost:${port}/index.html?touch=1`); await p.waitForFunction('window.__game&&window.__game.course&&window.__game.course.group', null, { timeout: 90000 }); const load = Date.now() - t0;
  const r = await p.evaluate(async (N) => {
    const g = __game, c = g.course, gl = g.renderer.getContext(); window.requestAnimationFrame = () => 0; for (const k of ['drawElements', 'drawArrays', 'drawElementsInstanced', 'drawArraysInstanced', 'clear']) gl[k] = () => {};
    const D = {}, T = await import('./vendor/three.module.js'), S = {}, tag = new Map(), cam = g.camera.clone(); cam.fov = 60; cam.updateProjectionMatrix();
    for (const t of c.treeCells || []) { tag.set(t.lo, '木（遠い）'); for (const h of t.hi || []) tag.set(h, '木（近い）'); } for (const t of c.treeSupers || []) tag.set(t.m, '木（遠いまとめ）');
    // 影：太陽から見た範囲に入る、影を作る物
    const shadow = (i) => { const sc = sun.shadow.camera, d = sun.position.clone().sub(sun.target.position), L = new T.OrthographicCamera(sc.left, sc.right, sc.top, sc.bottom, sc.near, sc.far); L.position.set(c.px[i], c.py[i], c.pz[i]).add(d); L.lookAt(c.px[i], c.py[i], c.pz[i]); L.updateMatrixWorld(); const f = new T.Frustum().setFromProjectionMatrix(new T.Matrix4().multiplyMatrices(L.projectionMatrix, L.matrixWorldInverse)); g.scene.traverseVisible((o) => { if (!o.isMesh || !o.castShadow || o.frustumCulled && !f.intersectsObject(o)) return; const B = o.parts ? (o.main = fr, o.intersectsFrustum(f), o.lists[1]) : null, k = '影：' + kind(o); (S[k] ||= [0, 0]); S[k][0] += B ? range(B) : tri(o); S[k][1] += B ? B.n : 1; }); };
    const kind = (o) => { if (tag.has(o)) return tag.get(o); if (o.material === c.terrainMat) return '地形'; if (o.material === c.farMat) return '遠くの山'; let q = o; while (q && q !== c.group) { if (q.name) return q.name; q = q.parent; } return q ? '名前なし' : o === g.scene ? '' : 'その他（車・空）'; };
    const range = (B) => { let q = 0; for (let i = 0; i < B.n; i++) q += B.c[i] / 3; return q; }; // iPhone の束（js/world/bundle.js）は、描く範囲だけを数える
    const tri = (o) => { const G = o.geometry, n = G.drawRange.count !== Infinity ? G.drawRange.count : G.index ? G.index.count : G.attributes.position.count; return (o.isMesh ? n / 3 : 0) * (o.isInstancedMesh ? o.count : 1); };
    const fr = new T.Frustum(), M = new T.Matrix4(), tot = []; const sun = g.sky.sun;
    for (let j = 0; j < N; j++) {
      const i = Math.floor((j + 0.5) / N * (c.lapN || c.n)), i2 = Math.min(c.n - 1, i + 4), dx = c.px[i2] - c.px[i], dz = c.pz[i2] - c.pz[i], L = Math.hypot(dx, dz) || 1;
      cam.position.set(c.px[i], c.py[i] + 2, c.pz[i]); cam.lookAt(c.px[i] + dx / L * 20, c.py[i] + (c.py[i2] - c.py[i]) / L * 20 + 1, c.pz[i] + dz / L * 20); cam.updateMatrixWorld(); { g.cones?.pack(cam.position); const t = performance.now(); for (let q = 0; q < 50; q++) c.updateDetail(cam.position, g.sky.fog.far, 1); S.ms = (S.ms || 0) + performance.now() - t; }
      fr.setFromProjectionMatrix(M.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse)); let a = 0, d = 0;
      g.scene.traverseVisible((o) => { if (!o.isMesh && !o.isPoints && !o.isLine) return; if (o.frustumCulled && !fr.intersectsObject(o)) return; const B = o.parts ? (o.main = fr, o.intersectsFrustum(fr), o.lists[0]) : null, k = o.farTrees ? '木（遠い）' : kind(o), t = B ? range(B) : tri(o); if (B && !B.n) return; (S[k] ||= [0, 0]); S[k][0] += t; S[k][1] += B ? B.n : 1; { const mt = [].concat(o.material)[0], q = `${k} ${o.isInstancedMesh ? '並べた物' : ''} #${mt.color?.getHexString?.() || ''}${mt.map ? '模様' : ''}${mt.transparent ? '透' : ''}`; D[q] = (D[q] || 0) + 1; } a += t; d += B ? B.n : 1; }); shadow(i); tot.push([a, d]);
    }
    const ms = S.ms; delete S.ms; return { D, ms, S, tot, mem: g.renderer.info.memory, trees: c.treeCount, fog: g.sky.fog.far };
  }, +N);
  console.log(`\n${cid} 読み込み ${(load / 1000).toFixed(1)}秒 木 ${r.trees}本 場所の切り替え ${(r.ms / N).toFixed(1)}ms 平均 面${Math.round(r.tot.reduce((a, t) => a + t[0], 0) / r.tot.length / 1000)}千・${Math.round(r.tot.reduce((a, t) => a + t[1], 0) / r.tot.length)}回 最大 面${Math.round(Math.max(...r.tot.map((t) => t[0])) / 1000)}千・${Math.max(...r.tot.map((t) => t[1]))}回\n` + Object.entries(r.S).sort((x, y) => y[1][0] - x[1][0]).map(([k, v]) => `  ${k.padEnd(12)} 面 ${(v[0] / N / 1000).toFixed(1)}千 描く回数 ${(v[1] / N).toFixed(1)}`).join('\n'));
  if (process.env.CALLS) console.log(Object.entries(r.D).sort((x, y) => y[1] - x[1]).slice(0, 28).map(([k, v]) => `    ${(v / N).toFixed(1)}回 ${k}`).join('\n'));
  await ctx.close();
})); await b.close();
