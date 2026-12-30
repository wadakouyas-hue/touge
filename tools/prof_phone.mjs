// iPhone の画面で走っている時に、何に時間を使っているか：node tools/prof_phone.mjs [コースid] [port] [秒]
//   計算（JS）は関数ごとの時間、描画は面の数・描く回数（影と本番を分ける）、1秒に描いた回数
import pw from './browser.mjs'; const { chromium, devices } = pw;
const [,, cid = 'togakushi', port = '8123', secs = '8'] = process.argv;
const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--autoplay-policy=no-user-gesture-required'] });
const ctx = await b.newContext({ ...devices['iPhone 13 landscape'], defaultBrowserType: undefined }); const p = await ctx.newPage(); p.on('pageerror', (e) => console.log('ERR', e.message));
const { openAll } = await import('./garage_open.mjs'); await openAll(p);
await p.addInitScript((c) => { sessionStorage['touge.mode'] = JSON.stringify({ c: c, rev: false, lv: 2 }); localStorage.setItem('touge.settings', JSON.stringify({ course: c, touchVer: 2, touchSteer: 'swipe', v53: true, weather: 'clear', v93: true, timeMode: 'fixed', time: 14, view: 'chase', rival: 'crx' })); }, cid);
await p.goto(`http://localhost:${port}/index.html?touch=1`); await p.waitForFunction('window.__game&&window.__game.course&&window.__game.course.group', null, { timeout: 60000 }); await p.waitForTimeout(800);
await p.evaluate(() => { document.querySelector('#startBtn').click(); });
await p.waitForTimeout(1500);
const draw = await p.evaluate(() => { const g = __game, R = g.renderer, o = {}; R.info.autoReset = false; R.shadowMap.autoUpdate = false; R.info.reset(); R.render(g.scene, g.camera); o.main = [R.info.render.triangles, R.info.render.calls]; R.shadowMap.autoUpdate = true; R.info.reset(); R.render(g.scene, g.camera); o.all = [R.info.render.triangles, R.info.render.calls]; R.info.autoReset = true;
  // GPU の代わりの描画は遅すぎるので、WebGL の描く命令だけ空にして、JS の時間を実際の速さで測る
  const gl = R.getContext(); for (const k of ['drawElements', 'drawArrays', 'drawElementsInstanced', 'drawArraysInstanced', 'clear']) gl[k] = () => {}; return { ...o, cv: [...document.querySelectorAll('canvas')].map((c) => `${c.id || 'gl'} ${c.width}x${c.height}`) }; });
console.log('本番', draw.main, '影こみ', draw.all, '|', draw.cv.join(', '));
const cdp = await ctx.newCDPSession(p); await cdp.send('Profiler.enable'); await cdp.send('Profiler.setSamplingInterval', { interval: 300 });
await p.evaluate(() => { const g = __game; const L = (g.input.poll); const o = L.bind(g.input); g.input.poll = (...a) => { const s = o(...a); s.throttle = 0.4; window.__n = (window.__n || 0) + 1; return s; }; window.__n = 0; });
await cdp.send('Profiler.start'); await p.waitForTimeout(+secs * 1000); const { profile } = await cdp.send('Profiler.stop'); const n = await p.evaluate('__n');
const self = new Map(), N = new Map(profile.nodes.map((x) => [x.id, x])), par = new Map(); for (const x of profile.nodes) for (const c of x.children || []) par.set(c, x.id);
const T = new Map(); let tot = 0; profile.samples.forEach((s, i) => { const d = profile.timeDeltas[i]; const x = N.get(s), f = x.callFrame.functionName || '(名なし)'; if (['(idle)', '(program)', '(root)'].includes(f)) return; tot += d; const nm = f + ' ' + x.callFrame.url.split('/').pop() + ':' + x.callFrame.lineNumber; self.set(nm, (self.get(nm) || 0) + d); const seen = new Set(); for (let q = s; q !== undefined; q = par.get(q)) { const y = N.get(q).callFrame, m = y.functionName + ' ' + y.url.split('/').pop() + ':' + y.lineNumber; if (!seen.has(m)) { seen.add(m); T.set(m, (T.get(m) || 0) + d); } } });
const ms = (v) => (v / 1000 / n).toFixed(3); console.log(cid, '1秒に', (n / secs).toFixed(0), '回、1回あたりの計算', ms(tot), 'ms');
const top = (M, k) => [...M].sort((a, c) => c[1] - a[1]).slice(0, k).map(([a, v]) => `${ms(v)} ${a}`).join('\n'); console.log('--- 中身こみ\n' + top(T, 42)); console.log('--- 自分だけ\n' + top(self, 22)); await b.close();
