// 黒いCR-Yに挑戦の絵：node tools/shot_cry.mjs <保存先> '[{"course":"venus","rev":1,"car":"ep3","open":1,"lv":1,"time":14}]' [phone]（要 http.server 8123）。オンの時の開始画面。open = 設定の画面を開く、off = オフ
import pw from './browser.mjs';
const out = process.argv[2], list = JSON.parse(process.argv[3]), phone = process.argv[4] === 'phone'; let n = 0;
const b = await pw.chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
for (const q of list) {
  const p = await b.newPage(phone ? { ...pw.devices['iPhone 13 landscape'], defaultBrowserType: undefined } : { viewport: { width: 1280, height: 720 } }); p.on('pageerror', (e) => console.log('ERR', e.message));
  await p.addInitScript((q) => { localStorage['touge.settings'] = JSON.stringify({ car: q.car || 'ep3', course: q.course, reverse: !!q.rev, cry: { on: !q.off, lv: q.lv || 0 }, touchVer: 2, v53: true, v93: true }); localStorage['touge.cry'] = JSON.stringify(q.cups || {}); }, q);
  await p.goto('http://localhost:8123/'); await p.waitForFunction((off) => window.__game && document.body.classList.contains('titling') && (off || __game.ta.rival), !!q.off, { timeout: 40000 });
  await p.evaluate((q) => { __game.newSky({ weather: 'clear', time: q.time || 13, flow: 0, auto: false, mist: null, season: q.season || 'autumn' }); }, q); if (q.open) await p.evaluate(() => document.getElementById('tCry').click());
  await p.waitForTimeout(2000); await p.screenshot({ path: `${out}_${n}.jpg`, type: 'jpeg', quality: 86 });
  const r = await p.evaluate(() => { const B = document.getElementById('cryBox'), g = __game, R = []; if (B.offsetParent) { if (B.scrollHeight > B.clientHeight + 1) R.push(`縦にあふれ ${B.scrollHeight - B.clientHeight}`); const w = B.getBoundingClientRect(); for (const e of B.querySelectorAll('small,b,span,p,h2')) { const k = document.createRange(); k.selectNodeContents(e); const c = k.getBoundingClientRect(); if (c.width && (c.right > w.right - 8 || c.left < w.left)) R.push('横にはみ出し ' + e.textContent.slice(0, 12)); } } return R; }); console.log(n, q.course, q.rev ? '逆' : '順', r.join(' / ') || 'ok'); n++; await p.close();
}
await b.close();
