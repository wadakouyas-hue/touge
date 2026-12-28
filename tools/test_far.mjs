// iPhone の高速道路で「1.3km より先の細い物」と「トンネルの壁の向こう」を隠しても、画面が変わらないか：node tools/test_far.mjs [下り0/上り1] [場所の数] [始まりの番号]
//   隠さない時の画面と、画素ごとに比べる。違いは1場面 60画素（約30万画素のうち。1.3km 以上先の点のような物）まで
import pw from './browser.mjs'; import { openAll } from './garage_open.mjs';
const [,, rev = '0', N = '16', time = '14'] = process.argv, b = await pw.chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
const ctx = await b.newContext({ ...pw.devices['iPhone 13 landscape'], defaultBrowserType: undefined, deviceScaleFactor: 1 }), p = await ctx.newPage(); p.on('pageerror', (e) => console.log('ERR', e.message)); await openAll(p);
await p.addInitScript(([r, t]) => localStorage.setItem('touge.settings', JSON.stringify({ course: 'nagano_ex', reverse: r, touchVer: 2, v53: true, weather: 'clear', v93: true, timeMode: 'fixed', time: t, rival: 'off' })), [rev === '1', +time]);
await p.goto('http://localhost:8123/index.html?touch=1'); await p.waitForFunction('window.__game?.course?.group', null, { timeout: 100000 }); await p.waitForTimeout(400);
const L = await p.evaluate((N) => { window.requestAnimationFrame = () => 0; const g = __game, c = g.course, R = g.renderer, gl = R.getContext(), cam = g.camera, W = gl.drawingBufferWidth, H = gl.drawingBufferHeight, out = [];
  const shot = () => { const a = new Uint8Array(W * H * 4); R.render(g.scene, cam); gl.readPixels(0, 0, W, H, gl.RGBA, gl.UNSIGNED_BYTE, a); return [a, R.info.render.triangles, R.info.render.calls]; }, S = g.sky.sun;
  for (let k = 0; k < N; k++) { const i = Math.floor((k + 0.5) / N * c.n), y = c.yawAt(i), o = S.position.clone().sub(S.target.position); cam.position.set(c.px[i], c.py[i] + 2, c.pz[i]); cam.lookAt(cam.position.x - Math.sin(y) * 9, cam.position.y - 0.1, cam.position.z - Math.cos(y) * 9); cam.fov = 60; cam.updateProjectionMatrix(); cam.updateMatrixWorld();
    S.target.position.set(c.px[i], c.py[i], c.pz[i]); S.position.copy(S.target.position).add(o); S.target.updateMatrixWorld(); const pick = () => { for (let q = 0; q < 30; q++) { c.detailAt = null; c.updateDetail(cam.position, g.sky.fog.far, 1); } };
    pick(); const A = shot(), keep = []; for (const B of c.bundles) for (const p of B.parts) if (p.lim === 1300) { keep.push(p); p.lim = 0; } pick(); for (const B of c.bundles) for (const p of B.parts) p.hide = false; const B = shot(); for (const p of keep) p.lim = 1300;
    let d = 0; for (let q = 0; q < A[0].length; q += 4) if (Math.abs(A[0][q] - B[0][q]) + Math.abs(A[0][q + 1] - B[0][q + 1]) + Math.abs(A[0][q + 2] - B[0][q + 2]) > 6) d++; out.push([Math.round(c.ptOf(c.s[i])), c.kind[i], B[1], A[1], B[2], A[2], d]); }
  return out; }, +N);
for (const q of L) console.log(`${q[0]}m${q[1] === 2 ? '（トンネル）' : ''} 面 ${(q[2] / 1000).toFixed(0)}→${(q[3] / 1000).toFixed(0)}千 描く ${q[4]}→${q[5]}回 違う画素 ${q[6]}`);
const av = (k) => (L.reduce((a, q) => a + q[k], 0) / L.length / 1000).toFixed(0), bad = L.filter((q) => q[6] > 60); console.log(`${bad.length ? 'NG' : 'OK'} 平均 面 ${av(2)}→${av(3)}千、違いは最大 ${Math.max(...L.map((q) => q[6]))}画素`); await b.close();
