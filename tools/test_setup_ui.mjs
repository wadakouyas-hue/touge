// 設定画面の確認：タイヤの幅が純正±1サイズ、種類・サスペンション・マフラーの切り替えと、古い設定（幅 mm）の引き継ぎ
//   node tools/test_setup_ui.mjs /tmp/x [phone]（要 http.server 8123）
import pw from '/opt/node-tools/node_modules/playwright/index.js';
const out = process.argv[2] || '/tmp/su', phone = process.argv[3] === 'phone'; let bad = 0; const ok = (c, t) => { if (!c) bad++; console.log(c ? 'OK ' : 'NG ', t); };
const b = await pw.chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
for (const [car, old, want, txt] of [['zn8', 225, 'up', '1サイズ下 205mm|純正 215mm|1サイズ上 225mm'], ['sambar_tt2', 'auto', 'auto', '1サイズ下 135mm|純正 145mm|1サイズ上 155mm']]) {
  const ctx = await b.newContext(phone ? { viewport: { width: 844, height: 390 }, hasTouch: true, isMobile: true } : { viewport: { width: 1280, height: 720 } }), p = await ctx.newPage(); p.on('pageerror', (e) => { bad++; console.log('ERR', e.message); });
  await p.addInitScript(([car, old]) => { if (!localStorage['touge.settings']) localStorage['touge.settings'] = JSON.stringify({ course: 'gunsai_b', car, v8: true, tireWidth: old, view: 'chase', touchVer: 2 }); }, [car, old]);
  await p.goto('http://localhost:8123/index.html' + (phone ? '?touch=1' : '')); await p.waitForFunction('window.__game', null, { timeout: 60000 }); await p.waitForTimeout(500);
  await p.click('#startBtn'); await p.waitForTimeout(800); await p.evaluate(() => document.querySelector('#menuBtn').click()); await p.click('[data-tab=car]');
  ok((await p.$$eval('#mWidth option', (o) => o.map((e) => e.textContent).join('|'))) === txt && await p.inputValue('#mWidth') === want, car + ' 幅は3つ・引き継ぎ ' + want);
  const S = () => p.evaluate(() => { const g = __game, s = g.car.spec; return { type: s.tireType, w: s.tireWidth, cg: s.cgHeight, k: g.car.wheels[0].susp.kMin, y: g.car.pos.y, t: JSON.parse(localStorage['touge.settings']) }; });
  const a = await S(); await p.selectOption('#mTire', 'flagship'); await p.selectOption('#mWidth', 'down'); await p.selectOption('#mSusp', 'sport'); const c = await S();
  ok(c.type === 'flagship' && c.w === a.w - (want === 'up' ? 20 : 10) && Math.abs(a.cg - c.cg - 0.02) < 1e-9 && Math.abs(c.k / a.k - 1.4) < 1e-9, 'タイヤとサスペンションが車に効く'); await p.screenshot({ path: `${out}_${car}_car.png` });
  await p.click('[data-tab=snd]'); await p.evaluate(() => { const e = document.querySelector('#mMuffle'); e.value = 0.5; e.dispatchEvent(new Event('input')); });
  await p.selectOption('#mMuffler', 'straight'); const d = await S(); ok(d.t.muffler === 'straight' && d.t.muffle === 0 && await p.inputValue('#mMuffle') === '0', 'マフラー'); await p.screenshot({ path: `${out}_${car}_snd.png` });
  await p.reload(); await p.waitForFunction('window.__game', null, { timeout: 60000 }); await p.waitForTimeout(300); const e = await S(); ok(e.type === 'flagship' && e.w === c.w && Math.abs(e.cg - c.cg) < 1e-9 && e.t.muffler === 'straight', '読み直しても残る');
  await p.click('#startBtn'); await p.waitForTimeout(1500); const f = await S(); await p.screenshot({ path: `${out}_${car}_run.png` }); ok(Number.isFinite(f.y), '走り出せる'); await ctx.close();
}
console.log(bad ? `NG ${bad}` : '全部 OK'); await b.close(); process.exit(bad ? 1 : 0);
