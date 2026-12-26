// 開始画面の「黒いCR-X（AI）にチャレンジ！」と排気音のつまみの確認：node tools/test_rival_card.mjs [phone]（要 http.server 8123）
import pw from './browser.mjs';
const phone = process.argv[2] === 'phone'; let bad = 0; const ok = (c, t) => { if (!c) bad++; console.log(c ? 'OK ' : 'NG ', t); };
const b = await pw.chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--autoplay-policy=no-user-gesture-required'] });
const p = await b.newPage(phone ? { ...pw.devices['iPhone 13 landscape'], defaultBrowserType: undefined } : { viewport: { width: 1280, height: 720 } }); p.on('pageerror', (e) => { bad++; console.log('ERR', e.message); });
const load = async () => { await p.waitForFunction('window.__game', null, { timeout: 60000 }); await p.evaluate(() => { __game.renderer && (__game.renderer.render = () => {}); }); await p.waitForFunction(() => document.getElementById('tRvTime').textContent, null, { timeout: 20000 }); };
await p.goto('http://localhost:8123/index.html'); await load();
const key = await p.evaluate(async () => { const t = await (await fetch('data/ai_crx/index.json')).json(); return t['course-f']; });
let t = await p.innerText('#tRival'); const m = t.match(/(\d+):(\d\d\.\d\d)/); ok(Math.abs(m[1] * 60 + +m[2] - key) < 0.011, `AI のタイムが記録と同じ ${m[0]}`); ok(/166/.test(t) && /892/.test(t) && /まだ走っていません/.test(t), '性能の表示');
// ベストを作って、差の表示を見る（保存の形は timeattack.js と同じ）
for (const [d, w] of [[9.48, /あと\s*9\.48/], [-2.3, /達成[\s\S]*−2\.30/]]) {
  await p.evaluate(([t]) => { const T = __game.ta; localStorage[T.key] = JSON.stringify({ time: t, splits: [t / 4, t / 2, t * 0.75], date: Date.now() }); }, [key + d]); await p.reload(); await load();
  t = await p.innerText('#tRvTime'); ok(w.test(t), `ベストとの差 ${t.replace(/\s+/g, ' ')}`);
}
// 重なり：カード・注意書き・コースの欄・左のボタンが重ならず、画面に収まる
ok(await p.evaluate(() => { const R = ['tRival', 'tNote', 'tInfo', 'startBtn', 'tSet'].map((i) => document.getElementById(i).getBoundingClientRect()); const g = document.createRange(); g.selectNodeContents(document.querySelector('h1')); R.push(g.getBoundingClientRect()); return R.every((a, i) => a.top >= 0 && a.bottom <= innerHeight && R.every((c, k) => k <= i || a.right <= c.left + 1 || c.right <= a.left + 1 || a.bottom <= c.top + 1 || c.bottom <= a.top + 1)); }), '重なりなし・画面内');
// 上下キーだけで届く
await p.waitForSelector('#startBtn.foc', { timeout: 20000 }); // 最初の1コマで「スタート」が選ばれる。その前に押すと、途中で始めに戻ることがある
for (let i = 0; i < 10 && !(await p.evaluate(() => document.getElementById('tRvGo').classList.contains('foc'))); i++) await p.keyboard.press('ArrowDown');
ok(await p.evaluate(() => document.getElementById('tRvGo').classList.contains('foc')), '矢印キーで選べる');
await p.keyboard.press('Enter'); await p.waitForFunction(() => __game.ta.rival && getComputedStyle(document.getElementById('title')).display === 'none', null, { timeout: 15000 });
ok(await p.evaluate(() => JSON.parse(localStorage['touge.settings']).rival === 'crx'), '押すと、ゴーストが黒い CR-X になって走り始める');
await p.waitForFunction(() => __game.sound.ready, null, { timeout: 15000 }); await p.waitForTimeout(800);
const g = () => p.evaluate(() => __game.sound.engGain.gain.value), a = await g(); ok(a > 0.25 && a < 0.42, `排気音の大きさ ${a.toFixed(3)}（前は 0.42〜0.55）`);
await p.evaluate(() => { const e = document.getElementById('mEngVol'); e.value = 0.5; e.dispatchEvent(new Event('input')); }); await p.waitForTimeout(800); const c = await g(); ok(Math.abs(c / a - 0.5) < 0.08, `つまみ 0.5 で半分 ${c.toFixed(3)}`);
console.log(bad ? 'NG あり' : '全部 OK'); await b.close();
