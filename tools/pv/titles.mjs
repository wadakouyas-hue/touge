// 紹介動画の文字の層を作る：node tools/pv/titles.mjs <保存先フォルダ> <Noto Sans JP の全字 woff2 があるフォルダ>
//   先に panel.mjs（チューニングの画面）を同じ保存先に作る。
//   → t_<名前>.png（1080×1920、背景は透明）。文字は中央の 880×1420px に収める（インスタのボタンと重ならない範囲）。題名は中央の正方形にも収める
import pw from '../browser.mjs';
import { readFileSync } from 'node:fs';
import { CAR_INFO } from '../../js/car/info.js';
import { SHOTS } from './shots.mjs';
const [out, dir] = process.argv.slice(2), f64 = (p) => readFileSync(p).toString('base64');
const face = (w) => `@font-face{font-family:NJ;font-weight:${w};src:url(data:font/woff2;base64,${f64(`${dir}/noto-sans-jp-japanese-${w}-normal.woff2`)})}`;
const bc = new URL('../../fonts/', import.meta.url).pathname;
const css = `${[500, 700, 900].map(face).join('')}
*{margin:0;box-sizing:border-box}body{width:1080px;height:1920px;background:transparent;font-family:NJ,sans-serif;color:#fff;position:relative;overflow:hidden}
.p{position:absolute;left:100px;width:880px}.bar{display:inline-block;background:#0b0f0de6;transform:skewX(-12deg);border-left:14px solid #2fe07a;padding:20px 46px 24px 40px}.bar>*{transform:skewX(12deg)}
.sh{text-shadow:0 4px 26px #000c,0 0 10px #0009,0 0 3px #000a}.g{color:#2fe07a}.big{font-weight:900;line-height:1.18;letter-spacing:.01em}`;
const bar = (y, a, b = '', s = 64) => `<div class="p" style="top:${y}px"><div class="bar"><div class="big" style="font-size:${s}px">${a}</div>${b ? `<div style="font-size:36px;font-weight:700;margin-top:8px;color:#dfe8e2">${b}</div>` : ''}</div></div>`;
const season = (c, name, road) => `<div class="p sh" style="top:300px;display:flex;align-items:center;gap:34px"><div class="big" style="font-size:210px;line-height:1">${c}</div><div style="border-left:8px solid #2fe07a;padding-left:30px"><div class="big" style="font-size:62px">${name}</div><div style="font-size:36px;font-weight:700">${road}</div></div></div>`;
const title = (y, k = 1) => `<div class="p" style="top:${y}px;text-align:center"><div class="big sh" style="font-size:${150 * k}px">信州</div><div style="display:inline-block;background:#0b0f0dee;transform:skewX(-12deg);border-bottom:12px solid #2fe07a;padding:14px 44px 20px"><div class="big" style="transform:skewX(12deg);font-size:${76 * k}px;white-space:nowrap">ドライブシミュレーター</div></div></div>`;
const T = {
  open: `<div class="p sh" style="top:1240px;text-align:center"><div class="big" style="font-size:86px">信州の道を、走ろう。</div></div>`,
  title: title(450),
  spring: season('春', '浅川ループライン', '長野市'), summer: season('夏', '渋峠', '志賀草津道路'), autumn: season('秋', 'ダム街道', '国道158号 梓川'), winter: season('冬', 'ビーナスライン', '霧ヶ峰〜白樺湖'),
  m1: bar(310, '足回りの動きまで', '善光寺〜七曲り'), m2: bar(310, '地形データから作った道', '真田線 地蔵峠'), m3: bar(310, '地形データから作った道', '戸隠 バードライン'),
  night: bar(1190, '夜景と、花火と。', '長野自動車道'),
  ...Object.fromEntries(['純正から始めて', '車高を下げて', 'フェンダーを広げて', '羽を付けて'].map((v, k) => ['t' + (k + 1), `${bar(310, '自分だけの一台に', v)}<img class="p" style="top:1130px;left:190px;width:700px;border-left:12px solid #2fe07a;background:#0b0f0d" src="data:image/png;base64,${f64(`${out}/panel_${k + 1}.png`)}">`])),
  zukan: bar(310, '364種類の信州図鑑', '出会った生きものと景色を集める'), practice: bar(310, '車両コントロール練習', '閉鎖された練習コースで'),
  end: `${title(560, 0.94)}<div class="p sh" style="top:940px;text-align:center"><div class="big" style="font-size:58px">ブラウザで遊べます</div><div style="font-size:34px;font-weight:700;margin-top:14px">パソコンの Chrome・iPhone</div></div>
   <div class="p sh" style="top:1430px;text-align:center;font-size:29px;font-weight:700;line-height:1.6">実際の道路では、交通ルールを守って安全運転を。<br>このゲームは実在の車・会社とは関係ありません。<div style="font-size:23px;font-weight:500;margin-top:16px;line-height:1.5">標高・道路の形・建物：国土地理院（数値標高モデル、道路中心線、<br>ベクトルタイル）を加工して作成</div></div>`,
};
const cars = SHOTS.filter((s) => /^c\d/.test(s.id)); cars.forEach((s, k) => { const i = CAR_INFO[s.car]; T[s.id] = `<div class="p" style="top:1290px"><div class="bar"><div style="font-size:34px;font-weight:700;color:#2fe07a">${i.maker}</div><div class="big" style="font-size:66px;white-space:nowrap">${i.jp}</div></div></div><div class="p sh" style="top:330px"><div class="big" style="font-size:92px">全42台</div></div>`; });
const b = await pw.chromium.launch(), p = await b.newPage({ viewport: { width: 1080, height: 1920 } });
for (const [k, h] of Object.entries(T)) {
  await p.setContent(`<style>${css}</style>${h}`); await p.evaluate(() => document.fonts.ready);
  const over = await p.evaluate(() => [...document.querySelectorAll('.big,.bar')].some((e) => { const r = e.getBoundingClientRect(); return r.width && (r.right > 1000 || r.left < 80); })); if (over) console.log(k, '横にはみ出し');
  await p.screenshot({ path: `${out}/t_${k}.png`, omitBackground: true });
}
await b.close(); console.log(Object.keys(T).length, '枚', cars.map((s) => CAR_INFO[s.car].jp).join('・'));
