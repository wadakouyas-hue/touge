// 動物図鑑の一覧と、出る決まり（v0.102、yas 2026-12-26）。割合・季節・標高の境は Claude が決めた値 [推]
//   id（図鑑の記録のキー、変えない）、name、k 形の番号、v 形の中の色違い、m 動き、r めずらしさ 1〜3（4 = 伝説）、w(E) その場面での出やすさ（0 = 出ない）、at 図鑑に出す場所の手がかり、t 説明
//   E = { night, town, y 標高, high 800m以上, season, calm 晴れか曇り, rain, forest, field 田畑, meadow 高原の草原, water, pads, warm 冬以外, wild 街でも練習場でもない }
//   m: flee 逃げる／wander 道ばたにいて、近づくと去る／dash 飛び出すこともある／flock 地面の鳥の群れ／pass 上を横切る／soar 輪を描く／glide 滑空／flit ひらひら／graze 草原で草を食べる
import { KIND as K } from './critters.js';
import './critters2.js';
export const HIGH = 800; // 鹿とウサギが出る標高 m
const S = (id, name, k, m, r, w, at, t, o = {}) => ({ id, name, k: K[k], m, r, w, at, t, v: 0, ...o });
const is = (E, ...L) => L.includes(E.season);
export const ZOO = [
  // 昼の鳥
  S('sparrow', 'スズメ', 'bird', 'flock', 1, (E) => !E.night && (E.town ? 13 : 6), '昼・どこでも', '街でも田畑でも見られる、いちばん身近な鳥。'),
  S('hiyodori', 'ヒヨドリ', 'bird', 'both', 1, (E) => !E.night && !E.pads && 5, '昼・どこでも', '波を描くように飛び、「ピーヨ」と大きな声で鳴く。', { v: 1 }),
  S('sekirei', 'セキレイ', 'bird', 'flock', 1, (E) => !E.night && 5, '昼・どこでも', '長い尾を上下に振りながら歩く。舗装の上が好き。', { v: 2, n: [1, 2] }),
  S('crow', 'カラス', 'crow', 'both', 1, (E) => !E.night && 7, '昼・どこでも', 'とても賢い鳥。道の上の物をよく見ている。', { n: [1, 4], V: 9 }),
  S('pigeon', 'ハト', 'pigeon', 'flock', 1, (E) => !E.night && E.town && 12, '昼・市街地', '寺や駅前に集まる。いっせいに飛び立つ。', { n: [4, 9], V: 10 }),
  S('swallow', 'ツバメ', 'swallow', 'pass', 1, (E) => !E.night && is(E, 'spring', 'summer') && !E.high && 8, '春と夏の昼・標高の低い所', '春に南から渡ってくる。低く速く飛ぶ。', { h: [2.5, 6], V: 14, n: [2, 5] }),
  S('tit', 'シジュウカラ', 'tit', 'flock', 1, (E) => !E.night && E.wild && 5, '昼・林や里', '黒い頭と白いほお。「ツツピー」とさえずる。', { n: [1, 4] }),
  S('whiteeye', 'メジロ', 'whiteeye', 'flock', 2, (E) => !E.night && !E.pads && E.y < 1000 && (E.season === 'spring' ? 5 : 2), '昼・標高1000mより下（春に多い）', '黄緑色の小さな鳥。目のまわりの白い輪が名前の由来。', { n: [2, 5] }),
  S('flycatcher', 'オオルリ', 'flycatcher', 'flock', 3, (E) => !E.night && E.forest && is(E, 'spring', 'summer') && 2.5, '春と夏の昼・林', '青い宝石のような夏鳥。さえずりの美しさでも知られる。', { n: [1, 1] }),
  S('narcissus', 'キビタキ', 'narcissus', 'flock', 3, (E) => !E.night && E.forest && is(E, 'spring', 'summer') && 2.5, '春と夏の昼・林', '黒と黄色の夏鳥。明るい林で見られる。', { n: [1, 1] }),
  S('redstart', 'ジョウビタキ', 'redstart', 'flock', 2, (E) => !E.night && !E.pads && E.season === 'winter' && 6, '冬の昼・街や里', 'だいだい色の腹の冬鳥。人の近くにもよく来る。', { n: [1, 1] }),
  S('jay', 'カケス', 'jay', 'both', 2, (E) => !E.night && E.forest && 3, '昼・林', '翼の青いもようが目印。どんぐりを隠して蓄える。', { n: [1, 2], V: 8 }),
  S('pheasant', 'キジ（オス）', 'pheasant', 'flock', 2, (E) => !E.night && E.wild && E.y < 1200 && (E.field ? 6 : 1.5), '昼・田畑の近く（標高1200mより下）', '日本の国鳥。緑の体と赤い顔、長い尾が目立つ。', { n: [1, 1], V: 9 }),
  S('pheasantF', 'キジ（メス）', 'pheasantF', 'flock', 2, (E) => !E.night && E.wild && E.y < 1200 && (E.field ? 5 : 1.5), '昼・田畑の近く（標高1200mより下）', '枯れ草にとけこむ茶色。オスより尾が短い。', { n: [1, 2], V: 9 }),
  S('egret', 'シラサギ', 'egret', 'both', 2, (E) => !E.night && E.y < 800 && (E.field || E.water ? 6 : 1), '昼・田や川の近く（標高800mより下）', '白く長い首の鳥。田や川で魚やカエルをとる。', { n: [1, 2], V: 8 }),
  S('heron', 'アオサギ', 'heron', 'both', 2, (E) => !E.night && !E.town && !E.pads && (E.field || E.water ? 4 : 0.8), '昼・田や水辺', '日本でいちばん大きなサギ。じっと獲物を待つ。', { n: [1, 1], V: 8 }),
  S('mallard', 'マガモ', 'mallard', 'pass', 2, (E) => !E.night && !E.pads && (E.season === 'winter' ? 5 : E.water ? 2 : 0), '冬の昼（水辺ではほかの季節も）', '緑の頭はオス。冬に北から渡ってくる。', { h: [10, 18], V: 15, n: [3, 6], vee: true }),
  S('swan', 'ハクチョウ', 'swan', 'pass', 3, (E) => !E.night && !E.pads && E.season === 'winter' && 2.5, '冬の昼・空', '冬の使者。V字に並んで飛んでいく。', { h: [14, 22], V: 13, n: [4, 6], vee: true }),
  S('kite', 'トンビ', 'kite', 'soar', 1, (E) => !E.night && E.calm && 13, '晴れや曇りの昼・空', '「ピーヒョロロ」と鳴き、輪を描いて舞う。'),
  S('buzzard', 'ノスリ', 'buzzard', 'soar', 2, (E) => !E.night && !E.pads && E.calm && is(E, 'autumn', 'winter') && 5, '秋と冬の晴れや曇りの昼・空', 'トンビより小さく、下から見ると白っぽいタカ。'),
  S('eagle', 'イヌワシ', 'eagle', 'soar', 3, (E) => !E.night && !E.pads && E.calm && E.high && 0.9, '晴れや曇りの昼・標高800m以上の空', '翼を広げると約2m。数がとても少ない山の王者。'),
  // 昼のけもの・虫など
  S('cat0', '茶トラの猫', 'cat', 'flee', 1, (E) => E.town && 9, '市街地・昼も夜も', '日なたが好き。車が来ると、さっと逃げる。', { v: 0 }),
  S('cat1', '白猫', 'cat', 'flee', 1, (E) => E.town && 7, '市街地・昼も夜も', '夜は前照灯で目が光るので、よく目立つ。', { v: 1 }),
  S('cat2', '黒猫', 'cat', 'flee', 1, (E) => E.town && 7, '市街地・昼も夜も', '夜の道では見えにくい。目の光が頼り。', { v: 2 }),
  S('cat3', '灰色の猫', 'cat', 'flee', 1, (E) => E.town && 7, '市街地・昼も夜も', '塀のそばがお気に入り。', { v: 3 }),
  S('calico', '三毛猫', 'calico', 'flee', 2, (E) => E.town && 3, '市街地・昼も夜も', '白・黒・茶の三色。ほとんどがメス。'),
  S('monkey', 'ニホンザル', 'monkey', 'wander', 2, (E) => !E.night && E.forest && 5, '昼・林', '群れで動く。雪の中でくらす北信のサルは世界でも有名。', { n: [3, 5], V: 6, off: [1, 5] }),
  S('serow', 'カモシカ', 'serow', 'wander', 2, (E) => E.wild && E.y > 500 && (E.night ? 4 : 5), '標高500m以上の山・昼も夜も', '国の特別天然記念物で、長野県の県獣。立ち止まって、じっとこちらを見る。', { V: 3.5, off: [1.5, 6], stare: true }),
  S('squirrel', 'ニホンリス', 'squirrel', 'flee', 2, (E) => !E.night && E.forest && 5, '昼・林', '木の実を運ぶ小さなリス。冬も眠らずに動く。', { V: 5.5 }),
  S('weasel', 'イタチ', 'weasel', 'flee', 2, (E) => E.wild && (E.night ? 4 : 2), '里や水辺・昼も夜も', '細長い体で、すばやく走り抜ける。', { V: 7 }),
  S('stoat', 'オコジョ', 'stoat', 'flee', 3, (E) => !E.night && E.wild && E.y > 1000 && 1.3, '昼・標高1000m以上', '「山の妖精」。冬は尾の先だけを残して真っ白になる。', { V: 7 }),
  S('cow', '牛', 'cow', 'graze', 1, (E) => !E.night && E.meadow && E.warm && 9, '春から秋の昼・高原の草原', '高原の放牧地で、のんびり草を食べる。', { n: [2, 4] }),
  S('horse', '馬', 'horse', 'graze', 2, (E) => !E.night && E.meadow && E.warm && 5, '春から秋の昼・高原の草原', '長野には「木曽馬」という古くからの馬がいる。', { n: [1, 3] }),
  S('swallowtail', 'アゲハチョウ', 'swallowtail', 'flit', 1, (E) => !E.night && !E.pads && E.calm && is(E, 'spring', 'summer') && 5, '春と夏の晴れや曇りの昼', '黄色と黒の大きなチョウ。', { n: [1, 3] }),
  S('chestnut', 'アサギマダラ', 'chestnut', 'flit', 3, (E) => !E.night && E.wild && E.calm && E.high && is(E, 'summer', 'autumn') && 2.5, '夏と秋の昼・標高800m以上', '海を越えて旅をする、あさぎ色のチョウ。', { n: [1, 3] }),
  S('dragonfly', 'アカトンボ', 'dragonfly', 'flit', 1, (E) => !E.night && E.calm && (E.season === 'autumn' ? 12 : E.season === 'summer' && E.high ? 6 : 0), '秋の昼（夏は標高800m以上）', '夏を高原で過ごし、秋に里へ下りてくる。', { n: [4, 8] }),
  S('snake', 'アオダイショウ', 'snake', 'wander', 3, (E) => !E.night && E.wild && E.warm && E.y < 1300 && 1.5, '春から秋の昼・里や林', '毒のない大きなヘビ。古くは家の守り神とされた。', { V: 1.2, off: [0.5, 1.4] }),
  // 夜のけもの
  S('tanuki', 'タヌキ', 'tanuki', 'dash', 1, (E) => E.night && E.wild && 20, '夜・街の外', 'ずんぐりした体と黒い目もと。まれに道へ飛び出す。'),
  S('fox', 'キツネ', 'fox', 'flee', 1, (E) => E.night && E.wild && 17, '夜・街の外', '細い足と太い尾。車の音に気づくと、さっと逃げる。'),
  S('whitefox', '白いキツネ', 'whitefox', 'flee', 4, (E) => E.night && E.wild && 0.5, '夜・街の外（伝説）', '出会えたら幸運。お稲荷さんの使いと伝えられる。', { V: 8.5 }),
  S('stag', '鹿（オス）', 'stag', 'dash', 1, (E) => E.night && E.wild && E.high && 9, '夜・標高800m以上', '枝分かれした角はオスだけ。まれに道へ飛び出す。'),
  S('doe', '鹿（メス）', 'doe', 'dash', 1, (E) => E.night && E.wild && E.high && 13, '夜・標高800m以上', '群れで動く。1頭いたら、次の1頭にも注意。'),
  S('rabbit', 'ノウサギ', 'rabbit', 'flee', 1, (E) => E.night && E.wild && E.high && 16, '夜・標高800m以上', '夏は茶色、冬は白い毛に変わる。'),
  S('boar', 'イノシシ', 'boar', 'wander', 2, (E) => E.night && E.wild && 8, '夜・里や山', '力が強く、鼻で土を掘って食べ物を探す。', { V: 6, off: [1.2, 6] }),
  S('uribou', 'うり坊', 'boar', 'wander', 2, (E) => E.night && E.wild && is(E, 'spring', 'summer') && 5, '春と夏の夜・里や山', 'イノシシの子。しまもようがウリに似ている。親と一緒に歩く。', { V: 5, off: [1.2, 5], n: [3, 5], k2: K.uribou, also: 'boar' }),
  S('bear', 'ツキノワグマ', 'bear', 'wander', 3, (E) => E.night && E.wild && E.warm && E.y > 600 && 2, '春から秋の夜・標高600m以上', '胸の白い三日月が名前の由来。冬は穴で眠る。', { V: 6, off: [5, 12], early: true }),
  S('civet', 'ハクビシン', 'civet', 'flee', 2, (E) => E.night && !E.pads && 7, '夜・街や里', '額から鼻へ通る白い線が名前の由来。', { V: 5.5 }),
  S('marten', 'テン', 'marten', 'flee', 2, (E) => E.night && E.forest && 6, '夜・林', '冬は体が黄色、顔が白くなる。', { V: 7.5 }),
  S('badger', 'アナグマ', 'badger', 'flee', 2, (E) => E.night && E.wild && E.warm && 6, '春から秋の夜・里や林', '穴掘りの名人。冬は巣穴で過ごす。', { V: 5 }),
  S('raccoon', 'アライグマ', 'raccoon', 'flee', 2, (E) => E.night && E.wild && E.y < 1200 && 4, '夜・里（標高1200mより下）', '北米から来た外来種。しまもようの尾が目印。', { V: 5 }),
  S('musasabi', 'ムササビ', 'musasabi', 'glide', 3, (E) => E.night && E.forest && 5, '夜・林', '木から木へ、膜を広げて滑空する。'),
  S('owl', 'フクロウ', 'owl', 'pass', 3, (E) => E.night && E.forest && 5, '夜・林', '羽音を立てずに飛ぶ、夜の狩人。', { h: [3, 5.5], V: 7, n: [1, 1] }),
  S('bat', 'コウモリ', 'bat', 'pass', 1, (E) => E.night && !E.pads && E.warm && (E.town ? 14 : 8), '春から秋の夜', '街の空にもいる。ひらひらと向きを変えて虫を追う。', { h: [2.8, 5.5], V: 8, n: [2, 5], wob: true }),
  S('frog', 'アマガエル', 'frog', 'wander', 2, (E) => !E.pads && E.warm && (E.rain ? (E.night ? 30 : 12) : E.night && E.season === 'summer' && !E.town ? 4 : 0), '雨の日・夏の夜', '雨が近づくと鳴く。道ばたの草で一休み。', { V: 1.4, off: [0.3, 1.2], n: [1, 3] }),
];
export const byId = Object.fromEntries(ZOO.map((s) => [s.id, s]));
