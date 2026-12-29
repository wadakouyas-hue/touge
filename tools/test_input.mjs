// 入力の確認：触っていない機器・割り当て違い・値が届いていない軸で、カーソルやハンドルが勝手に動かないか
// 使い方: node tools/test_input.mjs（要 http.server 8123）
import pw from './browser.mjs';
const b = await pw.chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
const MAP = { steer: { axis: 0, sign: 1 }, throttle: { axis: 2, rest: 1, full: -1 }, brake: { axis: 5, rest: 1, full: -1 }, buttons: { up: 4, down: 5, menu: 9 } };
const W = 'G29 Driving Force Racing Wheel', P = 'DUALSHOCK 4';
const pad = (id, axes) => ({ id, axes, index: 0, connected: true, timestamp: 1, mapping: id === P ? 'standard' : '' });
const CASES = [
  ['ハンコン：十字キーが 0 のまま', [pad(W, [0, 0, 1, 0, 0, 1, 0, 0, 0, 0])], MAP],
  ['ハンコン：割り当て違いで舵の軸が 1 のまま', [pad(W, [0, 0, 1, 0, 0, 1, 0, 0, 0, 3.28])], { ...MAP, steer: { axis: 2, sign: 1 } }],
  ['コントローラー：スティックが右下のまま', [pad(P, [1, 1, 0, 0])], null],
  ['ハンコンと、右下のままのコントローラー', [pad(W, [0, 0, 1, 0, 0, 1, 0, 0, 0, 1.29]), { ...pad(P, [1, 1, 0, 0]), index: 1 }], MAP],
];
let bad = 0; const is = (n, a, w) => { const ok = JSON.stringify(a) === JSON.stringify(w); if (!ok) bad++; console.log(ok ? 'OK ' : 'NG ', n, JSON.stringify(a), ok ? '' : '← ' + JSON.stringify(w)); };
for (const [name, pads, map] of CASES) {
  const c = await b.newContext({ viewport: { width: 640, height: 360 } }), p = await c.newPage(); p.on('pageerror', (e) => { bad++; console.log('ERR', e.message); });
  await p.addInitScript(([pads, map]) => {
    localStorage.setItem('touge.settings', JSON.stringify({ course: 'gunsai_b', autoReturn: false, v150: true }));
    if (map) localStorage.setItem('touge.wheelMap.v1', JSON.stringify(map));
    for (const g of pads) g.buttons = Array.from({ length: 25 }, () => ({ pressed: false, value: 0 }));
    window.__pads = pads; navigator.getGamepads = () => pads;
  }, [pads, map]);
  await p.goto('http://localhost:8123/index.html'); await p.waitForFunction('window.__game', null, { timeout: 60000 });
  await p.evaluate(() => { __game.renderer.render = () => {}; });
  const foc = () => p.evaluate(() => document.querySelector('.foc')?.id);
  const st = () => p.evaluate(() => [+__game.input.state.steer.toFixed(2), +__game.input.state.throttle.toFixed(2)]);
  await p.waitForTimeout(1500); is(name + '：カーソル', await foc(), 'startBtn'); is(name + '：舵とアクセル', await st(), [0, 0]);
  // 本当に動かせば効く
  if (pads[0].id === P || map.steer.axis === 0) {
    await p.evaluate(() => { __pads[0].axes[0] = 0; __pads[0].axes[1] = 0; }); await p.waitForTimeout(200);
    await p.evaluate(() => { __pads[0].axes[0] = 0.4; }); await p.waitForTimeout(500); is(name + '：動かすと効く', (await st())[0] > 0.1, true);
    await p.evaluate(() => { __pads[0].axes[0] = 0; }); await p.waitForTimeout(200);
  }
  // サイドブレーキ：ハンコンは割り当てたボタン（無ければスペース）、コントローラーは ×
  if (name === CASES[0][0] || pads[0].id === P) {
    const hb = () => p.evaluate(() => __game.input.state.handbrake), n = pads[0].id === P ? 0 : 7;
    if (n) { await p.evaluate(() => { __game.input.wheelMap.buttons.hand = 7; }); }
    await p.evaluate((n) => { __pads[0].buttons[n] = { pressed: true, value: 1 }; }, n); await p.waitForTimeout(300); is(name + '：サイドブレーキ', await hb(), 1);
    await p.evaluate((n) => { __pads[0].buttons[n] = { pressed: false, value: 0 }; }, n); await p.waitForTimeout(300); is(name + '：サイドブレーキを離す', await hb(), 0);
    if (n) { await p.evaluate(() => { delete __game.input.wheelMap.buttons.hand; __game.input.keys.add('Space'); }); await p.waitForTimeout(300); is(name + '：割り当て無しはスペース', await hb(), 1); await p.evaluate(() => __game.input.keys.delete('Space')); }
  }
  await p.evaluate(() => { __game.input.keys.add('KeyA'); __game.input.kbUsed = performance.now(); }); await p.waitForTimeout(400);
  is(name + '：キーボードに切り替わる', (await st())[0] < 0, true); await c.close();
}
console.log(bad ? `NG が ${bad} 件` : '全部 OK'); await b.close(); process.exit(bad ? 1 : 0);
