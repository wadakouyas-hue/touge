// 設定画面の確認：タイヤの幅が純正±1サイズ、種類・サスペンション・マフラーの切り替え、チケットでの開放、古い設定（幅）の引き継ぎ
//   node tools/test_setup_ui.mjs /tmp/x [phone]（要 http.server 8123）
import pw from './browser.mjs';
const out = process.argv[2] || '/tmp/su', phone = process.argv[3] === 'phone'; let bad = 0; const ok = (c, t) => { if (!c) bad++; console.log(c ? 'OK ' : 'NG ', t); };
const b = await pw.chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
for (const [car, old, want, txt] of [['zn8', 'up', 'up', [8, '275mm（純正より60mm太い）']], ['sambar_tt2', 'auto', 'auto', [8, '205mm（純正より60mm太い）']]].slice(...(process.env.PART ? [+process.env.PART, +process.env.PART + 1] : [0]))) { // PART=0 / 1 で1台ずつ（2つ同時に走らせると早い）
  const ctx = await b.newContext(phone ? { viewport: { width: 844, height: 390 }, hasTouch: true, isMobile: true } : { viewport: { width: 1280, height: 720 } }), p = await ctx.newPage(); p.on('pageerror', (e) => { bad++; console.log('ERR', e.message); });
  await p.addInitScript(([car, old]) => { if (!localStorage['touge.settings']) localStorage['touge.settings'] = JSON.stringify({ course: 'gunsai_b', car, v8: true, tireWidth: old, view: 'chase', touchVer: 2 }); }, [car, old]);
  await p.goto('http://localhost:8123/index.html' + (phone ? '?touch=1' : '')); await p.waitForFunction('window.__game', null, { timeout: 60000 }); await p.waitForTimeout(500);
  await p.click('#startBtn'); await p.waitForTimeout(800); await p.evaluate(() => document.querySelector('#menuBtn').click()); await p.click('[data-tab=parts]');
  { const L = await p.$$eval('#mWidth option', (o) => o.map((e) => e.textContent)); if (L.length !== txt[0] || L.at(-1) !== txt[1]) ok(false, '幅の選択肢 ' + L.join('|')); }
  ok( await p.inputValue('#mWidth') === want, car + ' 幅の引き継ぎ ' + want);
  // 絵を描くのが遅いので、写真を撮る時だけ描く
  const quiet = () => p.evaluate(() => { const r = __game.renderer; r._o ||= r.render.bind(r); r.render = (...q) => { if (window.__draw) r._o(...q); }; }), shot = async (path) => { await p.evaluate(() => { window.__draw = true; }); await p.waitForTimeout(500); await p.screenshot({ path }); await p.evaluate(() => { window.__draw = false; }); }; await quiet();
  const S = () => p.evaluate(() => { const g = __game, s = g.car.spec; return { type: s.tireType, w: s.tireWidth, cg: s.cgHeight, kg: s.mass, k: g.car.wheels[0].susp.kMin, y: g.car.pos.y, cam: [s.camberF, s.camberR], ps: Math.max(...s.torqueCurve.map((v) => v[0] * v[1])), t: JSON.parse(localStorage['touge.settings']) }; });
  const G = () => p.evaluate(() => JSON.parse(localStorage['touge.garage']));
  const buy = (id) => p.locator(`.row:has(#${id}) .buy`), a = await S();
  await p.selectOption('#mTire', 'flagship'); const l = await S(); ok(l.type === a.type && await buy('mTire').isVisible() && await buy('mTire').isDisabled(), 'チケット0枚：選んでも付かず、開放もできない ' + await buy('mTire').innerText());
  await p.evaluate(() => { __game.garage.drive(5000 * 6); }); await p.selectOption('#mTire', 'sport'); await p.selectOption('#mTire', 'flagship'); await shot(`${out}_${car}_lock.png`);
  for (const [id, v] of [['mTire', 'flagship'], ['mSusp', 'sport'], ['mMuffler', 'straight'], ['mEcu', 'sport'], ['mIntake', 'sport'], ['mWeight', 'light']]) { await p.selectOption('#' + id, v); await buy(id).click(); if (await buy(id).isVisible()) ok(false, id + ' のボタンが残る'); }
  await p.click('[data-tab=looks]'); await p.selectOption('#mWidth', 'down'); await p.click('[data-tab=parts]'); const c = await S(), g1 = await G(); console.log(await p.innerText('#mPower'), '|', await p.innerText('#mTicket'));
  ok(g1.used === 6 && c.kg === a.kg - Math.min(100, Math.round(a.kg * 0.08)) && c.type === 'flagship' && c.w === a.w - (want === 'up' ? 20 : 10) && Math.abs(a.cg - c.cg - 0.02) < 1e-9 && Math.abs(c.k / a.k - 1.4) < 1e-9 && c.cam[0] === a.cam[0] - 1.5, '6枚で6つ開放・車に効く'); await shot(`${out}_${car}_car.png`);
  await p.selectOption('#mSusp', 'stock'); ok(Math.abs((await S()).cg - a.cg) < 1e-9, '純正に戻せる'); await p.selectOption('#mSusp', 'sport'); ok((await G()).used === 6, '開放済みは無料で付け替え');
  await p.reload(); await p.waitForFunction('window.__game', null, { timeout: 60000 }); await p.waitForTimeout(300); await quiet(); const e = await S(); ok(e.type === 'flagship' && e.w === c.w && Math.abs(e.cg - c.cg) < 1e-9 && e.ps === c.ps && e.kg === c.kg && c.ps > a.ps, '読み直しても残る');
  // v0.62 のパーツ：1枚ずつ開放して、その場で車と見た目に効く。付けられない物は出ない
  await p.click('#startBtn'); await p.waitForTimeout(800); await p.evaluate(() => { document.querySelector('#menuBtn').click(); __game.garage.drive(5000 * 9); }); await p.click('[data-tab=parts]');
  const X = () => p.evaluate(() => { const g = __game, s = g.car.spec, n = (o) => { let k = 0; o.traverseVisible((q) => { if (q.isMesh) k += (q.geometry.index || q.geometry.attributes.position).count / 3; }); return k; }; return { lsd: s.lsd.bias, fd: s.finalDrive, g3: s.gears[3], ei: s.engineInertia, bf: s.brakeF, st: s.maxSteer, cl: s.clA[0] + s.clA[1], tr: s.trackF, w: s.tireWidth, hp: g.car.wheels[1].hp.x, body: n(g.model.body), sk: g.input.steerK }; });
  const x0 = await X(), vis = (id) => p.isVisible('#' + id), zn = car === 'zn8'; ok(!(await vis('mBoost')) && await vis('mAero') === zn, '付けられないパーツは出ない');
  for (const [id, v] of [['mLsd', 'sport'], ['mGear', 'cross'], ['mFly', 'light'], ['mBrake', 'sport'], ['mSteer', 'wide'], ...(zn ? [['mAero', 'gt']] : []), ['mWide', 'wide']]) { await p.selectOption('#' + id, v); ok(await buy(id).isVisible(), id + ' は開放するまで付かない'); await buy(id).click(); if (await buy(id).isVisible()) ok(false, id + ' のボタンが残る'); }
  await p.waitForTimeout(300); const x1 = await X(); console.log(await p.innerText('#mDown'), await p.$$eval('#mWidth option', (o) => o.map((e) => e.textContent).join('|')));
  ok(x1.lsd > x0.lsd && x1.fd > x0.fd * 1.09 && x1.g3 < x0.g3 && x1.ei < x0.ei && x1.bf > x0.bf && x1.st > x0.st * 1.2 && x1.sk > 1.2 && Math.abs(x1.tr - x0.tr) < 1e-9 && /* v0.188: 自動のツライチは廃止 */ /* v0.189: 幅も変わらない */ x1.w === x0.w && Math.abs(x1.hp - x0.hp - (x1.tr - x0.tr) / 2) < 1e-6 && x1.body > x0.body && (!zn || x1.cl > x0.cl + 0.7), '全部が車と見た目に効く');
  await p.locator('#mDown').scrollIntoViewIfNeeded(); await shot(`${out}_${car}_parts2.png`);
  await p.reload(); await p.waitForFunction('window.__game', null, { timeout: 60000 }); await p.waitForTimeout(800); await quiet(); let x2 = await X(); for (let i = 0; i < 20 && JSON.stringify(x2) !== JSON.stringify(x1); i++) { await p.waitForTimeout(500); x2 = await X(); } /* 車の形の読み込みを待つ */ ok(JSON.stringify(x2) === JSON.stringify(x1), '読み直しても残る（新しいパーツ）'); if (JSON.stringify(x2) !== JSON.stringify(x1)) console.log(x1, x2);
  // v0.110 のパーツ
  await p.click('#startBtn'); await p.waitForTimeout(800); await p.evaluate(() => { document.querySelector('#menuBtn').click(); __game.garage.drive(5000 * 9); }); await p.click('[data-tab=parts]');
  const Z = () => p.evaluate(() => { const s = __game.car.spec; return { turbo: !!s.turbo, lim: s.limiter, red: __game.meter.red, wm: s.wheelMass, wi: s.wheelInertia, sk: s.shiftK, kg: s.mass, fr: !!s.frame, bf: s.brakeF }; }), z0 = await Z();
  ok(!(await p.$$eval('#mCharger option', (e) => e.map((x) => x.value))).includes('big') && await vis('mQuick'), '付けられない過給機は出ない');
  for (const [id, v] of [['mCharger', 'turbo'], ['mDisp', 'up'], ['mRev', 'high'], ['mBody', 'full'], ['mWheel', 'light'], ['mQuick', 'quick'], ['mWeight', 'max'], ['mSusp', 'hard'], ['mBrake', 'big']]) { await p.selectOption('#' + id, v); ok(await buy(id).isVisible(), id + ' は開放するまで付かない'); await buy(id).click(); if (await buy(id).isVisible()) ok(false, id + ' のボタンが残る'); }
  const z1 = await Z(); console.log(JSON.stringify(z1), await p.innerText('#mPower'));
  ok(z1.turbo && z1.lim === z0.lim + 1200 && z1.red === z0.red + 1200 && z1.wm < z0.wm && z1.wi < z0.wi && z1.sk < 1 && z1.kg < z0.kg && z1.fr && z1.bf > z0.bf, 'v0.110 のパーツが車に効く'); await shot(`${out}_${car}_parts3.png`);
  await p.selectOption('#mCharger', 'stock'); await p.selectOption('#mRev', 'stock'); const z2 = await Z(); ok(!z2.turbo && z2.lim === z0.lim && z2.red === z0.red, '純正に戻せる'); await p.selectOption('#mCharger', 'turbo'); await p.selectOption('#mRev', 'high');
  await p.reload(); await p.waitForFunction('window.__game', null, { timeout: 60000 }); await p.waitForTimeout(800); await quiet(); ok(JSON.stringify(await Z()) === JSON.stringify(z1), '読み直しても残る（v0.110）');
  await p.click('#startBtn'); await p.waitForTimeout(1500); const f = await S(); await shot(`${out}_${car}_run.png`); ok(Number.isFinite(f.y), '走り出せる'); await ctx.close();
}
console.log(bad ? `NG ${bad}` : '全部 OK'); await b.close(); process.exit(bad ? 1 : 0);
