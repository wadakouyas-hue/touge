// 傾きのハンドル（v0.86）の確認： node tools/test_tilt_ui.mjs /tmp/x（要 http.server 8123）
//   本体を回した角度 → ハンドルの回転量。速さで変わらないこと、持ち方（立てる・寝かせ気味・水平）、中央の取り直し、設定の量、絵の回転
import pw from './browser.mjs';
import { openAll } from './garage_open.mjs';
const { chromium, devices } = pw, out = process.argv[2] || '/tmp/tilt'; let bad = 0;
const ok = (v, t) => { if (!v) bad++; console.log(v ? 'OK' : 'NG', t); }, near = (a, b, d) => Math.abs(a - b) <= d;
const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
const ctx = await b.newContext(devices['iPhone 13 landscape']), p = await ctx.newPage(), errs = [];
p.on('pageerror', (e) => errs.push(e.message)); await openAll(p);
await p.addInitScript(() => { localStorage['touge.settings'] = JSON.stringify({ course: 'mw_gymkhana', touchVer: 2, touchSteer: 'tilt', v53: true, weather: 'clear', v93: true, timeMode: 'fixed', time: 14 }); });
await p.goto('http://localhost:8123/?touch=1'); await p.waitForFunction(() => window.__game && document.body.classList.contains('titling'), null, { timeout: 60000 });
await p.evaluate(() => document.getElementById('startBtn').click()); await p.waitForTimeout(2500); // 始めの中央取り（0.4秒後）が済むまで待つ
// 本体を r 度右へ回し、pitch 度ねかせた時の重力
const hold = async (r, pitch = 0, ms = 0) => { await p.evaluate(([r, q]) => { const D = Math.PI / 180, a = ((((screen.orientation && screen.orientation.angle) ?? window.orientation ?? 0) % 360) + 360) % 360, h = 9.81 * Math.sin(r * D) * Math.cos(q * D), u = -9.81 * Math.cos(r * D) * Math.cos(q * D), z = -9.81 * Math.sin(q * D);
  const g = a === 90 ? { x: -u, y: -h, z } : a === 270 ? { x: u, y: h, z } : a === 180 ? { x: -h, y: -u, z } : { x: h, y: u, z }; const e = new Event('devicemotion'); e.accelerationIncludingGravity = g; dispatchEvent(e); }, [r, pitch]); if (ms) await p.waitForTimeout(ms); };
// 画面の描画を待たずに、入力の計算だけを1秒分進めて読む
const read = (v = 0) => p.evaluate((v) => { const I = __game.input; let s; for (let i = 0; i < 60; i++) s = I.poll(1 / 60, v, __game.car.spec.steeringLockDeg, 0); return { deg: s.steerWheelDeg, steer: s.steer, lock: __game.car.spec.steeringLockDeg, ang: I.touch.ang, rot: document.querySelector('#tSteer .wrot').style.transform }; }, v);
const want = (r) => (r - 1.5) * (2.5 + 0.17 * (r - 1.5)), center = () => p.evaluate(() => document.getElementById('tCenter').click());
await hold(0); await center(); let s = await read(); ok(near(s.deg, 0, 0.5), 'まっすぐ持つと 0°');
for (const r of [5, 10, 20, 30, 40]) { await hold(r); s = await read(); ok(near(s.deg, want(r), 2), `右へ ${r}° → ハンドル ${s.deg.toFixed(0)}°`); }
await hold(20); const a = await read(0), c = await read(30); ok(near(a.deg, c.deg, 0.5), `速さで変わらない（停止 ${a.deg.toFixed(0)}°・時速108km ${c.deg.toFixed(0)}°）`);
await hold(-20); s = await read(); ok(near(s.deg, -want(20), 2) && s.rot.includes('-'), `左も同じ ${s.deg.toFixed(0)}°、絵 ${s.rot}`);
await hold(60); s = await read(); ok(near(s.steer, 1, 0.01) && near(s.deg, s.lock, 2), `切れる限界で止まる ${s.deg.toFixed(0)}°`);
await hold(0, 50); await center(); await hold(20, 50); s = await read(); ok(near(s.deg, want(20), 3), `50°ねかせて持っても同じ ${s.deg.toFixed(0)}°`);
await hold(0, 85); await center(); await hold(0, 85); s = await read(); ok(near(s.deg, 0, 1), '水平に持って中央を取り直す');
await hold(8, 0); await center(); await hold(8, 0); s = await read(); ok(near(s.deg, 0, 1), '傾いた所を中央にできる'); await hold(18, 0); s = await read(); ok(near(s.deg, want(10), 2), 'そこから測る');
await hold(0); await center(); await hold(0); await p.evaluate(() => { document.getElementById('menuBtn').click(); document.querySelector('[data-tab=ctl]').click(); }); await p.waitForTimeout(400);
ok(await p.evaluate(() => getComputedStyle(document.getElementById('mTiltRow')).display !== 'none' && getComputedStyle(document.getElementById('mTurnRow')).display === 'none'), '設定に「傾きで回る量」'); await p.screenshot({ path: out + '_menu.png' });
await p.selectOption('#mTilt', '1.4'); await hold(20); s = await read(); ok(near(s.deg, want(20) * 1.4, 3), `多め ${s.deg.toFixed(0)}°`); ok(await p.evaluate(() => JSON.parse(localStorage['touge.settings']).tiltGain === 1.4), '設定が残る');
await p.selectOption('#mTilt', '1'); await p.evaluate(() => document.getElementById('mClose').click()); await hold(25, 0, 900); await p.screenshot({ path: out + '_drive.png' });
const o = await p.evaluate(() => { const R = (q) => { const e = [...document.querySelectorAll(q)].find((x) => x.getClientRects().length); return e && e.getBoundingClientRect(); }, w0 = R('#tSteer'), D = document.getElementById('tSteer').offsetWidth / 2, X = w0.left + w0.width / 2, Y = w0.top + w0.height / 2, w = { left: X - D, right: X + D, top: Y - D, bottom: Y + D }; return ['#tBrake', '#tAccel', '#lens', '#lensT', '#pace', '#menuBtn'].filter((q) => { const r = R(q), e = q === '#lens' ? r.width / 412 * 11 : 0; return r && r.left + e < w.right && r.right > w.left && r.top < w.bottom && r.bottom > w.top; }); }); ok(!o.length, 'ハンドルの絵がほかの表示と重ならない ' + o);
await p.evaluate(() => { document.getElementById('menuBtn').click(); document.querySelector('[data-tab=ctl]').click(); }); await p.selectOption('#mTouch', 'swipe'); ok(await p.evaluate(() => getComputedStyle(document.getElementById('mTiltRow')).display === 'none'), 'なぞるに変えると項目が消える');
ok(!errs.length, 'エラーなし ' + errs.join(' / ')); await b.close(); console.log(bad ? `NG ${bad} 件` : '全部OK'); process.exit(bad ? 1 : 0);
