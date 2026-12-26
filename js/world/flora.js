// 花と植物（v0.106、yas 2026-12-26「花とか植物も入れるとか？重いかな？」）。季節と場所に合わせて、道ばたの決まった場所に咲く
//   ・場所はコースと季節だけで決まる（毎回同じ場所。リプレイに記録しなくてよい）。見た目だけで、車の動き・タイム・当たりは変えない
//   ・軽くするため：画像・ファイルは無し。近く（FAR）の分だけを1つの形につなぎ、車が 14m 進むごとにだけ組み直す。描く命令は1回（影のある PC は2回）
//   ・咲く季節・標高・場所はおおよそ、量と大きさは Claude が決めた値 [推]。花は走りながら見えるように実物の約1.5〜2倍
import * as THREE from 'three';
import { inWorkSpot } from './roadwork.js';
export const PLANTS = [];
const is = (E, ...L) => L.includes(E.season);
// g 作り方と寸法、q [本数, 道に沿った長さ m, 奥行き m]、w(E) 出やすさ。ほかは zoo.js と同じ
const F = (id, name, r, season, w, at, t, g, q) => PLANTS.push({ id: 'f_' + id, plant: true, name, r, w: (E) => (is(E, ...season) ? +w(E) || 0 : 0), at, t, g, q });
const SP = ['spring'], SU = ['summer'], AU = ['autumn'], WI = ['winter'], gr = 0x4f7a34;
const low = (E) => E.y < 800, tree = (hc, h = 6, o = {}) => ({ k: 'tree', hc, h, ...o }), fl = (h, r, hc, o = {}) => ({ k: 'stem', h, r, hc, ...o }), mat = (h, hc, lc, o = {}) => ({ k: 'mat', h, hc, lc, ...o }), bush = (h, hc, o = {}) => ({ k: 'bush', h, hc, ...o });
// 春
F('sakura', 'ソメイヨシノ', 1, SP, (E) => E.y < 1000 && (E.town ? 8 : E.forest ? 1.2 : 4), '春・標高1000mより下', '春を代表する桜。信州では4月に里から山へ咲き上がる。', tree([0xf4c9d4, 0xf8dbe2, 0xeebccb], 7), [3, 24, 2]);
F('shidare', 'シダレザクラ', 3, SP, (E) => E.y < 1000 && !E.forest && 1.3, '春・標高1000mより下の里', '枝が滝のように垂れる桜。寺や里の一本桜に名木が多い。', tree([0xf0b4c6, 0xf6cdd8], 8, { weep: 1 }), [1, 8, 2]);
F('ume', 'ウメ', 1, SP, (E) => low(E) && !E.forest && 1.6, '早春・標高800mより下の里', '桜より先に、よい香りで春を知らせる。', tree([0xf6ece6, 0xe0627c], 4.2), [2, 14, 2]);
F('anzu', 'アンズ', 2, SP, (E) => low(E) && !E.forest && (E.field ? 2.4 : 0.8), '春・標高800mより下の里', '桜より少し早く咲くうす紅の花。千曲市は「あんずの里」。', tree([0xf6d4d8, 0xf2c0c8], 5), [4, 26, 3]);
F('ringo', 'リンゴの花', 1, SP, (E) => E.y < 900 && E.field && 4, '春・標高900mより下の畑', 'つぼみは紅色、開くと白。秋の実りの始まり。', tree([0xf8f2ee, 0xf4dcdc, 0xf8f2ee], 3.6), [5, 26, 5]);
F('hanamomo', 'ハナモモ', 2, SP, (E) => E.y < 1100 && !E.forest && 1.8, '春・里の道ぞい', '赤・白・桃色の3色。1本に2色が咲くこともある。', tree([0xe0436a, 0xf6eef0, 0xf08aa8], 4.5), [4, 24, 2]);
F('rengyo', 'レンギョウ', 1, SP, (E) => E.y < 1000 && (E.town ? 3 : 1), '春・街や庭先', '葉より先に、枝いっぱいの黄色い花。', bush(1.5, [0xf0cc28], { cover: 1 }), [5, 9, 0.8]);
F('yamabuki', 'ヤマブキ', 1, SP, (E) => E.y < 1100 && !E.town && 2.5, '春・山ぎわ', '「山吹色」の名のもと。沢ぞいにしだれて咲く。', bush(1.3, [0xf0b020], { n: 12 }), [5, 10, 1.2]);
F('yukiyanagi', 'ユキヤナギ', 1, SP, (E) => low(E) && !E.forest && 1.6, '春・街や庭先', '雪をかぶったような、白い小さな花の枝。', bush(1.2, [0xf6f6f2], { cover: 1 }), [5, 9, 0.8]);
F('nanohana', '菜の花', 1, SP, (E) => E.y < 1200 && (E.field ? 6 : E.forest || E.town ? 0 : 1.2), '春・田畑', '一面の黄色いじゅうたん。飯山市の菜の花が有名。', mat(0.9, [0xf0d42a, 0xe6c81e, 0xf4dc3c], 0x7f9a34), [0, 30, 7]);
F('renge', 'レンゲソウ', 2, SP, (E) => E.y < 900 && E.field && 2, '春・田（標高900mより下）', '田植えの前の田を、赤紫にそめる。', mat(0.25, [0xc85a9a, 0xd87ab0], 0x5f8a3c), [0, 26, 7]);
F('shibazakura', 'シバザクラ', 1, SP, (E) => !E.forest && !E.meadow && 1.8, '春・里の土手や庭先', '地面をおおう、桜の形の小さな花。', mat(0.16, [0xe0609a, 0xf0a4c4, 0xf4ecf2], 0xd86aa0), [0, 12, 1.8]);
F('tulip', 'チューリップ', 1, SP, (E) => (E.town ? 2.4 : E.field ? 0.8 : 0), '春・街や庭先', '赤・黄・桃色。日が当たると開き、夜は閉じる。', fl(0.42, 0.075, [0xd8302c, 0xf0c428, 0xe87a9c], { hs: 'cup' }), [44, 7, 0.9]);
F('suisen', 'スイセン', 1, SP, (E) => !E.forest && E.y < 1100 && 1.8, '早春・街や里', '雪どけのころ、まっ先に咲く黄色い花。', fl(0.38, 0.075, [0xf4e24a, 0xf6f2da], { cy: 0xe8982a }), [40, 8, 1]);
F('tanpopo', 'タンポポ', 1, SP, (E) => !E.forest && 3, '春・道ばたや草地', '踏まれても強い、道ばたの花。後で綿毛になる。', fl(0.16, 0.055, [0xf0c81e], { flat: 1 }), [60, 12, 2]);
F('tsukushi', 'つくし', 1, SP, (E) => E.wild && E.y < 1000 && 1.6, '早春・土手', 'スギナの子。春の土手から顔を出す。', { k: 'horsetail', h: 0.24 }, [60, 8, 1.4]);
F('katakuri', 'カタクリ', 2, SP, (E) => E.forest && E.y < 1100 && 2.2, '早春・明るい林', '反り返った赤紫の花。種から咲くまで7年ほどかかる。', fl(0.22, 0.075, [0xb06ac4, 0xc484d0], { hs: 'droop', wide: 1 }), [46, 9, 2]);
F('nirinsou', 'ニリンソウ', 2, SP, (E) => E.forest && E.y > 600 && 2, '春・標高600m以上の林', '1本の茎に2輪ずつ。戸隠の森にも群れて咲く。', fl(0.2, 0.05, [0xf6f6f2], { cy: 0xe0d060, flat: 1, wide: 1 }), [70, 10, 2.4]);
F('mizubasho', 'ミズバショウ', 3, SP, (E) => E.forest && E.y > 900 && 1.8, '春・標高900m以上の湿った林', '白いのは花ではなく葉の変わったもの。戸隠や鬼無里の湿原が名所。', { k: 'skunk', h: 0.42 }, [26, 9, 2.4]);
F('fuji', 'フジ', 2, SP, (E) => E.wild && E.y < 1000 && 1.6, '春・山ぎわ（標高1000mより下）', '木にからんで、うす紫の花の房をたらす。', tree([0x6f9440, 0x5f8638], 6, { drops: 0xa88ad8 }), [2, 14, 2]);
F('rengetsutsuji', 'レンゲツツジ', 2, SP, (E) => E.wild && E.y > 1000 && (E.meadow ? 7 : 1.6), '初夏・標高1000m以上の高原', '高原を朱色にそめるツツジ。毒があるので牛は食べない。', bush(1.2, [0xe8602a, 0xe06a34], { n: 22, r: 0.13 }), [8, 18, 4]);
// 夏
F('ajisai', 'アジサイ', 1, SU, (E) => E.y < 1100 && !E.meadow && (E.town ? 5 : 2.6), '夏・街や里', '土によって色が変わる。雨の似合う花。', bush(1.15, [0x6f8fd8, 0x9a7ad0, 0xd88ab8, 0x8fb0e0], { n: 11, r: 0.2 }), [5, 9, 1]);
F('himawari', 'ヒマワリ', 1, SU, (E) => E.y < 1000 && !E.forest && (E.field ? 3.5 : 1.4), '夏・畑や庭先', '太陽の花。若いうちは太陽を追って向きを変える。', fl(1.7, 0.19, [0xf0b81c], { cy: 0x4a2e1a, face: 1, wide: 1, ln: 5 }), [46, 16, 3]);
F('nikkokisuge', 'ニッコウキスゲ', 2, SU, (E) => E.wild && E.y > 1000 && (E.meadow ? 9 : 1), '夏・標高1000m以上の高原', '霧ヶ峰の夏の主役。1つの花は1日でしぼむ。', fl(0.7, 0.12, [0xf0a01e, 0xf4b430], { hn: 2, ln: 4 }), [90, 20, 5]);
F('yanagiran', 'ヤナギラン', 2, SU, (E) => E.wild && E.y > 1000 && (E.meadow ? 4 : 1), '夏・標高1000m以上の高原', '赤紫の花の塔。下から上へ咲き進む。', fl(1.2, 0.09, [0xd05a9c, 0xc24a90], { hs: 'spike', sl: 0.5, ln: 4 }), [46, 12, 3]);
F('matsumushiso', 'マツムシソウ', 2, SU, (E) => E.wild && E.y > 1000 && (E.meadow ? 4 : 0.8), '夏の終わり・標高1000m以上の高原', '高原に秋を知らせる、うす紫の花。', fl(0.55, 0.075, [0x9a9adc, 0xa8a4e4], { cy: 0xd8d4f0 }), [60, 14, 3]);
F('yamayuri', 'ヤマユリ', 3, SU, (E) => E.wild && E.y < 1000 && !E.field && 1.4, '夏・標高1000mより下の山ぎわ', '日本最大級のユリ。強い香りで、花の重さに茎がたわむ。', fl(1.1, 0.17, [0xf6f2ea], { cy: 0xe0a83c, hn: 2, ln: 5, face: 1 }), [10, 8, 1.6]);
F('hotarubukuro', 'ホタルブクロ', 2, SU, (E) => E.wild && E.y < 1300 && 1.8, '夏・山ぎわの道ばた', '子どもが花にホタルを入れて遊んだ、といわれる。', fl(0.5, 0.07, [0xc890b8, 0xf0e6ea], { hs: 'droop', hn: 3 }), [30, 8, 1.2]);
F('shirotsume', 'シロツメクサ', 1, SU, (E) => !E.forest && 2.4, '夏・草地や土手', 'クローバー。4つ葉は幸運のしるし。', fl(0.17, 0.045, [0xf2f0ea], { hs: 'ball', wide: 1 }), [90, 12, 2.2]);
F('himejoon', 'ヒメジョオン', 1, SU, (E) => !E.pads && 2.4, '夏・道ばた', '白い小さな花。北米から来て、すっかり道ばたの顔に。', fl(0.75, 0.045, [0xf4f2f0], { cy: 0xf0c828, hn: 4 }), [30, 10, 1.6]);
F('tsuyukusa', 'ツユクサ', 1, SU, (E) => E.y < 1000 && 1.4, '夏・道ばた（標高1000mより下）', '朝つゆの中で咲き、昼にはしぼむ青い花。', fl(0.28, 0.05, [0x3a62d0], { cy: 0xf0d040, wide: 1 }), [46, 8, 1.2]);
F('matsuyoi', 'オオマツヨイグサ', 2, SU, (E) => E.wild && 1.8, '夏・道ばたや川原', '夕方に開き、朝にしぼむ。「月見草」とも呼ばれる。', fl(1.0, 0.09, [0xf2e060], { hn: 3, ln: 4 }), [22, 9, 1.4]);
F('ine', '稲（青田）', 1, SU, (E) => E.y < 900 && E.field && 7, '夏・田（標高900mより下）', '風が渡ると、緑の波が立つ。', mat(0.6, [0x7fb03c, 0x6fa236, 0x8aba46], 0x6fa236), [0, 32, 9]);
F('corn', 'トウモロコシ', 1, SU, (E) => E.field && 2.6, '夏・畑', '昼と夜の寒暖の差で甘くなる。もろこし街道でもおなじみ。', { k: 'corn', h: 1.9 }, [60, 18, 5]);
F('sarusuberi', 'サルスベリ', 2, SU, (E) => low(E) && !E.forest && 1.6, '夏・標高800mより下の街や里', '夏から秋まで長く咲く。つるつるの幹が名の由来。', tree([0xe0567c, 0xe87a98, 0x6a8a44], 4.2), [2, 12, 2]);
// 秋
F('cosmos', 'コスモス', 1, AU, (E) => !E.forest && E.y < 1300 && 4.5, '秋・里の道ばた', '「秋桜」。佐久には、道ぞいに続くコスモス街道がある。', fl(0.95, 0.09, [0xe88ab8, 0xf4eef2, 0xc83a7a], { cy: 0xf0c830, hn: 2 }), [80, 18, 2]);
F('higanbana', 'ヒガンバナ', 1, AU, (E) => low(E) && !E.forest && 3, '秋・標高800mより下の田のあぜや土手', '秋の彼岸のころ、葉も無く急に咲く赤い花。', fl(0.5, 0.13, [0xd8281e], { hs: 'spider', ln: 0 }), [46, 12, 1.2]);
F('susuki', 'ススキ', 1, AU, (E) => E.wild && (E.meadow ? 14 : E.forest ? 2.2 : 5), '秋・草原や道ばた', '秋の七草の1つ。夕日を受けて銀色に光る。', { k: 'susuki', h: 1.6 }, [30, 18, 3.4]);
F('soba', 'ソバの花', 2, AU, (E) => E.y > 400 && E.field && 5, '初秋・標高400m以上の畑', '戸隠そばの畑を白くそめる、小さな花。', mat(0.55, [0xf2eee8, 0xe8e6dc, 0xf6f2ee], 0x7a9048), [0, 32, 9]);
F('inaho', '稲穂', 1, AU, (E) => E.y < 900 && E.field && 6, '秋・田（標高900mより下）', '黄金色に実った田。頭を垂れたら刈りごろ。', mat(0.55, [0xd8b04a, 0xcaa03c, 0xe0bc5c], 0xb89a40), [0, 32, 9]);
F('apple', 'リンゴの実', 1, AU, (E) => E.y < 900 && E.field && 4, '秋・標高900mより下の畑', '長野はリンゴの大産地。昼夜の寒暖の差が甘くする。', tree([0x5f8a3a, 0x54803a], 3.4, { fruit: 0xc8241e }), [5, 26, 5]);
F('kaki', '柿の木', 1, AU, (E) => E.y < 900 && !E.forest && 2.4, '秋・標高900mより下の里', '葉が落ちても実が残る。高い所の実は鳥の分。', tree([0xc87a34, 0xb8863a], 5, { fruit: 0xe8761c, thin: 1 }), [2, 14, 2]);
F('hagi', 'ハギ', 1, AU, (E) => E.y < 1200 && !E.meadow && 1.8, '秋・里や山ぎわ', '秋の七草の1つ。しだれる枝に赤紫の小さな花。', bush(1.3, [0xc8569a, 0xd87ab0], { n: 20, r: 0.1 }), [5, 10, 1.2]);
F('kikyo', 'キキョウ', 3, AU, (E) => E.wild && E.y > 500 && !E.forest && 1.2, '夏の終わりから秋・草地', '秋の七草の1つ。つぼみは紙風船のよう。野生のものは減っている。', fl(0.6, 0.1, [0x6a5ac8], { cy: 0xe8e4f4 }), [26, 8, 1.6]);
F('ominaeshi', 'オミナエシ', 2, AU, (E) => E.wild && !E.forest && 1.6, '秋・草地', '秋の七草の1つ。粟つぶのような黄色い花。', fl(0.95, 0.1, [0xe0c028], { hs: 'umbel' }), [30, 9, 1.8]);
F('rindo', 'リンドウ', 2, AU, (E) => E.wild && E.y > 700 && 2, '秋・標高700m以上の草地や林のふち', '長野県の県花。晴れた日だけ青紫の花を開く。', fl(0.4, 0.08, [0x4a4ec4, 0x5a62d4], { hs: 'cup', hn: 2, ln: 4 }), [32, 9, 1.6]);
F('nokongiku', 'ノコンギク', 1, AU, (E) => E.wild && 2.4, '秋・道ばた', 'うす紫の野菊。山道でいちばんよく見る秋の花。', fl(0.6, 0.055, [0xc4bce8, 0xe4e0f4], { cy: 0xe8c838, hn: 4 }), [40, 12, 1.6]);
F('awadachi', 'セイタカアワダチソウ', 1, AU, (E) => low(E) && !E.town && !E.forest && 2, '秋・標高800mより下の空き地', '背の高い黄色い花の穂。北米から来て広がった。', fl(1.6, 0.14, [0xe0b820], { hs: 'spike', sl: 0.45, ln: 5 }), [40, 12, 2.4]);
F('benitengu', 'ベニテングタケ', 3, AU, (E) => E.forest && E.y > 900 && 1.8, '秋・標高900m以上の林', '絵本に出てくる赤いきのこ。毒なので、見るだけに。', { k: 'shroom', h: 0.3 }, [12, 8, 2]);
F('nanakamado', 'ナナカマド', 2, AU, (E) => E.wild && E.y > 1000 && 2, '秋・標高1000m以上', '山でいちばん赤くなる木。赤い実は冬まで残る。', tree([0xd83a22, 0xc82e1e, 0xe0562a], 5, { fruit: 0xe02818 }), [3, 18, 2.5]);
// 冬
F('robai', 'ロウバイ', 2, WI, (E) => E.y < 900 && !E.forest && 2, '冬・標高900mより下の里', 'ろう細工のような黄色い花。雪の中でもよく香る。', tree([0xecd24a, 0xe4c43c], 3, { thin: 1 }), [2, 10, 1.6]);
F('tsubaki', 'ヤブツバキ', 1, WI, (E) => low(E) && !E.field && 1.6, '冬から早春・標高800mより下', '花びらごと、ぽとりと落ちる赤い花。', bush(2.0, [0xc8202c], { n: 14, r: 0.13, lc: 0x2f5a34 }), [2, 7, 1]);
F('nanten', 'ナンテン', 1, WI, (E) => E.y < 900 && (E.town ? 3 : 1), '冬・街や庭先', '「難を転ずる」縁起物。赤い実がヒヨドリの好物。', bush(1.4, [0xd0201c], { n: 10, r: 0.17, lc: 0x4a5a34 }), [3, 7, 0.8]);
F('fukujuso', 'フクジュソウ', 2, WI, (E) => E.wild && E.y < 1000 && 2.4, '冬の終わり・里や林のふち', '雪を割って咲く黄色い花。新年を祝う花とされる。', fl(0.17, 0.08, [0xf2cc20], { flat: 1, cy: 0xe0a81c }), [34, 8, 1.4]);
F('nekoyanagi', 'ネコヤナギ', 2, WI, (E) => E.wild && E.y < 1100 && 1.8, '冬の終わり・川や沢の近く', '銀色の毛の花穂が、猫のしっぽのよう。', { k: 'willow', h: 1.8 }, [4, 9, 1.4]);
F('mayumi', 'マユミの実', 2, WI, (E) => E.wild && E.y > 600 && E.y < 1500 && 1.4, '冬・標高600〜1500mの山ぎわ', '葉が落ちた枝に、桃色の実が残る。昔は弓の材料だった。', tree([0xe07a92, 0xd8627e], 3.6, { thin: 1 }), [2, 12, 2]);
F('tsuruume', 'ツルウメモドキ', 2, WI, (E) => E.wild && E.y < 1500 && 1.4, '冬・山ぎわ（標高1500mより下）', '黄色い皮がはじけて、だいだい色の実がのぞく。リースの材料。', bush(1.5, [0xe87a24, 0xe0a030], { n: 18, r: 0.17, lc: 0x7a6248 }), [3, 9, 1.4]);
F('kumazasa', 'クマザサ', 1, WI, (E) => E.wild && E.y > 700 && 3, '冬・標高700m以上の林や草地', '冬になると葉のふちが白くかれて、歌舞伎の隈取りのように見える。', { k: 'sasa', h: 0.75 }, [34, 14, 3]);

