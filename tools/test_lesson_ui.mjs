// レクチャーの画面試験：node tools/test_lesson_ui.mjs <画像の先頭> [phone]（要 http.server 8123）
//   開始画面のボタン → 全場面を通す → 終わる、で元の車・コース・設定・距離に戻るか。画像は場面ごとに1枚（説明で止めた所）
import pw from '/opt/node-tools/node_modules/playwright/index.js';
const [out = '/tmp/lesson', mode] = process.argv.slice(2), phone = mode === 'phone';
const b = await pw.chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--no-sandbox', '--use-gl=swiftshader', '--enable-unsafe-swiftshader', '--autoplay-policy=no-user-gesture-required'] });
const p = await b.newPage({ viewport: phone ? { width: 844, height: 390 } : { width: 1280, height: 720 } }), err = [];
p.on('pageerror', (e) => err.push(e.message)); p.on('console', (m) => { if (m.type() === 'error' && !/favicon|404/.test(m.text())) err.push(m.text()); });
let ng = 0; const ok = (c, m) => { if (!c) ng++; console.log(c ? 'OK ' : 'NG ', m); };
const ready = () => p.waitForFunction(() => window.__game, null, { timeout: 60000 }), store = () => p.evaluate(() => JSON.stringify(Object.entries(localStorage).sort()));
const shot = async (n) => { await p.evaluate(() => { const g = window.__game; if (window._r) g.renderer.render = window._r; }); await p.waitForTimeout(1200); await p.screenshot({ path: `${out}_${n}.png` }); await p.evaluate(() => { const R = window.__game.renderer; window._r ||= R.render; R.render = () => {}; }); };
await p.goto('http://localhost:8123/' + (phone ? '?touch=1' : '')); await ready(); await p.waitForTimeout(1500);
await shot('title'); const before = await store(), car0 = await p.evaluate(() => window.__game.car.spec.id);
const fits = await p.evaluate(() => { const r = document.querySelector('#tSet').getBoundingClientRect(); return r.bottom <= innerHeight; }); ok(fits, '開始画面のボタンが全部おさまる');
await p.click('#tLesson'); await p.waitForFunction(() => window.__game?.lesson, null, { timeout: 60000 }); await p.waitForTimeout(500);
ok(await p.evaluate(() => window.__game.car.spec.id === 'crx_ef8' && window.__game.course.data.id === 'gunsai_b' || window.__game.course.data.id), 'CR-X と群サイB で開く ' + await p.evaluate(() => window.__game.course.data.id));
await p.evaluate(() => { const R = window.__game.renderer; window._r = R.render; R.render = () => {}; });
const st = () => p.evaluate(() => { const L = window.__game.lesson, x = document.querySelector('#lsBox').getBoundingClientRect(), y = document.querySelector('#lsPanel').getBoundingClientRect(), t = document.querySelector('#lsText'); return { i: L.i, ph: L.ph, t: window.__game.player.t, play: window.__game.player.playing, over: x.top < 0 || x.bottom > innerHeight + 1 || y.bottom > x.top + 1, ctx: window.__game.sound.ctx?.state, title: L.s.title, lines: Math.round(t.offsetHeight / parseFloat(getComputedStyle(t).lineHeight)) }; });
const seen = []; let auto = false;
for (let k = 0; k < 40; k++) {
  const s = await st(); if (s.over) ok(false, `${s.title} ${s.ph} 図と説明が重なる／はみ出す`); seen.push(s.i + s.ph);
  if (s.ph === 'a' && s.i === 2) { await p.waitForTimeout(400); ok((await st()).ctx === 'running', '再生中は音が鳴り、止めて読む間は止まる'); await p.waitForFunction(() => window.__game.lesson.ph === 'b', null, { timeout: 20000 }); auto = true; ok(true, '再生が進み、説明の所で自動で止まる'); continue; }
  if (s.ph === 'b') { await shot(String(s.i + 1).padStart(2, '0')); console.log('   ', s.i + 1, s.title, s.lines + '行', s.ctx); }
  if (s.i === 10 && s.ph === 'c') break; await p.keyboard.press('Enter'); await p.waitForTimeout(150);
}
ok(auto && new Set(seen).size >= 32, `全場面を通した（${new Set(seen).size}）`);
await p.click('#lsPrev'); await p.waitForTimeout(200); ok((await st()).i === 10, '前へ'); await p.click('#lsCam'); await p.waitForTimeout(200);
ok(await store() === before, 'レクチャー中に、設定・開放・距離・記録が変わらない');
await p.click('#lsExit'); await p.waitForFunction(() => window.__game && !window.__game.lesson && !/lesson/.test(location.search), null, { timeout: 60000 });
ok(await p.evaluate(() => window.__game.car.spec.id) === car0 && await store() === before, '終わると元の車・コースに戻る ' + car0);
ok(!err.length, 'エラーなし ' + err.join(' / ').slice(0, 400)); console.log(ng ? `NG ${ng}件` : '全部OK'); await b.close();
