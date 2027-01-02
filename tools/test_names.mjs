// 公開用の車名（v0.129）の確認：画面に実メーカー名・実車名が出ない、外した車が一覧に出ない、チケットが返る。node tools/test_names.mjs <保存先> [phone]（要 http.server 8123）
import pw from './browser.mjs'; import { CARS } from '../js/car/cars.js'; import { CAR_INFO, HIDDEN } from '../js/car/info.js';
const [out, ph] = process.argv.slice(2); let ng = 0; const ok = (c, m) => { if (!c) ng++; console.log(c ? 'OK ' : 'NG ', m); };
const REAL = /ミラジーノ|ハイゼット|スペーシア|ミニライト|シルビア|S15(?!\d)|F355|ベルリネッタ|マラネロ|(?<!\d)550 マ|トレノ|AE86|ハチロク|スプリンター|F40|モデナ|プジョー|(?<!\d)(106|406) (S16|クーペ)|フェアレディ|300ZX|フォレスター|N-ONE|エヌワン|ロードスター|エボリューションV|Z3|M ?クーペ|ランドクルーザー|ヴォクシー|インプレッサ|レジェンド|ケイマン|FJ ?クルーザー|フェラーリ|(?<!ア)ローマ(?!ン)|ポルシェ|(?<!\d)(911|968)(?!\d)|フィット(?!ネス)|エリシオン|ミニ JCW|MINI|ディフェンダー|セコイア|ランドローバー|ビートル|(?<!\d)15[56] (2\.5|GTA|スポーツ)|セルシオ|マーク(II|２|2|Ⅱ)|アルテッツァ|アリスト(?!テス)|クレスタ|レヴォーグ|ヴィヴィオ|ランカスター(?!ド)|エッセ(?!イ)|アテンザ|ギャラン|フォルティス|ZR-V|CR-Z(?!ZZ)|オートザム|AZ-1|ユーノス|コスモ(?!ス)|ランチア|デルタ|ランサー|ランエボ|アルテオン|フォルクスワーゲン|RX-7|トミー|ホンダ|スバル|トヨタ|アルファロメオ|日産|マツダ|メルセデス|AMG|スズキ|ダイハツ|BMW|三菱|ロータス|シビック|フォレスター|GR86|GR スープラ|ジュリア|スカイライン|NSX|ロードスター|CX-[0-9]|ヴェゼル|プロボックス|ミラトコット|アルファード|サンバートラック|ヤリス Z|M3|レガシィ B4 3.0R（|アルト ターボ|パジェロ|ジムニー|プレリュード|キザシ|CR-X|マーチ 12|アルシオーネ|コンフォート|フィールダー|プリメーラ|GTV|クロストレック|センチュリー|M635|S2000|アコード|ブレラ|156 GTA|キャンター|DUONIC/, PICKED = /オレガシィ|アルトイイナ|アンブレラ/g, bare = (t) => t.replace(PICKED, ''); // PICKED = 元の名前を含むが yas が選んだ名前（v0.131）
ok(CARS.every((c) => CAR_INFO[c.id]), '全車に名前がある'); ok(CARS.length - HIDDEN.length === 97, '公開版は97台');
const b = await pw.chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
const open = async (car, dev) => { const ctx = await b.newContext(ph ? { ...pw.devices['iPhone 13 landscape'], defaultBrowserType: undefined } : { viewport: { width: 1280, height: 720 } }), p = await ctx.newPage(); p.on('pageerror', (e) => ok(false, e.message));
  await p.addInitScript(([car, dev]) => { if (localStorage['touge.garage']) return; if (dev) localStorage['touge.dev'] = '1'; localStorage['touge.settings'] = JSON.stringify({ car, course: 'mwave_gymkhana', rival: 'crx' });
    localStorage['touge.garage'] = JSON.stringify({ v: 1, m: 50000, used: 5, cars: ['ep3', 'prelude_bf1'], courses: ['asakawa'], parts: { prelude_bf1: ['susp:sport'], ep3: ['tire:sport'] }, fit: {} }); }, [car, dev]);
  await p.goto('http://localhost:8123/index.html'); await p.waitForFunction('window.__game?.garage', null, { timeout: 60000 }); await p.evaluate(() => { __game.renderer.render = () => {}; }); return p; };
const st = (p) => p.evaluate(() => [__game.car.spec.id, __game.garage.d.used, __game.garage.d.cars.join(), __game.garage.d.parts]);
let p = await open('prelude_bf1', false), s = await st(p); ok(s[0] === 'ep3' && s[1] === 3 && s[2] === 'ep3' && !s[3].prelude_bf1 && s[3].ep3.length === 1, '外した車に乗っていたら初めの車へ、使ったチケット2枚が戻る ' + JSON.stringify(s));
await p.reload(); await p.waitForFunction('window.__game?.garage', null, { timeout: 60000 }); s = await st(p); ok(s[1] === 3, '読み直しても二重には返らない');
await p.waitForTimeout(600); await p.screenshot({ path: out + '_title.png' }); let t = await p.innerText('body'); ok(!REAL.test(bare(t)), '開始画面に実名が無い ' + (bare(t).match(REAL) || ''));
ok(await p.evaluate(() => document.getElementById('tCar').getBoundingClientRect().right < innerWidth * 0.6), '開始画面の車名が欄に収まる');
await p.click('#tCar'); await p.waitForSelector('.pkCard'); ok(await p.locator('.pkCard').count() === 97, '一覧は97台');
await p.evaluate(() => document.getElementById('picker').classList.add('info')); const over = []; // 諸元の板も開いて調べる
await p.screenshot({ path: out + '_a.png' }); let bad = [];
const PART = process.env.PART; // PART=0・1・2 を同時に走らせると約3分の1の時間で済む
for (let i = PART ? +PART * 30 : 0; i < (PART ? Math.min(97, (+PART + 1) * 30) : 97); i++) { await p.locator('.pkCard').nth(i).click(); const m = bare(await p.innerText('#picker')).match(REAL); if (m) bad.push(i + m[0]); if (await p.evaluate(() => { const e = document.querySelector('.pkInfo h3'); return e.scrollWidth > e.clientWidth + 1; })) over.push(i); if (i === 25) await p.screenshot({ path: out + '_b.png' }); if (i === 42) await p.screenshot({ path: out + '_c.png' }); }
ok(!bad.length, '全車の説明に実名が無い ' + bad); ok(!over.length, '名前が1行に収まる ' + over);
await p.close(); p = await open('prelude_bf1', true); s = await st(p); ok(s[0] === 'prelude_bf1', 'デベロッパーモードでは乗れる'); await p.click('#tCar'); await p.waitForSelector('.pkCard'); ok(await p.locator('.pkCard').count() === 99, 'デベロッパーモードの一覧は99台');
await b.close(); console.log(ng ? `NG ${ng}` : '全部OK');
