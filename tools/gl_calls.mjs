// iPhone の画面で実際に走りながら、1コマに描画の命令を何回出しているかを数える：node tools/gl_calls.mjs <コースid> [port] [走る秒] [season] [time]
//   iPhone では、描く面の数より「命令の回数」の方が電気を使いやすい（Safari は命令を1つずつ別の処理へ渡すため）
import pw from './browser.mjs'; const { chromium, devices } = pw; import { openAll } from './garage_open.mjs';
const [,, cid = 'togakushi', port = '8123', secs = '12', time = '14'] = process.argv;
const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
const ctx = await b.newContext({ ...devices['iPhone 13 landscape'], defaultBrowserType: undefined }), p = await ctx.newPage(); p.on('pageerror', (e) => console.log('ERR', e.message)); await openAll(p);
await p.addInitScript(([c, t]) => { sessionStorage['touge.mode'] = JSON.stringify({ c: c, rev: false, lv: 2 }); localStorage.setItem('touge.settings', JSON.stringify({ course: c, touchVer: 2, touchSteer: 'swipe', v53: true, weather: 'clear', v93: true, timeMode: 'fixed', time: +t, view: 'chase', rival: 'crx' })); }, [cid, time]);
// 数える仕組みは、ページを読む前に入れる（束の描き方 js/world/bundle.js が、命令を包むため）。走っている間は絵を描かない
await p.addInitScript(() => { const P = WebGL2RenderingContext.prototype, D = /^draw|^clear$/;
  for (const k of Object.getOwnPropertyNames(P)) { const d = Object.getOwnPropertyDescriptor(P, k), f = d.value; if (typeof f !== 'function' || /^get|^is|^constructor/.test(k)) continue;
    P[k] = function (...a) { const C = window.__C; if (!C) return f.apply(this, a); C.by[k] = (C.by[k] || 0) + 1; if (!D.test(k)) return f.apply(this, a); C.tri += k === 'drawElements' ? a[1] / 3 : k === 'drawElementsInstanced' ? a[1] / 3 * a[4] : k === 'drawArrays' ? a[2] / 3 : k === 'drawArraysInstanced' ? a[2] / 3 * a[3] : 0; }; } });
await p.goto(`http://localhost:${port}/index.html?touch=1`); await p.waitForFunction('window.__game&&window.__game.course&&window.__game.course.group', null, { timeout: 60000 }); await p.waitForTimeout(500);
await p.evaluate(() => {
  const g = __game, C = window.__C = { n: 0, tri: 0, by: {} };
  const o = g.input.poll.bind(g.input); g.input.poll = (...a) => { const s = o(...a); s.throttle = 0.35; C.n++; return s; };
  // 道に沿って走らせる：車を毎コマ道の上に置き直す（約 15m/s）
  document.querySelector('#startBtn').click();
});
await p.waitForTimeout(1200);
const run = async (label, sec) => { await p.evaluate(() => { __C.n = 0; __C.tri = 0; __C.by = {}; }); await p.waitForTimeout(sec * 1000);
  const r = await p.evaluate(() => ({ ...__C, v: __game.car.speed * 3.6 })); const tot = Object.values(r.by).reduce((a, x) => a + x, 0) / r.n, dr = Object.entries(r.by).filter(([k]) => /^draw/.test(k)).reduce((a, x) => a + x[1], 0) / r.n;
  console.log(`${cid} ${label} 1秒に${(r.n / sec).toFixed(0)}コマ ${r.v.toFixed(0)}km/h 1コマ: 面${(r.tri / r.n / 1000).toFixed(0)}千 描く${dr.toFixed(0)}回 全命令${tot.toFixed(0)}回`); return r; };
await run('走り始め', 2); const r = await run('その後', +secs);
if (process.env.ALL) console.log(Object.entries(r.by).sort((a, c) => c[1] - a[1]).slice(0, 16).map(([k, v]) => `  ${(v / r.n).toFixed(1)} ${k}`).join('\n')); await b.close();
