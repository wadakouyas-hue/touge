// 設定画面の確認：タイヤの幅が純正±1サイズ、種類・サスペンション・マフラーの切り替え、チケットでの開放、古い設定（幅）の引き継ぎ
//   node tools/test_setup_ui.mjs /tmp/x [phone]（要 http.server 8123）
import pw from '/opt/node-tools/node_modules/playwright/index.js';
const out = process.argv[2] || '/tmp/su', phone = process.argv[3] === 'phone'; let bad = 0; const ok = (c, t) => { if (!c) bad++; console.log(c ? 'OK ' : 'NG ', t); };
const b = await pw.chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
for (const [car, old, want, txt] of [['zn8', 'up', 'up', '1サイズ下 205mm|純正 215mm|1サイズ上 225mm'], ['sambar_tt2', 'auto', 'auto', '1サイズ下 135mm|純正 145mm|1サイズ上 155mm']].slice(...(process.env.PART ? [+process.env.PART, +process.env.PART + 1] : [0]))) { // PART=0 / 1 で1台ずつ（2つ同時に走らせると早い）
  const ctx = await b.newContext(phone ? { viewport: { width: 844, height: 390 }, hasTouch: true, isMobile: true } : { viewport: { width: 1280, height: 720 } }), p = await ctx.newPage(); p.on('pageerror', (e) => { bad++; console.log('ERR', e.message); });
  await p.addInitScript(([car, old]) => { if (!localStorage['touge.settings']) localStorage['touge.settings'] = JSON.stringify({ course: 'gunsai_b', car, v8: true, tireWidth: old, view: 'chase', touchVer: 2 }); }, [car, old]);
  await p.goto('http://localhost:8123/index.html' + (phone ? '?touch=1' : '')); await p.waitForFunction('window.__game', null, { timeout: 60000 }); await p.waitForTimeout(500);
  await p.click('#startBtn'); await p.waitForTimeout(800); await p.evaluate(() => document.querySelector('#menuBtn').click()); await p.click('[data-tab=car]');
  ok((await p.$$eval('#mWidth option', (o) => o.map((e) => e.textContent).join('|'))) === txt && await p.inputValue('#mWidth') === want, car + ' 幅は3つ・引き継ぎ ' + want);
  const S = () => p.evaluate(() => { const g = __game, s = g.car.spec; return { type: s.tireType, w: s.tireWidth, cg: s.cgHeight, kg: s.mass, k: g.car.wheels[0].susp.kMin, y: g.car.pos.y, cam: [s.camberF, s.camberR], ps: Math.max(...s.torqueCurve.map((v) => v[0] * v[1])), t: JSON.parse(localStorage['touge.settings']) }; });
  const G = () => p.evaluate(() => JSON.parse(localStorage['touge.garage']));
  const buy = (id) => p.locator(`.row:has(#${id}) .buy`), a = await S();
  await p.selectOption('#mTire', 'flagship'); const l = await S(); ok(l.type === a.type && await buy('mTire').isVisible() && await buy('mTire').isDisabled(), 'チケット0枚：選んでも付かず、開放もできない ' + await buy('mTire').innerText());
  await p.evaluate(() => { __game.garage.drive(5000 * 6); }); await p.selectOption('#mTire', 'sport'); await p.selectOption('#mTire', 'flagship'); await p.screenshot({ path: `${out}_${car}_lock.png` });
  for (const [id, v] of [['mTire', 'flagship'], ['mSusp', 'sport'], ['mMuffler', 'straight'], ['mEcu', 'sport'], ['mIntake', 'sport'], ['mWeight', 'light']]) { await p.selectOption('#' + id, v); await buy(id).click(); if (await buy(id).isVisible()) ok(false, id + ' のボタンが残る'); }
  await p.selectOption('#mWidth', 'down'); const c = await S(), g1 = await G(); console.log(await p.innerText('#mPower'), '|', await p.innerText('#mTicket'));
  ok(g1.used === 6 && c.kg === a.kg - Math.min(100, Math.round(a.kg * 0.08)) && c.type === 'flagship' && c.w === a.w - (want === 'up' ? 20 : 10) && Math.abs(a.cg - c.cg - 0.02) < 1e-9 && Math.abs(c.k / a.k - 1.4) < 1e-9 && c.cam[0] === a.cam[0] - 1.5, '6枚で6つ開放・車に効く'); await p.screenshot({ path: `${out}_${car}_car.png` });
  await p.selectOption('#mSusp', 'stock'); ok(Math.abs((await S()).cg - a.cg) < 1e-9, '純正に戻せる'); await p.selectOption('#mSusp', 'sport'); ok((await G()).used === 6, '開放済みは無料で付け替え');
  await p.reload(); await p.waitForFunction('window.__game', null, { timeout: 60000 }); await p.waitForTimeout(300); const e = await S(); ok(e.type === 'flagship' && e.w === c.w && Math.abs(e.cg - c.cg) < 1e-9 && e.ps === c.ps && e.kg === c.kg && c.ps > a.ps, '読み直しても残る');
  await p.click('#startBtn'); await p.waitForTimeout(1500); const f = await S(); await p.screenshot({ path: `${out}_${car}_run.png` }); ok(Number.isFinite(f.y), '走り出せる'); await ctx.close();
}
console.log(bad ? `NG ${bad}` : '全部 OK'); await b.close(); process.exit(bad ? 1 : 0);
