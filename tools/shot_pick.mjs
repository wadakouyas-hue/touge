// 選択画面を撮る: node tools/shot_pick.mjs <保存先の頭> '[{"open":"tCar","i":0,"info":1,"time":12,"season":"winter","car":"ep3","course":"venus"}]' [phone]
//   open = 開始画面のボタン（tCar 車・tCourse コース・tRank ランキング・tZukan 図鑑）か 'paint'。all:1 = 全部を順に選び、字のはみ出しと重なりだけ調べる
import pw from './browser.mjs';
const [, , out, list, phone] = process.argv, b = await pw.chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
let n = 0; for (const q of JSON.parse(list)) {
  const p = await b.newPage(phone ? { viewport: { width: q.w || 844, height: q.h || 390 }, deviceScaleFactor: 2, hasTouch: true, isMobile: true } : { viewport: { width: q.w || 1280, height: q.h || 720 } }); p.on('pageerror', (e) => console.log('エラー', e.message));
  await p.addInitScript((q) => { localStorage['touge.settings'] = JSON.stringify({ car: q.car || 'ep3', course: q.course || 'venus', reverse: !!q.rev, v53: true, v93: true, v147: true, v1471: true }); if (!q.lock) localStorage['touge.dev'] = '1'; for (const k in q.ls || {}) localStorage[k] = q.ls[k]; }, q);
  await p.goto('http://localhost:8123/'); await p.waitForFunction(() => window.__game && document.body.classList.contains('titling'), null, { timeout: 90000 });
  if (q.inset) await p.addStyleTag({ content: `#title, #picker{padding:0 ${q.inset}px!important}` });
  await p.evaluate((q) => { __game.newSky({ weather: q.weather || 'clear', time: q.time || 12, flow: 0, auto: false, mist: null, season: q.season || 'summer' }); }, q);
  if (q.open === 'paint') await p.evaluate(() => document.getElementById('mPaint').click()); else await p.evaluate((id) => document.getElementById(id).click(), q.open);
  await p.waitForSelector('#picker.open'); await p.waitForTimeout(600);
  if (q.i != null) await p.evaluate((i) => document.querySelectorAll('#picker .pkCard')[i].click(), q.i);
  if (q.info) await p.evaluate(() => document.querySelector('.pkI').click());
  // 見えている字の、画面の外へのはみ出し・切れ・重なり
  const chk = () => p.evaluate(() => {
    const sel = '.pkHead h2, .pkTools select, .pkCount, .pkTk, .pkMemo, .pkInfo h3, .pkFact, .pkDir button, .pkStat .pkBar, .pkDrv, .pkInfo > .pkNote, .pkOk i, .pkOk span, .pkI, .pkRec', R = [];
    const L = [...document.querySelectorAll('#picker ' + sel.split(', ').join(', #picker '))].filter((e) => e.offsetParent !== null || e.tagName === 'svg').map((e) => { const g = document.createRange(); g.selectNodeContents(e); const r = /^(SELECT|I|BUTTON|DIV|svg)$/.test(e.tagName) ? e.getBoundingClientRect() : g.getBoundingClientRect(); return [e.className?.baseVal || e.className || e.tagName, r, e]; }).filter((e) => e[1].width && getComputedStyle(e[2]).visibility !== 'hidden');
    for (let i = 0; i < L.length; i++) { const [a, r] = L[i]; if (r.left < 0 || r.right > innerWidth + 1 || r.top < 0 || r.bottom > innerHeight + 1) R.push(a + ' はみ出し'); for (let j = 0; j < i; j++) { const [c, s] = L[j]; if (L[i][2].contains(L[j][2]) || L[j][2].contains(L[i][2])) continue; if (r.left < s.right - 1 && s.left < r.right - 1 && r.top < s.bottom - 1 && s.top < r.bottom - 1) R.push(a + '×' + c); } }
    if (document.documentElement.scrollWidth > innerWidth) R.push('横に長い'); return R; });
  if (q.all) { const c = await p.locator('#picker .pkCard').count(); let bad = 0; for (let i = 0; i < c; i++) { const nm = await p.evaluate((i) => { const e = document.querySelectorAll('#picker .pkCard')[i]; e.click(); return e.title || e.innerText; }, i), r = await chk(); if (r.length) { bad++; console.log(nm, r.join(' ')); } } console.log(q.open, c, '個', bad ? 'NG ' + bad : 'OK'); }
  else { await p.waitForTimeout(1500); await p.screenshot({ path: `${out}_${n++}.jpg`, type: 'jpeg', quality: 88 }); console.log(q.open, (await chk()).join(' ') || 'OK'); }
  await p.close();
}
await b.close();