// ---- v0.107 で足した分（yas「もっと増やせる？」）----
// 春
F('oinunofuguri', 'オオイヌノフグリ', 1, SP, (E) => !E.forest && !E.meadow && 2, '早春・道ばたや畑のへり', '星をまいたような、小さな青い花。春いちばんの道ばたの花。', fl(0.13, 0.04, [0x5a86e0, 0x7aa0ea], { cy: 0xf0f0f4, flat: 1, wide: 1 }), [70, 9, 1.6]);
F('hotokenoza', 'ホトケノザ', 1, SP, (E) => low(E) && !E.forest && 1.6, '早春・標高800mより下の道ばた', '仏様の台座のような葉の上に、赤紫の花が立つ。', fl(0.24, 0.045, [0xc44a94], { hs: 'spike', sl: 0.1 }), [60, 9, 1.6]);
F('nazuna', 'ナズナ', 1, SP, (E) => !E.forest && E.y < 1100 && 1.6, '春・道ばたや畑', '「ぺんぺん草」。春の七草の1つ。', fl(0.38, 0.06, [0xf4f4ee], { hs: 'umbel', ln: 2 }), [46, 9, 1.6]);
F('harujion', 'ハルジオン', 1, SP, (E) => !E.forest && 1.6, '春・道ばた', 'うす桃色の花。つぼみがうなだれるのが見分け方。', fl(0.62, 0.055, [0xf0ccda, 0xf4e6ec], { cy: 0xf0c828, hn: 3 }), [30, 10, 1.6]);
F('sumire', 'スミレ', 1, SP, (E) => E.wild && 2, '春・道ばたや林のふち', '小さくても濃い紫。種はアリが運ぶ。', fl(0.16, 0.05, [0x6a3ab0, 0x7a4cc0], { cy: 0xf0eef4 }), [50, 8, 1.2]);
F('shaga', 'シャガ', 2, SP, (E) => E.forest && E.y < 900 && 2, '春・標高900mより下の林', '日かげに群れて咲く、アヤメの仲間。', fl(0.5, 0.085, [0xe4e2f4], { cy: 0xe8a03a, hn: 2 }), [46, 10, 2]);
F('muscari', 'ムスカリ', 1, SP, (E) => E.town && 1.8, '春・街や庭先', '青いぶどうの房のような花。', fl(0.22, 0.05, [0x3a48b4], { hs: 'spike', sl: 0.12 }), [60, 7, 0.8]);
F('hakumokuren', 'ハクモクレン', 1, SP, (E) => low(E) && !E.forest && 1.2, '早春・標高800mより下の街や里', '葉より先に、大きな白い花を上向きに開く。', tree([0xf6f2e6], 5.5, { drops: 0xfaf6ea, thin: 1 }), [2, 12, 2]);
F('kobushi', 'コブシ', 2, SP, (E) => E.wild && E.y > 500 && 1.8, '早春・標高500m以上の山', '山に白く咲くと、田仕事を始める合図とされた。', tree([0xf4f4ee], 7, { thin: 1 }), [2, 14, 2.5]);
F('yamazakura', 'ヤマザクラ', 1, SP, (E) => E.wild && 1.8, '春・里や山', '花と赤い若葉が、いっしょに開く桜。', tree([0xf4d8dc, 0xf0ccd2, 0xf4d8dc, 0xc08a6a], 7), [2, 14, 2.5]);
F('yaezakura', 'ヤエザクラ', 2, SP, (E) => E.y < 1000 && !E.forest && 1.2, '春・標高1000mより下の街や里', '花びらが何重にもなる桜。ソメイヨシノの後に咲く。', tree([0xe88aac, 0xf0a4bf], 5.5), [3, 20, 2]);
F('hanamizuki', 'ハナミズキ', 1, SP, (E) => low(E) && E.town && 2, '春・街路樹', '街路樹でおなじみ。日本の桜のお返しに米国から来た。', tree([0xf4eef0, 0xe88aa8], 4.6), [3, 24, 1.8]);
F('tsutsuji', 'ツツジ', 1, SP, (E) => E.town && 3, '春・街の植えこみ', '道ばたの植えこみを、一面の花にそめる。', bush(0.9, [0xe0388a, 0xf4f0f4], { n: 26, r: 0.11 }), [8, 12, 0.8]);
F('mitsuba', 'ミツバツツジ', 2, SP, (E) => E.forest && E.y < 1200 && 2, '春・標高1200mより下の林', '葉より先に、紫がかった桃色の花が林を明るくする。', bush(1.8, [0xc85ac0, 0xd87ace], { cover: 1 }), [3, 10, 2]);
F('boke', 'ボケ', 1, SP, (E) => low(E) && !E.forest && 1, '早春・街や里', '枝にじかに咲く、朱色の花。', bush(1.1, [0xe0482e], { n: 20, r: 0.1, lc: 0x6a6040 }), [3, 7, 0.8]);
F('shakunage', 'シャクナゲ', 3, SP, (E) => E.forest && E.y > 900 && 1.4, '春から初夏・標高900m以上の林', '「花木の女王」。深い山に、大きな花の玉をつける。', bush(1.7, [0xe89ab8, 0xf0bccd], { n: 12, r: 0.2, lc: 0x2f5a34 }), [3, 9, 1.8]);
F('zumi', 'ズミ（コナシ）', 2, SP, (E) => E.wild && E.y > 1000 && (E.meadow ? 3 : 1.4), '初夏・標高1000m以上の高原', 'つぼみは紅、開くと白。上高地の「小梨平」の名のもと。', tree([0xf6f0ee, 0xf6f0ee, 0xeeb8c4], 4), [3, 18, 3]);
F('sanshuyu', 'サンシュユ', 2, SP, (E) => low(E) && !E.forest && 1, '早春・標高800mより下の里', '「春黄金花」。葉の前に、木全体が黄色くけむる。', tree([0xecc832], 4, { thin: 1 }), [2, 10, 2]);
F('ryukinka', 'リュウキンカ', 3, SP, (E) => E.forest && E.y > 900 && 1.4, '春・標高900m以上の湿った林', 'ミズバショウのそばで光る、金色の花。', fl(0.32, 0.065, [0xf0c41c], { hn: 2, wide: 1 }), [46, 9, 2.2]);
F('shojobakama', 'ショウジョウバカマ', 2, SP, (E) => E.forest && E.y > 500 && 1.4, '早春・標高500m以上の林', '雪どけの斜面に、桃色の花のかたまりを立てる。', fl(0.28, 0.06, [0xd874ac], { hs: 'ball', wide: 1 }), [34, 8, 1.6]);
F('ikariso', 'イカリソウ', 2, SP, (E) => E.forest && E.y < 1100 && 1.2, '春・標高1100mより下の林', '船のいかりの形の、赤紫の花。', fl(0.33, 0.055, [0xb860a8, 0xe8d8e8], { hs: 'droop', hn: 2 }), [34, 8, 1.6]);
// 夏
F('nemunoki', 'ネムノキ', 2, SU, (E) => low(E) && 1.4, '夏・標高800mより下', '夕方に開く、桃色のはけのような花。葉は夜に閉じて眠る。', tree([0x6a9a48, 0xe89ab4], 6), [2, 14, 2.5]);
F('tachiaoi', 'タチアオイ', 1, SU, (E) => E.y < 1000 && !E.forest && 2, '夏・街や里の道ばた', '下から咲き上がり、先まで咲くと梅雨が明けるといわれる。', fl(1.8, 0.13, [0xd83a6a, 0xf0d0dc, 0x9a2a4a], { hn: 6, ln: 5, face: 1 }), [18, 9, 1]);
F('kugaiso', 'クガイソウ', 2, SU, (E) => E.wild && E.y > 1000 && (E.meadow ? 2.6 : 1), '夏・標高1000m以上の高原', '葉が何段も輪になり、先に青紫の長い穂をつける。', fl(1.0, 0.05, [0x7a6ac8], { hs: 'spike', sl: 0.4, ln: 5 }), [36, 11, 2.4]);
F('shimotsukeso', 'シモツケソウ', 2, SU, (E) => E.wild && E.y > 900 && (E.meadow ? 3 : 0.9), '夏・標高900m以上の草原', '霧ヶ峰や美ヶ原を桃色にそめる、綿菓子のような花。', fl(0.75, 0.12, [0xd8588c, 0xe07aa4], { hs: 'umbel' }), [40, 12, 2.6]);
F('fuuro', 'ハクサンフウロ', 2, SU, (E) => E.wild && E.y > 1000 && (E.meadow ? 3 : 0.9), '夏・標高1000m以上の草原', 'すじの入った、うす紅色の5枚の花びら。', fl(0.42, 0.075, [0xd87ab4, 0xe49ac6], { cy: 0xf4e4f0, hn: 2 }), [46, 11, 2.2]);
F('noazami', 'ノアザミ', 1, SU, (E) => E.wild && !E.forest && 2, '夏・草地や道ばた', 'とげのある葉と、赤紫の丸い花。', fl(0.8, 0.07, [0xb83a9a], { hs: 'ball', hn: 2, ln: 5 }), [24, 10, 1.8]);
F('utsubogusa', 'ウツボグサ', 1, SU, (E) => E.wild && !E.forest && 1.6, '夏・草地や道ばた', '矢を入れる「うつぼ」に似た、紫の花穂。', fl(0.27, 0.05, [0x6a4ab8], { hs: 'spike', sl: 0.14 }), [46, 9, 1.4]);
F('koniyuri', 'コオニユリ', 2, SU, (E) => E.wild && !E.forest && E.y > 500 && 1.8, '夏・標高500m以上の草地', 'だいだい色の花びらがそり返る、草原のユリ。', fl(1.0, 0.11, [0xe8702a], { hs: 'droop', hn: 3, ln: 5 }), [18, 9, 1.8]);
F('noriutsugi', 'ノリウツギ', 2, SU, (E) => E.wild && E.y > 700 && 2, '夏・標高700m以上の山ぎわ', '白い三角の花の房。昔は木の皮から紙すきの糊をとった。', bush(2.0, [0xf4f0e2], { n: 14, r: 0.19 }), [3, 11, 1.8]);
F('yamaboushi', 'ヤマボウシ', 2, SU, (E) => E.wild && E.y > 500 && 1.8, '初夏・標高500m以上の林', '白い花を上向きに並べる木。頭巾をかぶった法師に見立てた名。', tree([0xf4f4ea, 0x6a9a48], 5.5), [2, 12, 2.4]);
F('okatoranoo', 'オカトラノオ', 2, SU, (E) => E.wild && !E.field && E.y < 1400 && 1.6, '夏・日当たりのよい山ぎわ', '白い花の穂が、虎のしっぽのようにたれる。', fl(0.75, 0.045, [0xf4f2ec], { hs: 'spike', sl: 0.24, ln: 5 }), [34, 10, 1.6]);
F('yotsuba', 'ヨツバヒヨドリ', 2, SU, (E) => E.wild && E.y > 900 && 2, '夏・標高900m以上の草地', '旅をするチョウ、アサギマダラが集まる花。', fl(0.95, 0.11, [0xe0b4c8, 0xeed4de], { hs: 'umbel', ln: 5 }), [30, 11, 2]);
F('dokudami', 'ドクダミ', 1, SU, (E) => E.y < 1000 && !E.meadow && 1.8, '夏・日かげの道ばた', '白い4枚は葉の変わったもの。お茶や薬に使われる。', fl(0.3, 0.05, [0xf4f4ec], { cy: 0xe0cc4a, flat: 1, wide: 1 }), [60, 8, 1.4]);
F('lavender', 'ラベンダー', 2, SU, (E) => (E.town ? 1.4 : E.field ? 1.6 : 0), '夏・庭や花畑', '紫の香りの畑。池田町など信州にも名所がある。', fl(0.55, 0.035, [0x7a5ac0, 0x8a6ccc], { hs: 'spike', sl: 0.16, ln: 5, lc: 0x7a9070 }), [90, 12, 1.8]);
F('salvia', 'サルビア', 1, SU, (E) => E.town && 2.4, '夏・街の花だん', '花だんの赤といえばこの花。', fl(0.42, 0.045, [0xd8201c], { hs: 'spike', sl: 0.18 }), [70, 9, 0.9]);
F('lettuce', 'レタス畑', 1, SU, (E) => E.y > 700 && E.field && 5, '夏・標高700m以上の畑', '高原の涼しさで育つ。長野は夏のレタスの一大産地。', mat(0.3, [0x9acb4a, 0x8abc40, 0xaad85a], 0x6a5a40), [0, 30, 8]);
F('giboushi', 'ギボウシ', 1, SU, (E) => !E.field && 1.4, '夏・庭や山の草地', '大きな葉と、うす紫のうつむく花。若葉は山菜の「うるい」。', fl(0.75, 0.055, [0xb8a4dc], { hs: 'droop', hn: 4, wide: 1 }), [26, 9, 1.4]);
F('nadeshiko', 'カワラナデシコ', 2, SU, (E) => E.wild && !E.forest && 1.6, '夏・日当たりのよい草地', '秋の七草の1つ。花びらの先が細かく裂ける。', fl(0.55, 0.07, [0xe88ac0], { hn: 2 }), [34, 10, 1.8]);
// 秋
F('karamatsu', 'カラマツの黄葉', 1, AU, (E) => E.wild && E.y > 700 && 3.4, '秋・標高700m以上', '信州の秋の色。針のような葉が、金色の雨になって散る。', tree([0xe0a42a, 0xd0922a, 0xe8b43c], 12, { cone: 1 }), [3, 22, 2.5]);
F('momiji', 'イロハモミジ', 1, AU, (E) => E.y < 1200 && 2.6, '秋・標高1200mより下', '紅葉の代表。寺や川ぞいをまっ赤にそめる。', tree([0xd02a1c, 0xe0482a, 0xc2221c], 5.5), [3, 20, 2.5]);
F('icho', 'イチョウ', 1, AU, (E) => E.town && 3, '秋・街や寺', '黄金色の扇の葉。落ちたギンナンは、においも強い。', tree([0xf0c42a, 0xe8b820], 8), [3, 26, 2]);
F('kuri', 'クリの木', 1, AU, (E) => E.y < 1000 && !E.town && 2, '秋・標高1000mより下の里', '小布施の栗は江戸時代から有名。落ちたイガに注意。', tree([0x8a8a3a, 0x9a8a34], 5, { fruit: 0x9ab04a }), [3, 18, 3]);
F('waremoko', 'ワレモコウ', 2, AU, (E) => E.wild && !E.forest && 2, '秋・草地や高原', '暗い赤色の、小さな丸い花穂。月見のかざりにも使う。', fl(0.95, 0.04, [0x7a1f2a], { hs: 'ball', hn: 5 }), [26, 10, 2]);
F('tsurigane', 'ツリガネニンジン', 2, AU, (E) => E.wild && !E.forest && 1.8, '秋・草地や高原', '釣り鐘の形の、うす紫の花が輪に並ぶ。', fl(0.75, 0.045, [0x9a94dc], { hs: 'droop', hn: 5 }), [28, 10, 1.8]);
F('torikabuto', 'ヤマトリカブト', 3, AU, (E) => E.wild && E.y > 700 && 1.6, '秋・標高700m以上の林のふち', '舞の冠に似た青紫の花。全体に強い毒がある。', fl(0.9, 0.07, [0x4a3ab0], { hs: 'cup', hn: 4, ln: 5 }), [22, 9, 1.8]);
F('tsurifune', 'ツリフネソウ', 2, AU, (E) => E.wild && !E.meadow && 1.6, '秋・沢や水路の近く', '花が細い糸で、舟のようにつり下がる。', fl(0.6, 0.06, [0xc84a94], { hs: 'cup', hn: 3, ln: 5 }), [34, 9, 1.6]);
F('akinokirin', 'アキノキリンソウ', 1, AU, (E) => E.wild && E.y > 600 && 2, '秋・標高600m以上の山', '山道のわきに立つ、黄色い花の穂。', fl(0.6, 0.05, [0xe8bc20], { hs: 'spike', sl: 0.22 }), [34, 10, 1.6]);
F('kiku', 'キク', 1, AU, (E) => !E.wild && !E.pads && 3, '秋・街や庭先', '黄・白・えんじ。信州では食用の菊も育てる。', fl(0.6, 0.085, [0xf0c42a, 0xf4f0ea, 0xa82a44], { hs: 'ball', hn: 3 }), [30, 8, 0.9]);
F('keito', 'ケイトウ', 1, AU, (E) => E.town && 1.8, '秋・街の花だん', 'ニワトリのとさかのような、燃える色の花。', fl(0.45, 0.07, [0xd8202c, 0xf0a020], { hs: 'spike', sl: 0.18 }), [44, 8, 0.9]);
F('enokoro', 'エノコログサ', 1, AU, (E) => E.y < 1200 && !E.forest && 2.4, '秋・道ばたや空き地', '「ねこじゃらし」。アワの先祖にあたる草。', fl(0.55, 0.03, [0xb8b45a], { hs: 'spike', sl: 0.14 }), [60, 11, 1.8]);
F('yamabokuchi', 'オヤマボクチ', 3, AU, (E) => E.wild && E.y > 700 && 1.4, '秋・標高700m以上の草地', 'アザミに似た黒紫の花。葉の繊維は、そばのつなぎに使われる。', fl(1.0, 0.1, [0x4a2440], { hs: 'ball', wide: 1, ln: 5 }), [14, 9, 1.8]);
F('jikobou', 'ハナイグチ（じこぼう）', 2, AU, (E) => E.wild && E.y > 700 && 1.6, '秋・標高700m以上のカラマツ林', '信州で「じこぼう」と呼ぶ、人気のきのこ。', { k: 'shroom', h: 0.22, cap: 0xc87a2a, dot: 0xd88a3a }, [16, 8, 2]);
F('nozawana', '野沢菜畑', 1, AU, (E) => E.field && 3.4, '秋・畑', '霜にあたると甘くなる。冬の漬物は信州の味。', mat(0.55, [0x3f8a3a, 0x4a9a40, 0x357a34], 0x6a5a40), [0, 26, 7]);
// 冬
F('fukinoto', 'フキノトウ', 1, WI, (E) => E.wild && 2.4, '冬の終わり・土手や雪のきわ', '雪の下から顔を出す春の知らせ。天ぷらやふきみそに。', fl(0.2, 0.09, [0xb4cc5a], { hs: 'ball', wide: 1 }), [22, 8, 1.4]);
F('sazanka', 'サザンカ', 1, WI, (E) => low(E) && !E.forest && 2, '冬・街や里の生け垣', '寒さの中で咲き、花びらが1枚ずつ散る。', bush(1.7, [0xe0507e, 0xf4e0e8], { n: 18, r: 0.12, lc: 0x2f5a34 }), [4, 9, 0.8]);
F('pansy', 'パンジー', 1, WI, (E) => E.town && 2, '冬から春・街の花だん', '寒さに強く、雪の下でも生きのびる花。', fl(0.16, 0.055, [0x6a3ab8, 0xf0c828, 0xf0eef4], { cy: 0x2a1a2c }), [60, 8, 0.8]);
F('habotan', 'ハボタン', 1, WI, (E) => E.town && 2, '冬・街の花だん', 'キャベツの仲間。葉の色を楽しむ、正月のかざり。', fl(0.2, 0.11, [0xc85a9a, 0xf0e8e4], { hs: 'umbel', wide: 1 }), [26, 8, 0.8]);
F('yadorigi', 'ヤドリギ', 3, WI, (E) => E.wild && E.y > 500 && 1.4, '冬・標高500m以上の落葉樹', '葉の落ちた木に、緑の玉がうかぶ。鳥が種を運ぶ。', tree([0x6a8a44], 7, { thin: 1, balls: 1 }), [1, 8, 2.4]);
F('gamazumi', 'ガマズミの実', 2, WI, (E) => E.wild && E.y < 1400 && 1.4, '冬・山ぎわ（標高1400mより下）', '赤い実は、霜にあたるほど甘くなる。', bush(1.6, [0xc81f1c], { n: 14, r: 0.16, lc: 0x7a5a48 }), [3, 9, 1.4]);
F('karasuuri', 'カラスウリの実', 2, WI, (E) => E.wild && E.y < 900 && 1.6, '冬・標高900mより下の林のふち', '枯れたつるに下がる、朱色の実。', bush(1.4, [0xe85a1c], { n: 9, r: 0.17, lc: 0x8a7654 }), [2, 7, 1.2]);
F('mansaku', 'マンサク', 2, WI, (E) => E.wild && 1.6, '冬の終わり・山', '「まず咲く」が名の由来とも。ちぢれた黄色い花。', tree([0xe0b82a], 3.6, { thin: 1 }), [2, 10, 1.8]);
F('soyogo', 'ソヨゴ', 1, WI, (E) => E.y < 1200 && !E.field && 1.4, '冬・標高1200mより下の林や庭', '冬も緑の葉が、風にそよぐ。赤い実がつく。', tree([0x3f6a34, 0x4a763c], 4.4, { fruit: 0xd0241c }), [2, 12, 2]);
F('noibara', 'ノイバラの実', 1, WI, (E) => E.wild && !E.forest && 1.6, '冬・川原や道ばた', 'バラの原種の1つ。冬の枝に、つやのある赤い実を残す。', bush(1.2, [0xc42a20], { n: 20, r: 0.055, lc: 0x7a6650 }), [3, 9, 1.2]);

