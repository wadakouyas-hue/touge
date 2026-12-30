// 入口の画面: node tools/test_gate.mjs <保存先の頭> [phone]
//   触れるまで無音 → 触れると音と開始画面が現れる → ゲームの中の読み直しでは触れなくても開く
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
await Promise.all([p.waitForEvent('load'), p.evaluate(() => document.getElementById('mTitle').onclick())]); await p.waitForFunction(() => window.__game && !document.querySelector('#gate:not(.off)'), null, { timeout: 90000 }); await p.waitForTimeout(3000);
s = await st(); ck('ゲームの中の読み直し: 触れなくても開く', !s.gate && s.title === 1, JSON.stringify(s));
if (phone) await p.touchscreen.tap(700, 30); else await p.mouse.click(1000, 60); await p.waitForTimeout(3500); s = await st(); ck('　その後、どこかに触れると音が鳴る', s.ctx === 'running' && s.vol > 0.7, JSON.stringify(s));
await p.reload(); await p.waitForSelector('#gate.set', { timeout: 90000 }); ck('手で読み直した時は、入口から', true);
await p.evaluate(() => { navigator.getGamepads = () => [{ id: 'pad', index: 0, connected: true, mapping: 'standard', axes: [0, 0, 0, 0], buttons: Array.from({ length: 17 }, (_, i) => ({ pressed: i === 0 && window.__ok, value: 0 })) }]; });
await p.waitForTimeout(800); await p.evaluate(() => { window.__ok = true; }); await p.waitForTimeout(800); await p.evaluate(() => { window.__ok = false; }); await p.waitForTimeout(3500);
s = await st(); ck('コントローラーの決定ボタンでも開く（走り始めない）', !s.gate && s.started, JSON.stringify(s));
await b.close(); console.log(ng ? `NG ${ng}` : 'すべて OK'); process.exit(ng ? 1 : 0);
