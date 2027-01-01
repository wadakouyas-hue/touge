// コースと地名の実名が画面に残っていないか（v0.182）: node tools/test_course_names.mjs <保存先の頭> [phone]（要 http.server 8123）
//   開始画面・全コースの説明・設定・出典の文、前の版で付いた図鑑のコース名の読み替え、走行記録が前のキーのまま出るか。図鑑の生きものの説明（産地の話）は対象外
import pw from './browser.mjs'; import { openAll } from './garage_open.mjs';
const [out = '/tmp/cn', mode] = process.argv.slice(2), ph = mode === 'phone'; let ng = 0; const ok = (c, t) => { console.log((c ? 'OK ' : 'NG ') + t); if (!c) ng++; };
const REAL = /長野|善光寺|戸隠|バードライン|浅川|鬼無里|地蔵峠|真田|松代|豊栄|ビーナス(?!ベルト)|霧ヶ峰|白樺湖|車山|富士見台|池の平|碓氷|熊ノ平|軽井沢|梓川|上高地|稲核|水殿|奈川渡|(?<!柿)渋峠|志賀|草津|硯川|殺生|山田峠|乗鞍|畳平|三本滝|姨捨|更埴|千曲|群サイ|群馬|エムウェーブ|飯綱|大座法師|雲上殿|裾花|諏訪|茅野|松本|[県国]道\d/;
const b = await pw.chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] }), ctx = await b.newContext(ph ? { ...pw.devices['iPhone 13 landscape'], defaultBrowserType: undefined } : { viewport: { width: 1280, height: 720 } }), p = await ctx.newPage(); p.on('pageerror', (e) => ok(false, e.message));
await p.addInitScript(() => { if (!localStorage['touge.zukan']) localStorage['touge.zukan'] = JSON.stringify({ v: 1, seen: { sparrow: [3, '2026-12-26T05:00:00Z', '\u6d45\u5ddd\u30eb\u30fc\u30d7\u30e9\u30a4\u30f3'], crow: [1, '2026-12-26T05:00:00Z', '\u7fa4\u30b5\u30a4 B\u30b3\u30fc\u30b9'] }, gave: 0 }); if (!localStorage['touge.best.asakawa_loop2.ep3']) localStorage['touge.best.asakawa_loop2.ep3'] = JSON.stringify({ time: 501.2, splits: [], ghost: [] }); });
const rdy = () => p.waitForFunction('window.__game?.garage', null, { timeout: 60000 });
await p.goto('http://localhost:8123/index.html'); await rdy(); await openAll(p); await p.goto('http://localhost:8123/index.html'); await rdy(); await p.evaluate(() => { __game.renderer.render = () => {}; });
const chk = (t, w) => ok(!REAL.test(t), w + ' ' + (t.match(REAL) || ''));
await p.waitForTimeout(500); chk(await p.evaluate(() => document.body.textContent), '開始画面・設定・出典の文'); console.log('  出典: ' + await p.textContent('#credit'));
console.log('  ' + await p.evaluate(() => Object.values(JSON.parse(localStorage['touge.zukan']).seen).map((o) => o[2]).join()) + ' → ' + await p.evaluate(async () => { const { Zukan } = await import('/js/game/zukan.js'); return Object.values(new Zukan().d.seen).map((o) => o[2]).join(); }));
ok(await p.evaluate(async () => { const { Zukan } = await import('/js/game/zukan.js'); return Object.values(new Zukan().d.seen).map((o) => o[2]).join() === '朝川ループライン,山菜モーターパーク'; }), '図鑑のコース名が新しい名前になる');
await p.click('#tCourse'); await p.waitForSelector('.pkCard'); await p.evaluate(() => document.getElementById('picker').classList.add('info')); const n = await p.locator('.pkCard').count(), names = [], over = [];
for (let i = 0; i < n; i++) { await p.locator('.pkCard').nth(i).click(); const t = await p.evaluate(() => document.getElementById('picker').textContent); if (REAL.test(t)) ok(false, i + ' ' + t.match(REAL)); names.push((await p.textContent('.pkInfo h3')).trim()); if (await p.evaluate(() => { const e = document.querySelector('.pkInfo h3'); return e.scrollWidth > e.clientWidth + 1; })) over.push(i); if (i === 0) ok(t.includes('8:21.20'), '前の版の走行記録が残る'); if ([5, 10].includes(i)) await p.screenshot({ path: `${out}_${i}.png` }); }
ok(n === 18 && !over.length, 'コース18個・名前のはみ出しなし ' + over); console.log('  ' + names.join(' ／ '));
await b.close(); console.log(ng ? `NG ${ng}` : '全部OK'); process.exitCode = ng ? 1 : 0;