// ---- 形 ----
const C = new THREE.Color(), rng = (s) => () => { s = (s + 0x6D2B79F5) | 0; let t = Math.imul(s ^ s >>> 15, 1 | s); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
class Pen {
  constructor(R) { this.R = R; this.p = []; this.c = []; this.o = [0, 0, 0]; }
  tri(a, b, c, hex, k = 1) { C.setHex(hex); const o = this.o, v = k * (0.92 + this.R() * 0.16); for (const q of [a, b, c]) { this.p.push(o[0] + q[0], o[1] + q[1], o[2] + q[2]); this.c.push(C.r * v, C.g * v, C.b * v); } }
  // 八面体（中心・横と縦の半径）
  octa([x, y, z], r, h, hex) { const T = [x, y + h, z], B = [x, y - h, z], S = [[x + r, y, z], [x, y, z + r], [x - r, y, z], [x, y, z - r]]; for (let i = 0; i < 4; i++) { this.tri(T, S[(i + 1) % 4], S[i], hex); this.tri(B, S[i], S[(i + 1) % 4], hex, 0.8); } }
  // でこぼこの丸い冠：上下の点と、2段の輪
  blob([x, y, z], r, h, hex, n = 6, dome = false) { const j = () => 0.85 + this.R() * 0.3, ring = (yy, k, a0) => Array.from({ length: n }, (_, i) => { const a = (i + a0) / n * 6.283, q = r * k * j(); return [x + Math.cos(a) * q, y + yy * h * j(), z + Math.sin(a) * q]; }), A = dome ? ring(0.55, 0.68, 0) : ring(0.38, 0.86, 0), B = dome ? ring(-0.3, 1, 0.5) : ring(-0.42, 0.92, 0.5), T = [x, y + h, z], D = [x, y - h * 0.85, z], H = () => (Array.isArray(hex) ? hex[Math.floor(this.R() * hex.length)] : hex); for (let i = 0; i < n; i++) { const m = (i + 1) % n; this.tri(T, A[m], A[i], H()); this.tri(A[i], A[m], B[i], H(), 0.94); this.tri(A[m], B[m], B[i], H(), 0.88); this.tri(D, B[i], B[m], H(), 0.72); } }
  tube(a, b, ra, rb, hex) { for (let i = 0; i < 3; i++) { const u = i / 3 * 6.283, v = (i + 1) / 3 * 6.283, P = (q, r, w) => [q[0] + Math.cos(w) * r, q[1], q[2] + Math.sin(w) * r]; this.tri(P(a, ra, u), P(b, rb, v), P(a, ra, v), hex); this.tri(P(a, ra, u), P(b, rb, u), P(b, rb, v), hex); } }
  // 花びら5枚。向き = 横の角 a と、上への傾き e
  disc([x, y, z], r, a, e, hex, cy) { const f = [Math.cos(a) * Math.cos(e), Math.sin(e), Math.sin(a) * Math.cos(e)], s = [-Math.sin(a), 0, Math.cos(a)], u = [-Math.cos(a) * Math.sin(e), Math.cos(e), -Math.sin(a) * Math.sin(e)], P = (w, k, d) => [0, 1, 2].map((i) => [x, y, z][i] + (s[i] * Math.cos(w) + u[i] * Math.sin(w)) * k + f[i] * d); for (let i = 0; i < 5; i++) { const w = i / 5 * 6.283; this.tri([x, y, z], P(w, r, r * 0.15), P(w + 1.0, r, r * 0.15), hex); } if (cy !== undefined) { const k = r * 0.42; this.tri(P(0, k, r * 0.12), P(2.09, k, r * 0.12), P(4.19, k, r * 0.12), cy); this.tri(P(1.05, k, r * 0.11), P(3.14, k, r * 0.11), P(5.24, k, r * 0.11), cy); } }
}
const pick = (R, L) => L[Math.floor(R() * L.length)];
const MAKE = {
  stem(n, g) {
    const { R } = n, low = g.h < 0.35, big = g.flat ? 1.35 : low ? 1.75 : g.h < 1 ? 1.3 : 1.1, h = g.h * (low ? 1.35 : 1) * (0.8 + R() * 0.35), a0 = R() * 6.283, lean = 0.08 * h, tx = Math.cos(a0) * lean, tz = Math.sin(a0) * lean, lc = g.lc ?? gr, sw = Math.max(0.006, h * 0.012), w = g.wide ? 0.32 : 0.14, col = pick(R, g.hc);
    n.tri([-sw, 0, 0], [sw, 0, 0], [tx, h, tz], lc, 0.9); n.tri([0, 0, -sw], [0, 0, sw], [tx, h, tz], lc, 0.8);
    for (let i = 0; i < (low ? 2 : g.ln ?? 3); i++) { const a = a0 + i * 2.3, L = (g.lh ?? Math.min(0.42, 0.14 + h * 0.35)) * (0.7 + R() * 0.5), y0 = (g.ln ?? 3) > 3 ? h * 0.7 * i / g.ln : 0, d = [Math.cos(a), Math.sin(a)], s = L * w; n.tri([tx * y0 / h, y0, tz * y0 / h], [d[0] * L * 0.55 - d[1] * s, y0 + L * 0.45, d[1] * L * 0.55 + d[0] * s], [d[0] * L, y0 + L * 0.38, d[1] * L], lc); n.tri([tx * y0 / h, y0, tz * y0 / h], [d[0] * L, y0 + L * 0.38, d[1] * L], [d[0] * L * 0.55 + d[1] * s, y0 + L * 0.45, d[1] * L * 0.55 - d[0] * s], lc, 0.88); }
    const heads = g.hn || 1; for (let i = 0; i < heads; i++) {
      const a = a0 + i * 2.4 + R(), k = heads > 1 ? 0.07 + h * 0.10 : 0, q = [tx + Math.cos(a) * k, h - (i ? R() * h * 0.18 : 0), tz + Math.sin(a) * k], r = g.r * big * (0.85 + R() * 0.3); if (k) n.tri([tx, h * 0.72, tz], [tx + sw, h * 0.72, tz], q, lc);
      const hs = g.hs || 'disc';
      if (hs === 'disc') n.disc(q, r, a, g.flat ? 0.95 : g.face ? 0.25 : 0.55 + R() * 0.5, col, g.cy);
      else if (hs === 'ball') n.octa(q, r, r, col); else if (hs === 'cup') n.octa([q[0], q[1] + r * 0.6, q[2]], r * 0.75, r * 1.15, col);
      else if (hs === 'spike') n.octa([q[0], q[1] - (g.sl || 0.3) * 0.3, q[2]], r, (g.sl || 0.3) * (0.8 + R() * 0.3), col);
      else if (hs === 'droop') { for (let j = 0; j < 4; j++) { const b = j / 4 * 6.283; n.tri(q, [q[0] + Math.cos(b) * r, q[1] - r * 0.9, q[2] + Math.sin(b) * r], [q[0] + Math.cos(b + 1.3) * r, q[1] - r * 0.9, q[2] + Math.sin(b + 1.3) * r], col); } }
      else if (hs === 'spider') { for (let j = 0; j < 7; j++) { const b = j / 7 * 6.283; n.tri(q, [q[0] + Math.cos(b) * r, q[1] + r * 0.5, q[2] + Math.sin(b) * r], [q[0] + Math.cos(b + 0.5) * r * 0.6, q[1] - r * 0.1, q[2] + Math.sin(b + 0.5) * r * 0.6], col); } }
      else if (hs === 'umbel') for (let j = 0; j < 5; j++) { const b = j * 2.4, k2 = r * (0.4 + j * 0.22); n.octa([q[0] + Math.cos(b) * k2, q[1] + r * 0.2 - j * 0.01, q[2] + Math.sin(b) * k2], r * 0.42, r * 0.2, col); }
    }
  },
  bush(n, g) {
    const { R } = n, h = g.h * (0.85 + R() * 0.3), r = h * 0.62, lc = g.lc ?? 0x4a7434, col = pick(R, g.hc);
    n.blob([0, h * 0.52, 0], r, h * 0.52, g.cover ? [...g.hc, ...g.hc, lc] : lc, 7, true);
    if (g.cover) { for (let i = 0; i < 7; i++) { const a = i / 7 * 6.283 + R(), q = [Math.cos(a) * r * 0.6, h * 0.8, Math.sin(a) * r * 0.6]; n.tri(q, [Math.cos(a - 0.12) * r * 1.45, h * (0.75 + R() * 0.4), Math.sin(a - 0.12) * r * 1.45], [Math.cos(a + 0.12) * r * 1.4, h * 0.6, Math.sin(a + 0.12) * r * 1.4], col); } return; }
    const N = n.lite ? Math.ceil(g.n * 0.7) : g.n; for (let i = 0; i < N; i++) { const e = 0.05 + R() * 1.25, a = i * 2.4 + R(), rr = (g.r || 0.12) * (0.8 + R() * 0.4), q = [Math.cos(a) * Math.cos(e) * r * 1.0, h * 0.52 + Math.sin(e) * h * 0.53, Math.sin(a) * Math.cos(e) * r * 1.0]; if (rr > 0.15) n.octa(q, rr, rr * 0.75, pick(R, g.hc)); else n.disc(q, rr, a, e, pick(R, g.hc)); }
  },
  tree(n, g) {
    const { R } = n, h = g.h * (0.85 + R() * 0.3), t = h * 0.035, two = g.hc.length === 3 && g.hc[1] !== g.hc[0], col = two && !g.fruit ? [pick(R, g.hc), pick(R, g.hc)] : g.hc, tc = 0x4a3a2e, k = g.thin ? 0.55 : 1;
    if (g.cone) { n.tube([0, 0, 0], [0, h * 0.8, 0], t, t * 0.3, tc); for (let i = 0; i < 4; i++) { const y = h * (0.22 + i * 0.19), q = h * (0.2 - i * 0.04), T = [0, y + h * 0.27, 0], a0 = R() * 6; for (let j = 0; j < 7; j++) { const P = (m) => [Math.cos(a0 + m / 7 * 6.283) * q, y, Math.sin(a0 + m / 7 * 6.283) * q]; n.tri(T, P(j + 1), P(j), pick(R, g.hc)); n.tri([0, y + h * 0.03, 0], P(j), P(j + 1), pick(R, g.hc), 0.7); } } return; }
    n.tube([0, 0, 0], [0, h * 0.42, 0], t, t * 0.7, tc);
    const B = g.thin ? 7 : 5, P = []; for (let i = 0; i < B; i++) { const a = i * 2.4 + R() * 0.6, d = i ? h * (0.20 + R() * 0.08) : 0, y = h * (i ? 0.52 + R() * 0.2 : 0.78); P.push([Math.cos(a) * d, y, Math.sin(a) * d]); n.tube([0, h * 0.38, 0], P[i], t * 0.55, t * 0.2, tc); if (g.balls && i % 2) { n.tube(P[i], [P[i][0] * 1.5, P[i][1] + h * 0.12, P[i][2] * 1.5], t * 0.2, t * 0.05, tc); continue; } n.blob(P[i], h * (g.balls ? 0.12 : 0.2) * k * (0.9 + R() * 0.25), h * 0.15 * k * (0.9 + R() * 0.25), col, 6); }
    if (g.weep) for (let i = 0; i < 22; i++) { const a = i * 2.4, d = h * (0.22 + R() * 0.2), y = h * (0.58 + R() * 0.2), L = h * (0.28 + R() * 0.24), s = 0.16; n.tri([Math.cos(a) * d * 0.8, y, Math.sin(a) * d * 0.8], [Math.cos(a - s) * d * 1.1, y - L * 0.4, Math.sin(a - s) * d * 1.1], [Math.cos(a) * d * 1.2, y - L, Math.sin(a) * d * 1.2], pick(R, g.hc)); n.tri([Math.cos(a) * d * 0.8, y, Math.sin(a) * d * 0.8], [Math.cos(a) * d * 1.2, y - L, Math.sin(a) * d * 1.2], [Math.cos(a + s) * d * 1.1, y - L * 0.4, Math.sin(a + s) * d * 1.1], pick(R, g.hc)); }
    const on = (N, f) => { for (let i = 0; i < N; i++) { const p = P[i % B], a = i * 2.4 + R(), e = R() * 1.1 - 0.55, r = h * 0.205 * k; f([p[0] + Math.cos(a) * Math.cos(e) * r, p[1] + Math.sin(e) * h * 0.14 * k, p[2] + Math.sin(a) * Math.cos(e) * r]); } };
    if (g.fruit) on(n.lite ? 16 : 24, (q) => n.octa(q, 0.075, 0.075, g.fruit));
    if (g.drops) on(n.lite ? 16 : 24, (q) => n.octa([q[0], q[1] - 0.3, q[2]], 0.09, 0.42, g.drops));
  },
  sasa(n, g) { const { R } = n, h = g.h * (0.7 + R() * 0.5); for (let i = 0; i < 5; i++) { const a = i * 2.5 + R(), y = h * (0.45 + i * 0.13), d = [Math.cos(a), Math.sin(a)], P = (l, w, u) => [d[0] * l - d[1] * w, y + u, d[1] * l + d[0] * w]; n.tri([0, y - 0.3, 0], P(0.16, 0.075, 0.06), P(0.16, -0.075, 0.06), 0xd8d2b0); n.tri(P(0.16, 0.075, 0.06), P(0.42, 0, -0.04), P(0.16, -0.075, 0.06), 0xd8d2b0); n.tri(P(0.06, 0, 0.02), P(0.17, 0.045, 0.075), P(0.36, 0, 0), 0x4f7a3a); n.tri(P(0.06, 0, 0.02), P(0.36, 0, 0), P(0.17, -0.045, 0.075), 0x477036); } },
  horsetail(n, g) { const h = g.h * (0.7 + n.R() * 0.5); n.tri([-0.008, 0, 0], [0.008, 0, 0], [0.006, h, 0], 0xc8b08a); n.tri([0, 0, -0.008], [0, 0, 0.008], [0, h, 0.006], 0xb89a74); n.octa([0, h, 0], 0.02, 0.05, 0xa8845a); },
  skunk(n, g) { const { R } = n, h = g.h * (0.85 + R() * 0.3), a = R() * 6.283, d = (b, r, y) => [Math.cos(a + b) * r, y, Math.sin(a + b) * r]; for (const b of [1.6, 2.6, 3.7, 4.7]) { n.tri([0, 0, 0], d(b - 0.35, h * 0.5, h * 0.6), d(b, h * 0.75, h * 0.95), 0x5f9a3a); n.tri([0, 0, 0], d(b, h * 0.75, h * 0.95), d(b + 0.35, h * 0.5, h * 0.6), 0x528a34); } const top = d(3.14, 0.02, h * 0.95); n.tri([0, 0.05, 0], d(1.9, 0.12, h * 0.55), top, 0xf6f6f2); n.tri([0, 0.05, 0], top, d(4.38, 0.12, h * 0.55), 0xf2f2ee); n.octa(d(0, 0.03, h * 0.42), 0.025, 0.1, 0xe0cc50); },
  corn(n, g) { const { R } = n, h = g.h * (0.85 + R() * 0.25); n.tube([0, 0, 0], [0, h, 0], 0.02, 0.012, 0x6a9a3a); for (let i = 0; i < 6; i++) { const a = i * 2.6 + R() * 0.5, y = h * (0.15 + i * 0.12), L = 0.6, d = [Math.cos(a), Math.sin(a)], m = [d[0] * L * 0.5, y + 0.28, d[1] * L * 0.5]; n.tri([0, y, 0], [m[0] - d[1] * 0.05, m[1], m[2] + d[0] * 0.05], [m[0] + d[1] * 0.05, m[1], m[2] - d[0] * 0.05], 0x5f9434); n.tri([m[0] - d[1] * 0.05, m[1], m[2] + d[0] * 0.05], [d[0] * L, y + 0.05, d[1] * L], [m[0] + d[1] * 0.05, m[1], m[2] - d[0] * 0.05], 0x558a30); } n.octa([0.05, h * 0.5, 0.03], 0.045, 0.14, 0xb8c878); for (let i = 0; i < 3; i++) n.tri([-0.01, h, 0], [0.01, h, 0], [Math.cos(i * 2.1) * 0.12, h + 0.24, Math.sin(i * 2.1) * 0.12], 0xc8ac6a); },
  susuki(n, g) { const { R } = n, N = n.lite ? 7 : 10; for (let i = 0; i < N; i++) { const a = i * 2.4 + R(), h = g.h * (0.7 + R() * 0.4), d = [Math.cos(a), Math.sin(a)], b = 0.1 * R(), x = d[0] * b, z = d[1] * b, k = i % 2; if (k) { const t = [x + d[0] * 0.34, h, z + d[1] * 0.34]; n.tri([x - 0.008, 0, z], [x + 0.008, 0, z], t, 0xb0a060); n.tri(t, [t[0] + d[0] * 0.12 - d[1] * 0.05, h + 0.16, t[2] + d[1] * 0.12 + d[0] * 0.05], [t[0] + d[0] * 0.36, h + 0.10, t[2] + d[1] * 0.36], 0xe8dcc4); n.tri(t, [t[0] + d[0] * 0.36, h + 0.10, t[2] + d[1] * 0.36], [t[0] + d[0] * 0.16 + d[1] * 0.05, h + 0.02, t[2] + d[1] * 0.16 - d[0] * 0.05], 0xdccfb4); } else { const L = 0.5 + R() * 0.25; n.tri([x - d[1] * 0.02, 0, z + d[0] * 0.02], [x + d[1] * 0.02, 0, z - d[0] * 0.02], [x + d[0] * L * 0.5, h * 0.7, z + d[1] * L * 0.5], 0xa8a050); n.tri([x + d[0] * L * 0.46 - d[1] * 0.015, h * 0.66, z + d[1] * L * 0.46], [x + d[0] * L * 0.5, h * 0.72, z + d[1] * L * 0.5], [x + d[0] * L, h * 0.6, z + d[1] * L], 0xb4a858); } } },
  shroom(n, g) { const { R } = n, h = g.h * (0.6 + R() * 0.6), r = h * 0.55; n.tube([0, 0, 0], [0, h * 0.8, 0], h * 0.12, h * 0.09, 0xf2eee4); const P = (i, k, y) => [Math.cos(i / 7 * 6.283) * r * k, y, Math.sin(i / 7 * 6.283) * r * k]; for (let i = 0; i < 7; i++) { n.tri([0, h * 1.12, 0], P(i + 1, 0.65, h), P(i, 0.65, h), g.cap ?? 0xd0281c); n.tri(P(i, 0.65, h), P(i + 1, 0.65, h), P(i, 1, h * 0.76), g.cap ?? 0xc4241a); n.tri(P(i + 1, 0.65, h), P(i + 1, 1, h * 0.76), P(i, 1, h * 0.76), g.cap ?? 0xc4241a); n.tri([0, h * 0.8, 0], P(i, 1, h * 0.76), P(i + 1, 1, h * 0.76), 0xe8e0d0); n.octa(P(i + 0.5, i % 2 ? 0.4 : 0.8, h * (i % 2 ? 1.05 : 0.9)), r * 0.09, r * 0.06, g.dot ?? 0xf6f2ea); } },
  willow(n, g) { const { R } = n; for (let i = 0; i < 9; i++) { const a = i * 2.4 + R(), h = g.h * (0.6 + R() * 0.45), T = [Math.cos(a) * h * 0.35, h, Math.sin(a) * h * 0.35]; n.tube([Math.cos(a) * 0.06, 0, Math.sin(a) * 0.06], T, 0.014, 0.005, 0x7a4a34); for (let j = 0; j < (n.lite ? 3 : 5); j++) { const k = 0.45 + j * 0.13; n.octa([T[0] * k + 0.02 * (j % 2 ? 1 : -1), h * k, T[2] * k], 0.022, 0.05, 0xd8d8d4); } } },
};
// 一面の花畑・田：でこぼこの布を広げる（at(u, v) = 道に沿って u、奥へ v の場所 [x, 地面の高さ, z]）
function field(n, g, L, D, at) {
  const { R } = n, st = Math.min(1.3, Math.max(0.5, g.h * 1.7)) * (n.lite ? 1.35 : 1), nu = Math.max(2, Math.round(L / st)), nv = Math.max(2, Math.round(D / st)), P = [];
  for (let i = 0; i <= nu; i++) { P.push([]); for (let j = 0; j <= nv; j++) { const e = i === 0 || j === 0 || i === nu || j === nv, q = at(i / nu * L + (e ? 0 : (R() - 0.5) * st * 0.5), j / nv * D + (e ? 0 : (R() - 0.5) * st * 0.5)); P[i].push([q[0], q[1] + (e ? -0.03 : g.h * (0.72 + R() * 0.42)), q[2], e]); } }
  for (let i = 0; i < nu; i++) for (let j = 0; j < nv; j++) { const a = P[i][j], b = P[i + 1][j], c = P[i + 1][j + 1], d = P[i][j + 1], col = (...q) => (q.some((x) => x[3]) || R() < 0.12 ? g.lc : pick(R, g.hc)); n.tri(a, c, b, col(a, b, c)); n.tri(a, d, c, col(a, c, d)); }
  const N = Math.round(L * D * (n.lite ? 1.0 : 2.2) * (g.h > 0.2 ? 1 : 0)); // 上に飛び出した穂や花
  for (let i = 0; i < N; i++) { const q = at(st * 0.5 + R() * (L - st), st * 0.5 + R() * (D - st)), a = R() * 6.283, s = g.h * 0.13; n.tri([q[0] - Math.cos(a) * s, q[1] + g.h * 0.7, q[2] - Math.sin(a) * s], [q[0] + Math.cos(a) * s, q[1] + g.h * 0.7, q[2] + Math.sin(a) * s], [q[0], q[1] + g.h * 1.28, q[2]], pick(R, g.hc), 1.05); }
}
// 図鑑の絵：1株、または小さな畑
const book = new Map();
export function specimen(sp) {
  if (!book.has(sp.id)) { const n = new Pen(rng(7)), g = sp.g; if (g.k === 'mat') field(n, g, g.h * 6 + 1, g.h * 4 + 1, (u, v) => [u, 0, v]); else if (g.k === 'stem' && g.h < 0.8 || g.k === 'horsetail' || g.k === 'shroom' || g.k === 'sasa') for (const [x, z] of [[0, 0], [1, 0.6], [-0.7, 1]].map((q) => q.map((k) => k * Math.max(g.h * 0.55, (g.r || 0) * 2.6)))) { n.o = [x, 0, z]; MAKE[g.k](n, g); } else MAKE[g.k](n, g); const m = n.p.length / 3; book.set(sp.id, { p: n.p, c: n.c, n: m, idx: Array.from({ length: m }, (_, i) => i), plant: true }); }
  return book.get(sp.id);
}

// ---- 場所 ----
const EVERY = 46, MAXV = 90000;
export class Flora {
  // wild = 動物（wildlife.js）。その場所の様子 env() と、道の外の空き room() を借りる
  constructor(course, scene, wild) {
    this.c = course; this.wild = wild; this.lite = !!course.lowDetail; this.far = this.lite ? 130 : 190; this.max = this.lite ? 45000 : MAXV; this.plots = []; this.last = null; this.season = ''; this.met = new Set(); this.calm = 0;
    this.glow = { value: 0.25 }; // 日陰の側の花の色がくすまないよう、昼だけ少し持ち上げる
    const g = this.geo = new THREE.BufferGeometry(); for (const k of ['position', 'color']) g.setAttribute(k, new THREE.BufferAttribute(new Float32Array(this.max * 3), 3).setUsage(THREE.DynamicDrawUsage));
    this.mesh = new THREE.Mesh(g, new THREE.MeshLambertMaterial({ vertexColors: true, flatShading: true, side: THREE.DoubleSide })); this.mesh.material.onBeforeCompile = (sh) => { sh.uniforms.uFlora = this.glow; sh.fragmentShader = 'uniform float uFlora;\n' + sh.fragmentShader.replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\n totalEmissiveRadiance += diffuseColor.rgb * uFlora;'); };
    this.mesh.frustumCulled = false; this.mesh.visible = false; this.mesh.castShadow = this.mesh.receiveShadow = !this.lite; scene.add(this.mesh);
  }
  reset() { this.met.clear(); }
  // 横道・水・畑の外周など、植えてはいけない所の近く
  busy(x, z) {
    if (!this.grid) { const D = this.c.data, G = this.grid = new Set(), line = (a, from, st, dz, w) => { for (let i = from; i + st + dz < a.length; i += st) { const x0 = a[i], z0 = a[i + dz], x1 = a[i + st], z1 = a[i + st + dz], n = Math.ceil(Math.hypot(x1 - x0, z1 - z0) / 2) || 1; for (let k = 0; k <= n; k++) for (let p = -w; p <= w; p += 2) for (let q = -w; q <= w; q += 2) G.add(Math.floor((x0 + (x1 - x0) * k / n + p) / 2) * 100003 + Math.floor((z0 + (z1 - z0) * k / n + q) / 2)); } };
      for (const b of D.side || []) line(b, 1, 2, 1, Math.ceil(b[0] / 4) * 2 + 2); for (const b of D.bld || []) line([...b.slice(2), b[2], b[3]], 0, 2, 1, 2); for (const b of [...(D.water || []), ...(D.field || [])]) if (Array.isArray(b)) line(b, 1, 2, 1, 2); for (const b of D.river || []) line(b, 0, 3, 2, 2); }
    return this.grid.has(Math.floor(x / 2) * 100003 + Math.floor(z / 2));
  }
  // 植えられる場所の候補。季節によらず同じなので1度だけ調べる
  scan() {
    const c = this.c; this.spots = []; if (c.pads || !this.wild) return; const n = c.loop ? c.lapN : c.n, base = c.shoulder ?? 0.6, H = rng(Math.round(c.length * 7) + 3);
    for (let i = 8; i < n - 24; i += 6) for (const sd of [0, 1]) {
      let len = 0, w = 99; // その先に、何 m 続けて、どれだけの奥行きが空いているか
      for (let j = i; j < Math.min(n - 4, i + 17); j += 2) {
        if (c.kind[j] || c.shed?.[j] || c.rail?.[sd][j] || c.wallH?.[sd][j] > 0 || c.works?.[sd][j] || c.fence?.[sd][j]) break;
        let q = 0; const y = c.py[j]; for (; q < 11; q += 1) { const [x, z] = this.wild.at(j, (sd ? 1 : -1) * (c.hw[j] + base + 0.5 + q)); if (Math.abs(c.heightAt(x, z, null, y).h - y) > 0.8 + q * 0.32 || this.busy(x, z) || q % 3 === 0 && this.near(j, x, z, c.hw[j] + base + q)) break; }
        if (q < 1) break; w = Math.min(w, q); len = (j - i + 2) * 2;
      }
      if (len >= 6) { const [x, z] = this.wild.at(i, (sd ? 1 : -1) * (c.hw[i] + base + 2)); if (!inWorkSpot(c, x, z)) this.spots.push({ i, sd, len: Math.min(len, 32), w, base, rot: H(), pick: H() }); }
    }
  }
  near(j, x, z, o) { const r = this.c.nearestRoad(x, z, null, this.c.py[j]); return !r || r.d < o * 0.85 || this.wild.inBuilding(x, z); }
  setSeason(season) {
    if (season === this.season) return; this.season = season; this.last = null; if (!this.spots) this.scan();
    const end = [-1e9, -1e9]; this.plots = []; const cnt = {};
    for (const s of this.spots) {
      const at = this.c.s[s.i]; if (at < end[s.sd]) continue; const R = rng(Math.floor(s.rot * 1e9) + season.length * 977 + season.charCodeAt(1)), E = this.wild.env(s.i, false, { season, calm: true });
      // その側の植生だけを見る（反対側が畑でも、こちらが林なら林の花）
      if (E.wild) { const v = this.c.vegAt(...this.wild.at(s.i, s.sd ? 22 : -22)); E.meadow = E.meadow && v === 4; E.field = v === 3; E.forest = !E.meadow && v < 3; }
      const L = PLANTS.map((p) => [p, p.q[2] > 1.2 + s.w || p.g.k === 'tree' && s.w < 3 || p.g.k === 'mat' && (s.len < 8 || s.w < Math.min(3, p.q[2])) ? 0 : p.w(E) / (1 + 0.55 * (cnt[p.id] || 0))]).filter((q) => q[1] > 0), sum = L.reduce((a, b) => a + b[1], 0);
      if (!sum || R() > Math.min(0.95, 0.35 + sum * 0.05) * (season === 'winter' ? 0.6 : 1)) { end[s.sd] = at + 14; continue; }
      let r = R() * sum, p = L[0][0]; for (const [q, w] of L) if ((r -= w) < 0) { p = q; break; }
      cnt[p.id] = (cnt[p.id] || 0) + 1; const len = Math.min(s.len, p.q[1]), m = Math.min(this.c.n - 3, s.i + Math.round(len / 4)); this.plots.push({ p, s, len, dep: Math.min(s.w, p.q[2]), seed: Math.floor(R() * 1e9), x: this.c.px[m], z: this.c.pz[m], y: this.c.py[m], g: null }); end[s.sd] = at + len + EVERY * (0.4 + R() * 1.2);
    }
  }
  build(P) {
    const c = this.c, n = new Pen(rng(P.seed)), { p, s, len, dep } = P, sg = s.sd ? 1 : -1, tr = p.g.k === 'tree'; n.lite = this.lite;
    const at = (u, v) => { const f = s.i + Math.max(0, u) / 2, i = Math.min(c.n - 3, Math.floor(f)), t = f - i, o = (k) => this.wild.at(k, sg * (c.hw[k] + s.base + 0.5 + v)), [a, b] = [o(i), o(i + 1)], x = a[0] + (b[0] - a[0]) * t, z = a[1] + (b[1] - a[1]) * t; return [x, c.heightAt(x, z, null, c.py[i]).h, z]; };
    if (p.g.k === 'mat') field(n, p.g, len, dep, at);
    else { const N = Math.max(1, Math.round(p.q[0] * len / p.q[1] * (this.lite && p.q[0] > 12 ? 0.6 : 1))); for (let i = 0; i < N; i++) { const q = at((i + 0.2 + n.R() * 0.6) / N * len, tr ? Math.max(1.8, s.w * 0.5) + (n.R() - 0.5) * 0.8 : 0.15 + n.R() * dep); n.o = [q[0], q[1] - 0.02, q[2]]; MAKE[p.g.k](n, p.g); } }
    P.org = [P.x, P.y, P.z]; const a = new Float32Array(n.p); for (let i = 0; i < a.length; i += 3) { a[i] = n.p[i] - P.x; a[i + 1] = n.p[i + 1] - P.y; a[i + 2] = n.p[i + 2] - P.z; } P.g = { p: a, c: new Float32Array(n.c) };
  }
  // cam = カメラ。car = 図鑑に載せるための車の場所（リプレイ中は null）。onMeet(id)
  update(cam, dt, car, onMeet, dark = 0) {
    this.glow.value = 0.25 * (1 - dark);
    if (car && onMeet) { this.calm -= dt; if (this.calm <= 0) for (const P of this.plots) if (!this.met.has(P) && Math.abs(P.x - car.x) < 24 && Math.abs(P.z - car.z) < 24 && Math.abs(P.y - car.y) < 12) { this.met.add(P); onMeet(P.p.id); this.calm = 3.8; break; } }
    let make = this.next || null; this.next = null;
    if (!this.last || Math.hypot(cam.x - this.last[0], cam.z - this.last[1]) > 14) { this.last = [cam.x, cam.z]; this.see = this.plots.map((P) => [Math.hypot(P.x - cam.x, P.z - cam.z), P]).filter((q) => q[0] < this.far).sort((a, b) => a[0] - b[0]).map((q) => q[1]); make = true; }
    if (!make) return; let done = 0; for (const P of this.see) if (!P.g) { if (done++ && this.ready) { this.next = true; break; } this.build(P); } this.ready = true; // 走行中は1コマに1か所だけ作る
    const A = this.geo.attributes, O = this.mesh.position.set(Math.round(cam.x / 64) * 64, Math.round(cam.y / 64) * 64, Math.round(cam.z / 64) * 64); let v = 0;
    for (const P of this.see) { if (!P.g) continue; const q = P.g.p, m = q.length; if (v + m > this.max * 3) break; const T = A.position.array, dx = P.org[0] - O.x, dy = P.org[1] - O.y, dz = P.org[2] - O.z; for (let i = 0; i < m; i += 3) { T[v + i] = q[i] + dx; T[v + i + 1] = q[i + 1] + dy; T[v + i + 2] = q[i + 2] + dz; } A.color.array.set(P.g.c, v); v += m; }
    this.mesh.visible = v > 0; this.geo.setDrawRange(0, v / 3); for (const k of ['position', 'color']) { A[k].clearUpdateRanges(); A[k].addUpdateRange(0, v); A[k].needsUpdate = true; } this.tris = v / 9;
  }
}
