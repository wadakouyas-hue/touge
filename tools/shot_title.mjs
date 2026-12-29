// 開始画面を撮る: node tools/shot_title.mjs <保存先の頭> '[{"course":"venus","rev":0,"car":"nsx_na1","time":17,"season":"autumn","w":1280,"h":720}]' [phone]
import pw from './browser.mjs';
const [, , out, list, phone] = process.argv, b = await pw.chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
let n = 0; for (const q of JSON.parse(list)) {
  const p = await b.newPage(phone ? { viewport: { width: q.w || 844, height: q.h || 390 }, deviceScaleFactor: 2, hasTouch: true, isMobile: true } : { viewport: { width: q.w || 1280, height: q.h || 720 } }); p.on('pageerror', (e) => console.log('エラー', e.message));
  await p.addInitScript((q) => { localStorage['touge.settings'] = JSON.stringify({ car: q.car || 'nsx_na1', course: q.course || 'venus', reverse: !!q.rev, v53: true, v93: true, v147: true, v1471: true }); localStorage['touge.dev'] = '1'; }, q);
  await p.goto('http://localhost:8123/'); await p.waitForFunction(() => window.__game && document.body.classList.contains('titling'), null, { timeout: 90000 });
  if (q.inset) await p.addStyleTag({ content: `#title{padding:0 ${q.inset}px!important}` });
  await p.evaluate((q) => { if (q.time) __game.newSky({ weather: q.weather || 'clear', time: q.time, flow: 0, auto: false, mist: null, season: q.season || 'autumn' }); dispatchEvent(new Event('resize')); }, q);
  await p.waitForTimeout(2500); await p.screenshot({ path: `${out}_${n++}.jpg`, type: 'jpeg', quality: 88 });
  // 重なりと、画面の外へのはみ出し
  const bad = await p.evaluate(() => { const L = [...document.querySelectorAll('#title h1, #tTicket, #title button, #tNote, #titleVer, #credit')].filter((e) => e.offsetParent && e.textContent.trim() + e.innerHTML).map((e) => { const g = document.createRange(); g.selectNodeContents(e); return [e.id || 'h1', e.id === 'startBtn' ? e.getBoundingClientRect() : g.getBoundingClientRect()]; }), R = []; for (let i = 0; i < L.length; i++) { const [a, r] = L[i]; if (r.left < -1 || r.right > innerWidth + 1 || r.bottom > innerHeight + 1 || r.top < 0) R.push(a + ' はみ出し'); for (let j = 0; j < i; j++) { const [c, s] = L[j]; if (r.left < s.right - 1 && s.left < r.right - 1 && r.top < s.bottom - 1 && s.top < r.bottom - 1) R.push(a + '×' + c); } } return R; });
  console.log(q.course || 'venus', q.rev ? '逆' : '順', bad.join(' ') || 'OK'); await p.close();
}
await b.close();
