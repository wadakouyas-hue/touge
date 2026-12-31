// 入口の画面: node tools/test_gate.mjs <保存先の頭> [phone]
//   触れるまで無音 → 触れると音と開始画面が現れる → ゲームの中の読み直しでも毎回同じ（v0.166）→ セッティングのボタン
import pw from './browser.mjs';
const [, , out, phone] = process.argv, b = await pw.chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--autoplay-policy=user-gesture-required'] });
const p = await b.newPage(phone ? { viewport: { width: 844, height: 390 }, hasTouch: true, isMobile: true } : { viewport: { width: 1280, height: 720 } });
let ng = 0; const ck = (n, v, x = '') => { if (!v) ng++; console.log(v ? 'OK' : 'NG', n, x); };
p.on('pageerror', (e) => { ng++; console.log('エラー', e.message); });
// 試験用の Chrome は触れなくても音が鳴るので、「触れるまで止まっている」をまねる
await p.addInitScript(() => { for (const k of ['touchend', 'pointerdown', 'keydown']) addEventListener(k, (e) => { if (e.key !== 'Escape') window.__hit = true; }, true); const R = AudioContext.prototype.resume, hit = () => window.__hit, A = AudioContext;
  window.AudioContext = class extends A { constructor(...a) { super(...a); if (!hit()) this.suspend(); } resume() { return hit() ? R.call(this) : new Promise(() => {}); } }; });
const st = () => p.evaluate(() => ({ gate: !!document.querySelector('#gate:not(.off)'), ctx: __game.sound.ctx?.state, vol: __game.sound.master?.gain.value, title: +getComputedStyle(document.getElementById('title')).opacity, started: document.body.classList.contains('titling') }));
await p.goto('http://localhost:8123/?gate=1', { waitUntil: 'commit' }); await p.waitForSelector('#gate'); await p.waitForTimeout(900); await p.screenshot({ path: `${out}_0.jpg`, type: 'jpeg', timeout: 90000 });
await p.waitForSelector('#gate.set', { timeout: 90000 }); await p.waitForTimeout(3000); await p.screenshot({ path: `${out}_1.jpg`, type: 'jpeg' });
let s = await st(); ck('触れる前: 入口が出たまま・無音', s.gate && s.ctx === 'suspended' && !(s.vol > 0) && s.title === 0, JSON.stringify(s));
if (phone) await p.touchscreen.tap(420, 200); else { await p.keyboard.press('Escape'); ck('Esc では開かない', (await st()).gate); await p.keyboard.press('Enter'); }
await p.waitForTimeout(900); await p.screenshot({ path: `${out}_2.jpg`, type: 'jpeg' });
await p.waitForTimeout(6000); s = await st(); await p.screenshot({ path: `${out}_3.jpg`, type: 'jpeg' });
ck('触れた後: 音が鳴り、開始画面が出る（走り始めない）', !s.gate && s.ctx === 'running' && s.vol > 0.7 && s.title === 1 && s.started, JSON.stringify(s));
ck('入口の画面は片づいている', await p.evaluate(() => !document.getElementById('gate')));
const tap = async () => { if (phone) await p.touchscreen.tap(420, 200); else await p.mouse.click(640, 360); };
// ゲームの中の読み直しでも、毎回入口から（v0.166）
const inner = async (name, act, chk) => {
  await p.evaluate(() => { window.__old = 1; }); await Promise.all([p.waitForEvent('load'), act()]); await p.waitForFunction(() => window.__game && !window.__old && document.querySelector('#gate.set'), null, { timeout: 90000 }); await p.waitForTimeout(700);
  let s = await st(); ck(name + ': 入口が出て無音', s.gate && s.ctx !== 'running' && await p.evaluate(() => document.documentElement.classList.contains('quick')), JSON.stringify(s));
  const pt = await p.evaluate(() => __game.player?.t); if (pt !== undefined) { await p.waitForTimeout(800); ck('　触れるまで再生が進まない', await p.evaluate(() => __game.player.t) === pt, pt); }
  await tap(); await p.waitForTimeout(700); if (pt !== undefined) await p.evaluate(() => { const b = document.getElementById('lsNext'); b.click(); b.click(); }); /* 最初の場面は止めて読むだけなので、動く場面へ */ await p.waitForTimeout(3500); s = await st(); ck('　触れると音が鳴る', !s.gate && s.ctx === 'running' && s.vol > 0.7 && (!chk || await p.evaluate(chk)), JSON.stringify(s));
};
await inner('開始画面へ戻る', () => p.evaluate(() => document.getElementById('mTitle').onclick()), () => document.body.classList.contains('titling'));
await inner('レクチャーに入る', () => p.evaluate(() => document.getElementById('tLesson').onclick()), () => !!__game.lesson);
await inner('レクチャーを終わる', () => p.evaluate(() => document.getElementById('lsExit').onclick()), () => document.body.classList.contains('titling'));
// セッティングのボタン → パーツの欄 → もどると開始画面
const box = await p.locator('#tTune').boundingBox(), cx = box.x + box.width / 2, cy = box.y + box.height / 2; if (phone) await p.touchscreen.tap(cx, cy); else await p.mouse.click(cx, cy); await p.waitForTimeout(900);
ck('セッティング: パーツの欄が開く', await p.evaluate(() => document.getElementById('menu').classList.contains('open') && document.querySelector('[data-tab].on').dataset.tab === 'parts' && !document.querySelector('#picker.open'))); await p.screenshot({ path: `${out}_4.jpg`, type: 'jpeg' });
await p.evaluate(() => document.getElementById('mClose').click()); await p.waitForTimeout(300); ck('　もどると開始画面', await p.evaluate(() => !document.getElementById('menu').classList.contains('open') && document.body.classList.contains('titling')));
await p.reload(); await p.waitForSelector('#gate.set', { timeout: 90000 }); ck('手で読み直した時は、入口から', true);
await p.evaluate(() => { navigator.getGamepads = () => [{ id: 'pad', index: 0, connected: true, mapping: 'standard', axes: [0, 0, 0, 0], buttons: Array.from({ length: 17 }, (_, i) => ({ pressed: i === 0 && window.__ok, value: 0 })) }]; });
await p.waitForTimeout(800); await p.evaluate(() => { window.__ok = true; }); await p.waitForTimeout(800); await p.evaluate(() => { window.__ok = false; }); await p.waitForTimeout(3500);
s = await st(); ck('コントローラーの決定ボタンでも開く（走り始めない）', !s.gate && s.started, JSON.stringify(s));
await b.close(); console.log(ng ? `NG ${ng}` : 'すべて OK'); process.exit(ng ? 1 : 0);
