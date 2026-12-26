// 花と植物をゲームの中で撮る（走る向きに、群落の 13m 手前・高さ 1.5m から見る）
// 使い方: node tools/shot_flora.mjs <コース> <季節> <保存先.png> [id,id…（f_ は省く。無しは全種類を1か所ずつ）] [phone] [時刻]
import pw from './browser.mjs';
const [course, season, out, ids = '', mode = '', time = '14'] = process.argv.slice(2), phone = mode === 'phone';
const b = await pw.chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] }), p = await b.newPage({ viewport: { width: 640, height: 360 } });
p.on('pageerror', (e) => console.log('エラー', e.message));
await p.addInitScript((c) => localStorage.setItem('touge.settings', JSON.stringify({ course: c })), course);
await p.goto('http://localhost:8123/index.html' + (phone ? '?touch=1' : '')); await p.waitForFunction(() => window.__game?.course?.group, null, { timeout: 30000 }); await p.click('#startBtn');
const list = await p.evaluate(([season, ids, time]) => {
  const g = __game; g.setSky({ weather: 'clear', time, flow: 0, auto: false, mist: null, season }); g.flora.setSeason(season); const L = [], W = ids ? ids.split(',').map((x) => 'f_' + x) : null; for (const P of g.flora.plots) if ((!W || W.includes(P.p.id)) && !L.some((q) => q.p.id === P.p.id)) L.push(P); window.PL = L;
  const c = g.course, r = g.renderer.render.bind(g.renderer); g.renderer.render = (sc, cam) => { const P = window.NOW; if (P && cam.isPerspectiveCamera) { const i = Math.max(2, P.s.i - 6), sd = P.s.sd ? 1 : -1, t = g.wild.at(Math.min(c.n - 3, P.s.i + Math.min(4, Math.round(P.len / 4))), sd * (c.hw[P.s.i] + 2)), h = P.p.g.h; cam.position.set(c.px[i], c.py[i] + 1.5, c.pz[i]); cam.up.set(0, 1, 0); cam.lookAt(t[0], P.y + Math.min(2.2, h * 0.5), t[1]); cam.fov = 50; cam.updateProjectionMatrix(); cam.updateMatrixWorld(); } r(sc, cam); };
  return L.map((P) => P.p.name);
}, [season, ids, +time]);
await p.addStyleTag({ content: '#hud, #hud *, #touch, .getMsg { visibility: hidden !important; }' }); const im = [];
for (const [k, n] of list.entries()) { await p.evaluate((k) => { const P = window.NOW = window.PL[k], c = __game.course; __game.car.place(c.px[P.s.i], c.pz[P.s.i], c.yawAt(P.s.i)); }, k); await p.waitForTimeout(1300); im.push([n, (await p.screenshot({ type: 'jpeg', quality: 85 })).toString('base64')]); }
const q = await b.newPage({ viewport: { width: 1290, height: 100 } }); await q.setContent(`<body style="margin:0;display:grid;grid-template-columns:repeat(3,1fr);gap:4px;font:13px sans-serif">${im.map(([n, d]) => `<div><img src="data:image/jpeg;base64,${d}" style="width:100%"><br>${n}</div>`).join('')}</body>`); await q.screenshot({ path: out, fullPage: true }); await b.close(); console.log(list.length, list.join(' '));
