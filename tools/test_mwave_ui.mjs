// エムウェーブ練習場の画面の確認：スラロームの真ん中を走ってパイロンを倒す → 結果 → リプレイで倒れる・戻る → やり直しで元どおり
// 使い方: node tools/test_mwave_ui.mjs /tmp/x [phone]（要 http.server 8123）
import pw from './browser.mjs';
const out = process.argv[2] || '/tmp/mw', phone = process.argv[3] === 'phone';
const b = await pw.chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
const p = await b.newPage({ viewport: phone ? { width: 844, height: 390 } : { width: 1280, height: 720 }, hasTouch: phone, isMobile: phone });
p.on('pageerror', (e) => { bad++; console.log('ERR', e.message); }); let bad = 0; const ok = (c, t) => { if (!c) bad++; console.log(c ? 'OK ' : 'NG ', t); };
await p.addInitScript(() => localStorage.setItem('touge.settings', JSON.stringify({ course: 'mw_slalom', car: 'ep3', view: 'chase', time: 11, touchVer: 2, touchSteer: 'swipe' })));
await p.goto('http://localhost:8123/index.html' + (phone ? '?touch=1' : '')); await p.waitForFunction('window.__game', null, { timeout: 60000 }); await p.waitForTimeout(800);
await p.screenshot({ path: out + '_title.png' });
await p.evaluate(() => {
  const g = __game, P = g.input.poll.bind(g.input), c = g.course, q = c.pads[1]; window.__r = g.renderer.render; window.__draw = (on) => { g.renderer.render = on ? window.__r : () => {}; }; window.__auto = true;
  g.input.poll = (...a) => { const r = P(...a); if (!window.__auto) return r; // 舗装の中央線を走る
    const f = { x: -2 * (g.car.quat.x * g.car.quat.z + g.car.quat.w * g.car.quat.y), z: -(1 - 2 * (g.car.quat.x ** 2 + g.car.quat.y ** 2)) };
    const dx = g.car.pos.x - q.o[0], dz = g.car.pos.z - q.o[1], lat = dx * q.u[0] + dz * q.u[1] - 10.5, side = f.x * q.u[0] + f.z * q.u[1];
    r.steer = Math.max(-1, Math.min(1, lat * 0.12 + side * 2)); r.throttle = g.car.speed < 14 ? 0.8 : 0; r.brake = 0; return r; };
});
await p.click('#startBtn'); await p.evaluate(() => __draw(false));
await p.waitForFunction(() => __game.ta.cones >= 4, null, { timeout: 60000 }); await p.evaluate(() => __draw(true)); await p.waitForTimeout(400); await p.screenshot({ path: out + '_hit.png' }); await p.evaluate(() => __draw(false));
await p.waitForFunction(() => __game.mode.result, null, { timeout: 60000 }); await p.evaluate(() => { __draw(true); __auto = false; }); await p.waitForTimeout(500); await p.screenshot({ path: out + '_result.png' });
const R = await p.evaluate(() => { const t = __game.ta; return { total: t.total, time: t.time, cones: t.cones, miss: t.miss, best: t.best.time, txt: document.querySelector('#rsDiff').innerText, rep: __game.lastRep.time, hits: __game.lastRep.hits.length }; }); console.log(JSON.stringify(R));
ok(R.cones >= 8 && Math.abs(R.total - R.time - R.cones * 5 - R.miss * 10) < 1e-6 && R.best === R.total && R.rep === R.total && R.hits >= R.cones, '加算・ベスト・リプレイの記録');
await p.click('#rsReplay'); await p.waitForFunction(() => __game.player, null, { timeout: 8000 });
const down = (t) => p.evaluate((t) => { const g = __game; g.player.playing = false; g.player.seek(t); return new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(() => { const m = g.cones.mats; let n = 0; g.cones.L.forEach((_, i) => { if (Math.abs(m[i * 16 + 5]) < 0.7) n++; }); r(n); }))); }, t);
const d1 = await down(R.time), d0 = await down(0.1), d2 = await down(R.time * 0.5); await p.waitForTimeout(500); await p.screenshot({ path: out + '_replay.png' });
console.log('倒れている本数 終わり・初め・途中', d1, d0, d2); ok(d1 >= R.cones && d0 === 0 && d2 > 0 && d2 < d1, 'リプレイでパイロンが時刻に合う');
// 動物：昼ならリプレイにも記録され、その時刻に描かれる（夜の練習場には出ない）
const W = await p.evaluate(async () => { const g = __game, L = g.lastRep.wild, day = g.sky.sunElev > -1; let seen = 0; for (const e of L) { g.player.seek(Math.min(g.lastRep.time, Math.max(0, e.t0) + 1)); await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r))); if (g.wild.mesh.visible) seen++; } return { day, n: L.length, seen }; });
console.log('動物', JSON.stringify(W)); ok(W.day ? W.n > 0 && W.seen > 0 : W.n === W.seen, '動物がリプレイにも出る');
await p.click('#rpExit'); await p.waitForTimeout(300); ok(await p.evaluate(() => __game.cones.hit.every((h) => !h) && __game.ta.pen === 0), 'やり直しで元どおり');
await p.evaluate(() => document.querySelector('#menuBtn').click()); await p.click('[data-tab=road]'); ok(await p.isVisible('#mGuide') && !(await p.isVisible('#mSec')), 'メニューに道筋の表示'); await p.selectOption('#mGuide', 'off'); ok(await p.evaluate(() => !__game.course.guide.visible), '道筋を消せる'); await p.screenshot({ path: out + '_menu.png' });
await p.click('#mCourse'); await p.waitForTimeout(500); await p.locator('.pkCard').nth(11).click(); await p.waitForTimeout(200); await p.screenshot({ path: out + '_pick.png' }); { const src = (await import('node:fs')).readFileSync(new URL('../js/main.js', import.meta.url), 'utf8'), all = src.slice(src.indexOf('COURSES = ['), src.indexOf('\n];', src.indexOf('COURSES = ['))).match(/file: /g).length, n = await p.locator('.pkCard').count(); ok(n === all, `コース${n}／${all}`); } 
console.log(bad ? `NG ${bad}` : '全部 OK'); await b.close(); process.exit(bad ? 1 : 0);
